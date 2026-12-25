import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { createRequire } from 'node:module';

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

// ---- Tafelstand aus dem Verlauf (#34): frühere Tafeln, Zwischenstände, gespeicherte Stände ----
const tone = vm.createContext({ atob, console, performance, setTimeout, DOMException });
for (const file of ['griffelform.js', 'hoehenfeld.js', 'tafelrechner.js', 'abdruck.js', 'tafelspeicher.js']) {
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), tone, { filename: file });
}
const run = code => vm.runInContext(code, tone);
const nx = 561, ny = 401, unit = .0001;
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
  return run('tafelRechner')({ nx, ny, unit, modelle: { 'hoehenfeld-v2': models.heightfield, ...extra }, ersatz: models.heightfield,
    aufloesen: models.resolve, speicher, beiRueckfall: onFallback });
}

// Eine Tafel aus einer früheren Fassung (Stempelabdrücke [key, cx, cy] mit Größen-Kennungen) lädt und wird mit
// dem heutigen Griffel im Höhenfeld gerechnet (#43).
{
  const legacy = { actions: [['aL', 100, 120], ['sL', 140, 150], ['fK', 300, 220], null, ['a', 280, 200], ['s', 290, 210],
    ['d', 330, 190, 30, 'stempel-v1'], ['eM', 400, 100], ['dK', 3, 398], ['aK', 560, 0], ['fM', 200, 300]], cursor: 10 };
  const storage = profile({ [key]: JSON.stringify(legacy) });
  const board = context.boardStorage(storage).open(key, models.valid);
  board.claim();
  assert.equal(board.state, 'saved', 'Alter Verlauf ist gültig');
  const today = legacy.actions.map(a => a && [...run('Griffel').aufloesen(a), 'hoehenfeld-v2']);
  for (const cursor of [3, 10, 4, 11]) {
    const e = engine(), f = engine();
    e.ziel(key, board.journal.actions, cursor);
    f.ziel(otherKey, today, cursor);
    assert.deepEqual(e.fields, f.fields, 'Frühere Tafel wie mit heutigen Kennungen bei Cursor ' + cursor);
  }
  assert(models.valid(['a2', 1, 2, 25, 'hoehenfeld-v2']));
  assert(!models.valid(['a2', 1, 2, 61]), 'Winkel außerhalb des Bereichs');
  assert(!models.valid(['a2', 1, 2, 11.5]), 'Nur ganze Grad');
  assert(!models.valid(['a2', 1, 2, 11, 'unbekannt']), 'Unbekanntes Modell');
}

// Live-Tafel: Rückgängig rechnet vom nächsten Zwischenstand aus, gespeicherte Stände sparen das Rechnen beim Laden.
const live = [];
for (let i = 0; i < 60; i++) live.push([['a3', 's2', 'd3'][i % 3], 60 + (i * 47) % 440, 60 + (i * 29) % 280, 6 + (i * 5) % 50, 'hoehenfeld-v2']);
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
  const sim = live.slice(0, 4).map(a => [...a.slice(0, 4), 'mpm-webgpu-v3']);
  const slowly = engine({ extra: { 'mpm-webgpu-v3': slow } });
  for (let c = 1; c <= 4; c++) await slowly.ziel(key, sim, c);
  const quickly = engine({ extra: { 'mpm-webgpu-v3': slow } });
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
  const fallback = engine({ extra: { 'mpm-webgpu-v3': slow }, onFallback: (index, action) => {
    if (action !== journal[index]) return false; action[4] = 'hoehenfeld-v2'; retagged.push(index); return true; } });
  await fallback.ziel(key, journal, 4);
  assert.deepEqual(retagged, [0, 1, 2, 3]);
  assert(journal.every(a => a[4] === 'hoehenfeld-v2'));
  const plain = engine();
  plain.ziel(key, journal, 4);
  assert.deepEqual(fallback.fields, plain.fields);
  // Ältere Simulationsabdrücke ohne Grafikkarte: Höhenfeld als Ersatz, die Kennung bleibt.
  const substitute = engine({ extra: { 'mpm-webgpu-v3': slow } });
  await substitute.ziel(key, sim, 4);
  assert.equal(substitute.statistik.ersatz, 4);
  assert(sim.every(a => a[4] === 'mpm-webgpu-v3'));
}

// Einzelne Keile ändern: löschen und verschieben ergeben dieselbe Tafel wie ein Verlauf, der gleich so geschrieben wurde.
{
  const e = engine({ speicher: memoryStates() }), changed = [...live.slice(0, 30), ['weg', 12], ['verschoben', 20, 300, 222], ['verschoben', 20, 310, 200], live[31]];
  const direct = live.slice(0, 30).map((a, i) => i === 20 ? [a[0], 310, 200, ...a.slice(3)] : a).filter((_, i) => i !== 12);
  await e.ziel(key, live, 30);
  const before = e.fields.slice();
  for (const [cursor, plainActions] of [[34, [...direct, live[31]]], [33, direct], [30, live.slice(0, 30)]]) {
    const f = engine();
    await e.ziel(key, changed, cursor, { speichern: true });
    await f.ziel(key, plainActions, plainActions.length);
    assert.deepEqual(e.fields, f.fields, 'Geänderte Tafel bei Cursor ' + cursor);
  }
  assert.deepEqual(e.fields, before, 'Rückgängig stellt die Keile wieder her');
  await e.idle();
  e.statistik.abdruecke = 0;
  await e.ziel(key, changed, 34);
  assert.equal(e.statistik.abdruecke, 0, 'Wiederholen nutzt den gemerkten Stand');
  // Nach „Tafel leeren“ zählen die Stellen neu. Änderungen an fehlenden Keilen bleiben ohne Wirkung.
  const wirksam = run('wirksameKeile');
  assert.deepEqual(plain(wirksam([live[0], live[1], ['weg', 0], ['weg', 0], ['verschoben', 0, 1, 1]])), [{ index: 1, aktion: live[1] }]);
  const cleared = engine();
  cleared.ziel(key, [live[0], null, live[1], live[2], ['weg', 0]], 5);
  const only = engine();
  only.ziel(key, [live[2]], 1);
  assert.deepEqual(cleared.fields, only.fields);
  assert(models.valid(['weg', 3]) && models.valid(['verschoben', 3, 5, 5]));
  for (const bad of [['weg'], ['weg', -1], ['weg', 1, 2], ['verschoben', 1, 2], ['verschoben', 1, nx, 2]]) assert(!models.valid(bad), JSON.stringify(bad));
}

