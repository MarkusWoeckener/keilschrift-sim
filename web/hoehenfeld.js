'use strict';
// Abdruckmodell „Höhenfeld mit Verdrängung“ (#34, aus der Studie #35): 2,5D-Modell nach Sumner, O'Brien und Hodgins (1999),
// „Animating Sand, Mud, and Snow“, vereinfacht: Der Griffel schneidet die Tafel in seiner tiefsten Stellung ab
// (oder in p.bilder Teilschritten). Das verdrängte Volumen jeder Kontaktzelle geht senkrecht zum Rand an die
// nächste freie Zelle, wird zu einem glatten Wulst verwischt und höchstens bis an die Griffelunterseite
// aufgetragen. Nur ein Teil (anteil) wird zum Wulst, der Rest geht in die Tiefe und in die Verdichtung. In alte
// Mulden weicht mehr Ton aus (mulde). Am Ende federt der Grund um p.rueck der Eindrucktiefe zurück.
// Die Hangrutschung (p.rutschen) ist vorhanden, aber abgeschaltet: an der treppigen Kontaktgrenze erzeugt sie Riefen.
// Feld: Float32Array in mm, Zeilen in y, Schritt Griffel.schritt. Ändert das Feld an Ort und Stelle.
var Hoehenfeld=(()=>{
  // Eingestellt an 3D-Scans echter Abdrücke wie die Tonsimulation (web/mpm.js, .scratch/ton-scans/README.md).
  // rand, weite, abfall, saum sind Vielfache der Eindrucktiefe, ab ist der Anteil an ihr. Direkt an der Kante ist der
  // Wulst um den Anteil kante flacher (gerundeter Übergang), kopf ist der Anteil vor der Endfläche.
  const standard={rand:4,anteil:.38,weite:1.8,abfall:1.6,saum:.25,kante:.5,kopf:.6,mulde:1.5,ab:.3,steigung:.25,rutschen:0,rueck:.08,ueberlauf:0,bilder:1};
  function eindruecken(feld,nx,ny,aktion,optionen={}){
    const p={...standard,...optionen},s=Griffel.schritt,g=Griffel.form(aktion,p.tiefe);
    const [cx,cy]=[aktion[1],aktion[2]];
    let hoch=-Infinity;
    // Rahmen: Griffel bis 0,25 mm über der Tafel plus Rand für Wulste.
    const [x0,x1,y0,y1]=g.rahmen(.25,-g.tiefe),m=p.rand*g.tiefe;
    const i0=Math.max(1,Math.floor(cx+(x0-m)/s)),i1=Math.min(nx-2,Math.ceil(cx+(x1+m)/s));
    const j0=Math.max(1,Math.floor(cy+(y0-m)/s)),j1=Math.min(ny-2,Math.ceil(cy+(y1+m)/s));
    if(i0>i1||j0>j1)return {zellen:0};
    const w=i1-i0+1,h=j1-j0+1,n=w*h;
    const unter=new Float32Array(n),phi=new Float32Array(n),fracht=new Float32Array(n),fest=new Uint8Array(n);
    const ablage=new Float32Array(n),delta=new Float32Array(n),nah=new Int32Array(n),vorn=new Uint8Array(n),tief=new Float32Array(n);
    const k=p.anteil;
    const bilder=Math.max(1,p.bilder|0);
    for(let b=1;b<=bilder;b++){
      const zTip=-g.tiefe*b/bilder;
      // 1. Abschneiden unter dem Griffel.
      let entfernt=0;
      for(let j=0;j<h;j++)for(let i=0;i<w;i++){
        const q=j*w+i,f=(j0+j)*nx+i0+i;
        const t=g.unterseite((i0+i-cx)*s,(j0+j-cy)*s,zTip);unter[q]=t;
        if(b===1){const dx=(i0+i-cx)*s,dy=(j0+j-cy)*s;const u=dx*g.cos+dy*g.sin,v=-dx*g.sin+dy*g.cos;vorn[q]=u<0&&Math.abs(v)<g.tiefe/Math.cos(Math.atan(g.rise))?1:0;}
        if(feld[f]>t){fracht[q]=(feld[f]-t)*k;entfernt+=feld[f]-t;tief[q]+=feld[f]-t;feld[f]=t;fest[q]=1;}
        else fracht[q]=0;
      }
      if(!entfernt)continue;
      // 2. Vorzeichenbehafteter Abstand zur Kontaktgrenze in Zellen (Chamfer, zwei Durchläufe).
      abstand(fest,w,h,phi);
      // 3. Verdrängtes Volumen jeder Kontaktzelle geht an die nächstgelegene Zelle außerhalb (Merkmalstransformation,
      // also senkrecht zum Rand, ohne Kanäle). Vor der Endfläche nur der Anteil p.kopf, der Rest geht in die Tiefe
      // (MPM: kaum Wulst am Kopf). Danach verwischt ein dreifacher Kastenfilter (≈ Gauß, Radius p.weite) die Quellen
      // zu einem glatten Wulst, der nur außerhalb liegt und mit exp(-Abstand/p.abfall) zum Rand hin gebündelt ist.
      naechste(fest,w,h,nah);
      let gesamt=0;
      ablage.fill(0);
      for(let q=0;q<n;q++){const c=fracht[q];if(!c)continue;const z=nah[q];if(z<0)continue;
        const v=vorn[z]?c*p.kopf:c;ablage[z]+=v;gesamt+=v;}
      const r=Math.max(1,Math.round(p.weite*g.tiefe/s/1.7));
      for(let durchgang=0;durchgang<3;durchgang++){kasten(ablage,w,h,r,1);kasten(ablage,w,h,r,w);}
      let summe=0;const lam=p.abfall*g.tiefe/s,saum=p.saum*g.tiefe/s;
      for(let q=0;q<n;q++){if(fest[q]){ablage[q]=0;continue;}const v=ablage[q]*Math.exp(-phi[q]/lam)*(1-p.kante*Math.exp(-phi[q]/saum));ablage[q]=v;summe+=v;}
      // Neben der Kontaktfläche begrenzt die Griffelunterseite den Wulst. Was darüber hinausginge,
      // rückt um eine Zelle nach außen (einige Durchläufe), sodass das Volumen erhalten bleibt.
      const faktor=summe>0?gesamt/summe:0;
      for(let q=0;q<n;q++){if(!ablage[q])continue;const i=q%w,j=(q-i)/w,alt=-feld[(j0+j)*nx+i0+i]/g.tiefe;
        ablage[q]*=faktor*(1+p.mulde*Math.max(0,Math.min(1,alt/p.ab)));}
      for(let it=0;it<p.ueberlauf;it++){
        let verschoben=0;
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=j*w+i,a=ablage[q];if(!a)continue;
          const f=(j0+j)*nx+i0+i,platz=Math.max(0,unter[q]-feld[f]);if(a<=platz)continue;
          const ueber=a-platz;let ziele=0;
          if(i>0&&phi[q-1]>phi[q])ziele++;if(i+1<w&&phi[q+1]>phi[q])ziele++;if(j>0&&phi[q-w]>phi[q])ziele++;if(j+1<h&&phi[q+w]>phi[q])ziele++;
          if(!ziele)continue;const t=ueber/ziele;ablage[q]=platz;verschoben+=ueber;
          if(i>0&&phi[q-1]>phi[q])ablage[q-1]+=t;if(i+1<w&&phi[q+1]>phi[q])ablage[q+1]+=t;
          if(j>0&&phi[q-w]>phi[q])ablage[q-w]+=t;if(j+1<h&&phi[q+w]>phi[q])ablage[q+w]+=t;}
        if(verschoben<gesamt*.002)break;
      }
      for(let q=0;q<n;q++){if(!ablage[q])continue;const i=q%w,j=(q-i)/w,f=(j0+j)*nx+i0+i;
        feld[f]=Math.min(feld[f]+ablage[q],Math.max(feld[f],unter[q]));ablage[q]=0;}
      // 4. Hangrutschung außerhalb der Kontaktfläche: Steigung über p.steigung baut sich ab.
      const grenze=p.steigung*s;
      for(let it=0;it<p.rutschen;it++){
        delta.fill(0);
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const q=j*w+i;if(fest[q])continue;
          const f=(j0+j)*nx+i0+i,z=feld[f];
          for(let e=0;e<2;e++){
            const a=i+(e?0:1),bj=j+e;if(a>=w||bj>=h)continue;
            const o=bj*w+a;if(fest[o])continue;
            const d=z-feld[(j0+bj)*nx+i0+a];
            if(d>grenze){const m=.2*(d-grenze);delta[q]-=m;delta[o]+=m;}
            else if(d<-grenze){const m=.2*(-d-grenze);delta[q]+=m;delta[o]-=m;}
          }
        }
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){const q=j*w+i;if(delta[q])feld[(j0+j)*nx+i0+i]+=delta[q];}
      }
      if(p.beiBild)p.beiBild(b,bilder);
    }
    // 5. Elastische Rückfederung der Kontaktfläche nach dem Abheben, anteilig zur Eindrucktiefe.
    for(let q=0;q<n;q++)if(tief[q]){const i=q%w,j=(q-i)/w;feld[(j0+j)*nx+i0+i]+=p.rueck*tief[q];}
    return {zellen:n,rahmen:[i0,i1,j0,j1]};
  }
  function abstand(fest,w,h,phi){
    // Außen: Abstand zur Kontaktfläche, innen: negativer Abstand zur Außenfläche.
    const aussen=new Float32Array(w*h),innen=new Float32Array(w*h);
    chamfer(fest,w,h,aussen,1);chamfer(fest,w,h,innen,0);
    for(let q=0;q<w*h;q++)phi[q]=fest[q]?.5-innen[q]:aussen[q]-.5;
  }
  // Gleitender Mittelwert der Breite 2r+1 entlang einer Achse (schritt 1 = Zeilen, schritt w = Spalten), über Präfixsummen.
  let praefix=new Float64Array(1024);
  function kasten(a,w,h,r,schritt){
    const laenge=schritt===1?w:h,anzahl=schritt===1?h:w,quer=schritt===1?w:1;
    if(praefix.length<laenge+1)praefix=new Float64Array(laenge+1);
    const P=praefix;
    for(let k=0;k<anzahl;k++){
      const basis=k*quer;P[0]=0;
      for(let t=0,o=basis;t<laenge;t++,o+=schritt)P[t+1]=P[t]+a[o];
      for(let t=0,o=basis;t<laenge;t++,o+=schritt){
        const lo=t-r<0?0:t-r,hi=t+r+1>laenge?laenge:t+r+1;
        a[o]=(P[hi]-P[lo])/(hi-lo);
      }
    }
  }
  // Für jede Kontaktzelle die nächste Zelle außerhalb (zwei Durchläufe mit Saatpunkten, wie 8SSEDT).
  function naechste(fest,w,h,nah){
    const n=w*h,d=new Float32Array(n);
    for(let q=0;q<n;q++){nah[q]=fest[q]?-1:q;d[q]=fest[q]?1e9:0;}
    const pruefe=(q,o)=>{const z=nah[o];if(z<0)return;const zi=z%w,zj=(z-zi)/w,qi=q%w,qj=(q-qi)/w;
      const e=(zi-qi)*(zi-qi)+(zj-qj)*(zj-qj);if(e<d[q]){d[q]=e;nah[q]=z;}};
    for(let j=0;j<h;j++){for(let i=0;i<w;i++){const q=j*w+i;if(!fest[q])continue;
        if(i>0)pruefe(q,q-1);if(j>0){pruefe(q,q-w);if(i>0)pruefe(q,q-w-1);if(i+1<w)pruefe(q,q-w+1);}}
      for(let i=w-1;i>=0;i--){const q=j*w+i;if(fest[q]&&i+1<w)pruefe(q,q+1);}}
    for(let j=h-1;j>=0;j--){for(let i=w-1;i>=0;i--){const q=j*w+i;if(!fest[q])continue;
        if(i+1<w)pruefe(q,q+1);if(j+1<h){pruefe(q,q+w);if(i+1<w)pruefe(q,q+w+1);if(i>0)pruefe(q,q+w-1);}}
      for(let i=0;i<w;i++){const q=j*w+i;if(fest[q]&&i>0)pruefe(q,q-1);}}
  }
  function chamfer(fest,w,h,d,ziel){
    const r2=Math.SQRT2;
    for(let q=0;q<w*h;q++)d[q]=fest[q]===ziel?0:1e9;
    for(let j=0;j<h;j++)for(let i=0;i<w;i++){
      const q=j*w+i;let v=d[q],t;
      if(i>0){t=d[q-1]+1;if(t<v)v=t;}
      if(j>0){t=d[q-w]+1;if(t<v)v=t;
        if(i>0){t=d[q-w-1]+r2;if(t<v)v=t;}
        if(i+1<w){t=d[q-w+1]+r2;if(t<v)v=t;}}
      d[q]=v;
    }
    for(let j=h-1;j>=0;j--)for(let i=w-1;i>=0;i--){
      const q=j*w+i;let v=d[q],t;
      if(i+1<w){t=d[q+1]+1;if(t<v)v=t;}
      if(j+1<h){t=d[q+w]+1;if(t<v)v=t;
        if(i+1<w){t=d[q+w+1]+r2;if(t<v)v=t;}
        if(i>0){t=d[q+w-1]+r2;if(t<v)v=t;}}
      d[q]=v;
    }
  }
  return {standard,eindruecken};
})();
if(typeof module!=='undefined')module.exports=Hoehenfeld;
