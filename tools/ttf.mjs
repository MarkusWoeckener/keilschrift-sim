// Kleiner Leser für TrueType-Umrisse (glyf): liefert je Unicode-Zeichen die Konturen als Punktlisten.
// Nur was die Keilschrift-Schriften in web/schriften brauchen: cmap Format 12 und 4, einfache und zusammengesetzte Glyphen.
import {readFileSync} from 'node:fs';
export function liesSchrift(datei){
  const b=readFileSync(datei),d=new DataView(b.buffer,b.byteOffset,b.length),tab={};
  for(let i=0;i<d.getUint16(4);i++){const o=12+16*i;tab[b.toString('latin1',o,o+4)]=d.getUint32(o+8);}
  const upm=d.getUint16(tab.head+18),lang=d.getInt16(tab.head+50),nHM=d.getUint16(tab.hhea+34);
  const loca=g=>tab.glyf+(lang?d.getUint32(tab.loca+4*g):2*d.getUint16(tab.loca+2*g));
  const cmap=new Map();
  for(let i=0;i<d.getUint16(tab.cmap+2);i++){
    const o=tab.cmap+d.getUint32(tab.cmap+4+8*i+4),f=d.getUint16(o);
    if(f===12)for(let k=0;k<d.getUint32(o+12);k++){
      const p=o+16+12*k,a=d.getUint32(p),e=d.getUint32(p+4),g=d.getUint32(p+8);
      for(let c=a;c<=e;c++)cmap.set(c,g+c-a);
    }
  }
  const breite=g=>d.getUint16(tab.hmtx+4*Math.min(g,nHM-1));
  function roh(g){
    let o=loca(g);if(loca(g+1)===o)return [];
    const n=d.getInt16(o);o+=10;
    if(n<0){
      const aus=[];let flags;
      do{
        flags=d.getUint16(o);const teil=d.getUint16(o+2);o+=4;let dx,dy;
        if(flags&1){dx=d.getInt16(o);dy=d.getInt16(o+2);o+=4;}else{dx=d.getInt8(o);dy=d.getInt8(o+1);o+=2;}
        let m=[1,0,0,1];const f=()=>{const v=d.getInt16(o)/16384;o+=2;return v;};
        if(flags&8){const s=f();m=[s,0,0,s];}else if(flags&64)m=[f(),0,0,f()];else if(flags&128)m=[f(),f(),f(),f()];
        for(const k of roh(teil))aus.push(k.map(([x,y,an])=>[m[0]*x+m[2]*y+dx,m[1]*x+m[3]*y+dy,an]));
      }while(flags&32);
      return aus;
    }
    const ende=[];for(let i=0;i<n;i++,o+=2)ende.push(d.getUint16(o));
    o+=2+d.getUint16(o);const m=n?ende.at(-1)+1:0,fl=[];
    while(fl.length<m){const f=d.getUint8(o++);fl.push(f);if(f&8){let r=d.getUint8(o++);while(r--)fl.push(f);}}
    const achse=(kurz,gleich)=>{let v=0;return fl.map(f=>{
      if(f&kurz){const w=d.getUint8(o++);v+=f&gleich?w:-w;}else if(!(f&gleich)){v+=d.getInt16(o);o+=2;}return v;});};
    const X=achse(2,16),Y=achse(4,32),aus=[];let s=0;
    for(const e of ende){aus.push(X.slice(s,e+1).map((x,i)=>[x,Y[s+i],fl[s+i]&1]));s=e+1;}
    return aus;
  }
  // Quadratische Bögen in Strecken auflösen, doppelte Punkte entfernen.
  function flach(k,teile=4){
    const p=[];k.forEach((a,i)=>{p.push(a);const b=k[(i+1)%k.length];if(!a[2]&&!b[2])p.push([(a[0]+b[0])/2,(a[1]+b[1])/2,1]);});
    const s=p.findIndex(a=>a[2]);if(s<0)return [];
    const q=[...p.slice(s),...p.slice(0,s),p[s]],aus=[];
    for(let i=0;i<q.length-1;i++){
      if(q[i][2]){aus.push([q[i][0],q[i][1]]);continue;}
      const a=q[i-1],c=q[i],e=q[i+1];
      for(let t=1;t<teile;t++){const u=t/teile;aus.push([0,1].map(z=>(1-u)**2*a[z]+2*u*(1-u)*c[z]+u*u*e[z]));}
    }
    return aus.filter((a,i)=>{const v=aus[(i+aus.length-1)%aus.length];return aus.length<2||Math.hypot(a[0]-v[0],a[1]-v[1])>.5;});
  }
  return {upm,cmap,breite,konturen:g=>roh(g).map(k=>flach(k)).filter(k=>k.length>2)};
}
