'use strict';
const step = stempel.step; // All display and stamp coordinates are in millimetres.
const nx = 481, ny = 337;
const stampBytes = Uint8Array.from(atob(stempel.samples), c => c.charCodeAt(0));
const profile = new Int16Array(stampBytes.buffer);
const cutCeiling = makeCeiling(profile, stempel);

const zoomLevels = [0.8, 1, 1.33, 1.67, 2];
let zoomIndex = 1;

function presets(key) {
  const dy = key === 'nah' ? 30 : 10;
  return [[-13,-dy], [13,dy]];
}
function applyStamp(field,rims,ceilings,[cx,cy]) {
  const left = (nx-1)/2 + cx + Math.round(stempel.x0/step);
  const bottom = (ny-1)/2 + cy + Math.round(stempel.y0/step);
  for (let y=Math.max(0,-bottom); y<Math.min(stempel.height,ny-bottom); y++) {
    for (let x=Math.max(0,-left); x<Math.min(stempel.width,nx-left); x++) {
      const s=y*stempel.width+x, i=(bottom+y)*nx+left+x;
      rims[i]=Math.max(rims[i],profile[s]);
      ceilings[i]=Math.min(ceilings[i],cutCeiling[s]);
      field[i]=Math.min(rims[i],ceilings[i]);
    }
  }
}

function historyFor(key) {
  try {
    const data = JSON.parse(localStorage.getItem('n5147-paar-v1-'+key));
    if (data && Array.isArray(data.stamps) && data.stamps.every(p => Array.isArray(p) &&
        p.length===2 && p.every(Number.isSafeInteger)) && Number.isInteger(data.cursor) &&
        data.cursor>=0 && data.cursor<=data.stamps.length) return data;
  } catch { /* Local storage is optional for this offline file. */ }
  return {stamps:presets(key),cursor:2};
}

