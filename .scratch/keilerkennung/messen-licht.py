# Aufruf: python messen-licht.py <Netz>   Schwelle von den 5 Prüfseiten, Messung an den 10 Testseiten, je mit alter und mit vielfältiger Beleuchtung
import sys;mod=sys.argv[1];sys.argv=['x','flecken','1'];import runpy,netz;from echtdaten import *
torch.set_num_threads(1);neu=runpy.run_path(os.path.dirname(os.path.abspath(__file__))+'/lern-licht.py')['aufnahme2'];net=Netz(1);net.load_state_dict(torch.load(f'{ARBEIT}{mod}.pt'));net.eval()
def seite(s,art,seed):
    f=MED/s['med'];n=int(np.ceil(max(s['Z'].shape)*f/16)*16);netz.S=n;netz.rausch.__defaults__=(n,);Z,C,L=ausschnitt(s,np.float32([[f,0,0],[0,f,0]]),(n,n));r=np.random.default_rng(seed);Z=(Z*1.4).astype(np.float32)
    x=(neu(Z,r) if art=='neu' else netz.aufnahme(Z,r,'foto')).astype(np.float32)
    with torch.no_grad():o=net(torch.from_numpy(x[None]))[0]
    return [d for d in lesen(o,.05) if C[min(n-1,max(0,int((d[2]+d[4])/2))),min(n-1,max(0,int((d[1]+d[3])/2)))]],L.tolist()
def quote(E,s):
    t=f=n=0
    for D,G in E:d=[q for q in D if q[0]>=s];t+=len(treffer(d,G)[0]);f+=len(d);n+=len(G)
    return 2*t/(f+n),t/n,1-t/max(f,1)
T=seiten();E={(t,a):[seite(s,a,j) for s in T if s['teil']==t for j in(0,1)] for t in('val','test') for a in('alt','neu')}
s=max(np.arange(.1,.75,.05),key=lambda q:quote(E['val','alt']+E['val','neu'],q)[0]);print(f'{mod}: Schwelle {s:.2f}',*(f'| Testseiten, Licht {a}: gefunden {q[1]:.0%} falsch {q[2]:.0%}' for a in('alt','neu') for q in[quote(E['test',a],s)]),flush=True)
