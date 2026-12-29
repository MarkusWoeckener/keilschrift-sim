'use strict';
const byId=id=>document.getElementById(id);
const template=byId('template');
// In einer Vorschau gibt die Einzeldatei die Adresse vor (tools/einbettung.mjs).
const adresse=window.seitenAdresse||location;
const linkedTemplate=new URLSearchParams(adresse.search).get('uebung');
const selectedTemplate=['#einstieg','#haustiere','#n5147','#atf'].includes(adresse.hash)?adresse.hash.slice(1):linkedTemplate;
// Ohne ausdrückliche Wahl beginnt, wer neu hier ist, mit den ersten Schritten. ?uebung=start führt sonst zu den Haustieren.
const named=['einstieg','haustiere','n5147','atf'].includes(selectedTemplate);
// ?uebung=weiter (Startseite) öffnet die zuletzt benutzte Vorlage, sonst die Haustiere.
const lastTemplateKey='letzte-vorlage-v1';
function lastTemplate(){
  try{const v=JSON.parse(localStorage.getItem(lastTemplateKey))?.vorlage;return ['haustiere','n5147','atf'].includes(v)?v:'haustiere';}
  catch{return 'haustiere';}
}
template.value=named?selectedTemplate:selectedTemplate==='weiter'?lastTemplate():Einstieg.neuHier()?'einstieg':selectedTemplate==='start'?'haustiere':'n5147';
// Aus Satzbaukasten oder ATF-Editor zum Üben gekommen: ein Knopf führt dorthin zurück.
{
  const back={satzbaukasten:['satzbaukasten.html','◀ Satzbaukasten'],editor:['atf-editor.html','◀ ATF-Editor']}[new URLSearchParams(adresse.search).get('von')];
  if(back){const link=byId('zurueck');link.href=back[0];link.textContent=back[1];link.hidden=false;}
}
let animalExercise,atfExercise,beginnerExercise,sheepReference,atfReference,beginnerReference;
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
  // upTo: größte Stufe bis zu diesem Faktor.
  return {step:delta=>set(index+delta),reset:()=>set(0),upTo:factor=>set(zoomLevels.filter(v=>v<=factor*100).length-1)};
}
function bindReferenceZoom(refView,image){
  zoomControl('refOut','refIn','refZoom',(zoom,old)=>{
    const x=(refView.scrollLeft+refView.clientWidth/2)/old;
    const y=(refView.scrollTop+refView.clientHeight/2)/old;
    image.style.width=(zoom*100)+'%';
    refView.scrollTo(x*zoom-refView.clientWidth/2,y*zoom-refView.clientHeight/2);
  });
}
const groupReference=byId('reference'),animalReference=groupReference.cloneNode(true),atfSection=groupReference.cloneNode(true),beginnerSection=groupReference.cloneNode(true);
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
    gross:byId('bigUi').getAttribute('aria-pressed')==='true',natuerlich:byId('natural').checked}));}catch{}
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
  if(typeof layout.natuerlich==='boolean')byId('natural').checked=layout.natuerlich;
}
byId('showRef').onchange=event=>{
  // Die ersten Schritte stehen in der Vorlage, ohne sie fehlt die Anleitung.
  byId('reference').hidden=!byId('showRef').checked&&template.value!=='einstieg';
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
  animalExercise=template.value==='haustiere';atfExercise=template.value==='atf';beginnerExercise=template.value==='einstieg';
  const reference=animalExercise?animalReference:atfExercise?atfSection:beginnerExercise?beginnerSection:groupReference;
  if(byId('reference')!==reference)byId('reference').replaceWith(reference);
  if(template.value==='n5147')bindGroupPicture();
  // Erste Schritte: nur die nötigen Bedienelemente, jeder Schritt mit eigener Tafel.
  byId('workspace').classList.toggle('einstieg',beginnerExercise);
  if(beginnerExercise&&!beginnerReference)beginnerReference=Einstieg.oeffnen(reference,{onTafelWechsel:()=>board?.switchTemplate(),
    onFertig:()=>{template.value='haustiere';template.onchange();}});
  // ATF-Vorlage: erst beim ersten Zeigen aufbauen. Ein anderer Text wechselt auch die Tafel.
  if(atfExercise&&!atfReference)atfReference=openAtfReference(reference,{onTafelWechsel:()=>board?.switchTemplate()});
  if(animalExercise&&!byId('referenceImage')){
    const photo=byId('photo'),view=photo.parentElement;
    sheepReference=openSheepReference(reference,photo);
    bindReferenceZoom(view,byId('referenceImage'));
  }
  if(!beginnerExercise)try{localStorage.setItem(lastTemplateKey,JSON.stringify({vorlage:template.value}));}catch{}
  byId('showRef').onchange();
  document.title=beginnerExercise?'Keilschrift schreiben · Erste Schritte':animalExercise?'Haustiere · UM 29-16-294':atfExercise?'Keilschrift schreiben · ATF-Vorlage':'Keilschrift schreiben · N5147';
}
showTemplate();

