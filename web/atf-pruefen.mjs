import assert from 'node:assert/strict';

// ATF-Vorlage im Browser: Beispiele, Schrift je Sprache, eigener Schreibverlauf je Tafel, Zeilenwechsel,
// Umzeichnung auf der Tafel, eigener Text mit mehreren Tafeln, Fehlermeldung, Neuladen.
// Aufruf: node web/pruefen.mjs --atf (läuft auch in --einzeldatei auf der gebauten Datei).
export async function checkAtf({call,evaluate,ready,url}){
  const loaded=()=>ready('typeof board!=="undefined" && !!board');
  const wait=async(expression,what)=>{
    for(let i=0;i<100;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}
    throw Error('Zeitüberschreitung: '+what);
  };
  const fontReady=()=>wait("byId('atfSchriftinfo').textContent.startsWith('Passend')",'Schrift geladen');
  const choose=async(id,value)=>{
    await evaluate(`(()=>{const s=byId(${JSON.stringify(id)});s.value=${JSON.stringify(value)};s.dispatchEvent(new Event('change'))})()`);
    await loaded();
  };
  const count=()=>evaluate("parseInt(byId('count').value,10)");
  const press=async(key,code,keyCode)=>{for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:keyCode});};
  await call('Page.navigate',{url:url+'#atf'});await loaded();
  await evaluate("localStorage.clear()");
  await call('Page.reload');await loaded();await fontReady();
  assert.equal(await evaluate("byId('template').value"),'atf','Vorlage über #atf gewählt');
  assert.equal(await evaluate("atfReference.schluessel"),'atf-P228735','Haustier-Beispiel als Start');
  assert.equal(await evaluate("byId('atfKeil').textContent"),'𒇻 𒍞','Erste Zeile in Keilschrift');
  assert.match(await evaluate("byId('atfSchriftinfo').textContent"),/Altbabylonisch.*CuneiformOB/,'Sumerisch → altbabylonische Schrift');
  assert(await evaluate("document.fonts.check('40px \"Keil OB\"','𒇻')"),'CuneiformOB geladen');
  assert.equal(await evaluate("getComputedStyle(byId('atfKeil')).fontFamily.split(',')[0]"),'"Keil OB"');
  assert.equal(await evaluate("byId('atfZeichen').querySelectorAll('.atfKarte').length"),2,'Zwei Zeichenkarten');
  assert.equal(await evaluate("byId('atfZeichen').querySelectorAll('.keile svg').length"),2,'Keile vom Foto zu udu und ad₄');

  // Ein Keil auf der Tafel dieser Vorlage.
  await evaluate("byId('clay').focus()");await press(' ','Space',32);await loaded();
  assert.equal(await count(),1,'Keil auf der Haustier-Tafel');

  // Anderes Beispiel: eigene, leere Tafel und neuassyrische Schrift.
  await choose('atfBeispiel','brief');await fontReady();
  assert.equal(await evaluate("atfReference.schluessel"),'atf-X000001');
  assert.equal(await count(),0,'Neue Vorlage, eigene leere Tafel');
  assert.match(await evaluate("byId('atfSchriftinfo').textContent"),/Neuassyrisch.*CuneiformNA/);
  assert.equal(await evaluate("byId('referenceTitle').textContent"),'Vorlage · Übung: Briefanfang an den König');

  // Bild↓ wechselt die Zeile, auch mit dem Fokus auf der Tafel. Die Pfeiltasten bleiben bei der Vorschau.
  await press('PageDown','PageDown',34);
  assert.match(await evaluate("byId('atfOrt').textContent"),/Zeile 2 · 2 von 4/,'Bild↓: nächste Zeile');
  assert.equal(await evaluate("document.querySelector('.atfZeile[aria-current=true] .nr').textContent"),'2.');
  await press('PageUp','PageUp',33);
  assert.match(await evaluate("byId('atfOrt').textContent"),/1 von 4/,'Bild↑: vorige Zeile');
  assert(await evaluate("byId('atfZurueck').disabled"),'Erste Zeile: kein Zurück');

  // Umzeichnung auf der Tafel: die Zeile in der gewählten Schrift, nach Klick auf ein Zeichen nur dieses.
  await evaluate("byId('overlayOn').click()");
  await wait("!byId('overlay').hidden",'Umzeichnung auf der Tafel sichtbar');
  // „Keile prüfen“ braucht Keildaten zur gezeigten Schrift: CuneiformOB und CuneiformNA haben sie, Noto nicht.
  const schriftWahl=async(stil,name)=>{
    await evaluate(`(()=>{const s=byId('atfSchrift');s.value='${stil}';s.dispatchEvent(new Event('change'))})()`);
    for(let i=0;i<60&&!(await evaluate("byId('atfSchriftinfo').textContent")).includes(name);i++)await new Promise(r=>setTimeout(r,50));
  };
  await schriftWahl('noto','Noto');
  assert(await evaluate("byId('compare').disabled&&byId('align').disabled"),'Keine Keildaten zu Noto: „Keile prüfen“ gesperrt');
  assert.match(await evaluate("byId('compareResult').textContent"),/Noto Sans Cuneiform gibt es keine Keildaten/);
  await schriftWahl('ob','CuneiformOB');
  assert(await evaluate("!byId('compare').disabled&&!byId('align').disabled"),'Keildaten zu CuneiformOB');
  await schriftWahl('auto','Passend zur Sprache');
  assert.equal(await evaluate("byId('overlay').querySelector('text').textContent"),'𒀀𒈾 𒈗 𒁁𒉌𒅀');
  await evaluate("byId('atfZeichen').querySelectorAll('.atfKarte')[2].click()");
  assert.equal(await evaluate("byId('overlay').querySelector('text').textContent"),'𒈗','Nur das gewählte Zeichen');
  assert.equal(await evaluate("byId('atfKeil').querySelector('.gewaehlt').textContent"),'𒈗','Gewähltes Zeichen hervorgehoben');
  await evaluate("byId('atfWeiter').click()");
  assert.equal(await evaluate("byId('overlay').querySelector('text').textContent"),'𒀴𒅗 𒁹𒈾𒁍𒌑𒀀','Nächste Zeile: wieder die ganze Zeile');
  await evaluate("byId('overlayOn').click()");

  // Zurück zum Haustier-Beispiel: dessen Tafel ist erhalten. Ein zuvor gewähltes Zeichen gilt dort nicht.
  await evaluate("byId('atfZurueck').click()");
  await evaluate("byId('atfZeichen').querySelectorAll('.atfKarte')[3].click()");
  await choose('atfBeispiel','haustiere');await fontReady();
  assert.equal(await evaluate("byId('atfZeichen').querySelectorAll('[aria-pressed=true]').length"),0,'Neuer Text ohne gewähltes Zeichen');
  assert.equal(await evaluate("byId('overlay').querySelector('text').textContent"),'𒇻 𒍞','Auf der Tafel wieder die ganze Zeile');
  assert.equal(await count(),1,'Haustier-Tafel mit ihrem Keil');

  // Eigener Text mit zwei Tafeln: Auswahl erscheint, jede Tafel hat ihren Verlauf.
  await evaluate(`(()=>{const t=byId('atfQuelltext');t.value='&P900001 = Erste\\n#atf: lang akk-x-neobab\\n1. a-na\\n&P900002 = Zweite\\n1. lugal';t.dispatchEvent(new Event('input'))})()`);
  await wait("atfReference.schluessel==='atf-P900001'",'Eigener Text übernommen');await loaded();await fontReady();
  assert.equal(await evaluate("byId('atfTextWahl').hidden"),false,'Auswahl bei mehreren Texten');
  assert.match(await evaluate("byId('atfSchriftinfo').textContent"),/Neubabylonisch/);
  await choose('atfText','1');
  assert.equal(await evaluate("atfReference.schluessel"),'atf-P900002');
  assert.equal(await evaluate("byId('atfKeil').textContent"),'𒈗');
  assert.equal(await evaluate("byId('atfBeispiel').value"),'','Kein Beispiel gewählt');

  // „akk“ ohne Epoche: am Namen erkannt oder von Hand gewählt, die Wahl gilt nur für diesen Text.
  const quelle=text=>evaluate(`(()=>{const t=byId('atfQuelltext');t.value=${JSON.stringify(text)};t.dispatchEvent(new Event('input'))})()`);
  await quelle('&P254202 = ARM 01, 001\n#atf: lang akk\n1. a-na');
  await wait("atfReference.schluessel==='atf-P254202'&&/CuneiformOB/.test(byId('atfSchriftinfo').textContent)",'ARM: altbabylonisch erkannt');
  assert.match(await evaluate("byId('atfEpoche').textContent"),/am Namen erkannt/);
  await quelle('&P900003 = Unbekannt\n#atf: lang akk\n1. a-na');
  await wait("atfReference.schluessel==='atf-P900003'&&/CuneiformNA/.test(byId('atfSchriftinfo').textContent)",'Ohne Hinweis: neuassyrisch');
  assert.match(await evaluate("byId('atfEpoche').textContent"),/nennt keine Epoche/);
  await evaluate("(()=>{const s=byId('atfEpoche').querySelector('select');s.value='ob';s.dispatchEvent(new Event('change'))})()");await wait("/CuneiformOB/.test(byId('atfSchriftinfo').textContent)",'Epoche gewählt');
  await quelle('&P900001 = Erste\n#atf: lang akk-x-neobab\n1. a-na\n&P900002 = Zweite\n1. lugal');
  await wait("atfReference.schluessel==='atf-P900001'",'Zurück zu zwei Texten');await loaded();await fontReady();
  assert.equal(await evaluate("byId('atfEpoche').textContent"),'','Epoche steht im Text: keine Frage');
  await choose('atfText','1');

  // Kein ATF: Meldung, die bisherige Vorlage bleibt.
  await evaluate(`(()=>{const t=byId('atfQuelltext');t.value='Nur ein Satz.';t.dispatchEvent(new Event('input'))})()`);
  await wait("byId('atfFehler').textContent!==''",'Fehlermeldung');
  assert.match(await evaluate("byId('atfFehler').textContent"),/keine nummerierten Zeilen/);
  assert.equal(await evaluate("atfReference.schluessel"),'atf-P900002','Vorlage bleibt');

  // Neuladen: zuletzt gültiger Text, gewählte Tafel und Zeile bleiben.
  await call('Page.reload');await loaded();await fontReady();
  assert.equal(await evaluate("atfReference.schluessel"),'atf-P900002','Nach Neuladen dieselbe Tafel');
  assert.equal(await evaluate("byId('atfText').value"),'1');

  // Wechsel zu den festen Vorlagen und zurück.
  await choose('template','haustiere');
  assert.equal(await count(),0,'Haustier-Übung hat ihre eigene Tafel');
  await choose('template','atf');
  assert.equal(await evaluate("atfReference.schluessel"),'atf-P900002');
  assert.equal(await evaluate("byId('reference').querySelector('#atfKeil').textContent"),'𒈗');
  console.log('ATF-Vorlage: Beispiele, Schriften, Tafeln je Text, Zeilenwechsel, Umzeichnung und Neuladen geprüft.');
}
