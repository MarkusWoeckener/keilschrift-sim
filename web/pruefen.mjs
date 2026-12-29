// Headless Edge on a verified non-displayed desktop; a disposable browser profile.
// Außerhalb von Windows (Cloud): Chromium direkt, BROWSER=<Pfad> oder /opt/pw-browsers/chromium.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
const root=path.dirname(fileURLToPath(import.meta.url));
const release=process.argv.includes('--release');
const proof=release?await fs.mkdtemp(path.join(os.tmpdir(),'keilschrift-abnahme-')):path.join(root,'nachweis');
await fs.mkdir(proof,{recursive:true});
const temp=await fs.mkdtemp(path.join(os.tmpdir(),'n5147-web-'));
const runner=path.join(os.homedir(),'.codex','skills','lokalstudio','scripts');
const edge=process.platform==='win32'?path.join(process.env['ProgramFiles(x86)'],'Microsoft','Edge','Application','msedge.exe'):'';
const helper='import sys;from pathlib import Path;sys.path.insert(0,sys.argv[1]);from private_desktop import run;sys.exit(run(Path(sys.argv[2]),sys.argv[3:],Path.cwd()))';
// --ton braucht die echte Grafikkarte: dann WebGPU statt SwiftShader.
const tone=process.argv.includes('--ton');
const headless=['-c',helper,runner,edge,'--headless','--no-first-run','--disable-extensions',
  '--disable-background-networking','--disable-sync',...(tone?['--enable-unsafe-webgpu']:['--use-angle=swiftshader','--enable-unsafe-swiftshader']),
  ...(release?['--window-size=1600,1000','--force-device-scale-factor=1']:[]),
  '--user-data-dir='+temp];
// --ton prüft die Tonsimulation auf der Grafikkarte. Alle anderen Prüfungen laufen ohne WebGPU, also mit dem
// Höhenfeld: es rechnet synchron und wiederholbar, die Prüfungen vergleichen Tafeln bitgenau.
const windows=process.platform==='win32';
const browser=process.env.BROWSER||'/opt/pw-browsers/chromium';
const start=()=>windows?spawn('python',[...headless,'--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','about:blank'],
  {windowsHide:true,stdio:['ignore','ignore','inherit']})
  :spawn(browser,['--headless','--no-first-run','--no-sandbox','--disable-extensions','--use-angle=swiftshader','--enable-unsafe-swiftshader',
    ...(tone?['--enable-unsafe-webgpu']:[]),...(release?['--window-size=1600,1000','--force-device-scale-factor=1']:[]),
    '--user-data-dir='+temp,'--remote-debugging-port=0','--remote-debugging-address=127.0.0.1','about:blank'],{stdio:['ignore','ignore','ignore']});
