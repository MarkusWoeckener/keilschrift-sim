// Vergleichsseiten mit und ohne lokal eingerichtete Fotos (#29).
// Prüft je nach vorhandenen Dateien: Foto sichtbar oder Einrichtungshinweis, Links verfügbar oder gekennzeichnet.
// Aufruf: node web/vergleichsseiten-test.mjs  (Browser: Edge unter Windows, sonst BROWSER=<Pfad zu Chromium>)
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {existsSync} from 'node:fs';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';

const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'..');
const browser=process.env.BROWSER||(process.platform==='win32'
  ?path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe')
  :'/opt/pw-browsers/chromium');
const has=file=>existsSync(path.join(root,file));
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));

const profile=await fs.mkdtemp(path.join(os.tmpdir(),'vergleichsseiten-'));
const child=spawn(browser,['--headless','--no-first-run','--disable-extensions','--no-sandbox',
  '--use-angle=swiftshader','--enable-unsafe-swiftshader','--allow-file-access-from-files',
  '--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','--user-data-dir='+profile,'about:blank'],
  {windowsHide:true,stdio:'ignore'});
let ws,seq=0;const pending=new Map();
function call(method,params={}){
  const id=++seq;
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'));},30000);
    pending.set(id,{resolve:v=>{clearTimeout(timeout);resolve(v);},reject});
    ws.send(JSON.stringify({id,method,params}));
  });
}
async function evaluate(expression){
  const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
  if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||JSON.stringify(v.exceptionDetails));
  return v.result.value;
}
async function open(file){
  await call('Page.navigate',{url:pathToFileURL(path.join(root,file)).href});
  for(let i=0;i<100;i++){
    if(await evaluate('document.readyState==="complete"'))break;
    await delay(100);
  }
  // Die Dateiprobe läuft nach dem Laden. Etwas Zeit für onerror lassen.
  await delay(400);
}
const visible=selector=>`(e=>!!e&&getComputedStyle(e).display!=='none'&&!e.hidden&&e.getClientRects().length>0)(document.querySelector(${JSON.stringify(selector)}))`;
const linkState=selector=>`(a=>({href:a.hasAttribute('href'),text:a.textContent}))(document.querySelector(${JSON.stringify(selector)}))`;

try{
  let endpoint;
  for(let i=0;i<80&&!endpoint;i++){
    try{endpoint=(await fs.readFile(path.join(profile,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/)[0];}catch{await delay(250);}
  }
  assert(endpoint,'Browser nicht erreichbar: '+browser);
  const targets=await (await fetch('http://127.0.0.1:'+endpoint+'/json/list')).json();
  ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,bad)=>{ws.onopen=ok;ws.onerror=bad;});
  ws.onmessage=({data})=>{const m=JSON.parse(data),p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result);}};

  // Vier Keile von N5147
  {
    await open('gruppe/Vergleich.html');
    const photo=has('gruppe/Original.png');
    assert.equal(await evaluate(visible('section .viewport img')),photo,'Originalfoto in gruppe/Vergleich.html');
    assert.equal(await evaluate(visible('section .photoHint')),!photo,'Einrichtungshinweis in gruppe/Vergleich.html');
    assert.deepEqual(await evaluate(`[...document.querySelectorAll('section')[0].querySelectorAll('button')].map(b=>b.disabled)`),
      photo?[true,false]:[true,true],'Zoomknöpfe des Originalfotos');
    assert.equal(await evaluate(visible('main section:nth-of-type(2) img')),true,'Simulation bleibt sichtbar');
    const backside=await evaluate(linkState('#backside'));
    assert.equal(backside.href,has('referenzen/N5147-Rueckseite.png'),'Link „Ganze Rückseite“');
    assert.equal(backside.text.includes('erst nach Einrichtung'),!backside.href);
    assert.equal(await evaluate(`[...document.links].some(a=>/\\.blend$/.test(a.getAttribute('href')))`),false,'Kein toter Blender-Link');
  }

  // Keilabdruck im Vergleich
  {
    await open('vergleich/Vergleich.html');
    const photo=has('referenzen/N5147-Keilgruppe.png');
    assert.equal(await evaluate(visible('#refimg')),photo,'Originalfoto in vergleich/Vergleich.html');
    assert.equal(await evaluate(visible('#refpane .photoHint')),!photo,'Einrichtungshinweis in vergleich/Vergleich.html');
    assert.equal(await evaluate(`document.querySelector('#refin').disabled`),!photo,'Zoom der Vorlage');
    const caption=()=>evaluate(`document.querySelector('#caption').textContent`);
    assert.equal((await caption()).includes('Originalfoto'),photo,'Bildunterschrift');
    await evaluate(`document.querySelector('#side').click()`);
    await evaluate(`document.querySelector('#top').click()`);
    assert.equal((await caption()).includes('Originalfoto'),photo,'Bildunterschrift nach Ansichtswechsel');
    const blend=await evaluate(`[...document.links].filter(a=>/\\.blend$/.test(a.getAttribute('href'))).map(a=>a.getAttribute('href'))`);
    for(const href of blend)assert(has(path.join('vergleich',href)),'Blender-Link zeigt auf vorhandene Datei: '+href);
  }

  // Auswertung der Haustierübung
  {
    await open('web/haustiere/Auswertung.html');
    const link=await evaluate(linkState('#parallel'));
    assert.equal(link.href,has('web/haustiere/parallel.png'),'Link auf das Vergleichsfoto');
    assert.equal(link.text.includes('erst nach Einrichtung'),!link.href);
  }
  console.log('Vergleichsseiten: Fotos '+(has('gruppe/Original.png')?'eingerichtet':'nicht eingerichtet')+', Hinweise und Links geprüft.');
}finally{
  if(ws?.readyState===1){ws.send(JSON.stringify({id:++seq,method:'Browser.close'}));ws.close();}
  await new Promise(resolve=>{if(child.exitCode!==null)return resolve();const t=setTimeout(()=>{child.kill();resolve();},10000);child.once('exit',()=>{clearTimeout(t);resolve();});});
  await fs.rm(profile,{recursive:true,force:true}).catch(()=>{});
}
