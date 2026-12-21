import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Satzbaukasten ohne Browser: Satz lesen, ATF erzeugen, Belege, Hinweise. Aufruf: node web/satzbau-test.mjs
// Mit --schluessel nur die Schreibungen ausgeben, die einen Beleg brauchen (für tools/satzbelege.py).
const nurSchluessel = process.argv.includes('--schluessel');
const context = vm.createContext({});
for (const file of ['zeichenliste', 'atf', 'satzwoerter', ...nurSchluessel ? [] : ['satzbelege', 'editorsprache'], 'satzbau'])
  vm.runInContext(readFileSync(new URL('atf/' + file + '.js', import.meta.url), 'utf8'), context, { filename: file });
const get = name => vm.runInContext(name, context);
const plain = value => JSON.parse(JSON.stringify(value));
const B = get('Satzbau');
if (nurSchluessel) {
  console.log(JSON.stringify(B.schluessel()));
} else {
  const W = get('SatzWoerter'), belege = get('SatzBelege'), Atf = get('Atf'), S = get('AtfSprache');
  const zeilen = (t, s) => plain(B.zeilen(B.deute(t, s)).map(z => z.atf));

  // Die Muster, wie sie auf den Tafeln stehen.
  assert.deepEqual(zeilen('5 Schafe, zwei Ziegen', 'sux'), ['5(disz) udu', '2(disz) ud5']);
  assert.deepEqual(zeilen('75 gemästete Schafe und 1 Lamm', 'sux'), ['1(gesz2) 1(u) 5(disz) udu niga', '1(disz) sila4']);
  assert.deepEqual(zeilen('12 Kor Gerste', 'sux'), ['1(u) 2(asz) sze gur'], 'Kor mit eigenem Zahlzeichen');
  assert.deepEqual(zeilen('Intaea hat von Abbasaga 5 Schafe übernommen.', 'sux'), ['5(disz) udu', 'ki ab-ba-sa6-ga-ta', 'in-ta-e3-a i3-dab5']);
  assert.deepEqual(zeilen('Lukalla hat von Ur-mes 3 Liter Bier empfangen', 'sux'), ['3(disz) sila3 kasz', 'ki ur-mes-ta', 'lu2-kal-la szu ba-ti']);
  assert.deepEqual(zeilen('Sag zu Lukalla: Er soll Ur-mes 2 Sila Bier geben', 'sux'),
    ['lu2-kal-la-ra', 'u3-na-a-du11', '2(disz) sila3 kasz', 'ur-mes-ra', 'he2-na-ab-szum2-mu']);
  // Aufbau wie Q000897: {d}inana / nin-a-ni / gu3-de2-a / ensi2 / lagasz{ki}-ke4 / … / mu-na-du3.
  assert.deepEqual(zeilen('Gudea hat für Inana ihren Tempel gebaut', 'sux'),
    ['{d}inana', 'nin-a-ni', 'gu3-de2-a', 'ensi2 lagasz{ki}-ke4', 'e2-a-ni', 'mu-na-du3']);
  assert.equal(zeilen('Schulgi hat für Nanna seinen Tempel gebaut', 'sux')[1], 'lugal-a-ni');
  assert.deepEqual(zeilen('Nuratum hat von Ili-ma-abi 2 Sekel Silber empfangen', 'akk'),
    ['2(disz) GIN2 KU3.BABBAR', 'SZU.TI.A nu-ra-tum', 'KI i3-li2-ma-a-bi'], 'Aufbau wie P405398');
  assert.deepEqual(zeilen('Sag zu Belessunu: So spricht Sin-iddinam: Schick mir 5 Schafe und 1 Rind!', 'akk'),
    ['a-na be-le-su-nu', 'qi2-bi2-ma', 'um-ma {d}SUEN-i-din-nam-ma', '{d}UTU u3 {d}MARDUK', 'li-ba-al-li-t,u2-ki',
      '5(disz) UDU.NITA2', 'u3 1(disz) GU4', 'szu-bi-lam']);
  assert(zeilen('Sag zu Awil-ilim: So spricht Iltani: Schick mir 5 Schafe', 'akk').includes('li-ba-al-li-t,u2-ka'), 'Anrede an einen Mann');
  assert.deepEqual(zeilen('Marduk-nasir hat Iltani 2 Sklavinnen gegeben', 'akk'),
    ['{d}MARDUK-na-s,i-ir', '2(disz) SAG.GEME2.MESZ', 'a-na il-ta-ni', 'id-di-in']);

  // Fehler mit Vorschlag statt eines falschen Satzes.
  const fehler = (t, s, muster) => assert.throws(() => B.deute(t, s), e => e.satz === true && muster.test(e.message), t);
  fehler('', 'sux', /Bitte einen Satz/);
  fehler('Schafe', 'sux', /fehlt die Zahl/);
  fehler('5', 'sux', /fehlt das Wort/);
  fehler('5 Schaffe', 'sux', /Meinst du „Schafe“/);
  fehler('5 Pferde', 'sux', /„Pferde“ steht nicht in der Wortliste/);
  fehler('5 Ziegen', 'akk', /im Baukasten für Sumerisch/);
  fehler('5 blaue Schafe', 'sux', /„blaue“ steht nicht/);
  fehler('5 gemästete Gewänder', 'sux', /nur bei Tieren/);
  fehler('Lukala hat von Ur-mes 5 Schafe übernommen', 'sux', /Meinst du „Lukalla“/);
  fehler('Der Mann geht nach Hause und hat Hunger', 'sux', /passt zu keinem Muster/);
  fehler('Lukalla hat Ur-mes 5 Schafe gegeben', 'sux', /nur auf Akkadisch/);
  fehler('360000 Schafe', 'sux', /lässt sich hier nicht schreiben/);

  // Alle Wörter, Namen und Muster: der deutsche Satz lässt sich wieder lesen, das ATF ist für Editor und Schreib-App
  // gültig, und jedes Zeichen steht in der Zeichenliste.
  let saetze = 0;
  const pruefe = satz => {
    saetze++;
    const deutsch = B.deutsch(satz), atf = B.atf(satz);
    assert.deepEqual(plain(B.zeilen(B.deute(deutsch, satz.sprache))), plain(B.zeilen(satz)), 'Hin und zurück: ' + deutsch);
    assert.deepEqual(plain(S.analysiere(atf).hinweise.map(h => h.meldung)), [], 'Prüfung des ATF-Editors: ' + deutsch);
    const tafeln = Atf.liesATF(atf);
    assert.equal(tafeln.length, 1);
    assert.equal(tafeln[0].sprache, W[satz.sprache].lang);
    const gelesen = tafeln[0].teile.filter(t => t.art === 'zeile');
    assert.deepEqual(plain(gelesen.map(t => t.uebersetzung)), plain(B.zeilen(satz).map(z => z.de)));
    for (const z of gelesen.flatMap(t => t.woerter.flat())) assert(Atf.eintrag(z).uni, z.text + ' ohne Zeichen: ' + deutsch);
  };
  for (const [sprache, w] of Object.entries(W)) {
    const namen = Object.keys(w.namen), nomen = Object.keys(w.nomen);
    for (const muster of B.musterFuer(sprache)) {
      pruefe(B.deute(B.beispiel(muster, sprache), sprache));
      assert.equal(B.deute(B.beispiel(muster, sprache), sprache).muster, muster);
      if (muster === 'bau') {
        for (const herrscher of Object.keys(w.herrscher)) for (const gott of Object.keys(w.goetter)) pruefe({ sprache, muster, herrscher, gott });
        continue;
      }
      for (const [i, n] of nomen.entries()) for (const zahl of [2, 71]) for (const eig of ['', ...B.eigenschaftenZu(sprache, n)])
        pruefe({ sprache, muster, a: namen[i % namen.length], b: namen[(i + 1) % namen.length],
          posten: [{ n: zahl, nomen: n, eig }, { n: 2, nomen: nomen[(i + 1) % nomen.length], eig: '' }] });
      // Einzahl mit Beugung: „1 gemästeten Esel“.
      for (const n of nomen) for (const eig of ['', ...B.eigenschaftenZu(sprache, n)])
        pruefe({ sprache, muster, a: namen[0], b: namen[1], posten: [{ n: 1, nomen: n, eig }] });
    }
  }
  assert.equal(B.deutsch({ sprache: 'sux', muster: 'liste', posten: [{ n: 1, nomen: 'esel', eig: 'fett' }] }), '1 gemästeter Esel');

  // Belege: jedes Nomen und jeder Name ist in den Sammlungen belegt, Lücken stehen im Hinweis und im ATF.
  for (const [s, w] of Object.entries(W)) for (const e of [...Object.values(w.nomen), ...Object.values(w.namen)])
    assert(belege[s][e.atf], e.atf + ' ohne Beleg');
  for (const stelle of Object.values(belege).flatMap(b => Object.values(b))) assert.match(stelle[1], /^[PQ]\d{6} \S/);
  assert.deepEqual(plain(B.hinweise(B.deute('5 Schafe', 'sux'))), []);
  const ohne = B.deute('Sag zu Duga: Er soll Ur-mes 2 Sila Bier geben', 'sux');
  assert.match(B.hinweise(ohne).join(), /„du₁₁-ga-ra“ ist .* nicht belegt/);
  assert.match(B.atf(ohne), /^# Unsicher: .*du₁₁-ga-ra/m);
  assert.match(B.hinweise(B.deute('Duga hat von Nasa 5 Schafe und 2 Sila Bier empfangen', 'sux')).join(), /gemischt/);
  // Jeder Satz hat seine eigene Textnummer, also in der Schreib-App seine eigene Tafel.
  const nummer = t => B.atf(B.deute(t, 'sux')).match(/^&(X\d{12}) = /)[1];
  assert.notEqual(nummer('5 Schafe'), nummer('6 Schafe'));
  assert.equal(nummer('5 Schafe'), nummer('fünf Schafe'));
  assert.notEqual(nummer('6 Sila Bier'), nummer('14 Schafe'), 'Mit fünfstelliger Prüfzahl fielen diese beiden zusammen');
  const nummern = new Set();
  for (const nomen of Object.keys(W.sux.nomen)) for (let n = 1; n <= 500; n++)
    nummern.add(B.atf({ sprache: 'sux', muster: 'liste', posten: [{ n, nomen, eig: '' }] }).split(' ')[0]);
  assert.equal(nummern.size, 500 * Object.keys(W.sux.nomen).length, 'Keine doppelten Textnummern');
  console.log('Satzbaukasten: ' + saetze + ' Sätze hin und zurück, Fehlermeldungen, Belege und Hinweise bestanden.');
}
