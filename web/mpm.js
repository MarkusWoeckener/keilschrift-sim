'use strict';
// Tonsimulation „MPM im Ausschnitt“ (#34, aus der Studie #35, .scratch/echtzeit-ton/kerne/mpm.js):
// dieselbe Material-Point-Methode wie die frühere Blender-Vergleichssimulation (ton.cpp, bis #43 im Repository) (quadratische B-Splines, APIC, ratenförmige Elastizität,
// von-Mises-Radialrückführung, starrer Griffel ohne Haftung, Oberfläche als Euler-Höhenfeld wie ton.cpp im
// Modus „heightfield“), aber
// - nur in einem Quader um den Griffel statt 11,2 × 6,4 mm fest,
// - aufgesetzt auf die schon beschriebene Tafel: Teilchen füllen den Ton bis zur aktuellen Höhe,
//   die Oberfläche startet mit dem aktuellen Relief. Zurück auf die Tafel geht nur die Änderung.
// Hier liegen Szene (vorbereiten) und Rückgabe (anwenden). Die Zeitschleife rechnet die Grafikkarte
// (web/mpm-webgpu.js). Die CPU-Fassungen der Studie (JS, WASM) gehören nicht zur App.
// Grundeinstellung wie die Empfehlung der Studie: Gitter 0,2 mm, 8 Teilchen je Zelle (2 × 2 × 2),
// Tempo 2,1 und ein Drittel der Ruhephase von ton.cpp.
function mpmFabrik(){
  const shear=1,bulk=6,yieldStress=.09;
  const standard={h:.2,tempo:2.1,ruhe:.3,rand:1.4,dicke:2.4,ppc:2};
  function bilinear(feld,nx,ny,fx,fy){
    const i=Math.max(0,Math.min(nx-2,Math.floor(fx))),j=Math.max(0,Math.min(ny-2,Math.floor(fy)));
    const u=Math.max(0,Math.min(1,fx-i)),w=Math.max(0,Math.min(1,fy-j)),q=j*nx+i;
    return (1-w)*((1-u)*feld[q]+u*feld[q+1])+w*((1-u)*feld[q+nx]+u*feld[q+nx+1]);
  }
  // Szene in mm relativ zum Aktionspunkt (Griffelspitze). x,y waagerecht, z nach oben, Tafeloberfläche bei 0.
  function vorbereiten(feld,nx,ny,aktion,optionen={}){
    const o={...standard,...optionen},h=o.h,s=Griffel.schritt,g=Griffel.form(aktion,o.tiefe);
    const [,cx,cy]=aktion;
    const [x0,x1,y0,y1]=g.rahmen(.25,-g.tiefe);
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
    const oben=Math.ceil((top+1.7)/h);
    const gx=ncx+9,gy=ncy+9,gz=ncz+oben+9;
    const origin=[bx0-4*h,by0-4*h,-(ncz+4)*h];
    const pos=[];const k=o.ppc,d=h/k;
    for(let i=0;i<k*ncx;i++)for(let j=0;j<k*ncy;j++){
      const x=bx0+(i+.5)*d,y=by0+(j+.5)*d,z0=hoehe(x,y);
      for(let l=0;;l++){const z=-ncz*h+(l+.5)*d;if(z>z0)break;pos.push(x,y,z);}
    }
    const dt=.24*h/Math.sqrt(bulk+4*shear/3);
    const press=Math.ceil(5/o.tempo/dt),hold=Math.ceil(1/dt),pull=Math.ceil(4/o.tempo/dt),rest=Math.ceil(3.5*o.ruhe/dt);
    return {h,dt,gx,gy,gz,origin,x:Float64Array.from(pos),n:pos.length/3,
      skin,skinStart:Float64Array.from(skin),sx,sy,bx0,by0,ncx,ncy,
      griffel:g,
      tool:{cos:g.cos,sin:g.sin,rise:g.rise,side:g.side,start:top+h,depth:g.tiefe},
      press,hold,pull,rest,steps:press+hold+pull+rest,aktion,cx,cy,
      // Masse 1 und Volumen 1 je Teilchen wie in ton.cpp: die Dichte bleibt bei jedem Gitter gleich.
      ppc:k};
  }
  function tipAt(sz,n){
    const ramp=t=>.5-.5*Math.cos(Math.PI*Math.max(0,Math.min(1,t)));
    const t=sz.tool;
    return t.start-(t.start+t.depth)*ramp(n/sz.press)+(t.depth+1.5)*ramp((n-sz.press-sz.hold)/sz.pull);
  }
  // Tiefste Stellung der Spitze bis zum Schritt n: beim Herausziehen bleibt der Abdruck.
  const tiefsteSpitze=(sz,n)=>tipAt(sz,Math.min(n,sz.press));
  // Änderung der Oberfläche zurück auf die feine Tafel, am Kastenrand weich ausgeblendet (wie das frühere export_stempel.py).
  // Das Rechengitter (0,2 mm) ist gröber als die Kanten heutiger Keile (0,2–0,55 mm tief). Deshalb schneidet die genaue
  // Griffelform auf dem feinen Feld nach: Unter dem Griffel (tiefste Stellung zTief) steht seine Unterseite samt
  // Rückfederung. Neben der Kante verwischt das Gitter die Flanke und senkt den Ton zu stark ab (im Mittel 0,012 mm bei
  // 0,2 mm Gitter, 0,003 mm bei 0,14 mm, bei 0,1 mm steht dort schon der Wulst). Senkungen zählen deshalb direkt an der
  // Kante nicht und bis saum mm Abstand zunehmend. Der Wulst kommt aus der Simulation, höchstens bis an den Griffel.
  const kante={rueck:.08,saum:.3};
  function anwenden(feld,nx,ny,sz,skin=sz.skin,zTief=-sz.tool.depth){
    const s=Griffel.schritt,half=sz.h/2,{cx,cy}=sz,g=sz.griffel;
    const breite=(sz.sx-1)*half,hoehe=(sz.sy-1)*half,rand=Math.min(.6,breite/4,hoehe/4);
    const i0=Math.max(0,Math.ceil(cx+sz.bx0/s)),i1=Math.min(nx-1,Math.floor(cx+(sz.bx0+breite)/s));
    const j0=Math.max(0,Math.ceil(cy+sz.by0/s)),j1=Math.min(ny-1,Math.floor(cy+(sz.by0+hoehe)/s));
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
      if(delta<0)delta*=Math.min(1,ueber/neigung/kante.saum);
      feld[c]=Math.min(alt+delta*t*t*(3-2*t),Math.max(alt,unter));
    }
  }
  return {standard,vorbereiten,anwenden,tipAt,tiefsteSpitze};
}
var Mpm=mpmFabrik();
if(typeof module!=='undefined')module.exports=Mpm;
