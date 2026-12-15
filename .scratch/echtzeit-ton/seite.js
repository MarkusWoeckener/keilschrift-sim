'use strict';
// Vergleichsseite für #35. Offline per Doppelklick (file://), ohne Server und ohne Netz.
// Schreibverlauf: Aktionen [key, cx, cy, winkel] in Feldzellen, wie die App plus Winkel.
// Jeder Kandidat baut die Tafel aus diesem Verlauf auf und merkt sich Zwischenstände für Rückgängig.
const byId=id=>document.getElementById(id);
const nx=561,ny=401,s=Griffel.schritt,hw=(nx-1)*s/2,hh=(ny-1)*s/2;
const speicherKey='echtzeit-ton-vergleich-v1';

// ---------- Kandidaten ----------
function mpmOptionen(){return {h:+byId('gitter').value,ppc:+byId('ppc').value,tempo:+byId('tempo').value};}
function mpmBeschreibung(o=mpmOptionen(),werk=byId('werk').value){
  return {gpu:'WebGPU',wasm:'WASM',js:'JS'}[werk]+' · Gitter '+String(o.h).replace('.',',')+' mm · '+(o.ppc===1?1:8)+' Teilchen/Zelle · Tempo '+String(o.tempo).replace('.',',');
}
const kandidaten={
  stempel:{name:'Stempel (heute)',info:'Freigegebene Stempel aus web/stempel.js und gruppe/winkelhaken.js, Maximum/Minimum wie in der App. Winkel fest 11° bzw. 43°.',
    neu:()=>{const z=Stempelmodell.zustand(nx,ny,{strecken:false});return z;},winkelfest:true},
  gestreckt:{name:'Stempel gestreckt (Ersatzmodell)',info:'Gleicher Stempel, Länge nach tan(11°)/tan(Winkel) gestreckt. Sofort, aber keine Verdrängung.',
    neu:()=>Stempelmodell.zustand(nx,ny,{strecken:true})},
  hoehenfeld:{name:'Höhenfeld mit Verdrängung',info:'2,5D-Modell: Griffel schneidet, verdrängtes Volumen wandert nach außen, Hangrutschung. Kalibriert an den Stempeln.',feldbasiert:true},
  mpm:{name:'MPM im Ausschnitt',info:'Material-Point-Methode wie ton.cpp, nur im Kasten um den Griffel, aufgesetzt auf die beschriebene Tafel.',feldbasiert:true}
};
for(const k of Object.values(kandidaten))if(k.feldbasiert)k.neu=()=>({feld:new Float32Array(nx*ny)});
function kopie(z){
  if(z.eindruecken)return null; // Stempelzustände werden nicht kopiert, sie bauen sich in Millisekunden neu auf.
  return {feld:Float32Array.from(z.feld)};
}

