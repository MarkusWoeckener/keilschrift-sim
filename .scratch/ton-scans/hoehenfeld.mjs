import {readFileSync,writeFileSync} from 'node:fs';import vm from 'node:vm';
const c=vm.createContext({console,Math,Float32Array,Int32Array,Uint8Array,Float64Array});const D='../../web/';
for(const f of ['griffelform.js','hoehenfeld.js'])vm.runInContext(readFileSync(process.argv[4]&&f==='hoehenfeld.js'?process.argv[4]:D+f,'utf8'),c);
const L=JSON.parse(readFileSync('hf_in.json')).filter(o=>!process.env.KAL||o.kal),S=JSON.parse(readFileSync(process.argv[2])),out=[];
const H=vm.runInContext('Hoehenfeld',c),G=vm.runInContext('Griffel',c);
const n=380,V=L.map(o=>{const b=readFileSync(`hf_v${o.q}.bin`);return new Float32Array(b.buffer,b.byteOffset,n*n);});
const erg=new Float32Array(S.length*L.length*190*190);let z=0;
for(const p of S)L.forEach((o,k)=>{
  const P=o.P,sl=P.map(a=>Math.hypot(a[0],a[1])),h=sl.indexOf(Math.max(...sl)),r=P[h];
  // Achse zeigt vom Kopf weg
  const cos=-r[0]/sl[h],sin=-r[1]/sl[h];
  const other=[0,1,2].filter(i=>i!==h),A=Math.min(...other.map(i=>Math.abs(P[i][0]*cos+P[i][1]*sin)));
  // Spitze: Schnittpunkt der drei Ebenen
  const [a,b,d]=P,m=[[a[0]-b[0],a[1]-b[1]],[a[0]-d[0],a[1]-d[1]]],e=[b[2]-a[2],d[2]-a[2]],q=m[0][0]*m[1][1]-m[0][1]*m[1][0];
  const x=(e[0]*m[1][1]-m[0][1]*e[1])/q,y=(m[0][0]*e[1]-m[1][0]*e[0])/q;
  G.form=()=>({cos,sin,rise:A,side:1,tiefe:o.T,winkel:Math.atan(A)*180/Math.PI,unterseite:(dx,dy,zt)=>{const X=x+dx,Y=y+dy;return Math.max(...P.map(a=>a[0]*X+a[1]*Y+a[2]))+(zt+o.T);},
    rahmen:()=>[-x+.2,9.3-x,-y+.2,9.3-y]});
  const f=V[k].slice();H.eindruecken(f,n,n,['x',x/.025,y/.025,Math.atan(A)*180/Math.PI],{rueck:0,...p,...(p.rel?Object.fromEntries(['weite','abfall','rand','saum'].filter(w=>w in p).map(w=>[w,p[w]*o.T])):{}),rand:0});
  for(let j=0;j<190;j++)for(let i=0;i<190;i++){const g=(2*j)*n+2*i;erg[z++]=((f[g]+f[g+1]+f[g+n]+f[g+n+1])-(V[k][g]+V[k][g+1]+V[k][g+n]+V[k][g+n+1]))/4;}
});
writeFileSync(process.argv[3],Buffer.from(erg.buffer));