let child=start();
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
let ws;
const pending=new Map();let seq=0;
// Ereignisse des Browsers (Konsole, Protokoll) für Prüfungen, die Fehlermeldungen ausschließen.
const events=[];
async function evaluate(expression,sessionId){
  const v=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);
  if(v.exceptionDetails)throw Error(v.exceptionDetails.exception?.description||JSON.stringify(v.exceptionDetails));
  return v.result.value;
}
function call(method,params={},sessionId){
  const id=++seq;
  return new Promise((resolve,reject)=>{
    const timeout=setTimeout(()=>{pending.delete(id);reject(Error(method+' timed out'));},60000);
    pending.set(id,{resolve:v=>{clearTimeout(timeout);resolve(v)},reject});
    ws.send(JSON.stringify({id,method,params,sessionId}));
  });
}
async function ready(condition='typeof boards!=="undefined" && boards.length===2'){
  for(let i=0;i<100;i++){
    const state=await evaluate(`({
      ready:(${condition}) && document.readyState==="complete",
      waiting:document.querySelector('#write')?.textContent==='Nur lesen',
      status:document.querySelector('#status')?.textContent
    })`);
    if(!state.waiting){
      // Die Schreibtafel rechnet beim Laden aus dem Verlauf oder liest gespeicherte Stände (#34).
      if(state.ready){await evaluate('typeof board!=="undefined"&&board?.idle?board.idle().then(()=>true):true');return;}
      if(state.status)throw Error(state.status);
    }
    await delay(150);
  }
  throw Error('WebGL-Ansicht konnte nicht geladen werden.');
}
async function connect(){
  let endpoint;
  for(let i=0;i<80&&!endpoint;i++){
    if(child.exitCode!==null)throw Error('Isolierter Browser beendet: '+child.exitCode);
    try{endpoint=(await fs.readFile(path.join(temp,'DevToolsActivePort'),'utf8')).trim().split(/\r?\n/)[0]}catch{await delay(250)}
  }
  assert(endpoint,'Isolierter Browser nicht erreichbar');
  const targets=await (await fetch('http://127.0.0.1:'+endpoint+'/json/list')).json();
  ws=new WebSocket(targets.find(t=>t.type==='page').webSocketDebuggerUrl);
  await new Promise((ok,bad)=>{ws.onopen=ok;ws.onerror=bad});
  ws.onmessage=({data})=>{const m=JSON.parse(data);if(m.method){events.push(m);return;}const p=pending.get(m.id);if(p){pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}};
  // --dunkel: alle Prüfungen mit dunkler Systemeinstellung, also im dunklen Erscheinungsbild ohne gespeicherte Wahl.
  if(process.argv.includes('--dunkel'))await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'dark'}]});
  if(!tone){await call('Page.enable');await call('Page.addScriptToEvaluateOnNewDocument',{source:"Object.defineProperty(Navigator.prototype,'gpu',{get:()=>undefined,configurable:true})"});}
}
async function closeBrowser(){
  if(ws?.readyState===1){ws.send(JSON.stringify({id:++seq,method:'Browser.close'}));ws.close();}
  if(child.exitCode===null)await new Promise(resolve=>{
    const timeout=setTimeout(resolve,30000);
    child.once('exit',()=>{clearTimeout(timeout);resolve();});
  });
  assert.notEqual(child.exitCode,null,'Browser muss vor erneutem Öffnen des Testprofils beendet sein');
}
try{
  await connect();
  if(!release)await call('Emulation.setDeviceMetricsOverride',{width:1740,height:960,deviceScaleFactor:1.25,mobile:false});
  if(tone){
    const {checkTone}=await import('./tonsimulation-test.mjs');
    await checkTone({call,evaluate,ready,events,url:pathToFileURL(path.join(root,'index.html')).href+'#n5147'});
  }else if(process.argv.includes('--einzeldatei')){
    const {buildSingleFile}=await import('../tools/einzeldatei.mjs');
    const file=path.join(temp,'Einzeldatei','Keilschrift.html');
    await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,buildSingleFile());
    const url=pathToFileURL(file).href;
    const {checkSingleFile}=await import('./einzeldatei-test.mjs');
    await checkSingleFile({call,evaluate,ready,events,url});
    const {checkControls}=await import('./tafelbedienung-test.mjs');
    await checkControls({call,evaluate,ready,url:url+'#n5147'});
    console.log('Bedienungsprüfung auf der Einzeldatei bestanden.');
    // ATF-Vorlage mit den eingebetteten Schriften: auch dabei keine weitere Datei.
    const {checkAtf}=await import('./atf-pruefen.mjs');
    events.length=0;
    await checkAtf({call,evaluate,ready,url});
    const page=new URL(url).pathname;
    const requests=events.filter(e=>e.method==='Network.requestWillBeSent').map(e=>e.params.request.url)
      .filter(u=>!u.startsWith('data:')&&!u.startsWith('blob:')&&new URL(u).pathname!==page);
    assert.deepEqual(requests,[],'ATF-Vorlage der Einzeldatei lädt keine weiteren Dateien');
    assert(await evaluate("[...document.fonts].filter(f=>f.family.startsWith('\"Keil')||f.family.startsWith('Keil')).every(f=>f.status==='loaded')"),'Eingebettete Schriften geladen');
    // Der ATF-Editor in derselben Datei: ebenfalls ohne weitere Dateien.
    const {checkAtfEditor}=await import('./atf-editor-pruefen.mjs');
    events.length=0;
    await checkAtfEditor({call,evaluate,url:url+'?teil=editor'});
    const editorRequests=events.filter(e=>e.method==='Network.requestWillBeSent').map(e=>e.params.request.url)
      .filter(u=>!u.startsWith('data:')&&!u.startsWith('blob:')&&new URL(u).pathname!==page);
    assert.deepEqual(editorRequests,[],'ATF-Editor als Einzeldatei lädt keine weiteren Dateien');
  }else if(process.argv.includes('--einbettung')){
    // Die gebaute Einzeldatei in einem abgeschotteten Rahmen, wie in der Dateivorschau eines Chats.
    const {buildSingleFile}=await import('../tools/einzeldatei.mjs');
    const file=path.join(temp,'Vorschau.html');
    await fs.writeFile(file,'<!doctype html><meta charset="utf-8"><body><script>const f=document.createElement("iframe");f.setAttribute("sandbox","allow-scripts");'+
      'f.style="width:1400px;height:900px";f.srcdoc='+JSON.stringify(buildSingleFile()).replace(/</g,'\\u003c')+';document.body.append(f)</script>');
    const {checkEmbedded}=await import('./einbettung-pruefen.mjs');
    await checkEmbedded({call,events,url:pathToFileURL(file).href});
  }else if(process.argv.includes('--atf-editor')){
    const {checkAtfEditor}=await import('./atf-editor-pruefen.mjs');
    await checkAtfEditor({call,evaluate,url:pathToFileURL(path.join(root,'atf-editor.html')).href});
  }else if(process.argv.includes('--satzbaukasten')){
    // Die Seite im Projekt und die gebaute Einzeldatei.
    const {checkPhrases}=await import('./satzbaukasten-pruefen.mjs');
    await checkPhrases({call,evaluate,url:pathToFileURL(path.join(root,'satzbaukasten.html')).href});
    const {buildSingleFile}=await import('../tools/einzeldatei.mjs');
    const file=path.join(temp,'Einzeldatei','Keilschrift.html');
    await fs.mkdir(path.dirname(file),{recursive:true});await fs.writeFile(file,buildSingleFile());
    await checkPhrases({call,evaluate,url:pathToFileURL(file).href+'?teil=satzbaukasten',einzeldatei:true});
  }else if(process.argv.includes('--atf')){
    const {checkAtf}=await import('./atf-pruefen.mjs');
    await checkAtf({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href});
  }else if(process.argv.includes('--einstieg')){
    const {checkBeginner}=await import('./einstieg-pruefen.mjs');
    await checkBeginner({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href+'?uebung=start'});
  }else if(process.argv.includes('--vorlagen')){
    const {checkTemplates}=await import('./vorlagen-test.mjs');
    await checkTemplates({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href+'?uebung=haustiere'});
  }else if(process.argv.includes('--speicherfehler')){
    const {checkSaveRecovery}=await import('./speicherfehler-test.mjs');
    await checkSaveRecovery({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href+'?uebung=haustiere'});
  }else if(process.argv.includes('--erscheinungsbild')){
    const {checkThemes}=await import('./erscheinungsbild-test.mjs');
    await checkThemes({call,evaluate,root});
  }else if(process.argv.includes('--bedienung')){
    const {checkControls}=await import('./tafelbedienung-test.mjs');
    await checkControls({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href+'#n5147'});
  }else if(process.argv.includes('--tafel')){
    const {checkTablet}=await import('./tafelaenderung-test.mjs');
    await checkTablet({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href+'#n5147'});
  }else if(process.argv.includes('--zwei-tabs')){
    const {checkTwoTabs}=await import('./zweitab-test.mjs');
    await checkTwoTabs(call,evaluate,pathToFileURL(path.join(root,'index.html')).href+'?uebung=haustiere');
  }else if(release){
    const restartAtDoubleZoom=async()=>{
      await closeBrowser();
      await fs.rm(path.join(temp,'DevToolsActivePort'),{force:true});
      const file=path.join(temp,'Default','Preferences');
      const prefs=JSON.parse(await fs.readFile(file,'utf8'));
      prefs.partition??={};
      prefs.partition.default_zoom_level={x:Math.log(2)/Math.log(1.2)};
      await fs.writeFile(file,JSON.stringify(prefs));
      child=start();await connect();
    };
    const {checkSheep}=await import('./haustiere/pruefen.mjs');
    console.log('Abnahmebilder (lokal): '+proof);
    await checkSheep({call,evaluate,ready,proof,root,restartAtDoubleZoom});
  }else if(process.argv.includes('--haustiere')){
    const {checkSheep}=await import('./haustiere/pruefen.mjs');
    await checkSheep({call,evaluate,ready,proof,root});
  }else if(process.argv.includes('--schreiben')){
    const {checkWriting}=await import('./schreiben-pruefen.mjs');
    await checkWriting({url:pathToFileURL(path.join(root,'index.html')).href+'#n5147',proof,call,evaluate,ready});
    await closeBrowser();
    await fs.rm(path.join(temp,'DevToolsActivePort'),{force:true});
    child=start();await connect();
    await call('Page.navigate',{url:pathToFileURL(path.join(root,'index.html')).href+'#n5147'});
    await ready('typeof board!=="undefined" && !!board');
    assert.equal(await evaluate("byId('count').value"),'3 Keile');
    assert(await evaluate("!byId('redo').disabled && !byId('undo').disabled"));
    await evaluate("byId('redo').click()");assert.equal(await evaluate("byId('count').value"),'4 Keile');
    console.log('Nach vollständigem Edge-Neustart drei Keile geladen und den vierten mit Wiederholen wiederhergestellt.');
  }else{
    throw Error('Prüfung angeben: --release, --haustiere, --schreiben, --einzeldatei, --einbettung, --atf, --atf-editor, --satzbaukasten, --vorlagen, --einstieg, --bedienung, --tafel, --speicherfehler, --erscheinungsbild, --zwei-tabs oder --ton');
  }
}finally{
  await closeBrowser();
  await fs.rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:200});
}
