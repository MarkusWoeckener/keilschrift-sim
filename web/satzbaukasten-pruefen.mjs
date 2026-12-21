import assert from 'node:assert/strict';

// Satzbaukasten im Browser: Eintippen, Auswahl, Fehlermeldung, Sprachwechsel, Schrift, ATF, Neuladen und Übergabe
// an die Schreib-App. Aufruf: node web/pruefen.mjs --satzbaukasten (prüft auch die gebaute Einzeldatei).
export async function checkPhrases({call,evaluate,url,einzeldatei=false}){
  const wait=async(expression,what)=>{
    for(let i=0;i<100;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}
    throw Error('Zeitüberschreitung: '+what);
  };
  const loaded=async()=>{
    await wait("!window.__alteSeite&&typeof satzbaukasten!=='undefined'&&document.querySelectorAll('.satzZeile').length>0",'Satzbaukasten geladen');
    await evaluate("window.byId=id=>document.getElementById(id)");
  };
  const neuLaden=async()=>{await evaluate("window.__alteSeite=true");await call('Page.reload');await loaded();};
  const tippen=async text=>{
    await evaluate("byId('satz').focus();byId('satz').select()");
    await call('Input.insertText',{text});
    for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:'Enter',code:'Enter',windowsVirtualKeyCode:13,text:type==='keyDown'?'\r':undefined});
  };
  const umschrift=()=>evaluate("[...document.querySelectorAll('.umschrift')].map(e=>e.textContent)");
  const waehle=(label,wert)=>evaluate(`(()=>{const l=[...document.querySelectorAll('#felder label')].find(l=>l.firstChild.textContent.trim()===${JSON.stringify(label)});
    const s=l.querySelector('select,input');s.focus();s.value=${JSON.stringify(wert)};s.dispatchEvent(new Event('change'))})()`);
  await call('Page.navigate',{url});await loaded();
  await evaluate("localStorage.clear()");await neuLaden();

  // Start: Liste auf Sumerisch, mit Beleg und Verweis auf die Tafel.
  assert.deepEqual(await umschrift(),['1. 5(diš) udu','2. 2(diš) ud₅']);
  assert.equal(await evaluate("document.querySelector('.keil').textContent"),'𒐊 𒇻');
  assert.match(await evaluate("document.querySelector('.belege').textContent"),/belegt.*udu.*Zeilen, zum Beispiel P\d{6}, /);
  assert.match(await evaluate("document.querySelector('.belege a').href"),/^https:\/\/cdli\.earth\/artifacts\/\d+$/);
  await wait("getComputedStyle(document.querySelector('.keil')).fontFamily.startsWith('\"Keil OB\"')&&document.fonts.check('40px \"Keil OB\"','𒇻')",'CuneiformOB');

  // Eintippen mit Eingabetaste: Satz und Felder folgen.
  await tippen('Intaea hat von Abbasaga 3 gemästete Schafe übernommen');
  assert.deepEqual(await umschrift(),['1. 3(diš) udu niga','2. ki ab-ba-sa₆-ga-ta','3. in-ta-e₃-a i₃-dab₅']);
  assert.equal(await evaluate("document.querySelector('#muster [aria-pressed=true]').textContent"),'Empfang');
  // Auswahl: der deutsche Satz folgt, der Fokus bleibt im Feld.
  await waehle('Anzahl','1');await waehle('Wort','esel');
  assert.equal(await evaluate("byId('satz').value"),'Intaea hat von Abbasaga 1 gemästeten Esel übernommen.');
  assert.equal(await evaluate("document.activeElement.closest('label')?.firstChild.textContent.trim()"),'Wort');
  // Fehler: klare Meldung, der vorige Satz bleibt.
  await tippen('5 Schaffe');
  assert.match(await evaluate("byId('fehler').textContent"),/Meinst du „Schafe“/);
  assert.equal((await umschrift()).length,3);
  await tippen('5 Schafe');
  assert.equal(await evaluate("byId('fehler').textContent"),'');
  // Unsicheres steht im gelben Kasten und als Kommentar im ATF.
  await tippen('Sag zu Duga: Er soll Ur-mes 2 Sila Bier geben');
  assert.match(await evaluate("byId('hinweise').textContent"),/du₁₁-ga-ra.*nicht belegt/);
  assert.match(await evaluate("byId('atf').value"),/^# Unsicher: /m);
  assert.equal(await evaluate("document.querySelector('.stufe.keine').textContent"),'nicht belegt');

  // Sprachwechsel: gleicher Satz, wenn es ihn gibt, sonst das Beispiel des Musters.
  await tippen('5 Schafe');
  await evaluate("document.querySelector('#sprachen [data-wert=akk]').click()");
  assert.deepEqual(await umschrift(),['1. 5(diš) UDU.NITA₂']);
  await evaluate("document.querySelector('#muster [data-wert=brief]').click()");
  assert.equal((await umschrift())[1],'2. qi₂-bi₂-ma');
  await evaluate("document.querySelector('#sprachen [data-wert=sux]').click()");
  assert.equal((await umschrift())[1],'2. u₃-na-a-du₁₁');
  await evaluate("document.querySelector('#sprachen [data-wert=akk]').click();document.querySelector('#muster [data-wert=geben]').click()");

  // Neuladen behält Satz und Sprache.
  const vorher=await umschrift();await neuLaden();
  assert.deepEqual(await umschrift(),vorher);
  assert.equal(await evaluate("document.querySelector('#sprachen [aria-pressed=true]').textContent"),'Akkadisch');

  // Übergabe an die Schreib-App.
  await evaluate("window.open=(u,n)=>{window.__geoeffnet=u;return null};byId('ueben').click()");
  const vorlage=JSON.parse(await evaluate("localStorage.getItem('atf-vorlage-v1')"));
  assert.match(vorlage.text,/^&X\d{12} = Satzbaukasten: Übergabe\n#atf: lang akk-x-oldbab\n/);
  if(einzeldatei)assert.match(await evaluate("byId('meldung').textContent"),/im selben Browser öffnen/);
  else assert.match(await evaluate("window.__geoeffnet"),/^index\.html\?uebergabe=\d+#atf$/);
  await evaluate("byId('bigUi').click()");
  assert(await evaluate("document.documentElement.scrollWidth<=innerWidth"),'Große Bedienung ohne waagrechtes Rollen');
  await evaluate("byId('bigUi').click()");
  console.log('Satzbaukasten'+(einzeldatei?' (Einzeldatei)':'')+': Eintippen, Auswahl, Fehler, Belege, Sprachwechsel, Neuladen und Übergabe bestanden.');
}
