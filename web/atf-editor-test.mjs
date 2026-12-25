import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Sprachwissen des ATF-Editors ohne Browser: Zerlegen für die Syntaxfarben, Prüfung, Vorschläge,
// Erklärungen für Tooltips und die Gliederung der Vorschau. Aufruf: node web/atf-editor-test.mjs
const context = vm.createContext({});
for (const file of ['atf/zeichenliste.js', 'atf/atf.js', 'atf/beispiele.js', 'atf/editorsprache.js'])
  vm.runInContext(readFileSync(new URL(file, import.meta.url), 'utf8'), context, { filename: file });
const S = vm.runInContext('AtfSprache', context);
const beispiele = vm.runInContext('atfBeispiele', context);
const plain = value => JSON.parse(JSON.stringify(value));

// Jede Zeile zerfällt lückenlos in Teile: zusammen ergeben sie genau die Zeile (Farbschicht deckt den Text).
const probe = `&P228735 = UM 29-16-294
#atf: lang akk-x-neoass
@obverse
@column 1
$ 2 lines broken
1. {d}en-lil2 3(disz) |SZU.HA| dulx(LU) [udu] ad4# sza3? x [...] _LUGAL_ %sux ka <<a>> ⸢ab⸣ qqq
#tr.de: Test
# Kommentar
blah
1'. a-na be-li2-ia`;
const analyse = S.analysiere(probe);
const zeilen = probe.split('\n');
for (const [n, z] of analyse.zeilen.entries()) assert.equal(z.teile.map(t => t.text).join(''), zeilen[n], 'Zeile ' + (n + 1) + ' lückenlos');
for (const text of Object.values(beispiele))
  for (const [n, z] of S.analysiere(text).zeilen.entries()) assert.equal(z.teile.map(t => t.text).join(''), text.split('\n')[n]);
assert.deepEqual(plain(analyse.zeilen.map(z => z.art)),
  ['kopf', 'sprache', 'struktur', 'struktur', 'zustand', 'zeile', 'uebersetzung', 'kommentar', 'fremd', 'zeile']);

// Klassen der Umschrift: Deutezeichen, Lesung, Zahl, Zeichenname, Bruch, Markierung, unbekannt.
const art = roh => analyse.zeilen[5].teile.find(t => t.text === roh)?.k;
assert.equal(art('d'), 'det');
assert.equal(art('en'), 'lesung');
assert.equal(art('3(disz)'), 'zahl');
assert.equal(art('|SZU.HA|'), 'logo');
assert.equal(art('LUGAL'), 'logo');
assert.equal(art('x'), 'unlesbar');
assert.equal(art('...'), 'bruch');
assert.equal(art('#'), 'markierung');
assert.equal(art('%sux'), 'sprache');
assert.equal(art('qqq'), 'lesung unbekannt');
const udu = analyse.zeilen[5].teile.find(t => t.text === 'udu');
assert(udu.weg, '[udu] ist weggebrochen');
assert.equal(S.keilVon(udu), '', 'Weggebrochen: keine Keilschrift');
assert.equal(S.keilVon(analyse.zeilen[5].teile.find(t => t.text === 'ad4')), '𒍞');
assert(analyse.zeilen[5].teile.find(t => t.text === 'ad4').beschaedigt);
const getilgt = analyse.zeilen[5].teile.find(t => t.text === 'a' && t.zeichen);
assert(getilgt.getilgt, '<<a>> ist getilgt');
assert.equal(S.keilVon(getilgt), '', 'Getilgt: keine Keilschrift, wie in der Schreib-App');

// Prüfung: unbekannte Lesung, fremde Zeile; nichts zu den gültigen Zeilen.
assert.deepEqual(plain(analyse.hinweise.map(h => [h.zeile, h.art, h.meldung])), [
  [5, 'fehler', 'Lesung „qqq“ steht nicht in der Zeichenliste.'],
  [8, 'fehler', 'Diese Zeile ist kein ATF. Umschriftzeilen beginnen mit einer Nummer und Punkt, etwa „1. “.']
]);
const qqq = analyse.hinweise[0];
assert.equal(zeilen[5].slice(qqq.spalte, qqq.spalte + qqq.laenge), 'qqq', 'Hinweis zeigt genau auf das Wort');
for (const text of Object.values(beispiele)) assert.deepEqual(plain(S.analysiere(text).hinweise), [], 'Beispiele ohne Hinweise');
const fehler = S.analysiere(`1. udu\n#atf: lang xyz\n@foo\n2. [udu\n2. a]\n3. {d en`).hinweise;
assert.deepEqual(plain(fehler.map(h => h.meldung)), [
  'Ein ATF-Text beginnt mit einer Kopfzeile wie „&X000001 = Name“.',
  'Unbekannter Sprachcode „xyz“. Üblich sind etwa sux, akk, akk-x-oldbab, akk-x-neoass.',
  'Unbekannte Angabe „@foo“.',
  'Eckige Klammer [ ist in dieser Zeile nicht geschlossen.',
  'Zeilennummer 2. kommt auf dieser Seite schon vor.',
  'Schließende Klammer ] ohne öffnende [.',
  'Geschweifte Klammer { ist nicht geschlossen.'
]);

// Komma am Silbenende: is, = iṣ, it, = iṭ. Ein Komma nach anderen Buchstaben bleibt ein Fehler.
const komma = S.analysiere("&X000001 = K\n1. is,-s,a-ab#-[tu]\n2. u2-ba-li-it, SZA3 at,#\n3. t,up-pu\n4. udu, ad4");
assert.deepEqual(plain(komma.hinweise.map(h => [h.zeile, h.meldung])), [[4, 'Unerwartetes Zeichen „,“.']]);
assert.equal(S.umschriftAnzeige(komma.zeilen[1].teile.slice(komma.zeilen[1].zeichenAb)).slice(0, 5), 'iṣ-ṣa');