// MPM auf der CPU läuft in einem Worker aus einer Blob-URL, damit die Seite bedienbar bleibt.
// Blob-Worker funktionieren auch bei file://, ein Worker aus einer Datei nicht.
let worker=null,workerAuftrag=0;const workerWarten=new Map();
function mpmWorker(){
  if(worker)return worker;
  const quelle=`'use strict';var Griffel=(${griffelFabrik})();var Mpm=(${mpmFabrik})();var mpmWasmDaten=${JSON.stringify(mpmWasmDaten)};
onmessage=e=>{const {id,feld,nx,ny,aktion,optionen,werk}=e.data;
  try{
    const t0=performance.now();const sz=Mpm.vorbereiten(feld,nx,ny,aktion,optionen);const t1=performance.now();
    let letzte=t1;
    const fort=(schritt,schritte,skin)=>{const jetzt=performance.now();if(jetzt-letzte<90||schritt===schritte)return;letzte=jetzt;
      const k=Float32Array.from(feld);Mpm.anwenden(k,nx,ny,sz,skin);postMessage({id,typ:'zwischen',feld:k,schritt,schritte},[k.buffer]);};
    if(werk==='wasm')Mpm.rechnenWasm(sz,mpmWasmDaten,fort);else Mpm.rechnen(sz,fort);
    const t2=performance.now();Mpm.anwenden(feld,nx,ny,sz);const t3=performance.now();
    postMessage({id,typ:'fertig',feld,ms:{vorbereiten:t1-t0,rechnen:t2-t1,anwenden:t3-t2,gesamt:t3-t0},teilchen:sz.n,schritte:sz.steps,gitter:sz.gx*sz.gy*sz.gz},[feld.buffer]);
  }catch(err){postMessage({id,typ:'fehler',text:String(err&&err.message||err)});}
};`;
  worker=new Worker(URL.createObjectURL(new Blob([quelle],{type:'text/javascript'})));
  worker.onmessage=e=>{const w=workerWarten.get(e.data.id);if(!w)return;
    if(e.data.typ==='zwischen')w.zwischen?.(e.data);
    else{workerWarten.delete(e.data.id);e.data.typ==='fertig'?w.ok(e.data):w.nein(Error(e.data.text));}};
  return worker;
}
function mpmCpu(feld,aktion,optionen,werk,zwischen){
  const id=++workerAuftrag,kopieFeld=Float32Array.from(feld);
  return new Promise((ok,nein)=>{workerWarten.set(id,{ok,nein,zwischen});
    mpmWorker().postMessage({id,feld:kopieFeld,nx,ny,aktion,optionen,werk},[kopieFeld.buffer]);});
}
// Ein Abdruck mit dem gewählten Kandidaten. Liefert Messwerte, ändert den Zustand.
async function eindruecken(kid,zustand,aktion,{zwischen,optionen=mpmOptionen(),werk=byId('werk').value,einsinken=false}={}){
  const k=kandidaten[kid],t0=performance.now();
  if(!k.feldbasiert){zustand.eindruecken(aktion);return {ms:performance.now()-t0,text:k.name};}
  if(kid==='hoehenfeld'){
    if(!einsinken){const r=Hoehenfeld.eindruecken(zustand.feld,nx,ny,aktion);return {ms:performance.now()-t0,text:k.name,zellen:r.zellen};}
    // Der Zustand wird immer in einem Durchgang gerechnet, damit Neuaufbau und Einzelabdruck dieselbe Tafel ergeben.
    // Das Einsinken zeigen 12 Teilschritte auf einer Kopie, nur als Bild.
    const vorher=Float32Array.from(zustand.feld);
    const r=Hoehenfeld.eindruecken(zustand.feld,nx,ny,aktion);
    const ms=performance.now()-t0;
    const bilder=[];
    Hoehenfeld.eindruecken(vorher,nx,ny,aktion,{bilder:12,beiBild:()=>bilder.push(Float32Array.from(vorher))});
    bilder.pop();bilder.push(Float32Array.from(zustand.feld));
    if(zwischen)for(const [i,b] of bilder.entries()){zwischen({feld:b,schritt:i+1,schritte:bilder.length});await new Promise(r=>setTimeout(r,80));}
    return {ms,text:k.name+' · Einsinken gezeigt',zellen:r.zellen};
  }
  if(werk==='gpu'){
    const sz=Mpm.vorbereiten(zustand.feld,nx,ny,aktion,optionen),basis=Float32Array.from(zustand.feld);
    let letzte=0;
    const r=await MpmGpu.rechnen(sz,zwischen&&((schritt,schritte,skin)=>{
      const jetzt=performance.now();if(jetzt-letzte<60)return;letzte=jetzt;
      const f=Float32Array.from(basis);Mpm.anwenden(f,nx,ny,sz,skin);zwischen({feld:f,schritt,schritte});}));
    Mpm.anwenden(zustand.feld,nx,ny,sz);
    return {ms:performance.now()-t0,text:k.name+' · '+mpmBeschreibung(optionen,werk)+(zwischen?' · mit Zwischenbildern':''),teilchen:sz.n,schritte:sz.steps,
      gitter:sz.gx*sz.gy*sz.gz};
  }
  const r=await mpmCpu(zustand.feld,aktion,optionen,werk,zwischen);
  zustand.feld.set(r.feld);
  return {ms:performance.now()-t0,rechnen:r.ms.gesamt,text:k.name+' · '+mpmBeschreibung(optionen,werk),teilchen:r.teilchen,schritte:r.schritte,gitter:r.gitter};
}

