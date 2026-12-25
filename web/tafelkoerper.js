'use strict';
// Körper der Tontafel: Größen, sichtbare Form und Oberfläche (benötigt THREE).
// Die Tonmodelle rechnen auf einem ebenen Feld in mm. Wölbung und Rauheit des natürlichen Tons kommen nur in der
// Anzeige dazu. So bleiben Schreiben, Umrissvorschau und Tonrechnung auf jeder Tafel gleich.
const TafelGroessen=(()=>{
  // Maße in mm nach echten Tafeln (Belege in .scratch/ton-scans/README.md), Eckradius, Stärke. maschen: jede wievielte Feldzelle einen
  // Netzpunkt bekommt.
  const alle={
    quittung:{name:'Quittung',breite:36,hoehe:38,ecke:2.4,staerke:18,maschen:2},
    liste:{name:'Liste',breite:40,hoehe:64,ecke:3,staerke:22,maschen:2},
    schule:{name:'Schultafel',breite:46,hoehe:78,ecke:3.4,staerke:22,maschen:2},
    brief:{name:'Brief',breite:52,hoehe:92,ecke:4,staerke:26,maschen:2}
  };
  const standard='quittung';
  // Größen früherer Fassungen, kleiner als echte Tafeln. Ihre Keile kommen in die Mitte der kleinsten Tafel (erneuern).
  const frueher={klein:{breite:14,hoehe:10},mittel:{breite:28,hoehe:20},gross:{breite:32,hoehe:36}};
  const masse={...alle,...frueher};
  for(const g of Object.values(masse)){g.nx=Math.round(g.breite/.025)+1;g.ny=Math.round(g.hoehe/.025)+1;}
  // Verlauf auf eine andere Größe übertragen: Alle Keile behalten ihren Abstand zur Tafelmitte. Passt ein früherer,
  // nicht mehr sichtbarer Eintrag nicht auf die neue Tafel, bleibt nur die sichtbare Tafel (gekuerzt).
  // null, wenn sichtbare Keile nicht passen.
  function umrechnen(journal,von,nach,wirksam){
    const dx=(alle[nach].nx-masse[von].nx)/2,dy=(alle[nach].ny-masse[von].ny)/2;
    const versetzt=a=>{
      if(a===null||a[0]==='weg')return a;
      const b=a.slice(),i=a[0]==='verschoben'?2:1;b[i]+=dx;b[i+1]+=dy;return b;
    };
    const passt=a=>{if(a===null||a[0]==='weg')return true;const i=a[0]==='verschoben'?2:1;
      return a[i]>=0&&a[i]<alle[nach].nx&&a[i+1]>=0&&a[i+1]<alle[nach].ny;};
    const actions=journal.actions.map(versetzt);
    if(actions.every(passt))return {actions,cursor:journal.cursor,gekuerzt:false};
    const start=journal.cursor?actions.lastIndexOf(null,journal.cursor-1)+1:0;
    const sichtbar=wirksam(actions.slice(start,journal.cursor)).map(e=>e.aktion);
    return sichtbar.every(passt)?{actions:sichtbar,cursor:sichtbar.length,gekuerzt:true}:null;
  }
  // Verlauf einer früheren Größe auf die kleinste Tafel übertragen. Dort passt jeder Keil, nichts geht verloren.
  function erneuern(journal){
    const id=journal.groesse??'klein';
    if(!Object.hasOwn(frueher,id))return journal;
    const {gekuerzt,...neu}=umrechnen(journal,id,standard,()=>[]);
    return {...journal,...neu,groesse:standard};
  }
  // Größe eines Verlaufs, null bei unbekannter. Verläufe ohne Angabe stammen von der früheren kleinen Tafel.
  return {alle,masse,standard,umrechnen,erneuern,von:id=>Object.hasOwn(masse,id??'klein')?id??'klein':null};
})();

