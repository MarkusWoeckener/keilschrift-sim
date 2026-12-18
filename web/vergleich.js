'use strict';
// Rückmeldung zum Schreiben: Welche Keile der Vorlage hat die eigene Schrift getroffen?
// Beide Seiten als Dreiecke in denselben Koordinaten (mm auf der Tafel, y nach oben):
// {stellung:'a'|'s'|'d'|'f'|'e', punkte:[Kopfecke, Kopfecke, Spitze]}.
// Ein Keil passt, wenn ein geschriebener Keil derselben Stellung mit seiner Mitte nahe genug liegt:
// näher als `toleranz` × Länge des Vorlagenkeils. Liegt dort nur ein Keil anderer Stellung, zählt er als
// „andere Stellung“. Jeder geschriebene Keil zählt höchstens einmal.
function keilVergleich(vorlage,geschrieben,{toleranz=.5}={}){
  const mitte=p=>[(p[0][0]+p[1][0]+p[2][0])/3,(p[0][1]+p[1][1]+p[2][1])/3];
  const laenge=p=>Math.hypot((p[0][0]+p[1][0])/2-p[2][0],(p[0][1]+p[1][1])/2-p[2][1]);
  const paare=[];
  vorlage.forEach((v,i)=>{
    const m=mitte(v.punkte),l=Math.max(laenge(v.punkte),1e-9);
    geschrieben.forEach((g,j)=>{
      const n=mitte(g.punkte),d=Math.hypot(m[0]-n[0],m[1]-n[1])/l;
      if(d<toleranz)paare.push({i,j,d,gleich:v.stellung===g.stellung});
    });
  });
  // Zuerst gleiche Stellung, dann nach Abstand.
  paare.sort((p,q)=>(q.gleich-p.gleich)||(p.d-q.d));
  const vergeben=new Set(),benutzt=new Set(),passend=[],andereStellung=[];
  for(const p of paare){
    if(vergeben.has(p.i)||benutzt.has(p.j))continue;
    vergeben.add(p.i);benutzt.add(p.j);
    (p.gleich?passend:andereStellung).push({vorlage:p.i,geschrieben:p.j});
  }
  const fehlend=vorlage.map((_,i)=>i).filter(i=>!vergeben.has(i));
  const ueberzaehlig=geschrieben.map((_,j)=>j).filter(j=>!benutzt.has(j));
  return {passend,andereStellung,fehlend,ueberzaehlig};
}
// Kurzer Satz für die Statuszeile.
function vergleichText(e,anzahl){
  const keile=n=>n===1?'1 Keil':n+' Keile';
  const teile=[keile(e.passend.length)+' von '+anzahl+' '+(e.passend.length===1?'passt':'passen')+'.'];
  if(e.fehlend.length)teile.push((e.fehlend.length===1?'Es fehlt ':'Es fehlen ')+keile(e.fehlend.length)+' (rot umrandet).');
  if(e.andereStellung.length)teile.push(keile(e.andereStellung.length)+' an der richtigen Stelle, aber mit anderer Griffelstellung (orange).');
  if(e.ueberzaehlig.length)teile.push(keile(e.ueberzaehlig.length)+' ohne Gegenstück in der Vorlage.');
  return teile.join(' ');
}
if(typeof module!=='undefined')module.exports={keilVergleich,vergleichText};
