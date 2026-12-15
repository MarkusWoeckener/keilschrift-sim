'use strict';
// Kandidat „MPM im Ausschnitt“ (#35): dieselbe Material-Point-Methode wie vergleich/ton.cpp
// (quadratische B-Splines, APIC, ratenförmige Elastizität, von-Mises-Radialrückführung, starrer Griffel
// ohne Haftung, Oberfläche als Euler-Höhenfeld wie ton.cpp im Modus „heightfield“), aber
// - nur in einem Quader um den Griffel statt 11,2 × 6,4 mm fest,
// - aufgesetzt auf die schon beschriebene Tafel: Teilchen füllen den Ton bis zur aktuellen Höhe,
//   die Oberfläche startet mit dem aktuellen Relief. Zurück auf die Tafel geht nur die Änderung.
// Aufteilung: vorbereiten() und anwenden() laufen in JS, rechnen() ist austauschbar (JS, WASM, WebGPU).
function mpmFabrik(){
  const shear=1,bulk=6,yieldStress=.09;
  const standard={h:.2,tempo:.7,ruhe:.3,rand:1.4,dicke:2.4,ppc:2};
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
  // Wörtliche Übertragung der Zeitschleife aus ton.cpp, für gedrehte Griffel und Kasten-Ursprung erweitert.
  function rechnen(sz,beiFortschritt){
    const {h,dt,gx,gy,gz,origin,n,x,sx,sy}=sz,t=sz.tool;
    const v=new Float64Array(3*n),C=new Float64Array(9*n),S=new Float64Array(9*n),vol=new Float64Array(n).fill(1);
    const G=gx*gy*gz,mass=new Float64Array(G),mom=new Float64Array(3*G);
    let skin=sz.skin,next=new Float64Array(skin.length);
    const inv=1/h,c4=4/(h*h),damp=Math.exp(-.65*dt);
    const {cos,sin,rise,side}=t,end=-1/rise;
    const L0=Math.hypot(end,1),L1=Math.sqrt(rise*rise+side*side+1);
    // Normalen in Griffelkoordinaten (u entlang Achse, v quer), gedreht in Tafelkoordinaten.
    const rot=(nu,nv,nz,l)=>[(nu*cos-nv*sin)/l,(nu*sin+nv*cos)/l,nz/l];
    const N=[rot(end,0,-1,L0),rot(rise,side,-1,L1),rot(rise,-side,-1,L1)];
    const lb=Math.hypot(rise,1),NB=rot(rise,0,-1,lb);
    const lengths=[L0,L1,L1];
    const gr=new Float64Array(9),old=new Float64Array(9);
    const wx=new Float64Array(3),wy=new Float64Array(3),wz=new Float64Array(3);
    const kb=new Int32Array(3),o0x=origin[0],o0y=origin[1],o0z=origin[2];
    function kernel(px,py,pz){
      let c=(px-o0x)*inv,b=Math.floor(c-.5);kb[0]=b;let f=c-b;wx[0]=.5*(1.5-f)*(1.5-f);wx[1]=.75-(f-1)*(f-1);wx[2]=.5*(f-.5)*(f-.5);
      c=(py-o0y)*inv;b=Math.floor(c-.5);kb[1]=b;f=c-b;wy[0]=.5*(1.5-f)*(1.5-f);wy[1]=.75-(f-1)*(f-1);wy[2]=.5*(f-.5)*(f-.5);
      c=(pz-o0z)*inv;b=Math.floor(c-.5);kb[2]=b;f=c-b;wz[0]=.5*(1.5-f)*(1.5-f);wz[1]=.75-(f-1)*(f-1);wz[2]=.5*(f-.5)*(f-.5);
    }
    // Abstände zu den drei Griffelflächen (negativ = im Griffel), Rückgabe der nächsten Fläche.
    const dist=new Float64Array(3);
    function faces(px,py,pz,zTip){
      const u=px*cos+py*sin,w=-px*sin+py*cos;
      dist[0]=(end*u+zTip-pz)/L0;dist[1]=(rise*u+side*w+zTip-pz)/L1;dist[2]=(rise*u-side*w+zTip-pz)/L1;
      return dist[0]>=dist[1]?(dist[0]>=dist[2]?0:2):(dist[1]>=dist[2]?1:2);
    }
    let lastMotion=0;
    for(let step=0;step<sz.steps;step++){
      mass.fill(0);mom.fill(0);
      for(let p=0;p<n;p++){
        const px=x[3*p],py=x[3*p+1],pz=x[3*p+2];kernel(px,py,pz);const bxI=kb[0],byI=kb[1],bzI=kb[2];
        const c=9*p,k=dt*c4*vol[p];
        const t00=C[c]-k*S[c],t01=C[c+1]-k*S[c+1],t02=C[c+2]-k*S[c+2];
        const t10=C[c+3]-k*S[c+3],t11=C[c+4]-k*S[c+4],t12=C[c+5]-k*S[c+5];
        const t20=C[c+6]-k*S[c+6],t21=C[c+7]-k*S[c+7],t22=C[c+8]-k*S[c+8];
        const vx=v[3*p],vy=v[3*p+1],vz=v[3*p+2];
        for(let i=0;i<3;i++){const dx=o0x+(bxI+i)*h-px;
          for(let j=0;j<3;j++){const dy=o0y+(byI+j)*h-py,wij=wx[i]*wy[j],row=((bxI+i)*gy+byI+j)*gz;
            for(let l=0;l<3;l++){const dz=o0z+(bzI+l)*h-pz,w=wij*wz[l],gi=row+bzI+l;
              mass[gi]+=w;
              mom[3*gi]+=w*(vx+t00*dx+t01*dy+t02*dz);
              mom[3*gi+1]+=w*(vy+t10*dx+t11*dy+t12*dz);
              mom[3*gi+2]+=w*(vz+t20*dx+t21*dy+t22*dz);}}}
      }
      const zTip=tipAt(sz,step+1),toolV=(zTip-tipAt(sz,step))/dt;
      for(let ix=0;ix<gx;ix++)for(let iy=0;iy<gy;iy++)for(let iz=0;iz<gz;iz++){
        const gi=(ix*gy+iy)*gz+iz,m=mass[gi];
        if(m<1e-10){mom[3*gi]=mom[3*gi+1]=mom[3*gi+2]=0;continue;}
        let ux=mom[3*gi]*damp/m,uy=mom[3*gi+1]*damp/m,uz=mom[3*gi+2]*damp/m;
        const X=origin[0]+ix*h,Y=origin[1]+iy*h,Z=origin[2]+iz*h;
        const f=faces(X,Y,Z,zTip);
        if(dist[f]<0){
          const w=-X*sin+Y*cos;
          const nn=f!==0&&Math.abs(w)<h*.001?NB:N[f];
          const vn=ux*nn[0]+uy*nn[1]+(uz-toolV)*nn[2];
          if(vn<0){ux-=vn*nn[0];uy-=vn*nn[1];uz-=vn*nn[2];}
        }
        if(ix<=4||ix>=gx-5)ux=0;
        if(iy<=4||iy>=gy-5)uy=0;
        if(iz<=4){ux=uy=uz=0;}
        mom[3*gi]=ux;mom[3*gi+1]=uy;mom[3*gi+2]=uz;
      }
      for(let p=0;p<n;p++){
        const px=x[3*p],py=x[3*p+1],pz=x[3*p+2];kernel(px,py,pz);const bxI=kb[0],byI=kb[1],bzI=kb[2];
        let vx=0,vy=0,vz=0,g00=0,g01=0,g02=0,g10=0,g11=0,g12=0,g20=0,g21=0,g22=0;
        for(let i=0;i<3;i++){const dx=o0x+(bxI+i)*h-px;
          for(let j=0;j<3;j++){const dy=o0y+(byI+j)*h-py,wij=wx[i]*wy[j],row=((bxI+i)*gy+byI+j)*gz;
            for(let l=0;l<3;l++){const dz=o0z+(bzI+l)*h-pz,w=wij*wz[l],gi=3*(row+bzI+l);
              const a=w*mom[gi],b=w*mom[gi+1],cc=w*mom[gi+2];
              vx+=a;vy+=b;vz+=cc;
              g00+=a*dx*c4;g01+=a*dy*c4;g02+=a*dz*c4;
              g10+=b*dx*c4;g11+=b*dy*c4;g12+=b*dz*c4;
              g20+=cc*dx*c4;g21+=cc*dy*c4;g22+=cc*dz*c4;}}}
        const c=9*p;
        C[c]=g00;C[c+1]=g01;C[c+2]=g02;C[c+3]=g10;C[c+4]=g11;C[c+5]=g12;C[c+6]=g20;C[c+7]=g21;C[c+8]=g22;
        const tr=g00+g11+g22;vol[p]*=Math.exp(dt*tr);
        // Spannungsrate mit Jaumann-Anteil wie ton.cpp.
        const o0=S[c],o1=S[c+1],o2=S[c+2],o3=S[c+3],o4=S[c+4],o5=S[c+5],o6=S[c+6],o7=S[c+7],o8=S[c+8];
        gr[0]=g00;gr[1]=g01;gr[2]=g02;gr[3]=g10;gr[4]=g11;gr[5]=g12;gr[6]=g20;gr[7]=g21;gr[8]=g22;
        old[0]=o0;old[1]=o1;old[2]=o2;old[3]=o3;old[4]=o4;old[5]=o5;old[6]=o6;old[7]=o7;old[8]=o8;
        let mean=0;
        for(let a=0;a<3;a++)for(let b=0;b<3;b++){
          let rate=shear*(gr[3*a+b]+gr[3*b+a])+(a===b?(bulk-2*shear/3)*tr:0);
          for(let m=0;m<3;m++)rate+=.5*((gr[3*a+m]-gr[3*m+a])*old[3*m+b]-old[3*a+m]*(gr[3*m+b]-gr[3*b+m]));
          S[c+3*a+b]=old[3*a+b]+dt*rate;if(a===b)mean+=S[c+3*a+b]/3;
        }
        let norm=0;
        for(let a=0;a<3;a++)for(let b=0;b<3;b++){const dev=S[c+3*a+b]-(a===b?mean:0);norm+=dev*dev;}
        const scale=Math.min(1,yieldStress/Math.sqrt(1.5*norm+1e-30));
        if(scale<1)for(let a=0;a<3;a++)for(let b=0;b<3;b++){const hy=a===b?mean:0;S[c+3*a+b]=hy+scale*(S[c+3*a+b]-hy);}
        let nx_=px+dt*vx,ny_=py+dt*vy,nz_=pz+dt*vz;
        // Kontakt am Teilchen wie contact() in ton.cpp.
        const f=faces(nx_,ny_,nz_,zTip);
        if(dist[f]<0){
          const u=nx_*cos+ny_*sin,w=-nx_*sin+ny_*cos;
          if(f!==0&&Math.abs(w)<h*.001){nz_=zTip+rise*u+side*Math.abs(w);vz=Math.min(vz,toolV+rise*(vx*cos+vy*sin));}
          else{const nn=N[f],vn=vx*nn[0]+vy*nn[1]+(vz-toolV)*nn[2],d=dist[f];
            nx_-=d*nn[0];ny_-=d*nn[1];nz_-=d*nn[2];
            if(vn<0){vx-=vn*nn[0];vy-=vn*nn[1];vz-=vn*nn[2];}}
        }
        x[3*p]=nx_;x[3*p+1]=ny_;x[3*p+2]=nz_;v[3*p]=vx;v[3*p+1]=vy;v[3*p+2]=vz;
      }
      // Oberfläche semi-Lagrange auf festen xy-Stützstellen (ton.cpp, Modus heightfield).
      lastMotion=0;
      const half=h/2;
      for(let j=0;j<sy;j++)for(let i=0;i<sx;i++){
        const q=j*sx+i,X=sz.bx0+i*half,Y=sz.by0+j*half,Z=skin[q];
        kernel(X,Y,Z);const bxI=kb[0],byI=kb[1],bzI=kb[2];let ux=0,uy=0,uz=0,weight=0;
        for(let a=0;a<3;a++)for(let b=0;b<3;b++){const row=((bxI+a)*gy+byI+b)*gz;
          for(let l=0;l<3;l++){const gi=row+bzI+l;if(mass[gi]<1e-9)continue;
            const w=wx[a]*wy[b]*wz[l];weight+=w;ux+=w*mom[3*gi];uy+=w*mom[3*gi+1];uz+=w*mom[3*gi+2];}}
        if(!(weight>0)){next[q]=Z;continue;}
        const bx=Math.max(0,Math.min(sx-1,(X-dt*ux/weight-sz.bx0)/half)),by=Math.max(0,Math.min(sy-1,(Y-dt*uy/weight-sz.by0)/half));
        const ii=Math.min(Math.floor(bx),sx-2),jj=Math.min(Math.floor(by),sy-2),fu=bx-ii,fw=by-jj,k=jj*sx+ii;
        let z=(1-fw)*((1-fu)*skin[k]+fu*skin[k+1])+fw*((1-fu)*skin[k+sx]+fu*skin[k+sx+1])+dt*uz/weight;
        const u=X*cos+Y*sin,w=-X*sin+Y*cos;
        z=Math.min(z,zTip+Math.max(end*u,rise*u+side*Math.abs(w)));
        next[q]=z;lastMotion=Math.max(lastMotion,Math.abs(z-Z));
      }
      [skin,next]=[next,skin];
      if(beiFortschritt&&(step%20===0||step===sz.steps-1))beiFortschritt(step+1,sz.steps,skin,zTip);
    }
    sz.skin.set(skin);
    return {lastMotion};
  }
  // Änderung der Oberfläche zurück auf die feine Tafel, am Kastenrand weich ausgeblendet (wie export_stempel.py).
  function anwenden(feld,nx,ny,sz,skin=sz.skin){
    const s=Griffel.schritt,half=sz.h/2,{cx,cy}=sz;
    const breite=(sz.sx-1)*half,hoehe=(sz.sy-1)*half,rand=Math.min(.6,breite/4,hoehe/4);
    const i0=Math.max(0,Math.ceil(cx+sz.bx0/s)),i1=Math.min(nx-1,Math.floor(cx+(sz.bx0+breite)/s));
    const j0=Math.max(0,Math.ceil(cy+sz.by0/s)),j1=Math.min(ny-1,Math.floor(cy+(sz.by0+hoehe)/s));
    for(let j=j0;j<=j1;j++)for(let i=i0;i<=i1;i++){
      const lx=(i-cx)*s-sz.bx0,ly=(j-cy)*s-sz.by0;
      const fx=lx/half,fy=ly/half;
      const ii=Math.max(0,Math.min(sz.sx-2,Math.floor(fx))),jj=Math.max(0,Math.min(sz.sy-2,Math.floor(fy)));
      const u=fx-ii,w=fy-jj,k=jj*sz.sx+ii;
      const d=q=>skin[q]-sz.skinStart[q];
      const delta=(1-w)*((1-u)*d(k)+u*d(k+1))+w*((1-u)*d(k+sz.sx)+u*d(k+sz.sx+1));
      const e=Math.min(lx,ly,breite-lx,hoehe-ly),t=Math.max(0,Math.min(1,e/rand));
      feld[j*nx+i]+=delta*t*t*(3-2*t);
    }
  }
  // Dieselbe Zeitschleife aus quellen/mpm.c als WebAssembly. Einmal je Seite übersetzt.
  let wasm=null;
  function wasmLaden(base64){
    if(wasm)return wasm;
    const bin=atob(base64),bytes=new Uint8Array(bin.length);
    for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
    wasm=new WebAssembly.Instance(new WebAssembly.Module(bytes),{}).exports;
    return wasm;
  }
  function rechnenWasm(sz,base64,beiFortschritt,stueck=40){
    const w=wasmLaden(base64),G=sz.gx*sz.gy*sz.gz,ns=sz.sx*sz.sy,n=sz.n;
    const groessen=[3*n,3*n,9*n,9*n,n,G,3*G,ns,ns,sz.steps+1];
    let ptr=(w.heap()+7)&~7;const start=[];
    for(const g of groessen){start.push(ptr);ptr+=8*g;}
    const fehlt=ptr-w.memory.buffer.byteLength;
    if(fehlt>0)w.memory.grow(Math.ceil(fehlt/65536));
    const F=(i)=>new Float64Array(w.memory.buffer,start[i],groessen[i]);
    F(0).set(sz.x);F(1).fill(0);F(2).fill(0);F(3).fill(0);F(4).fill(1);F(7).set(sz.skin);
    const tips=F(9);for(let i=0;i<=sz.steps;i++)tips[i]=tipAt(sz,i);
    const t=sz.tool,damp=Math.exp(-.65*sz.dt);let last=0;
    for(let from=0;from<sz.steps;from+=stueck){
      const steps=Math.min(stueck,sz.steps-from);
      last=w.rechnen(n,start[0],start[1],start[2],start[3],start[4],sz.gx,sz.gy,sz.gz,start[5],start[6],
        sz.sx,sz.sy,start[7],start[8],start[9],sz.h,sz.dt,sz.origin[0],sz.origin[1],sz.origin[2],sz.bx0,sz.by0,
        t.cos,t.sin,t.rise,t.side,damp,steps,from);
      if(beiFortschritt)beiFortschritt(from+steps,sz.steps,F(7),tips[from+steps]);
    }
    sz.skin.set(F(7));sz.x.set(F(0));
    return {lastMotion:last};
  }
  function eindruecken(feld,nx,ny,aktion,optionen){
    const sz=vorbereiten(feld,nx,ny,aktion,optionen);rechnen(sz);anwenden(feld,nx,ny,sz);return sz;
  }
  return {standard,vorbereiten,rechnen,rechnenWasm,anwenden,eindruecken,tipAt};
}
var Mpm=mpmFabrik();
if(typeof module!=='undefined')module.exports=Mpm;
