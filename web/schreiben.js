'use strict';
const byId=id=>document.getElementById(id);
const template=byId('template');
const linkedTemplate=new URLSearchParams(location.search).get('uebung');
const selectedTemplate=['#haustiere','#n5147','#atf'].includes(location.hash)?location.hash.slice(1):linkedTemplate;
template.value=['haustiere','atf'].includes(selectedTemplate)?selectedTemplate:'n5147';
let animalExercise,atfExercise,sheepReference,atfReference;
const zoomLevels=[100,125,150,200,300,400,600,800];
function zoomControl(less,more,label,onChange){
  let index=0;
  function set(next){
    const old=zoomLevels[index];index=Math.max(0,Math.min(next,zoomLevels.length-1));
    byId(label).value=zoomLevels[index]+' %';
    byId(less).disabled=!index;byId(more).disabled=index===zoomLevels.length-1;
    onChange(zoomLevels[index]/100,old/100);
  }
  byId(less).onclick=()=>set(index-1);byId(more).onclick=()=>set(index+1);set(0);
  return {step:delta=>set(index+delta),reset:()=>set(0)};
}
function bindReferenceZoom(refView,image){
  zoomControl('refOut','refIn','refZoom',(zoom,old)=>{
    const x=(refView.scrollLeft+refView.clientWidth/2)/old;
    const y=(refView.scrollTop+refView.clientHeight/2)/old;
    image.style.width=(zoom*100)+'%';
    refView.scrollTo(x*zoom-refView.clientWidth/2,y*zoom-refView.clientHeight/2);
  });
}
const groupReference=byId('reference'),animalReference=groupReference.cloneNode(true),atfSection=groupReference.cloneNode(true);
const photo=byId('photo');
bindReferenceZoom(photo.parentElement,photo);
// Keile der Umzeichnung von N5147 in deren Koordinaten (333 × 227): Kopfecken, Spitze. Für „Keile prüfen“.
const groupWedges={box:[0,0,333,227],keile:[
  {stellung:'s',punkte:[[42,81],[87,89],[64,202]]},
  {stellung:'a',punkte:[[104,46],[93,64],[229,64]]},
  {stellung:'a',punkte:[[112,126],[106,151],[250,149]]},
  {stellung:'d',punkte:[[290,129],[282,157],[250,149]]}]};
const groupPictures={
  original:['../gruppe/Original.png','Foto der Tafelrückseite · Penn Museum, Nippur.'],
  drawing:['umzeichnung.svg','Umzeichnung nach dem Foto. Gestrichelt sind ergänzte, beschädigte Konturen.']
};
// Das N5147-Foto erst anfragen, wenn die Keilgruppe tatsächlich gezeigt wird.
let groupPictureBound=false;
function bindGroupPicture(){
  if(groupPictureBound)return;
  groupPictureBound=true;
  bindPictureChoice(groupReference,groupPictures.original[0],view=>{
    const [file,caption]=groupPictures[view];
    photo.src=file;
    groupReference.querySelector('#caption').textContent=caption;
  });
}
// Anordnung der Arbeitsfläche: Vorlage ein- oder ausblenden und links oder rechts der Tafel.
// Die Wahl bleibt im lokalen Speicher. Ist er gesperrt, gilt sie nur für diese Sitzung.
const layoutKey='ansicht-v1';
function storedLayout(){
  try{const value=JSON.parse(localStorage.getItem(layoutKey)||'{}');return value&&typeof value==='object'?value:{};}
  catch{return {};}
}
function saveLayout(){
  try{localStorage.setItem(layoutKey,JSON.stringify({vorlage:byId('showRef').checked,links:byId('refLeft').checked,
    gross:byId('bigUi').getAttribute('aria-pressed')==='true'}));}catch{}
}
// Große Bedienung: alle Schriften und Bedienelemente der Oberfläche größer. Die Tafel bleibt, wie sie ist.
function setBigUi(on){
  document.documentElement.classList.toggle('gross',on);byId('bigUi').setAttribute('aria-pressed',on);
}
byId('bigUi').onclick=()=>{setBigUi(byId('bigUi').getAttribute('aria-pressed')!=='true');saveLayout();};
// Hilfe mit allen Tastenkürzeln: Knopf, F1 oder ?. Esc schließt sie.
const help=byId('help');
function openHelp(){if(!help.open)help.showModal();}
byId('helpOpen').onclick=openHelp;
byId('helpClose').onclick=()=>help.close();
help.addEventListener('click',e=>{if(e.target===help)help.close();});
window.addEventListener('keydown',e=>{
  const typing=e.target.isContentEditable||e.target.matches?.('input:not([type=checkbox]),textarea,select');
  if(e.key==='F1'||(e.key==='?'&&!typing&&!e.ctrlKey&&!e.altKey&&!e.metaKey)){e.preventDefault();e.stopImmediatePropagation();openHelp();}
},true);
{
  const layout=storedLayout();
  setBigUi(layout.gross===true);
  if(typeof layout.vorlage==='boolean')byId('showRef').checked=layout.vorlage;
  if(typeof layout.links==='boolean')byId('refLeft').checked=layout.links;
}
byId('showRef').onchange=event=>{
  byId('reference').hidden=!byId('showRef').checked;
  byId('workspace').classList.toggle('solo',byId('reference').hidden);
  byId('workspace').classList.toggle('refLeft',byId('refLeft').checked);
  if(event)saveLayout();
};
byId('refLeft').onchange=byId('showRef').onchange;
// Vollbild für die ganze Seite. Esc beendet es wie gewohnt. Mit ausgeblendeter Vorlage füllt die Tafel den Bildschirm.
const page=document.querySelector('main'),fullscreenButton=byId('fullscreen');
fullscreenButton.hidden=!document.fullscreenEnabled;
fullscreenButton.onclick=()=>{
  if(document.fullscreenElement)document.exitFullscreen();
  else page.requestFullscreen().catch(()=>{});
};
document.addEventListener('fullscreenchange',()=>{
  const on=document.fullscreenElement===page;
  fullscreenButton.setAttribute('aria-pressed',on);
  fullscreenButton.textContent=on?'Vollbild beenden':'Vollbild';
});
function showTemplate(){
  animalExercise=template.value==='haustiere';atfExercise=template.value==='atf';
  const reference=animalExercise?animalReference:atfExercise?atfSection:groupReference;
  if(byId('reference')!==reference)byId('reference').replaceWith(reference);
  if(!animalExercise&&!atfExercise)bindGroupPicture();
  // ATF-Vorlage: erst beim ersten Zeigen aufbauen. Ein anderer Text wechselt auch die Tafel.
  if(atfExercise&&!atfReference)atfReference=openAtfReference(reference,{onTafelWechsel:()=>board?.switchTemplate()});
  if(animalExercise&&!byId('referenceImage')){
    const photo=byId('photo'),view=photo.parentElement;
    sheepReference=openSheepReference(reference,photo);
    bindReferenceZoom(view,byId('referenceImage'));
  }
  byId('showRef').onchange();
  document.title=animalExercise?'Haustiere · UM 29-16-294':atfExercise?'Keilschrift schreiben · ATF-Vorlage':'Keilschrift schreiben · N5147';
}
showTemplate();

