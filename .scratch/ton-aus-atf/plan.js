'use strict';
// Von der ATF-Zeile zur Liste der Griffelabdrücke. Ohne Browser prüfbar (plan-test.mjs).
// Benötigt Atf mit Zeichenliste, Griffel, Keildaten (keile.js) und sheepLesson (web/haustiere/belege.js).
const TafelPlan=(()=>{
  const hoehe=3,zeilenabstand=4.4,rand=1.8,wortabstand=1.1,zeichenabstand=.28,luecke=2;   // mm
  const mm={na:hoehe/960,ob:hoehe/1850};     // Schrifteinheit → mm
  // Die sechs vermessenen Zeichen der Tafel UM 29-16-294 (Pixel im Foto, y nach unten).
  const vomFoto={'𒇻':'u2','𒍞':'ad','𒋻':'k1','𒁺':'ra','𒊑':'ri1','𒂵':'ga'},foto=hoehe/190;
  // Zeichenliste auf main kennt AŠ noch nicht. Bis zur Korrektur dort die häufigsten Lesungen von Hand.
  const ergaenzt={asz:'𒀸','1(asz)':'𒀸',ina:'𒀸',rum:'𒀸',dil:'𒀸',til4:'𒀸'};
  const richtung=k=>Math.atan2(k[1]-k[3],k[0]-k[2])*180/Math.PI;
  // Angenommene Reihenfolge im Zeichen: waagerecht, dann schräg und Winkelhaken, zuletzt senkrecht,
  // jeweils von links nach rechts und oben nach unten. Bei udu ist auf dem Foto belegt, dass Senkrechte über Waagerechten liegen.
  function rang(k){const r=richtung(k);return Math.abs(r)<20?0:Math.abs(r+90)<20?2:1;}
  function ordnen(keile){return keile.map((k,i)=>[k,i]).sort(([a,i],[b,j])=>rang(a)-rang(b)||(Math.abs(a[2]-b[2])>.15?a[2]-b[2]:b[3]-a[3])||i-j).map(e=>e[0]);}
  // Zeichen → {breite, keile:[Spitze x,y, Kopfmitte x,y, halbe Kopfbreite]} in mm, Grundlinie y=0, oder null.
  function form(c,stil){
    if(stil==='foto'){
      const o=sheepLesson.occurrences[vomFoto[c]];if(!o)return null;
      const p=o.cuts.flatMap(k=>k.points),x0=Math.min(...p.map(q=>q[0])),y0=Math.min(...p.map(q=>q[1])),x1=Math.max(...p.map(q=>q[0])),y1=Math.max(...p.map(q=>q[1]));
      const unten=(hoehe-(y1-y0)*foto)/2;
      return {breite:(x1-x0)*foto,keile:o.cuts.map(({points:q})=>{const [a,b,s]=q.map(([x,y])=>[(x-x0)*foto,(y1-y)*foto+unten]);
        return [...s,(a[0]+b[0])/2,(a[1]+b[1])/2,Math.hypot(a[0]-b[0],a[1]-b[1])/2];})};
    }
    const d=Keildaten[stil].z[c];if(!keildaten(d))return null;
    let keile=[];for(let i=2;i<d.length;i+=5)keile.push(d.slice(i,i+5).map(v=>v*mm[stil]));
    const x0=Math.min(...keile.map(k=>Math.min(k[0],k[2]-(Math.abs(richtung(k)+90)<20?k[4]:0)))),x1=Math.max(...keile.map(k=>Math.max(k[0],k[2]+(Math.abs(richtung(k)+90)<20?k[4]:0))));
    keile=keile.map(([a,b,c2,d2,h])=>[a-x0,b,c2-x0,d2,h]);
    return {breite:x1-x0,keile:ordnen(keile),unsicher:d[0]<95};
  }
  // Keil → Griffelstellung. Sichtbarer Umriss des Griffels: halbe Kopfbreite h = T/cos w, Länge L = T/(sin w · cos w),
  // also sin w = h/L. Winkelhaken sind breiter als lang, dafür gilt der steilste sinnvolle Winkel.
  function griffel([sx,sy,kx,ky,h]){
    const L=Math.hypot(sx-kx,sy-ky),drehung=Math.atan2(sy-ky,sx-kx)*180/Math.PI;
    const w=Math.min(Math.max(Math.asin(Math.min(1,h/L)),4*Math.PI/180),50*Math.PI/180),T=Math.min(.68,L*Math.sin(w)*Math.cos(w));
    const r=drehung*Math.PI/180,u=T*Math.tan(w);
    return {x:kx+u*Math.cos(r),y:ky+u*Math.sin(r),drehung,winkel:w*180/Math.PI,tiefe:Math.max(.1,T+Griffel.schwelle/.92)};
  }
  const zeichenVon=z=>z.weg?'':(Atf.eintrag(z).uni||ergaenzt[z.key]||(z.art==='zahl'&&ergaenzt[z.n+'('+z.basis+')'])||'');
  // Zeilen aus Atf.liesATF → Tafel. fehlend: Zeichen ohne Keildaten oder ohne bekannte Lesung.
  function planen(zeilen,stil){
    const fehlend=[],unsicher=[],zeichen=[];let breite=0;
    zeilen.forEach((zeile,zi)=>{
      let x=0;
      zeile.woerter.forEach((wort,wi)=>{
        if(wi)x+=wortabstand;
        for(const z of wort){
          const uni=zeichenVon(z);
          if(!uni){if(!z.weg&&z.art!=='bruch'&&z.art!=='unlesbar')fehlend.push(z.text);x+=luecke;continue;}
          for(const c of uni){
            const f=form(c,stil);
            if(!f){fehlend.push(z.text+' '+c);x+=luecke;continue;}
            if(f.unsicher)unsicher.push(z.text);
            zeichen.push({zeile:zi,text:z.text,name:Atf.eintrag(z).treffer?.name||'',c,x,breite:f.breite,keile:f.keile});
            x+=f.breite+zeichenabstand;
          }
        }
      });
      breite=Math.max(breite,x);
    });
    const B=Math.max(9,breite+2*rand),H=zeilen.length*zeilenabstand+2*rand-(zeilenabstand-hoehe),keile=[];
    zeichen.forEach((z,i)=>{
      z.x+=rand;z.y=H-rand-hoehe-z.zeile*zeilenabstand;
      z.keile=z.keile.map(([a,b,c,d,h])=>[a+z.x,b+z.y,c+z.x,d+z.y,h]);
      z.keile.forEach((k,j)=>keile.push({...griffel(k),zeichen:i,nr:j+1}));
    });
    return {breite:B,hoehe:H,nx:Math.round(B/Griffel.schritt)+1,ny:Math.round(H/Griffel.schritt)+1,zeichen,keile,fehlend,unsicher};
  }
  // Abdruck als Aktion für Höhenfeld und MPM. Der Griffel der App kennt fünf feste Drehungen, hier darf er frei gedreht werden.
  function aktion(k){
    const key='plan-'+k.drehung.toFixed(1)+'-'+k.tiefe.toFixed(3);
    Griffel.posen[key]??={stellung:'plan',name:'',drehung:k.drehung,tiefe:k.tiefe,winkel:k.winkel};
    return [key,Math.round(k.x/Griffel.schritt),Math.round(k.y/Griffel.schritt),k.winkel];
  }
  const keildaten=(d)=>d&&d.length>2;
  // Passende Zeichenform zur Sprache der Datei.
  const stilFuer=(sprache,zeilen)=>nurFoto(zeilen)?'foto':/^(ob|ur3)$/.test(Atf.stilFuerSprache(sprache))?'ob':'na';
  const nurFoto=zeilen=>zeilen.every(z=>z.woerter.flat().every(s=>{const u=zeichenVon(s);return !u||[...u].every(c=>vomFoto[c]);}));
  return {planen,aktion,form,nurFoto,stilFuer,vomFoto};
})();
if(typeof module!=='undefined')module.exports=TafelPlan;