// ---------- Darstellung (wie web/schreiben.js, ohne Tafelrand) ----------
const canvas=byId('clay'),stage=byId('stage');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false;
const scene=new THREE.Scene(),camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
scene.background=new THREE.Color(0x494137);
const sun=new THREE.DirectionalLight(0xffecd1,3.1);
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:55});
sun.shadow.normalBias=.015;sun.shadow.bias=-.00006;
scene.add(sun,sun.target,new THREE.HemisphereLight(0xffeed7,0xa88d74,1.1));
const inspectSun=new THREE.Vector3(-6,3,1.45).multiplyScalar(3),writeSun=new THREE.Vector3(-4,3.5,6).multiplyScalar(3);
const pixels=new Uint8Array(128*128*4);let seed=47;
for(let i=0;i<pixels.length;i+=4){
  seed=(Math.imul(seed,1664525)+1013904223)>>>0;const grain=.91+.15*(seed>>>24)/255;
  for(const [j,c] of [182,130,85].entries())pixels[i+j]=Math.round(c*grain);
  pixels[i+3]=255;
}
const texture=new THREE.DataTexture(pixels,128,128);texture.colorSpace=THREE.SRGBColorSpace;
texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(9,6);
texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
const geometry=new THREE.PlaneGeometry(2*hw,2*hh,nx-1,ny-1),pos=geometry.attributes.position;
const surface=new THREE.Mesh(geometry,new THREE.MeshStandardMaterial({map:texture,roughness:.91,side:THREE.DoubleSide}));
surface.receiveShadow=surface.castShadow=true;scene.add(surface);
const reedGeometry=new THREE.BufferGeometry(),reedLength=7;
reedGeometry.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,2.8,2.8,0,-2.8,2.8,reedLength,0,0,reedLength,2.8,2.8,reedLength,-2.8,2.8],3));
reedGeometry.setIndex([2,1,0,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5]);reedGeometry.computeVertexNormals();
const reed=new THREE.Mesh(reedGeometry,new THREE.MeshBasicMaterial({color:0xeed496,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));
reed.add(new THREE.LineSegments(new THREE.EdgesGeometry(reedGeometry),new THREE.LineBasicMaterial({color:0x3b271b,transparent:true,opacity:.49})));
reed.visible=false;scene.add(reed);
// Umriss des Abdrucks in Tafelhöhe 0 für die eingestellte Tiefe und den Winkel: Dreieck aus Endfläche und Kante.
const umriss=new THREE.LineLoop(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:0xfff26f}));
umriss.visible=false;scene.add(umriss);
function zeigeFeld(feld){
  for(let row=0;row<ny;row++)for(let col=0;col<nx;col++)pos.setZ(row*nx+col,feld[(ny-1-row)*nx+col]);
  pos.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
  renderer.shadowMap.needsUpdate=true;schedule();
}

// ---------- Zustand ----------
const posen=Griffel.posen;
let haltung='a';const winkel={a:11,s:11,d:43};
let kandidat='hoehenfeld',verlauf={aktionen:[],cursor:0};
try{const d=JSON.parse(localStorage.getItem(speicherKey));
  if(d&&Array.isArray(d.aktionen)&&d.aktionen.every(gueltig)&&Number.isInteger(d.cursor)&&d.cursor>=0&&d.cursor<=d.aktionen.length){
    verlauf={aktionen:d.aktionen,cursor:d.cursor};if(kandidaten[d.kandidat])kandidat=d.kandidat;
    for(const k of 'asd')if(Number.isFinite(d.winkel?.[k]))winkel[k]=d.winkel[k];}
}catch{}
function gueltig(a){return Array.isArray(a)&&a.length===4&&Object.hasOwn(posen,a[0])&&Number.isInteger(a[1])&&Number.isInteger(a[2])&&
  a[1]>=0&&a[1]<nx&&a[2]>=0&&a[2]<ny&&Number.isFinite(a[3])&&a[3]>=Griffel.bereich[0]&&a[3]<=Griffel.bereich[1];}
