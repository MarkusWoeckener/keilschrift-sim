import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Griffelauswahl ohne Browser: dieselben Regeln gelten für Tasten und Schaltflächen.
const context = vm.createContext({});
for (const file of ['haustiere/belege.js', 'griffel.js', 'griffelform.js']) {
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
}
const types = vm.runInContext('sheepLesson.types', context);
const Griffel = vm.runInContext('Griffel', context);
const rule = { baseAngle: Griffel.grundwinkel, range: Griffel.bereichFuer };
const group = () => context.stylusSelection(types, { a: 'a', s: 's', d: 'd' }, rule);
const animals = () => context.stylusSelection(types, undefined, rule);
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
      `${direction.toUpperCase()} · ${label} (${index % labels.length + 1} von ${labels.length}) · ${Griffel.grundwinkel(selection.key)}°`);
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
  assert.equal(selection.describe(), 'A · kurz (3 von 3) · 6°');
  selection.choose('s');
  assert.equal(selection.key, 'sL');
  selection.choose('a');
  assert.equal(selection.describe(), 'A · kurz (3 von 3) · 6°');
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
// Griffelwinkel (#34): 1° je Schritt, Bereich 6° bis 60°, je Griffelkennung gemerkt, mit dem Verlauf wiederhergestellt.
{
  const selection = group();
  assert.equal(selection.angle, 11, 'Grundwinkel Keil');
  assert.equal(selection.describe(), 'A · Vorlagengröße (1 von 4) · 11°');
  assert.equal(selection.turn(1), true);
  assert.equal(selection.describe(), 'A · Vorlagengröße (1 von 4) · 12°');
  assert.equal(selection.turn(-2), true);
  assert.equal(selection.angle, 10);
  for (let i = 0; i < 10; i++) selection.turn(-1);
  assert.equal(selection.angle, 6, 'Flachster Winkel');
  assert.equal(selection.turn(-1), false, 'Am flachen Ende bleibt der Winkel stehen');
  for (let i = 0; i < 60; i++) selection.turn(1);
  assert.equal(selection.angle, 60, 'Steilster Winkel');
  assert.equal(selection.turn(1), false, 'Am steilen Ende bleibt der Winkel stehen');
  for (let i = 0; i < 35; i++) selection.turn(-1);
  assert.equal(selection.angle, 25);
  selection.choose('d');
  assert.equal(selection.angle, 43, 'Grundwinkel Winkelhaken');
  selection.turn(-3);
  selection.choose('a');
  assert.equal(selection.angle, 25, 'Winkel je Haltung gemerkt');
  selection.choose('a');
  assert.equal(selection.key, 'aL');
  assert.equal(selection.angle, Griffel.grundwinkel('aL'), 'Jede Größe hat ihren eigenen Grundwinkel');
  assert.deepEqual(plain(selection.angles()), { a: 25, d: 40 }, 'Nur abweichende Winkel werden gespeichert');
  const restored = group();
  restored.restore({ a: 'a', d: 'd' }, 'a', { ...plain(selection.angles()), s: 99, aM: 7.5, fK: 20 });
  assert.equal(restored.angle, 25, 'Winkel aus dem Verlauf');
  assert.deepEqual(plain(restored.angles()), { a: 25, d: 40 }, 'Ungültige und fremde Winkel fallen weg');
  restored.restore(undefined);
  assert.equal(restored.angle, 11, 'Ohne gespeicherten Verlauf gilt der Grundwinkel');
  // Liegt der Grundwinkel einer Größe unter 6° (aL), reicht ihr Bereich bis zu ihm.
  const animal = animals();
  assert.equal(animal.key, 'aL');
  assert.deepEqual(plain(Griffel.bereichFuer('aL')), [Griffel.grundwinkel('aL'), 60]);
  assert.equal(animal.turn(-1), false);
  assert.equal(animal.turn(1), true);
  assert.equal(animal.angle, Griffel.grundwinkel('aL') + 1);
}
assert.throws(() => animals().choose('x'));

console.log('Größenfolgen, Weiterschalten, gemerkte Größen und Griffelwinkel beider Vorlagen stimmen.');
