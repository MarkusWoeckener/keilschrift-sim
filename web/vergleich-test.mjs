import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Keile prüfen ohne Browser: passende, fehlende, falsch gestellte und überzählige Keile.
const { keilVergleich, vergleichText } = createRequire(import.meta.url)('./vergleich.js');
const keil = (stellung, x, y, l = 4) => ({ stellung, punkte: [[x, y + .5], [x, y - .5], [x + l, y]] });
const vorlage = [keil('a', 0, 0), keil('a', 0, 5), keil('s', 10, 0), keil('d', 20, 0, 1.5)];

const genau = keilVergleich(vorlage, vorlage.map(k => ({ ...k })));
assert.equal(genau.passend.length, 4);
assert.deepEqual([genau.fehlend, genau.andereStellung, genau.ueberzaehlig], [[], [], []]);
assert.equal(vergleichText(genau, 4), '4 Keile von 4 passen.');

// Leicht versetzt passt noch, weit daneben nicht.
assert.equal(keilVergleich([vorlage[0]], [keil('a', .8, .4)]).passend.length, 1);
assert.deepEqual(keilVergleich([vorlage[0]], [keil('a', 4, 3)]).fehlend, [0]);

// Falsche Stellung am richtigen Ort, ein Keil fehlt, einer zu viel.
const e = keilVergleich(vorlage, [keil('a', 0, 0), keil('a', 0, 5), keil('a', 10, 0), keil('e', 40, 40)]);
assert.deepEqual(e.passend.map(p => p.vorlage), [0, 1]);
assert.deepEqual(e.andereStellung, [{ vorlage: 2, geschrieben: 2 }]);
assert.deepEqual(e.fehlend, [3]);
assert.deepEqual(e.ueberzaehlig, [3]);
assert.equal(vergleichText(e, 4), '2 Keile von 4 passen. Es fehlt 1 Keil (rot umrandet). 1 Keil an der richtigen Stelle, aber mit anderer Griffelstellung (orange). 1 Keil ohne Gegenstück in der Vorlage.');

// Ein geschriebener Keil zählt nur einmal, auch wenn zwei Vorlagenkeile nah beieinander liegen.
const doppelt = keilVergleich([keil('a', 0, 0), keil('a', 0, .3)], [keil('a', 0, .1)]);
assert.equal(doppelt.passend.length, 1);
assert.equal(doppelt.fehlend.length, 1);
assert.equal(vergleichText(doppelt, 2), '1 Keil von 2 passt. Es fehlt 1 Keil (rot umrandet).');
console.log('Keile prüfen: passend, fehlend, andere Stellung und überzählig geprüft.');
