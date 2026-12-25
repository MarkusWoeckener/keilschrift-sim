# Je Keil: Ausschnitt vorher/nachher und Griffel als Maximum aus drei Ebenen
import numpy as np,cv2,sys,json
from scipy import ndimage as nd
E=np.load('E.npy');s=20;out=[]
def richten(D,ring):
    y,x=np.nonzero(ring);f=lambda x,y:np.stack([x,y,np.ones_like(x,float),x*x/1e3,x*y/1e3,y*y/1e3],-1);k=np.linalg.lstsq(f(x,y),D[ring],rcond=None)[0];yy,xx=np.mgrid[:D.shape[0],:D.shape[1]];return f(xx,yy)@k
def drei(z,C):
    y,x=np.nonzero(cv2.erode(np.uint8(C),np.ones((3,3))));Q=np.c_[x/s,y/s,np.ones(len(x))];t=z[y,x];ok=~np.isnan(t);Q=Q[ok];t=t[ok];best=None;rng=np.random.default_rng(1);c=Q[:,:2].mean(0)
    for v in range(60):
        w0=rng.uniform(0,2*np.pi);P=[]
        for i in range(3):
            a=w0+2*np.pi*i/3+rng.uniform(-.6,.6);n=Q[:,:2]-c;m=np.cos(np.arctan2(n[:,1],n[:,0])-a)>.4
            if m.sum()<20:break
            P.append(np.linalg.lstsq(Q[m],t[m],rcond=None)[0])
        if len(P)<3:continue
        P=np.array(P)
        for it in range(25):
            k=(Q@P.T).argmax(1);r=np.abs((Q@P.T).max(1)-t);N=P.copy()
            for i in range(3):
                m=(k==i)&(r<np.percentile(r,92))
                if m.sum()>15:N[i]=np.linalg.lstsq(Q[m],t[m],rcond=None)[0]
            if np.abs(N-P).max()<1e-5:break
            P=N
        r=np.sqrt(np.mean(np.minimum(np.abs((Q@P.T).max(1)-t),.1)**2));fl=np.bincount(k,minlength=3)
        if fl.min()>.04*len(t) and (best is None or r<best[0]):best=(r,P)
    return best
gc={}
for q,e in enumerate(E):
    if e[5]>.02 or e[4]<.3 or e[4]>1.3:continue
    k,i,cx,cy=int(e[0]),int(e[1]),int(e[2]),int(e[3])
    if k not in gc:gc[k]=np.load(f'g{k}.npy')
    G=gc[k];R=95;y0,x0=cy-R,cx-R
    if y0<0 or x0<0 or cy+R>G.shape[1] or cx+R>G.shape[2]:continue
    v=G[i-1][y0:cy+R,x0:cx+R].astype(float);n=G[i][y0:cy+R,x0:cx+R].astype(float)
    d=n-v;W=~np.isnan(d)
    if W.mean()<.97:continue
    lab,_=nd.label((d-np.nanmedian(d)<-.05)&W);l=np.bincount(lab[R-8:R+8,R-8:R+8][lab[R-8:R+8,R-8:R+8]>0]) if (lab[R-8:R+8,R-8:R+8]>0).any() else None
    if l is None:continue
    M=lab==l.argmax();dist=cv2.distanceTransform(np.uint8(~M),2,5)/s;alle=lab>0;da=cv2.distanceTransform(np.uint8(~alle),2,5)/s
    ring=W&(da>1.8)&(dist<3.2)
    if ring.sum()<1500:continue
    gd=richten(d,ring);d=d-gd;  # Verzug der ganzen Tafel dem Vorher-Feld zuschlagen
    v=v+gd;yy,xx=np.mgrid[:2*R,:2*R];ref=np.nanmedian(v[ring]);v-=ref;n=n-ref
    C=nd.label((d<-.02)&W)[0];C=C==np.bincount(C[M]).argmax();b=drei(n,C)
    if b is None:continue
    P=b[1]
    # nur, wo kein anderer Keil des Schritts liegt
    eigen=W&(da<=dist+.01)&(dist<2.5)
    fil=lambda a:np.where(np.isnan(a),nd.median_filter(np.where(np.isnan(a),0,a),7),a)
    np.savez(f'k{q}.npz',v=fil(v),d=np.where(W,d,0),C=C,eigen=eigen,P=P,frei=e[6]<.02)
    out.append(q);print(q,k,i,'frei' if e[6]<.02 else 'nachbar','tief',round(e[4],2),'rms',round(b[0],4),'Neigung°',np.round(np.degrees(np.arctan(np.hypot(P[:,0],P[:,1]))),0))
json.dump(out,open('liste.json','w'))
