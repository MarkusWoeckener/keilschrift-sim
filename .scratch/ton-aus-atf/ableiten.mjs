// Leitet aus den Umrissen einer Keilschrift-Schrift die einzelnen Keile je Zeichen ab.
// Idee: CuneiformNA und CuneiformOB zeichnen jeden Keilkopf als Dreieck mit Loch. Jedes solche Loch ist ein Keil:
// Von der Lochecke, an der der Schaft weiterläuft, wird der Schaft bis zu seinem Ende verfolgt.
// Ergebnis je Keil: [Spitze x, y, Mitte der Kopfkante x, y, halbe Kopfbreite] in Schrifteinheiten, y nach oben.
// Aufruf: node ableiten.mjs   → schreibt keile.js und nennt die Deckung (Anteil der Zeichenfläche, den die Keile erklären).
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {liesSchrift} from './ttf.mjs';
const hier=dirname(fileURLToPath(import.meta.url)),schriften=join(hier,'../../web/schriften/');
const sub=(a,b)=>[a[0]-b[0],a[1]-b[1]],add=(a,b,t=1)=>[a[0]+t*b[0],a[1]+t*b[1]],len=a=>Math.hypot(...a);
const norm=a=>{const l=len(a)||1;return [a[0]/l,a[1]/l];},dot=(a,b)=>a[0]*b[0]+a[1]*b[1],mitte=(a,b)=>[(a[0]+b[0])/2,(a[1]+b[1])/2];
const flaeche=k=>k.reduce((s,a,i)=>{const b=k[(i+1)%k.length];return s+a[0]*b[1]-b[0]*a[1];},0)/2;
const inDreieck=(p,[a,b,c],r=0)=>{ // r: zusätzlicher Rand
  const s=Math.sign(flaeche([a,b,c]));
  return [[a,b],[b,c],[c,a]].every(([u,v])=>{const n=norm(sub(v,u)),d=sub(p,u);return s*(n[0]*d[1]-n[1]*d[0])>=-r;});
};
function groesstesDreieck(k){
  let best=0,t=null;const p=k.length>40?k.filter((_,i)=>i%Math.ceil(k.length/40)===0):k;
  for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)for(let l=j+1;l<p.length;l++){
    const f=Math.abs(flaeche([p[i],p[j],p[l]]));if(f>best){best=f;t=[p[i],p[j],p[l]];}}
  return t;
}
export function keileAus(konturen,strich,id){
  // Zeichenfläche als Raster (Windungsregel wie im Schriftrenderer), Zelle = ein Sechzehntel der Strichbreite.
  const punkte=konturen.flat(),z=strich/16,rx=Math.min(...punkte.map(p=>p[0]))-z,ry=Math.min(...punkte.map(p=>p[1]))-z;
  const rw=Math.ceil((Math.max(...punkte.map(p=>p[0]))-rx)/z)+2,rh=Math.ceil((Math.max(...punkte.map(p=>p[1]))-ry)/z)+2,bild=new Uint8Array(rw*rh);
  const schnitte=Array.from({length:rh},()=>[]);
  for(const k of konturen)k.forEach((a,i)=>{const b=k[(i+1)%k.length];if(a[1]===b[1])return;const [u,o]=a[1]<b[1]?[a,b]:[b,a];
    for(let j=Math.max(0,Math.ceil((u[1]-ry)/z-.5));j<rh;j++){const y=ry+(j+.5)*z;if(y>=o[1])break;if(y>=u[1])schnitte[j].push([u[0]+(y-u[1])/(o[1]-u[1])*(o[0]-u[0]),b[1]>a[1]?1:-1]);}});
  schnitte.forEach((l,j)=>{l.sort((a,b)=>a[0]-b[0]);let w=0;l.forEach(([x,d],i)=>{w+=d;if(w&&i+1<l.length)bild.fill(1,j*rw+Math.ceil((x-rx)/z-.5),j*rw+Math.ceil((l[i+1][0]-rx)/z-.5));});});
  const tinte=p=>{const i=Math.floor((p[0]-rx)/z),j=Math.floor((p[1]-ry)/z);return i>=0&&j>=0&&i<rw&&j<rh&&bild[j*rw+i]===1;};
  const gross=konturen.reduce((a,b)=>Math.abs(flaeche(b))>Math.abs(flaeche(a))?b:a),aussen=Math.sign(flaeche(gross));
  const loecher=konturen.filter(k=>Math.sign(flaeche(k))===-aussen),raender=konturen.filter(k=>Math.sign(flaeche(k))===aussen);
  const schritt=strich/8,weg=(p,r,max)=>{let t=0;while(t<max&&tinte(add(p,r,t+schritt)))t+=schritt;return t;};
  // Schaft verfolgen: dem Strich folgen und die Richtung an freien Stellen nachführen.
  function schaft(start,r){
    const r0=r;
    let p=add(start,r,schritt),ende=p,q=[-r[1],r[0]],lauf=0;const spur=[];
    if(!tinte(p))return {ende:start,lauf:0};
    for(let i=0;i<4000;i++){
      const l=weg(p,q,strich*1.5),m=weg(p,[-q[0],-q[1]],strich*1.5);
      if(l+m<strich*1.15){p=add(p,q,(l-m)/2);spur.push(p);
        if(spur.length>12){const s0=spur[Math.max(0,spur.length-80)],n=norm(sub(p,s0));if(dot(n,r)>.97&&dot(n,r0)>.985&&len(sub(p,s0))>strich){r=n;q=[-r[1],r[0]];}}}
      ende=p;lauf+=schritt;const n=add(p,r,schritt);if(!tinte(n))break;p=n;
    }
    return {ende,lauf};
  }
  const keile=[];
  if(id==='ob')keile.push(...keileOB(loecher,tinte,schaft,strich));
  else for(const loch of loecher){
    const d=groesstesDreieck(loch);if(!d)continue;
    const f=Math.abs(flaeche(d)),voll=Math.abs(flaeche(loch))/f;
    // Winkelhaken der Schrift NA: Loch mit vier Punkten, eine Ecke springt ein.
    const seiten=[0,1,2].map(i=>len(sub(d[(i+1)%3],d[(i+2)%3])));
    if(f<strich*strich*.3||voll>1.45||voll<.3)continue;
    let wahl=null;
    for(let i=0;i<3;i++){
      const a=d[i],b=d[(i+1)%3],c=d[(i+2)%3],m=mitte(b,c),r=norm(sub(a,m)),breite=len(sub(b,c));
      // Schäfte laufen nach rechts oder unten (Köpfe links oder oben), nur die Spitze eines Winkelhakens zeigt nach links.
      const w=Math.atan2(r[1],r[0])*180/Math.PI,links=Math.abs(w)>150;
      if(w>70&&!links)continue;
      const istHaken=links||breite>strich*8;
      if(istHaken&&(!links||voll>.9))continue;
      const schief=Math.abs(len(sub(a,b))-len(sub(a,c)))/Math.max(len(sub(a,b)),len(sub(a,c)));
      if(schief>.33)continue;
      // Kopfecken: vom Loch nach außen bis zum Ende der Tinte.
      const ecke=(e,o)=>{const u=norm(sub(e,mitte(a,o)));return [e,u,weg(e,u,breite*2+strich*4)];};
      const B=ecke(b,c),C=ecke(c,b),s=istHaken?{ende:add(a,r,weg(a,r,strich*2)),lauf:0}:schaft(a,r);
      let wert=istHaken?strich*(voll<.75?20:1):s.lauf-Math.max(B[2],C[2]);
      // NA: Die Kopfkante waagerechter und senkrechter Keile ist genau achsparallel.
      if(!istHaken&&Math.min(Math.abs(b[0]-c[0]),Math.abs(b[1]-c[1]))<4)wert+=strich*20;
      if(!wahl||wert>wahl.wert)wahl={wert,a,b,c,m,r,breite,B,C,s,istHaken};
    }
    if(!wahl)continue;
    let {a,b,c,m,r,breite,B,C,s,istHaken}=wahl;
    let halb=breite/2+Math.min(Math.max(B[2],C[2]),breite*.8,strich*4),ende=s.ende,kopf=add(m,r,-strich*.6);
    // Winkelhaken: Die beiden Arme laufen als Bögen über die Lochecken hinaus.
    if(istHaken){const x=schaft(b,B[1]).ende,y=schaft(c,C[1]).ende,l=Math.min(len(sub(x,m)),len(sub(y,m)),breite*1.2);
      halb=Math.max(breite/2,l);const q=[-r[1],r[0]];kopf=add(m,r,-strich*.6);}
    // Exakter Fall (NA): Der Kopf liegt in einem eigenen Umriss mit sechs Punkten, kurze Kante = Schaftende.
    const eigen=raender.find(k=>k.length===6&&inKontur(k,mitte(a,m)));
    if(eigen){
      const i=[0,1,2,3,4,5].map(i=>[len(sub(eigen[i],eigen[(i+1)%6])),i]).filter(([,i])=>{const n=norm(sub(eigen[(i+3)%6],eigen[(i+4)%6]));return Math.abs(dot(n,norm(sub(eigen[i],eigen[(i+1)%6]))))>.97;}).map(([l,i])=>[l/len(sub(eigen[(i+3)%6],eigen[(i+4)%6])),i]).sort((x,y)=>x[0]-y[0])[0]?.[1];
      if(i!==undefined){ende=mitte(eigen[i],eigen[(i+1)%6]);const u=eigen[(i+3)%6],v=eigen[(i+4)%6];kopf=mitte(u,v);halb=len(sub(u,v))/2;}
    }
    // Winkelhaken der Schrift NA: Umriss mit vier Punkten.
    const haken=loch.length===4&&raender.find(k=>k.length===4&&inKontur(k,loch.reduce((x,y)=>[x[0]+y[0]/8,x[1]+y[1]/8],[a[0]/2,a[1]/2])));
    if(haken){const t=groesstesDreieck(haken);let j=0,l=9;[0,1,2].forEach(i=>{const x=len(sub(t[i],t[(i+1)%3])),y=len(sub(t[i],t[(i+2)%3]));const w=Math.abs(x-y)/(x+y);if(w<l){l=w;j=i;}});
      ende=t[j];kopf=mitte(t[(j+1)%3],t[(j+2)%3]);halb=len(sub(t[(j+1)%3],t[(j+2)%3]))/2;}
    keile.push([...ende,...kopf,halb].map(Math.round));
  }
  // Deckung: Rasterpunkte der Tinte, die im Kopf oder nahe dem Schaft eines Keils liegen.
  const alle=konturen.flat(),x0=Math.min(...alle.map(p=>p[0])),x1=Math.max(...alle.map(p=>p[0])),y0=Math.min(...alle.map(p=>p[1])),y1=Math.max(...alle.map(p=>p[1]));
  let n=0,ja=0;const g=Math.max(strich/3,(x1-x0+y1-y0)/220);
  for(let y=y0+g/2;y<y1;y+=g)for(let x=x0+g/2;x<x1;x+=g){const p=[x,y];if(!tinte(p))continue;n++;
    if(keile.some(([ax,ay,bx,by,h])=>{const r=norm([ax-bx,ay-by]),v=sub(p,[bx,by]),u=dot(v,r),q=Math.abs(v[0]*r[1]-v[1]*r[0]),l=len([ax-bx,ay-by]);
      // Winkelhaken (breiter als lang): Die Arme sind Bögen und reichen etwas über die Kopfkante hinaus.
      if(h>l*.9&&u>-l*.6&&u<l+strich&&q<(h+strich)*1.15&&q>=(l-u)*.35-strich)return true;
      return u>-strich*1.4&&u<l+strich&&(q<strich*1.1||q<(h+strich)*(1-u/(2.6*h))+strich*.4);}))ja++;}
  return {keile,deckung:n?ja/n:0,rahmen:[x0,y0,x1,y1]};
}
// CuneiformOB zeichnet Köpfe mit geschwungenen Hörnern, und die Umrisse benachbarter Keile sind verschmolzen.
// Jeder Kopf behält aber ein kleines, fast gerades Dreieck als Loch. Gesucht wird je Loch die Ecke mit dem Schaft:
// Dort läuft ein Strich gerade weiter, während die beiden anderen Ecken in kurze, gleich lange Hörner münden.
function keileOB(loecher,tinte,schaft,strich){
  const grad=Math.PI/180,schritt=strich/8,aus=[];
  const strahl=(p,w,max,breit=.2)=>{const r=[Math.cos(w),Math.sin(w)],q=[-r[1]*strich*breit,r[0]*strich*breit];let t=schritt;
    while(t<max){const x=add(p,r,t);if(!tinte(x)||!tinte(add(x,q))||!tinte(add(x,q,-1)))break;t+=schritt;}return t;};
  const beste=(p,w,streu,max,breit)=>{let b=[0,w];for(let d=-streu;d<=streu;d+=2){const l=strahl(p,w+d*grad,max,breit)-Math.abs(d)*strich*.01;if(l>b[0])b=[l,w+d*grad];}return b;};
  for(const loch of loecher){
    const d=groesstesDreieck(loch);if(!d)continue;
    const f=Math.abs(flaeche(d)),voll=Math.abs(flaeche(loch))/f,groesse=Math.sqrt(f);
    const gross=groesse>strich*4.1;   // so groß ist nur das Loch eines einzelnen Winkelhakens, sonst ein Feld zwischen Schäften
    if(groesse<strich*.22||voll>1.12||voll<(gross?.4:.62)||gross&&(voll>.85||groesse>strich*5.5))continue;
    const kanten=[0,1,2].map(i=>len(sub(d[i],d[(i+1)%3])));
    if(Math.min(...kanten)/Math.max(...kanten)<.42)continue;
    const z=[(d[0][0]+d[1][0]+d[2][0])/3,(d[0][1]+d[1][1]+d[2][1])/3];
    let wahl=null,schaftda=false,alshaken=null;
    for(let i=0;i<3;i++){
      const a=d[i],b=d[(i+1)%3],c=d[(i+2)%3],m=mitte(b,c),w0=Math.atan2(a[1]-m[1],a[0]-m[0]),g0=w0/grad;
      const la=len(sub(a,b)),lb=len(sub(a,c)),gleich=1-Math.abs(la-lb)/Math.max(la,lb),weit=strich*2+groesse*4;
      const horn=(e)=>beste(e,Math.atan2(e[1]-z[1],e[0]-z[0]),36,weit,.1);
      const B=horn(b),C=horn(c),hg=1-Math.abs(B[0]-C[0])/Math.max(B[0],C[0],1);
      const lt=beste(a,w0,24,weit,.2),rueck=strahl(m,w0+Math.PI,weit,.1);
      if(!gross&&g0<72&&g0>-150){
        const wert=lt[0]/weit*1.6+gleich*1.1+hg*.8-Math.max(B[0],C[0])/weit*1-(rueck>strich*1.7?.35:0);
        if(lt[0]>weit*.85&&gleich>.55)schaftda=true;
        if(!wahl||wert>wahl.wert)wahl={wert,a,b,c,m,w:lt[1],B,C};
      }
      if(Math.abs(g0)>152&&groesse>strich*.4){
        const wert=gleich*1.1+hg*.9+Math.min(1,(B[0]+C[0])/weit)*1.3-(lt[0]>strich*1.6?.8:0)-(rueck>strich*1.7?.6:0);
        alshaken={wert,a,b,c,m,w:w0,B,C,haken:true};
      }
    }
    // Läuft an einer anderen Ecke ein langer gerader Schaft weiter, ist es eher ein schräger Keil als ein Winkelhaken.
    if(alshaken&&(!wahl||alshaken.wert-(schaftda?.9:0)>wahl.wert))wahl=alshaken;
    if(!wahl)continue;
    const {a,b,c,m,w,B,C,haken}=wahl,r=[Math.cos(w),Math.sin(w)],breite=len(sub(b,c));
    const quer=e=>Math.abs((e[0]-m[0])*r[1]-(e[1]-m[1])*r[0]),spitze=(e,h)=>add(e,[Math.cos(h[1]),Math.sin(h[1])],h[0]);
    if(haken){
      const x=quer(spitze(b,B)),y=quer(spitze(c,C)),h=Math.max(breite/2,Math.min(Math.max(x,y),Math.min(x,y)*1.3));
      aus.push([...add(a,r,Math.min(strahl(a,w,strich*2,.05),strich)),...add(m,r,-strich*.8),h]);continue;
    }
    const s=schaft(a,r),h=Math.max(breite/2+strich*.35,Math.min(Math.max(quer(spitze(b,B)),quer(spitze(c,C))),Math.min(quer(spitze(b,B)),quer(spitze(c,C)))*1.25,breite/2+strich*2.2));
    aus.push([...s.ende,...add(m,r,-strich*.5),h]);
  }
  return aus.map(k=>k.map(Math.round));
}
function inKontur(k,p){let w=false;for(let i=0;i<k.length;i++){const a=k[i],b=k[(i+1)%k.length];if((a[1]>p[1])!==(b[1]>p[1])&&a[0]+(p[1]-a[1])/(b[1]-a[1])*(b[0]-a[0])>p[0])w=!w;}return w;}
export const SCHRIFTEN={na:['CuneiformNA.ttf',40],ob:['CuneiformOB.ttf',92]};
export function ableiten(id){
  const [datei,strich]=SCHRIFTEN[id],f=liesSchrift(join(schriften,datei)),aus=new Map();
  for(const [c,g] of f.cmap){if(c<0x12000||c>0x1254f)continue;const k=f.konturen(g);if(k.length)aus.set(c,{...keileAus(k,strich,id),konturen:k,breite:f.breite(g)});}
  return {upm:f.upm,strich,zeichen:aus};
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
  const daten={};
  for(const id of Object.keys(SCHRIFTEN)){
    const {upm,zeichen}=ableiten(id),z={};let gut=0;
    for(const [c,e] of zeichen){z[String.fromCodePoint(c)]=[Math.round(e.deckung*100),e.breite,...e.keile.flat()];if(e.deckung>=.95)gut++;}
    daten[id]={upm,z};
    console.log(id,zeichen.size,'Zeichen, Deckung ab 95 %:',gut,', ab 85 %:',[...zeichen.values()].filter(e=>e.deckung>=.85).length);
  }
  writeFileSync(join(hier,'keile.js'),"'use strict';\n// Keile je Zeichen, erzeugt mit ableiten.mjs aus den Umrissen von CuneiformNA (Copyright 2008 Steve Tinney) und CuneiformOB (Copyright 2009 Steve Tinney), beide SIL OFL 1.1.\n// Abgeleitete Daten, ebenfalls unter der SIL OFL 1.1. z: Zeichen → [Deckung in %, Breite, je Keil: Spitze x, y, Kopfmitte x, y, halbe Kopfbreite].\nconst Keildaten="+JSON.stringify(daten)+";\n");
}
