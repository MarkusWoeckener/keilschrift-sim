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

console.log('Tafelspeicher: Speicherfehler mit Vorlagenwechsel, Neuladen, Schutz vor fremdem Stand, unlesbarer Speicher und fehlende Sperre bestanden.');
