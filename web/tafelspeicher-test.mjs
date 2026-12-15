import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Schreibverlauf, Schreibrecht und Speicherzustand je Tafel ohne Browser.
const context = vm.createContext({});
vm.runInContext(readFileSync(new URL('tafelspeicher.js', import.meta.url), 'utf8'), context, { filename: 'tafelspeicher.js' });
const key = 'um-29-16-294-schreiben-v1', otherKey = 'n5147-schreiben-v1';
const valid = action => action === null || (Array.isArray(action) && typeof action[0] === 'string');
const plain = value => JSON.parse(JSON.stringify(value));

// Ein Browserprofil: alle Tabs teilen denselben lokalen Speicher. failing schaltet Schreibfehler ein.
function profile(entries = {}) {
  const data = new Map(Object.entries(entries));
  const storage = {
    failing: false,
    getItem: k => data.has(k) ? data.get(k) : null,
    setItem(k, v) { if (storage.failing) throw Error('QuotaExceededError'); data.set(k, String(v)); },
  };
  return storage;
}
const tab = storage => {
  const boards = context.boardStorage(storage);
  return { open: k => boards.open(k, valid) };
};
const stored = (storage, k = key) => JSON.parse(storage.getItem(k));

// Gewöhnlicher Ablauf: Leser sieht den Stand, der Schreiber speichert jeden Schritt.
{
  const storage = profile({ [key]: JSON.stringify({ actions: [['aL', 1, 1]], cursor: 1 }) });
  const board = tab(storage).open(key);
  board.refresh();
  assert.equal(board.editing, false);
  assert.equal(board.journal.cursor, 1);
  assert.match(board.describe(), /Warte auf Schreibzugriff/);
  assert.equal(board.add(['sL', 2, 2]), false, 'Ohne Schreibrecht kein Abdruck');
  board.claim();
  assert.equal(board.editing, true);
  assert.equal(board.state, 'saved');
  assert.equal(board.describe(), '');
  assert.ok(board.add(['sL', 2, 2]));
  assert.ok(board.undo());
  assert.ok(board.undo());
  assert.equal(board.undo(), false, 'Ausgeschöpfter Verlauf');
  assert.deepEqual(stored(storage), { actions: [['aL', 1, 1], ['sL', 2, 2]], cursor: 0 });
  assert.ok(board.redo());
  assert.ok(board.setVariants({ a: 'aM' }));
  assert.deepEqual(stored(storage), { actions: [['aL', 1, 1], ['sL', 2, 2]], cursor: 1, variants: { a: 'aM' } });
  assert.equal(board.sessionOnly, false);
}

// Abnahme 1: vorübergehender Speicherfehler, Vorlagenwechsel, Rückkehr, weiterer Abdruck.
{
  const storage = profile();
  const boards = tab(storage);
  let board = boards.open(key);
  board.claim();
  board.add(['aL', 1, 1]);
  storage.failing = true;
  board.add(['sL', 2, 2]);
  assert.equal(board.state, 'failed');
  assert.equal(board.sessionOnly, true);
  assert.match(board.describe(), /nur in dieser Sitzung/);
  board.release();
  const other = boards.open(otherKey);
  other.claim();
  assert.equal(other.state, 'saved', 'Die andere Tafel hat keine eigenen Änderungen offen');
  other.release();
  storage.failing = false;
  board = boards.open(key);
  board.refresh();
  assert.equal(board.journal.actions.length, 2, 'Eigene Sitzungsänderungen bleiben sichtbar');
  assert.match(board.describe(), /Warte auf Schreibzugriff.*nur in dieser Sitzung/);
  board.claim();
  board.add(['d', 3, 3]);
  assert.equal(board.state, 'saved');
  assert.equal(board.sessionOnly, false);
  assert.equal(board.describe(), '');
  assert.deepEqual(stored(storage), { actions: [['aL', 1, 1], ['sL', 2, 2], ['d', 3, 3]], cursor: 3 });
  board.undo();
  board.undo();

  // Neuladen: neuer Tab im selben Profil, Rückgängig und Wiederholen an derselben Stelle.
  const reloaded = tab(storage).open(key);
  reloaded.claim();
  assert.deepEqual(plain(reloaded.journal), { actions: [['aL', 1, 1], ['sL', 2, 2], ['d', 3, 3]], cursor: 1 });
  assert.ok(reloaded.redo());
  assert.ok(reloaded.redo());
  assert.equal(reloaded.redo(), false);
  assert.ok(reloaded.undo());
  assert.equal(stored(storage).cursor, 2);
}

