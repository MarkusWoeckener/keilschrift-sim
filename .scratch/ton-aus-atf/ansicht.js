'use strict';
// Zeigt ein beliebig großes Tonfeld. Das Relief liegt als Höhentextur auf einer flachen Tafel: Tiefe, Licht und
// Schatten rechnet der Fragment-Shader je Bildpunkt (Relief- und Schattenstrahl), damit auch lange Tafeln flüssig bleiben.
function tonAnsicht(canvas){
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,preserveDrawingBuffer:false});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,2));renderer.setClearColor(new THREE.Color().setRGB(.286,.255,.216,THREE.LinearSRGBColorSpace));
  renderer.outputColorSpace=THREE.LinearSRGBColorSpace;
  const linear=renderer.extensions.has('OES_texture_float_linear');
  const scene=new THREE.Scene(),kamera=new THREE.PerspectiveCamera(20,1,1,2000),koerper=new THREE.Group();scene.add(koerper);
  const uniforms={hoehen:{value:null},groesse:{value:new THREE.Vector2(1,1)},zellen:{value:new THREE.Vector2(1,1)},sonne:{value:new THREE.Vector3()},auge:{value:new THREE.Vector3()}};
  const vs='varying vec3 p;varying vec3 n;void main(){p=position;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
  const gemeinsam=`precision highp float;varying vec3 p;varying vec3 n;uniform vec3 sonne;
float rausch(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1,0),vec2(127.1,311.7)),dot(i+vec2(0,1),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5453);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
vec3 farbe(vec2 q){float k=.6*rausch(q*9.)+.4*rausch(q*31.);return vec3(.715,.51,.335)*(.9+.17*k);}
vec3 ton(vec3 f,vec3 N,float s){float d=max(dot(N,normalize(sonne)),0.);vec3 l=vec3(1.,.93,.82)*1.42*d*s+mix(vec3(.2,.165,.14),vec3(.36,.35,.34),N.z*.5+.5);return f*l;}`;
  const fsTon=gemeinsam+`uniform sampler2D hoehen;uniform vec2 groesse,zellen;uniform vec3 auge;
float H(vec2 q){return textureLod(hoehen,(q/groesse*(zellen-1.)+.5)/zellen,0.).r;}
void main(){
  vec3 r=normalize(p-auge);vec2 q=p.xy;
  // Reliefstrahl: vom höchsten Wulst (0,3 mm) abwärts bis zur Oberfläche.
  float oben=.3,z=oben;vec3 a=p-r*(oben/max(-r.z,.15));vec3 st=r*(.02/max(-r.z,.15));vec3 x=a;
  for(int i=0;i<52;i++){if(x.z<=H(x.xy))break;x+=st;}
  vec3 b=x-st;for(int i=0;i<5;i++){vec3 m=(x+b)*.5;if(m.z<=H(m.xy))x=m;else b=m;}
  q=x.xy;float h=H(q),e=.034;
  vec3 N=normalize(vec3(H(q-vec2(e,0.))-H(q+vec2(e,0.)),H(q-vec2(0.,e))-H(q+vec2(0.,e)),2.*e));
  vec3 L=normalize(sonne);float s=1.,weg=.04;
  for(int i=0;i<44;i++){vec2 g=q+L.xy*weg;float hoch=h+L.z*weg;if(hoch>.35)break;s=min(s,1.-smoothstep(0.,.02+.035*weg,H(g)-hoch-.004));weg*=1.09;weg+=.012;}
  float tief=clamp(1.+h*.35,.72,1.);
  gl_FragColor=vec4(ton(farbe(q),N,s)*tief,1.);
}`;
  const fsRand=gemeinsam+`void main(){
  // Abgerundete Kante (Fase 0,7 mm) mit stetiger Normale statt sichtbarer Facetten.
  float c=clamp((p.z+.7)/.7,0.,1.),b=clamp((-1.6-p.z)/.7,0.,1.);float z=c>0.?c:-b;vec2 r=length(n.xy)>1e-4?normalize(n.xy):vec2(0.);
  gl_FragColor=vec4(ton(farbe(p.xy+p.z*vec2(.7,.4)),vec3(r*sqrt(1.-z*z),z),1.),1.);}`;
  const matTon=new THREE.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fsTon}),matRand=new THREE.ShaderMaterial({uniforms,vertexShader:vs,fragmentShader:fsRand});
  let netz=null,textur=null,B=1,H=1;
  // Griffel der App: dreieckiger Schilfgriffel, Kante nach unten.
  const rg=new THREE.BufferGeometry(),rl=9,rb=1.6;
  rg.setAttribute('position',new THREE.Float32BufferAttribute([0,0,0,0,rb,rb,0,-rb,rb,rl,0,0,rl,rb,rb,rl,-rb,rb],3));
  rg.setIndex([2,1,0,3,4,5,0,1,4,0,4,3,1,2,5,1,5,4,2,0,3,2,3,5]);
  const griffel=new THREE.Mesh(rg,new THREE.MeshBasicMaterial({color:0xeed496,transparent:true,opacity:.3,depthWrite:false,side:THREE.DoubleSide}));
  griffel.add(new THREE.LineSegments(new THREE.EdgesGeometry(rg),new THREE.LineBasicMaterial({color:0x2a1a10})));griffel.visible=false;griffel.renderOrder=2;koerper.add(griffel);
  function tafel(breite,hoehe,nx,ny,feld){
    if(netz){koerper.remove(netz);netz.geometry.dispose();textur.dispose();}
    B=breite;H=hoehe;const r=.9,s=new THREE.Shape();
    s.moveTo(r,0);s.lineTo(B-r,0);s.quadraticCurveTo(B,0,B,r);s.lineTo(B,H-r);s.quadraticCurveTo(B,H,B-r,H);s.lineTo(r,H);s.quadraticCurveTo(0,H,0,H-r);s.lineTo(0,r);s.quadraticCurveTo(0,0,r,0);
    const g=new THREE.ExtrudeGeometry(s,{depth:1.6,bevelEnabled:true,bevelThickness:.7,bevelSize:.7,bevelSegments:6,curveSegments:10});
    g.translate(0,0,-2.3);
    textur=new THREE.DataTexture(feld,nx,ny,THREE.RedFormat,THREE.FloatType);
    textur.minFilter=textur.magFilter=linear?THREE.LinearFilter:THREE.NearestFilter;textur.needsUpdate=true;
    uniforms.hoehen.value=textur;uniforms.groesse.value.set(B,H);uniforms.zellen.value.set(nx,ny);
    netz=new THREE.Mesh(g,[matTon,matRand]);koerper.add(netz);ganz(true);
  }
  // Kamera: Blickpunkt und sichtbare Breite in mm, Kippung der Tafel, weich nachgeführt.
  const ziel={x:0,y:0,w:10},ist={x:0,y:0,w:10};let kippX=-.35,kippY=0,frei=false,bild=0;
  const breiteFuer=(b,h)=>{const a=(canvas.clientWidth||4)/(canvas.clientHeight||3);return Math.max(b,h*a);};
  function ganz(sofort){Object.assign(ziel,{x:B/2,y:H/2,w:breiteFuer(B+3,H+3)});if(sofort)Object.assign(ist,ziel);frei=false;zeichnen();}
  function nah(x,y){if(frei)return;const w=Math.min(breiteFuer(13,7),breiteFuer(B+3,H+3));Object.assign(ziel,{x:Math.min(Math.max(x,Math.min(w/2-1.5,B/2)),Math.max(B-w/2+1.5,B/2)),y,w});zeichnen();}
  function licht(grad){const a=grad*Math.PI/180,z=Math.sin(.4);uniforms.sonne.value.set(Math.cos(a)*Math.cos(.4),Math.sin(a)*Math.cos(.4),z);zeichnen();}
  function stellen(w,h){
    const abstand=ist.w/2/Math.tan(10*Math.PI/180)/(w/h);
    kamera.aspect=w/h;kamera.near=abstand*.3;kamera.far=abstand*3;kamera.position.set(0,0,abstand);kamera.lookAt(0,0,0);kamera.updateProjectionMatrix();
    koerper.quaternion.setFromEuler(new THREE.Euler(kippX,kippY,0));
    koerper.position.set(-ist.x,-ist.y,0).applyQuaternion(koerper.quaternion);koerper.updateMatrixWorld(true);
    uniforms.auge.value.copy(kamera.position).applyMatrix4(koerper.matrixWorld.clone().invert());
  }
  function rendern(){
    bild=0;const w=canvas.clientWidth,h=canvas.clientHeight;if(!w||!h||!netz)return;
    const r=renderer.getPixelRatio();if(canvas.width!==Math.floor(w*r)||canvas.height!==Math.floor(h*r))renderer.setSize(w,h,false);
    let rest=0;for(const k of ['x','y','w']){const d=ziel[k]-ist[k];ist[k]+=d*.12;rest=Math.max(rest,Math.abs(d));}
    stellen(w,h);renderer.render(scene,kamera);if(rest>.01)zeichnen();
  }
  function zeichnen(){if(!bild)bild=requestAnimationFrame(rendern);}
  let zug=null;
  canvas.addEventListener('pointerdown',e=>{zug=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);});
  canvas.addEventListener('pointermove',e=>{if(!zug)return;const dx=e.clientX-zug[0],dy=e.clientY-zug[1];zug=[e.clientX,e.clientY];
    if(e.shiftKey){const s=ist.w/canvas.clientWidth;ziel.x=ist.x-=dx*s;ziel.y=ist.y+=dy*s;frei=true;}
    else{kippY=Math.max(-1,Math.min(1,kippY+dx*.006));kippX=Math.max(-1.1,Math.min(.6,kippX+dy*.006));}zeichnen();});
  canvas.addEventListener('pointerup',()=>{zug=null;});
  canvas.addEventListener('wheel',e=>{e.preventDefault();ziel.w=Math.max(4,Math.min(breiteFuer(B+3,H+3)*1.3,ziel.w*Math.exp(e.deltaY*.0012)));frei=true;zeichnen();},{passive:false});
  addEventListener('resize',()=>{if(!frei)ganz();zeichnen();});
  return {tafel,ganz,nah,licht,zeichnen,
    set frei(v){frei=v;},
    neu(feld){if(feld)textur.image.data=feld;textur.needsUpdate=true;zeichnen();},
    // Griffelspitze bei (x,y) in mm und z über der Tafel, ohne Angabe ausgeblendet.
    griffel(k,z){griffel.visible=Boolean(k);if(k){griffel.position.set(k.x,k.y,z);griffel.rotation.set(0,-k.winkel*Math.PI/180,k.drehung*Math.PI/180,'ZYX');}zeichnen();},
    bild(breite=3200){
      const h=Math.round(breite*(H+3)/(B+3)),alt=[{...ist},kippX,kippY,griffel.visible,renderer.getPixelRatio()];
      Object.assign(ist,{x:B/2,y:H/2,w:B+3});kippX=kippY=0;griffel.visible=false;renderer.setPixelRatio(1);renderer.setSize(breite,h,false);
      stellen(breite,h);renderer.render(scene,kamera);const url=canvas.toDataURL('image/png');
      Object.assign(ist,alt[0]);[,kippX,kippY,griffel.visible]=alt;renderer.setPixelRatio(alt[4]);canvas.width=0;zeichnen();return url;
    }};
}