function speichern(){try{localStorage.setItem(speicherKey,JSON.stringify({...verlauf,kandidat,winkel}));}catch{}}
// Zwischenstände je Kandidat und Einstellung: stand[i] = Tafel nach den ersten i Aktionen.
const staende=new Map();
function standKey(){return kandidat==='mpm'?'mpm|'+byId('werk').value+'|'+JSON.stringify(mpmOptionen()):kandidat==='hoehenfeld'?'hoehenfeld':kandidat;}
let arbeit=Promise.resolve(),belegt=false;
function anstellen(f){arbeit=arbeit.then(f).catch(e=>{console.error(e);byId('status').textContent='Fehler: '+(e.message||e);});return arbeit;}

async function aufbauen(){
  const key=standKey(),k=kandidaten[kandidat];
  if(!k.feldbasiert){
    const z=k.neu(),t0=performance.now();
    for(let i=0;i<verlauf.cursor;i++)z.eindruecken(verlauf.aktionen[i]);
    zeigeFeld(z.feld);
    if(verlauf.cursor)zeigeZeit({ms:performance.now()-t0,text:k.name+' · Neuaufbau aller '+verlauf.cursor+' Abdrücke'});
    return;
  }
  let liste=staende.get(key);
  if(!liste){liste=[k.neu()];staende.set(key,liste);}
  // Zwischenstände hinter dem Cursor stimmen nur, solange die Aktionen gleich sind (siehe hinzufuegen).
  let i=Math.min(verlauf.cursor,liste.length-1);while(!liste[i])i--;
  let z=kopie(liste[i]);
  const fehlend=verlauf.cursor-i;let summe=0;
  for(;i<verlauf.cursor;i++){
    byId('fortschritt').hidden=false;byId('fortschritt').textContent='Neuaufbau '+(i+1)+' von '+verlauf.cursor;
    const r=await eindruecken(kandidat,z,verlauf.aktionen[i],{zwischen:fehlend===1?(b=>zeigeZwischen(b)):null,einsinken:fehlend===1&&byId('einsinken').checked});
    liste[i+1]=kopie(z);summe+=r.ms;
    if(fehlend===1)zeigeZeit(r);
    else if(i+1===verlauf.cursor)zeigeZeit({...r,ms:summe/fehlend,text:r.text+' · Neuaufbau von '+fehlend+' Abdrücken, Mittel je Abdruck'});
  }
  byId('fortschritt').hidden=true;
  zeigeFeld(z.feld);
}
function zeigeZwischen({feld,schritt,schritte}){
  byId('fortschritt').hidden=false;byId('fortschritt').textContent='Einsinken · Schritt '+schritt+' von '+schritte;zeigeFeld(feld);
}
function zeigeZeit(r){
  const rechen=r.rechnen??r.ms;
  byId('zeit').textContent='Rechenzeit: '+rechen.toFixed(rechen<10?1:0)+' ms je Abdruck';
  const teile=[r.text];
  if(r.rechnen&&r.ms-r.rechnen>5)teile.push('mit Übertragung und Zwischenbildern '+r.ms.toFixed(0)+' ms');
  if(r.teilchen)teile.push(r.teilchen.toLocaleString('de-DE')+' Teilchen, '+r.schritte+' Zeitschritte, '+r.gitter.toLocaleString('de-DE')+' Gitterknoten');
  byId('zeitDetail').textContent=teile.join(' · ');
  zeile(r.text.split(' · ')[0],r.haltung??'',r.text.split(' · ').slice(1).join(' · '),rechen);
}
function zeile(a,b,c,ms){
  const tr=document.createElement('tr');
  for(const [t,z] of [[a],[b],[c],[ms.toFixed(ms<10?1:0),1]]){const td=document.createElement('td');td.textContent=t;if(z)td.className='z';tr.append(td);}
  byId('messungen').prepend(tr);
}
function zeigeVerlauf(){
  byId('count').value=verlauf.cursor+(verlauf.cursor===1?' Keil':' Keile');
  byId('undo').disabled=belegt||!verlauf.cursor;byId('redo').disabled=belegt||verlauf.cursor===verlauf.aktionen.length;
  byId('clear').disabled=belegt||!verlauf.cursor;byId('beispiel').disabled=belegt;
}
function beschaeftigt(an){belegt=an;zeigeVerlauf();for(const el of document.querySelectorAll('#kandidaten input,#mpmOptionen select,#messreihe'))el.disabled=an;}
function neuAufbauen(){speichern();zeigeVerlauf();return anstellen(async()=>{beschaeftigt(true);try{await aufbauen();}finally{beschaeftigt(false);}});}
function hinzufuegen(aktion){
  if(belegt)return;
  verlauf.aktionen.length=verlauf.cursor;verlauf.aktionen.push(aktion);verlauf.cursor++;
  // Zwischenstände jenseits des neuen Cursors gehören zu einem anderen Verlauf.
  for(const liste of staende.values())liste.length=Math.min(liste.length,verlauf.cursor);
  neuAufbauen();
}
byId('undo').onclick=()=>{if(verlauf.cursor&&!belegt){verlauf.cursor--;neuAufbauen();}};
byId('redo').onclick=()=>{if(verlauf.cursor<verlauf.aktionen.length&&!belegt){verlauf.cursor++;neuAufbauen();}};
byId('clear').onclick=()=>{if(!belegt){verlauf={aktionen:[],cursor:0};staende.clear();neuAufbauen();}};
// Beispiel: zwei überlappende Waagerechte, ein Senkrechter quer darüber, ein Winkelhaken daneben, ein steiler und ein flacher Keil.
byId('beispiel').onclick=()=>{if(belegt)return;
  verlauf={aktionen:[['a',90,250,11],['a',100,232,11],['s',230,330,11],['d',360,250,43],['a',330,110,20],['a',90,110,7]],cursor:6};
  staende.clear();neuAufbauen();};