// Gespeichert wird schon bei der Rückkehr, ohne weiteren Abdruck.
{
  const storage = profile();
  const board = tab(storage).open(key);
  board.claim();
  storage.failing = true;
  board.add(['aL', 1, 1]);
  board.release();
  storage.failing = false;
  board.claim();
  assert.equal(board.state, 'saved');
  assert.deepEqual(stored(storage), { actions: [['aL', 1, 1]], cursor: 1 });
}

// Abnahme 2: ein zweiter Tab hat die Tafel inzwischen geändert. Sein Stand wird nicht still überschrieben.
{
  const storage = profile({ [key]: JSON.stringify({ actions: [['aL', 1, 1]], cursor: 1 }) });
  const first = tab(storage).open(key), second = tab(storage).open(key);
  first.claim();
  storage.failing = true;
  first.add(['sL', 2, 2]);
  first.release();
  storage.failing = false;
  second.claim();
  assert.deepEqual(plain(second.journal), { actions: [['aL', 1, 1]], cursor: 1 });
  second.add(['eM', 9, 9]);
  second.release();
  const theirs = storage.getItem(key);
  first.claim();
  assert.equal(first.state, 'conflict');
  assert.equal(first.sessionOnly, true);
  assert.match(first.describe(), /anderer Tab.*nur in dieser Sitzung/);
  assert.deepEqual(plain(first.journal), { actions: [['aL', 1, 1], ['sL', 2, 2]], cursor: 2 }, 'Eigene Änderungen bleiben in der Sitzung');
  assert.ok(first.add(['d', 3, 3]));
  assert.ok(first.undo());
  assert.equal(storage.getItem(key), theirs);
  first.release();
  first.claim();
  assert.equal(first.state, 'conflict', 'Auch nach erneuter Übernahme bleibt der fremde Stand geschützt');
  assert.equal(storage.getItem(key), theirs);
  // Der andere Tab sieht weiter seinen eigenen, gespeicherten Stand.
  second.refresh();
  assert.deepEqual(plain(second.journal), JSON.parse(theirs));
}

// Unlesbarer Speicher und fehlende Web Locks: nur in der Sitzung, nie überschreiben.
{
  const storage = profile({ [key]: '{kaputt' });
  const board = tab(storage).open(key);
  board.claim();
  assert.equal(board.state, 'unreadable');
  board.add(['aL', 1, 1]);
  assert.equal(storage.getItem(key), '{kaputt');
  assert.match(board.describe(), /nicht lesbar/);
  const invalid = profile({ [key]: JSON.stringify({ actions: [42], cursor: 1 }) });
  const second = tab(invalid).open(key);
  second.claim();
  assert.equal(second.state, 'unreadable');
}
{
  const storage = profile();
  const board = tab(storage).open(key);
  board.claim({ exclusive: false });
  assert.equal(board.state, 'unlocked');
  board.add(['aL', 1, 1]);
  assert.equal(storage.getItem(key), null);
  assert.match(board.describe(), /Sicherer Schreibzugriff/);
}

// ---- Tafelstand aus dem Verlauf (#34): Stempeltafeln wie vorher, Zwischenstände, gespeicherte Stände ----
const tone = vm.createContext({ atob, console, performance, setTimeout, DOMException });
for (const file of ['stempel.js', '../gruppe/winkelhaken.js', 'haustiere/belege.js', 'relief.js', 'griffelform.js',
  'hoehenfeld.js', 'tafelrechner.js', 'abdruck.js', 'tafelspeicher.js']) {
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), tone, { filename: file });
}
const run = code => vm.runInContext(code, tone);
const nx = 561, ny = 401, unit = run('stempel.unit'), types = run('sheepLesson.types');
const models = run(`abdruckModelle(${nx},${ny})`);
// Gespeicherte Stände im Arbeitsspeicher, mit derselben Schnittstelle wie tafelstaende().
function memoryStates() {
  const data = new Map();
  return { data, writes: 0,
    async lesen(board) { return [...data.values()].filter(e => e.board === board).map(e => ({ kennung: e.kennung, daten: e.daten.slice() })); },
    async schreiben(board, entries, gone) {
      this.writes++;
      for (const { kennung, daten } of entries) data.set(board + '|' + kennung, { board, kennung, daten: daten.slice() });
      for (const kennung of gone) data.delete(board + '|' + kennung);
      return true;
    } };
}
function engine({ speicher = null, extra = {}, onFallback } = {}) {
  return run('tafelRechner')({ nx, ny, unit, modelle: { 'hoehenfeld-v1': models.heightfield, ...extra }, ersatz: models.heightfield,
    stempeln: models.stamp, aufloesen: models.resolve, speicher, beiRueckfall: onFallback });
}

