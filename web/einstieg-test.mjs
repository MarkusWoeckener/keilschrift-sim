import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Erste Schritte ohne Browser: Jeder Schritt liegt auf der Tafel und lässt sich mit den genannten Tasten und den
// Tiefen des Griffels beim Grundwinkel lösen. Dazu die Rückmeldungen. Aufruf: node web/einstieg-test.mjs
const context = vm.createContext({});
for (const file of ['griffelform.js', 'haustiere/belege.js', 'vergleich.js', 'einstieg.js'])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
const { Einstieg, Griffel, keilVergleich } = vm.runInContext('({Einstieg,Griffel,keilVergleich})', context);
const mitte = p => [0, 1].map(k => (p[0][k] + p[1][k] + p[2][k]) / 3);
// Vergleich rechnet mit y nach oben, die Umrisse des Kurses zählen y nach unten.
const hoch = k => ({ stellung: k.stellung, punkte: k.punkte.map(([x, y]) => [x, 9 - y]) });
const setze = (key, [x, y]) => {
  const u = Griffel.umriss(key, Griffel.posen[key].winkel), [mx, my] = mitte(u);
  return { stellung: Griffel.posen[key].stellung, punkte: u.map(([a, b]) => [a + x - mx, b + y - my]) };
};
for (const s of Einstieg.SCHRITTE) {
  const keile = s.keile(), ziel = keile.map(hoch);
  for (const p of keile.flatMap(k => k.punkte)) assert(p[0] > 0 && p[0] < 12.6 && p[1] > 0 && p[1] < 9, s.id + ': auf der Tafel');
  assert.deepEqual([...new Set(keile.map(k => k.stellung.toUpperCase()))].sort().join(), [...s.tasten].sort().join(), s.id + ': genannte Tasten');
  const eigene = ziel.map(z => [1, 2, 3].map(n => setze(z.stellung + n, mitte(z.punkte))).find(k => keilVergleich([z], [k]).passend.length));
  assert(eigene.every(Boolean), s.id + ': jeder Keil mit einer der drei Tiefen erreichbar');
  const e = keilVergleich(ziel, eigene);
  assert.equal(e.passend.length, ziel.length, s.id + ': lösbar');
  assert(Einstieg.rueckmeldung(e, keile, eigene.length).fertig);
}
const [erster] = Einstieg.SCHRITTE, keile = erster.keile(), ziel = keile.map(hoch), m = mitte(ziel[0].punkte);
const sagt = (...eigene) => Einstieg.rueckmeldung(keilVergleich(ziel, eigene), keile, eigene.length);
assert.equal(sagt().text, '');
assert.match(sagt(setze('s2', m)).text, /falsche Richtung.*waagerecht \(A\)/);
assert.match(sagt(setze('a1', m)).text, /zu kurz.*größere/);
assert.match(sagt(setze('a2', [m[0] + 4, m[1]])).text, /neben dem Umriss/);
assert.match(sagt(setze('a2', m), setze('a2', [m[0] + 4, m[1]])).text, /Geschafft.*zu viel/);
console.log('Erste Schritte: ' + Einstieg.SCHRITTE.length + ' Schritte lösbar, Rückmeldungen geprüft.');
