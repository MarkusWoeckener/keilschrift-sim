'use strict';
// Abdruckmodelle der Schreibtafel (#34).
// Eine Aktion im Schreibverlauf ist [key, cx, cy, winkel, modell]: Griffelkennung, Feldzelle (0,025 mm),
// Griffelwinkel in ganzen Grad und Modellkennung. Ältere Verläufe haben weder Winkel (dann gilt der Grundwinkel
// der Griffelform) noch Modell (dann gilt das Stempelmodell, die Tafel sieht aus wie vorher).
// - stempel-v1: vorberechnete Stempel (web/stempel.js, gruppe/winkelhaken.js) wie vor #34. Ein anderer
//   Griffelwinkel streckt den Stempel entlang der Griffelachse um tan(Grundwinkel)/tan(Winkel).
// - hoehenfeld-v1: Höhenfeld mit Verdrängung (web/hoehenfeld.js), synchron und wiederholbar.
// - mpm-webgpu-v1: Tonsimulation auf der Grafikkarte (web/mpm.js, web/mpm-webgpu.js), asynchron.
// Benötigt stempel, winkelhaken, sheepLesson, preparePose/prepareExercisePose (relief.js), Griffel, Hoehenfeld,
// für die Simulation Mpm und MpmGpu.
function abdruckModelle(nx,ny){
  const models=['stempel-v1','hoehenfeld-v1','mpm-webgpu-v1'];
  const makeTemplatePose={a:f=>preparePose(stempel,-3.2,-1.85,f),s:f=>preparePose(stempel,-93.2,-1.85,f),d:f=>preparePose(winkelhaken,-161,0,f)};
  const makePose=(id,f=1)=>makeTemplatePose[id]?makeTemplatePose[id](f):prepareExercisePose(sheepLesson.types[id],f);
  const exercisePoses={};
  for(const id of Object.keys(sheepLesson.types))exercisePoses[id]=makePose(id);
  const templatePoses={a:makePose('a'),s:makePose('s'),d:makePose('d')};
  const stretchedPoses=new Map();
  // Stempel einer Griffelkennung beim Winkel, einmal je (Kennung, Winkel) vorbereitet.
  function stampPose(id,angle){
    const base=Griffel.grundwinkel(id);
    if(angle===base)return templatePoses[id]??exercisePoses[id];
    const name=id+'|'+angle;
    if(!stretchedPoses.has(name))stretchedPoses.set(name,makePose(id,Math.tan(base*Math.PI/180)/Math.tan(angle*Math.PI/180)));
    return stretchedPoses.get(name);
  }
  // keys: die Griffelkennungen der Vorlage.
  function valid(p,keys){
    if(p===null)return true;
    if(!Array.isArray(p)||p.length<3||p.length>5||!Object.hasOwn(keys,p[0])||
      !Number.isInteger(p[1])||!Number.isInteger(p[2])||p[1]<0||p[1]>=nx||p[2]<0||p[2]>=ny)return false;
    if(p.length>3){const [low,high]=Griffel.bereichFuer(p[0]);if(!Number.isInteger(p[3])||p[3]<low||p[3]>high)return false;}
    return p.length<5||models.includes(p[4]);
  }
  const resolve=a=>[a[0],a[1],a[2],a[3]??Griffel.grundwinkel(a[0]),a[4]??'stempel-v1'];
  // Wie stamp() vor #34: Maximum der Wulste, Minimum der Mulden.
  function stamp(rims,caps,fields,[key,cx,cy,angle]){
    const p=stampPose(key,angle);
    for(let j=0;j<p.z.length;j++){
      const x=cx+p.offsets[2*j],y=cy+p.offsets[2*j+1];
      if(x<0||x>=nx||y<0||y>=ny)continue;
      const i=y*nx+x;
      rims[i]=Math.max(rims[i],p.z[j]);caps[i]=Math.min(caps[i],p.cap[j]);
      fields[i]=Math.min(rims[i],caps[i]);
    }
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
  return {models,exercisePoses,templatePoses,stampPose,valid,resolve,stamp,heightfield,simulation};
}
