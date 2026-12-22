# python lern2.py <foto|licht4|tiefe> <real|sim> <Schritte>   setzt auf dem nur simuliert gelernten Netz auf
import sys,time;from echtdaten import *
art,mod,N=sys.argv[1],sys.argv[2],int(sys.argv[3]);torch.set_num_threads(1);torch.manual_seed(1);r=np.random.default_rng(6);X=[];Y=[]
for i in(1,2,3,4):a,b=laden(f'tr{i}');X.append(a);Y+=b
X=np.concatenate(X);net=Netz(4 if art=='licht4' else 1);net.load_state_dict(torch.load(f'{ARBEIT}{art}.pt'));opt=torch.optim.AdamW(net.parameters(),1e-3,weight_decay=1e-3);sch=torch.optim.lr_scheduler.OneCycleLR(opt,2.5e-3,N,pct_start=.15);t0=time.time()
S=[s for s in seiten() if s['teil']=='lern'];pw=np.array([len(s['L']) for s in S],float)**.7;pw/=pw.sum()
def sim():
    i=r.integers(len(X));z,fl=schaden(X[i],r);return aufnahme(z.astype(np.float32),r,art).astype(np.float32),*ziel(Y[i],fl),np.ones((80,80),np.float32)
def real():
    s=S[r.choice(len(S),p=pw)];Z,C,L=ausschnitt(s,dreh(s,r,MED),(S0,S0));Z=Z*r.uniform(.9,2)
    if r.random()<.5:Z,_=schaden(Z,r,r.uniform(0,.35))
    H,V,M=ziel(L.tolist(),~C);return aufnahme(Z.astype(np.float32),r,art).astype(np.float32),H,V,M,cv2.erode(C.astype(np.uint8),np.ones((9,9)))[::2,::2].astype(np.float32)
S0=160
def verl(o,H,V,M,Q):
    p=torch.sigmoid(o[:,0]).clamp(1e-4,1-1e-4);pos=(H>.999).float();n=pos.sum().clamp(min=1);f=-(pos*(1-p)**2*p.log()+Q*(1-pos)*(1-H)**4*p**2*(1-p).log()).sum()/n
    return f+2*((o[:,1:]-V).abs()*M[:,None]).sum()/M.sum().clamp(min=1)
for n in range(N):
    b=[real() if mod=='real' and k%2 else sim() for k in range(12)];x,*t=[torch.from_numpy(np.stack(k)) for k in zip(*b)];l=verl(net(x),*t);opt.zero_grad();l.backward();nn.utils.clip_grad_norm_(net.parameters(),5);opt.step();sch.step()
    if n%100==0 or n==N-1:print(n,round(l.item(),3),round(time.time()-t0),flush=True);torch.save(net.state_dict(),f'{ARBEIT}{art}_{mod}.pt')
