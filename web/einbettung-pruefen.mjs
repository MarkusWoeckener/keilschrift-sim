import assert from 'node:assert/strict';

// Einzeldatei in einer Vorschau (tools/einbettung.mjs): in einem abgeschotteten Rahmen ohne Browser-Speicher führt die
// Startseite zu allen Teilen und zurück, ein Text geht vom Satzbaukasten in die Schreib-App, und Tafeln bleiben beim
// Wechsel erhalten. Aufruf: node web/pruefen.mjs --einbettung. url ist eine Seite, die die Datei im Rahmen zeigt.
export async function checkEmbedded({call,events,url}){
  // Abgeschottete Rahmen können in eigenen Prozessen laufen, jeder mit eigener Sitzung.
  await call('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:false,flatten:true});
  await call('Page.enable');await call('Runtime.enable');
  const angemeldet=new Set();
  async function anmelden(){
    for(const e of events.filter(e=>e.method==='Target.attachedToTarget')){
      const id=e.params.sessionId;if(angemeldet.has(id))continue;angemeldet.add(id);
      try{await call('Target.setAutoAttach',{autoAttach:true,waitForDebuggerOnStart:false,flatten:true},id);await call('Runtime.enable',{},id);}catch{}
    }
  }
  // Wert aus dem ersten Rahmen, in dem die Bedingung gilt, neueste zuerst. Verschwundene Rahmen antworten mit einem Fehler.
  async function imRahmen(bedingung,ausdruck,was){
    for(let i=0;i<200;i++){
      await anmelden();
      for(const e of events.filter(e=>e.method==='Runtime.executionContextCreated').reverse()){
        try{
          const r=await call('Runtime.evaluate',{expression:`(${bedingung})?{wert:(${ausdruck})}:null`,contextId:e.params.context.id,returnByValue:true},e.sessionId);
          if(r.result?.value)return r.result.value.wert;
        }catch{}
      }
      await new Promise(r=>setTimeout(r,100));
    }
    throw Error('Zeitüberschreitung: '+was);
  }
  const start="!!document.getElementById('wahl')&&!document.querySelector('iframe')";
  const tafel="typeof board!=='undefined'&&!!board";
  await call('Page.navigate',{url});
  assert.match(await imRahmen(start,"document.querySelector('.hinweis').textContent",'Startseite'),/nur eine Vorschau.*herunterladen/);
  const zurueck=async da=>{await imRahmen(da,"document.querySelector('.startLink').click()",'Knopf Startseite');await imRahmen(start,'1','zurück');};
  const oeffnen=id=>imRahmen(start,`document.getElementById('${id}').click()`,id);
  await oeffnen('wahlLernen');assert.match(await imRahmen(tafel,'document.title','Schreiben lernen'),/Erste Schritte/);await zurueck(tafel);
  // Ein Keil bleibt beim Wechsel erhalten.
  await oeffnen('wahlSchreiben');
  await imRahmen(tafel+"&&byId('template').value==='haustiere'&&document.readyState==='complete'",
    "['ArrowRight',' '].forEach(key=>byId('clay').dispatchEvent(new KeyboardEvent('keydown',{key,bubbles:true})))",'Haustiere');
  await imRahmen(tafel+"&&parseInt(byId('count').value,10)===1",'1','ein Keil');await zurueck(tafel);
  await oeffnen('wahlSchreiben');await imRahmen(tafel+"&&parseInt(byId('count').value,10)===1",'1','Keil nach dem Wechsel');await zurueck(tafel);
  // Üben mit einem Satz aus dem Satzbaukasten.
  const satz="typeof satzbaukasten!=='undefined'";
  await oeffnen('wahlSatz');await imRahmen(satz,"document.getElementById('ueben').click()",'Satzbaukasten');
  assert.equal(await imRahmen(tafel+"&&!byId('zurueck').hidden","byId('template').value+byId('zurueck').textContent",'Üben'),'atf◀ Satzbaukasten');
  await imRahmen(tafel,"byId('zurueck').click()",'zurück zum Satzbaukasten');await zurueck(satz);
  const editor="typeof atfEditor!=='undefined'";
  await oeffnen('wahlEditor');assert.match(await imRahmen(editor,'document.title','ATF-Editor'),/ATF-Editor$/);await zurueck(editor);
  assert.match(await imRahmen(start,"document.getElementById('wahlSatz').textContent",'Zuletzt'),/Zuletzt: /);
  const fehler=events.filter(e=>e.method==='Runtime.exceptionThrown').map(e=>JSON.stringify(e.params.exceptionDetails).slice(0,300));
  assert.deepEqual(fehler,[],'Keine Fehler im Rahmen');
  console.log('Vorschau: Startseite führt zu allen Teilen und zurück, Tafel und Text bleiben beim Wechsel erhalten.');
}
