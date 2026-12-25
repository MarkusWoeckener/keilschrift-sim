'use strict';
// Tonsimulation „MPM im Ausschnitt“ (#34, aus der Studie #35, .scratch/echtzeit-ton/kerne/mpm.js):
// dieselbe Material-Point-Methode wie die frühere Blender-Vergleichssimulation (ton.cpp, bis #43 im Repository) (quadratische B-Splines, APIC, ratenförmige Elastizität,
// von-Mises-Radialrückführung, starrer Griffel mit Reibung, Oberfläche als Euler-Höhenfeld wie ton.cpp im
// Modus „heightfield“), aber
// - nur in einem Quader um den Griffel statt 11,2 × 6,4 mm fest,
// - aufgesetzt auf die schon beschriebene Tafel: Teilchen füllen den Ton bis zur aktuellen Höhe,
//   die Oberfläche startet mit dem aktuellen Relief. Zurück auf die Tafel geht nur die Änderung.
// Hier liegen Szene (vorbereiten) und Rückgabe (anwenden). Die Zeitschleife rechnet die Grafikkarte
// (web/mpm-webgpu.js). Die CPU-Fassungen der Studie (JS, WASM) gehören nicht zur App.
// Grundeinstellung: 8 Teilchen je Zelle (2 × 2 × 2), Tempo 2,1 und ein Drittel der Ruhephase von ton.cpp.
//
// Eingestellt an echten Abdrücken: 3D-Scans vor und nach jedem Keil aus dem Datensatz W3Dge (Bullenkamp u. a.,
// doi.org/10.5281/zenodo.20608307, CC BY 4.0; Holzgriffel in Plastilin), siehe .scratch/ton-scans/README.md.
// - Alle Längen und Zeiten wachsen mit der Eindrucktiefe (bezug). Ein festes Gitter war für flache Keile zu grob und
//   schob den Wulst zu weit vom Keil weg. So kostet jeder Keil etwa gleich viel Rechenzeit.
// - reibung: Der Ton haftet beim Drücken fast ganz am Griffel und wird mitgezogen.
// - nachgeben: Unter diesem Druck lässt sich Ton bleibend verdichten. Ohne das wären Wülste freier Keile fast doppelt
//   so groß wie im Scan. Neben alten Abdrücken (verdichtet) ist der Ton schon fester und weicht in die alte Mulde aus.
function mpmFabrik(){
  const shear=1,bulk=6,yieldStress=.09;
  const standard={h:.2,tempo:2.1,ruhe:.3,rand:1.4,dicke:2.4,ppc:2,bezug:.7};
  const ton={reibung:1,nachgeben:.4,verdichtet:3,weite:.9,ab:.12};
  function bilinear(feld,nx,ny,fx,fy){
    const i=Math.max(0,Math.min(nx-2,Math.floor(fx))),j=Math.max(0,Math.min(ny-2,Math.floor(fy)));
    const u=Math.max(0,Math.min(1,fx-i)),w=Math.max(0,Math.min(1,fy-j)),q=j*nx+i;
    return (1-w)*((1-u)*feld[q]+u*feld[q+1])+w*((1-u)*feld[q+nx]+u*feld[q+nx+1]);
  }
  // Szene in mm relativ zum Aktionspunkt (Griffelspitze). x,y waagerecht, z nach oben, Tafeloberfläche bei 0.
  function vorbereiten(feld,nx,ny,aktion,optionen={}){
    const o={...standard,...optionen},s=Griffel.schritt,g=Griffel.form(aktion,o.tiefe);
    // Maßstab gegen die Bezugstiefe: Gitter, Kasten und Zeiten.
    const k0=g.tiefe/o.bezug,h=o.h*k0;for(const name of ['rand','dicke'])o[name]*=k0;
    const [,cx,cy]=aktion;
    const [x0,x1,y0,y1]=g.rahmen(.25*k0,-g.tiefe);
    // Kastengrenzen in mm, auf der Tafel gehalten.
    let bx0=Math.max(x0-o.rand,-cx*s),bx1=Math.min(x1+o.rand,(nx-1-cx)*s);
    let by0=Math.max(y0-o.rand,-cy*s),by1=Math.min(y1+o.rand,(ny-1-cy)*s);
    const ncx=Math.max(4,Math.round((bx1-bx0)/h)),ncy=Math.max(4,Math.round((by1-by0)/h)),ncz=Math.round(o.dicke/h);
    bx1=bx0+ncx*h;by1=by0+ncy*h;
    const hoehe=(x,y)=>bilinear(feld,nx,ny,cx+x/s,cy+y/s);
    // Höchster Punkt der Oberfläche im Kasten bestimmt Startstellung des Griffels und Gitterhöhe.
    let top=0;
    const sx=2*ncx+1,sy=2*ncy+1,skin=new Float64Array(sx*sy);
    for(let j=0;j<sy;j++)for(let i=0;i<sx;i++){const z=hoehe(bx0+i*h/2,by0+j*h/2);skin[j*sx+i]=z;if(z>top)top=z;}
    const oben=Math.ceil((top+1.7*k0)/h);
    const gx=ncx+9,gy=ncy+9,gz=ncz+oben+9;
    const origin=[bx0-4*h,by0-4*h,-(ncz+4)*h];
    const fest=festigkeit(hoehe,bx0,by0,2*ncx,2*ncy,h/2,g.tiefe),druck=[];
    const pos=[];const k=o.ppc,d=h/k;
    for(let i=0;i<k*ncx;i++)for(let j=0;j<k*ncy;j++){
      const x=bx0+(i+.5)*d,y=by0+(j+.5)*d,z0=hoehe(x,y);
      for(let l=0;;l++){const z=-ncz*h+(l+.5)*d;if(z>z0)break;pos.push(x,y,z);druck.push(fest[(j*2/k|0)*2*ncx+(i*2/k|0)]);}
    }
    const dt=.24*h/Math.sqrt(bulk+4*shear/3);
    const press=Math.ceil(5*k0/o.tempo/dt),hold=Math.ceil(k0/dt),pull=Math.ceil(4*k0/o.tempo/dt),rest=Math.ceil(3.5*k0*o.ruhe/dt);
    return {h,dt,gx,gy,gz,origin,x:Float64Array.from(pos),druck:Float32Array.from(druck),n:pos.length/3,massstab:k0,reibung:ton.reibung,
      skin,skinStart:Float64Array.from(skin),sx,sy,bx0,by0,ncx,ncy,
      griffel:g,
      tool:{cos:g.cos,sin:g.sin,rise:g.rise,side:g.side,start:top+h,depth:g.tiefe,hub:1.5*k0},
      press,hold,pull,rest,steps:press+hold+pull+rest,aktion,cx,cy,
      // Masse 1 und Volumen 1 je Teilchen wie in ton.cpp: die Dichte bleibt bei jedem Gitter gleich.
      ppc:k};
  }
  // Fließdruck je Säule: ton.nachgeben, neben tiefen alten Abdrücken bis ton.verdichtet höher. Maß ist die weich
  // gemittelte Tiefe unter der Tafeloberfläche.
  function festigkeit(hoehe,x0,y0,nx,ny,d,tiefe){
    let a=new Float32Array(nx*ny),b=new Float32Array(nx*ny);
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++)a[j*nx+i]=Math.max(0,-hoehe(x0+(i+.5)*d,y0+(j+.5)*d));
    const sigma=ton.weite*tiefe/d,r=Math.ceil(3*sigma),kern=[];let summe=0;
    for(let k=-r;k<=r;k++){const w=Math.exp(-k*k/(2*sigma*sigma));kern.push(w);summe+=w;}
    for(const [n1,n2,s1,s2] of [[ny,nx,nx,1],[nx,ny,1,nx]]){
      for(let j=0;j<n1;j++)for(let i=0;i<n2;i++){
        let w=0;for(let k=-r;k<=r;k++)w+=kern[k+r]*a[j*s1+Math.max(0,Math.min(n2-1,i+k))*s2];
        b[j*s1+i*s2]=w/summe;
      }
      [a,b]=[b,a];
    }
    return a.map(t=>ton.nachgeben+ton.verdichtet*Math.min(1,t/(ton.ab*tiefe)));
  }
  function tipAt(sz,n){
    const ramp=t=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,t)));
    const t=sz.tool;
    return t.start-(t.start+t.depth)*ramp(n/sz.press)+(t.depth+t.hub)*ramp((n-sz.press-sz.hold)/sz.pull);
  }
  // Tiefste Stellung der Spitze bis zum Schritt n: beim Herausziehen bleibt der Abdruck.
  const tiefsteSpitze=(sz,n)=>tipAt(sz,Math.min(n,sz.press));
  // Änderung der Oberfläche zurück auf die feine Tafel, am Kastenrand weich ausgeblendet (wie das frühere export_stempel.py).
  // Das Rechengitter (0,29 der Eindrucktiefe) ist gröber als die Kanten der Keile. Deshalb schneidet die genaue
  // Griffelform auf dem feinen Feld nach: Unter dem Griffel (tiefste Stellung zTief) steht seine Unterseite samt
  // Rückfederung. Neben der Kante verwischt das Gitter die Flanke und senkt den Ton zu stark ab. Senkungen zählen deshalb direkt an der
  // Kante nicht und bis saum (mal Maßstab) Abstand zunehmend. Der Wulst kommt aus der Simulation, höchstens bis an den Griffel.
  const kante={rueck:.08,saum:.3};
  // Feldzellen [i0,i1,j0,j1], die anwenden() ändern kann.
  function rahmen(nx,ny,sz){
    const s=Griffel.schritt,half=sz.h/2,{cx,cy}=sz;
    return [Math.max(0,Math.ceil(cx+sz.bx0/s)),Math.min(nx-1,Math.floor(cx+(sz.bx0+(sz.sx-1)*half)/s)),
      Math.max(0,Math.ceil(cy+sz.by0/s)),Math.min(ny-1,Math.floor(cy+(sz.by0+(sz.sy-1)*half)/s))];
  }
  function anwenden(feld,nx,ny,sz,skin=sz.skin,zTief=-sz.tool.depth){
    const s=Griffel.schritt,half=sz.h/2,{cx,cy}=sz,g=sz.griffel;
    const breite=(sz.sx-1)*half,hoehe=(sz.sy-1)*half,rand=Math.min(.6*sz.massstab,breite/4,hoehe/4);
    const [i0,i1,j0,j1]=rahmen(nx,ny,sz);
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const lx=(i-cx)*s-sz.bx0,ly=(j-cy)*s-sz.by0;
      const fx=lx/half,fy=ly/half;
      const ii=Math.max(0,Math.min(sz.sx-2,Math.floor(fx))),jj=Math.max(0,Math.min(sz.sy-2,Math.floor(fy)));
      const u=fx-ii,w=fy-jj,k=jj*sz.sx+ii;
      const d=q=>skin[q]-sz.skinStart[q];
      let delta=(1-w)*((1-u)*d(k)+u*d(k+1))+w*((1-u)*d(k+sz.sx)+u*d(k+sz.sx+1));
      const e=Math.min(lx,ly,breite-lx,hoehe-ly),t=Math.max(0,Math.min(1,e/rand));
      const c=j*nx+i,alt=feld[c],dx=(i-cx)*s,dy=(j-cy)*s,unter=g.unterseite(dx,dy,zTief),ueber=unter-alt;
      if(ueber<0){feld[c]=unter-kante.rueck*ueber;continue;}
      // Waagerechter Abstand zum Griffel aus der Neigung der nächsten Griffelfläche (steile Endfläche oder Seite).
      const lang=dx*g.cos+dy*g.sin,quer=Math.abs(-dx*g.sin+dy*g.cos);
      const neigung=-lang/g.rise>g.rise*lang+quer*g.side?1/g.rise:Math.hypot(g.rise,g.side);
      if(delta<0)delta*=Math.min(1,ueber/neigung/(kante.saum*sz.massstab));
      feld[c]=Math.min(alt+delta*t*t*(3-2*t),Math.max(alt,unter));
    }
  }
  return {standard,vorbereiten,anwenden,rahmen,tipAt,tiefsteSpitze};
}
var Mpm=mpmFabrik();
if(typeof module!=='undefined')module.exports=Mpm;
