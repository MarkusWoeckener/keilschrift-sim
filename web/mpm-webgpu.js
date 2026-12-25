'use strict';
// Zeitschleife der Tonsimulation (#34, aus der Studie #35, .scratch/echtzeit-ton/kerne/mpm-webgpu.js)
// als WebGPU-Compute-Shader. Szene aus Mpm.vorbereiten, Rückgabe mit Mpm.anwenden (web/mpm.js).
// Unterschiede zur CPU-Fassung der Studie:
// 32-Bit-Gleitkomma statt 64 Bit, Teilchen→Gitter mit atomarer Festkomma-Addition (i32, Faktor 1e7),
// wie bei MLS-MPM-Umsetzungen in WebGPU üblich (z. B. WebGPU-Ocean, matsuoka-601).
// Je Zeitschritt vier Dispatches: Teilchen→Gitter, Gitter (Kontakt, Ränder, Löschen), Gitter→Teilchen, Oberfläche.
function mpmGpuFabrik(){
  let gerät=null,fehler=null,pipelines=null,start=null;
  const verlust=[];
  const WG=64;
  const shader=`
struct P { h:f32, dt:f32, inv:f32, c4:f32, ox:f32, oy:f32, oz:f32, bx0:f32, by0:f32,
  cs:f32, sn:f32, rise:f32, side:f32, damp:f32, n:u32, gx:u32, gy:u32, gz:u32, sx:u32, sy:u32, reib:f32 };
struct T { zTip:f32, toolV:f32 };
@group(0) @binding(0) var<uniform> p:P;
@group(0) @binding(1) var<storage,read_write> pos:array<vec4f>;   // x,y,z,Volumen
@group(0) @binding(2) var<storage,read_write> vel:array<vec4f>;   // Geschwindigkeit, Fließdruck
@group(0) @binding(3) var<storage,read_write> aff:array<vec4f>;   // C, 3 Zeilen je Teilchen
@group(0) @binding(4) var<storage,read_write> sig:array<vec4f>;   // Spannung, 3 Zeilen je Teilchen
@group(0) @binding(5) var<storage,read_write> gm:array<atomic<i32>>; // Masse, Impuls x,y,z je Knoten
@group(0) @binding(6) var<storage,read_write> gv:array<vec4f>;    // Knotengeschwindigkeit, w = Masse
@group(0) @binding(7) var<storage,read_write> skinA:array<f32>;
@group(0) @binding(8) var<storage,read_write> skinB:array<f32>;
@group(1) @binding(0) var<uniform> t:T;
const SCALE:f32=1e7;
const shear:f32=1.0; const bulk:f32=6.0; const yieldS:f32=0.09;
fn weights(c:f32, b:ptr<function,i32>)->vec3f{
  let bi=i32(floor(c-0.5)); *b=bi; let f=c-f32(bi);
  return vec3f(0.5*(1.5-f)*(1.5-f),0.75-(f-1.0)*(f-1.0),0.5*(f-0.5)*(f-0.5));
}
fn endS()->f32{ return -1.0/p.rise; }
// Abstände zu den drei Griffelflächen und nächstliegende Fläche.
fn faces(X:vec3f,z:f32)->vec4f{
  let u=X.x*p.cs+X.y*p.sn; let w=-X.x*p.sn+X.y*p.cs; let e=endS();
  let L0=sqrt(e*e+1.0); let L1=sqrt(p.rise*p.rise+p.side*p.side+1.0);
  let d0=(e*u+z-X.z)/L0; let d1=(p.rise*u+p.side*w+z-X.z)/L1; let d2=(p.rise*u-p.side*w+z-X.z)/L1;
  var f=0.0; var d=d0;
  if(d1>d){f=1.0;d=d1;} if(d2>d){f=2.0;d=d2;}
  return vec4f(d,f,u,w);
}
// Kontakt mit Reibung (Coulomb): Eindringen aufheben, Gleiten am Griffel um reib mal diesen Betrag bremsen.
fn kontakt(u:vec3f,nn:vec3f)->vec3f{
  let w=vec3f(0.0,0.0,t.toolV); let vn=dot(u-w,nn);
  if(vn>=0.0){return u;}
  let r=u-w-vn*nn; let l=length(r);
  return w+r*max(0.0,1.0+p.reib*vn/max(l,1e-12));
}
fn normal(f:i32)->vec3f{
  let e=endS(); let L0=sqrt(e*e+1.0); let L1=sqrt(p.rise*p.rise+p.side*p.side+1.0);
  var nu=e; var nv=0.0; var l=L0;
  if(f==1){nu=p.rise;nv=p.side;l=L1;} if(f==2){nu=p.rise;nv=-p.side;l=L1;}
  return vec3f((nu*p.cs-nv*p.sn)/l,(nu*p.sn+nv*p.cs)/l,-1.0/l);
}
@compute @workgroup_size(${WG}) fn p2g(@builtin(global_invocation_id) id:vec3u){
  let q=id.x; if(q>=p.n){return;}
  let X=pos[q].xyz; let vol=pos[q].w; let v=vel[q].xyz;
  var b0:i32; var b1:i32; var b2:i32;
  let wx=weights((X.x-p.ox)*p.inv,&b0); let wy=weights((X.y-p.oy)*p.inv,&b1); let wz=weights((X.z-p.oz)*p.inv,&b2);
  let k=p.dt*p.c4*vol;
  let r0=aff[3u*q].xyz-k*sig[3u*q].xyz; let r1=aff[3u*q+1u].xyz-k*sig[3u*q+1u].xyz; let r2=aff[3u*q+2u].xyz-k*sig[3u*q+2u].xyz;
  for(var i=0;i<3;i++){ for(var j=0;j<3;j++){ for(var l=0;l<3;l++){
    let w=wx[i]*wy[j]*wz[l];
    let d=vec3f(p.ox+f32(b0+i)*p.h-X.x,p.oy+f32(b1+j)*p.h-X.y,p.oz+f32(b2+l)*p.h-X.z);
    let gi=u32(((b0+i)*i32(p.gy)+b1+j)*i32(p.gz)+b2+l);
    atomicAdd(&gm[4u*gi],i32(round(w*SCALE)));
    atomicAdd(&gm[4u*gi+1u],i32(round(w*(v.x+dot(r0,d))*SCALE)));
    atomicAdd(&gm[4u*gi+2u],i32(round(w*(v.y+dot(r1,d))*SCALE)));
    atomicAdd(&gm[4u*gi+3u],i32(round(w*(v.z+dot(r2,d))*SCALE)));
  }}}
}
@compute @workgroup_size(${WG}) fn grid(@builtin(global_invocation_id) id:vec3u){
  let gi=id.x; let G=p.gx*p.gy*p.gz; if(gi>=G){return;}
  let m=f32(atomicLoad(&gm[4u*gi]))/SCALE;
  var u=vec3f(f32(atomicLoad(&gm[4u*gi+1u])),f32(atomicLoad(&gm[4u*gi+2u])),f32(atomicLoad(&gm[4u*gi+3u])))/SCALE;
  atomicStore(&gm[4u*gi],0); atomicStore(&gm[4u*gi+1u],0); atomicStore(&gm[4u*gi+2u],0); atomicStore(&gm[4u*gi+3u],0);
  if(m<1e-10){ gv[gi]=vec4f(0.0); return; }
  u=u*p.damp/m;
  let iz=gi%p.gz; let iy=(gi/p.gz)%p.gy; let ix=gi/(p.gz*p.gy);
  let X=vec3f(p.ox+f32(ix)*p.h,p.oy+f32(iy)*p.h,p.oz+f32(iz)*p.h);
  let fc=faces(X,t.zTip);
  if(fc.x<0.0){
    var nn=normal(i32(fc.y));
    if(i32(fc.y)!=0 && abs(fc.w)<p.h*0.001){ let lb=sqrt(p.rise*p.rise+1.0); nn=vec3f(p.rise*p.cs/lb,p.rise*p.sn/lb,-1.0/lb); }
    u=kontakt(u,nn);
  }
  if(ix<=4u||ix>=p.gx-5u){u.x=0.0;}
  if(iy<=4u||iy>=p.gy-5u){u.y=0.0;}
  if(iz<=4u){u=vec3f(0.0);}
  gv[gi]=vec4f(u,m);
}
@compute @workgroup_size(${WG}) fn g2p(@builtin(global_invocation_id) id:vec3u){
  let q=id.x; if(q>=p.n){return;}
  let X=pos[q].xyz; var vol=pos[q].w;
  var b0:i32; var b1:i32; var b2:i32;
  let wx=weights((X.x-p.ox)*p.inv,&b0); let wy=weights((X.y-p.oy)*p.inv,&b1); let wz=weights((X.z-p.oz)*p.inv,&b2);
  var v=vec3f(0.0); var g=mat3x3f(vec3f(0.0),vec3f(0.0),vec3f(0.0)); // g[c][a] = Gradient Zeile a, Spalte c
  for(var i=0;i<3;i++){ for(var j=0;j<3;j++){ for(var l=0;l<3;l++){
    let w=wx[i]*wy[j]*wz[l];
    let d=vec3f(p.ox+f32(b0+i)*p.h-X.x,p.oy+f32(b1+j)*p.h-X.y,p.oz+f32(b2+l)*p.h-X.z);
    let gi=u32(((b0+i)*i32(p.gy)+b1+j)*i32(p.gz)+b2+l);
    let wv=w*gv[gi].xyz; v+=wv;
    g+=mat3x3f(wv*d.x*p.c4,wv*d.y*p.c4,wv*d.z*p.c4);
  }}}
  // Zeilen des Gradienten: G[a][c] = g[c][a].
  let G0=vec3f(g[0][0],g[1][0],g[2][0]); let G1=vec3f(g[0][1],g[1][1],g[2][1]); let G2=vec3f(g[0][2],g[1][2],g[2][2]);
  aff[3u*q]=vec4f(G0,0.0); aff[3u*q+1u]=vec4f(G1,0.0); aff[3u*q+2u]=vec4f(G2,0.0);
  let tr=G0.x+G1.y+G2.z; vol*=exp(p.dt*tr);
  var Gm=array<vec3f,3>(G0,G1,G2);
  var O=array<vec3f,3>(sig[3u*q].xyz,sig[3u*q+1u].xyz,sig[3u*q+2u].xyz);
  var Sn=array<vec3f,3>(vec3f(0.0),vec3f(0.0),vec3f(0.0));
  var mean=0.0;
  for(var a=0;a<3;a++){ for(var c=0;c<3;c++){
    var rate=shear*(Gm[a][c]+Gm[c][a]);
    if(a==c){rate+=(bulk-2.0*shear/3.0)*tr;}
    for(var m=0;m<3;m++){ rate+=0.5*((Gm[a][m]-Gm[m][a])*O[m][c]-O[a][m]*(Gm[m][c]-Gm[c][m])); }
    Sn[a][c]=O[a][c]+p.dt*rate; if(a==c){mean+=Sn[a][c]/3.0;}
  }}
  var norm=0.0;
  for(var a=0;a<3;a++){ for(var c=0;c<3;c++){ var dv=Sn[a][c]; if(a==c){dv-=mean;} norm+=dv*dv; }}
  // Bleibende Verdichtung: Der mittlere Druck steigt nie über den Fließdruck des Teilchens (vel.w).
  let druck=max(mean,-vel[q].w);
  let scale=min(1.0,yieldS/sqrt(1.5*norm+1e-30));
  for(var a=0;a<3;a++){ for(var c=0;c<3;c++){ var hy=0.0; var neu=0.0; if(a==c){hy=mean; neu=druck;} Sn[a][c]=neu+scale*(Sn[a][c]-hy); }}
  sig[3u*q]=vec4f(Sn[0],0.0); sig[3u*q+1u]=vec4f(Sn[1],0.0); sig[3u*q+2u]=vec4f(Sn[2],0.0);
  var Y=X+p.dt*v;
  let fc=faces(Y,t.zTip);
  if(fc.x<0.0){
    if(i32(fc.y)!=0 && abs(fc.w)<p.h*0.001){
      Y.z=t.zTip+p.rise*fc.z+p.side*abs(fc.w); v.z=min(v.z,t.toolV+p.rise*(v.x*p.cs+v.y*p.sn));
    } else {
      let nn=normal(i32(fc.y)); Y=Y-fc.x*nn; v=kontakt(v,nn);
    }
  }
  pos[q]=vec4f(Y,vol); vel[q]=vec4f(v,vel[q].w);
}
fn skinStep(q:u32, src:ptr<storage,array<f32>,read_write>, dst:ptr<storage,array<f32>,read_write>){
  let i=q%p.sx; let j=q/p.sx; let half=p.h*0.5;
  let X=vec3f(p.bx0+f32(i)*half,p.by0+f32(j)*half,(*src)[q]);
  var b0:i32; var b1:i32; var b2:i32;
  let wx=weights((X.x-p.ox)*p.inv,&b0); let wy=weights((X.y-p.oy)*p.inv,&b1); let wz=weights((X.z-p.oz)*p.inv,&b2);
  var u=vec3f(0.0); var weight=0.0;
  for(var a=0;a<3;a++){ for(var b=0;b<3;b++){ for(var l=0;l<3;l++){
    let gi=u32(((b0+a)*i32(p.gy)+b1+b)*i32(p.gz)+b2+l); let node=gv[gi];
    if(node.w<1e-9){continue;}
    let w=wx[a]*wy[b]*wz[l]; weight+=w; u+=w*node.xyz;
  }}}
  if(!(weight>0.0)){ (*dst)[q]=X.z; return; }
  let bx=clamp((X.x-p.dt*u.x/weight-p.bx0)/half,0.0,f32(p.sx-1u)); let by=clamp((X.y-p.dt*u.y/weight-p.by0)/half,0.0,f32(p.sy-1u));
  let ii=min(u32(floor(bx)),p.sx-2u); let jj=min(u32(floor(by)),p.sy-2u); let fu=bx-f32(ii); let fw=by-f32(jj); let k=jj*p.sx+ii;
  var z=(1.0-fw)*((1.0-fu)*(*src)[k]+fu*(*src)[k+1u])+fw*((1.0-fu)*(*src)[k+p.sx]+fu*(*src)[k+p.sx+1u])+p.dt*u.z/weight;
  let uu=X.x*p.cs+X.y*p.sn; let ww=-X.x*p.sn+X.y*p.cs;
  z=min(z,t.zTip+max(endS()*uu,p.rise*uu+p.side*abs(ww)));
  (*dst)[q]=z;
}
@compute @workgroup_size(${WG}) fn skinAB(@builtin(global_invocation_id) id:vec3u){ if(id.x>=p.sx*p.sy){return;} skinStep(id.x,&skinA,&skinB); }
@compute @workgroup_size(${WG}) fn skinBA(@builtin(global_invocation_id) id:vec3u){ if(id.x>=p.sx*p.sy){return;} skinStep(id.x,&skinB,&skinA); }
`;
  // Einmal je Seite: Adapter, Gerät und Pipelines. Gleichzeitige Aufrufe warten auf denselben Start.
  function verfuegbar(){
    if(fehler)return Promise.resolve(false);
    if(!start)start=anlegen();
    return start;
  }
  async function anlegen(){
    try{
      if(!navigator.gpu)throw Error('Dieser Browser bietet kein WebGPU (navigator.gpu fehlt).');
      const adapter=await navigator.gpu.requestAdapter({powerPreference:'high-performance'});
      if(!adapter)throw Error('Kein WebGPU-Adapter gefunden.');
      gerät=await adapter.requestDevice({requiredLimits:{maxStorageBuffersPerShaderStage:8,
        maxStorageBufferBindingSize:Math.min(adapter.limits.maxStorageBufferBindingSize,1<<30),
        maxBufferSize:Math.min(adapter.limits.maxBufferSize,1<<30)}});
      gerät.lost.then(info=>{fehler=Error('WebGPU-Gerät verloren: '+(info.message||info.reason));gerät=null;pipelines=null;for(const f of verlust)f();});
      const info=adapter.info||{};
      gerät.beschreibung=[info.vendor,info.architecture,info.device,info.description].filter(Boolean).join(' · ')||'unbekannte Grafikkarte';
      const modul=gerät.createShaderModule({code:shader});
      const komp=await modul.getCompilationInfo?.();
      const fehlerText=komp?.messages?.filter(m=>m.type==='error').map(m=>m.lineNum+': '+m.message).join('\n');
      if(fehlerText)throw Error('WGSL: '+fehlerText);
      const layout0=gerät.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:'uniform'}},
        ...[1,2,3,4,5,6,7,8].map(b=>({binding:b,visibility:GPUShaderStage.COMPUTE,buffer:{type:'storage'}}))]});
      const layout1=gerät.createBindGroupLayout({entries:[{binding:0,visibility:GPUShaderStage.COMPUTE,buffer:{type:'uniform',hasDynamicOffset:true}}]});
      const layout=gerät.createPipelineLayout({bindGroupLayouts:[layout0,layout1]});
      const pl={layout0,layout1};
      for(const name of ['p2g','grid','g2p','skinAB','skinBA'])
        pl[name]=await gerät.createComputePipelineAsync({layout,compute:{module:modul,entryPoint:name}});
      if(fehler)return false;
      pipelines=pl;
      return true;
    }catch(e){fehler=e;gerät=null;pipelines=null;return false;}
  }
  function grund(){return fehler?String(fehler.message||fehler):'';}
  // beiFortschritt bekommt Zwischenstände höchstens alle bildAbstand ms. Jedes Zurücklesen hält die Grafikkarte an,
  // deshalb wird nur gelesen, wenn ein Bild fällig ist.
  async function rechnen(sz,beiFortschritt,stueck=60,bildAbstand=50){
    if(!await verfuegbar())throw fehler;
    const d=gerät,p=pipelines,n=sz.n,G=sz.gx*sz.gy*sz.gz,ns=sz.sx*sz.sy,S=GPUBufferUsage.STORAGE,C=GPUBufferUsage.COPY_DST,R=GPUBufferUsage.COPY_SRC;
    const puffer=(daten,usage=S|C|R)=>{const b=d.createBuffer({size:Math.max(16,daten.byteLength),usage});d.queue.writeBuffer(b,0,daten);return b;};
    const pos=new Float32Array(4*n),vel=new Float32Array(4*n),aff=new Float32Array(12*n),sig=new Float32Array(12*n);
    for(let q=0;q<n;q++){pos[4*q]=sz.x[3*q];pos[4*q+1]=sz.x[3*q+1];pos[4*q+2]=sz.x[3*q+2];pos[4*q+3]=1;vel[4*q+3]=sz.druck[q];}
    const t=sz.tool;
    const pBuf=new ArrayBuffer(96),pf=new Float32Array(pBuf),pu=new Uint32Array(pBuf);
    pf.set([sz.h,sz.dt,1/sz.h,4/(sz.h*sz.h),sz.origin[0],sz.origin[1],sz.origin[2],sz.bx0,sz.by0,t.cos,t.sin,t.rise,t.side,Math.exp(-.65*sz.dt/sz.massstab)]);pf[20]=sz.reibung;
    pu.set([n,sz.gx,sz.gy,sz.gz,sz.sx,sz.sy],14);
    // Griffelstellung je Schritt, 256 Byte Abstand für dynamische Offsets.
    const tips=new Float32Array(64*sz.steps);
    for(let s=0;s<sz.steps;s++){const z=Mpm.tipAt(sz,s+1);tips[64*s]=z;tips[64*s+1]=(z-Mpm.tipAt(sz,s))/sz.dt;}
    const b={p:puffer(pBuf,GPUBufferUsage.UNIFORM|C),pos:puffer(pos),vel:puffer(vel),aff:puffer(aff),sig:puffer(sig),
      gm:puffer(new Int32Array(4*G)),gv:puffer(new Float32Array(4*G)),
      a:puffer(Float32Array.from(sz.skin)),b:puffer(Float32Array.from(sz.skin)),
      t:puffer(tips,GPUBufferUsage.UNIFORM|C)};
    const lesen=d.createBuffer({size:4*ns,usage:GPUBufferUsage.MAP_READ|C});
    const bg0=d.createBindGroup({layout:p.layout0,entries:['p','pos','vel','aff','sig','gm','gv','a','b'].map((k,i)=>({binding:i,resource:{buffer:b[k]}}))});
    const bg1=d.createBindGroup({layout:p.layout1,entries:[{binding:0,resource:{buffer:b.t,size:16}}]});
    const gruppen=k=>Math.ceil(k/WG);
    // Große Dispatches in zwei Dimensionen teilen, falls mehr als 65535 Arbeitsgruppen nötig wären.
    const dispatch=(pass,k)=>{const g=gruppen(k);if(g>65535)throw Error('Zu viele Teilchen für einen Dispatch: '+k);pass.dispatchWorkgroups(g);};
    let gpuMs=0,bild=performance.now(),vorher=null,gezeigt=false;
    try{
      for(let from=0;from<sz.steps;from+=stueck){
        const bis=Math.min(sz.steps,from+stueck),enc=d.createCommandEncoder(),pass=enc.beginComputePass();
        pass.setBindGroup(0,bg0);
        for(let s=from;s<bis;s++){
          pass.setBindGroup(1,bg1,[256*s]);
          pass.setPipeline(p.p2g);dispatch(pass,n);
          pass.setPipeline(p.grid);dispatch(pass,G);
          pass.setPipeline(p.g2p);dispatch(pass,n);
          pass.setPipeline(s%2?p.skinBA:p.skinAB);dispatch(pass,ns);
        }
        pass.end();
        const ziel=bis%2?b.b:b.a;
        const letzter=bis===sz.steps,faellig=!letzter&&beiFortschritt&&
          // Mindestens ein Zwischenbild zur Hälfte, auch wenn die ganze Rechnung schneller ist als bildAbstand.
          (performance.now()-bild>=bildAbstand||!gezeigt&&bis>=sz.steps/2);
        if(letzter||faellig)enc.copyBufferToBuffer(ziel,0,lesen,0,4*ns);
        const t0=performance.now();
        d.queue.submit([enc.finish()]);
        if(letzter||faellig){
          await lesen.mapAsync(GPUMapMode.READ);vorher=null;
          if(fehler)throw fehler;
          const z=new Float32Array(lesen.getMappedRange().slice(0));lesen.unmap();
          gpuMs+=performance.now()-t0;
          if(letzter)for(let q=0;q<ns;q++)sz.skin[q]=z[q];
          if(faellig){beiFortschritt(bis,sz.steps,z,Mpm.tipAt(sz,bis));bild=performance.now();gezeigt=true;}
        }else{
          // Ein Stück im Voraus einreihen: auf das vorige Stück warten, nicht auf dieses. So steht die Grafikkarte
          // zwischen zwei Stücken nicht leer, und Zwischenbilder kommen trotzdem im Takt der Rechnung.
          const fertig=d.queue.onSubmittedWorkDone().catch(()=>{});
          if(vorher)await vorher;vorher=fertig;gpuMs+=performance.now()-t0;if(fehler)throw fehler;
        }
      }
    }finally{for(const k of Object.keys(b))b[k].destroy();lesen.destroy();}
    return {gpuMs,gerät:gerät?.beschreibung};
  }
  return {verfuegbar,rechnen,grund,
    // Rückruf bei Geräteverlust (die Seite zeigt danach das Höhenfeld an).
    beiVerlust(f){verlust.push(f);},
    // bereit, fehlt oder pruefen (Start läuft oder noch nicht begonnen).
    get zustand(){return fehler?'fehlt':gerät&&pipelines?'bereit':'pruefen';},
    get beschreibung(){return gerät?.beschreibung;},
    // Für die Browserprüfung: Gerät verlieren lassen (pruefen.mjs --ton).
    get geraet(){return gerät;}};
}
var MpmGpu=typeof navigator!=='undefined'?mpmGpuFabrik():null;
