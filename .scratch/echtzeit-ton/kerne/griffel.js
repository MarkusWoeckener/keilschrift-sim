'use strict';
// Gemeinsame Griffelform aller Kandidaten (#35). Einheiten: mm.
// Wie in vergleich/ton.cpp: dreieckiger Schilfgriffel, Kante nach unten, Seitenflächen 45° (Höhe = Halbbreite),
// Endfläche senkrecht zur Griffelachse. Die Spitze liegt am Aktionspunkt, die Achse zeigt in Richtung der Drehung.
// Aktion: [key, cx, cy, winkel] in Feldzellen der Tafel (Schritt 0,025 mm), winkel = Neigung in Grad.
function griffelFabrik(){
  const schritt=.025;
  // Drehung wie templatePoses in web/schreiben.js, Tiefe und Grundwinkel wie vergleich/versuch.json und gruppe/Messung.json.
  const posen={a:{name:'waagerecht',drehung:-3.2,tiefe:.85,winkel:11},
               s:{name:'senkrecht',drehung:-93.2,tiefe:.85,winkel:11},
               d:{name:'Winkelhaken',drehung:-161,tiefe:.65,winkel:43}};
  const bereich=[6,60];
  // Unterfläche des Griffels relativ zur Spitze: z = zSpitze + max(-u/tan, tan*u + |v|/cos).
  function form([key,cx,cy,winkel],tiefe=posen[key].tiefe){
    const r=posen[key].drehung*Math.PI/180,a=winkel*Math.PI/180;
    const rise=Math.tan(a),side=1/Math.cos(a),cos=Math.cos(r),sin=Math.sin(r);
    return {key,cx,cy,winkel,tiefe,rise,side,cos,sin,
      // Höhe der Griffelunterseite über dem Feldpunkt (dx,dy in mm vom Aktionspunkt), Spitze bei zTip.
      unterseite(dx,dy,zTip){
        const u=dx*cos+dy*sin,v=-dx*sin+dy*cos;
        return zTip+Math.max(-u/rise,rise*u+Math.abs(v)*side);
      },
      // Achsparalleler Rahmen in mm um alle Punkte, an denen der Griffel tiefer als hoch reicht.
      rahmen(hoch,zTip){
        const t=hoch-zTip,uMin=-t*rise,uMax=t/rise,vMax=t/side;
        const xs=[],ys=[];
        for(const [u,v] of [[uMin,-vMax],[uMin,vMax],[0,-vMax],[0,vMax],[uMax,0]]){xs.push(u*cos-v*sin);ys.push(u*sin+v*cos);}
        return [Math.min(...xs),Math.max(...xs),Math.min(...ys),Math.max(...ys)];
      }};
  }
  return {schritt,posen,bereich,form};
}
var Griffel=griffelFabrik();
if(typeof module!=='undefined')module.exports=Griffel;