// ---------- Kandidatenwahl ----------
for(const [id,k] of Object.entries(kandidaten)){
  const l=document.createElement('label'),i=document.createElement('input');
  i.type='radio';i.name='kandidat';i.value=id;i.checked=id===kandidat;
  i.onchange=()=>{kandidat=id;zeigeKandidat();neuAufbauen();};
  const t=document.createElement('span');t.textContent=k.name;const sm=document.createElement('small');sm.textContent=k.info;t.append(sm);
  l.append(i,t);byId('kandidaten').append(l);
}
for(const id of ['werk','gitter','ppc','tempo'])byId(id).onchange=()=>{if(kandidat==='mpm')neuAufbauen();};
function zeigeKandidat(){
  byId('mpmOptionen').hidden=kandidat!=='mpm';byId('hfOptionen').hidden=kandidat!=='hoehenfeld';zeigeHaltung();
}
async function gpuPruefen(){
  const ok=MpmGpu&&await MpmGpu.verfuegbar();
  byId('gpuStatus').textContent=ok?'WebGPU bereit: '+MpmGpu.beschreibung+'.':'WebGPU nicht verfügbar: '+(MpmGpu?MpmGpu.grund():'navigator.gpu fehlt')+' WASM wird verwendet.';
  if(!ok){byId('werk').querySelector('[value=gpu]').disabled=true;if(byId('werk').value==='gpu')byId('werk').value='wasm';}
  return ok;
}

