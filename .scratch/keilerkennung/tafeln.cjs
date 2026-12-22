// node tafeln.cjs <Ausgabe ohne Endung> <Startwert> <Anzahl> <0 Training | 1 Testzeichen>: Tafelausschnitte 8x8 mm mit bekannten Keilen, Höhenfeld der App
const fs=require('fs'),A=require('path').join(__dirname,'../../');globalThis.Griffel=require(A+'web/griffelform.js');const HF=require(A+'web/hoehenfeld.js');
globalThis.Keildaten=new Function(fs.readFileSync(A+'.scratch/ton-aus-atf/keile.js','utf8')+';return Keildaten')();
const TP=require(A+'.scratch/ton-aus-atf/plan.js');
const [,,out,seed,N,test]=process.argv;let s=+seed*7919+1;
const R=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296},U=(a,b)=>a+(b-a)*R(),G=()=>Math.sqrt(-2*Math.log(R()+1e-9))*Math.cos(6.2832*R());
const formen=[];for(const st of ['ob','ob','na'])for(const c of Object.keys(Keildaten[st].z)){if((c.codePointAt(c.length>2?2:0)%10===0)!==(test==='1'))continue;const f=TP.form(c,st);if(f&&f.keile.length<=14)formen.push(f);}
const n=321,h=.025,fd=fs.openSync(out+'.f32','w'),lab=[];
for(let t=0;t<+N;t++){
 const F=new Float32Array(n*n),K=[],sc=U(.75,1.25),rot=U(-.12,.12),cr=Math.cos(rot),sr=Math.sin(rot),pitch=3*sc*U(1,1.45),jit=U(.3,1.6);
 let y=U(-2.5,.5);const lin=[];
 for(;y<8;y+=pitch){if(R()<.5)lin.push(y-.12*sc);let x=U(-2,1);
  while(x<8.5){const f=formen[Math.floor(R()*formen.length)];const ax=U(.75,1.15);
   for(const k of f.keile){if(R()<.06)continue;let [sx,sy,kx,ky,b]=k;let dx=(sx-kx)*ax*sc,dy=(sy-ky)*sc,L=Math.hypot(dx,dy),w=Math.atan2(dy,dx)+G()*.09*jit,l=Math.max(.45,L*Math.exp(G()*.2*jit));if(L>2.2)l=Math.min(l,3);
    b=Math.max(.12,Math.min(.62,b*sc*Math.exp(G()*.2*jit+.1)));
    let hx=x+kx*ax*sc+G()*.09*jit,hy=y+ky*sc+G()*.09*jit;K.push([hx+l*Math.cos(w),hy+l*Math.sin(w),hx,hy,b]);}
   x+=f.breite*ax*sc+U(.1,.6)*sc;if(R()<.12)x+=U(.5,2);}}
 for(const ly of lin){const d=U(.05,.2),wv=U(0,6);for(let i=0;i<n;i++){const c=(ly+(i*h-4)*rot+.05*Math.sin(i*h+wv))/h;for(let j=Math.max(0,c-6|0);j<Math.min(n,c+7);j++){const z=-d+Math.abs(j-c)*h*1.2;if(z<0)F[j*n+i]=Math.min(F[j*n+i],z);}}}
 const L=[];
 for(const k of K){let [a,b,c,d,w]=k;const q=(x,y)=>[4+(x-4)*cr-(y-4)*sr,4+(x-4)*sr+(y-4)*cr];[a,b]=q(a,b);[c,d]=q(c,d);
  const mx=(a+c)/2,my=(b+d)/2;if(mx<-1||my<-1||mx>9||my>9)continue;
  const l=Math.hypot(a-c,b-d),wi=Math.min(Math.max(Math.asin(Math.min(1,w/l)),.07),.87),T=Math.min(.68,l*Math.sin(wi)*Math.cos(wi)),dr=Math.atan2(b-d,a-c),u=T*Math.tan(wi);
  Griffel.posen.q={stellung:'p',name:'',drehung:dr*180/Math.PI,tiefe:Math.max(.1,T+.0217),winkel:wi*180/Math.PI};
  HF.eindruecken(F,n,n,['q',Math.round((c+u*Math.cos(dr))/h),Math.round((d+u*Math.sin(dr))/h),wi*180/Math.PI]);
  if(mx>0&&my>0&&mx<8&&my<8)L.push([a,8-b,c,8-d,w].map(v=>+(v*20).toFixed(2)));}
 const o=new Float32Array(160*160);for(let j=0;j<160;j++)for(let i=0;i<160;i++){const p=(319-2*j-1)*n+2*i;o[j*160+i]=(F[p]+F[p+1]+F[p+n]+F[p+n+1])/4;}
 fs.writeSync(fd,Buffer.from(o.buffer));lab.push(L);}
fs.writeFileSync(out+'.json',JSON.stringify(lab));
