import assert from 'node:assert/strict';
import {photoHint} from '../tools/einzeldatei.mjs';

// Einzeldatei im Browser: Die Startseite der gebauten Keilschrift.html führt zu allen Teilen und zurück. Die Datei lädt keine weitere, beide Vorlagen
// schreiben mit der Umzeichnung, und eine Tafel übersteht das Neuladen. Danach läuft die volle
// Bedienungsprüfung (checkControls) auf derselben Datei. Aufruf: node web/pruefen.mjs --einzeldatei
export async function checkSingleFile({call,evaluate,ready,events,url}){
  await call('Network.enable');await call('Runtime.enable');
  // Startseite: vier Einstiege, jeder öffnet seine Seite in derselben Datei, von dort führt ein Knopf zurück.
  const wait=async(expression,what)=>{
    for(let i=0;i<100;i++){if(await evaluate(expression))return;await new Promise(r=>setTimeout(r,100));}
    throw Error('Zeitüberschreitung: '+what);
  };
  const start="document.readyState==='complete'&&!!document.getElementById('wahl')";
  await call('Page.navigate',{url});await wait(start,'Startseite');
  await evaluate('localStorage.clear()');
  for(const [id,titel,da] of [['wahlLernen',/Erste Schritte/,"typeof board!=='undefined'&&!!board"],['wahlSchreiben',/^Haustiere/,"typeof board!=='undefined'&&!!board"],
    ['wahlSatz',/^Satzbaukasten/,"typeof satzbaukasten!=='undefined'"],['wahlEditor',/ATF-Editor$/,"typeof atfEditor!=='undefined'"]]){
    await evaluate(`document.getElementById('${id}').click()`);await wait(da+"&&document.readyState==='complete'",id);
    assert.match(await evaluate('document.title'),titel,id);
    await evaluate("document.querySelector('.startLink').click()");await wait(start,'zurück von '+id);
  }
  assert.match(await evaluate("document.getElementById('wahlSchreiben').textContent"),/Zuletzt: Haustiere$/);
  const loaded=()=>ready('typeof board!=="undefined" && !!board');
  events.length=0;
  await call('Page.navigate',{url:url+'?uebung=haustiere'});await loaded();
  await evaluate("localStorage.removeItem('n5147-schreiben-v1')");
  for(const template of ['haustiere','n5147']){
    await evaluate(`(()=>{const s=byId('template');s.value=${JSON.stringify(template)};s.dispatchEvent(new Event('change'))})()`);
    await loaded();
    // Das Foto-Probebild meldet seinen Fehler nach dem Laden; kurz darauf warten.
    for(let i=0;i<40&&await evaluate("byId('photoHint').hidden");i++)await new Promise(r=>setTimeout(r,100));
    assert(await evaluate("byId('original').disabled"),template+': Originalfoto deaktiviert');
    assert.equal(await evaluate("byId('drawing').getAttribute('aria-pressed')"),'true',template+': Umzeichnung gewählt');
    assert.equal(await evaluate("byId('photoHint').textContent"),photoHint,template+': Hinweis der Einzeldatei');
  }
  assert(await evaluate("[...document.querySelectorAll('a')].every(a=>!a.getAttribute('href')||/^(https?:|#|\\?teil=)/.test(a.getAttribute('href')))"),'Nur Links ins Netz oder auf die Seite');
  // Ein Keil in der Tafelmitte, dann Neuladen.
  await evaluate("byId('clay').focus()");
  for(const type of ['keyDown','keyUp'])await call('Input.dispatchKeyEvent',{type,key:' ',code:'Space',windowsVirtualKeyCode:32});
  await loaded();
  assert.equal(await evaluate("parseInt(byId('count').value,10)"),1,'Ein Keil gesetzt');
  await call('Page.reload');await loaded();
  assert.equal(await evaluate("parseInt(byId('count').value,10)"),1,'Keil nach Neuladen erhalten');
  const page=new URL(url).pathname;
  const requests=events.filter(e=>e.method==='Network.requestWillBeSent').map(e=>e.params.request.url)
    .filter(u=>!u.startsWith('data:')&&!u.startsWith('blob:')&&new URL(u).pathname!==page);
  assert.deepEqual(requests,[],'Keine weiteren Dateien oder Netzzugriffe');
  const errors=events.filter(e=>e.method==='Runtime.exceptionThrown'||(e.method==='Runtime.consoleAPICalled'&&e.params.type==='error'));
  assert.deepEqual(errors.map(e=>JSON.stringify(e.params).slice(0,300)),[],'Keine Fehler in der Konsole');
  console.log('Einzeldatei: keine weiteren Dateien, beide Vorlagen mit Umzeichnung, Tafel nach Neuladen erhalten.');
}