// ---------- Bedienung ----------
function zeigeHaltung(){
  document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===haltung));
  const fest=kandidaten[kandidat].winkelfest;
  byId('variant').textContent=haltung.toUpperCase()+' · '+posen[haltung].name+' · '+(fest?posen[haltung].winkel+'° (Stempel fest, eingestellt '+winkel[haltung]+'°)':winkel[haltung]+'°');
  const d=posen[haltung].tiefe,a=winkel[haltung]*Math.PI/180,rise=Math.tan(fest?posen[haltung].winkel*Math.PI/180:a),w=d/Math.cos(Math.atan(rise));
  umriss.geometry.setFromPoints([new THREE.Vector3(-d*rise,w,0),new THREE.Vector3(-d*rise,-w,0),new THREE.Vector3(d/rise,0,0)]);
  schedule();
}
let inspecting=false,zoom=1,yaw=0,tilt=.62,panX=0,panY=0,lastPointer=null,drag=null,frame=0;
const plane=new THREE.Plane(new THREE.Vector3(0,0,1),0),ray=new THREE.Raycaster();
function cameraForSize(){
  const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const worldWidth=Math.max(2*hw+.8,(2*hh+.8)*w/h)/zoom;
  camera.left=-worldWidth/2;camera.right=worldWidth/2;camera.top=worldWidth*h/w/2;camera.bottom=-camera.top;
  const t=inspecting?tilt:0,a=inspecting?yaw:0;
  camera.position.set(panX+24*Math.sin(t)*Math.sin(a),panY-24*Math.sin(t)*Math.cos(a),24*Math.cos(t));
  camera.up.set(-Math.sin(a)*Math.cos(t),Math.cos(a)*Math.cos(t),Math.sin(t));
  camera.lookAt(panX,panY,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
}
function hit(clientX,clientY){
  const r=canvas.getBoundingClientRect();
  ray.setFromCamera(new THREE.Vector2(2*(clientX-r.left)/r.width-1,1-2*(clientY-r.top)/r.height),camera);
  const p=ray.ray.intersectPlane(plane,new THREE.Vector3());
  if(!p||Math.abs(p.y)>hh||Math.abs(p.x)>hw)return null;
  return [Math.round((p.x+hw)/s),Math.round((p.y+hh)/s)];
}
function render(){
  frame=0;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
  const ratio=renderer.getPixelRatio();
  if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
  cameraForSize();
  const ziel=!inspecting&&!drag&&lastPointer?hit(...lastPointer):null;
  reed.visible=umriss.visible=!!ziel;
  if(ziel){
    const x=ziel[0]*s-hw,y=ziel[1]*s-hh,r=posen[haltung].drehung*Math.PI/180;
    const wk=kandidaten[kandidat].winkelfest?posen[haltung].winkel:winkel[haltung];
    reed.position.set(x,y,.06);reed.rotation.set(0,-wk*Math.PI/180,r,'ZYX');
    umriss.position.set(x,y,.3);umriss.rotation.set(0,0,r);
  }
  sun.position.copy(inspecting?inspectSun:writeSun);
  renderer.render(scene,camera);
}
function schedule(){if(!frame)frame=requestAnimationFrame(render);}
new ResizeObserver(schedule).observe(canvas);
function mode(check){
  inspecting=check;byId('write').setAttribute('aria-pressed',!check);byId('inspect').setAttribute('aria-pressed',check);
  stage.classList.toggle('inspect',check);renderer.shadowMap.needsUpdate=true;schedule();
}
byId('write').onclick=()=>mode(false);byId('inspect').onclick=()=>mode(true);
document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>{haltung=b.dataset.tool;zeigeHaltung();});
const zoomStufen=[1,1.25,1.5,2,3,4,6,8];let zoomIndex=0;
let wheelSum=0,wheelTime=-Infinity;
canvas.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey)return;
  e.preventDefault();
  // Umschalt + Rad melden Edge und Chrome unter Windows als waagerechtes Scrollen.
  const roh=e.shiftKey&&!e.deltaY?e.deltaX:e.deltaY;
  const delta=roh*(e.deltaMode===1?40:e.deltaMode===2?800:1),now=e.timeStamp;
  if(now-wheelTime>400||Math.sign(delta)!==Math.sign(wheelSum))wheelSum=0;
  wheelTime=now;wheelSum+=delta;
  if(Math.abs(wheelSum)<60)return;
  const richtung=wheelSum<0?1:-1;wheelSum=0;
  if(e.shiftKey||inspecting){
    const before=hit(e.clientX,e.clientY);
    zoomIndex=Math.max(0,Math.min(zoomStufen.length-1,zoomIndex+richtung));zoom=zoomStufen[zoomIndex];
    if(zoom===1){panX=panY=0;}else if(before){cameraForSize();const after=hit(e.clientX,e.clientY);
      if(after){panX=THREE.MathUtils.clamp(panX+(before[0]-after[0])*s,-hw,hw);panY=THREE.MathUtils.clamp(panY+(before[1]-after[1])*s,-hh,hh);}}
  }else{
    // Rad nach vorn: steiler.
    winkel[haltung]=Math.max(Griffel.bereich[0],Math.min(Griffel.bereich[1],winkel[haltung]+richtung));speichern();zeigeHaltung();
  }
  lastPointer=[e.clientX,e.clientY];schedule();
},{passive:false});
canvas.onpointerdown=e=>{
  if(drag||e.button!==0)return;canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false};lastPointer=[e.clientX,e.clientY];schedule();
};
canvas.onpointermove=e=>{
  lastPointer=[e.clientX,e.clientY];
  if(drag&&drag.id===e.pointerId){
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
    if(!drag.moved&&Math.hypot(dx,dy)<3)return;
    drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
    if(inspecting){yaw-=dx*.012;tilt=THREE.MathUtils.clamp(tilt-dy*.012,.015,Math.PI-.015);}
    else{const sc=(camera.right-camera.left)/canvas.clientWidth;panX=THREE.MathUtils.clamp(panX-dx*sc,-hw,hw);panY=THREE.MathUtils.clamp(panY+dy*sc,-hh,hh);}
  }
  schedule();
};
canvas.onpointerup=e=>{
  if(!drag||drag.id!==e.pointerId)return;
  if(!inspecting&&!drag.moved){const p=hit(e.clientX,e.clientY);if(p)setzen(p);}
  drag=null;canvas.releasePointerCapture(e.pointerId);schedule();
};
canvas.onpointercancel=()=>{drag=null;schedule();};
canvas.onpointerleave=()=>{lastPointer=null;schedule();};
function setzen(p){
  const wk=kandidaten[kandidat].winkelfest?posen[haltung].winkel:winkel[haltung];
  hinzufuegen([haltung,p[0],p[1],wk]);
}
addEventListener('keydown',e=>{
  if(e.altKey||e.target.matches?.('input:not([type=checkbox]):not([type=radio]),select,textarea'))return;
  const k=e.key.toLowerCase();
  if(e.ctrlKey||e.metaKey){if(k==='z'||k==='y'){e.preventDefault();byId(k==='y'||e.shiftKey?'redo':'undo').click();}return;}
  if('asd'.includes(k)&&k.length===1){haltung=k;zeigeHaltung();}
  else if(e.key===' '&&(e.target===canvas||e.target===document.body)){e.preventDefault();const p=lastPointer&&!inspecting&&hit(...lastPointer);if(p&&!e.repeat)setzen(p);}
});

