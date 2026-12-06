'use strict';
const byId=id=>document.getElementById(id);
const template=byId('template');
const linkedTemplate=new URLSearchParams(location.search).get('uebung');
const selectedTemplate=['#haustiere','#n5147'].includes(location.hash)?location.hash.slice(1):linkedTemplate;
template.value=selectedTemplate==='haustiere'?'haustiere':'n5147';
let animalExercise;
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
}
function bindReferenceZoom(refView,image){
  zoomControl('refOut','refIn','refZoom',(zoom,old)=>{
    const x=(refView.scrollLeft+refView.clientWidth/2)/old;
    const y=(refView.scrollTop+refView.clientHeight/2)/old;
    image.style.width=(zoom*100)+'%';
    refView.scrollTo(x*zoom-refView.clientWidth/2,y*zoom-refView.clientHeight/2);
  });
}
const groupReference=byId('reference'),animalReference=groupReference.cloneNode(true);
const photo=byId('photo');
bindReferenceZoom(photo.parentElement,photo);
for(const [id,file,caption] of [
  ['original','../gruppe/Original.png','Foto der Tafelrückseite · Penn Museum, Nippur.'],
  ['drawing','umzeichnung.svg','Umzeichnung nach dem Foto. Gestrichelt sind ergänzte, beschädigte Konturen.']
]){
  byId(id).onclick=()=>{
    byId('original').setAttribute('aria-pressed',id==='original');
    byId('drawing').setAttribute('aria-pressed',id==='drawing');
    photo.src=file;byId('caption').textContent=caption;
  };
}
byId('showRef').onchange=()=>{
  byId('reference').hidden=!byId('showRef').checked;
  byId('workspace').classList.toggle('solo',byId('reference').hidden);
};
const groupInstructions=byId('clay').getAttribute('aria-label');
function showTemplate(){
  animalExercise=template.value==='haustiere';
  const reference=animalExercise?animalReference:groupReference;
  if(byId('reference')!==reference)byId('reference').replaceWith(reference);
  if(animalExercise&&!byId('referenceImage')){
    const photo=byId('photo'),view=photo.parentElement;
    openSheepReference(reference,photo);
    bindReferenceZoom(view,byId('referenceImage'));
  }
  byId('showRef').onchange();
  document.title=animalExercise?'Haustiere · UM 29-16-294':'Keilschrift schreiben · N5147';
  byId('clay').setAttribute('aria-label',animalExercise?'Schreibtafel. A waagerecht, S senkrecht, D Winkelhaken, F rechts abwärts, E rechts aufwärts. Erneut drücken für die nächste Größe. Klick setzt den Abdruck.':groupInstructions);
  for(const item of document.querySelectorAll('[data-animal]'))item.hidden=!animalExercise;
}
showTemplate();

