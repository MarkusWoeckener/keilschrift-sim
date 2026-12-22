# Schäden, Beleuchtung, Netz und Trefferzählung. Arbeitsordner: Umgebungsvariable KEIL_ARBEIT
import os,numpy as np,cv2,json,torch,torch.nn as nn,torch.nn.functional as F
cv2.setNumThreads(1);S=160
ARBEIT=os.environ.get('KEIL_ARBEIT','/tmp/w')+'/'
def laden(n):
    a=np.fromfile(ARBEIT+n+'.f32',np.float32).reshape(-1,S,S);return a,json.load(open(ARBEIT+n+'.json'))
gb=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def rausch(r,s,n=S):
    k=max(2,int(n/s)+2);a=cv2.resize(r.standard_normal((k,k)).astype(np.float32),(n,n),interpolation=cv2.INTER_CUBIC);return a/(a.std()+1e-6)
def schaden(z,r,st=None):
    # Verwitterung: gleich für alle Aufnahmearten, weil sie an der Oberfläche passiert
    st=r.uniform(0,1) if st is None else st;z=gb(z,r.uniform(.4,.6+1.6*st));z=z+rausch(r,r.uniform(40,90))*r.uniform(0,.25)
    for s,a in((3,.012),(8,.025),(20,.04)):z=z+rausch(r,s)*r.uniform(.2,1)*a*(.4+1.6*st)
    fl=np.zeros((S,S),bool)
    if r.random()<.25+.5*st:
        m=rausch(r,r.uniform(15,45));t=np.quantile(m,1-r.uniform(.02,.05+.2*st));fl=m>t
        k=gb(fl.astype(np.float32),1);z=z*(1-k)+k*(gb(z,8)-r.uniform(.05,.35)+rausch(r,5)*.05+rausch(r,12)*.06)
    for _ in range(r.poisson(3*st)):
        p=r.uniform(0,S,2);w=r.uniform(0,6.28);L=[p]
        for _ in range(r.integers(4,30)):w+=r.normal()*.35;p=p+5*np.array([np.cos(w),np.sin(w)]);L.append(p)
        m=np.zeros((S,S),np.float32);cv2.polylines(m,[np.int32(np.array(L)*16)],False,1.,int(r.integers(1,4)),cv2.LINE_AA,4);z=z-gb(m,r.uniform(.5,1))*r.uniform(.05,.4)
    for _ in range(r.poisson(12*st)):
        x,y=r.uniform(0,S,2);m=np.zeros((S,S),np.float32);cv2.ellipse(m,(int(x),int(y)),(int(r.integers(1,7)),int(r.integers(1,5))),r.uniform(0,180),0,360,1.,-1);z=z-gb(m,1)*r.uniform(.03,.3)
    return z,fl
def schatten(z,az,el):
    # Schlagschatten: Fläche liegt im Schatten, wenn Richtung Licht etwas über den Strahl ragt
    s=np.zeros_like(z);t=np.tan(el)*.05
    for d in(2,4,6,9,13,18):
        M=np.float32([[1,0,d*np.cos(az)],[0,1,d*np.sin(az)]]);q=cv2.warpAffine(z,M,(S,S),flags=cv2.INTER_LINEAR|cv2.WARP_INVERSE_MAP,borderMode=cv2.BORDER_REPLICATE);s=np.maximum(s,q-z-d*t)
    return 1-np.clip(s/.03,0,1)
def bild(z,r,az,el,gem):
    gy,gx=np.gradient(z,.05);n=np.sqrt(gx*gx+gy*gy+1);amb,alb,kon=gem
    # Licht kommt aus Richtung (cos az, sin az) im Bild
    l=np.maximum((-gx*np.cos(az)-gy*np.sin(az))*np.cos(el)+np.sin(el),0)/n*schatten(z,az,el)
    ao=np.clip(1+(z-gb(z,5))*1.6,.3,1.3);return ((1-amb)*l+amb*ao)*alb
def norm(b):
    b=gb(b,.5)-gb(b,14);return b/np.sqrt(gb(b*b,25)+1e-5)
def aufnahme(z,r,art):
    alb=np.clip(1+.05*rausch(r,3)+.07*rausch(r,12)+.1*rausch(r,40),.4,1.6);gem=(r.uniform(.15,.55),alb,1)
    az=r.uniform(0,6.283);el=r.uniform(.3,.9);q=r.integers(1<<30);r2=np.random.default_rng(q);rn=lambda:r2.standard_normal((S,S)).astype(np.float32)*.02
    un=r2.uniform(.4,1.1)
    if art=='tiefe':d=z-gb(z,14);return (d+rn()*.5)[None]/.15
    if art=='licht4':return np.stack([norm(bild(z,r,k*np.pi/2+.3,.6,gem)+rn()) for k in range(4)])
    b=bild(z,r,az,el,gem)
    if r2.random()<.4:b=b+r2.uniform(.2,.6)*bild(z,r,az+r2.uniform(-1.5,1.5),el,gem)
    return norm(gb(b,un)+rn())[None]
