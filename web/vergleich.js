'use strict';
// Rückmeldung zum Schreiben: Welche Keile der Vorlage hat die eigene Schrift getroffen?
// Beide Seiten als Dreiecke in denselben Koordinaten (mm auf der Tafel, y nach oben):
// {stellung:'a'|'s'|'d'|'f'|'e', punkte:[Kopfecke, Kopfecke, Spitze]}.
// Ein Keil passt, wenn ein geschriebener Keil derselben Stellung mit seiner Mitte nahe genug liegt:
// näher als `toleranz` × Länge des Vorlagenkeils. Liegt dort nur ein Keil anderer Stellung, zählt er als
// „andere Stellung“. Ist der Keil dort deutlich kürzer oder länger als die Vorlage (Verhältnis außerhalb von
// `laengen`), zählt er als „andere Länge“. Jeder geschriebene Keil zählt höchstens einmal.
function keilVergleich(vorlage,geschrieben,{toleranz=.5,laengen=[.6,1.7]}={}){
  const mitte=p=>[(p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3];
  const laenge=p=>Math.hypot((p[0][0]+p[1][0])/2-p[2][0],(p[0][1]+p[1][1])/2-p[2][1]);
  const paare=[];
  vorlage.forEach((v,i)=>{
    const m=mitte(v.punkte),l=Math.max(laenge(v.punkte),1e-9);
    geschrieben.forEach((g,j)=>{
      const n=mitte(g.punkte),d=Math.hypot(m[0]-n[0],m[1]-n[1])/l;
      if(d<toleranz)paare.push({i,j,d,gleich:v.stellung===g.stellung,verhaeltnis:laenge(g.punkte)/l});
    });
  });
  // Zuerst gleiche Stellung, dann nach Abstand.
  paare.sort((p,q)=>(q.gleich-p.gleich)||(p.d-q.d));
  const vergeben=new Set(),benutzt=new Set(),passend=[],andereLaenge=[],andereStellung=[];
  for(const p of paare){
    if(vergeben.has(p.i)||benutzt.has(p.j))continue;
    vergeben.add(p.i);benutzt.add(p.j);
    if(!p.gleich)andereStellung.push({vorlage:p.i,geschrieben:p.j});
    else if(p.verhaeltnis<laengen[0]||p.verhaeltnis>laengen[1])andereLaenge.push({vorlage:p.i,geschrieben:p.j,kurz:p.verhaeltnis<1});
    else passend.push({vorlage:p.i,geschrieben:p.j});
  }
  const fehlend=vorlage.map((_,i)=>i).filter(i=>!vergeben.has(i));
  const ueberzaehlig=geschrieben.map((_,j)=>j).filter(j=>!benutzt.has(j));
  return {passend,andereLaenge,andereStellung,fehlend,ueberzaehlig};
}
// Vorlage über die eigene Schrift legen: gesucht sind ein Maßstab (faktor) und eine Verschiebung (x, y), mit denen
// möglichst viele Keile gleicher Stellung zusammenfallen. Jeweils zwei weit entfernte Vorlagenkeile und zwei eigene
// Keile derselben Stellungen geben einen Versuch vor, der beste wird ausgeglichen. Gedreht wird nicht.
// Beide Seiten wie bei keilVergleich, die Vorlage um den Nullpunkt. null, wenn weniger als zwei Keile zusammenpassen.
function keilAusrichtung(vorlage,geschrieben,{faktor:[klein,gross]=[.1,2.5],versuche=3000}={}){
  const kurz=liste=>liste.map(({stellung,punkte:p})=>({stellung,x:(p[0][0]+p[1][0]+p[2][0])/3,y:(p[0][1]+p[1][1]+p[2][1])/3,
    l:Math.max(1e-9,Math.hypot((p[0][0]+p[1][0])/2-p[2][0],(p[0][1]+p[1][1])/2-p[2][1]))}));
  const V=kurz(vorlage),G=kurz(geschrieben);
  if(V.length<2||G.length<2)return null;
  const je={};for(const g of G)(je[g.stellung]??=[]).push(g);
  // Güte: Treffer zählen, bei gleicher Zahl der kleinere Abstand. Jeder eigene Keil zählt höchstens einmal.
  function treffer(f,x,y){
    const paare=[],benutzt=new Set();let guete=0;
    for(const v of V){
      let best=null,d=.35;
      for(const g of je[v.stellung]??[]){
        if(benutzt.has(g))continue;
        const e=Math.hypot(v.x*f+x-g.x,v.y*f+y-g.y)/(v.l*f);if(e<d){d=e;best=g;}
      }
      // Auch die Keillänge muss zum Maßstab passen, sonst gewinnt eine winzige Vorlage auf einer dichten Tafel.
      if(best){benutzt.add(best);paare.push([v,best]);guete+=1-d-.3*Math.min(1,Math.abs(Math.log(best.l/(v.l*f))));}
    }
    return {f,x,y,paare,guete};
  }
  const paareV=[];
  for(let i=0;i<V.length;i++)for(let j=0;j<V.length;j++)if(i!==j)paareV.push([V[i],V[j],Math.hypot(V[i].x-V[j].x,V[i].y-V[j].y)]);
  paareV.sort((a,b)=>b[2]-a[2]);
  const ansaetze=[],auswahl=[...paareV.slice(0,12),...paareV.slice(12).filter((_,i,alle)=>i%Math.max(1,Math.ceil(alle.length/24))===0)];
  for(const [a,b,weit] of auswahl)if(weit>1e-6)for(const c of je[a.stellung]??[])for(const d of je[b.stellung]??[]){
    if(c===d)continue;
    const ux=b.x-a.x,uy=b.y-a.y,wx=d.x-c.x,wy=d.y-c.y,f=(ux*wx+uy*wy)/(weit*weit);
    if(f<klein||f>gross||Math.abs(ux*wy-uy*wx)>.17*f*weit*weit)continue;
    const abweichung=Math.abs(Math.log(c.l/(a.l*f)))+Math.abs(Math.log(d.l/(b.l*f)));
    ansaetze.push([abweichung,f,(c.x+d.x-f*(a.x+b.x))/2,(c.y+d.y-f*(a.y+b.y))/2]);
  }
  ansaetze.sort((a,b)=>a[0]-b[0]);
  let best=null;
  for(const [,f,x,y] of ansaetze.slice(0,versuche)){const t=treffer(f,x,y);if(!best||t.guete>best.guete)best=t;}
  if(!best||best.paare.length<2)return null;
  // Ausgleich über alle Paare, kleinste Quadrate.
  for(let lauf=0;lauf<4;lauf++){
    const n=best.paare.length,m=k=>best.paare.reduce((s,p)=>s+k(p),0)/n;
    const vx=m(p=>p[0].x),vy=m(p=>p[0].y),gx=m(p=>p[1].x),gy=m(p=>p[1].y);
    const nenner=m(([v])=>(v.x-vx)**2+(v.y-vy)**2);if(nenner<1e-9)break;
    const f=Math.min(gross,Math.max(klein,m(([v,g])=>(v.x-vx)*(g.x-gx)+(v.y-vy)*(g.y-gy))/nenner));
    const t=treffer(f,gx-f*vx,gy-f*vy);if(t.guete<=best.guete)break;best=t;
  }
  return {faktor:best.f,x:best.x,y:best.y,treffer:best.paare.length};
}
// Kurzer Satz für die Statuszeile.
function vergleichText(e,anzahl){
  const keile=n=>n===1?'1 Keil':n+' Keile';
  const teile=[keile(e.passend.length)+' von '+anzahl+' '+(e.passend.length===1?'passt':'passen')+'.'];
  if(e.fehlend.length)teile.push((e.fehlend.length===1?'Es fehlt ':'Es fehlen ')+keile(e.fehlend.length)+' (rot umrandet).');
  const kurz=e.andereLaenge.filter(p=>p.kurz).length,lang=e.andereLaenge.length-kurz;
  if(kurz)teile.push(keile(kurz)+' zu kurz (blau): tiefer drücken oder den Griffel mit dem Mausrad flacher stellen.');
  if(lang)teile.push(keile(lang)+' zu lang (blau): weniger tief drücken oder den Griffel mit dem Mausrad steiler stellen.');
  if(e.andereStellung.length)teile.push(keile(e.andereStellung.length)+' an der richtigen Stelle, aber mit anderer Griffelstellung (orange).');
  if(e.ueberzaehlig.length)teile.push(keile(e.ueberzaehlig.length)+' ohne Gegenstück in der Vorlage (violett).');
  return teile.join(' ');
}
if(typeof module!=='undefined')module.exports={keilVergleich,keilAusrichtung,vergleichText};
