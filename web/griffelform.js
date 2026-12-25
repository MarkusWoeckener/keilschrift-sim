'use strict';
// Der Griffel der App (#43): ein dreieckiger Schilfgriffel für alle Vorlagen. Einheiten: mm.
// Form wie in der Studie #35: Kante nach unten, Seitenflächen 45° (Höhe = Halbbreite), Endfläche senkrecht zur
// Griffelachse. Die Spitze liegt am Aktionspunkt, die Achse zeigt in Richtung der Drehung.
// Aktion: [key, cx, cy, winkel] in Feldzellen der Tafel (Schritt 0,025 mm), winkel = Neigung gegen die Tafel in Grad.
//
// Der Griffel hat fünf Stellungen (Drehung in der Tafelebene und Grundwinkel). Jede Stellung bietet einige
// Eindrucktiefen als Presets, die Länge des Keils folgt aus dem Griffelwinkel (Mausrad). Eine Griffelkennung ist
// Stellung + Nummer der Tiefe, z. B. a2 = waagerecht, zweite Tiefe. Weitere Griffelmodelle (andere Zeiten oder
// Regionen) wären ein weiterer solcher Datensatz.
function griffelFabrik(){
  const schritt=.025;
  // Wheel-Bereich. 3° erlaubt die sehr flachen Keile früherer Haustier-Tafeln (4°).
  const bereich=[3,60];
  // Sichtbar ist ein Abdruck, wo er tiefer als schwelle in der Tafel liegt.
  // Der Grund federt im Höhenfeld um rueck der Eindrucktiefe zurück (Hoehenfeld.standard.rueck).
  const schwelle=.02,rueck=.08;
  const keiltiefen=[['flach',.2],['mittel',.35],['tief',.55]];
  const stellungen={
    a:{name:'waagerecht',drehung:-3,winkel:11,tiefen:keiltiefen},
    s:{name:'senkrecht',drehung:-93,winkel:11,tiefen:keiltiefen},
    d:{name:'Winkelhaken',drehung:-161,winkel:43,tiefen:[['flach',.35],['mittel',.5],['tief',.65]]},
    f:{name:'rechts abwärts',drehung:-34,winkel:11,tiefen:keiltiefen},
    e:{name:'rechts aufwärts',drehung:32,winkel:11,tiefen:keiltiefen}
  };
  const posen={};
  for(const [stellung,s] of Object.entries(stellungen))s.tiefen.forEach(([name,tiefe],i)=>{
    posen[stellung+(i+1)]={stellung,name,drehung:s.drehung,tiefe,winkel:s.winkel};
  });
  // Kennungen früherer Fassungen: Vorlagengrößen von N5147 (a, s, d) und Größen der Haustierübung. Sie zeigen auf
  // die nächstliegende Tiefe ihrer Stellung, mit ihrem damaligen Grundwinkel für Abdrücke ohne gespeicherten Winkel.
  const frueher={a:['a3',11],s:['s3',11],d:['d3',43],
    aK:['a1',6],aM:['a1',8],aL:['a1',4],sK:['s1',18],sL:['s2',12],dK:['d1',43],
    fK:['f2',32],fM:['f2',11],fL:['f2',9],eM:['e1',14]};
  const kennungen=[...Object.keys(posen),...Object.keys(frueher)];
  const grundwinkel=key=>posen[key]?.winkel??frueher[key][1];
  // Aktion früherer Fassungen auf den heutigen Griffel abbilden. Fehlende Winkel bekommen den damaligen Grundwinkel.
  function aufloesen([key,cx,cy,winkel]){
    const alt=frueher[key];
    return alt?[alt[0],cx,cy,winkel??alt[1]]:[key,cx,cy,winkel??posen[key].winkel];
  }
  // Kleine Unterschiede einer schreibenden Hand: Aus der Handzahl (1 bis 999, steht im Abdruck) folgen eine Drehung
  // bis ±2,5° und eine Tiefe bis ±7 %. Ohne Handzahl ist der Abdruck genau. Dieselbe Zahl ergibt denselben Keil.
  function hand(zahl){
    if(!zahl)return {drehung:0,tiefe:1};
    const streu=k=>{const x=Math.sin(zahl*k)*43758.5453;return 2*(x-Math.floor(x))-1;};
    return {drehung:2.5*streu(12.9898),tiefe:1+.07*streu(78.233)};
  }
  // Unterfläche des Griffels relativ zur Spitze: z = zSpitze + max(-u/tan, tan*u + |v|/cos).
  function form([key,cx,cy,winkel,,zahl],tiefe=posen[key].tiefe*hand(zahl).tiefe){
    const r=(posen[key].drehung+hand(zahl).drehung)*Math.PI/180,a=winkel*Math.PI/180;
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
  // Kopf (Endfläche) mit der Breite 2·T/cos(w) bei u = −T·tan(w), Spitze bei u = T/tan(w), T = sichtbare Tiefe.
  function umriss(key,winkel){
    const p=posen[key],r=p.drehung*Math.PI/180,a=winkel*Math.PI/180,t=p.tiefe-schwelle/(1-rueck);
    const punkt=(u,v)=>[u*Math.cos(r)-v*Math.sin(r),u*Math.sin(r)+v*Math.cos(r)];
    return [punkt(-t*Math.tan(a),t/Math.cos(a)),punkt(-t*Math.tan(a),-t/Math.cos(a)),punkt(t/Math.tan(a),0)];
  }
  // Derselbe Umriss als SVG-Pfad (y nach unten).
  function pfad(key,winkel){
    return 'M'+umriss(key,winkel).map(([x,y])=>x.toFixed(4)+' '+(-y).toFixed(4)).join(' L')+' Z';
  }
  return {schritt,bereich,schwelle,stellungen,posen,frueher,kennungen,grundwinkel,aufloesen,hand,form,umriss,pfad};
}
var Griffel=griffelFabrik();
if(typeof module!=='undefined')module.exports=Griffel;
