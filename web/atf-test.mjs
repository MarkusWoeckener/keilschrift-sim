import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { zeichenliste } from '../tools/zeichenliste.mjs';

// ATF-Vorlagen ohne Browser: Zeilen lesen, Lesungen über die Oracc-Zeichenliste in Keilschrift umsetzen,
// Schrift je Sprache, eigener Schreibverlauf je Tafel, Lizenztext der eingebetteten Schriften.
const context = vm.createContext({});
for (const file of ['atf/zeichenliste.js', 'atf/atf.js', 'atf/lizenz.js'])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
const Atf = vm.runInContext('Atf', context);
const plain = value => JSON.parse(JSON.stringify(value));

// Haustier-Übung: drei Zeilen, Übersetzungen, Zustandsangaben.
const [haus] = Atf.liesATF(`&P228735 = UM 29-16-294
#atf: lang sux
@tablet
@obverse
$ beginning broken
2. udu ad4
#tr.de: Lahmes Schaf
3. udu ku5-ku5-ra2
#tr.en: lame sheep
4. udu ri-ri-ga
$ rest of obverse broken`);
assert.equal(haus.nummer, 'P228735');
assert.equal(haus.sprache, 'sux');
const zeilen = haus.teile.filter(t => t.art === 'zeile');
assert.deepEqual(plain(zeilen.map(z => z.nr)), ['2', '3', '4']);
assert.deepEqual(plain(zeilen.map(z => Atf.zeichenText(z))), ['𒇻 𒍞', '𒇻 𒋻𒋻𒁺', '𒇻 𒊑𒊑𒂵']);
assert.deepEqual(plain(zeilen.map(z => z.uebersetzung)), ['Lahmes Schaf', 'lame sheep', ''], 'Deutsch vor Englisch, sonst leer');
assert.deepEqual(plain(haus.teile.filter(t => t.art === 'zustand').map(t => t.text)), ['Anfang weggebrochen', 'Rest der Vorderseite weggebrochen']);
assert.equal(zeilen[0].seite, 'Vorderseite');
assert.equal(Atf.nachschlagen('udu').name, 'LU');

// Umschrift: Deutezeichen, Zahlen, Zeichennamen, Bruch, Beschädigung, Unsicherheit, x-Lesung mit Zeichenangabe.
const [probe] = Atf.liesATF(`#atf: lang akk-x-neoass
1. {d}en-lil2 3(disz) |SZU.HA| dulx(LU) [udu] ad4# sza3? x [...] _LUGAL_ %sux ka`);
const zeile = probe.teile[0];
const zeichen = zeile.woerter.flat();
assert.deepEqual(plain(zeichen.map(z => [z.art, z.text])), [
  ['deutezeichen', 'd'], ['zeichen', 'en'], ['zeichen', 'lil₂'], ['zahl', '3(diš)'], ['zeichen', '|ŠU.ḪA|'],
  ['zeichen', 'dulₓ'], ['zeichen', 'udu'], ['zeichen', 'ad₄'], ['zeichen', 'ša₃'], ['unlesbar', 'x'], ['bruch', '…'],
  ['zeichen', 'LUGAL'], ['zeichen', 'ka']]);
assert.equal(zeichen[0].bedeutung, 'Gott');
assert.equal(zeichen[6].weg, true, '[udu] ist weggebrochen');
assert.equal(zeichen[7].weg, false, 'Nach ] ist die Zeile wieder erhalten');
assert.equal(zeichen[7].beschaedigt, true);
assert.equal(zeichen[8].unsicher, true);
assert.equal(Atf.eintrag(zeichen[5]).treffer.name, 'LU', 'dulₓ(LU) über die Zeichenangabe');
assert.equal(Atf.eintrag(zeichen[4]).uni, '𒋗𒄩', 'Zusammengesetztes Zeichen aus seinen Teilen');
assert.equal(Atf.eintrag(zeichen[3]).uni, '𒐈');
assert.equal(Atf.zeichenText(zeile), '𒀭𒂗𒆤 𒐈 𒋗𒄩 𒇻 𒍞 𒊮 𒈗 𒅗', 'Weggebrochenes, Unlesbares und Lücken fehlen');
assert.equal(Atf.nachschlagen('gibtsnicht'), null);
// Zahlen: 12 als ein Zehner und zwei Einer, nicht gekürzt. Werte ohne Darstellung bleiben leer statt falsch.
const zahl = t => Atf.eintrag(Atf.liesZeile(t)[0][0]).uni;
assert.equal(zahl('12'), Atf.nachschlagen('1(u)').uni + Atf.nachschlagen('2(disz)').uni);
assert.equal(zahl('30'), Atf.nachschlagen('3(u)').uni);
// Ab 60 im 60er-System der Verwaltungstexte: geš₂ 60, geš'u 600, šar₂ 3600, šar'u 36000.
assert.equal(zahl('120'), Atf.nachschlagen('2(gesz2)').uni);
assert.equal(zahl('75'), ['1(gesz2)', '1(u)', '5(disz)'].map(t => Atf.nachschlagen(t).uni).join(''));
assert.deepEqual([...Atf.sechziger(40000)], ['1(szaru)', '1(szar2)', '6(gesz2)', '4(u)']);
assert.deepEqual([...Atf.sechziger(3661)], ['1(szar2)', '1(gesz2)', '1(disz)']);
assert.equal(zahl('400000'), '', 'Zu groß: kein falscher Wert');
assert.equal(zahl('3(disz)'), '𒐈');
// Zeichennamen gehen vor gleich geschriebenen Lesungen, H in Namen wie in der OSL.
assert.equal(Atf.nachschlagen('USZ2').uni, '𒍗', 'UŠ₂ ist das Zeichen UŠ₂, nicht die Lesung uš₂');
assert.equal(Atf.nachschlagen('usz2').name, 'TIL', 'Die Lesung uš₂ bleibt TIL');
assert.equal(Atf.nachschlagen('|SZE.HU|').uni, '𒊻', 'Eigener Eintrag vor den Teilen');
assert.equal(Atf.nachschlagen('|A×HA|').uni, '𒀄');