// ---------- Messreihe ----------
let messung=null;
function median(a){const b=[...a].sort((x,y)=>x-y);return b[b.length>>1];}
async function messreihe(){
  const gpu=await gpuPruefen();
  const laeufe=[];
  const ziel=[280,200];
  const add=(kid,key,wk,einstellung,opt,n)=>laeufe.push({kid,key,wk,einstellung,opt,n});
  for(const key of ['a','d'])add('stempel',key,posen[key].winkel,'',{},5);
  for(const key of ['a','d'])add('gestreckt',key,key==='a'?25:30,'neuer Winkel (Stempel neu abgetastet)',{},3);
  for(const key of ['a','d'])add('hoehenfeld',key,posen[key].winkel,'1 Durchgang',{},5);
  
  const mpm=[[.28,1,2.1],[.2,1,2.1],[.2,2,2.1],[.28,2,.7],[.14,2,2.1]];
  for(const werk of gpu?['gpu','wasm']:['wasm'])for(const [h,ppc,tempo] of mpm){
    if(werk==='wasm'&&h===.14)continue; // auf der CPU etwa 40 s, im Bericht aus der Cloud-Messung
    for(const key of ['a','d'])add('mpm',key,posen[key].winkel,mpmBeschreibung({h,ppc,tempo},werk),{werk,optionen:{h,ppc,tempo}},werk==='gpu'?3:1);
  }
  if(gpu)add('mpm','a',11,mpmBeschreibung({h:.14,ppc:2,tempo:.7},'gpu')+' · Ruhephase voll (wie ton.cpp)',{werk:'gpu',optionen:{h:.14,ppc:2,tempo:.7,ruhe:1}},2);
  add('mpm','a',11,mpmBeschreibung({h:.28,ppc:1,tempo:2.1},'js'),{werk:'js',optionen:{h:.28,ppc:1,tempo:2.1}},1);
  // ?kurz: nur je ein schneller Lauf (Selbsttest der Seite im Cloud-Browser).
  if(new URLSearchParams(location.search).has('kurz')){laeufe.splice(0,laeufe.length,...laeufe.filter(l=>!l.opt.optionen||l.opt.optionen.h===.28&&l.opt.optionen.ppc===1));for(const l of laeufe)l.n=1;}
  const ergebnisse=[];
  for(const [i,l] of laeufe.entries()){
    byId('messreiheStatus').textContent='Messung '+(i+1)+' von '+laeufe.length+': '+kandidaten[l.kid].name+' · '+l.key.toUpperCase()+' · '+l.einstellung;
    const zeiten=[];
    for(let r=0;r<l.n;r++){
      const z=kandidaten[l.kid].neu();
      const res=await eindruecken(l.kid,z,[l.key,...ziel,l.kid==='gestreckt'?l.wk+r:l.wk],{...l.opt,zwischen:null});
      zeiten.push(res.ms);
      await new Promise(r=>setTimeout(r,30));
    }
    const e={kandidat:kandidaten[l.kid].name,haltung:l.key,winkel:l.wk,einstellung:l.einstellung,laeufe:zeiten.map(x=>+x.toFixed(1)),medianMs:+median(zeiten).toFixed(1)};
    ergebnisse.push(e);zeile(e.kandidat,l.key.toUpperCase()+' '+l.wk+'°',l.einstellung+' (Median aus '+l.n+')',e.medianMs);
  }
  messung={datum:new Date().toISOString(),browser:navigator.userAgent,kerne:navigator.hardwareConcurrency,gpu:gpu?MpmGpu.beschreibung:null,
    gpuGrund:gpu?null:MpmGpu?.grund(),bildschirm:[screen.width,screen.height,devicePixelRatio],tafel:[nx,ny,s],ergebnisse};
  byId('messreiheStatus').textContent='Fertig. Bitte „Ergebnis kopieren“ oder „Als Datei speichern“ und an Claude geben.';
  byId('kopieren').disabled=byId('speichern').disabled=false;
}
byId('messreihe').onclick=()=>anstellen(async()=>{beschaeftigt(true);try{await messreihe();}finally{beschaeftigt(false);}});
byId('kopieren').onclick=async()=>{const t=JSON.stringify(messung,null,1);
  try{await navigator.clipboard.writeText(t);byId('messreiheStatus').textContent='Ergebnis liegt in der Zwischenablage.';}
  catch{const ta=document.createElement('textarea');ta.value=t;document.body.append(ta);ta.select();document.execCommand('copy');ta.remove();byId('messreiheStatus').textContent='Ergebnis kopiert.';}};
byId('speichern').onclick=()=>{const a=document.createElement('a');
  a.href=URL.createObjectURL(new Blob([JSON.stringify(messung,null,1)],{type:'application/json'}));
  a.download='echtzeit-ton-messung.json';document.body.append(a);a.click();a.remove();};

// ---------- Start ----------
byId('rechner').textContent='Browser: '+navigator.userAgent+' · '+navigator.hardwareConcurrency+' logische Kerne';
mode(false);zeigeKandidat();zeigeVerlauf();
gpuPruefen().then(()=>neuAufbauen());
window.vergleich={eindruecken,kandidaten,verlauf:()=>verlauf,hinzufuegen,messreihe,warten:()=>arbeit};