class B(nn.Sequential):
    def __init__(s,a,b,d=1):super().__init__(nn.Conv2d(a,b,3,1,d,d,bias=False),nn.BatchNorm2d(b),nn.ReLU(True),nn.Conv2d(b,b,3,1,1,bias=False),nn.BatchNorm2d(b),nn.ReLU(True))
class Netz(nn.Module):
    def __init__(s,ch,w=20):
        super().__init__();s.a=nn.Sequential(nn.Conv2d(ch,w,5,2,2,bias=False),nn.BatchNorm2d(w),nn.ReLU(True));s.b=B(w,w);s.c=B(w,2*w);s.d=B(2*w,4*w);s.e=B(4*w,6*w);s.f=B(10*w,3*w);s.g=B(5*w,2*w);s.h=B(3*w,2*w);s.o=nn.Conv2d(2*w,6,1);s.o.bias.data[0]=-3.5
    def forward(s,x):
        p=lambda t:F.max_pool2d(t,2);u=lambda t:F.interpolate(t,scale_factor=2,mode='bilinear',align_corners=False)
        a=s.b(s.a(x));b=s.c(p(a));c=s.d(p(b));d=s.e(p(c));c=s.f(torch.cat([u(d),c],1));b=s.g(torch.cat([u(c),b],1));return s.o(s.h(torch.cat([u(b),a],1)))
def ziel(L,fl):
    H=np.zeros((80,80),np.float32);V=np.zeros((5,80,80),np.float32);M=np.zeros((80,80),np.float32);yy,xx=np.mgrid[:80,:80]
    for a,b,c,d,w in L:
        x,y=(a+c)/4,(b+d)/4;i,j=int(x),int(y)
        if not(0<=i<80 and 0<=j<80) or fl[min(S-1,2*j),min(S-1,2*i)]:continue
        g=np.exp(-((xx-i)**2+(yy-j)**2)/3.);n=g>H;H=np.maximum(H,g)
        m=n&(g>.45);M[m]=1
        for k,v in enumerate((a/2-xx,b/2-yy,c/2-xx,d/2-yy,np.full((80,80),w/2))):V[k][m]=v[m]/10
    return H,V,M
def verlust(o,H,V,M):
    p=torch.sigmoid(o[:,0]).clamp(1e-4,1-1e-4);pos=(H>.999).float();n=pos.sum().clamp(min=1)
    f=-(pos*(1-p)**2*p.log()+(1-pos)*(1-H)**4*p**2*(1-p).log()).sum()/n
    return f+2*((o[:,1:]-V).abs()*M[:,None]).sum()/M.sum().clamp(min=1)/1
def lesen(o,s=.1):
    # o: 6xhxw → Liste [wert, Spitze x,y, Kopf x,y, halb] in Eingabepixeln
    p=torch.sigmoid(o[0]);q=F.max_pool2d(p[None,None],3,1,1)[0,0];ys,xs=torch.where((p==q)&(p>s));r=[]
    for y,x in zip(ys.tolist(),xs.tolist()):
        v=o[1:,y,x].tolist();r.append([float(p[y,x]),2*(x+10*v[0]),2*(y+10*v[1]),2*(x+10*v[2]),2*(y+10*v[3]),20*v[4]])
    return sorted(r,reverse=True)
def treffer(D,G):
    P=[]
    for i,d in enumerate(D):
        for j,g in enumerate(G):
            m=np.hypot((d[1]+d[3]-g[0]-g[2])/2,(d[2]+d[4]-g[1]-g[3])/2);l=np.hypot(g[0]-g[2],g[1]-g[3]);k=np.hypot(d[1]-d[3],d[2]-d[4])
            w=abs((np.degrees(np.arctan2(d[2]-d[4],d[1]-d[3])-np.arctan2(g[1]-g[3],g[0]-g[2]))+180)%360-180)
            if m<.35*l and w<25 and .5<k/l<2:P.append((m/l,i,j))
    a,b=set(),set()
    for _,i,j in sorted(P):
        if i not in a and j not in b:a.add(i);b.add(j)
    return a,b
