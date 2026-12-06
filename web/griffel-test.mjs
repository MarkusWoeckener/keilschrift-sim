import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Griffelauswahl ohne Browser: dieselben Regeln gelten für Tasten und Schaltflächen.
const context = vm.createContext({});
for (const file of ['haustiere/belege.js', 'griffel.js']) {
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
}
const types = vm.runInContext('sheepLesson.types', context);
const group = () => context.stylusSelection(types, { a: 'a', s: 's', d: 'd' });
const animals = () => context.stylusSelection(types);
const plain = value => JSON.parse(JSON.stringify(value));

// Größenfolge je Vorlage: groß nach klein, bei N5147 zuerst die Vorlagengröße.
assert.deepEqual(plain(animals().choices), {
  a: ['aL', 'aM', 'aK'], s: ['sL', 'sK'], d: ['dK'], f: ['fL', 'fM', 'fK'], e: ['eM'],
});
assert.deepEqual(plain(group().choices), {
  a: ['a', 'aL', 'aM', 'aK'], s: ['s', 'sL', 'sK'], d: ['d', 'dK'],
});
assert.equal(group().has('f'), false);
assert.equal(animals().has('f'), true);

// Erneutes Wählen der aktiven Haltung schaltet weiter und springt nach der kleinsten Größe zum Anfang.
function cycle(selection, direction, labels) {
  for (const [index, label] of [...labels, labels[0]].entries()) {
    selection.choose(direction);
    assert.equal(selection.describe(),
      `${direction.toUpperCase()} · ${label} (${index % labels.length + 1} von ${labels.length})`);
  }
}
{
  const selection = group();
  cycle(selection, 'a', ['Vorlagengröße', 'lang', 'mittel', 'kurz']);
  cycle(selection, 's', ['Vorlagengröße', 'lang', 'kurz']);
  cycle(selection, 'd', ['Vorlagengröße', 'kompakt']);
}
{
  const selection = animals();
  cycle(selection, 'a', ['lang', 'mittel', 'kurz']);
  cycle(selection, 'f', ['lang', 'mittel', 'kurz']);
  cycle(selection, 's', ['lang', 'kurz']);
  cycle(selection, 'd', ['kompakt']);
  cycle(selection, 'e', ['mittel']);
}

// Beim Laden ist A aktiv, aber noch nicht gewählt: der erste Druck auf A bleibt bei der Größe.
{
  const selection = group();
  assert.equal(selection.direction, 'a');
  assert.equal(selection.key, 'a');
  selection.choose('a');
  assert.equal(selection.key, 'a');
  selection.choose('a');
  assert.equal(selection.key, 'aL');
}

// Zuletzt verwendete Größe je Haltung bleibt beim Haltungswechsel erhalten.
{
  const selection = animals();
  selection.choose('a'); selection.choose('a'); selection.choose('a');
  assert.equal(selection.describe(), 'A · kurz (3 von 3)');
  selection.choose('s');
  assert.equal(selection.key, 'sL');
  selection.choose('a');
  assert.equal(selection.describe(), 'A · kurz (3 von 3)');
  assert.deepEqual(plain(selection.variants()), { a: 'aK', s: 'sL', d: 'dK', f: 'fL', e: 'eM' });
}

// Gespeicherte Größen gelten je Vorlage. Unbekannte Kennungen fallen auf die größte Variante zurück.
{
  const selection = group();
  selection.choose('s'); selection.choose('d');
  selection.restore({ a: 'aK', s: 'fK', d: 'dK', f: 'fM' }, 'a');
  assert.equal(selection.direction, 'a');
  assert.equal(selection.key, 'aK');
  assert.deepEqual(plain(selection.variants()), { a: 'aK', s: 's', d: 'dK' });
  selection.choose('a');
  assert.equal(selection.key, 'aK', 'Nach dem Laden wählt der erste Druck nur die Haltung');
  selection.choose('a');
  assert.equal(selection.key, 'a');
  selection.restore(undefined);
  assert.deepEqual(plain(selection.variants()), { a: 'a', s: 's', d: 'd' });
  assert.equal(selection.direction, 'a');
}
{
  const selection = animals();
  selection.choose('d');
  selection.restore({ a: 'aM' });
  assert.equal(selection.direction, 'd', 'Ohne Angabe bleibt die Haltung erhalten');
  selection.restore({}, 'x');
  assert.equal(selection.direction, 'a', 'Unbekannte Haltung fällt auf A zurück');
}
assert.throws(() => animals().choose('x'));

console.log('Größenfolgen, Weiterschalten und gemerkte Größen beider Vorlagen stimmen.');
