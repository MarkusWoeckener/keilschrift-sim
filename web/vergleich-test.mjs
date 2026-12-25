import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

// Keile prüfen ohne Browser: passende, fehlende, falsch gestellte und überzählige Keile.
const { keilVergleich, keilAusrichtung, vergleichText } = createRequire(import.meta.url)('./vergleich.js');
const keil = (stellung, x, y, l = 4) => ({ stellung, punkte: [[x, y + .5], [x, y - .5], [x + l, y]] });
const vorlage = [keil('a', 0, 0), keil('a', 0, 5), keil('s', 10, 0), keil('d', 20, 0, 1.5)];

const genau = keilVergleich(vorlage, vorlage.map(k => ({ ...k })));
assert.equal(genau.passend.length, 4);
assert.deepEqual([genau.fehlend, genau.andereStellung, genau.ueberzaehlig], [[], [], []]);
assert.equal(vergleichText(genau, 4), '4 Keile von 4 passen.');

// Leicht versetzt passt noch, weit daneben nicht.
assert.equal(keilVergleich([vorlage[0]], [keil('a', .8, .4)]).passend.length, 1);
assert.deepEqual(keilVergleich([vorlage[0]], [keil('a', 4, 3)]).fehlend, [0]);

// Richtige Stelle und Stellung, aber deutlich zu kurz oder zu lang.
const mitteGleich = l => keil('a', (4 - l) / 3, 0, l);
const laengen = keilVergleich([vorlage[0]], [mitteGleich(1.5)]);
assert.deepEqual(laengen.andereLaenge, [{ vorlage: 0, geschrieben: 0, kurz: true }]);
assert.deepEqual([laengen.passend, laengen.fehlend, laengen.ueberzaehlig], [[], [], []]);
assert.match(vergleichText(laengen, 1), /^0 Keile von 1 passen\. 1 Keil zu kurz \(blau\)/);
assert.equal(keilVergleich([vorlage[0]], [mitteGleich(8)]).andereLaenge[0].kurz, false);
for (const l of [2.6, 6.5]) assert.equal(keilVergleich([vorlage[0]], [mitteGleich(l)]).passend.length, 1, 'Kleine Unterschiede passen');

// Falsche Stellung am richtigen Ort, ein Keil fehlt, einer zu viel.
const e = keilVergleich(vorlage, [keil('a', 0, 0), keil('a', 0, 5), keil('a', 10, 0), keil('e', 40, 40)]);
assert.deepEqual(e.passend.map(p => p.vorlage), [0, 1]);
assert.deepEqual(e.andereStellung, [{ vorlage: 2, geschrieben: 2 }]);
assert.deepEqual(e.fehlend, [3]);
assert.deepEqual(e.ueberzaehlig, [3]);
assert.equal(vergleichText(e, 4), '2 Keile von 4 passen. Es fehlt 1 Keil (rot umrandet). 1 Keil an der richtigen Stelle, aber mit anderer Griffelstellung (orange). 1 Keil ohne Gegenstück in der Vorlage (violett).');

// Ein geschriebener Keil zählt nur einmal, auch wenn zwei Vorlagenkeile nah beieinander liegen.
const doppelt = keilVergleich([keil('a', 0, 0), keil('a', 0, .3)], [keil('a', 0, .1)]);
assert.equal(doppelt.passend.length, 1);
assert.equal(doppelt.fehlend.length, 1);
assert.equal(vergleichText(doppelt, 2), '1 Keil von 2 passt. Es fehlt 1 Keil (rot umrandet).');

// Automatisch ausrichten: verkleinert, verschoben, mit zitternder Hand, zwei Keile fehlen, dazu eine fremde Zeile darunter.
{
  let zahl = 7;
  const zufall = () => (zahl = (zahl * 16807) % 2147483647) / 2147483647 - .5;
  const zeile = Array.from({ length: 24 }, (_, i) => keil('asdfe'[(i * 7) % 5], -30 + i * 2.5 + zufall(), (i * 5) % 7 - 3, 2 + (i % 3)));
  const lage = (k, f, x, y, s) => ({ stellung: k.stellung, punkte: (([dx, dy]) => k.punkte.map(p => [p[0] * f + x + dx, p[1] * f + y + dy]))([s * zufall(), s * zufall()]) });
  const eigene = [...zeile.slice(0, 22).map(k => lage(k, .37, 3, 6, .15)), ...zeile.slice(5).map(k => lage({ ...k, stellung: 'sad'[Math.abs(Math.round(k.punkte[0][0])) % 3] }, .37, 1, 1.5, .4))];
  const fit = keilAusrichtung(zeile, eigene);
  assert(Math.abs(fit.faktor - .37) < .01 && Math.abs(fit.x - 3) < .12 && Math.abs(fit.y - 6) < .12, JSON.stringify(fit));
  assert(fit.treffer >= 20);
  assert.equal(keilAusrichtung(zeile, eigene.slice(0, 1)), null, 'Ein Keil reicht nicht');
  assert.equal(keilAusrichtung([keil('a', 0, 0), keil('a', 0, 5)], [keil('s', 0, 0), keil('s', 0, 5)]), null, 'Keine gleiche Stellung');
}
console.log('Keile prüfen: passend, fehlend, andere Stellung, überzählig und automatisch ausrichten geprüft.');
