'use strict';
// Griffelform der Live-Abdrücke (#34, aus der Studie #35, .scratch/echtzeit-ton/kerne/griffel.js). Einheiten: mm.
// Wie in vergleich/ton.cpp: dreieckiger Schilfgriffel, Kante nach unten, Seitenflächen 45° (Höhe = Halbbreite),
// Endfläche senkrecht zur Griffelachse. Die Spitze liegt am Aktionspunkt, die Achse zeigt in Richtung der Drehung.
// Aktion: [key, cx, cy, winkel] in Feldzellen der Tafel (Schritt 0,025 mm), winkel = Neigung gegen die Tafel in Grad.
//
// Jede Griffelkennung (a, s, d der Keilgruppe und die Größen der Haustierübung) ist eine Haltung aus
// Drehung in der Tafelebene, Tiefe und Grundwinkel. Die Größen der Haustierübung (#40) werden hier aus der
// gemessenen sichtbaren Länge und Kopfbreite abgeleitet, siehe ableiten().
function griffelFabrik(lesson){
  const schritt=.025;
  // Wheel-Bereich aus der Studie. Grundwinkel außerhalb erweitern den Bereich ihrer Haltung.
  const bereich=[6,60];
  // Sichtbar ist ein Abdruck, wo er tiefer als schwelle in der Tafel liegt (wie die Umrissvorschau der Stempel).
  // Der Grund federt im Höhenfeld um rueck der Eindrucktiefe zurück (Hoehenfeld.standard.rueck).
  const schwelle=.02,rueck=.08;
  // Drehung wie templatePoses in web/schreiben.js, Tiefe und Grundwinkel wie vergleich/versuch.json und gruppe/Messung.json.
  const posen={a:{name:'waagerecht',drehung:-3.2,tiefe:.85,winkel:11},
               s:{name:'senkrecht',drehung:-93.2,tiefe:.85,winkel:11},
               d:{name:'Winkelhaken',drehung:-161,tiefe:.65,winkel:43}};
  // Auf leerer Tafel ist der sichtbare Abdruck ein Dreieck: Kopf (Endfläche) mit der Breite 2·T/cos(w) bei
  // u = −T·tan(w), Spitze bei u = T/tan(w). T ist die sichtbare Tiefe, also Tiefe − schwelle/(1 − rueck).
  // Länge L = T/(sin w · cos w), Kopfbreite B = 2·T/cos w, also B/L = 2·sin w. Der Grundwinkel wird auf ganze
  // Grad gerundet (Aktionen speichern ganzzahlige Winkel), die Tiefe danach so gewählt, dass Länge und Breite
  // gleich weit (im geometrischen Mittel) vom Ziel abweichen.
  function ableiten(laenge,breite){
    const roh=Math.asin(Math.min(.95,breite/(2*laenge)))*180/Math.PI;
    const winkel=Math.max(1,Math.round(roh)),a=winkel*Math.PI/180;
    const sichtbar=Math.sqrt(laenge*Math.sin(a)*Math.cos(a)*breite*Math.cos(a)/2);
    return {winkel,tiefe:+(sichtbar+schwelle/(1-rueck)).toFixed(4)};
  }
  if(lesson)for(const [id,t] of Object.entries(lesson.types))
    posen[id]={name:t.label,drehung:-t.angle,...ableiten(t.length/lesson.pxPerMm,t.width/lesson.pxPerMm)};
  const grundwinkel=key=>posen[key].winkel;
  const bereichFuer=key=>[Math.min(bereich[0],posen[key].winkel),Math.max(bereich[1],posen[key].winkel)];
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
  // Sichtbares Dreieck auf leerer Tafel in mm relativ zur Spitze: Kopfecken und Spitze, x nach rechts, y nach oben.
  function umriss(key,winkel){
    const p=posen[key],r=p.drehung*Math.PI/180,a=winkel*Math.PI/180,t=p.tiefe-schwelle/(1-rueck);
    const punkt=(u,v)=>[u*Math.cos(r)-v*Math.sin(r),u*Math.sin(r)+v*Math.cos(r)];
    return [punkt(-t*Math.tan(a),t/Math.cos(a)),punkt(-t*Math.tan(a),-t/Math.cos(a)),punkt(t/Math.tan(a),0)];
  }
  // Derselbe Umriss als SVG-Pfad wie preparePose().path (y nach unten).
  function pfad(key,winkel){
    return 'M'+umriss(key,winkel).map(([x,y])=>x.toFixed(4)+' '+(-y).toFixed(4)).join(' L')+' Z';
  }
  return {schritt,bereich,schwelle,posen,grundwinkel,bereichFuer,ableiten,form,umriss,pfad};
}
var Griffel=griffelFabrik(typeof sheepLesson!=='undefined'?sheepLesson:null);
if(typeof module!=='undefined')module.exports=Griffel;