// Tafelgröße: Keile behalten ihren Abstand zur Mitte, hin und zurück. Was nicht passt, wird nicht abgeschnitten.
{
  const { TafelGroessen } = createRequire(import.meta.url)('./tafelkoerper.js'), wirksam = run('wirksameKeile');
  const start = { actions: [live[0], ['verschoben', 0, 100, 100], null, live[1]], cursor: 4 };
  const larger = TafelGroessen.umrechnen(start, 'quittung', 'liste', wirksam);
  assert.equal(larger.gekuerzt, false);
  assert.deepEqual(larger.actions[3].slice(1, 3), [live[1][1] + 80, live[1][2] + 520]);
  assert.deepEqual(larger.actions[1], ['verschoben', 0, 180, 620]);
  assert.deepEqual(plain(TafelGroessen.umrechnen(larger, 'liste', 'quittung', wirksam).actions), plain(start.actions));
  const edge = ['a1', 5, 5, 11, 'hoehenfeld-v2'];
  assert.equal(TafelGroessen.umrechnen({ actions: [edge], cursor: 1 }, 'liste', 'quittung', wirksam), null, 'Keil am Rand passt nicht');
  const old = TafelGroessen.umrechnen({ actions: [edge, null], cursor: 2 }, 'liste', 'quittung', wirksam);
  assert.deepEqual(plain(old), { actions: [], cursor: 0, gekuerzt: true }, 'Nicht mehr sichtbare Keile verhindern die kleine Tafel nicht');
  // Tafeln früherer Größen kommen vollständig in die Mitte der kleinsten echten Tafel, samt Rückgängig und Einstellungen.
  for (const [id, { nx: w, ny: h }] of [['klein', { nx: 561, ny: 401 }], ['mittel', { nx: 1121, ny: 801 }], ['gross', { nx: 1281, ny: 1441 }]]) {
    const corners = [['a1', 0, 0, 11, 'hoehenfeld-v1'], null, ['d2', w - 1, h - 1, 43], ['weg', 0], ['verschoben', 0, 3, 4]];
    const moved = TafelGroessen.erneuern({ actions: corners, cursor: 3, winkel: { a: 7 }, ...(id === 'klein' ? {} : { groesse: id }) });
    const dx = (1441 - w) / 2, dy = (1521 - h) / 2;
    assert.deepEqual(moved, { actions: [['a1', dx, dy, 11, 'hoehenfeld-v1'], null, ['d2', w - 1 + dx, h - 1 + dy, 43], ['weg', 0], ['verschoben', 0, 3 + dx, 4 + dy]],
      cursor: 3, winkel: { a: 7 }, groesse: 'quittung' }, id);
    assert.equal(TafelGroessen.erneuern(moved), moved);
  }
  // Beim Öffnen gehoben, gespeichert erst mit der nächsten Änderung.
  {
    const text = JSON.stringify({ actions: [live[0]], cursor: 1 }), store = profile({ [key]: text });
    const board = context.boardStorage(store, { erneuern: TafelGroessen.erneuern }).open(key, () => true);
    board.claim();
    assert.equal(board.journal.groesse, 'quittung');assert.deepEqual(stored(store), JSON.parse(text));
    assert(board.undo());assert.equal(board.state, 'saved');
    assert.deepEqual(plain(stored(store)), plain({ ...TafelGroessen.erneuern(JSON.parse(text)), cursor: 0 }));
  }
  // Ein Verlauf wird mit den Maßen seiner Größe geprüft.
  const storage = profile({ [key]: JSON.stringify({ actions: [['a1', 1200, 1400]], cursor: 1, groesse: 'gross' }) });
  const board = context.boardStorage(storage).open(key, (a, journal) => journal.groesse === 'gross' && a[1] < 1281);
  board.claim();
  assert.equal(board.state, 'saved');
  assert(board.replace({ actions: [], cursor: 0 }));
  assert.deepEqual(stored(storage), { actions: [], cursor: 0 });
}

console.log('Tafelspeicher: Speicherfehler mit Vorlagenwechsel, Neuladen, Schutz vor fremdem Stand, unlesbarer Speicher und fehlende Sperre bestanden. Tafelstand: frühere Stempeltafeln mit dem heutigen Griffel, Rückgängig über Zwischenstände, gespeicherte Stände beim Laden, gesperrtes IndexedDB, asynchrones Modell mit Rückfall, geänderte Keile, Tafelgrößen.');
