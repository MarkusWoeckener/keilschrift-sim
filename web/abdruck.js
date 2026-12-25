'use strict';
// Abdruckmodelle der Schreibtafel (#34, #43).
// Eine Aktion im Schreibverlauf ist [key, cx, cy, winkel, modell]: Griffelkennung, Feldzelle (0,025 mm),
// Griffelwinkel in ganzen Grad und Modellkennung, dazu bei natürlichem Ton die Handzahl (siehe web/griffelform.js). Ältere Verläufe haben frühere Griffelkennungen, keinen Winkel
// oder das Stempelmodell. Griffel.aufloesen() bildet sie auf den heutigen Griffel ab, Stempelabdrücke rechnet das
// Höhenfeld neu.
// - hoehenfeld-v2: Höhenfeld mit Verdrängung (web/hoehenfeld.js), synchron und wiederholbar. Abdrücke der Fassung v1
//   (Wulst zu schmal und zu steil) rechnet die App als v2 neu.
// - mpm-webgpu-v3: Tonsimulation auf der Grafikkarte (web/mpm.js, web/mpm-webgpu.js) mit nachgeschnittener
//   Griffelkante, asynchron. Abdrücke der Fassung v1 (unscharfe Kanten) und v2 (Gitter zu grob, ohne Reibung) rechnet die App als v3 neu.
// Benötigt Griffel, Hoehenfeld, für die Simulation Mpm und MpmGpu.
function abdruckModelle(nx,ny){
  const models=['hoehenfeld-v2','mpm-webgpu-v3'];
  // Gespeicherte Verläufe dürfen noch das frühere Stempelmodell nennen.
  const known=[...models,'hoehenfeld-v1','mpm-webgpu-v1','mpm-webgpu-v2','stempel-v1'];
  function valid(p){
    if(p===null)return true;
    // Änderungen an gesetzten Keilen, siehe wirksameKeile() in web/tafelrechner.js.
    if(Array.isArray(p)&&(p[0]==='weg'||p[0]==='verschoben'))return p.length===(p[0]==='weg'?2:4)&&Number.isInteger(p[1])&&p[1]>=0&&
      (p[0]==='weg'||Number.isInteger(p[2])&&Number.isInteger(p[3])&&p[2]>=0&&p[2]<nx&&p[3]>=0&&p[3]<ny);
    if(!Array.isArray(p)||p.length<3||p.length>6||!Griffel.kennungen.includes(p[0])||
      !Number.isInteger(p[1])||!Number.isInteger(p[2])||p[1]<0||p[1]>=nx||p[2]<0||p[2]>=ny)return false;
    if(p.length>3){const [low,high]=Griffel.bereich;if(!Number.isInteger(p[3])||p[3]<low||p[3]>high)return false;}
    return p.length<5||known.includes(p[4])&&(p.length<6||Number.isInteger(p[5])&&p[5]>0&&p[5]<1000);
  }
  function resolve(a){
    const model=/^mpm-webgpu-v[123]$/.test(a[4])?'mpm-webgpu-v3':'hoehenfeld-v2';
    return [...Griffel.aufloesen(a),model,...a.slice(5)];
  }
  const heightfield={eindruecken:(field,action)=>Hoehenfeld.eindruecken(field,nx,ny,action)};
  // MPM über WebGPU: asynchron, mit Zwischenbildern für das Einsinken (höchstens alle 50 ms).
  const simulation={async:true,
    verfuegbar:()=>typeof MpmGpu!=='undefined'&&MpmGpu?MpmGpu.verfuegbar():Promise.resolve(false),
    async eindruecken(field,action,{beiBild}={}){
      const t0=performance.now(),scene=Mpm.vorbereiten(field,nx,ny,action),frame=Mpm.rahmen(nx,ny,scene),t1=performance.now();
      const r=await MpmGpu.rechnen(scene,beiBild&&((step,steps,skin)=>beiBild(copy=>Mpm.anwenden(copy,nx,ny,scene,skin,Mpm.tiefsteSpitze(scene,step)),frame)));
      const t2=performance.now();Mpm.anwenden(field,nx,ny,scene);
      return {rahmen:frame,vorbereitenMs:t1-t0,rechnenMs:t2-t1,gpuMs:r.gpuMs,anwendenMs:performance.now()-t2};
    }};
  return {models,simulationsModell:'mpm-webgpu-v3',valid,resolve,heightfield,simulation};
}
