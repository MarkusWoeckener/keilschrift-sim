// Messungen und Kalibrierung ohne Browser (#35). Aufruf aus dem Repo-Wurzelordner:
//   node .scratch/echtzeit-ton/messen.mjs [--kalibrieren] [--mpm h] [--stufen]
import fs from 'node:fs';import vm from 'node:vm';import path from 'node:path';import os from 'node:os';
import {fileURLToPath} from 'node:url';
const hier=path.dirname(fileURLToPath(import.meta.url)),wurzel=path.resolve(hier,'../..');
export const ctx=vm.createContext({atob:s=>Buffer.from(s,'base64').toString('latin1'),console,performance});
for(const f of ['web/stempel.js','gruppe/winkelhaken.js','web/relief.js','.scratch/echtzeit-ton/kerne/griffel.js',
  '.scratch/echtzeit-ton/kerne/hoehenfeld.js','.scratch/echtzeit-ton/kerne/stempelmodell.js','.scratch/echtzeit-ton/kerne/mpm.js','.scratch/echtzeit-ton/kerne/mpm-wasm-daten.js'])
  if(fs.existsSync(path.join(wurzel,f)))vm.runInContext(fs.readFileSync(path.join(wurzel,f),'utf8').replace(/^(const|var) (\w+) ?=/m,'globalThis.$2 ='),ctx,{filename:f});