// Eine Tafel aus einer früheren Fassung (Aktionen [key, cx, cy], ohne Modellkennung) lädt zellgenau wie vorher.
{
  const oldPoses = { a: run('preparePose(stempel,-3.2,-1.85)'), s: run('preparePose(stempel,-93.2,-1.85)'), d: run('preparePose(winkelhaken,-161,0)') };
  for (const [id, t] of Object.entries(types)) oldPoses[id] = run('prepareExercisePose')(t);
  // Unveränderte Abschrift von rebuild() und stamp() vor #34.
  function before({ actions, cursor }) {
    const fields = new Int16Array(nx * ny), rims = new Int16Array(nx * ny), caps = new Int16Array(nx * ny).fill(32767);
    const start = cursor ? actions.lastIndexOf(null, cursor - 1) + 1 : 0;
    for (let j = start; j < cursor; j++) {
      const [key, cx, cy] = actions[j], p = oldPoses[key];
      for (let k = 0; k < p.z.length; k++) {
        const x = cx + p.offsets[2 * k], y = cy + p.offsets[2 * k + 1];
        if (x < 0 || x >= nx || y < 0 || y >= ny) continue;
        const i = y * nx + x;
        rims[i] = Math.max(rims[i], p.z[k]); caps[i] = Math.min(caps[i], p.cap[k]); fields[i] = Math.min(rims[i], caps[i]);
      }
    }
    return fields;
  }
  const legacy = { actions: [['aL', 100, 120], ['sL', 140, 150], ['fK', 300, 220], null, ['a', 280, 200], ['s', 290, 210],
    ['d', 330, 190], ['eM', 400, 100], ['dK', 3, 398], ['aK', 560, 0], ['fM', 200, 300]], cursor: 10 };
  const storage = profile({ [key]: JSON.stringify(legacy) });
  const board = context.boardStorage(storage).open(key, action => models.valid(action, { ...types, a: 1, s: 1, d: 1 }));
  board.claim();
  assert.equal(board.state, 'saved', 'Alter Verlauf ist gültig');
  for (const cursor of [3, 10, 4, 11]) {
    const e = engine();
    e.ziel(key, board.journal.actions, cursor);
    assert.deepEqual(new Int16Array(e.fields), before({ actions: legacy.actions, cursor }), 'Stempeltafel zellgenau wie vorher bei Cursor ' + cursor);
  }
  assert(models.valid(['a', 1, 2, 25, 'hoehenfeld-v1'], { a: 1 }));
  assert(!models.valid(['a', 1, 2, 61], { a: 1 }), 'Winkel außerhalb des Bereichs');
  assert(!models.valid(['a', 1, 2, 11.5], { a: 1 }), 'Nur ganze Grad');
  assert(!models.valid(['a', 1, 2, 11, 'unbekannt'], { a: 1 }), 'Unbekanntes Modell');
}

// Live-Tafel: Rückgängig rechnet vom nächsten Zwischenstand aus, gespeicherte Stände sparen das Rechnen beim Laden.
const live = [];
for (let i = 0; i < 60; i++) live.push([['a', 's', 'd'][i % 3], 60 + (i * 47) % 440, 60 + (i * 29) % 280, 6 + (i * 5) % 50, 'hoehenfeld-v1']);
const states = memoryStates();
const first = engine({ speicher: states });
await first.ziel(key, live, 60, { speichern: true });
await first.idle();
const full = first.fields.slice();
assert.equal(first.statistik.abdruecke, 60);
first.statistik.abdruecke = 0;
first.ziel(key, live, 59, { speichern: true });
assert(first.statistik.abdruecke <= 10, 'Rückgängig bei 60 Abdrücken rechnet ' + first.statistik.abdruecke + ' Abdrücke nach');
const undone = first.fields.slice();
first.statistik.abdruecke = 0;
first.ziel(key, live, 60, { speichern: true });
assert.equal(first.statistik.abdruecke, 0, 'Wiederholen nutzt den gemerkten Stand');
assert.deepEqual(first.fields, full);
await first.idle();
assert(states.data.size > 0 && states.data.size <= 16, 'Gespeicherte Stände je Tafel begrenzt: ' + states.data.size);
{
  const reloaded = engine({ speicher: states });
  await reloaded.ziel(key, live, 60);
  assert.equal(reloaded.statistik.abdruecke, 0, 'Laden mit passendem Stand rechnet keinen Abdruck');
  assert.deepEqual(reloaded.fields, full);
  reloaded.ziel(key, live, 59);
  assert(reloaded.statistik.abdruecke <= 10);
  assert.deepEqual(reloaded.fields, undone, 'Rückgängig nach dem Laden ergibt denselben Stand');
}
{
  // Ein anderer Verlauf (ein Keil verschoben) passt zu keinem gespeicherten Stand nach der Änderung.
  const changed = live.map((a, i) => i === 55 ? [a[0], a[1] + 1, ...a.slice(2)] : a);
  const fresh = engine(), reloaded = engine({ speicher: states });
  fresh.ziel(key, changed, 60);
  await reloaded.ziel(key, changed, 60);
  assert(reloaded.statistik.abdruecke >= 5 && reloaded.statistik.abdruecke <= 10, 'Nur ab dem letzten passenden Zwischenstand gerechnet: ' + reloaded.statistik.abdruecke);
  assert.deepEqual(reloaded.fields, fresh.fields, 'Neu gerechnet wie ohne gespeicherte Stände');
  const other = engine({ speicher: states });
  await other.ziel(otherKey, live, 60);
  assert.equal(other.statistik.abdruecke, 60, 'Stände gehören zu ihrer Tafel');
  assert.deepEqual(other.fields, full);
}
{
  // Gesperrtes oder blockiertes IndexedDB: kein Fehler, die Tafel wird aus dem Verlauf gerechnet.
  const locked = run('tafelstaende')(() => { throw new DOMException('gesperrt', 'SecurityError'); });
  assert.equal((await locked.lesen(key)).length, 0);
  assert.equal(await locked.schreiben(key, [{ kennung: 'x', daten: new Int16Array(1) }], []), false);
  const silent = run('tafelstaende')(() => ({ open: () => ({}) }), { warten: 30 });
  assert.equal((await silent.lesen(key)).length, 0, 'IndexedDB antwortet nicht');
  for (const speicher of [locked, silent]) {
    const e = engine({ speicher });
    await e.ziel(key, live, 60, { speichern: true });
    await e.idle();
    assert.deepEqual(e.fields, full);
  }
}