// Gleiche Nummer zweimal: beide Texte lägen auf derselben Tafel.
assert.match(S.analysiere('&X000007 = A\n1. udu\n&X000007 = B\n1. udu').hinweise.map(h => h.zeile + h.meldung).join(), /^2Die Nummer X000007 kommt schon vor/);

// Nackte Zahl ab 60: Hinweis auf die eindeutige 60er-Schreibweise, Tooltip mit der Zerlegung.
const sechzig = S.analysiere('&X000001 = Z\n1. 75 udu');
assert.deepEqual(plain(sechzig.hinweise.map(h => [h.art, h.meldung, h.spalte])),
  [['hinweis', 'Die Zahl 75 steht als 60er-Zahl da: 1(gesz2) 1(u) 5(disz). So geschrieben ist sie eindeutig.', 3]]);
assert.equal(S.keilVon(sechzig.zeilen[1].teile.find(t => t.text === '75')), '𒐕𒌋𒐊');
assert.match(S.erklaere(sechzig.zeilen[1].teile.find(t => t.text === '75')).zeilen.join(' '), /Im 60er-System: 1\(gesz2\) 1\(u\) 5\(disz\)/);

// Gliederung für die Vorschau: Seiten, Zustand, Zeilen mit Übersetzung und Quellzeile.
const [tafel] = analyse.tafeln;
assert.equal(tafel.nummer, 'P228735');
assert.equal(tafel.sprache, 'akk-x-neoass');
assert.deepEqual(plain(tafel.teile.map(t => t.art === 'zeile' ? [t.nr, t.zeile, t.uebersetzung] : [t.art, t.text])), [
  ['seite', 'Vorderseite'], ['seite', 'Vorderseite · Spalte 1'], ['zustand', '2 Zeilen weggebrochen'],
  ['1', 5, 'Test'], ["1'", 9, '']
]);
assert.equal(S.umschriftAnzeige(tafel.teile[4].teile.slice(tafel.teile[4].zeichenAb)), 'a-na be-li₂-ia');
assert.equal(S.zustandDeutsch('rest broken'), 'Rest weggebrochen');

// Vorschläge: Lesungen, Zeichennamen, Deutezeichen, Struktur, Zustand, Sprache, Übersetzung.
const v = (text, opt) => S.vorschlaege(text, text.length, opt);
const lesung = v('1. sza');
assert.equal(lesung.von, 3);
assert.deepEqual(plain(lesung.liste.slice(0, 3).map(e => [e.einfuegen, e.anzeige, e.glyph])), [['sza', 'ša', '𒊭'], ['sza2', 'ša₂', '𒃻'], ['sza3', 'ša₃', '𒊮']]);
assert.deepEqual(plain(v('1. sza', { unicode: true }).liste.slice(0, 2).map(e => e.einfuegen)), ['ša', 'ša₂'], 'Unicode-ATF');
assert.deepEqual(plain(v('1. ša₃').liste[0].einfuegen), 'sza3', 'Unicode getippt, Schlüssel erkannt');
assert.equal(v('1. LU').liste[0].einfuegen, 'LU');
assert.equal(v('1. LU').liste[1].einfuegen, 'LU2');
assert.equal(v('1. {g').liste[0].einfuegen, 'gesz');
assert.match(v('1. {g').liste[0].info, /Holz/);
assert.deepEqual(plain(v('@ob').liste.map(e => e.einfuegen)), ['@object ', '@obverse']);
assert.equal(v('@co').liste[0].einfuegen, '@column ');
assert.equal(v('$ rest').liste[0].einfuegen, '$ rest broken');
assert.equal(v('#atf: lang akk-x-n').liste[0].einfuegen, 'akk-x-neobab');
assert.deepEqual(plain(v('#t').liste.map(e => e.einfuegen)), ['#tr.de: ', '#tr.en: ']);
assert.equal(v('1. udu ad4 '), null, 'Nach Leerzeichen keine Liste');
assert.equal(v('1. 3'), null, 'Zahlen ohne Liste');
assert.equal(v('#tr.de: sz'), null, 'In der Übersetzung keine Lesungen');
const mitte = S.vorschlaege('1. sz-na', 5);
assert.deepEqual([mitte.von, mitte.bis], [3, 5], 'Mitten im Wort: ersetzt das ganze Zeichen');

// Erklärungen für Tooltips.
const en = S.erklaere(analyse.zeilen[5].teile.find(t => t.text === 'en'), analyse.zeilen[5]);
assert.equal(en.glyph, '𒂗');
assert.match(en.zeilen.join(' '), /Zeichen: EN · U\+12097/);
assert.match(en.zeilen.join(' '), /Lesungen: .*en/);
assert.match(S.erklaere(analyse.zeilen[5].teile.find(t => t.text === 'd')).zeilen[0], /Gott/);
assert(S.erklaere(analyse.zeilen[5].teile.find(t => t.text === 'qqq')).fehler);
assert.equal(S.erklaere(analyse.zeilen[2].teile[0]).zeilen[0], 'Vorderseite');
assert.equal(S.erklaere(analyse.zeilen[4].teile[1], analyse.zeilen[4]).zeilen[0], '2 Zeilen weggebrochen');
assert.equal(S.codepunkte('𒀭'), 'U+1202D');
assert(S.nutztUnicode('1. ša₃') && !S.nutztUnicode('1. sza3'));

console.log('ATF-Editor: Zerlegen, Prüfung, Vorschläge, Tooltips und Vorschau-Gliederung bestanden.');