export const nx=561,ny=401;
export const rechner=os.cpus()[0].model+' · '+os.cpus().length+' Kerne · Node '+process.version;
// Bezug: freigegebener Stempel wie stamp() in web/schreiben.js auf leerer Tafel.
export function bezug(key,cx=280,cy=200){return ctx.Stempelmodell.tafel(nx,ny,[[key,cx,cy,ctx.Griffel.posen[key].winkel]],{strecken:false});}
export function vergleich(a,b){
  let q=0,n=0,maxA=0,maxB=0,minA=0,minB=0,pa=0,pb=0,na=0,nb=0;
  for(let i=0;i<a.length;i++){
    if(a[i]===0&&b[i]===0)continue;const d=a[i]-b[i];q+=d*d;n++;
    maxA=Math.max(maxA,a[i]);maxB=Math.max(maxB,b[i]);minA=Math.min(minA,a[i]);minB=Math.min(minB,b[i]);
    if(a[i]>0)pa+=a[i];else na+=a[i];if(b[i]>0)pb+=b[i];else nb+=b[i];
  }
  const fl=.025*.025;
  return {rms:Math.sqrt(q/Math.max(1,n)),zellen:n,wulst:[maxA,maxB],tiefe:[minA,minB],vPlus:[pa*fl,pb*fl],vMinus:[na*fl,nb*fl]};
}
const arg=process.argv.slice(2);
if(arg.includes('--kalibrieren')){
  const ziele={a:bezug('a'),d:bezug('d')};
  let best=[];
  for(const weite of [.2,.3,.45])for(const abfall of [.15,.3,.6])for(const anteil11 of [.45,.6,.75])for(const anteil43 of [.3,.45]){const steigung=.25,rutschen=0,kopf=0,rueck=.08,ueberlauf=0;
    let fehler=0;const r={};
    for(const key of ['a','d']){
      const f=new Float32Array(nx*ny);
      ctx.Hoehenfeld.eindruecken(f,nx,ny,[key,280,200,ctx.Griffel.posen[key].winkel],{weite,abfall,steigung,rutschen,kopf,rueck,anteil11,anteil43,ueberlauf});
      r[key]=vergleich(f,ziele[key]);fehler+=r[key].rms*(key==='a'?1:1);
    }
    best.push({weite,abfall,anteil11,anteil43,fehler,a:r.a,d:r.d});
  }
  best.sort((x,y)=>x.fehler-y.fehler);
  for(const b of best.slice(0,5))console.log(JSON.stringify(b,(k,v)=>typeof v==='number'?+v.toFixed(4):v));
}
if(arg.includes('--zeiten')){
  // Rechenzeit je Abdruck auf leerer Tafel, Median. Ergebnis als Markdown-Tabelle.
  const median=a=>[...a].sort((x,y)=>x-y)[a.length>>1];
  const zeilen=[];
  const mess=(name,key,einstellung,n,f)=>{const t=[];let info='';for(let r=0;r<n;r++){const t0=performance.now();info=f(r)||'';t.push(performance.now()-t0);}
    zeilen.push([name,key.toUpperCase()+' '+(key==='d'?43:11)+'°',einstellung,median(t).toFixed(t[0]<10?1:0),info]);console.error(zeilen.at(-1).join(' | '));};
  for(const key of ['a','d']){
    const z1=ctx.Stempelmodell.zustand(nx,ny,{strecken:false}),z2=ctx.Stempelmodell.zustand(nx,ny,{strecken:true});
    z1.eindruecken([key,100,100,ctx.Griffel.posen[key].winkel]);
    mess('Stempel (heute)',key,'',9,()=>{z1.eindruecken([key,280,200,ctx.Griffel.posen[key].winkel]);});
    mess('Stempel gestreckt',key,'neuer Winkel je Lauf (Stempel neu abtasten)',5,r=>{z2.eindruecken([key,280,200,20+r]);});
    mess('Stempel gestreckt',key,'Winkel schon abgetastet',9,()=>{z2.eindruecken([key,280,200,20]);});
    mess('Höhenfeld',key,'1 Durchgang',9,()=>{const f=new Float32Array(nx*ny);ctx.Hoehenfeld.eindruecken(f,nx,ny,[key,280,200,ctx.Griffel.posen[key].winkel]);});
    mess('Höhenfeld',key,'12 Teilschritte',5,()=>{const f=new Float32Array(nx*ny);ctx.Hoehenfeld.eindruecken(f,nx,ny,[key,280,200,ctx.Griffel.posen[key].winkel],{bilder:12});});
  }
  const mpm=[['wasm',.28,1,2.1],['wasm',.2,1,2.1],['wasm',.2,2,2.1],['wasm',.28,2,.7],['js',.28,1,2.1]];
  if(arg.includes('--fein'))mpm.push(['wasm',.14,2,2.1],['wasm',.14,2,.7,1]);
  for(const [werk,h,ppc,tempo,ruhe] of mpm)for(const key of ['a','d']){
    mess('MPM '+werk.toUpperCase(),key,`Gitter ${h} mm, ${ppc===1?1:8} Teilchen/Zelle, Tempo ${tempo}${ruhe?', volle Ruhephase':''}`,1,()=>{
      const f=new Float32Array(nx*ny),sz=ctx.Mpm.vorbereiten(f,nx,ny,[key,280,200,ctx.Griffel.posen[key].winkel],{h,ppc,tempo,...(ruhe?{ruhe}:{})});
      werk==='wasm'?ctx.Mpm.rechnenWasm(sz,ctx.mpmWasmDaten):ctx.Mpm.rechnen(sz);ctx.Mpm.anwenden(f,nx,ny,sz);
      return sz.n+' Teilchen, '+sz.steps+' Schritte';});
  }
  console.log('Rechner: '+rechner+'\n\n| Kandidat | Haltung | Einstellung | ms je Abdruck | Umfang |\n|---|---|---|---:|---|');
  for(const z of zeilen)console.log('| '+z.join(' | ')+' |');
}
if(arg.includes('--genauigkeit')){
  // Abweichung jedes Kandidaten vom freigegebenen Stempel auf leerer Tafel (gleicher Winkel).
  const rows=[];
  const add=(name,key,f)=>{const v=vergleich(f,bezug(key));rows.push([name,key.toUpperCase(),v.rms.toFixed(4),v.tiefe[0].toFixed(3)+' / '+v.tiefe[1].toFixed(3),v.wulst[0].toFixed(3)+' / '+v.wulst[1].toFixed(3),v.vPlus[0].toFixed(3)+' / '+v.vPlus[1].toFixed(3)]);console.error(rows.at(-1).join(' | '));};
  for(const key of ['a','d']){
    const w=ctx.Griffel.posen[key].winkel;
    {const f=new Float32Array(nx*ny);ctx.Hoehenfeld.eindruecken(f,nx,ny,[key,280,200,w]);add('Höhenfeld',key,f);}
    for(const [h,ppc,tempo,ruhe] of arg.includes('--fein')?[[.28,1,2.1],[.2,1,2.1],[.2,2,2.1],[.14,2,2.1],[.14,2,.7,1]]:[[.28,1,2.1],[.2,1,2.1],[.2,2,2.1]]){
      const f=new Float32Array(nx*ny),sz=ctx.Mpm.vorbereiten(f,nx,ny,[key,280,200,w],{h,ppc,tempo,...(ruhe?{ruhe}:{})});
      ctx.Mpm.rechnenWasm(sz,ctx.mpmWasmDaten);ctx.Mpm.anwenden(f,nx,ny,sz);
      add(`MPM ${h} mm, ${ppc===1?1:8} T/Z, Tempo ${tempo}${ruhe?', volle Ruhe':''}`,key,f);
    }
  }
  console.log('| Kandidat | Haltung | RMS mm | tiefste Stelle mm (Kandidat / Stempel) | höchster Wulst mm | Wulstvolumen mm³ |\n|---|---|---:|---|---|---|');
  for(const r of rows)console.log('| '+r.join(' | ')+' |');
}
