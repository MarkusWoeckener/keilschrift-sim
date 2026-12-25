// Leitet aus den Umrissen einer Keilschrift-Schrift die einzelnen Keile je Zeichen ab.
// Idee: CuneiformNA und CuneiformOB zeichnen jeden Keilkopf als Dreieck mit Loch. Jedes solche Loch ist ein Keil:
// Von der Lochecke, an der der Schaft weiterläuft, wird der Schaft bis zu seinem Ende verfolgt.
// Ergebnis je Keil: [Spitze x, y, Mitte der Kopfkante x, y, halbe Kopfbreite] in Schrifteinheiten, y nach oben.
// Aufruf: node tools/keildaten.mjs   → schreibt web/atf/keildaten.js und nennt die Deckung (Anteil der Zeichenfläche, den die Keile erklären).
import {writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {dirname,join} from 'node:path';
import {liesSchrift} from './ttf.mjs';
const hier=dirname(fileURLToPath(import.meta.url)),schriften=join(hier,'../web/schriften/');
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
export function keileAus(konturen,strich,id,vorlagen,code){
  const zahl=code>=0x12400;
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
    let p=add(start,r,schritt),ende=p,q=[-r[1],r[0]],lauf=0,duenn=9e9;const spur=[];
    if(!tinte(p))return {ende:start,lauf:0};
    for(let i=0;i<4000;i++){
      const l=weg(p,q,strich*1.5),m=weg(p,[-q[0],-q[1]],strich*1.5);
      if(id==='ob'&&l+m<duenn)duenn=Math.max(l+m,strich*.3);
      if(l+m<Math.min(strich*1.15,duenn*1.6)){   // nicht an Kreuzungen, dort zieht der andere Strich zur Seite
        p=add(p,q,(l-m)/2);spur.push(p);
        if(spur.length>12){const s0=spur[Math.max(0,spur.length-80)],n=norm(sub(p,s0));if(dot(n,r)>.97&&dot(n,r0)>.985&&len(sub(p,s0))>strich){r=n;q=[-r[1],r[0]];}}}
      ende=p;lauf+=schritt;let n=add(p,r,schritt);
      if(!tinte(n)){
        // Dünne Schäfte: am Rand der Tinte leicht nachdrehen, solange der Strich in fast gleicher Richtung weiterläuft.
        const w=Math.atan2(r[1],r[0]);let b=[strich*1.5,0];if(id==='ob')for(let d=-14;d<=14;d++){const l=strahl(tinte,strich,add(p,r,-strich*.4),w+d*wz,strich*4,.04);if(l>b[0]+strich*.1&&Math.cos(w+d*wz)*r0[0]+Math.sin(w+d*wz)*r0[1]>.97)b=[l,d];}
        if(!b[1])break;r=[Math.cos(w+b[1]*wz),Math.sin(w+b[1]*wz)];q=[-r[1],r[0]];n=add(p,r,schritt);spur.length=0;if(!tinte(n))break;
      }
      p=n;
    }
    return {ende,lauf};
  }
  const keile=[],werte=[],zweifel=[];
  // Deckung: Rasterpunkte der Tinte, die im Kopf oder nahe dem Schaft eines Keils liegen.
  const alle=konturen.flat(),x0=Math.min(...alle.map(p=>p[0])),x1=Math.max(...alle.map(p=>p[0])),y0=Math.min(...alle.map(p=>p[1])),y1=Math.max(...alle.map(p=>p[1]));
  const proben=[],raster=Math.max(strich/3,(x1-x0+y1-y0)/220);
  for(let y=y0+raster/2;y<y1;y+=raster)for(let x=x0+raster/2;x<x1;x+=raster)if(tinte([x,y]))proben.push([x,y]);
  const trifft=([ax,ay,bx,by,h],p)=>{const r=norm([ax-bx,ay-by]),v=sub(p,[bx,by]),u=dot(v,r),q=Math.abs(v[0]*r[1]-v[1]*r[0]),l=len([ax-bx,ay-by]);
    // Winkelhaken (breiter als lang): Die Arme sind Bögen und reichen etwas über die Kopfkante hinaus.
    if(h>l*.9&&u>-l*.6&&u<l+strich&&q<(h+strich)*1.15&&q>=(l-u)*.35-strich)return true;
    return u>-strich*1.4&&u<l+strich&&(q<strich*1.1||q<(h+strich)*(1-u/(2.6*h))+strich*.4);};
  if(id==='ob'&&!vorlagen)keile.push(...keileOB(loecher,tinte,schaft,strich));
  else if(id==='ob'){
  const keilVon=t=>(t.v.haken?[...t.spitze,...t.kopf,t.halb]:[...schaft(add(t.ecke,t.r,strich*.4),t.r).ende,...t.kopf,t.halb]).map(Math.round),aus=new Map();
  for(const loch of loecher){
    const d=groesstesDreieck(loch);if(!d)continue;
    const g=Math.sqrt(Math.abs(flaeche(loch)));if(g<strich*.09||g>strich*(zahl?16:7))continue;
    const kanten=[0,1,2].map(i=>len(sub(d[i],d[(i+1)%3]))),fuell=Math.abs(flaeche(loch))/Math.abs(flaeche(d));
    if(Math.min(...kanten)/Math.max(...kanten)<.3||fuell>1.28)continue;   // Splitter zwischen Keilen
    const schmal=Math.min(...kanten)/Math.max(...kanten)<.42;
    // Große Zahlkeile (geš₂): Kopf oben, Schaft nach unten, ohne passende freistehende Vorlage.
    if(zahl&&g>strich*3){
      const u=d.reduce((a,b)=>b[1]<a[1]?b:a),[o,p]=d.filter(x=>x!==u),m=mitte(o,p);
      if(Math.abs(o[1]-p[1])<g*.2&&Math.abs(m[0]-u[0])<g*.2&&fuell<1.1){keile.push([...schaft(u,[0,-1]).ende,m[0],m[1]+strich*.6,Math.abs(o[0]-p[0])/2+strich*1.1].map(Math.round));continue;}
    }
    const t=vergleiche(loch,tinte,vorlagen,strich);
    const k=t&&keilVon(t),w=[t?+t.wert.toFixed(3):0,+(g/strich).toFixed(2),+fuell.toFixed(2)];
    if(t&&!schmal&&fuell<=1.1&&t.wert>=(fuell<=1?.965:.985)){werte.push([keile.length,...w]);aus.set(loch,k);keile.push(k);continue;}
    if(t&&t.wert>=.92)zweifel.push([t.wert,k,w,loch]);
    // Kein passender freistehender Kopf: Regel mit Schaft und Hörnern, aber nur für echte kleine Dreiecke.
    else if(fuell>.5&&fuell<1.12)for(const e of keileOB([loch],tinte,schaft,strich))zweifel.push([.9,e,w,loch]);
    // Großer Kopf mit eingezogenen Seiten: Der Schaft beginnt an der Ecke mit dem längsten Strich, Kopfkante zwischen den anderen.
    if(g>strich*2.2&&g<strich*5&&fuell>.5&&fuell<.9)for(let i=0;i<3;i++){
      const a=d[i],b=d[(i+1)%3],c=d[(i+2)%3],m=mitte(b,c),s=schaft(add(a,norm(sub(a,m)),strich*.4),norm(sub(a,m))),w0=Math.atan2(a[1]-m[1],a[0]-m[0])/wz;
      if(s.lauf>strich*3&&!(w0>78)&&Math.min(...[b,c].map(e=>len(sub(a,e))))/Math.max(...[b,c].map(e=>len(sub(a,e))))>.7)zweifel.push([.85,[...s.ende,...m,len(sub(b,c))/2+strich].map(Math.round),w,loch]);
    }
  }
  // Zweifelsfälle zählen nur, wenn sie Tinte erklären, die sonst zu keinem Keil gehört.
  let offen=proben.filter(p=>!keile.some(k=>trifft(k,p)));
  for(const [,k,w,loch] of zweifel.sort((a,b)=>b[0]-a[0])){
    const neu=offen.filter(p=>trifft(k,p)).length,ganz=proben.filter(p=>trifft(k,p)).length;
    if(neu<ganz*(w[0]>.96?.22:.3))continue;
    werte.push([keile.length,...w]);aus.set(loch,k);keile.push(k);offen=offen.filter(p=>!trifft(k,p));
  }
  // Gedrehte Zeichen: Bleibt viel Tinte übrig, je Loch auch die unüblichen Richtungen versuchen und behalten, was deutlich mehr erklärt.
  if(offen.length>proben.length*.004)for(const loch of loecher){
    const d=groesstesDreieck(loch),g=Math.sqrt(Math.abs(flaeche(loch)));if(!d||g<strich*.09||g>strich*7||Math.abs(flaeche(loch))/Math.abs(flaeche(d))>1.28)continue;
    const alt=aus.get(loch),rest=keile.filter(k=>k!==alt),frei=proben.filter(p=>!rest.some(k=>trifft(k,p))),vorher=alt?frei.filter(p=>trifft(alt,p)).length:0;let best=[Math.max(vorher*1.25,vorher+proben.length*.005),null];
    if(frei.length<=best[0])continue;
    for(const t of vergleiche(loch,tinte,vorlagen,strich,true)){if(t.wert<.95)continue;const k=keilVon(t),neu=frei.filter(p=>trifft(k,p)).length;if(neu>best[0]&&neu>.3*proben.filter(p=>trifft(k,p)).length)best=[neu,k];}
    if(best[1]){if(alt)keile[keile.indexOf(alt)]=best[1];else keile.push(best[1]);aus.set(loch,best[1]);}
  }
  }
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
  // Von Hand: geš'u (𒐞–𒐢) ist je ein senkrechter Keil mit einem Winkelhaken quer über dem Schaft. Der Schaft teilt das Loch
  // des Winkelhakens, deshalb wird er hier im gemessenen Verhältnis zum senkrechten Keil gesetzt.
  if(id==='ob'&&code>=0x1241e&&code<=0x12422){
    const senkrecht=keile.filter(k=>Math.abs(k[0]-k[2])<k[4]*.2&&k[3]>k[1]);
    keile.length=werte.length=0;
    for(const k of senkrecht){const l=k[3]-k[1];keile.push(k,[k[2]-.127*l,k[3]-.526*l,k[2]+.325*l,k[3]-.503*l,.485*l].map(Math.round));}
  }
  if(id==='ob'&&vorlagen){
    for(const [falsch,richtig] of VON_HAND.ersetzen){const i=keile.findIndex(k=>k.every((v,j)=>Math.abs(v-falsch[j])<=12));if(i>=0)keile[i]=richtig;}
    const e=VON_HAND.ergaenzen[code];if(e)keile.push(...e);
    const f=VON_HAND.weg[code];if(f)keile.splice(0,keile.length,...keile.filter(k=>!f.some(w=>k.every((v,j)=>v===w[j]))));
  }
  const n=proben.length,ja=proben.filter(p=>keile.some(k=>trifft(k,p))).length;
  return {keile,werte,deckung:n?ja/n:0,rahmen:[x0,y0,x1,y1]};
}
// Erste, einfache Regel für CuneiformOB. Sie benennt die Kopfvorlagen und springt ein, wo keine Vorlage passt.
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
// Zweiter Schritt für CuneiformOB: Köpfe mit freistehenden Keilen vergleichen.
// Freistehende Keile (eigener Umriss mit genau einem Loch) liefern Kopfvorlagen. Verschmelzen kommt in dieser Schrift
// nur Fläche hinzu, also muss die Kopfvorlage in der richtigen Lage ganz in der Zeichenfläche liegen.
const wz=Math.PI/180;
function rahmenVon(loch){const f=Math.abs(flaeche(loch));let x=0,y=0,a=0;loch.forEach((p,i)=>{const q=loch[(i+1)%loch.length],k=p[0]*q[1]-q[0]*p[1];a+=k;x+=(p[0]+q[0])*k;y+=(p[1]+q[1])*k;});return {z:[x/3/a,y/3/a],g:Math.sqrt(f)};}
export function kopfVorlage(loch,rand,keil,strich){
  const {z,g}=rahmenVon(loch),[ax,ay,bx,by,h]=keil,w=Math.atan2(ay-by,ax-bx),c=Math.cos(w),s=Math.sin(w);
  const lok=p=>{const x=(p[0]-z[0])/g,y=(p[1]-z[1])/g;return [x*c+y*s,-x*s+y*c];};
  const R=rand.map(lok),L=loch.map(lok),punkte=[],leer=[],haken=h>Math.hypot(ax-bx,ay-by)*.9;
  const hu=Math.max(...R.map(p=>Math.abs(p[1])))+.1,hinten=Math.min(...R.map(p=>p[0]))-.1,vorn=haken?Math.max(...R.map(p=>p[0]))+.1:Math.max(...L.map(p=>p[0]))+Math.max(1,.9*strich/g);
  const d=.09*Math.max(1,hu/1.5),e=.13*strich/g,nahe=(k,p,r)=>k.some((a,i)=>{const b=k[(i+1)%k.length],u=sub(b,a),l=dot(u,u),t=l?Math.max(0,Math.min(1,dot(sub(p,a),u)/l)):0;return len(sub(p,add(a,u,t)))<r;});
  for(let x=hinten;x<=vorn;x+=d)for(let y=-hu;y<=hu;y+=d){const p=[x,y];
    if(inKontur(L,p)){if(!nahe(L,p,e*.6))leer.push(p);}else if(inKontur(R,p)&&!nahe(R,p,e)&&!nahe(L,p,e))punkte.push(p);}
  const [kx,ky]=lok([bx,by]),[sx,sy]=lok([ax,ay]),duenn=(l,n)=>l.length<=n?l:l.filter((_,i)=>Math.floor(i*n/l.length)!==Math.floor((i-1)*n/l.length));
  return {g,w,punkte:duenn(punkte,130),leer:duenn(leer,30),kopf:[kx,ky,h/g],spitze:[sx,sy],haken};
}
// Strichlänge ab p in Richtung w, der Strich muss mindestens 2·breit Strichbreiten breit sein.
function strahl(tinte,strich,p,w,max,breit=.2){
  const r=[Math.cos(w),Math.sin(w)],q=[-r[1]*strich*breit,r[0]*strich*breit],schritt=strich/8;let t=schritt;
  while(t<max){const x=add(p,r,t);if(t>strich*.4&&(!tinte(x)||!tinte(add(x,q))||!tinte(add(x,q,-1))))break;t+=schritt;}return t;   // direkt an der Lochecke wird nicht geprüft, sie kann schief sein
}
function vergleiche(loch,tinte,vorlagen,strich,frei){ // frei: alle Lagen in jeder Richtung zurückgeben, nicht nur die beste übliche
  const {z,g}=rahmenVon(loch),d=groesstesDreieck(loch),fast=[];let best=null;
  const wert=(v,w)=>{const c=Math.cos(w)*g,s=Math.sin(w)*g,an=p=>tinte([z[0]+p[0]*c-p[1]*s,z[1]+p[0]*s+p[1]*c]);let a=0,b=0;for(const p of v.punkte)a+=an(p);for(const p of v.leer)b+=!an(p);return .75*a/v.punkte.length+.25*b/Math.max(1,v.leer.length);};
  // Je Ecke des Lochs und je Art (Keil, Winkelhaken) die beste Vorlage.
  for(let i=0;i<3;i++)for(const haken of [false,true]){
    const a=d[i],b=d[(i+1)%3],c=d[(i+2)%3],m=mitte(b,c),w0=Math.atan2(a[1]-m[1],a[0]-m[0]),gr=((w0/wz+540)%360)-180;
    // Kreuzen sich zwei Schäfte in der Spitze, ist das Loch nur das Feld dahinter, kein Winkelhaken.
    if(haken&&[b,c].every(e=>{const r=norm(sub(a,e));return strahl(tinte,strich,add(a,r,strich*.6),Math.atan2(r[1],r[0]),strich*4,.05)>strich*2.6;}))continue;
    if(!frei&&(haken?Math.abs(gr)<140:(gr>78||gr<-160)))continue;
    let e=null;
    for(const v of vorlagen){if(v.haken!==haken)continue;const q=Math.abs(Math.log(v.g/g));if(q>.5)continue;
      for(const dw of [0,-7,7,-14,14]){const x=wert(v,w0+dw*wz)-q*.03-Math.abs(dw)*.001;if(!e||x>e.wert)e={wert:x,v,w:w0+dw*wz};}}
    if(!e)continue;
    const la=len(sub(a,b)),lb=len(sub(a,c)),gleich=1-Math.abs(la-lb)/Math.max(la,lb);
    // Schaftrichtung: längster gerader Strich ab der Ecke, kleine Abweichungen von der Kopfachse bevorzugt.
    let lauf=[0,e.w];const weit=strich*3+g*5;
    if(!haken)for(const breit of [.22,.07])for(let dw=0;dw<=34;dw+=1)for(const v of dw?[-1,1]:[1]){const w=w0+v*dw*wz,l=strahl(tinte,strich,a,w,weit,breit)-dw*strich*.03-Math.max(0,dw-18)*strich*.08;if(l>lauf[0]+strich*(breit<.1&&lauf[0]>strich+g?1.2:.15))lauf=[l,w];}
    fast.push({...e,haken,ecke:a,w1:lauf[1],gesamt:e.wert+gleich*.06+(!haken&&(Math.abs(gr)<14||Math.abs(gr+90)<14)?.03:0)-(!haken&&(gr>58||gr<-125)?.05:0)+(haken?.06:.12*Math.min(1,lauf[0]/weit))});
  }
  const fertig=e=>{const c=Math.cos(e.w)*g,s=Math.sin(e.w)*g,ab=p=>[z[0]+p[0]*c-p[1]*s,z[1]+p[0]*s+p[1]*c];return {...e,kopf:ab(e.v.kopf),halb:e.v.kopf[2]*g,spitze:ab(e.v.spitze),r:[Math.cos(e.w1),Math.sin(e.w1)]};};
  if(frei)return fast.map(fertig);
  for(const e of fast)if(!best||e.gesamt>best.gesamt)best=e;
  return best&&fertig(best);
}
function inKontur(k,p){let w=false;for(let i=0;i<k.length;i++){const a=k[i],b=k[(i+1)%k.length];if((a[1]>p[1])!==(b[1]>p[1])&&a[0]+(p[1]-a[1])/(b[1]-a[1])*(b[0]-a[0])>p[0])w=!w;}return w;}
// Korrekturen von Hand für häufige Zeichen in CuneiformOB, abgelesen am Umriss. Je Keil: Spitze x, y, Kopfmitte x, y, halbe Kopfbreite.
const VON_HAND={
  ersetzen:[ // KA und alle Zeichen, die KA enthalten
    [[380,507,300,1090,157],[1104,1527,235,974,158]],    // obere Schräge zum Senkrechten hin
    [[830,1136,993,1238,203],[1186,1025,842,1217,145]]], // oberster der vier kleinen Schrägkeile
  ergaenzen:{
    0x120b5:[[1617,266,337,266,150]],   // GA: fünfter Waagerechter, Kopf ohne Loch
    0x12055:[[985,1079,345,1082,80]],   // DA: zweiter der fünf kleinen Waagerechten
    0x12156:[[786,888,1170,830,440]],   // IŠ: Winkelhaken hinter dem Senkrechten
    0x12337:[[225,-240,225,690,150]]},  // URU: kleiner Senkrechter links, Loch angeschnitten
  weg:{0x122fb:[[1144,1360,795,1208,83]]}}; // TAR: Lücke zwischen zwei Köpfen
