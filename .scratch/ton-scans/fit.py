import numpy as np,json,cv2
from scipy.optimize import least_squares
from concurrent.futures import ProcessPoolExecutor
def fit(q):
    k=dict(np.load(f'k{q}.npz'));v=k['v'];n=v+k['d'];C=k['C'];dist=cv2.distanceTransform(np.uint8(~C),2,5)/20
    m=(k['eigen']|C)&(dist<.8);y,x=np.nonzero(m);w=np.ones(len(x));Q=np.c_[x/20,y/20,np.ones(len(x))];V=v[m];N=n[m]
    c=np.array([95/20,95/20,0]);R=Q-c
    sub=np.arange(0,len(x),3)
    f=lambda p,s:np.clip(np.minimum(V[s],(R[s]@p.reshape(3,3).T).max(1))-N[s],-.25,.25)
    t=n[C];yy,xx=np.nonzero(C);mu=np.array([xx.mean(),yy.mean()])/20-c[:2];U=np.linalg.eigh(np.cov(np.c_[xx,yy].T))[1];best=None
    for basis in (U[:,1],-U[:,1],U[:,0],-U[:,0]):
        for hang,flach in ((2.5,.2),(1.2,.5)):
            u=basis;s=np.array([-u[1],u[0]]);P=[]
            for a,b in ((-hang,0),(flach,1),(flach,-1)):
                g=a*u+b*s;P+=[g[0],g[1],np.nanmin(t)*.8-g@mu+0]
            r=least_squares(f,P,args=(sub,),loss='soft_l1',f_scale=.03,max_nfev=60)
            if best is None or r.cost<best.cost:best=r
    P=best.x.reshape(3,3).copy();e=f(best.x,slice(None));P[:,2]-=P[:,:2]@c[:2]
    tool=(np.stack([np.mgrid[:190,:190][1]/20,np.mgrid[:190,:190][0]/20,np.ones((190,190))],-1)@P.T).max(-1);K2=(tool<v-.02)&(k['eigen']|C);iou=(K2&C).sum()/(K2|C).sum()
    np.savez(f'f{q}.npz',**{**k,'P':P});return q,float(np.sqrt(np.mean(e**2))),float(iou),bool(k['frei'])
if __name__=='__main__':
    L=json.load(open('liste.json'))
    with ProcessPoolExecutor(4) as x:R=list(x.map(fit,L))
    json.dump(R,open('fit.json','w'));A=np.array([[a,b,c,d] for a,b,c,d in R]);print('iou',np.round(np.percentile(A[:,2],[10,50,90]),2),'gut',(A[:,2]>.85).sum(),'davon frei',((A[:,2]>.85)&(A[:,3]>0)).sum(),'rms gut',np.median(A[A[:,2]>.85,1]))
