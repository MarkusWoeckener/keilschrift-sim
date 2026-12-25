import numpy as np,json,cv2,sys
from concurrent.futures import ThreadPoolExecutor
from lauf import sim
F={q:(r,i,f) for q,r,i,f in json.load(open('fit.json'))};W=[q for q in F if F[q][1]>.85]
K={q:dict(np.load(f'f{q}.npz')) for q in W}
yy,xx=np.mgrid[:190,:190]/20.;r_=np.zeros((190,190),bool);r_[10:-10,10:-10]=1
for q,k in K.items():
    k['v']=k['v'].astype(float);P=k['P'];k['tool']=(xx[...,None]*P[:,0]+yy[...,None]*P[:,1]+P[:,2]).max(-1);C=k['tool']<k['v'];l=cv2.connectedComponents(np.uint8(C))[1];z=k['C']&C;k['K']=K2=(l==np.bincount(l[z]).argmax()) if z.any() else C
    k['sd']=np.where(K2,-cv2.distanceTransform(np.uint8(K2),2,5)+.5,cv2.distanceTransform(np.uint8(~K2),2,5)-.5)/20;k['T']=-(k['tool']-k['v'])[K2].min();k['m']=k['eigen']&r_&(k['sd']<2)|(K2&r_)
def anw(k,d,rueck=0,saum=.3):   # wie Mpm.anwenden, Rückfederung steckt schon in der angepassten Form
    v,t=k['v'],k['tool'];ue=t-v;dd=np.where(d<0,d*np.minimum(1,np.maximum(k['sd'],0)/saum),d);return np.where(ue<0,ue,np.minimum(dd,np.maximum(0,ue)))
E_=np.arange(-.3,1.8,.1)
def werte(k,d):
    e=k['d'];a=k['m']&~k['C']&(k['sd']>.1)&(k['sd']<1.8);T=k['T'];pr=[(d-np.minimum(0,k['tool']-k['v']))[k['m']&(k['sd']>=x)&(k['sd']<x+.1)].mean()/T for x in E_]
    return [np.sqrt(np.mean((e-d)[a]**2))/T,d[a].sum()/e[a].sum() if abs(e[a].sum())>3 else np.nan,np.percentile(d[a],99)/T,np.corrcoef(e[a],d[a])[0,1] if d[a].std()>0 else 0]+pr
def druck(name,D,V):
    for fr in (True,False):
        R=np.array([werte(K[q],d) for q,d in zip(V,D) if bool(K[q]['frei'])==fr]);m=np.nanmedian(R,0);print(name.ljust(34),'frei   ' if fr else 'nachbar',len(R),'Fehler/T %.4f Vol/echt %.2f Höhe %.3f Korr %.2f |'%tuple(m[:4]),' '.join('%.0f'%(1000*x) for x in np.nanmean(R,0)[4:]),flush=True)
rng=np.random.default_rng(3);fr=[q for q in W if K[q]['frei']];na=[q for q in W if not K[q]['frei']]
V0=list(rng.permutation(fr)[:8])+list(rng.permutation(na)[:8])
V=[q for q in W if q not in V0]
def lauf(par,V=V):
    with ThreadPoolExecutor(4) as x:return list(x.map(lambda q:sim(K[q]['v'],K[q]['P'],thr=1,**{**par,**({'w':par['w']*K[q]['T'],'tv':par['tv']*K[q]['T']} if 'w' in par else {})}),V))
if __name__=='__main__':
    0 and druck('ECHT alle',[K[q]['d'] for q in W],W);druck('ECHT',[K[q]['d'] for q in V],V);druck('NULL',[np.minimum(0,K[q]['tool']-K[q]['v'])*K[q]['K'] for q in V],V)
    for s in sys.argv[1:]:
        D=lauf(eval('dict('+s+')'));druck(s+' roh',D,V);druck(s+' App',[anw(K[q],d) for q,d in zip(V,D)],V);np.save('D_'+s.replace(',','_')+'.npy',D)