export const SCHRIFTEN={na:['CuneiformNA.ttf',40],ob:['CuneiformOB.ttf',92]};
// Alle freistehenden Keile der Schrift, je Größe und Form höchstens einige.
export function kopfVorlagen(f,strich){
  const aus=[],zahl=new Map();
  for(const [c,gl] of f.cmap){
    if(c<0x12000||c>0x1254f)continue;const ks=f.konturen(gl);if(!ks.length)continue;
    const sg=Math.sign(flaeche(ks.reduce((a,b)=>Math.abs(flaeche(b))>Math.abs(flaeche(a))?b:a)));
    for(const r of ks.filter(k=>Math.sign(flaeche(k))===sg)){
      const innen=ks.filter(k=>k!==r&&inKontur(r,k[0]));if(innen.length!==1)continue;
      const g=Math.sqrt(Math.abs(flaeche(innen[0])))/strich,schluessel=Math.round(Math.log(g)*6);
      const e=keileAus([r,innen[0]],strich,'ob').keile;if(e.length!==1||g<.25||g>5.5)continue;
      const v=kopfVorlage(innen[0],r,e[0],strich),s2=schluessel+(v.haken?'h':'k')+Math.round(v.kopf[2]*3);
      if((zahl.get(s2)||0)>=2||v.punkte.length<(v.haken?60:75)||(!v.haken&&Math.abs(v.w)>160*wz))continue;zahl.set(s2,(zahl.get(s2)||0)+1);aus.push(v,{...v,punkte:v.punkte.map(p=>[p[0],-p[1]]),leer:v.leer.map(p=>[p[0],-p[1]]),kopf:[v.kopf[0],-v.kopf[1],v.kopf[2]],spitze:[v.spitze[0],-v.spitze[1]]});   // auch gespiegelt
    }
  }
  return aus;
}
export function ableiten(id){
  const [datei,strich]=SCHRIFTEN[id],f=liesSchrift(join(schriften,datei)),aus=new Map(),vorlagen=id==='ob'?kopfVorlagen(f,strich):null;
  for(const [c,g] of f.cmap){if(c<0x12000||c>0x1254f)continue;const k=f.konturen(g);if(k.length)aus.set(c,{...keileAus(k,strich,id,vorlagen,c),konturen:k,breite:f.breite(g)});}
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
  writeFileSync(join(hier,'../web/atf/keildaten.js'),"'use strict';\n// Keile je Zeichen, erzeugt mit tools/keildaten.mjs aus den Umrissen von CuneiformNA (Copyright 2008 Steve Tinney) und CuneiformOB (Copyright 2009 Steve Tinney), beide SIL OFL 1.1.\n// Abgeleitete Daten, ebenfalls unter der SIL OFL 1.1. z: Zeichen → [Deckung in %, Breite, je Keil: Spitze x, y, Kopfmitte x, y, halbe Kopfbreite].\nconst Keildaten="+JSON.stringify(daten)+";\n");
}
