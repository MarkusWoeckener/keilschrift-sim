import assert from 'node:assert/strict';

// ATF-Editor im Browser: Syntaxfarben, Vorschläge mit Tastatur, Tooltip, Kasten an der Schreibmarke, Prüfung,
// Vorschau samt Zeilenwechsel, Öffnen, Speichern (in die geöffnete Datei, unter neuem Namen, als Download),
// Text nach Neuladen, Übergabe an die Schreib-App. Aufruf: node web/pruefen.mjs --atf-editor
// (läuft in --einzeldatei auch auf der gebauten Einzeldatei).
export async function checkAtfEditor({call,evaluate,url}){
  const wait=async(expression,what)=>{
    for(let i=0;i<100;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}
    throw Error('Zeitüberschreitung: '+what);
  };
  const loaded=async()=>{
    await wait("!window.__alteSeite&&typeof atfEditor!=='undefined'&&document.readyState==='complete'&&document.querySelectorAll('.vZeile').length>0",'Editor geladen');
    await evaluate("window.byId=id=>document.getElementById(id)");
  };
  const key=async(key,code,keyCode,modifiers=0)=>{
    for(const type of ['rawKeyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key,code,windowsVirtualKeyCode:keyCode,modifiers});
  };
  const type=text=>call('Input.insertText',{text});
  const text=()=>evaluate("byId('quelltext').value");
  const ende=()=>evaluate("(()=>{const t=byId('quelltext');t.focus();t.setSelectionRange(t.value.length,t.value.length);t.dispatchEvent(new Event('keyup'))})()");
  await call('Page.navigate',{url});
  await wait("typeof atfEditor!=='undefined'",'Editor-Skript');
  await evaluate("localStorage.clear()");
  await evaluate("window.__alteSeite=true");await call('Page.reload');await loaded();

  // Start mit dem Haustier-Beispiel: Farben, Vorschau in CuneiformOB, keine Hinweise.
  assert.match(await text(),/^&P228735/);
  assert.equal(await evaluate("[...byId('farben').children].slice(0,-1).map(z=>z.textContent).join('\\n')"),await text(),'Farbschicht deckt den Text genau');
  assert.equal(await evaluate("document.querySelectorAll('#farben .t-lesung').length"),10,'Zehn Lesungen');
  assert.equal(await evaluate("document.querySelector('#farben .t-struktur').textContent"),'@tablet');
  assert.equal(await evaluate("document.querySelectorAll('.vZeile').length"),3,'Drei Zeilen in der Vorschau');
  assert.equal(await evaluate("document.querySelector('.vZeile .vKeil').textContent"),'𒇻 𒍞');
  assert.equal(await evaluate("document.querySelector('.vZeile .vUmschrift').textContent"),'udu ad₄');
  assert.equal(await evaluate("document.querySelector('.vZeile .vUebersetzung').textContent"),'Lahmes Schaf');
  assert.equal(await evaluate("document.querySelector('.vZustand').textContent"),'Anfang weggebrochen');
  await wait("document.fonts.check('40px \"Keil OB\"','𒇻')&&/CuneiformOB/.test(byId('schriftInfo').textContent)",'CuneiformOB in der Vorschau');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.vKeil')).fontFamily.split(',')[0]"),'"Keil OB"');
  assert.equal(await evaluate("byId('pruefungTitel').textContent"),'Prüfung: keine Fehler');

  // Tippen: Vorschläge erscheinen, Pfeil ↓ und Eingabe übernehmen den zweiten. Strg+Z nimmt ihn zurück.
  await ende();await type('\n5. sza');
  await wait("!byId('vorschlaege').hidden",'Vorschläge sichtbar');
  assert.equal(await evaluate("byId('quelltext').getAttribute('aria-expanded')"),'true');
  assert.equal(await evaluate("byId('vorschlaege').querySelector('[aria-selected=true] .wort').textContent"),'ša');
  assert.equal(await evaluate("byId('vorschlaege').querySelector('[aria-selected=true] .glyph').textContent"),'𒊭');
  await key('ArrowDown','ArrowDown',40);
  assert.equal(await evaluate("byId('vorschlaege').querySelector('[aria-selected=true] .wort').textContent"),'ša₂');
  await key('Enter','Enter',13);
  assert.match(await text(),/\n5\. sza2$/,'Vorschlag übernommen');
  assert(await evaluate("byId('vorschlaege').hidden"),'Liste geschlossen');
  await evaluate("document.execCommand('undo')");
  assert.match(await text(),/\n5\. sza$/,'Strg+Z nimmt den Vorschlag zurück');
  await evaluate("document.execCommand('redo')");
  // Deutezeichen: Tab übernimmt und schließt die Klammer.
  await type(' {g');await wait("!byId('vorschlaege').hidden",'Vorschläge zu {g');
  assert.equal(await evaluate("byId('vorschlaege').querySelector('[aria-selected=true] .wort').textContent"),'geš');
  await key('Tab','Tab',9);
  assert.match(await text(),/\n5\. sza2 \{gesz\}$/,'Klammer geschlossen');
  assert.equal(await evaluate("(()=>{const t=byId('quelltext');return t.selectionStart===t.value.length})()"),true,'Schreibmarke hinter der Klammer');
  await type('tukul');
  await evaluate("(()=>{const v=byId('quelltext').value;atfEditor.ersetzen(v.length-12,v.length,'')})()");
  assert.match(await text(),/\n5\. sza2$/);
  await key('Escape','Escape',27);
  // Esc schließt, Strg+Leertaste öffnet wieder.
  await type('-n');await wait("!byId('vorschlaege').hidden",'Vorschläge zu n');
  await key('Escape','Escape',27);
  assert(await evaluate("byId('vorschlaege').hidden"),'Esc schließt');
  await key(' ','Space',32,2);
  assert(await evaluate("!byId('vorschlaege').hidden"),'Strg+Leertaste öffnet');
  await key('Tab','Tab',9);
  assert.match(await text(),/\n5\. sza2-na$/,'Tab übernimmt');
  // Struktur und Unicode-Einfügen.
  await type('\n@re');await wait("!byId('vorschlaege').hidden",'Vorschläge zu @re');
  assert.equal(await evaluate("byId('vorschlaege').querySelector('[aria-selected=true] .wort').textContent"),'@reverse');
  await key('Enter','Enter',13);
  await evaluate("byId('einfuegen').value='unicode';byId('einfuegen').dispatchEvent(new Event('change'))");
  await type('\n1. lu');await wait("!byId('vorschlaege').hidden",'Vorschläge zu lu');
  await key('ArrowDown','ArrowDown',40);await key('Enter','Enter',13);
  assert.match(await text(),/@reverse\n1\. lu₂$/,'Unicode-ATF eingesetzt');

  // Unbekannte Lesung: unterschlängelt, Randnummer rot, Eintrag in der Prüfung, F8 springt hin.
  await type(' qqq');
  await wait("document.querySelector('#farben .t-unbekannt')?.textContent==='qqq'",'unbekannte Lesung markiert');
  const zeile=await evaluate("byId('quelltext').value.split('\\n').length");
  assert.equal(await evaluate(`byId('rand').children[${zeile-1}].className`),'fehler aktuell');
  assert.equal(await evaluate("byId('pruefungTitel').textContent"),'Prüfung: 1 Fehler');
  await evaluate("byId('quelltext').setSelectionRange(0,0)");
  await key('F8','F8',119);
  assert.equal(await evaluate("(()=>{const t=byId('quelltext');return t.value.slice(t.selectionStart,t.selectionEnd)})()"),'qqq','F8 wählt die Fundstelle');
  assert.match(await evaluate("byId('markeInfo').textContent"),/nicht in der Zeichenliste/);
  await wait("document.querySelector('.vFehlt')?.textContent==='?'",'Vorschau markiert unbekanntes Zeichen');

  // Tooltip über einem Zeichen der Farbschicht.
  await evaluate("byId('quelltext').scrollTop=0");
  const punkt=await evaluate("(()=>{const s=[...document.querySelectorAll('#farben .t-lesung')].find(e=>e.textContent==='ad4');const r=s.getBoundingClientRect();return {x:r.x+r.width/2,y:r.y+r.height/2}})()");
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:punkt.x,y:punkt.y});
  await wait("!byId('tipp').hidden",'Tooltip');
  assert.match(await evaluate("byId('tipp').textContent"),/ad₄.*𒍞.*Zeichen: ZA@t/s);
  await call('Input.dispatchMouseEvent',{type:'mouseMoved',x:5,y:5});
  assert(await evaluate("byId('tipp').hidden"),'Tooltip verschwindet');

  // Schreibmarke und Vorschau folgen einander.
  await evaluate("(()=>{const t=byId('quelltext'),p=t.value.indexOf('ku5');t.focus();t.setSelectionRange(p+1,p+1);t.dispatchEvent(new Event('keyup'))})()");
  await wait("document.querySelector('.vZeile.aktuell .vNr')?.textContent==='3.'",'Vorschau zeigt die Zeile der Schreibmarke');
  assert.equal(await evaluate("document.querySelector('.vZeile.aktuell .vKeil .hier').textContent"),'𒋻');
  assert.equal(await evaluate("byId('markeOrt').textContent"),'Zeile 8, Spalte 9');
  await evaluate("document.querySelectorAll('.vZeile')[2].click()");
  assert.match(await evaluate("(()=>{const t=byId('quelltext');return t.value.slice(t.selectionStart).split('\\n')[0]})()"),/^udu ri-ri-ga/,'Klick in der Vorschau setzt die Schreibmarke');
  // Optionen der Vorschau.
  await evaluate("byId('zeigNamen').click();byId('zeigUebersetzung').click()");
  assert.equal(await evaluate("document.querySelector('.vZeile .vNamen').textContent"),'LU  ZA@t');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.vZeile .vNamen')).display"),'block');
  assert.equal(await evaluate("getComputedStyle(document.querySelector('.vZeile .vUebersetzung')).display"),'none');

  // Speichern ohne geöffnete Datei: Speicherort wählen (Dateizugriff des Browsers, hier nachgebildet).
  await evaluate(`(()=>{window.__geschrieben=[];
    const handle=name=>({kind:'file',name,requestPermission:async()=>'granted',getFile:async()=>new File([window.__inhalt||''],name),
      createWritable:async()=>({write:async t=>window.__geschrieben.push([name,t]),close:async()=>{}})});
    window.__handle=handle;
    window.showSaveFilePicker=async o=>{window.__vorschlag=o.suggestedName;return handle('neu.atf');};
    window.showOpenFilePicker=async()=>[handle('crlf.atf')];})()`);
  await key('s','KeyS',83,2);
  await wait("window.__geschrieben.length===1",'Speichern unter');
  assert.equal(await evaluate("window.__vorschlag"),'P228735.atf','Name aus der Textnummer');
  assert.equal(await evaluate("window.__geschrieben[0][1]"),await text());
  assert.match(await evaluate("byId('dateiname').textContent"),/^neu\.atf · gespeichert$/);
  assert.equal(await evaluate("document.title"),'neu.atf · ATF-Editor');
  // Öffnen: Zeilenende CRLF bleibt beim Speichern in dieselbe Datei erhalten.
  await evaluate("window.__inhalt='\\uFEFF&X000009 = Probe\\r\\n#atf: lang akk\\r\\n1. a-na\\r\\n'");
  await key('o','KeyO',79,2);
  await wait("byId('dateiname').textContent.startsWith('crlf.atf')",'Datei geöffnet');
  assert.equal(await text(),'&X000009 = Probe\n#atf: lang akk\n1. a-na\n','BOM weg, Zeilenenden einheitlich');
  assert.match(await evaluate("byId('meldung').textContent"),/crlf\.atf geöffnet: 1 Text, 4 Zeilen/);
  await wait("/CuneiformNA/.test(byId('schriftInfo').textContent)",'Akkadisch → neuassyrische Schrift');
  // Nur „akk“: Der Editor fragt nach der Epoche und merkt sich die Wahl zur Nummer.
  assert.match(await evaluate("document.querySelector('.epoche').textContent"),/nennt keine Epoche/);
  await evaluate("(()=>{const s=document.querySelector('.epoche select');s.value='ob';s.dispatchEvent(new Event('change'))})()");
  await wait("/CuneiformOB/.test(byId('schriftInfo').textContent)",'Gewählte Epoche → altbabylonische Schrift');
  assert.equal(JSON.parse(await evaluate("localStorage.getItem('atf-epochen-v1')")).X000009,'ob');
  await evaluate("(()=>{const t=byId('quelltext');t.focus();t.setSelectionRange(t.value.length-1,t.value.length-1)})()");
  await type(' LUGAL');
  assert.match(await evaluate("byId('dateiname').textContent"),/nicht gespeichert/);
  await key('s','KeyS',83,2);
  await wait("window.__geschrieben.length===2",'Speichern in die geöffnete Datei');
  assert.deepEqual(await evaluate("window.__geschrieben[1]"),['crlf.atf','&X000009 = Probe\r\n#atf: lang akk\r\n1. a-na LUGAL\r\n']);
  // Tippen während des Speicherns: der neue Stand bleibt „nicht gespeichert“.
  await evaluate("window.__langsam=true");
  await evaluate(`(()=>{const h=window.__handle('crlf.atf');const alt=h.createWritable;
    atfEditor.datei.handle={...h,createWritable:async()=>({write:async t=>{await new Promise(r=>setTimeout(r,300));window.__geschrieben.push(['crlf.atf',t])},close:async()=>{}})};})()`);
  await key('s','KeyS',83,2);await type('!');
  await wait("window.__geschrieben.length===3",'langsames Speichern');
  assert.match(await evaluate("byId('dateiname').textContent"),/nicht gespeichert/,'Während des Speicherns Getipptes gilt nicht als gespeichert');
  await evaluate("atfEditor.ersetzen(byId('quelltext').value.length-2,byId('quelltext').value.length-1,'')");
  // Ohne Dateizugriff: Download.
  await evaluate("delete window.showSaveFilePicker;window.showSaveFilePicker=undefined");
  await evaluate("byId('speichernUnter').click()");
  await wait("/Download/.test(byId('meldung').textContent)",'Download');

  // Neuladen: Text, Name und Einstellungen bleiben, ohne Datei wird beim nächsten Speichern gefragt.
  await type('');await new Promise(r=>setTimeout(r,500));
  await evaluate("window.__alteSeite=true");await call('Page.reload');await loaded();
  assert.equal(await text(),'&X000009 = Probe\n#atf: lang akk\n1. a-na LUGAL\n');
  assert.equal(await evaluate("byId('einfuegen').value"),'unicode');
  assert(await evaluate("byId('zeigNamen').checked&&!byId('zeigUebersetzung').checked"));
  assert.match(await evaluate("byId('meldung').textContent"),/Weiter mit crlf\.atf/);

  // Übergabe an die Schreib-App über den gemeinsamen Browserspeicher.
  const stand=await text();
  await evaluate("byId('ueben').click()");
  const schreibApp="typeof board!=='undefined'&&!!board&&document.readyState==='complete'";
  await wait(schreibApp,'Schreib-App nach „Üben“');
  assert.equal(await evaluate("byId('template').value"),'atf','„Üben“ öffnet den Text direkt');
  const vorlage=JSON.parse(await evaluate("localStorage.getItem('atf-vorlage-v1')"));
  assert.equal(vorlage.text,stand);
  assert.equal(vorlage.zeile,0);
  assert.equal(await evaluate("byId('zurueck').textContent"),'◀ ATF-Editor');
  await evaluate("byId('zurueck').click()");await wait("typeof atfEditor!=='undefined'",'zurück im Editor');await loaded();
  assert.equal(await text(),stand,'Text nach der Rückkehr unverändert');
  // Eine kurz vor „Üben“ getippte Änderung geht nicht verloren, obwohl nur verzögert gemerkt wird.
  await ende();await type('2. udu\n');await evaluate("byId('ueben').click()");await wait(schreibApp,'Schreib-App');
  assert.match(JSON.parse(await evaluate("localStorage.getItem('atf-editor-v1')")).text,/2\. udu\n$/);
  await evaluate("byId('zurueck').click()");await wait("typeof atfEditor!=='undefined'",'zurück im Editor');await loaded();
  assert.match(await evaluate("byId('dateiname').textContent"),/nicht gespeichert/);
  await evaluate("atfEditor.laden("+JSON.stringify(stand)+")");

  // Zwei neue Texte: verschiedene Nummern, also verschiedene Tafeln.
  const nummern=[];
  for(let i=0;i<2;i++){
    await evaluate("byId('neu').click()");nummern.push((await text()).match(/^&(X\d{12}) = Neuer Text/)?.[1]);
  }
  assert(nummern[0]&&nummern[1]&&nummern[0]!==nummern[1],'Eigene Nummer je neuem Text: '+nummern);
  assert.equal(await evaluate("byId('quelltext').value.slice(0,byId('quelltext').selectionStart).endsWith('\\n1. ')"),true,'Schreibmarke hinter der ersten Zeilennummer');

  // Hilfe mit F1, Große Bedienung wie in der Schreib-App.
  await key('F1','F1',112);
  assert(await evaluate("byId('hilfe').open"),'F1 öffnet die Hilfe');
  await evaluate("byId('hilfe').close()");
  await evaluate("byId('bigUi').click()");
  assert.equal(JSON.parse(await evaluate("localStorage.getItem('ansicht-v1')")).gross,true);
  await evaluate("byId('bigUi').click()");
  console.log('ATF-Editor: Farben, Vorschläge, Tooltip, Prüfung, Vorschau, Öffnen, Speichern, Neuladen und Übergabe bestanden.');
}
