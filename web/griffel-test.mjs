import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Griffelauswahl ohne Browser (#43): ein Griffel für alle Vorlagen, Tiefen je Stellung, Winkel je Stellung.
const context = vm.createContext({});
for (const file of ['griffel.js', 'griffelform.js']) {
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
}
const Griffel = vm.runInContext('Griffel', context);
const select = () => context.stylusSelection(Griffel);
const plain = value => JSON.parse(JSON.stringify(value));

// Fünf Stellungen, Keile mit vier Tiefen, der Winkelhaken mit drei, von flach nach tief.
assert.deepEqual(plain(select().choices), {
  a: ['a1', 'a2', 'a3', 'a4'], s: ['s1', 's2', 's3', 's4'], d: ['d1', 'd2', 'd3'],
  f: ['f1', 'f2', 'f3', 'f4'], e: ['e1', 'e2', 'e3', 'e4'],
});
for (const [pose, { tiefen }] of Object.entries(Griffel.stellungen))
  assert(tiefen.every(([, t], i) => !i || t > tiefen[i - 1][1]), `${pose}: Tiefen aufsteigend`);

// Erneutes Wählen der aktiven Stellung schaltet weiter und springt nach der tiefsten Stufe zur flachsten.
function cycle(selection, direction, labels, angle) {
  for (const [index, label] of [...labels, labels[0]].entries()) {
    selection.choose(direction);
    assert.equal(selection.describe(),
      `${direction.toUpperCase()} · ${label} (${index % labels.length + 1} von ${labels.length}) · ${angle}°`);
  }
}
{
  const selection = select();
  const wedge = ['flach 0,2 mm', 'mittel 0,35 mm', 'tief 0,55 mm', 'sehr tief 0,85 mm'];
  for (const pose of ['a', 's', 'f', 'e']) cycle(selection, pose, wedge, 11);
  cycle(selection, 'd', ['flach 0,35 mm', 'mittel 0,5 mm', 'tief 0,65 mm'], 43);
}

// Beim Laden ist A aktiv, aber noch nicht gewählt: der erste Druck auf A bleibt bei der Tiefe.
{
  const selection = select();
  assert.equal(selection.direction, 'a');
  assert.equal(selection.key, 'a1');
  selection.choose('a');
  assert.equal(selection.key, 'a1');
  selection.choose('a');
  assert.equal(selection.key, 'a2');
}

// Zuletzt verwendete Tiefe je Stellung bleibt beim Stellungswechsel erhalten.
{
  const selection = select();
  selection.choose('a'); selection.choose('a'); selection.choose('a');
  assert.equal(selection.describe(), 'A · tief 0,55 mm (3 von 4) · 11°');
  selection.choose('s');
  assert.equal(selection.key, 's1');
  selection.choose('a');
  assert.equal(selection.key, 'a3');
  assert.deepEqual(plain(selection.variants()), { a: 'a3', s: 's1', d: 'd1', f: 'f1', e: 'e1' });
}

// Gespeicherte Tiefen. Größen früherer Fassungen zeigen auf die nächstliegende Tiefe, Unbekanntes auf die flachste.
{
  const selection = select();
  selection.choose('s'); selection.choose('d');
  selection.restore({ a: 'a2', s: 'sL', d: 'd', f: 'aK', e: 'x' }, 'a');
  assert.equal(selection.direction, 'a');
  assert.deepEqual(plain(selection.variants()), { a: 'a2', s: 's2', d: 'd3', f: 'f1', e: 'e1' });
  selection.choose('a');
  assert.equal(selection.key, 'a2', 'Nach dem Laden wählt der erste Druck nur die Stellung');
  selection.choose('a');
  assert.equal(selection.key, 'a3');
  selection.restore(undefined);
  assert.deepEqual(plain(selection.variants()), { a: 'a1', s: 's1', d: 'd1', f: 'f1', e: 'e1' });
  selection.choose('d');
  selection.restore({ a: 'a2' });
  assert.equal(selection.direction, 'd', 'Ohne Angabe bleibt die Stellung erhalten');
  selection.restore({}, 'x');
  assert.equal(selection.direction, 'a', 'Unbekannte Stellung fällt auf A zurück');
}

// Griffelwinkel (#34): 1° je Schritt, Bereich 3° bis 60°, je Stellung gemerkt, mit dem Verlauf wiederhergestellt.
{
  const selection = select();
  assert.equal(selection.angle, 11, 'Grundwinkel Keil');
  assert.equal(selection.turn(1), true);
  assert.equal(selection.describe(), 'A · flach 0,2 mm (1 von 4) · 12°');
  assert.equal(selection.turn(-2), true);
  assert.equal(selection.angle, 10);
  for (let i = 0; i < 10; i++) selection.turn(-1);
  assert.equal(selection.angle, 3, 'Flachster Winkel');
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
  assert.equal(selection.angle, 25, 'Winkel je Stellung gemerkt');
  selection.choose('a');
  assert.equal(selection.key, 'a2');
  assert.equal(selection.angle, 25, 'Eine andere Tiefe behält den Winkel der Stellung');
  assert.deepEqual(plain(selection.angles()), { a: 25, d: 40 }, 'Nur abweichende Winkel werden gespeichert');
  const restored = select();
  restored.restore({ a: 'a1', d: 'd1' }, 'a', { ...plain(selection.angles()), s: 99, f: 7.5, aK: 20 });
  assert.equal(restored.angle, 25, 'Winkel aus dem Verlauf');
  assert.deepEqual(plain(restored.angles()), { a: 25, d: 40 }, 'Ungültige und fremde Winkel fallen weg');
  restored.restore(undefined);
  assert.equal(restored.angle, 11, 'Ohne gespeicherten Verlauf gilt der Grundwinkel');
  // Frühere Fassungen: Winkel je Größe, die gemerkte Größe bringt ihren Winkel mit.
  restored.restore({ a: 'aL', s: 'sK' }, 'a', { aL: 25, aM: 30, fK: 40 });
  assert.equal(restored.key, 'a1');
  assert.deepEqual(plain(restored.angles()), { a: 25 }, 'Winkel der gemerkten früheren Größe');
  restored.restore({ a: 'aL' }, 'a', { a: 20, aL: 25 });
  assert.equal(restored.angle, 20, 'Ein Winkel der Stellung geht vor');
}
assert.throws(() => select().choose('x'));

console.log('Stellungen, Tiefenfolgen, Weiterschalten, gemerkte Tiefen und Griffelwinkel stimmen.');
