# Aufruf: python messen-simulation.py <foto|licht4|tiefe>   misst an te (Zeichen, die im Training nicht vorkamen)
import sys;from netz import *
torch.set_num_threads(2);X,Y=laden('te');art=sys.argv[1];net=Netz(4 if art=='licht4' else 1);net.load_state_dict(torch.load(f'{ARBEIT}{art}.pt'));net.eval();E=[]
for i in range(200):
    r=np.random.default_rng(1000+i);z,fl=schaden(X[i],r);r=np.random.default_rng(5000+i);x=aufnahme(z.astype(np.float32),r,art).astype(np.float32)
    with torch.no_grad():o=net(torch.from_numpy(x[None]))[0]
    G=[l for l in Y[i] if not fl[min(159,max(0,int((l[1]+l[3])/2))),min(159,max(0,int((l[0]+l[2])/2)))]];E.append((lesen(o,.03),G))
b=None
for s in np.arange(.1,.8,.05):
    t=f=n=0
    for D,G in E:d=[q for q in D if q[0]>=s];a,_=treffer(d,G);t+=len(a);f+=len(d);n+=len(G)
    F=2*t/(f+n);b=max(b or (0,),(F,round(float(s),2),t/n,1-t/max(f,1),n))
print(art,'F1 %.2f Schwelle %.2f gefunden %.0f%% falsch %.0f%% von %d'%(b[0],b[1],100*b[2],100*b[3],b[4]))