function writingBoard(){
  // Feld der Tafel: Schritt 0,025 mm, Höhen als Int16 in 0,0001 mm. Die Größe wählt jede Tafel selbst (journal.groesse).
  const step=Griffel.schritt,unit=.0001;
  let size=null,nx,ny,hw,hh,edge,shape,engine,natural=false;
  const tones={};
  const toneFor=id=>{const g=TafelGroessen.masse[id];return tones[id]??=abdruckModelle(g.nx,g.ny);};
  const sizeOf=journal=>TafelGroessen.von(journal.groesse);
  const validAction=(action,journal)=>!!sizeOf(journal)&&toneFor(sizeOf(journal)).valid(action);
  // Alle Vorlagen schreiben mit demselben Griffel (#43). Jede merkt sich ihre eigene Auswahl.
  const group={stylus:stylusSelection(Griffel,{anfang:1}),storageKey:'n5147-schreiben-v1'};
  const animals={stylus:stylusSelection(Griffel,{anfang:1}),storageKey:'um-29-16-294-schreiben-v1'};
  // ATF-Vorlagen: eine Tafel je Text (&P-Nummer), alle mit derselben Griffelauswahl.
  const atfStylus=stylusSelection(Griffel,{anfang:1});
  const beginnerStylus=stylusSelection(Griffel,{anfang:1});
  const current=()=>beginnerExercise?{stylus:beginnerStylus,storageKey:beginnerReference.storageKey}:atfExercise?{stylus:atfStylus,storageKey:atfReference.schluessel+'-schreiben-v1'}:animalExercise?animals:group;
  // Schon der Zugriff auf localStorage kann bei gesperrtem Speicher werfen. Erst im geschützten Lesen oder Schreiben zugreifen.
  const boards=boardStorage({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)},
    {neu:()=>({actions:[],cursor:0,groesse:TafelGroessen.standard}),erneuern:TafelGroessen.erneuern});
  let {stylus,storageKey}=current();
  const canvas=byId('clay'), stage=byId('stage'), status=byId('status');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
  // Im Streiflicht zeigt eine Kamera mit echter Perspektive die gekippte Tafel. Die Parallelprojektion lässt
  // die entferntere Kante länger wirken. Abstand etwa wie ein Betrachter, der die Tafel in der Hand hält.
  let viewDistance=50;const depthCamera=new THREE.PerspectiveCamera(20,1,1,500);
  const view=()=>inspecting?depthCamera:camera;
  scene.background=new THREE.Color(0x494137);
  const sun=new THREE.DirectionalLight(0xffecd1,3.1);
  sun.castShadow=true;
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
  const surface=new THREE.Mesh(new THREE.BufferGeometry(),mat),side=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({color:0xb18462,roughness:.94,side:THREE.DoubleSide}));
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
  const gpuReady=()=>MpmGpu&&MpmGpu.zustand!=='fehlt';
  // Neue Abdrücke dieser Sitzung. Nur sie werden bei einem Rückfall auf das Höhenfeld umgezeichnet.
  const fresh=new WeakSet();
  let progress=null,lightScale=1,inspecting=false,changing=false,selected=null,shifted=null,shiftTimer=0,keyAim=null,zoom=1,panX=0,panY=0;
  const states=tafelstaende(()=>indexedDB);
  // Rechner einer Tafelgröße. Meldungen eines abgelösten Rechners zählen nicht mehr.
  function newEngine(id){
    const tone=toneFor(id),{nx,ny}=TafelGroessen.alle[id],large=nx*ny>5e6;
    const mine=callback=>(...args)=>engine===own?callback(...args):undefined;
    const own=tafelRechner({nx,ny,unit,modelle:{'hoehenfeld-v2':tone.heightfield,[tone.simulationsModell]:tone.simulation},
      ersatz:tone.heightfield,aufloesen:tone.resolve,speicher:states,...(large?{merken:8,behalten:4}:{merken:14,behalten:6}),
      beiAnzeige:mine(field=>{showField(field);showModel();}),
      beiBild:mine(showField),
      beiFortschritt:mine(info=>{progress=info;showModel();}),
      beiRueckfall:mine((index,action)=>fresh.has(action)&&tablet.retag(index,action,'hoehenfeld-v2'))});
    return own;
  }
  // Ausgangsansicht zum Schreiben: Die Tafel hat echte Größe, ein Keil ist auf ihr klein. Deshalb zeigt sie zuerst
  // einen Ausschnitt um die vorhandenen Keile, sonst um die Mitte. Er ist mindestens 12 mm hoch.
  function startView(){
    const list=wedges().map(({aktion})=>aktion),span=k=>{const v=list.map(a=>a[k]);return v.length?[Math.min(...v),Math.max(...v)]:[0,0];};
    const [x0,x1]=span(1),[y0,y1]=span(2),width=(x1-x0)*step+5,height=(y1-y0)*step+5;
    const w=canvas.clientWidth||4,h=canvas.clientHeight||3,whole=Math.max(2*hw+1.6,(2*hh+1.6)*w/h);
    tabletZoom.upTo(whole/Math.max(12*w/h,width,height*w/h));
    const showsPart=zoom>1&&list.length;
    panX=showsPart?(x0+x1)/2*step-hw:0;panY=showsPart?(y0+y1)/2*step-hh:0;
    cameraForSize();schedule();
  }
  // Tafelkörper, Licht und Rechner auf Größe und Oberfläche der gewählten Tafel einstellen.
  function fitTablet(){
    const id=sizeOf(tablet.journal)??TafelGroessen.standard,wanted=byId('natural').checked;
    if(id===size&&wanted===natural)return;
    const resized=id!==size;
    shape?.dispose();
    shape=tafelKoerper(id,{einheit:unit,natuerlich:wanted});natural=wanted;
    surface.geometry=shape.geometry;side.geometry=shape.sides;
    ({nx,ny,hw,hh,edge}=shape);
    if(resized){
      size=id;engine=newEngine(id);progress=null;
      const radius=Math.hypot(hw,hh)+1.4,camera=sun.shadow.camera;
      lightScale=radius/10;
      Object.assign(camera,{left:-radius,right:radius,top:radius,bottom:-radius,near:.1,far:55*lightScale});camera.updateProjectionMatrix();
      sun.shadow.map?.dispose();sun.shadow.map=null;
      const map=radius>12?4096:2048;sun.shadow.mapSize.set(map,map);
      texture.repeat.set(9*hw/7,6*hh/5);
      viewDistance=50*Math.max(1,hw/7,hh/5);depthCamera.near=viewDistance/50;depthCamera.far=viewDistance*10;
      keyAim=null;selected=null;
      // Die Lageregler der Umzeichnung reichen bis zum Rand der Tafel.
      showOverlaySettings();
    }
    byId('size').value=size;
    shape.zeigen(engine.fields);pose();schedule();
  }
  // Verlauf, Schreibrecht und Speicherzustand der gewählten Tafel.
  let tablet=boards.open(storageKey,validAction);
  function segmentStart(journal){return journal.cursor?journal.actions.lastIndexOf(null,journal.cursor-1)+1:0;}
  // Modell des nächsten Abdrucks: mit der Grafikkarte die Simulation, sonst das Höhenfeld.
  function nextModel(){return gpuReady()?toneFor(size).simulationsModell:'hoehenfeld-v2';}
  function showModel(){
    const model=nextModel();
    // Klare Sprache in der Zeile, der technische Grund steht im Tooltip.
    let text=model==='hoehenfeld-v2'?'Ton: einfache Berechnung':MpmGpu.zustand==='bereit'?'Ton: genaue Simulation auf der Grafikkarte':'Ton: genaue Simulation, die Grafikkarte wird vorbereitet';
    const reason=model==='hoehenfeld-v2'&&MpmGpu?.grund();
    if(reason)text+=' · keine Grafikkarte nutzbar';
    byId('ton').title=reason?'Höhenfeld statt Tonsimulation: '+reason:'';
    if(engine.statistik.ersatz)text+=' · einige Abdrücke einfach nachgerechnet, weil die Grafikkarte fehlte';
    if(progress)text+=progress.gesamt>1?' · rechnet Abdruck '+progress.nummer+' von '+progress.gesamt:' · rechnet';
    byId('ton').textContent=text;
  }
  function showField(field){
    if(!shape.zeigen(field))return;
    renderer.shadowMap.needsUpdate=true;schedule();
  }
  // Sichtbare Keile des aktuellen Abschnitts: [{aktion, index}], index zählt ab dem Anfang des Abschnitts.
  function wedges(){const j=tablet.journal;return wirksameKeile(j.actions.slice(segmentStart(j),j.cursor));}
  function rebuild(){
    const journal=tablet.journal,canEdit=tablet.editing;
    fitTablet();
    const visible=wedges(),count=visible.length;
    if(!visible.some(e=>e.index===selected))selected=null;
    byId('count').value=count+(count===1?' Keil':' Keile');
    byId('write').textContent=canEdit?'Schreiben':'Nur lesen';
    byId('clear').disabled=!canEdit||count===0;byId('size').disabled=!canEdit;byId('openTablet').disabled=!canEdit;byId('change').disabled=!canEdit;byId('undo').disabled=!canEdit||!journal.cursor;byId('redo').disabled=!canEdit||journal.cursor===journal.actions.length;
    status.textContent=tablet.describe();
    clearComparison();
    showStylus();
    engine.ziel(storageKey,journal.actions,journal.cursor,{speichern:canEdit});
    guide();
  }
  // Erste Schritte: Umriss liegt immer auf der Tafel, nach jeder Änderung kommt die Rückmeldung.
  function guide(){if(beginnerExercise){const n=wedges().length;beginnerReference.pruefen(n?compareWedges():null,n);}}
  const redraw=changed=>{if(changed)rebuild();};
  function place(p){
    const action=[stylus.key,...p,stylus.angle,nextModel()];
    // Natürlicher Ton: jeder Keil fällt ein wenig anders aus. Die Handzahl steht im Verlauf.
    if(natural)action.push(1+Math.floor(Math.random()*999));
    fresh.add(action);add(action);
  }
  const add=action=>redraw(tablet.add(action));
  byId('clear').onclick=()=>add(null);
  byId('undo').onclick=()=>{commitShift();redraw(tablet.undo());showChosen();};
  byId('redo').onclick=()=>{commitShift();redraw(tablet.redo());showChosen();};

  // Größe wählen: Die Keile behalten ihren Abstand zur Mitte und werden auf der neuen Tafel neu gerechnet.
  byId('size').onchange=()=>{
    const from=size,to=byId('size').value,next=TafelGroessen.umrechnen(tablet.journal,from,to,wirksameKeile);
    if(!next){byId('size').value=from;status.textContent='Auf die kleinere Tafel passen nicht alle Keile. Lösche oder verschiebe zuerst die Keile am Rand.';return;}
    const {gekuerzt,...journal}=next;
    if(!tablet.replace({...tablet.journal,...journal,groesse:to})){byId('size').value=from;return;}
    rebuild();startView();
    if(gekuerzt)status.textContent='Tafelgröße geändert. Rückgängig reicht nur bis zu diesem Schritt.';
  };
  byId('natural').onchange=()=>{saveLayout();fitTablet();showModel();};

  // Ausgangslage im Streiflicht: oberer Rand um 0,62 rad nach hinten gekippt.
  const startTurn=new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1,0,0),-.62),turn=startTurn.clone();
  const startInverse=startTurn.clone().invert(),follow=new THREE.Quaternion(),unfollow=new THREE.Matrix4();
  let hover=null,lastPointer=null,drag=null,frame=0;
  const marker=byId('preview').querySelector('g'),paths=marker.querySelectorAll('path');
  const plane=new THREE.Plane(new THREE.Vector3(0,0,1),0),ray=new THREE.Raycaster();
  function cameraForSize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
    const worldWidth=Math.max(2*hw+1.6,(2*hh+1.6)*w/h)/zoom;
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
    if(!tablet.editing||inspecting||changing||drag)return null;
    return lastPointer?hit(...lastPointer):keyAim;
  }
  const viewCentre=()=>[Math.round((panX+hw)/step),Math.round((panY+hh)/step)];
  // Pfeiltasten verschieben die Vorschau um 0,1 mm, mit Umschalt um 1 mm, und halten sie auf der Tafel.
  function moveAim(dx,dy){
    let [gx,gy]=aim()??viewCentre();
    gx=THREE.MathUtils.clamp(gx+dx,0,nx-1);gy=THREE.MathUtils.clamp(gy+dy,0,ny-1);
    const limit=Math.floor((edge(gy*step-hh)+hw)/step+1e-9),lowest=nx-1-limit;
    keyAim=[THREE.MathUtils.clamp(gx,lowest,limit),gy];lastPointer=null;
    // Der Ausschnitt folgt der Vorschau, wenn sie an seinen Rand kommt.
    const x=keyAim[0]*step-hw,y=gy*step-hh,wide=camera.right*.8,high=camera.top*.8;
    if(zoom>1){panX=THREE.MathUtils.clamp(panX,x-wide,x+wide);panY=THREE.MathUtils.clamp(panY,y-high,y+high);}
    schedule();
  }
  // Keil ändern: Umriss des gewählten Keils an seiner Stelle oder dort, wohin er gerade geschoben wird.
  function chosen(){return changing&&selected!==null?wedges().find(e=>e.index===selected):null;}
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
    const wedge=!inspecting&&chosen();
    if(wedge){
      const [key,gx,gy,angle]=Griffel.aufloesen(wedge.aktion),[sx,sy]=shifted??[gx,gy],scale=w/(camera.right-camera.left);
      const outline=Griffel.pfad(key,angle);paths.forEach(path=>path.setAttribute('d',outline));
      marker.style.display='';
      marker.setAttribute('transform','translate('+(w/2+(sx*step-hw-panX)*scale)+' '+(h/2-(sy*step-hh-panY)*scale)+') scale('+scale+')');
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
  function mode(check,change=false){
    commitShift();
    inspecting=check;changing=change;selected=null;
    byId('write').setAttribute('aria-pressed',!check&&!change);byId('inspect').setAttribute('aria-pressed',check);byId('change').setAttribute('aria-pressed',change);
    stage.classList.toggle('inspect',check);stage.classList.toggle('change',change);byId('outline').disabled=check||change;
    for(const b of document.querySelectorAll('[data-tool]'))b.disabled=check||change;
    byId('changeTools').hidden=!change;showChosen();showStylus();
    pose();
    byId('hint').textContent=change?'Keil anklicken oder mit der Leertaste durchgehen. Ziehen oder Pfeiltasten verschieben ihn, Entf löscht ihn. Alle Tastenkürzel: F1':check?'Ziehen dreht die Tafel, das Mausrad zoomt, 0 setzt die Ansicht zurück. Alle Tastenkürzel: F1':'Klick oder Leertaste setzt einen Keil. Alle Tastenkürzel: F1';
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
    sun.position.copy(inspecting?inspectSunWorld:writeSun).multiplyScalar(lightScale);
    renderer.shadowMap.needsUpdate=true;
  }
  byId('write').onclick=()=>mode(false);byId('inspect').onclick=()=>mode(true);byId('change').onclick=()=>mode(false,true);
  // Einzelne Keile ändern. Jede Änderung ist ein Eintrag im Verlauf und lässt sich zurücknehmen.
  function showChosen(){
    const list=changing?wedges():[],at=list.findIndex(e=>e.index===selected),wedge=list[at];
    byId('deleteWedge').disabled=!wedge;
    byId('chosen').textContent=wedge?'Keil '+(at+1)+' von '+list.length+' · '+Griffel.posen[Griffel.aufloesen(wedge.aktion)[0]].name.replace(/^./,c=>c.toUpperCase())+' · '+
      Griffel.stellungen[Griffel.posen[Griffel.aufloesen(wedge.aktion)[0]].stellung].name:list.length?'Noch kein Keil gewählt.':'Auf der Tafel steht noch kein Keil.';
    schedule();
  }
  function choose(index){commitShift();selected=index;showChosen();}
  // Nächster Keil am Punkt: im Umriss oder höchstens 0,4 mm daneben. Bei mehreren gewinnt die nächste Mitte.
  function wedgeAt(clientX,clientY){
    const p=planePoint(clientX,clientY);if(!p)return null;
    let best=null,distance=Infinity;
    for(const {index,aktion} of wedges()){
      const [key,gx,gy,angle]=Griffel.aufloesen(aktion),t=Griffel.umriss(key,angle).map(([x,y])=>[x+gx*step-hw,y+gy*step-hh]);
      let outside=0;const turnSign=Math.sign((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]));
      for(let i=0;i<3;i++){const [a,b]=[t[i],t[(i+1)%3]],l=Math.hypot(b[0]-a[0],b[1]-a[1]);
        outside=Math.max(outside,-turnSign*((b[0]-a[0])*(p.y-a[1])-(b[1]-a[1])*(p.x-a[0]))/l);}
      if(outside>.4)continue;
      const d=10*outside+Math.hypot(p.x-(t[0][0]+t[1][0]+t[2][0])/3,p.y-(t[0][1]+t[1][1]+t[2][1])/3);
      if(d<distance){distance=d;best=index;}
    }
    return best;
  }
  function onTablet(gx,gy){
    gy=THREE.MathUtils.clamp(gy,0,ny-1);
    const limit=Math.floor((edge(gy*step-hh)+hw)/step+1e-9);
    return [THREE.MathUtils.clamp(gx,nx-1-limit,limit),gy];
  }
  function shift(dx,dy){
    const wedge=chosen();if(!wedge||!tablet.editing)return;
    const [x,y]=shifted??wedge.aktion.slice(1,3);shifted=onTablet(x+dx,y+dy);schedule();
  }
  // Verschieben erst beim Loslassen der Maus oder kurz nach der letzten Pfeiltaste eintragen, damit nicht jeder Schritt rechnet.
  function commitShift(){
    clearTimeout(shiftTimer);
    const wedge=chosen(),target=shifted;shifted=null;
    if(wedge&&target&&(target[0]!==wedge.aktion[1]||target[1]!==wedge.aktion[2])){add(['verschoben',wedge.index,...target]);showChosen();}
  }
  function deleteWedge(){
    commitShift();const wedge=chosen();if(!wedge||!tablet.editing)return;
    selected=null;add(['weg',wedge.index]);showChosen();
  }
  function nextWedge(step){
    const list=wedges();if(!list.length)return;
    const at=list.findIndex(e=>e.index===selected);
    choose(list[at<0?(step>0?0:list.length-1):(at+step+list.length)%list.length].index);
  }
  byId('deleteWedge').onclick=deleteWedge;byId('nextWedge').onclick=()=>nextWedge(1);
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
    if(changing&&!e.shiftKey)return;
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
    if(changing&&!drag.pan){
      choose(wedgeAt(e.clientX,e.clientY));
      const p=planePoint(e.clientX,e.clientY),wedge=chosen();
      drag.change=wedge?{x:p.x,y:p.y,from:wedge.aktion.slice(1,3)}:true;
    }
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
      }else if(drag.change){
        const p=planePoint(e.clientX,e.clientY),{from,x,y}=drag.change;
        if(from&&p)shifted=onTablet(from[0]+Math.round((p.x-x)/step),from[1]+Math.round((p.y-y)/step));
      }else if(drag.check)orbit(dx*.012,dy*.012);
    }
    schedule();
  };
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(drag.change)commitShift();
    else if(!inspecting&&!drag.check&&!drag.pan&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3){
      const p=hit(e.clientX,e.clientY);if(p)place(p);
    }
    drag=null;canvas.releasePointerCapture(e.pointerId);lastPointer=e.pointerType==='touch'?null:[e.clientX,e.clientY];schedule();
  };
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{if(drag?.change)shifted=null;drag=null;schedule();};
  canvas.onpointerleave=()=>{lastPointer=null;schedule();};
  // Per Tab auf die Tafel: Vorschau erscheint in der Mitte. Beim Klick mit der Maus folgt sie der Maus.
  canvas.addEventListener('focus',()=>{if(!lastPointer&&!keyAim&&!changing&&canvas.matches(':focus-visible')){keyAim=viewCentre();schedule();}});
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
    if(changing){
      if(free&&(e.key==='Delete'||e.key==='Backspace')){e.preventDefault();if(!e.repeat)deleteWedge();}
      else if(free&&e.key===' '){e.preventDefault();if(!e.repeat)nextWedge(e.shiftKey?-1:1);}
      else if(e.target===canvas&&arrow){
        e.preventDefault();const d=e.shiftKey?40:4;
        shift(e.key==='ArrowLeft'?-d:e.key==='ArrowRight'?d:0,e.key==='ArrowUp'?d:e.key==='ArrowDown'?-d:0);
        clearTimeout(shiftTimer);shiftTimer=setTimeout(commitShift,500);
      }
    }
    else if(!inspecting&&stylus.has(k)){e.preventDefault();if(!e.repeat)chooseStylus(k);}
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
    sun.position.copy(inspectSun).multiplyScalar(lightScale);body.quaternion.identity();reed.visible=false;renderer.shadowMap.needsUpdate=true;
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

  // Tafel als Datei sichern und wieder öffnen (web/tafeldatei.js).
  byId('saveTablet').onclick=async()=>{
    commitShift();await engine.idle();
    const text=await TafelDatei.schreiben({vorlage:template.value,atf:atfExercise?atfReference.sichern():null,journal:tablet.journal,
      stand:wedges().length?{kennung:engine.stand,feld:engine.fields}:null});
    const link=document.createElement('a');
    link.href=URL.createObjectURL(new Blob([text],{type:'application/json'}));link.download=exportFileName().replace(/^Keilschrift-(.*)\.png$/,'Tontafel-$1.json');
    document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),60000);
    status.textContent='Tafel gesichert: '+link.download;
  };
  const validJournal=j=>!!j&&Array.isArray(j.actions)&&!!sizeOf(j)&&j.actions.every(a=>validAction(a,j))&&Number.isInteger(j.cursor)&&j.cursor>=0&&j.cursor<=j.actions.length;
  // Eigene Rückfrage statt confirm(): große Schrift, Tastatur und Vorleseprogramm wie in der übrigen App.
  function ask(text){
    const box=byId('ask');byId('askText').textContent=text;box.returnValue='';box.showModal();
    return new Promise(ok=>box.addEventListener('close',()=>ok(box.returnValue==='ja'),{once:true}));
  }
  async function openTablet(text){
    let file;
    try{file=await TafelDatei.lesen(text,validJournal);}catch(error){status.textContent=error.message;return false;}
    // Erst zur Vorlage der Datei wechseln, dann deren Tafel ersetzen. Klappt das nicht oder bricht die Person ab,
    // kommen die vorige Vorlage und der vorige ATF-Text zurück: laden() merkt den neuen Text sofort im Browser.
    const before=template.value;
    template.value=file.vorlage;showTemplate();
    const oldAtf=file.vorlage==='atf'?atfReference.sichern():null;
    const giveUp=message=>{
      if(oldAtf)atfReference.laden(oldAtf.text,{tafelIndex:oldAtf.tafel,zeile:oldAtf.zeile});
      template.value=before;showTemplate();history.replaceState(null,'','#'+before);switchTemplate();
      status.textContent=message;return false;
    };
    if(file.vorlage==='atf'&&!atfReference.laden(file.atf.text,{tafelIndex:file.atf.tafel,zeile:file.atf.zeile}))return giveUp('Der ATF-Text der Tafeldatei ist nicht lesbar.');
    history.replaceState(null,'','#'+template.value);switchTemplate();
    for(let i=0;i<60&&!tablet.editing;i++)await new Promise(ok=>setTimeout(ok,50));
    if(!tablet.editing)return giveUp('Diese Tafel ist in einem anderen Tab geöffnet. Schließe ihn und öffne die Datei noch einmal.');
    const target=tablet,n=wedges().length;
    if(n&&!await ask('Auf dieser Tafel '+(n===1?'steht schon 1 Keil':'stehen schon '+n+' Keile')+'. Die Tafel aus der Datei ersetzt sie. Sichere sie vorher, wenn du sie behalten willst.'))return giveUp('Nichts geändert.');
    if(tablet!==target||!tablet.replace(TafelGroessen.erneuern(file.journal)))return giveUp('Die Tafel wurde inzwischen gewechselt. Öffne die Datei noch einmal.');
    fitTablet();
    if(file.stand)engine.aufnehmen(file.stand.kennung,file.stand.feld);
    showBoard();startView();
    if(tablet.state==='saved')status.textContent='Tafel aus der Datei geöffnet.';
    return true;
  }
  byId('openTablet').onclick=()=>byId('tabletFile').click();
  byId('tabletFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(f)await openTablet(await f.text());};

  // Umzeichnung halbtransparent über der Tafel. Sie liegt in Tafelkoordinaten und folgt Zoom und Verschiebung.
  const overlay=byId('overlay'),overlayStore=overlaySettings({getItem:key=>localStorage.getItem(key),setItem:(key,value)=>localStorage.setItem(key,value)});
  const overlayInputs={opacity:byId('overlayOpacity'),size:byId('overlaySize'),x:byId('overlayX'),y:byId('overlayY')};
  let overlayAspect=333/227;
  // Breite der Umzeichnung in mm bei 100 %.
  const sheetWidth=()=>.9*Math.min(overlaySheet.breite,overlaySheet.hoehe*overlayAspect);
  function overlayState(){return beginnerExercise?{...overlayDefaults,on:true}:overlayStore.get(template.value);}
  function showOverlaySettings(){
    const state=overlayState();
    byId('overlayOn').checked=state.on;byId('overlaySettings').hidden=!state.on;
    // Verschieben höchstens bis zum Rand der gewählten Tafel.
    for(const [input,most] of [[overlayInputs.x,hw/overlaySheet.breite],[overlayInputs.y,hh/overlaySheet.hoehe]]){input.max=Math.round(100*most);input.min=-input.max;}
    for(const [name,input] of Object.entries(overlayInputs)){input.value=state[name];input.nextElementSibling.value=state[name]+' %';}
    schedule();
  }
  // Inhalt der Überlagerung: bei N5147 die feste Umzeichnung, bei den Haustieren das gewählte Wort oder Zeichen.
  // Keile prüfen: Vorlagenkeile über die Lage der Umzeichnung auf die Tafel abbilden und mit den eigenen vergleichen.
  const marks=document.createElementNS('http://www.w3.org/2000/svg','svg');marks.id='overlayMarks';marks.setAttribute('preserveAspectRatio','none');marks.setAttribute('aria-hidden','true');
  overlay.after(marks);
  function templateWedges(){
    if(beginnerExercise)return beginnerReference.wedges();
    if(atfExercise)return atfReference.wedges();
    return animalExercise?sheepReference?.wedges():groupWedges;
  }
  function clearComparison(){marks.replaceChildren();byId('compareResult').textContent='';showCompareButton();}
  function showCompareButton(){
    const wedges=templateWedges();
    byId('compare').disabled=byId('align').disabled=!wedges;
    if(!wedges)byId('compareResult').textContent=atfReference.ohneKeile();
  }
  // Eigene Keile als Dreiecke in mm auf der Tafel.
  function writtenWedges(){
    return wedges().map(({aktion})=>{
      const [key,gx,gy,angle]=Griffel.aufloesen(aktion),x=gx*step-hw,y=gy*step-hh;
      return {stellung:Griffel.posen[key].stellung,punkte:Griffel.umriss(key,angle).map(([dx,dy])=>[x+dx,y+dy])};
    });
  }
  // Umzeichnung selbst über die eigenen Keile legen: Größe und Lage, bei denen die meisten Keile zusammenpassen.
  function alignOverlay(){
    const template_=templateWedges();if(!template_)return false;
    const [bx,by,bw,bh]=template_.box,full=sheetWidth(),mm=full/bw;
    // Vorlage bei 100 % in der Tafelmitte.
    const base=template_.keile.map(k=>({stellung:k.stellung,punkte:k.punkte.map(([px,py])=>[(px-bx-bw/2)*mm,(by+bh/2-py)*mm])}));
    const fit=keilAusrichtung(base,writtenWedges(),{faktor:overlayLimits.size.map(v=>v/100)});
    if(!fit)return false;
    overlayStore.set(template.value,{on:true,size:Math.round(fit.faktor*1000)/10,x:Math.round(fit.x/overlaySheet.breite*1000)/10,y:Math.round(fit.y/overlaySheet.hoehe*1000)/10});
    showOverlaySettings();return true;
  }
  byId('align').onclick=()=>{
    clearComparison();
    byId('compareResult').textContent=alignOverlay()?'Die Umzeichnung liegt jetzt über deinen Keilen.':'Automatisch ausrichten braucht mindestens zwei Keile, die zur Vorlage passen. Lege sie sonst mit Größe und Lage von Hand darüber.';
  };
  function compareWedges(){
    const wedges=templateWedges();if(!wedges)return;
    // Ohne aufgelegte Umzeichnung: einschalten und gleich passend über die eigenen Keile legen.
    if(!overlayState().on){
      overlayStore.set(template.value,{on:true});showOverlaySettings();
      if(!alignOverlay()){byId('compareResult').textContent='Die Umzeichnung liegt jetzt auf der Tafel. Mit Größe und Lage über deine Keile legen, dann noch einmal Keile prüfen drücken.';return;}
    }
    const state=overlayState(),[bx,by,bw,bh]=wedges.box;
    const width=sheetWidth()*state.size/100,height=width/overlayAspect;
    const cx=state.x/100*overlaySheet.breite,cy=state.y/100*overlaySheet.hoehe;
    const toTablet=([px,py])=>[cx+((px-bx)/bw-.5)*width,cy-((py-by)/bh-.5)*height];
    const templateTriangles=wedges.keile.map(k=>({stellung:k.stellung,punkte:k.punkte.map(toTablet)}));
    const written=writtenWedges();
    const result=keilVergleich(templateTriangles,written);
    // Markierungen in den Koordinaten der Umzeichnung.
    marks.setAttribute('viewBox',wedges.box.join(' '));marks.replaceChildren();
    const mark=(index,color,dash)=>{
      const poly=document.createElementNS('http://www.w3.org/2000/svg','polygon');
      poly.setAttribute('points',wedges.keile[index].punkte.map(v=>v.join(',')).join(' '));
      poly.setAttribute('fill',color==='#1f7a3a'?'rgba(31,122,58,.35)':'none');poly.setAttribute('stroke',color);
      poly.setAttribute('stroke-width',Math.max(bw,bh)/90);poly.setAttribute('vector-effect','non-scaling-stroke');
      poly.style.strokeWidth='4px';if(dash)poly.setAttribute('stroke-dasharray','8 5');
      poly.dataset.vergleich=color==='#1f7a3a'?'passt':color==='#c0392b'?'fehlt':color==='#1f5fa8'?'laenge':'stellung';
      marks.append(poly);
    };
    for(const {vorlage} of result.passend)mark(vorlage,'#1f7a3a');
    for(const {vorlage} of result.andereLaenge)mark(vorlage,'#1f5fa8',true);
    for(const {vorlage} of result.andereStellung)mark(vorlage,'#d9822b',true);
    // In den ersten Schritten bleibt ein noch offener Umriss einfach dunkel.
    if(!beginnerExercise)for(const i of result.fehlend)mark(i,'#c0392b',true);
    // Eigene Keile ohne Gegenstück: violett gepunktet, in die Koordinaten der Umzeichnung zurückgerechnet.
    for(const i of result.ueberzaehlig){
      const poly=document.createElementNS('http://www.w3.org/2000/svg','polygon');
      poly.setAttribute('points',written[i].punkte.map(([x,y])=>[bx+((x-cx)/width+.5)*bw,by+(.5-(y-cy)/height)*bh].join(',')).join(' '));
      poly.setAttribute('fill','none');poly.setAttribute('stroke','#7b2fa8');poly.setAttribute('vector-effect','non-scaling-stroke');
      poly.style.strokeWidth='4px';poly.setAttribute('stroke-dasharray','2 5');poly.dataset.vergleich='zuviel';marks.append(poly);
    }
    byId('compareResult').textContent=vergleichText(result,templateTriangles.length)+
      (wedges.unsicher?.length?' Die Keildaten zu '+[...new Set(wedges.unsicher)].join(' ')+' sind unvollständig, dort zählt die Prüfung nicht sicher.':'');
    schedule();
    return result;
  }
  byId('compare').onclick=compareWedges;
  function fillOverlay(){
    clearComparison();
    if(sheepReference)sheepReference.onChange=()=>{};
    if(atfReference)atfReference.onChange=()=>{};
    const lesson=animalExercise?sheepReference:atfExercise?atfReference:beginnerExercise?beginnerReference:null;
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
    const width=sheetWidth()*state.size/100,height=width/overlayAspect;
    const x=state.x/100*overlaySheet.breite,y=state.y/100*overlaySheet.hoehe;
    Object.assign(overlay.style,{opacity:state.opacity/100,width:width*scale+'px',height:height*scale+'px',
      left:(w/2+(x-panX)*scale-width*scale/2)+'px',top:(h/2-(y-panY)*scale-height*scale/2)+'px'});
    Object.assign(marks.style,{width:overlay.style.width,height:overlay.style.height,left:overlay.style.left,top:overlay.style.top});
  }
  byId('overlayOn').onchange=()=>{overlayStore.set(template.value,{on:byId('overlayOn').checked});showOverlaySettings();};
  for(const [name,input] of Object.entries(overlayInputs))input.oninput=()=>{overlayStore.set(template.value,{[name]:Number(input.value)});showOverlaySettings();};
  byId('overlayReset').onclick=()=>{overlayStore.reset(template.value);showOverlaySettings();};
  fillOverlay();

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
    stylus.restore(undefined,'a');drag=null;lastPointer=null;shifted=null;
    fitTablet();mode(inspecting);fillOverlay();showOverlaySettings();claimBoard();startView();
  }
  fitTablet();mode(false);claimBoard();startView();
  // Grafikkarte im Hintergrund vorbereiten. Bis dahin zählen neue Abdrücke als Simulation, schlägt der Start fehl,
  // werden sie als Höhenfeld gerechnet und umgezeichnet.
  MpmGpu?.verfuegbar().then(()=>{showStylus();showModel();});
  MpmGpu?.beiVerlust(()=>{showStylus();showModel();});
  showModel();
  // Ansicht für die Prüfungen: Kamera, Lage der Tafel und Sonne.
  const ansicht=()=>[...camera.position.toArray(),...depthCamera.position.toArray(),...body.quaternion.toArray()];
  return {get fields(){return engine.fields;},get groesse(){return size;},openTablet,waehlen:choose,gewaehlt:()=>selected,camera,renderer,render,ansicht,sonne:()=>sun.position.toArray(),stylusKey:()=>stylus.key,switchTemplate,exportImage,exportFileName,resetView,get engine(){return engine;},idle:()=>engine.idle()};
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
