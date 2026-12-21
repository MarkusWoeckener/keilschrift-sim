# Aufruf: python3 foto-versuch.py <web/haustiere/zeilen.png>  (Foto nicht im Repository, siehe README der App)
# Versuch: Keile im Foto ohne Vorwissen finden (Schablonen aus dem Griffelmodell, normierte Korrelation) gegen belege.js
import sys,os,numpy as np,json,subprocess,math
from PIL import Image,ImageDraw
from concurrent.futures import ThreadPoolExecutor
BELEGE=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../web/haustiere/belege.js')
im=Image.open(sys.argv[1]).convert('L');A=np.asarray(im,np.float32);H,W=A.shape
gt=json.loads(subprocess.check_output(['node','-e',"const fs=require('fs');const s=new Function(fs.readFileSync('"+BELEGE+"','utf8')+';return sheepLesson')();console.log(JSON.stringify(Object.entries(s.occurrences).flatMap(([k,o])=>o.cuts.map(c=>[k,c.type,...c.points.flat()]))))"]))
G=[]
for g in gt:
    p=np.array(g[2:],float).reshape(3,2)-[100,200];m=(p[0]+p[1])/2;d=p[2]-m
    G.append((g[0],g[1],m,p[2],np.hypot(*(p[0]-p[1]))/2,math.degrees(math.atan2(d[1],d[0])),np.hypot(*d)))
print(len(G),'Keile vermessen')
import scipy.fft as F
def blur(a,s):
    x=np.arange(-int(3*s),int(3*s)+1);k=np.exp(-x*x/(2*s*s));k/=k.sum()
    p=len(x)//2;a=np.pad(a,p,mode='edge');a=np.apply_along_axis(lambda r:np.convolve(r,k,'valid'),0,a);return np.apply_along_axis(lambda r:np.convolve(r,k,'valid'),1,a)
B=blur(A,1)-blur(A,25)
S=(F.next_fast_len(H+260),F.next_fast_len(W+260))
FB=F.rfft2(B,S);FB2=F.rfft2(B*B,S);F1=F.rfft2(np.ones_like(B),S)
def schablone(L,h,w,az):
    # Griffelgrube: zwei Flanken und Kopffläche; Helligkeit = Normale·Licht
    R=int(max(L,h)+8);y,x=np.mgrid[-R:R+1,-R:R+1].astype(np.float32);c,s=math.cos(math.radians(w)),math.sin(math.radians(w))
    u=x*c+y*s+L/2;v=-x*s+y*c
    T=h*.7;kopf=-T+np.abs(u-L*.14)*0;z=np.maximum(-T+T*np.abs(v)/h+T*u/L,-T*u/(L*.12)*1.0);z=np.where((u<0)|(u>L)|(z>0),0,z)
    gy,gx=np.gradient(z);l=(math.cos(az),math.sin(az));n=np.sqrt(gx*gx+gy*gy+1);t=(-gx*l[0]-gy*l[1])*.8/n+.6/n-.6
    mask=(u>-7)&(u<L+5)&(np.abs(v)<h*(1-np.clip(u,0,L)/L)+7);return t*mask-(t[mask].mean()*mask),mask.astype(np.float32),R
def karte(L,h,w,az):
    t,m,R=schablone(L,h,w,az);k=F.irfft2(FB*np.conj(F.rfft2(t,S)),S)
    n=m.sum();m1=F.irfft2(FB*np.conj(F.rfft2(m,S)),S);m2=F.irfft2(FB2*np.conj(F.rfft2(m,S)),S)
    var=np.maximum(m2-m1*m1/n,n*9);c=k/np.sqrt(var*(t*t).sum());return np.roll(c,(R,R),(0,1))[:H,:W]
# Licht aus den vermessenen Keilen schätzen
def lokal(g,a):
    t,m,R=schablone(g[6],g[4],g[5],math.radians(a));c=(g[2]+g[3])/2;x,y=int(c[0]),int(c[1])
    P=np.pad(B,R+60)[y+60:y+61+2*R,x+60:x+61+2*R] if 0<=y<H and 0<=x<W else None
    if P is None or P.shape!=t.shape:return 0
    q=(P-(P*m).sum()/m.sum())*m;return float((q*t).sum()/np.sqrt((q*q).sum()*(t*t).sum()+1e-6))
W_=[(np.mean([lokal(g,a) for g in G]),a) for a in range(0,360,15)];bestaz=max(W_)
print('Licht',bestaz);az=math.radians(bestaz[1])
P=[(L,h,w) for L in (60,95,140,200) for h in (14,24,36) if .1<h/L<.62 for w in (0,12,35,55,90,100,-40,150,175)]
with ThreadPoolExecutor(4) as ex:K=list(ex.map(lambda p:karte(*p,az),P))
K=np.array(K);D=[]
M=K.copy();
top=np.argpartition(-M.max(0).ravel(),6000)[:6000];best=M.max(0).ravel();arg=M.argmax(0).ravel()
for q in top[np.argsort(-best[top])]:
    y,x=divmod(q,W);L,h,w=P[arg[q]]
    if all(math.hypot(x-d[0],y-d[1])>.3*min(L,d[2])+6 for d in D):D.append((x,y,L,h,w,best[q]))
    if len(D)>=120:break
def passt(d,g):
    c=(g[2]+g[3])/2;dw=abs((d[4]-g[5]+180)%360-180);return math.hypot(d[0]-c[0],d[1]-c[1])<.35*g[6] and dw<25 and .5<d[2]/g[6]<2
for n in (len(G),70,120):
    u=set();hit=0
    for d in D[:n]:
        j=next((j for j,g in enumerate(G) if j not in u and passt(d,g)),None)
        if j is not None:u.add(j);hit+=1
    print('beste',n,'Funde:',hit,'von',len(G),'gefunden,',n-hit,'falsch')