function tafelKoerper(id,{einheit,natuerlich}){
  const {nx,ny,ecke,staerke,maschen:m}=TafelGroessen.alle[id],step=.025,hw=(nx-1)*step/2,hh=(ny-1)*step/2;
  function edge(y){
    const dy=Math.max(0,Math.abs(y)-hh+ecke);
    return hw-ecke+Math.sqrt(Math.max(0,ecke*ecke-dy*dy));
  }
  const cols=(nx-1)/m+1,rows=(ny-1)/m+1,n=cols*rows;
  const pos=new Float32Array(3*n),normal=new Float32Array(3*n),uv=new Float32Array(2*n),zelle=new Uint32Array(n);
  const index=new Uint32Array(6*(cols-1)*(rows-1));
  // Jede Zeile wird auf den gerundeten Rand begrenzt. Feldkoordinaten bleiben in mm.
  for(let r=0,q=0;r<rows;r++){
    const y=hh-r*m*step,ex=edge(y);
    for(let c=0;c<cols;c++,q++){
      const x=Math.max(-ex,Math.min(ex,c*m*step-hw));
      pos[3*q]=x;pos[3*q+1]=y;normal[3*q+2]=1;uv[2*q]=c/(cols-1);uv[2*q+1]=1-r/(rows-1);
      zelle[q]=(ny-1-r*m)*nx+Math.round((x+hw)/step);
    }
  }
  for(let r=0,k=0;r<rows-1;r++)for(let c=0;c<cols-1;c++){
    const a=r*cols+c,b=a+cols;
    index[k++]=a;index[k++]=b;index[k++]=a+1;index[k++]=b;index[k++]=b+1;index[k++]=a+1;
  }
  // Natürlicher Ton: leicht gewölbte Oberseite, zum Rand hin abgerundet, dazu unregelmäßige Rauheit in vier
  // Körnungen. Beides ist fest, also bei jedem Laden gleich.
  const form=new Float32Array(n),rau=new Float32Array(n);
  if(natuerlich){
    const kuppe=.04*Math.min(hw,hh),saum=ecke;
    // Abstand zum Rand, in den Ecken zum gerundeten Umriss.
    const abstand=(x,y)=>{const a=Math.abs(x)-hw+ecke,b=Math.abs(y)-hh+ecke;return a>0&&b>0?ecke-Math.hypot(a,b):ecke-Math.max(a,b);};
    for(const [welle,hub] of [[4,.03],[1.3,.014],[.4,.006],[.12,.0022]])rauschen(welle,hub);
    for(let q=0;q<n;q++){
      const x=pos[3*q],y=pos[3*q+1],u=x/hw,v=y/hh,d=abstand(x,y),t=Math.max(0,1-d/saum);
      form[q]=-kuppe*(u*u+v*v)/2-.75*ecke*(1-Math.sqrt(1-Math.min(1,t*t)*.96));
    }
  }
  // Glattes Rauschen: Zufallswerte auf einem Gitter der Weite welle, dazwischen weich überblendet.
  function rauschen(welle,hub){
    const gx=Math.ceil(2*hw/welle)+3,gy=Math.ceil(2*hh/welle)+3,g=new Float32Array(gx*gy);
    let seed=Math.round(welle*1000)+47;
    for(let i=0;i<g.length;i++){seed=(Math.imul(seed,1664525)+1013904223)>>>0;g[i]=((seed>>>8)/0xffffff*2-1)*hub;}
    for(let q=0;q<n;q++){
      const fx=(pos[3*q]+hw)/welle,fy=(pos[3*q+1]+hh)/welle,i=fx|0,j=fy|0,a=fx-i,b=fy-j,s=a*a*(3-2*a),t=b*b*(3-2*b),k=j*gx+i;
      rau[q]+=(1-t)*((1-s)*g[k]+s*g[k+1])+t*((1-s)*g[k+gx]+s*g[k+gx+1]);
    }
  }
  const geometry=new THREE.BufferGeometry(),aPos=new THREE.BufferAttribute(pos,3),aNormal=new THREE.BufferAttribute(normal,3);
  geometry.setAttribute('position',aPos);geometry.setAttribute('normal',aNormal);geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  geometry.setIndex(new THREE.BufferAttribute(index,1));
  geometry.boundingSphere=new THREE.Sphere(new THREE.Vector3(),Math.hypot(hw,hh)+2);
  // Seiten und Unterseite: Ringe vom Rand nach unten.
  const border=[];
  for(let c=0;c<cols;c++)border.push(c);
  for(let r=1;r<rows;r++)border.push(r*cols+cols-1);
  for(let c=cols-2;c>=0;c--)border.push((rows-1)*cols+c);
  for(let r=rows-2;r>0;r--)border.push(r*cols);
  const ringe=natuerlich?6:1,B=border.length,seite=new Float32Array(3*(B*(ringe+1)+1)),si=[];
  function rand(){
    for(let i=0;i<B;i++){
      const q=border[i],x=pos[3*q],y=pos[3*q+1],z=pos[3*q+2];
      for(let k=0;k<=ringe;k++){
        const t=k/ringe,o=3*(k*B+i);
        // Bauchig: erst etwas nach außen, unten nach innen.
        const zug=natuerlich?(.35*Math.sin(Math.PI*Math.min(1,t*1.15))-1.1*t*t*t)*Math.min(6,staerke)*.35:0;
        const l=Math.hypot(x,y)||1,f=natuerlich?1+zug/l:1-.025*t;
        seite[o]=x*f;seite[o+1]=y*f;seite[o+2]=z+(-staerke-z)*(natuerlich?Math.sin(Math.PI/2*t):t);
      }
    }
    seite[seite.length-1]=-staerke;
  }
  for(let k=0;k<ringe;k++)for(let i=0;i<B;i++){
    const j=(i+1)%B,a=k*B+i,b=k*B+j,c=a+B,d=b+B;si.push(a,b,c,b,d,c);
  }
  for(let i=0;i<B;i++)si.push(B*ringe+i,B*ringe+(i+1)%B,B*(ringe+1));
  const sides=new THREE.BufferGeometry(),aSeite=new THREE.BufferAttribute(seite,3);
  sides.setAttribute('position',aSeite);sides.setIndex(si);
  // Höhe eines Netzpunkts: Feld in mm plus Form. In Abdrücken glättet der Griffel die Rauheit.
  const hoehe=(feld,q)=>{const z=feld[zelle[q]]*einheit;return z+form[q]+rau[q]*(z<0?Math.max(.15,1+z/.08):1);};
  let gezeigt=null;
  // Feld anzeigen. Nur Zeilen, in denen sich etwas geändert hat, werden neu gerechnet und übertragen.
  function zeigen(feld){
    let r0=0,r1=rows-1;
    if(gezeigt){
      let a=0,b=feld.length-1;
      while(a<=b&&feld[a]===gezeigt[a])a++;
      if(a>b)return false;
      while(feld[b]===gezeigt[b])b--;
      r0=Math.max(0,Math.floor((ny-1-Math.floor(b/nx))/m)-1);r1=Math.min(rows-1,Math.ceil((ny-1-Math.floor(a/nx))/m)+1);
      gezeigt.set(feld);
    }else gezeigt=Int16Array.from(feld);
    for(let q=r0*cols,e=(r1+1)*cols;q<e;q++)pos[3*q+2]=hoehe(feld,q);
    const h=2*m*step;
    for(let r=Math.max(0,r0-1);r<=Math.min(rows-1,r1+1);r++)for(let c=0;c<cols;c++){
      const q=r*cols+c,l=c?q-1:q,o=c<cols-1?q+1:q,u=r?q-cols:q,d=r<rows-1?q+cols:q;
      const nxv=(pos[3*l+2]-pos[3*o+2])/h,nyv=(pos[3*d+2]-pos[3*u+2])/h,len=1/Math.hypot(nxv,nyv,1);
      normal[3*q]=nxv*len;normal[3*q+1]=nyv*len;normal[3*q+2]=len;
    }
    const von=Math.max(0,r0-1),bis=Math.min(rows-1,r1+1);
    for(const a of [aPos,aNormal]){a.addUpdateRange(3*von*cols,3*(bis-von+1)*cols);a.needsUpdate=true;}
    rand();aSeite.needsUpdate=true;sides.computeVertexNormals();
    return true;
  }
  return {id,nx,ny,hw,hh,step,edge,geometry,sides,zeigen,dispose(){geometry.dispose();sides.dispose();}};
}
if(typeof module!=='undefined')module.exports={TafelGroessen,tafelKoerper};
