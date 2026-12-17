'use strict';
// Abdruckmodelle der Schreibtafel (#34, #43).
// Eine Aktion im Schreibverlauf ist [key, cx, cy, winkel, modell]: Griffelkennung, Feldzelle (0,025 mm),
// Griffelwinkel in ganzen Grad und Modellkennung. Ältere Verläufe haben frühere Griffelkennungen, keinen Winkel
// oder das Stempelmodell. Griffel.aufloesen() bildet sie auf den heutigen Griffel ab, Stempelabdrücke rechnet das
// Höhenfeld neu.
// - hoehenfeld-v1: Höhenfeld mit Verdrängung (web/hoehenfeld.js), synchron und wiederholbar.
// - mpm-webgpu-v1: Tonsimulation auf der Grafikkarte (web/mpm.js, web/mpm-webgpu.js), asynchron.
// Benötigt Griffel, Hoehenfeld, für die Simulation Mpm und MpmGpu.
function abdruckModelle(nx,ny){
  const models=['hoehenfeld-v1','mpm-webgpu-v1'];
  // Gespeicherte Verläufe dürfen noch das frühere Stempelmodell nennen.
  const known=[...models,'stempel-v1'];
  function valid(p){
    if(p===null)return true;
    if(!Array.isArray(p)||p.length<3||p.length>5||!Griffel.kennungen.includes(p[0])||
      !Number.isInteger(p[1])||!Number.isInteger(p[2])||p[1]<0||p[1]>=nx||p[2]<0||p[2]>=ny)return false;
    if(p.length>3){const [low,high]=Griffel.bereich;if(!Number.isInteger(p[3])||p[3]<low||p[3]>high)return false;}
    return p.length<5||known.includes(p[4]);
  }
  function resolve(a){
    const model=a[4]==='mpm-webgpu-v1'?a[4]:'hoehenfeld-v1';
    return [...Griffel.aufloesen(a),model];
  }
  const heightfield={eindruecken:(field,action)=>Hoehenfeld.eindruecken(field,nx,ny,action)};
  // MPM über WebGPU: asynchron, mit Zwischenbildern für das Einsinken (höchstens alle 50 ms).
  const simulation={async:true,
    verfuegbar:()=>typeof MpmGpu!=='undefined'&&MpmGpu?MpmGpu.verfuegbar():Promise.resolve(false),
    async eindruecken(field,action,{beiBild}={}){
      const t0=performance.now(),scene=Mpm.vorbereiten(field,nx,ny,action),t1=performance.now();
      const r=await MpmGpu.rechnen(scene,beiBild&&((step,steps,skin)=>beiBild(copy=>Mpm.anwenden(copy,nx,ny,scene,skin))));
      const t2=performance.now();Mpm.anwenden(field,nx,ny,scene);
      return {vorbereitenMs:t1-t0,rechnenMs:t2-t1,gpuMs:r.gpuMs,anwendenMs:performance.now()-t2};
    }};
  return {models,valid,resolve,heightfield,simulation};
}