function buildBoard(panel) {
  const key=panel.dataset.key, canvas=panel.querySelector('canvas');
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:true});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFShadowMap;
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x56402f);
  const camera=new THREE.OrthographicCamera(-4,4,3,-3,.1,70);
  camera.up.set(0,0,1);
  camera.position.set(.65,-7.6,14);
  camera.lookAt(.15,0,-.06);
  const sun=new THREE.DirectionalLight(0xffebcf,3.0);
  sun.position.set(-6,3,1.45).multiplyScalar(2.5);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-7,right:7,top:4,bottom:-4,near:1,far:32});
  sun.shadow.mapSize.set(2048,2048);
  sun.shadow.normalBias=.015; sun.shadow.bias=-.00006;
  scene.add(sun,sun.target,new THREE.HemisphereLight(0xffeed7,0x8b7267,1.05));
  // A fixed fine grain is shared by every state. The relief itself is geometry.
  const textureSize=128, pixels=new Uint8Array(textureSize*textureSize*4);
  let seed=47;
  for (let i=0;i<pixels.length;i+=4) {
    seed=(Math.imul(seed,1664525)+1013904223)>>>0;
    const grain=(seed>>>24)/255;
    [188,140,96].forEach((base,c)=>pixels[i+c]=Math.round(base*(.94+.09*grain)));
    pixels[i+3]=255;
  }
  const grain=new THREE.DataTexture(pixels,textureSize,textureSize);
  grain.colorSpace=THREE.SRGBColorSpace;
  grain.wrapS=grain.wrapT=THREE.RepeatWrapping;
  grain.repeat.set(8,5.6); grain.generateMipmaps=true;
  grain.minFilter=THREE.LinearMipmapLinearFilter; grain.magFilter=THREE.LinearFilter; grain.needsUpdate=true;
  const geometry=new THREE.PlaneGeometry((nx-1)*step,(ny-1)*step,nx-1,ny-1);
  const material=new THREE.MeshStandardMaterial({map:grain,roughness:.91});
  const mesh=new THREE.Mesh(geometry,material);
  mesh.castShadow=mesh.receiveShadow=true; scene.add(mesh);
  const positions=geometry.attributes.position, field=new Int16Array(nx*ny);
  const rims=new Int16Array(field.length),ceilings=new Int16Array(field.length);
  const history=historyFor(key);
  function render(){
    const width=canvas.clientWidth,height=canvas.clientHeight;
    if (!width||!height) return;
    renderer.setSize(width,height,false);
    const half=3.65/zoomLevels[zoomIndex];
    Object.assign(camera,{left:-half,right:half,top:half*height/width,bottom:-half*height/width});
    camera.updateProjectionMatrix(); renderer.render(scene,camera);
  }
  function rebuild(){
    field.fill(0);rims.fill(0);ceilings.fill(32767);
    for(let i=0;i<history.cursor;i++)applyStamp(field,rims,ceilings,history.stamps[i]);
    // PlaneGeometry emits rows from +y to -y, the material field starts at -y.
    for(let y=0;y<ny;y++)for(let x=0;x<nx;x++)
      positions.setZ((ny-1-y)*nx+x,field[y*nx+x]*stempel.unit);
    positions.needsUpdate=true;geometry.computeVertexNormals();geometry.computeBoundingSphere();
    panel.querySelector('.undo').disabled=history.cursor===0;
    panel.querySelector('.redo').disabled=history.cursor===history.stamps.length;
    panel.querySelector('.count').value=history.cursor+' '+(history.cursor===1?'Keil':'Keile');
    render();
  }
  function commit(){
    rebuild();
    try {localStorage.setItem('n5147-paar-v1-'+key,JSON.stringify(history));}
    catch {document.querySelector('#status').textContent='Speichern im Browser ist hier nicht verfügbar.';}
  }
  function place(cx,cy){
    history.stamps.splice(history.cursor,history.stamps.length-history.cursor,[cx,cy]);
    history.cursor++;
    commit();
  }
  panel.querySelector('.undo').onclick=()=>{if(history.cursor){history.cursor--;commit();}};
  panel.querySelector('.redo').onclick=()=>{if(history.cursor<history.stamps.length){history.cursor++;commit();}};
  panel.querySelector('.reset').onclick=()=>{history.stamps=presets(key);history.cursor=2;commit();};
  // The cursor places the deepest end of the reed tip on the tablet reference plane.
  const ray=new THREE.Raycaster(), plane=new THREE.Plane(new THREE.Vector3(0,0,1),0);
  canvas.addEventListener('click',event=>{
    const box=canvas.getBoundingClientRect();
    ray.setFromCamera(new THREE.Vector2(2*(event.clientX-box.left)/box.width-1,
      1-2*(event.clientY-box.top)/box.height),camera);
    const p=ray.ray.intersectPlane(plane,new THREE.Vector3());
    if(p && Math.abs(p.x)<(nx-1)*step/2 && Math.abs(p.y)<(ny-1)*step/2)
      place(Math.round((p.x+1.85)/step),Math.round(p.y/step));
  });
  rebuild();new ResizeObserver(render).observe(canvas);
  return {key,field,geometry,renderer,camera,history,render};
}
const boards=[];
try {
  document.querySelectorAll('section').forEach(panel=>boards.push(buildBoard(panel)));
  function zoom(change){
    zoomIndex=Math.max(0,Math.min(zoomLevels.length-1,zoomIndex+change));
    document.querySelector('#zoom').value=Math.round(zoomLevels[zoomIndex]*100)+' %';
    document.querySelector('#smaller').disabled=zoomIndex===0;
    document.querySelector('#larger').disabled=zoomIndex===zoomLevels.length-1;
    boards.forEach(board=>board.render());
  }
  document.querySelector('#smaller').onclick=()=>zoom(-1);
  document.querySelector('#larger').onclick=()=>zoom(1);
} catch(error) {
  document.querySelector('#status').textContent='3D-Ansicht nicht verfügbar. Die Bilder zeigen den gemessenen Ausgangszustand.';
  for(const panel of document.querySelectorAll('section')){
    const img=document.createElement('img'); img.className='fallback';
    img.alt=panel.querySelector('h2').textContent;img.src='nachweis/'+panel.dataset.key+'-paar.png';
    panel.querySelector('canvas').replaceWith(img);
  }
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  console.error(error);
}
