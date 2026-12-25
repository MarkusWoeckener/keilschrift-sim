# Aufruf: python lern-licht.py <kontrolle|licht|flecken> <Schritte>   setzt auf foto_real auf, zur Hälfte echte Tafeln
# kontrolle: Beleuchtung wie bisher. licht: mehrere Lampen, weiche Schatten, Aufhellung. flecken: dasselbe mit fleckiger Oberfläche
import sys,time;import netz;from echtdaten import *
mod,N=sys.argv[1],int(sys.argv[2]);torch.set_num_threads(1);torch.manual_seed(2);r=np.random.default_rng(7);X=[];Y=[]
def farbe(r,n):  # Helligkeit der Oberfläche: glatte Schwankung, dazu scharf begrenzte Beläge und Sprenkel
    a=1+.05*rausch(r,3,n)+.07*rausch(r,12,n)+.1*rausch(r,40,n)
    if mod=='flecken' and r.random()<.7:
        for s,p,h in((r.uniform(6,25),.8,1),(r.uniform(2,5),.6,.5)):
            if r.random()<p:
                m=rausch(r,s,n)+.5*rausch(r,1.5,n);t=np.quantile(m,r.uniform(.3,.85));a=a*(1+h*r.uniform(-.45,.3)*gb((m>t).astype(np.float32),r.uniform(.5,1.2)))
    return np.clip(a,.3,1.7)
def aufnahme2(z,r):
    n=z.shape[0]
    if mod=='kontrolle':return netz.aufnahme(z,r,'foto')
    alb=farbe(r,n);gem=(r.uniform(.1,.6),alb,1);b=0
    for k in range(r.integers(1,4)):  # bis zu drei Lampen aus beliebigen Richtungen, jede unterschiedlich ausgedehnt
        az,el,br=r.uniform(0,6.283),r.uniform(.2,1.15),r.uniform(0,.5);g=1 if k==0 else r.uniform(.2,.9)
        for q in((0,) if br<.15 else (-1,0,1)):b=b+g*bild(z,r,az+q*br,el,gem)/(1 if br<.15 else 3)
    b=b/max(1e-3,float(np.quantile(b,.95)))
    if r.random()<.4:b=np.clip(b,0,r.uniform(.75,1))   # ausgebrannte Lichter
    b=np.clip(b,0,None)**r.uniform(.6,1.5)
    return norm(gb(b.astype(np.float32),r.uniform(.4,1.1))+r.standard_normal((n,n)).astype(np.float32)*.02)[None]
if __name__=='__main__':
    for i in(1,2,3,4):a,b=laden(f'tr{i}');X.append(a);Y+=b
    X=np.concatenate(X);net=Netz(1);net.load_state_dict(torch.load(ARBEIT+'foto_real.pt'));opt=torch.optim.AdamW(net.parameters(),1e-3,weight_decay=1e-3);sch=torch.optim.lr_scheduler.OneCycleLR(opt,2e-3,N,pct_start=.15);t0=time.time()
    T=[s for s in seiten() if s['teil']=='lern'];pw=np.array([len(s['L']) for s in T],float)**.7;pw/=pw.sum()
    def sim():
        i=r.integers(len(X));z,fl=schaden(X[i],r);return aufnahme2(z.astype(np.float32),r).astype(np.float32),*ziel(Y[i],fl),np.ones((80,80),np.float32)
    def real():
        s=T[r.choice(len(T),p=pw)];Z,C,L=ausschnitt(s,dreh(s,r,MED),(160,160));Z=Z*r.uniform(.9,2)
        if r.random()<.5:Z,_=schaden(Z,r,r.uniform(0,.35))
        H,V,M=ziel(L.tolist(),~C);return aufnahme2(Z.astype(np.float32),r).astype(np.float32),H,V,M,cv2.erode(C.astype(np.uint8),np.ones((9,9)))[::2,::2].astype(np.float32)
    def verl(o,H,V,M,Q):
        p=torch.sigmoid(o[:,0]).clamp(1e-4,1-1e-4);pos=(H>.999).float();n=pos.sum().clamp(min=1);f=-(pos*(1-p)**2*p.log()+Q*(1-pos)*(1-H)**4*p**2*(1-p).log()).sum()/n
        return f+2*((o[:,1:]-V).abs()*M[:,None]).sum()/M.sum().clamp(min=1)
    for n in range(N):
        b=[real() if k%2 else sim() for k in range(12)];x,*t=[torch.from_numpy(np.stack(k)) for k in zip(*b)];l=verl(net(x),*t);opt.zero_grad();l.backward();nn.utils.clip_grad_norm_(net.parameters(),5);opt.step();sch.step()
        if n%100==0 or n==N-1:print(n,round(l.item(),3),round(time.time()-t0),flush=True);torch.save(net.state_dict(),f'{ARBEIT}foto_{mod}.pt')
