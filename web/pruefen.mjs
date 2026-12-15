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
    await checkTone({call,evaluate,ready,events,url:pathToFileURL(path.join(root,'index.html')).href});
  }else if(process.argv.includes('--vorlagen')){
    const {checkTemplates}=await import('./vorlagen-test.mjs');
    await checkTemplates({call,evaluate,ready,url:pathToFileURL(path.resolve(root,'../Keilschrift.html')).href});
  }else if(process.argv.includes('--speicherfehler')){
    const {checkSaveRecovery}=await import('./speicherfehler-test.mjs');
    await checkSaveRecovery({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href+'?uebung=haustiere'});
  }else if(process.argv.includes('--erscheinungsbild')){
    const {checkThemes}=await import('./erscheinungsbild-test.mjs');
    await checkThemes({call,evaluate,root});
  }else if(process.argv.includes('--bedienung')){
    const {checkControls}=await import('./tafelbedienung-test.mjs');
    await checkControls({call,evaluate,ready,url:pathToFileURL(path.join(root,'index.html')).href});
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
    await checkWriting({url:pathToFileURL(path.join(root,'index.html')).href,proof,call,evaluate,ready});
    await closeBrowser();
    await fs.rm(path.join(temp,'DevToolsActivePort'),{force:true});
    child=start();await connect();
    await call('Page.navigate',{url:pathToFileURL(path.join(root,'index.html')).href});
    await ready('typeof board!=="undefined" && !!board');
    assert.equal(await evaluate("byId('count').value"),'3 Keile');
    assert(await evaluate("!byId('redo').disabled && !byId('undo').disabled"));
    await evaluate("byId('redo').click()");assert.equal(await evaluate("byId('count').value"),'4 Keile');
    console.log('Nach vollständigem Edge-Neustart drei Keile geladen und den vierten mit Wiederholen wiederhergestellt.');
  }else{
  await call('Page.navigate',{url:pathToFileURL(path.join(root,'keilpaare.html')).href});await ready();
  await evaluate(`window.snap=i=>{
    const b=boards[i],g=b.renderer.getContext(),w=g.drawingBufferWidth,h=g.drawingBufferHeight;
    b.render();const pixels=new Uint8Array(w*h*4);g.readPixels(0,0,w,h,g.RGBA,g.UNSIGNED_BYTE,pixels);
    if(g.getError()!==g.NO_ERROR||!pixels.some(v=>v>0&&v<255)) throw Error("WebGL-Ausgabe fehlt");
    return {heights:b.field.slice(),xyz:b.geometry.attributes.position.array.slice(),normals:b.geometry.attributes.normal.array.slice(),pixels,w,h};
  };window.diffs=(a,b)=>{
    const out={};for(const key of ["heights","xyz","normals","pixels"]){
      const x=a[key],y=b[key];if(x.length!==y.length)throw Error("Bildgröße geändert");
      const stride=key==="pixels"?4:1;let changed=0;
      for(let i=0;i<x.length;i+=stride){let neq=false;for(let j=0;j<stride;j++)neq||=x[i+j]!==y[i+j];if(neq)changed++}
      out[key]=changed;
    }return out;
  };window.clickAt=(i,pos)=>{
    const b=boards[i],canvas=b.renderer.domElement,r=canvas.getBoundingClientRect();
    const ndc=new THREE.Vector3(pos[0]*step-1.85,pos[1]*step,0).project(b.camera);
    canvas.dispatchEvent(new MouseEvent("click",{clientX:r.left+(ndc.x+1)*r.width/2,clientY:r.top+(1-ndc.y)*r.height/2,bubbles:true}));
  };`);
  const report={browser:(await call('Browser.getVersion')).product,lightingDegrees:Math.atan2(1.45,Math.hypot(6,3))*180/Math.PI,
    sourceBlendSha256:await evaluate('stempel.sha256'),cases:[]};
  for(const [i,key] of ['nah','ueberlappt'].entries()){
    const command=button=>evaluate('document.querySelectorAll("section")['+i+'].querySelector(".'+button+'").click()');
    const setup=await evaluate('presets("'+key+'")');
    await command('undo');await command('undo');
    await evaluate('clickAt('+i+','+JSON.stringify(setup[0])+');window.first=snap('+i+');true');
    await evaluate('clickAt('+i+','+JSON.stringify(setup[1])+');window.pair=snap('+i+');true');
    const actual=await evaluate('boards['+i+'].history.stamps');
    assert.deepEqual(actual,setup,'Klicks müssen die Standardpositionen auf dem Raster treffen');
    const diff=await evaluate('diffs(first,pair)');
    assert(diff.heights>100 && diff.pixels>100);
    const png=await evaluate('boards['+i+'].renderer.domElement.toDataURL("image/png")');
    await fs.writeFile(path.join(proof,key+'-paar.png'),Buffer.from(png.split(',')[1],'base64'));
    const metrics=await evaluate(`(()=>{
      const [pa,pb]=${JSON.stringify(setup)};
      const sample=(x,y,pos)=>{
        const sx=x-(nx-1)/2-pos[0]-Math.round(stempel.x0/step);
        const sy=y-(ny-1)/2-pos[1]-Math.round(stempel.y0/step);
        return sx<0||sy<0||sx>=stempel.width||sy>=stempel.height?0:profile[sy*stempel.width+sx];
      };
      let overlap=0,rims=0,mismatches=0;
      for(let y=0;y<ny;y++)for(let x=0;x<nx;x++){
        const a=sample(x,y,pa),b=sample(x,y,pb),z=pair.heights[y*nx+x];
        if(a< -200&&b< -200)overlap++;
        if(a>200&&b>200)rims++;
        // Independent oracle for the prescribed deeper-cut rule and rim bounds.
        if((a<0||b<0)?z!==Math.min(a,b):z<0||z>Math.max(a,b))mismatches++;
        if(first.heights[y*nx+x]!==a)mismatches++;
      }
      return {deepOverlapMm2:overlap*step*step,rimOverlapMm2:rims*step*step,mismatches,width:pair.w,height:pair.h,grid:nx*ny};
    })()`);
    assert.equal(metrics.mismatches,0);assert.equal(metrics.deepOverlapMm2>0,i===1);
    await command('undo');const undo=await evaluate('diffs(first,snap('+i+'))');
    assert(Object.values(undo).every(n=>n===0));
    await command('redo');const redo=await evaluate('diffs(pair,snap('+i+'))');
    assert(Object.values(redo).every(n=>n===0));
    report.cases.push({key,positionsMm:setup.map(p=>p.map(x=>x*.025)),...metrics,secondChanged:diff,undo,redo});
  }
  await fs.writeFile(path.join(proof,'Messung.json'),JSON.stringify(report,null,2)+'\n');
  console.log(JSON.stringify(report));
  }
}finally{
  await closeBrowser();
  await fs.rm(temp,{recursive:true,force:true,maxRetries:4,retryDelay:200});
}