// Asynchrones Modell (wie MPM): Reihenfolge, Rückgängig während der Rechnung, Rückfall mit Umzeichnen.
{
  const order = [], tick = () => new Promise(resolve => setTimeout(resolve, 5));
  let available = true;
  const slow = { async: true, verfuegbar: async () => available,
    async eindruecken(field, action, { beiBild }) { order.push(action.slice(0, 3).join()); await tick(); beiBild(copy => copy[0] = 0); models.heightfield.eindruecken(field, action); } };
  const sim = live.slice(0, 4).map(a => [...a.slice(0, 4), 'mpm-webgpu-v1']);
  const slowly = engine({ extra: { 'mpm-webgpu-v1': slow } });
  for (let c = 1; c <= 4; c++) await slowly.ziel(key, sim, c);
  const quickly = engine({ extra: { 'mpm-webgpu-v1': slow } });
  order.length = 0;
  for (let c = 1; c <= 4; c++) quickly.ziel(key, sim, c);
  assert.equal(quickly.rechnet, true);
  await quickly.idle();
  assert.deepEqual(order, sim.map(a => a.slice(0, 3).join()), 'Schnelle Klicks in Reihenfolge');
  assert.deepEqual(quickly.fields, slowly.fields, 'Schnelle Klicks wie langsame');
  // Rückgängig während der Rechnung: Die Tafel entspricht danach dem Verlauf.
  quickly.ziel(key, [...sim, sim[0]], 5);
  quickly.ziel(key, [...sim, sim[0]], 4);
  await quickly.idle();
  assert.deepEqual(quickly.fields, slowly.fields, 'Rückgängig während der Rechnung');
  // Ohne Grafikkarte: Ein neuer Abdruck wird als Höhenfeld gekennzeichnet und so gerechnet.
  available = false;
  const journal = sim.map(a => a.slice()), retagged = [];
  const fallback = engine({ extra: { 'mpm-webgpu-v1': slow }, onFallback: (index, action) => {
    if (action !== journal[index]) return false; action[4] = 'hoehenfeld-v1'; retagged.push(index); return true; } });
  await fallback.ziel(key, journal, 4);
  assert.deepEqual(retagged, [0, 1, 2, 3]);
  assert(journal.every(a => a[4] === 'hoehenfeld-v1'));
  const plain = engine();
  plain.ziel(key, journal, 4);
  assert.deepEqual(fallback.fields, plain.fields);
  // Ältere Simulationsabdrücke ohne Grafikkarte: Höhenfeld als Ersatz, die Kennung bleibt.
  const substitute = engine({ extra: { 'mpm-webgpu-v1': slow } });
  await substitute.ziel(key, sim, 4);
  assert.equal(substitute.statistik.ersatz, 4);
  assert(sim.every(a => a[4] === 'mpm-webgpu-v1'));
}

console.log('Tafelspeicher: Speicherfehler mit Vorlagenwechsel, Neuladen, Schutz vor fremdem Stand, unlesbarer Speicher und fehlende Sperre bestanden. Tafelstand: ältere Stempeltafeln zellgenau, Rückgängig über Zwischenstände, gespeicherte Stände beim Laden, gesperrtes IndexedDB, asynchrones Modell mit Rückfall.');
