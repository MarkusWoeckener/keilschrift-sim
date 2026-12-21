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

  // Maße: Sila als Kor, barig, ban2 und Sila, Sekel ab 60 als Minen.
  assert.deepEqual(zeilen('100 Sila Gerste, 725 Liter Bier, 71 Sekel Silber, 120 Sekel Silber', 'sux'),
    ['1(barig) 4(ban2) sze', '2(asz) 2(barig) 5(disz) sila3 kasz gur', '1(disz) ma-na 1(u) 1(disz) gin2 ku3-babbar', '2(disz) ma-na ku3-babbar']);
  assert.deepEqual(zeilen('100 Sila Mehl, 25 Sila Bier', 'akk'), ['1(barig) 4(ban2) ZI3.DA', '2(ban2) 5(disz) SILA3 KASZ'], '1(barig) 4(ban2) ZI3.DA wie P405207 o 1');
  // Kauf wie P320509, Darlehen wie P118495, P122357 und P209766, Lohn wie P143804.
  assert.deepEqual(zeilen('Lukalla hat von Akalla 1 Rind für 10 Sekel Silber gekauft', 'sux'),
    ['1(disz) gu4', 'nig2-sa10-am3-bi 1(u) gin2 ku3-babbar', 'ki a-kal-la-ta', 'lu2-kal-la', 'in-szi-sa10']);
  assert.deepEqual(zeilen('Lukalla hat von Akalla 2 Kor Gerste mit Zins geliehen', 'sux'),
    ['2(asz) sze gur ur5-sze3', 'masz2 1(asz) gur 1(barig) 4(ban2)-ta', 'ki a-kal-la-ta', 'lu2-kal-la szu ba-ti', 'su-su-dam']);
  assert.equal(zeilen('Lukalla hat von Akalla 5 Sekel Silber ohne Zinsen geliehen', 'sux')[1], 'masz2 nu-tuku');
  assert.equal(zeilen('Lukalla hat von Akalla 5 Sekel Silber geliehen', 'sux')[1], 'masz2 5(disz) gin2 1(disz) gin2-ta', 'Ohne Angabe mit Zins');
  assert.deepEqual(zeilen('12 Mietarbeiter haben 30 Tage für je 15 Sila Gerste am Tag gearbeitet, Aufseher war Dada', 'sux'),
    ['1(u) 2(disz) gurusz hun-ga2 u4 3(u)-sze3', 'a2 1(ban2) 5(disz) sila3-ta', 'sze-bi 1(u) 8(asz) gur', 'ugula da-da'], '12 · 30 · 15 = 5400 Sila = 18 Kor');
  assert.deepEqual(zeilen('Nuratum hat von Iltani 1 Sklaven für 80 Sekel gekauft', 'akk'),
    ['1(disz) SAG.ARAD', 'KI il-ta-ni', 'nu-ra-tum', 'IN.SZI.SA10', 'SZAM2 TIL.LA.BI.SZE3', '1(disz) MA.NA 2(u) GIN2 KU3.BABBAR', 'IN.NA.AN.LA2']);
  assert.deepEqual(zeilen('Nuratum hat von Iltani 2 Kor Gerste ohne Zins geliehen', 'akk'),
    ['2(asz) SZE.GUR', 'MASZ2 NU.UB.TUKU', 'KI il-ta-ni', 'nu-ra-tum', 'SZU BA.AN.TI', 'SZE I3.AG2.E']);
  assert.deepEqual(zeilen('Nuratum hat 2 Sekel Silber als Lohn für Mietarbeiter ausgegeben', 'akk'),
    ['2(disz) GIN2 KU3.BABBAR', 'a-na i-di ERIM.HUN.GA2', 'ZI.GA', 'NIG2.SZU nu-ra-tum']);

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
  fehler('Lukalla hat von Akalla 5 Schafe geliehen', 'sux', /Silber oder Gerste/);
  fehler('Lukalla hat von Akalla 1 Rind für viele Sekel gekauft', 'sux', /Der Preis „viele“/);
  fehler('5 Mietarbeiter haben 31 Tage für je 6 Sila Gerste am Tag gearbeitet, Aufseher war Dada', 'sux', /von 1 bis 30/);
  fehler('5 Mietarbeiter haben 3 Tage für je 6 Sila Gerste am Tag gearbeitet, Aufseher war Dada', 'akk', /Auf Akkadisch lautet dieses Muster so/);
  fehler('5 Mietarbeiter haben 3 Tage gearbeitet', 'sux', /passt zu keinem Muster/);
  fehler('360000 Schafe', 'sux', /lässt sich hier nicht schreiben/);

  // Alle Wörter, Namen und Muster: der deutsche Satz lässt sich wieder lesen, das ATF ist für Editor und Schreib-App
  // gültig, und jedes Zeichen steht in der Zeichenliste.
  let saetze = 0;
  const pruefe = satz => {
    const deutsch = B.deutsch(satz);
    assert.deepEqual(plain(B.zeilen(B.deute(deutsch, satz.sprache))), plain(B.zeilen(satz)), 'Hin und zurück: ' + deutsch);
    pruefeTafel({ sprache: satz.sprache, saetze: [satz] }, deutsch);
    assert.equal(B.atf(satz), B.atf({ sprache: satz.sprache, saetze: [satz] }), 'Eine Tafel mit einem Satz ist der Satz');
  };
  const pruefeTafel = (tafel, deutsch) => {
    saetze++;
    const atf = B.atf(tafel);
    assert.deepEqual(plain(S.analysiere(atf).hinweise.map(h => h.meldung)), [], 'Prüfung des ATF-Editors: ' + deutsch);
    const tafeln = Atf.liesATF(atf);
    assert.equal(tafeln.length, 1);
    assert.equal(tafeln[0].sprache, W[tafel.sprache].lang);
    const gelesen = tafeln[0].teile.filter(t => t.art === 'zeile');
    assert.deepEqual(plain(gelesen.map(t => t.uebersetzung)), plain(B.tafelZeilen(tafel).map(z => z.de)));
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
      const F = B.felder(muster, sprache);
      if (muster === 'lohn' && sprache === 'sux') {
        for (const leute of [1, 7, 999]) for (const tage of [1, 30]) for (const satz of [1, 10, 59]) pruefe({ sprache, muster, a: namen[0], leute, tage, satz });
        continue;
      }
      if (muster === 'darlehen') {
        for (const n of B.nomenFuer(muster, sprache)) for (const zahl of [1, 71]) for (const zins of ['mit', 'ohne'])
          pruefe({ sprache, muster, a: namen[0], b: namen[1], zins, posten: [{ n: zahl, nomen: n, eig: '' }] });
        continue;
      }
      const preis = F.includes('preis') ? 75 : undefined;
      for (const [i, n] of nomen.entries()) for (const zahl of [2, 71]) for (const eig of ['', ...B.eigenschaftenZu(sprache, n)])
        pruefe({ sprache, muster, a: namen[i % namen.length], b: namen[(i + 1) % namen.length], preis,
          posten: [{ n: zahl, nomen: n, eig }, { n: 2, nomen: nomen[(i + 1) % nomen.length], eig: '' }] });
      // Einzahl mit Beugung: „1 gemästeten Esel“.
      for (const n of nomen) for (const eig of ['', ...B.eigenschaftenZu(sprache, n)])
        pruefe({ sprache, muster, a: namen[0], b: namen[1], preis, posten: [{ n: 1, nomen: n, eig }] });
    }
  }
  // Ganze Tafel: mehrere Sätze, Summe je Wort, Monat, Tag und Jahr in der Reihenfolge der Urkunden.
  const tafel = { sprache: 'sux', saetze: ['Lukalla hat von Akalla 5 Schafe übernommen', 'Dada hat von Akalla 2 gemästete Schafe und 1 Rind übernommen'].map(t => B.deute(t, 'sux')),
    summe: true, tag: 12, monat: 'u7', jahr: 'as7' };
  assert.deepEqual(plain(B.tafelZeilen(tafel).slice(-5).map(z => z.atf)),
    ['szu-nigin2 7(disz) udu', 'szu-nigin2 1(disz) gu4', 'iti min-esz3', 'u4 1(u) 2(disz) ba-zal', 'mu hu-uh2-nu-ri{ki} ba-hul']);
  assert.match(B.atf(tafel), / = Satzbaukasten: Urkunde\n/);
  pruefeTafel(tafel, 'Tafel');
  const akkTafel = { sprache: 'akk', saetze: [B.deute('5 Schafe', 'akk')], summe: false, tag: 22, monat: 'ziz2', jahr: 'ra' };
  assert.deepEqual(plain(B.tafelZeilen(akkTafel).map(z => z.atf)), ['5(disz) UDU.NITA2', '{iti}ZIZ2.A U4 2(u) 2(disz)-KAM', 'MU ri-im-{d}a-nu-um LUGAL'], 'Datum wie P405422');
  for (const [sprache, w] of Object.entries(W)) {
    const saetze = [{ sprache, muster: 'liste', posten: [{ n: 1, nomen: 'schaf', eig: '' }] }];
    for (const monat of Object.keys(w.monate)) pruefeTafel({ sprache, saetze, summe: true, tag: 30, monat }, monat);
    for (const jahr of Object.keys(w.jahre)) pruefeTafel({ sprache, saetze, jahr }, jahr);
    for (const [k, e] of [...Object.entries(w.monate).map(([k, m]) => [k, (sprache === 'sux' ? 'iti ' : '{iti}') + m.atf]), ...Object.entries(w.jahre).map(([k, j]) => [k, j.key || 'mu ' + j.atf])])
      assert(belege[sprache][e], k + ' ohne Beleg: ' + e);
  }
  const brief = { ...akkTafel, saetze: [B.deute(B.beispiel('brief', 'akk'), 'akk')] };
  assert.equal(B.urkunde(brief), false);
  assert.equal(B.tafelZeilen(brief).length, B.zeilen(brief.saetze[0]).length, 'Ein Brief hat kein Datum');
  assert.match(B.hinweise({ ...tafel, saetze: [tafel.saetze[0], B.deute(B.beispiel('kauf', 'sux'), 'sux')] }).join(), /verschiedenen Vorgängen/);
  assert.throws(() => B.pruefeTafel({ sprache: 'sux', summe: true, saetze: [B.deute('300000 Schafe', 'sux'), B.deute('300000 Schafe', 'sux')] }), /Summe 600000/);

  assert.equal(B.deutsch({ sprache: 'sux', muster: 'liste', posten: [{ n: 1, nomen: 'esel', eig: 'fett' }] }), '1 gemästeter Esel');

  // Belege: jedes Nomen und jeder Name ist in den Sammlungen belegt, Lücken stehen im Hinweis und im ATF.
  for (const [s, w] of Object.entries(W)) for (const e of [...Object.values(w.nomen), ...Object.values(w.namen)])
    assert(belege[s][e.mass === 'gewicht' ? w.einheiten.sekel + ' ' + e.atf : e.atf], e.atf + ' ohne Beleg');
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
  console.log('Satzbaukasten: ' + saetze + ' Sätze und Tafeln hin und zurück, Fehlermeldungen, Belege und Hinweise bestanden.');
}
