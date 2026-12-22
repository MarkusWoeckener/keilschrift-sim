# Aufruf: python lern.py <foto|licht4|tiefe> <Schritte>   lernt an tr1 bis tr4
import sys,time;from netz import *
art=sys.argv[1];N=int(sys.argv[2]);torch.set_num_threads(1);torch.manual_seed(0);r=np.random.default_rng(5)
X=[];Y=[]
for i in(1,2,3,4):a,b=laden(f'tr{i}');X.append(a);Y+=b
X=np.concatenate(X);net=Netz(4 if art=='licht4' else 1);opt=torch.optim.AdamW(net.parameters(),2e-3,weight_decay=1e-3);sch=torch.optim.lr_scheduler.OneCycleLR(opt,4e-3,N);t0=time.time()
def probe():
    i=r.integers(len(X));z=X[i];L=[list(l) for l in Y[i]]
    z,fl=schaden(z,r);x=aufnahme(z.astype(np.float32),r,art);return x.astype(np.float32),*ziel(L,fl)
for n in range(N):
    b=[probe() for _ in range(12)];x,H,V,M=[torch.from_numpy(np.stack(k)) for k in zip(*b)];l=verlust(net(x),H,V,M);opt.zero_grad();l.backward();nn.utils.clip_grad_norm_(net.parameters(),5);opt.step();sch.step()
    if n%100==0 or n==N-1:print(n,round(l.item(),3),round(time.time()-t0),flush=True)
torch.save(net.state_dict(),f'{ARBEIT}{art}.pt')
