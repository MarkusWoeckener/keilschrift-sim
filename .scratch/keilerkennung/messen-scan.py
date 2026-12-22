# Aufruf: python messen-scan.py foto <Schwelle> licht4 <Schwelle> tiefe <Schwelle>   misst an HS 1174 (vorher scan.py)
import sys,json;import netz;from netz import *
torch.set_num_threads(2);z0=np.load(ARBEIT+'scan.npy');W=json.load(open(ARBEIT+'scan.json'))
def keil(q):
    q=np.array(q);h=(q[0]+q[1])/2;t=(q[3]+q[4])/2 if len(q)==6 else q[np.argmax(np.hypot(*(q-h).T))];return [*t,*h,np.hypot(*(q[0]-q[1]))/2]
G0=[keil(q) for q in W];hull=cv2.convexHull(np.float32([p for q in W for p in q]))
Nz={};N=512
for a,s in zip(sys.argv[1::2],sys.argv[2::2]):n=Netz(4 if a=='licht4' else 1);n.load_state_dict(torch.load(ARBEIT+a+'.pt'));Nz[a]=(n.eval(),float(s))
netz.S=N;netz.rausch.__defaults__=(N,)
def gut(f,r,art):
    z=cv2.resize(z0,None,fx=f,fy=f,interpolation=cv2.INTER_AREA)*f;h,w=z.shape;z=cv2.copyMakeBorder(z,0,N-h,0,N-w,cv2.BORDER_REPLICATE).astype(np.float32);n,s=Nz[art]
    x=netz.aufnahme(z,r,art).astype(np.float32)
    with torch.no_grad():o=n(torch.from_numpy(x[None]))[0]
    D=[[d[0],*(v/f for v in d[1:])] for d in lesen(o,s)];D=[d for d in D if cv2.pointPolygonTest(hull,((d[1]+d[3])/2,(d[2]+d[4])/2),True)>-8]
    a,_=treffer(D,G0);r1=np.random.default_rng(1);zf=np.mean([len(treffer([[q[0],q[1]+u,q[2]+v,q[3]+u,q[4]+v,0] for q in D],G0)[0]) for u,v in r1.uniform(-1,1,(10,2))*45]);return len(a),len(D),zf,D,x
if __name__=='__main__':
  for art in Nz:
    for f in(.4,.5,.6,.7):
        R=[gut(f,np.random.default_rng(i),art) for i in range(3 if art=='tiefe' else 12)];t,d,zf=[np.mean([q[k] for q in R]) for k in range(3)]
        print(f'{art} Maßstab {f}: {t:.1f} von 99 gefunden, {100*(1-t/max(d,1)):.0f}% von {d:.0f} Funden falsch, Zufall {zf:.1f}, Spanne {min(q[0] for q in R)}-{max(q[0] for q in R)}',flush=True)
