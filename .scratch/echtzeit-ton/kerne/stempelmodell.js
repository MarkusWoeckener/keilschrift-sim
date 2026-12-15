'use strict';
// Bezugskandidat (#35): die freigegebenen Stempel aus web/stempel.js und gruppe/winkelhaken.js,
// übereinandergelegt wie stamp() in web/schreiben.js (Maximum der Wulste, Minimum der Mulden).
// Mit strecken:true wird der Stempel zum Ersatzmodell für andere Winkel: gleiche Tiefe,
// Länge im Verhältnis tan(Grundwinkel)/tan(Winkel). Benötigt web/relief.js (preparePose).
var Stempelmodell=(()=>{
  const cache=new Map();
  function pose(key,winkel,strecken){
    const basis=Griffel.posen[key],w=strecken?winkel:basis.winkel,id=key+w;
    if(!cache.has(id)){
      const laenge=Math.tan(basis.winkel*Math.PI/180)/Math.tan(w*Math.PI/180);
      cache.set(id,preparePose(key==='d'?winkelhaken:stempel,basis.drehung,key==='d'?0:-1.85,laenge,1,1));
    }
    return cache.get(id);
  }
  function zustand(nx,ny,{strecken=true}={}){
    const rims=new Int16Array(nx*ny),caps=new Int16Array(nx*ny).fill(32767),feld=new Float32Array(nx*ny);
    return {feld,eindruecken([key,cx,cy,winkel]){
      const p=pose(key,winkel,strecken),u=stempel.unit;
      for(let j=0;j<p.z.length;j++){
        const x=cx+p.offsets[2*j],y=cy+p.offsets[2*j+1];
        if(x<0||x>=nx||y<0||y>=ny)continue;
        const i=y*nx+x;
        rims[i]=Math.max(rims[i],p.z[j]);caps[i]=Math.min(caps[i],p.cap[j]);
        feld[i]=Math.min(rims[i],caps[i])*u;
      }
    }};
  }
  function tafel(nx,ny,aktionen,optionen){const z=zustand(nx,ny,optionen);for(const a of aktionen)z.eindruecken(a);return z.feld;}
  return {pose,zustand,tafel};
})();
if(typeof module!=='undefined')module.exports=Stempelmodell;