function writingBoard(){
  // Feld der Tafel: Schritt 0,025 mm, Höhen als Int16 in 0,0001 mm.
  const step=Griffel.schritt,nx=561,ny=401,hw=(nx-1)*step/2,hh=(ny-1)*step/2;
  const unit=.0001;
  const tone=abdruckModelle(nx,ny);
  // Alle Vorlagen schreiben mit demselben Griffel (#43). Jede merkt sich ihre eigene Auswahl.
  const group={stylus:stylusSelection(Griffel),storageKey:'n5147-schreiben-v1'};
  const animals={stylus:stylusSelection(Griffel),storageKey:'um-29-16-294-schreiben-v1'};
  // ATF-Vorlagen: eine Tafel je Text (&P-Nummer), alle mit derselben Griffelauswahl.
  const atfStylus=stylusSelection(Griffel);
  const current=()=>atfExercise?{stylus:atfStylus,storageKey:atfReference.schluessel+'-schreiben-v1'}:animalExercise?animals:group;
  // Schon der Zugriff auf localStorage kann bei gesperrtem Speicher werfen. Erst im geschützten Lesen oder Schreiben zugreifen.
  const boards=boardStorage({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
  let {stylus,storageKey}=current();
  const canvas=byId('clay'), stage=byId('stage'), status=byId('status');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
  // Im Streiflicht zeigt eine Kamera mit echter Perspektive die gekippte Tafel. Die Parallelprojektion lässt
  // die entferntere Kante länger wirken. Abstand etwa wie ein Betrachter, der die Tafel in der Hand hält.
  const viewDistance=50,depthCamera=new THREE.PerspectiveCamera(20,1,1,200);
  const view=()=>inspecting?depthCamera:camera;
  scene.background=new THREE.Color(0x494137);
  const sun=new THREE.DirectionalLight(0xffecd1,3.1);
  sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-10,right:10,top:10,bottom:-10,near:.1,far:55});
  sun.shadow.normalBias=.015;sun.shadow.bias=-.00006;
  scene.add(sun,sun.target,new THREE.HemisphereLight(0xffeed7,0xa88d74,1.1));
  const pixels=new Uint8Array(128*128*4);let seed=47;
  for(let i=0;i<pixels.length;i+=4){
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;const grain=.91+.15*(seed>>>24)/255;
    for(const [j,c] of [182,130,85].entries())pixels[i+j]=Math.round(c*grain);
    pixels[i+3]=255;
  }
  const texture=new THREE.DataTexture(pixels,128,128);texture.colorSpace=THREE.SRGBColorSpace;
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.repeat.set(9,6);
  texture.generateMipmaps=true;texture.minFilter=THREE.LinearMipmapLinearFilter;texture.magFilter=THREE.LinearFilter;texture.needsUpdate=true;
  const mat=new THREE.MeshStandardMaterial({map:texture,roughness:.91,side:THREE.DoubleSide});
  const geometry=new THREE.PlaneGeometry(2*hw,2*hh,nx-1,ny-1),pos=geometry.attributes.position;
  function edge(y){
    const radius=.72,dy=Math.max(0,Math.abs(y)-hh+radius);
    return hw-radius+Math.sqrt(Math.max(0,radius*radius-dy*dy));
  }
  // Clamp each row to the rounded rim. Field coordinates stay in millimetres.
  const fieldAt=new Uint32Array(pos.count), border=[];
  for(let row=0;row<ny;row++)for(let col=0;col<nx;col++){
    const i=row*nx+col,y=pos.getY(i),ex=edge(y),x=THREE.MathUtils.clamp(pos.getX(i),-ex,ex);
    pos.setX(i,x);fieldAt[i]=(ny-1-row)*nx+Math.round((x+hw)/step);
  }
  for(let col=0;col<nx;col++)border.push(col);
  for(let row=1;row<ny;row++)border.push(row*nx+nx-1);
  for(let col=nx-2;col>=0;col--)border.push((ny-1)*nx+col);
  for(let row=ny-2;row>0;row--)border.push(row*nx);
  const sides=new THREE.BufferGeometry(), sidePos=[],indices=[];
  for(let i=0;i<border.length;i++){
    const j=border[i],x=pos.getX(j),y=pos.getY(j),a=i*2,b=(a+2)%(2*border.length);
    sidePos.push(x,y,0,x*.975,y*.975,-.95);indices.push(a,b,a+1,b,b+1,a+1);
    if(i>0&&i<border.length-1)indices.push(1,a+1,b+1);
  }
  sides.setAttribute('position',new THREE.Float32BufferAttribute(sidePos,3));sides.setIndex(indices);
  const surface=new THREE.Mesh(geometry,mat),side=new THREE.Mesh(sides,new THREE.MeshStandardMaterial({color:0xb18462,roughness:.94,side:THREE.DoubleSide}));
  // Im Streiflicht dreht sich die Tafel selbst, Kamera und Licht bleiben fest. So ändern sich Licht und Schatten beim Drehen.
  const body=new THREE.Group();scene.add(body);
  for(const obj of [surface,side]){obj.receiveShadow=true;obj.castShadow=true;body.add(obj);}

  // A translucent section of the same triangular reed follows the active tip.
  const reedGeometry=new THREE.BufferGeometry(), reedLength=7;
  reedGeometry.setAttribute('position',new THREE.Float32BufferAttribute(
    [0,0,0,0,2.8,2.8,0,-2.8,2.8,reedLength,0,0,reedLength,2.8,2.8,reedLength,-2.8,2.8],3));
  reedGeometry.setIndex([2,1,0,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5]);reedGeometry.computeVertexNormals();
  const reed=new THREE.Mesh(reedGeometry,new THREE.MeshBasicMaterial({color:0xeed496,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));
  reed.add(new THREE.LineSegments(new THREE.EdgesGeometry(reedGeometry),new THREE.LineBasicMaterial({color:0x3b271b,transparent:true,opacity:.49})));
  reed.visible=false;scene.add(reed);

  // Abdruckmodelle (#34), siehe web/abdruck.js.
  const validAction=tone.valid,{resolve,heightfield,simulation}=tone;
  const gpuReady=()=>MpmGpu&&MpmGpu.zustand!=='fehlt';
  // Neue Abdrücke dieser Sitzung. Nur sie werden bei einem Rückfall auf das Höhenfeld umgezeichnet.
  const fresh=new WeakSet();
  let progress=null;
  const engine=tafelRechner({nx,ny,unit,modelle:{'hoehenfeld-v1':heightfield,'mpm-webgpu-v1':simulation},
    ersatz:heightfield,aufloesen:resolve,speicher:tafelstaende(()=>indexedDB),
    beiAnzeige:field=>{showField(field);showModel();},
    beiBild:showField,
    beiFortschritt:info=>{progress=info;showModel();},
    beiRueckfall:(index,action)=>fresh.has(action)&&tablet.retag(index,action,'hoehenfeld-v1')});
  const fields=engine.fields;
  // Verlauf, Schreibrecht und Speicherzustand der gewählten Tafel.
  let tablet=boards.open(storageKey,validAction);
  function segmentStart(journal){return journal.cursor?journal.actions.lastIndexOf(null,journal.cursor-1)+1:0;}
  // Modell des nächsten Abdrucks: mit der Grafikkarte die Simulation, sonst das Höhenfeld.
  function nextModel(){return gpuReady()?'mpm-webgpu-v1':'hoehenfeld-v1';}
  function showModel(){
    const model=nextModel();
    // Klare Sprache in der Zeile, der technische Grund steht im Tooltip.
    let text=model==='hoehenfeld-v1'?'Ton: einfache Berechnung':MpmGpu.zustand==='bereit'?'Ton: genaue Simulation auf der Grafikkarte':'Ton: genaue Simulation, die Grafikkarte wird vorbereitet';
    const reason=model==='hoehenfeld-v1'&&MpmGpu?.grund();
    if(reason)text+=' · keine Grafikkarte nutzbar';
    byId('ton').title=reason?'Höhenfeld statt Tonsimulation: '+reason:'';
    if(engine.statistik.ersatz)text+=' · einige Abdrücke einfach nachgerechnet, weil die Grafikkarte fehlte';
    if(progress)text+=progress.gesamt>1?' · rechnet Abdruck '+progress.nummer+' von '+progress.gesamt:' · rechnet';
    byId('ton').textContent=text;
  }
  function showField(field){
    for(let i=0;i<pos.count;i++)pos.setZ(i,field[fieldAt[i]]*unit);
    const sp=sides.attributes.position;
    border.forEach((v,i)=>sp.setZ(2*i,pos.getZ(v)));
    sp.needsUpdate=true;pos.needsUpdate=true;
    sides.computeVertexNormals();geometry.computeVertexNormals();geometry.computeBoundingSphere();
    renderer.shadowMap.needsUpdate=true;schedule();
  }
  function rebuild(){
    const journal=tablet.journal,canEdit=tablet.editing,start=segmentStart(journal);
    const count=Math.max(0,journal.cursor-start);
    byId('count').value=count+(count===1?' Keil':' Keile');
    byId('write').textContent=canEdit?'Schreiben':'Nur lesen';
    byId('clear').disabled=!canEdit||count===0;byId('undo').disabled=!canEdit||!journal.cursor;byId('redo').disabled=!canEdit||journal.cursor===journal.actions.length;
    status.textContent=tablet.describe();
    clearComparison();
    showStylus();
    engine.ziel(storageKey,journal.actions,journal.cursor,{speichern:canEdit});
  }
  const redraw=changed=>{if(changed)rebuild();};
  function place(p){
    const action=[stylus.key,...p,stylus.angle,nextModel()];
    fresh.add(action);add(action);
  }
  const add=action=>redraw(tablet.add(action));
  byId('clear').onclick=()=>add(null);
  byId('undo').onclick=()=>redraw(tablet.undo());
  byId('redo').onclick=()=>redraw(tablet.redo());

  let inspecting=false,zoom=1,panX=0,panY=0;
  // Ausgangslage im Streiflicht: oberer Rand um 0,62 rad nach hinten gekippt.
  const startTurn=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.62),turn=startTurn.clone();
  const startInverse=startTurn.clone().invert(),follow=new THREE.Quaternion(),unfollow=new THREE.Matrix4();
  let hover=null,lastPointer=null,keyAim=null,drag=null,frame=0;
  const marker=byId('preview').querySelector('g'),paths=marker.querySelectorAll('path');
  const plane=new THREE.Plane(new THREE.Vector3(0,0,1),0),ray=new THREE.Raycaster();
  function cameraForSize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const worldWidth=Math.max(2*hw+.8,(2*hh+.8)*w/h)/zoom;
    camera.left=-worldWidth/2;camera.right=worldWidth/2;camera.top=worldWidth*h/w/2;camera.bottom=-camera.top;
    camera.position.set(panX,panY,24);camera.up.set(0,1,0);
    camera.lookAt(panX,panY,0);camera.updateProjectionMatrix();camera.updateMatrixWorld();
    // Gleicher Bildausschnitt in der Ebene der Tafelmitte wie die Parallelprojektion.
    depthCamera.fov=2*THREE.MathUtils.radToDeg(Math.atan(camera.top/viewDistance));depthCamera.aspect=w/h;
    // Die Kamera folgt der Drehung der Tafel. Die Tafel bleibt im Bild, nur das Licht fällt anders.
    follow.copy(turn).multiply(startInverse);
    depthCamera.position.set(panX,panY,viewDistance).applyQuaternion(follow);depthCamera.up.set(0,1,0).applyQuaternion(follow);
    depthCamera.lookAt(new THREE.Vector3(panX,panY,0).applyQuaternion(follow));depthCamera.updateProjectionMatrix();depthCamera.updateMatrixWorld();
  }
  function planePoint(clientX,clientY){
    const r=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(2*(clientX-r.left)/r.width-1,1-2*(clientY-r.top)/r.height),view());
    // Im Streiflicht in den Raum der mitgedrehten Kamera zurückrechnen, damit Zoom und Verschieben wie bisher rechnen.
    if(inspecting)ray.ray.applyMatrix4(unfollow.makeRotationFromQuaternion(follow).invert());
    return ray.ray.intersectPlane(plane,new THREE.Vector3());
  }
  function hit(clientX,clientY){
    const p=planePoint(clientX,clientY);
    if(!p||Math.abs(p.y)>hh||Math.abs(p.x)>edge(p.y))return null;
    return [Math.round((p.x+hw)/step),Math.round((p.y+hh)/step)];
  }
  // Zielpunkt der Umrissvorschau: unter der Maus oder, ohne Maus über der Tafel, per Pfeiltasten gesetzt.
  function aim(){
    if(!tablet.editing||inspecting||drag)return null;
    return lastPointer?hit(...lastPointer):keyAim;
  }
  const tabletCentre=()=>[(nx-1)/2,(ny-1)/2];
  // Pfeiltasten verschieben die Vorschau um 0,1 mm, mit Umschalt um 1 mm, und halten sie auf der Tafel.
  function moveAim(dx,dy){
    let [gx,gy]=aim()??tabletCentre();
    gx=THREE.MathUtils.clamp(gx+dx,0,nx-1);gy=THREE.MathUtils.clamp(gy+dy,0,ny-1);
    const limit=Math.floor((edge(gy*step-hh)+hw)/step+1e-9),lowest=nx-1-limit;
    keyAim=[THREE.MathUtils.clamp(gx,lowest,limit),gy];lastPointer=null;schedule();
  }
  function render(){
    frame=0;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=renderer.getPixelRatio();
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
    cameraForSize();
    hover=aim();
    reed.visible=!!hover;
    marker.style.display=hover&&byId('outline').checked?'':'none';
    if(hover){
      const x=hover[0]*step-hw,y=hover[1]*step-hh;
      reed.position.set(x,y,.06);reed.rotation.order='ZYX';
      reed.rotation.set(0,-THREE.MathUtils.degToRad(stylus.angle),THREE.MathUtils.degToRad(Griffel.posen[stylus.key].drehung),'ZYX');
      const scale=w/(camera.right-camera.left);
      marker.setAttribute('transform','translate('+(w/2+(x-panX)*scale)+' '+(h/2-(y-panY)*scale)+') scale('+scale+')');
    }
    placeOverlay(w,h);
    renderer.render(scene,view());
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(render);}
  // Anzeige, Umrissvorschau und gesetzter Abdruck lesen dieselbe Griffelauswahl.
  function showStylus(){
    document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===stylus.direction));
    byId('variant').textContent=stylus.describe();
    const outline=Griffel.pfad(stylus.key,stylus.angle);
    paths.forEach(path=>path.setAttribute('d',outline));schedule();
  }
  function turnStylus(steps){
    if(!stylus.turn(steps))return;
    showStylus();
    if(tablet.setAngles(stylus.angles()))status.textContent=tablet.describe();
  }
  function chooseStylus(value){
    stylus.choose(value);showStylus();
    if(tablet.setVariants({[stylus.direction]:stylus.key}))status.textContent=tablet.describe();
  }
  function mode(check){
    inspecting=check;byId('write').setAttribute('aria-pressed',!check);byId('inspect').setAttribute('aria-pressed',check);
    stage.classList.toggle('inspect',check);byId('outline').disabled=check;
    for(const b of document.querySelectorAll('[data-tool]'))b.disabled=check;
    pose();
    byId('hint').textContent=check?'Ziehen dreht die Tafel, das Mausrad zoomt, 0 setzt die Ansicht zurück. Alle Tastenkürzel: F1':'Klick oder Leertaste setzt einen Keil. Alle Tastenkürzel: F1';
    byId('resetView').hidden=!check;
    lastPointer=null;keyAim=null;cameraForSize();schedule();
  }
  // Die Kamera folgt der Tafel, also drehen beide Achsen mit: waagerecht ziehen dreht um die senkrechte Achse
  // des Bildes, senkrecht ziehen kippt um die Querachse der Tafel. Das Licht bleibt im Raum stehen.
  const axisX=new THREE.Vector3(1,0,0),axisY=new THREE.Vector3(0,1,0).applyQuaternion(startInverse),step3d=new THREE.Quaternion();
  function orbit(ax,ay){
    turn.multiply(step3d.setFromAxisAngle(axisY,ax)).multiply(step3d.setFromAxisAngle(axisX,ay)).normalize();
    pose();
  }
  // Lage der Tafel und Sonne für den aktuellen Modus. Schatten werden bei jeder Änderung neu berechnet.
  function pose(){
    body.quaternion.copy(inspecting?turn:body.quaternion.identity());
    sun.position.copy(inspecting?inspectSunWorld:writeSun);
    renderer.shadowMap.needsUpdate=true;
  }
  byId('write').onclick=()=>mode(false);byId('inspect').onclick=()=>mode(true);
  byId('outline').onchange=schedule;
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>chooseStylus(b.dataset.tool));
  const tabletZoom=zoomControl('out','in','zoom',value=>{zoom=value;if(value===1){panX=0;panY=0;}cameraForSize();schedule();});
  // Mausrad über der Tafel: im Schreibmodus 1° Griffelwinkel je Rastung (nach vorn steiler, #34).
  // Umschalt + Mausrad und im Streiflicht das Mausrad allein: eine Zoomstufe je Rastung, der Punkt unter dem
  // Mauszeiger bleibt stehen. Edge und Chrome unter Windows melden Umschalt + Rad als waagerechtes Scrollen.
  // Feine Touchpad-Schritte werden gesammelt, bis sie zusammen etwa eine Rastung ergeben.
  let wheelSum=0,wheelTime=-Infinity;
  canvas.addEventListener('wheel',e=>{
    if(e.ctrlKey||e.metaKey)return;
    e.preventDefault();
    const raw=e.shiftKey&&!e.deltaY?e.deltaX:e.deltaY;
    const delta=raw*(e.deltaMode===1?40:e.deltaMode===2?800:1),now=e.timeStamp;
    if(now-wheelTime>400||Math.sign(delta)!==Math.sign(wheelSum))wheelSum=0;
    wheelTime=now;wheelSum+=delta;
    if(Math.abs(wheelSum)<60)return;
    const direction=wheelSum<0?1:-1;wheelSum=0;
    lastPointer=[e.clientX,e.clientY];
    if(!inspecting&&!e.shiftKey){turnStylus(direction);schedule();return;}
    const before=planePoint(e.clientX,e.clientY);
    tabletZoom.step(direction);
    const after=planePoint(e.clientX,e.clientY);
    if(zoom!==1&&before&&after){
      panX=THREE.MathUtils.clamp(panX+before.x-after.x,-hw,hw);
      panY=THREE.MathUtils.clamp(panY+before.y-after.y,-hh,hh);
      cameraForSize();
    }
    lastPointer=[e.clientX,e.clientY];schedule();
  },{passive:false});
  // Ausgangsansicht des Streiflichts: keine Drehung, Ausgangsneigung, mittig, 100 %.
  function resetView(){
    turn.copy(startTurn);pose();panX=0;panY=0;tabletZoom.reset();cameraForSize();schedule();
  }
  byId('resetView').onclick=resetView;
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0||(!tablet.editing&&!inspecting&&!e.shiftKey))return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,pan:e.shiftKey,check:inspecting};
    lastPointer=[e.clientX,e.clientY];schedule();
  };
  canvas.onpointermove=e=>{
    lastPointer=[e.clientX,e.clientY];keyAim=null;
    if(drag&&drag.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<3)return;
      drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
      if(drag.pan){
        const scale=(camera.right-camera.left)/canvas.clientWidth;
        panX=THREE.MathUtils.clamp(panX-dx*scale,-hw,hw);
        panY=THREE.MathUtils.clamp(panY+dy*scale,-hh,hh);
      }else if(drag.check)orbit(dx*.012,dy*.012);
    }
    schedule();
  };
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!inspecting&&!drag.check&&!drag.pan&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3){
      const p=hit(e.clientX,e.clientY);if(p)place(p);
    }
    drag=null;canvas.releasePointerCapture(e.pointerId);lastPointer=e.pointerType==='touch'?null:[e.clientX,e.clientY];schedule();
  };
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;schedule();};
  canvas.onpointerleave=()=>{lastPointer=null;schedule();};
  // Per Tab auf die Tafel: Vorschau erscheint in der Mitte. Beim Klick mit der Maus folgt sie der Maus.
  canvas.addEventListener('focus',()=>{if(!lastPointer&&!keyAim&&canvas.matches(':focus-visible')){keyAim=tabletCentre();schedule();}});
  canvas.addEventListener('blur',()=>{keyAim=null;schedule();});
  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(e.altKey||e.target.isContentEditable||e.target.matches?.('input:not([type=checkbox]),textarea,select'))return;
    if(e.ctrlKey||e.metaKey){
      if(k==='z'||k==='y'){e.preventDefault();byId(k==='y'||e.shiftKey?'redo':'undo').click();}return;
    }
    // Leertaste, 0 und Pos1 nur, wenn kein Bedienelement den Fokus hat. Diese behalten ihre normale Funktion.
    const free=e.target===canvas||e.target===document.body||e.target===document.documentElement;
    const arrow=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key);
    if(!inspecting&&stylus.has(k)){e.preventDefault();if(!e.repeat)chooseStylus(k);}
    else if(e.key===' '&&free){
      e.preventDefault();
      const p=!inspecting&&!e.repeat&&aim();
      if(p)place(p);
    }
    else if(inspecting&&free&&(e.key==='0'||e.key==='Home')){e.preventDefault();resetView();}
    else if(inspecting&&e.target===canvas&&arrow){
      e.preventDefault();orbit(e.key==='ArrowLeft'?-.16:e.key==='ArrowRight'?.16:0,e.key==='ArrowUp'?.12:e.key==='ArrowDown'?-.12:0);schedule();
    }
    else if(!inspecting&&e.target===canvas&&arrow){
      e.preventDefault();const distance=e.shiftKey?40:4;
      moveAim(e.key==='ArrowLeft'?-distance:e.key==='ArrowRight'?distance:0,e.key==='ArrowUp'?distance:e.key==='ArrowDown'?-distance:0);
    }
  });
  // Bildexport: feste Draufsicht der ganzen Tafel im Streiflicht, unabhängig von Zoom, Verschiebung und Drehung.
  const inspectSun=new THREE.Vector3(-6,3,1.45).multiplyScalar(3),writeSun=new THREE.Vector3(-4,3.5,6).multiplyScalar(3);
  // Die Streiflicht-Sonne steht fest im Raum, so wie sie bei der Ausgangslage zur Tafel steht.
  const inspectSunWorld=inspectSun.clone().applyQuaternion(startTurn);
  const exportWidth=3200;
  function exportImage(){
    const worldWidth=2*hw+.8,worldHeight=2*hh+.8,height=Math.round(exportWidth*worldHeight/worldWidth);
    const view=new THREE.OrthographicCamera(-worldWidth/2,worldWidth/2,worldHeight/2,-worldHeight/2,.1,100);
    view.position.set(0,0,24);view.up.set(0,1,0);view.lookAt(0,0,0);view.updateProjectionMatrix();view.updateMatrixWorld();
    const ratio=renderer.getPixelRatio(),size=renderer.getSize(new THREE.Vector2()),reedShown=reed.visible;
    sun.position.copy(inspectSun);body.quaternion.identity();reed.visible=false;renderer.shadowMap.needsUpdate=true;
    renderer.setPixelRatio(1);renderer.setSize(exportWidth,height,false);
    let url;
    try{renderer.render(scene,view);url=canvas.toDataURL('image/png');}
    finally{
      pose();reed.visible=reedShown;
      renderer.setPixelRatio(ratio);renderer.setSize(size.x,size.y,false);render();
    }
    return url;
  }
  function exportFileName(date=new Date()){
    const two=n=>String(n).padStart(2,'0');
    return 'Keilschrift-'+template.value+'-'+date.getFullYear()+'-'+two(date.getMonth()+1)+'-'+two(date.getDate())+'-'+two(date.getHours())+two(date.getMinutes())+'.png';
  }
  // Erst exportieren, wenn alle Abdrücke im Verlauf fertig gerechnet sind (MPM rechnet asynchron).
  byId('saveImage').onclick=async()=>{
    await engine.idle();
    const data=atob(exportImage().split(',')[1]),bytes=new Uint8Array(data.length);
    for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i);
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));link.download=exportFileName();
    document.body.append(link);link.click();link.remove();
    setTimeout(()=>URL.revokeObjectURL(link.href),60000);
  };

  // Umzeichnung halbtransparent über der Tafel. Sie liegt in Tafelkoordinaten und folgt Zoom und Verschiebung.
  const overlay=byId('overlay'),overlayStore=overlaySettings({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
  const overlayInputs={opacity:byId('overlayOpacity'),size:byId('overlaySize'),x:byId('overlayX'),y:byId('overlayY')};
  let overlayAspect=333/227;
  function overlayState(){return overlayStore.get(template.value);}
  function showOverlaySettings(){
    const state=overlayState();
    byId('overlayOn').checked=state.on;byId('overlaySettings').hidden=!state.on;
    for(const [name,input] of Object.entries(overlayInputs)){input.value=state[name];input.nextElementSibling.value=state[name]+' %';}
    schedule();
  }
  // Inhalt der Überlagerung: bei N5147 die feste Umzeichnung, bei den Haustieren das gewählte Wort oder Zeichen.
  // Keile prüfen: Vorlagenkeile über die Lage der Umzeichnung auf die Tafel abbilden und mit den eigenen vergleichen.
  const marks=document.createElementNS('http://www.w3.org/2000/svg','svg');marks.id='overlayMarks';marks.setAttribute('preserveAspectRatio','none');marks.setAttribute('aria-hidden','true');
  overlay.after(marks);
  function templateWedges(){
    if(atfExercise)return null;
    return animalExercise?sheepReference?.wedges():groupWedges;
  }
  function clearComparison(){marks.replaceChildren();byId('compareResult').textContent='';showCompareButton();}
  function showCompareButton(){
    const wedges=templateWedges();
    byId('compare').disabled=!wedges;
    if(!wedges)byId('compareResult').textContent='Für ATF-Vorlagen gibt es keine Keildaten, nur Schriftzeichen. Keile prüfen geht bei den Haustieren und bei N5147.';
  }
  function compareWedges(){
    const wedges=templateWedges();if(!wedges)return;
    // Ohne aufgelegte Umzeichnung gibt es nichts zum Vergleichen: einschalten und erklären.
    if(!overlayState().on){
      overlayStore.set(template.value,{on:true});showOverlaySettings();
      byId('compareResult').textContent='Die Umzeichnung liegt jetzt auf der Tafel. Mit Größe und Lage über deine Keile legen, dann noch einmal Keile prüfen drücken.';
      return;
    }
    const state=overlayState(),[bx,by,bw,bh]=wedges.box;
    const width=Math.min(.9*2*hw,.9*2*hh*overlayAspect)*state.size/100,height=width/overlayAspect;
    const cx=state.x/100*2*hw,cy=state.y/100*2*hh;
    const toTablet=([px,py])=>[cx+((px-bx)/bw-.5)*width,cy-((py-by)/bh-.5)*height];
    const templateTriangles=wedges.keile.map(k=>({stellung:k.stellung,punkte:k.punkte.map(toTablet)}));
    const journal=tablet.journal,start=segmentStart(journal);
    const written=journal.actions.slice(start,journal.cursor).map(action=>{
      const [key,gx,gy,angle]=Griffel.aufloesen(action);
      const x=gx*step-hw,y=gy*step-hh;
      return {stellung:Griffel.posen[key].stellung,punkte:Griffel.umriss(key,angle).map(([dx,dy])=>[x+dx,y+dy])};
    });
    const result=keilVergleich(templateTriangles,written);
    // Markierungen in den Koordinaten der Umzeichnung.
    marks.setAttribute('viewBox',wedges.box.join(' '));marks.replaceChildren();
    const mark=(index,color,dash)=>{
      const poly=document.createElementNS('http://www.w3.org/2000/svg','polygon');
      poly.setAttribute('points',wedges.keile[index].punkte.map(v=>v.join(',')).join(' '));
      poly.setAttribute('fill',color==='#1f7a3a'?'rgba(31,122,58,.35)':'none');poly.setAttribute('stroke',color);
      poly.setAttribute('stroke-width',Math.max(bw,bh)/90);poly.setAttribute('vector-effect','non-scaling-stroke');
      poly.style.strokeWidth='4px';if(dash)poly.setAttribute('stroke-dasharray','8 5');
      poly.dataset.vergleich=color==='#1f7a3a'?'passt':color==='#c0392b'?'fehlt':'stellung';
      marks.append(poly);
    };
    for(const {vorlage} of result.passend)mark(vorlage,'#1f7a3a');
    for(const {vorlage} of result.andereStellung)mark(vorlage,'#d9822b',true);
    for(const i of result.fehlend)mark(i,'#c0392b',true);
    byId('compareResult').textContent=vergleichText(result,templateTriangles.length);
    schedule();
    return result;
  }
  byId('compare').onclick=compareWedges;
  function fillOverlay(){
    clearComparison();
    if(sheepReference)sheepReference.onChange=()=>{};
    if(atfReference)atfReference.onChange=()=>{};
    const lesson=animalExercise?sheepReference:atfExercise?atfReference:null;
    if(lesson){
      let svg=overlay.querySelector('svg');
      if(!svg){svg=document.createElementNS('http://www.w3.org/2000/svg','svg');svg.setAttribute('preserveAspectRatio','none');overlay.replaceChildren(svg);}
      overlayAspect=lesson.drawOverlay(svg);
      lesson.onChange=()=>{overlayAspect=lesson.drawOverlay(svg);clearComparison();showCompareButton();schedule();};
    }else{
      if(!overlay.querySelector('img')){const image=new Image();image.src='umzeichnung.svg';image.alt='';overlay.replaceChildren(image);}
      overlayAspect=333/227;
    }
    showCompareButton();schedule();
  }
  function placeOverlay(w,h){
    const state=overlayState();
    overlay.hidden=!state.on||inspecting;marks.style.display=overlay.hidden?'none':'';
    if(overlay.hidden)return;
    const scale=w/(camera.right-camera.left);
    const width=Math.min(.9*2*hw,.9*2*hh*overlayAspect)*state.size/100,height=width/overlayAspect;
    const x=state.x/100*2*hw,y=state.y/100*2*hh;
    Object.assign(overlay.style,{opacity:state.opacity/100,width:width*scale+'px',height:height*scale+'px',
      left:(w/2+(x-panX)*scale-width*scale/2)+'px',top:(h/2-(y-panY)*scale-height*scale/2)+'px'});
    Object.assign(marks.style,{width:overlay.style.width,height:overlay.style.height,left:overlay.style.left,top:overlay.style.top});
  }
  byId('overlayOn').onchange=()=>{overlayStore.set(template.value,{on:byId('overlayOn').checked});showOverlaySettings();};
  for(const [name,input] of Object.entries(overlayInputs))input.oninput=()=>{overlayStore.set(template.value,{[name]:Number(input.value)});showOverlaySettings();};
  byId('overlayReset').onclick=()=>{overlayStore.reset(template.value);showOverlaySettings();};
  fillOverlay();showOverlaySettings();

  new ResizeObserver(schedule).observe(canvas);
  function showBoard(){
    stylus.restore(tablet.journal.variants,undefined,tablet.journal.winkel);
    rebuild();
  }
  function refreshStoredBoard(){tablet.refresh();showBoard();}
  // Keep localStorage writes synchronous while reserving this journal for a single editor.
  // Edge releases the Web Lock when a tab closes or its renderer terminates.
  let access;
  async function claimBoard(){
    const controller=new AbortController();
    const claimed=tablet;
    access=controller;
    claimed.release();
    refreshStoredBoard();
    try{
      await navigator.locks.request(storageKey,{signal:controller.signal},()=>{
        if(controller.signal.aborted)return;
        claimed.claim();showBoard();
        // Bei geändertem fremdem Stand wird hier nie gespeichert. Die Sperre geht an den anderen Tab zurück.
        if(claimed.state==='conflict')return;
        return new Promise(resolve=>controller.signal.addEventListener('abort',()=>{claimed.release();resolve();},{once:true}));
      });
    }catch{
      if(controller.signal.aborted)return;
      claimed.claim({exclusive:false});rebuild();
    }
  }
  window.addEventListener('storage',e=>{
    if(!tablet.editing&&(e.key===storageKey||e.key===null))refreshStoredBoard();
  });
  window.addEventListener('pagehide',()=>{tablet.release();access.abort();});
  window.addEventListener('pageshow',e=>{if(e.persisted)claimBoard();});
  function switchTemplate(){
    access.abort();
    tablet.release();
    ({stylus,storageKey}=current());
    tablet=boards.open(storageKey,validAction);
    stylus.restore(undefined,'a');drag=null;lastPointer=null;
    mode(inspecting);fillOverlay();showOverlaySettings();claimBoard();
  }
  mode(false);claimBoard();
  // Grafikkarte im Hintergrund vorbereiten. Bis dahin zählen neue Abdrücke als Simulation, schlägt der Start fehl,
  // werden sie als Höhenfeld gerechnet und umgezeichnet.
  MpmGpu?.verfuegbar().then(()=>{showStylus();showModel();});
  MpmGpu?.beiVerlust(()=>{showStylus();showModel();});
  showModel();
  // Ansicht für die Prüfungen: Kamera, Lage der Tafel und Sonne.
  const ansicht=()=>[...camera.position.toArray(),...depthCamera.position.toArray(),...body.quaternion.toArray()];
  return {fields,camera,renderer,render,ansicht,sonne:()=>sun.position.toArray(),stylusKey:()=>stylus.key,switchTemplate,exportImage,exportFileName,resetView,engine,idle:()=>engine.idle()};
}
let board;
template.onchange=()=>{
  showTemplate();
  board?.switchTemplate();
  history.replaceState(null,'','#'+template.value);
};
try{board=writingBoard();}
catch(error){
  console.error(error);
  byId('status').textContent='Die 3D-Tafel konnte nicht starten. Bitte die lokale Datei in Edge oder Chrome mit aktivierter Grafikbeschleunigung öffnen.';
  document.querySelectorAll('#workspace section:first-child button,#outline').forEach(el=>el.disabled=true);
}