function writingBoard(){
  const step=stempel.step,nx=561,ny=401,hw=(nx-1)*step/2,hh=(ny-1)*step/2;
  const group={choices:{a:['a'],s:['s'],d:['d']},poses:{
    a:preparePose(stempel,-3.2,-1.85),s:preparePose(stempel,-93.2,-1.85),d:preparePose(winkelhaken,-161,0)
  },storageKey:'n5147-schreiben-v1'};
  const animals={choices:{},poses:{},storageKey:'um-29-16-294-schreiben-v1'};
  const largestFirst=Object.entries(sheepLesson.types).sort(([,a],[,b])=>b.length-a.length);
  for(const [id,t] of largestFirst){
    (animals.choices[t.key]??=[]).push(id);
    animals.poses[id]=prepareExercisePose(t);
    if(Object.hasOwn(group.choices,t.key)){
      group.choices[t.key].push(id);
      group.poses[id]=animals.poses[id];
    }
  }
  let {choices,poses,storageKey}=animalExercise?animals:group;
  const canvas=byId('clay'), stage=byId('stage'), status=byId('status');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.shadowMap.autoUpdate=false;
  const scene=new THREE.Scene(), camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,100);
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
  for(const obj of [surface,side]){obj.receiveShadow=true;obj.castShadow=true;scene.add(obj);}

  // A translucent section of the same triangular reed follows the active tip.
  const reedGeometry=new THREE.BufferGeometry(), reedLength=7;
  reedGeometry.setAttribute('position',new THREE.Float32BufferAttribute(
    [0,0,0,0,2.8,2.8,0,-2.8,2.8,reedLength,0,0,reedLength,2.8,2.8,reedLength,-2.8,2.8],3));
  reedGeometry.setIndex([2,1,0,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5]);reedGeometry.computeVertexNormals();
  const reed=new THREE.Mesh(reedGeometry,new THREE.MeshBasicMaterial({color:0xeed496,transparent:true,opacity:.16,depthWrite:false,side:THREE.DoubleSide}));
  reed.add(new THREE.LineSegments(new THREE.EdgesGeometry(reedGeometry),new THREE.LineBasicMaterial({color:0x3b271b,transparent:true,opacity:.49})));
  reed.visible=false;scene.add(reed);

  const fields=new Int16Array(nx*ny),rims=new Int16Array(nx*ny),caps=new Int16Array(nx*ny);
  const unsaved=new Map();
  let journal={actions:[],cursor:0},saveAllowed=true,canEdit=false;
  function validAction(p){
    return p===null||(Array.isArray(p)&&p.length===3&&Object.hasOwn(poses,p[0])&&
      Number.isInteger(p[1])&&Number.isInteger(p[2])&&p[1]>=0&&p[1]<nx&&p[2]>=0&&p[2]<ny);
  }
  function readJournal(){
    const saved=localStorage.getItem(storageKey);
    if(saved===null)return {actions:[],cursor:0};
    const data=JSON.parse(saved);
    if(!data||!Array.isArray(data.actions)||!data.actions.every(validAction)||!Number.isInteger(data.cursor)||data.cursor<0||data.cursor>data.actions.length)throw Error();
    return data;
  }
  function stamp([key,cx,cy]){
    const p=poses[key];
    for(let j=0;j<p.z.length;j++){
      const x=cx+p.offsets[2*j],y=cy+p.offsets[2*j+1];
      if(x<0||x>=nx||y<0||y>=ny)continue;
      const i=y*nx+x;
      rims[i]=Math.max(rims[i],p.z[j]);caps[i]=Math.min(caps[i],p.cap[j]);
      fields[i]=Math.min(rims[i],caps[i]);
    }
  }
  function rebuild(){
    fields.fill(0);rims.fill(0);caps.fill(32767);
    const start=journal.cursor?journal.actions.lastIndexOf(null,journal.cursor-1)+1:0;
    for(let j=start;j<journal.cursor;j++)stamp(journal.actions[j]);
    for(let i=0;i<pos.count;i++)pos.setZ(i,fields[fieldAt[i]]*stempel.unit);
    const sp=sides.attributes.position;
    border.forEach((v,i)=>sp.setZ(2*i,pos.getZ(v)));
    sp.needsUpdate=true;pos.needsUpdate=true;
    sides.computeVertexNormals();geometry.computeVertexNormals();geometry.computeBoundingSphere();
    const count=Math.max(0,journal.cursor-start);
    byId('count').value=count+(count===1?' Keil':' Keile');
    byId('write').textContent=canEdit?'Schreiben':'Nur lesen';
    byId('clear').disabled=!canEdit||count===0;byId('undo').disabled=!canEdit||!journal.cursor;byId('redo').disabled=!canEdit||journal.cursor===journal.actions.length;
    renderer.shadowMap.needsUpdate=true;schedule();
  }
  function save(){
    if(!canEdit)return;
    if(!saveAllowed){unsaved.set(storageKey,journal);return;}
    try{localStorage.setItem(storageKey,JSON.stringify(journal));unsaved.delete(storageKey);status.textContent='';}
    catch{unsaved.set(storageKey,journal);status.textContent='Speichern im Browser fehlgeschlagen. Die Tafel ist nur in dieser Sitzung verfügbar.';}
  }
  function commit(){rebuild();save();}
  function add(action){if(!canEdit)return;journal.actions.splice(journal.cursor,Infinity,action);journal.cursor++;commit();}
  byId('clear').onclick=()=>add(null);
  byId('undo').onclick=()=>{if(canEdit&&journal.cursor){journal.cursor--;commit();}};
  byId('redo').onclick=()=>{if(canEdit&&journal.cursor<journal.actions.length){journal.cursor++;commit();}};

  const memory={};
  let direction='a',key,engaged=false,inspecting=false,zoom=1,yaw=0,tilt=.62,panX=0,panY=0;
  let hover=null,lastPointer=null,drag=null,frame=0;
  const marker=byId('preview').querySelector('g'),paths=marker.querySelectorAll('path');
  const plane=new THREE.Plane(new THREE.Vector3(0,0,1),0),ray=new THREE.Raycaster();
  function cameraForSize(){
    const w=canvas.clientWidth,h=canvas.clientHeight;
    if(!w||!h)return;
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
    if(!p||Math.abs(p.y)>hh||Math.abs(p.x)>edge(p.y))return null;
    return [Math.round((p.x+hw)/step),Math.round((p.y+hh)/step)];
  }
  function render(){
    frame=0;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h)return;
    const ratio=renderer.getPixelRatio();
    if(canvas.width!==Math.floor(w*ratio)||canvas.height!==Math.floor(h*ratio))renderer.setSize(w,h,false);
    cameraForSize();
    hover=canEdit&&lastPointer&&!inspecting&&!drag?hit(...lastPointer):null;
    reed.visible=!!hover;
    marker.style.display=hover&&byId('outline').checked?'':'none';
    if(hover){
      const x=hover[0]*step-hw,y=hover[1]*step-hh;
      reed.position.set(x,y,.06);reed.rotation.order='ZYX';
      reed.rotation.set(0,-THREE.MathUtils.degToRad(direction==='d'?43:11),poses[key].radians,'ZYX');
      const scale=w/(camera.right-camera.left);
      marker.setAttribute('transform','translate('+(w/2+(x-panX)*scale)+' '+(h/2-(y-panY)*scale)+') scale('+scale+')');
    }
    renderer.render(scene,camera);
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(render);}
  function selectKey(value,activate=true){
    const ids=choices[value];
    if(activate&&engaged&&direction===value)memory[value]=ids[(ids.indexOf(memory[value])+1)%ids.length];
    direction=value;key=memory[value];engaged=activate;
    document.querySelectorAll('[data-tool]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.tool===direction));
    const label=sheepLesson.types[key]?.label??'Vorlagengröße';
    byId('variant').textContent=direction.toUpperCase()+' · '+label+' ('+(ids.indexOf(key)+1)+' von '+ids.length+')';
    if(activate&&canEdit){
      journal.variants={...journal.variants,[direction]:key};
      save();
    }
    paths.forEach(path=>path.setAttribute('d',poses[key].path));schedule();
  }
  function mode(check){
    inspecting=check;byId('write').setAttribute('aria-pressed',!check);byId('inspect').setAttribute('aria-pressed',check);
    stage.classList.toggle('inspect',check);byId('outline').disabled=check;
    for(const b of document.querySelectorAll('[data-tool]'))b.disabled=check;
    sun.position.copy(check?new THREE.Vector3(-6,3,1.45):new THREE.Vector3(-4,3.5,6)).multiplyScalar(3);
    renderer.shadowMap.needsUpdate=true;
    byId('hint').textContent=check?'Zum Drehen ziehen oder auf der Tafel die Pfeiltasten drücken. Umschalt + Ziehen verschiebt die Ansicht.':'Zum Verschieben Umschalt gedrückt halten und ziehen.';
    lastPointer=null;cameraForSize();schedule();
  }
  function orbit(dx,dy){yaw-=dx;tilt=THREE.MathUtils.clamp(tilt+dy,.015,Math.PI-.015);}
  byId('write').onclick=()=>mode(false);byId('inspect').onclick=()=>mode(true);
  byId('outline').onchange=schedule;
  document.querySelectorAll('[data-tool]').forEach(b=>b.onclick=()=>selectKey(b.dataset.tool));
  zoomControl('out','in','zoom',value=>{zoom=value;if(value===1){panX=0;panY=0;}cameraForSize();schedule();});
  canvas.onpointerdown=e=>{
    if(drag||e.button!==0||(!canEdit&&!inspecting&&!e.shiftKey))return;
    canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,moved:false,pan:e.shiftKey,check:inspecting};
    lastPointer=[e.clientX,e.clientY];schedule();
  };
  canvas.onpointermove=e=>{
    lastPointer=[e.clientX,e.clientY];
    if(drag&&drag.id===e.pointerId){
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(!drag.moved&&Math.hypot(dx,dy)<3)return;
      drag.moved=true;drag.x=e.clientX;drag.y=e.clientY;
      if(drag.pan){
        const scale=(camera.right-camera.left)/canvas.clientWidth,a=inspecting?yaw:0;
        panX=THREE.MathUtils.clamp(panX-(dx*Math.cos(a)+dy*Math.sin(a))*scale,-hw,hw);
        panY=THREE.MathUtils.clamp(panY+(-dx*Math.sin(a)+dy*Math.cos(a))*scale,-hh,hh);
      }else if(drag.check)orbit(dx*.012,-dy*.012);
    }
    schedule();
  };
  canvas.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    if(!inspecting&&!drag.check&&!drag.pan&&!drag.moved&&Math.hypot(e.clientX-drag.x,e.clientY-drag.y)<3){
      const p=hit(e.clientX,e.clientY);if(p)add([key,...p]);
    }
    drag=null;canvas.releasePointerCapture(e.pointerId);lastPointer=e.pointerType==='touch'?null:[e.clientX,e.clientY];schedule();
  };
  canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;schedule();};
  canvas.onpointerleave=()=>{lastPointer=null;schedule();};
  window.addEventListener('keydown',e=>{
    const k=e.key.toLowerCase();
    if(e.altKey||e.target.isContentEditable||e.target.matches?.('input:not([type=checkbox]),textarea,select'))return;
    if(e.ctrlKey||e.metaKey){
      if(k==='z'||k==='y'){e.preventDefault();byId(k==='y'||e.shiftKey?'redo':'undo').click();}return;
    }
    if(!inspecting&&Object.hasOwn(choices,k)){e.preventDefault();if(!e.repeat)selectKey(k);}
    else if(inspecting&&e.target===canvas&&['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();orbit(e.key==='ArrowLeft'?-.16:e.key==='ArrowRight'?.16:0,e.key==='ArrowUp'?-.12:e.key==='ArrowDown'?.12:0);schedule();
    }
  });
  new ResizeObserver(schedule).observe(canvas);
  function refreshStoredBoard(){
    try{journal=unsaved.get(storageKey)??readJournal();}
    catch{
      saveAllowed=false;
      status.textContent='Lokaler Speicher nicht lesbar. Diese Sitzung bleibt im Arbeitsspeicher.';
    }
    for(const [pose,ids] of Object.entries(choices))
      memory[pose]=ids.includes(journal.variants?.[pose])?journal.variants[pose]:ids[0];
    selectKey(direction,false);
    rebuild();
  }
  // Keep localStorage writes synchronous while reserving this journal for a single editor.
  // Edge releases the Web Lock when a tab closes or its renderer terminates.
  let access;
  async function claimBoard(){
    const controller=new AbortController();
    access=controller;
    canEdit=false;
    status.textContent='Warte auf Schreibzugriff. Ist diese Tafel in einem anderen Tab geöffnet, schließe ihn, um hier weiterzuschreiben.';
    refreshStoredBoard();
    try{
      await navigator.locks.request(storageKey,{signal:controller.signal},()=>{
        if(controller.signal.aborted)return;
        canEdit=true;
        status.textContent=saveAllowed?'':'Diese Tafel ist nur in dieser Sitzung verfügbar.';
        refreshStoredBoard();
        return new Promise(resolve=>controller.signal.addEventListener('abort',resolve,{once:true}));
      });
    }catch{
      if(controller.signal.aborted)return;
      canEdit=true;saveAllowed=false;
      status.textContent='Sicherer Schreibzugriff ist im Browser nicht verfügbar. Diese Sitzung bleibt im Arbeitsspeicher.';
      rebuild();
    }
  }
  window.addEventListener('storage',e=>{
    if(!canEdit&&(e.key===storageKey||e.key===null))refreshStoredBoard();
  });
  window.addEventListener('pagehide',()=>{canEdit=false;access.abort();});
  window.addEventListener('pageshow',e=>{if(e.persisted)claimBoard();});
  function switchTemplate(){
    access.abort();
    ({choices,poses,storageKey}=animalExercise?animals:group);
    saveAllowed=!unsaved.has(storageKey);
    journal={actions:[],cursor:0};
    direction='a';drag=null;lastPointer=null;
    mode(inspecting);claimBoard();
  }
  mode(false);claimBoard();
  return {fields,camera,renderer,render,switchTemplate};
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