// Mehrere Texte in einer Datei, Seiten und Spalten. Ohne nummerierte Zeilen gibt es keinen Text.
const mehrere = Atf.liesATF(`&P1 = Erster
1. a
&P2 = Zweiter
@reverse
@column 2
1'. na
#note: Bemerkung
&P3 = Leer
$ blank space`);
assert.deepEqual(plain(mehrere.map(t => t.nummer)), ['P1', 'P2']);
const r = mehrere[1].teile.find(t => t.art === 'zeile');
assert.deepEqual(plain([r.nr, r.seite, r.spalte]), ["1'", 'Rückseite', 'Spalte 2']);
assert.deepEqual(plain(Atf.liesATF('Das ist keine ATF-Datei.')), []);

// Schrift passend zur Sprache.
assert.deepEqual(plain(['sux', 'akk-x-oldbab', 'akk-x-neoass', 'akk-x-neobab', 'hit', 'sux-x-ur3', 'akk', 'qpn'].map(Atf.stilFuerSprache)),
  ['ob', 'ob', 'na', 'nb', 'hit', 'ur3', 'na', 'noto']);

// CDLI nennt oft nur „akk“: Die Epoche kommt dann aus bekannten Werkreihen im Namen oder von Hand.
const nur = name => ({ sprache: 'akk', name });
assert.deepEqual(plain(['ARM 01, 001', 'RIME 4.03.06.add21 (Codex Hammurapi) composite', 'AbB 01, 005', 'SAA 01, 001', 'CT 02, 01', 'Armband'].map(n => Atf.stilAusName(nur(n)))),
  ['ob', 'ob', 'ob', 'na', '', '']);
assert(Atf.ohneEpoche(nur('x')) && !Atf.ohneEpoche({ sprache: 'akk-x-oldbab' }) && !Atf.ohneEpoche({ sprache: 'sux' }) && !Atf.ohneEpoche(null));

// Jede Tafel hat ihren eigenen Schreibverlauf: nach &P-Nummer, sonst nach dem Text.
assert.equal(Atf.tafelSchluessel(haus, 'egal'), 'P228735');
const ohne = Atf.liesATF('1. a')[0];
assert.match(Atf.tafelSchluessel(ohne, '1. a'), /^text-[0-9a-z]+$/);
assert.equal(Atf.tafelSchluessel(ohne, '1. a'), Atf.tafelSchluessel(ohne, '1. a'));
assert.notEqual(Atf.tafelSchluessel(ohne, '1. a'), Atf.tafelSchluessel(ohne, '1. na'));

// Zeichenliste: nur Unicode-Keilschrift, keine privaten Codepunkte oder Platzhalter.
const liste = vm.runInContext('Zeichenliste', context);
assert(liste.z.length > 3000);
for (const [name, uni] of liste.z)
  assert([...uni].every(c => c.codePointAt(0) >= 0x12000 && c.codePointAt(0) <= 0x1254F), name + ' nur Keilschrift');

// Häufige Lesungen, deren Zeichen in der OSL noch eine Form mit @form+ haben: Das Hauptzeichen muss erhalten bleiben.
for (const [lesung, uni] of [['asz', '𒀸'], ['ina', '𒀸'], ['rum', '𒀸'], ['AŠ', '𒀸'], ['1(asz)', '𒀸'], ['u3', '𒅇'], ['8(disz)', '𒐍']])
  assert.equal(Atf.nachschlagen(lesung)?.uni, uni, lesung);
const klein = zeichenliste('@sign AŠ\n@ucun\t𒀸\n@v\taš\n@form+ AŠ@c\n@v\taš@c\n@ucun\t𒕐\n@@\n@end sign');
assert.deepEqual(klein, { z: [['AŠ', '𒀸']], v: 'asz 0' }, '@form+ überschreibt das Hauptzeichen nicht');

// Der Lizenztext in der App entspricht web/schriften/OFL.txt.
assert.equal(vm.runInContext('OflText', context), readFileSync(new URL('schriften/OFL.txt', import.meta.url), 'utf8'));

// Keildaten zu den Schriften: jedes Zeichen hat Breite und vollständige Keile, häufige Zeichen die richtige Zahl.
vm.runInContext(readFileSync(new URL('atf/keildaten.js', import.meta.url), 'utf8'), context);
const Keildaten = plain(vm.runInContext('Keildaten', context));
assert.deepEqual(Object.values(Keildaten).map(d => Object.keys(d.z).length), [466, 982]);
for (const { z } of Object.values(Keildaten)) for (const [c, d] of Object.entries(z))
  assert(d[1] >= 0 && d.length >= 7 && (d.length - 2) % 5 === 0 && d.every(Number.isFinite), c);
for (const [c, n] of Object.entries({ '𒁹': 1, '𒀀': 3, '𒀭': 4, '𒇻': 6, '𒋻': 3, '𒂵': 13 })) assert.equal((Keildaten.ob.z[c].length - 2) / 5, n, c);

console.log('ATF: Zeilen, Zeichen, Schriftwahl, Tafelschlüssel, Lizenztext und Keildaten geprüft.');
