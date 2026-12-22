# echte Tafelseiten: Höhe aus der Darstellung zurückgerechnet, Keile als [Spitze, Kopf, halbe Kopfbreite]
import pickle;from netz import *
RI={'a':90,'b':0,'c':45,'d':-45,'f':135,'e':-160}
TEST=['HS_1174','HS_907','HS_800','HS_2251','HS_770','HS_1014','HS_892'];VAL=['HS_901','HS_762','HS_960']
def hoehe(M,C,r=8,eps=.01):
    g=np.median(M[C]);I=cv2.copyMakeBorder(np.where(C,M-g,0).astype(np.float32),128,128,128,128,cv2.BORDER_REPLICATE);fy=np.fft.fftfreq(I.shape[0])[:,None];fx=np.fft.rfftfreq(I.shape[1])[None];H=1-np.exp(-2*np.pi**2*r*r*(fy**2+fx**2))
    return (np.fft.irfft2(np.fft.rfft2(I)*H/(H*H+eps),s=I.shape)[128:-128,128:-128]*.0016).astype(np.float32)
def keil(t,p):
    if len(p)==6:h=(p[0]+p[1])/2;s=(p[3]+p[4])/2;return [*s,*h,np.hypot(*(p[0]-p[1]))/2]
    if len(p)!=4:return None
    e=[(p[i]+p[(i+1)%4])/2 for i in range(4)];b=[np.hypot(*(p[i]-p[(i+1)%4])) for i in range(4)];k=[]
    for i in range(4):   # Kante i ist Kopf, i+2 Spitze
        d=e[(i+2)%4]-e[i];l=np.hypot(*d);w=np.degrees(np.arctan2(d[1],d[0]))
        if t in RI:g=abs((w-RI[t]+180)%360-180)/20-l/(b[i]+1)*.8
        else:g=-l/(b[i]+1)-1.5*np.log((b[i]+1)/(b[(i+2)%4]+1))
        k.append((g,i))
    i=min(k)[1];d=e[(i+2)%4]-e[i]
    if t not in RI and np.cos(np.arctan2(d[1],d[0])-np.pi/6)<0:i=(i+2)%4   # Winkelhaken: einheitlich nach rechts unten
    return [*e[(i+2)%4],*e[i],b[i]/2]
def seiten():
    D=pickle.load(open(ARBEIT+'real.pkl','rb'));R=[]
    for f,(M,C,W) in D.items():
        L=[]
        for t,p in W:
            q=p.astype(int);q[:,0]=q[:,0].clip(0,M.shape[1]-1);q[:,1]=q[:,1].clip(0,M.shape[0]-1)
            if C[q[:,1],q[:,0]].all() and t!='x':
                k=keil(t,p)
                if k and np.hypot(k[0]-k[2],k[1]-k[3])>5:L.append(k)
        if len(L)<10:continue
        L=np.array(L,np.float32);l=np.median(np.hypot(L[:,0]-L[:,2],L[:,1]-L[:,3]));tb=f.rsplit('_',2)[0]
        R.append(dict(f=f,teil='test' if tb in TEST else 'val' if tb in VAL else 'lern',Z=hoehe(M,C),C=cv2.erode(C.astype(np.uint8),np.ones((5,5))),L=L,med=float(l)))
    return R
def ausschnitt(s,A,n):
    # A: 2x3 Quelle→Ziel, n: Zielgröße (h,w)
    k=np.sqrt(abs(np.linalg.det(A[:,:2])));Z=cv2.warpAffine(gb(s['Z'],max(.3,.4/k)),A,(n[1],n[0]),flags=cv2.INTER_LINEAR,borderValue=0)*k*1.181
    C=cv2.warpAffine(s['C'],A,(n[1],n[0]),flags=cv2.INTER_NEAREST,borderValue=0);P=s['L'][:,:4].reshape(-1,2)@A[:,:2].T+A[:,2]
    return Z,C>0,np.concatenate([P.reshape(-1,4),s['L'][:,4:]*k],1)
def dreh(s,r,med):
    k=med/s['med']*r.uniform(.7,1.35);w=r.uniform(-.17,.17);c=s['L'][r.integers(len(s['L']))];c=(c[:2]+c[2:4])/2+r.uniform(-40,40,2)
    R=k*np.array([[np.cos(w),-np.sin(w)],[np.sin(w),np.cos(w)]]);return np.concatenate([R,(np.array([80,80])-R@c)[:,None]],1).astype(np.float32)
MED=33.
