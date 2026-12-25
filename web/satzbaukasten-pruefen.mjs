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

  // Ganze Tafel: zweiter Satz, Summe und Datum. Die Muster ohne Datum fallen weg, das Neuladen behält alles.
  const setze=(id,wert)=>evaluate(`(()=>{const e=byId(${JSON.stringify(id)});e.focus();if(e.type==='checkbox')e.click();else{e.value=${JSON.stringify(wert)};e.dispatchEvent(new Event('change'))}})()`);
  await evaluate("document.querySelector('#sprachen [data-wert=sux]').click()");
  await tippen('Lukalla hat von Akalla 5 Schafe übernommen');
  await evaluate("byId('weitererSatz').click()");
  await tippen('Dada hat von Akalla 2 Schafe übernommen');
  assert.equal(await evaluate("document.querySelectorAll('#saetze li').length"),2);
  assert(!await evaluate("!!document.querySelector('#muster [data-wert=brief]')"),'Kein Brief neben anderen Sätzen');
  await setze('summe');await setze('tag','12');await setze('monat','u7');await setze('jahr','as7');
  const tafel=['1. 5(diš) udu','2. ki a-kal-la-ta','3. lu₂-kal-la i₃-dab₅','4. 2(diš) udu','5. ki a-kal-la-ta','6. da-da i₃-dab₅',
    '7. šu-nigin₂ 7(diš) udu','8. iti min-eš₃','9. u₄ 1(u) 2(diš) ba-zal','10. mu ḫu-uḫ₂-nu-ri{ki} ba-ḫul'];
  assert.deepEqual(await umschrift(),tafel);
  await neuLaden();assert.deepEqual(await umschrift(),tafel);
  assert.equal(await evaluate("byId('monat').value+byId('jahr').value+byId('tag').value+byId('summe').checked"),'u7as712true');
  await tippen('Sag zu Lukalla: Er soll Ur-mes 2 Sila Bier geben');
  assert.match(await evaluate("byId('fehler').textContent"),/stehen allein auf ihrer Tafel/);
  assert.equal((await umschrift()).length,10);
  await evaluate("byId('satz').value='Dada hat von Akalla 2 Schafe übernommen'");
  // Ersten Satz auswählen und den zweiten entfernen.
  await evaluate("document.querySelector('#saetze .satzWahl').click()");
  assert.equal(await evaluate("byId('satz').value"),'Lukalla hat von Akalla 5 Schafe übernommen.');
  await evaluate("document.querySelector('[aria-label=\"Satz 2 entfernen\"]').click()");
  assert.equal((await umschrift())[3],'4. šu-nigin₂ 5(diš) udu');
  // Auch über den Sprachwechsel kommt kein Brief neben andere Sätze.
  await tippen('5 Schafe');await evaluate("byId('weitererSatz').click()");
  const liste=await umschrift();
  await evaluate("byId('satz').value='Sag zu Sîn-iddinam: So spricht Iltani: Schick mir 5 Schafe';document.querySelector('#sprachen [data-wert=akk]').click()");
  assert.match(await evaluate("byId('fehler').textContent"),/stehen allein auf ihrer Tafel/);
  assert.deepEqual(await umschrift(),liste);
  await evaluate("document.querySelector('[aria-label=\"Satz 2 entfernen\"]').click()");
  // Getippt, aber nicht übertragen: „Weiterer Satz“ und die Übergabe nehmen den Satz mit, bei einem Fehler bleibt alles stehen.
  await evaluate("document.querySelector('#sprachen [data-wert=sux]').click()");
  const saetze=()=>evaluate("[...document.querySelectorAll('#saetze .satzWahl')].map(b=>b.textContent)");
  await tippen('5 Schafe');
  await evaluate("byId('satz').value='4 Rinder';byId('weitererSatz').click()");
  assert.deepEqual(await saetze(),['4 Rinder','5 Schafe, 2 Ziegen']);
  await evaluate("byId('satz').value='4 Schaffe';byId('weitererSatz').click()");
  assert.equal((await saetze()).length,2);
  assert.equal(await evaluate("byId('satz').value"),'4 Schaffe');
  assert.match(await evaluate("byId('fehler').textContent"),/Meinst du „Schafe“/);
  await evaluate("byId('satz').value='3 Esel'");await setze('tag','12');
  assert.equal(await evaluate("byId('satz').value"),'3 Esel','Das Datum lässt den getippten Satz stehen');
  await evaluate("document.querySelector('#saetze .satzWahl').click()");
  assert.deepEqual(await saetze(),['4 Rinder','3 Esel']);
  await setze('tag','0');await evaluate("document.querySelector('[aria-label=\"Satz 2 entfernen\"]').click()");
  // Ungültige Anzahl: Meldung statt stiller Änderung, die alte Zahl gilt weiter.
  for(const falsch of ['0','','2.5']){
    await waehle('Anzahl',falsch);
    assert.match(await evaluate("byId('fehler').textContent"),/^Anzahl.*Möglich ist eine ganze Zahl von 1 bis 359999\. Bis dahin gilt weiter 4\.$/);
    assert.equal((await umschrift())[0],'1. 4(diš) gu₄');
  }
  await evaluate("byId('weitererSatz').click()");assert.equal((await saetze()).length,0,'Erst die Zahl berichtigen');
  await waehle('Anzahl','6');
  assert.equal(await evaluate("byId('fehler').textContent"),'');assert.equal((await umschrift())[0],'1. 6(diš) gu₄');
  // Neue Muster mit eigenen Feldern.
  await evaluate("document.querySelector('#muster [data-wert=kauf]').click()");
  await waehle('Preis in Sekel Silber','75');
  assert.equal((await umschrift())[1],'2. nig₂-sa₁₀-am₃-bi 1(diš) ma-na 1(u) 5(diš) gin₂ ku₃-babbar');
  await evaluate("document.querySelector('#muster [data-wert=darlehen]').click()");
  await waehle('Zins','ohne');
  assert.equal(await evaluate("byId('satz').value"),'Lukalla hat von Akalla 5 Sekel Silber ohne Zins geliehen.');
  await evaluate("document.querySelector('#muster [data-wert=lohn]').click()");
  assert.equal((await umschrift())[2],'3. še-bi 1(barig) 3(ban₂)');
  // Der Sprachwechsel nimmt Monat und Jahr nicht mit.
  await evaluate("document.querySelector('#sprachen [data-wert=akk]').click()");
  assert.equal(await evaluate("byId('monat').value+byId('jahr').value"),'');
  await setze('summe');await setze('tag','0');
  await evaluate("document.querySelector('#muster [data-wert=geben]').click()");

  // Übergabe an die Schreib-App.
  await evaluate("byId('ueben').click()");
  for(let i=0;i<100&&!await evaluate("typeof board!=='undefined'&&!!board&&document.readyState==='complete'");i++)await new Promise(r=>setTimeout(r,100));
  assert.equal(await evaluate("document.getElementById('template').value"),'atf','„Üben“ öffnet den Text direkt');
  const vorlage=JSON.parse(await evaluate("localStorage.getItem('atf-vorlage-v1')"));
  assert.match(vorlage.text,/^&X\d{12} = Satzbaukasten: Übergabe\n#atf: lang akk-x-oldbab\n/);
  assert.equal(await evaluate("document.getElementById('zurueck').textContent"),'◀ Satzbaukasten');
  await evaluate("document.getElementById('zurueck').click()");
  for(let i=0;i<50&&!await evaluate("typeof satzbaukasten!=='undefined'&&document.readyState==='complete'");i++)await new Promise(r=>setTimeout(r,100));
  await loaded();
  // Nicht lesbarer Satz: Der Weg zur Startseite hält einmal an, der Satz bleibt stehen.
  await evaluate("byId('satz').value='4 Schaffe';document.querySelector('.startLink').click()");
  await new Promise(r=>setTimeout(r,300));
  assert.equal(await evaluate("byId('satz').value"),'4 Schaffe');
  assert.match(await evaluate("byId('fehler').textContent"),/verlässt die Seite ohne sie/);
  // Getippt, nicht übertragen und zur Startseite: Sie nennt den neuen Satz.
  await evaluate("document.querySelector('#sprachen [data-wert=sux]').click();document.querySelector('#muster [data-wert=liste]').click();byId('satz').value='9 Schafe';document.querySelector('.startLink').click()");
  for(let i=0;i<50&&!await evaluate("!!document.getElementById('wahlSatz')&&document.readyState==='complete'");i++)await new Promise(r=>setTimeout(r,100));
  assert.match(await evaluate("document.getElementById('wahlSatz').textContent"),/Zuletzt: 9 Schafe/);
  await evaluate("document.getElementById('wahlSatz').click()");
  for(let i=0;i<50&&!await evaluate("typeof satzbaukasten!=='undefined'&&document.readyState==='complete'");i++)await new Promise(r=>setTimeout(r,100));
  await loaded();
  await evaluate("byId('bigUi').click()");
  assert(await evaluate("document.documentElement.scrollWidth<=innerWidth"),'Große Bedienung ohne waagrechtes Rollen');
  await evaluate("byId('bigUi').click()");
  console.log('Satzbaukasten'+(einzeldatei?' (Einzeldatei)':'')+': Eintippen, Auswahl, Fehler, Belege, Sprachwechsel, Neuladen und Übergabe bestanden.');
}
