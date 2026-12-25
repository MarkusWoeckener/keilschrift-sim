# Netze auf den Museumsfotos (met/keile.json): python messen-met.py <Ordner mit 11.217.12_0.jpg ...> [Netz:Schwelle ...]
# Maßstab: mittlere Keillänge auf 31 Pixel wie beim Lernen, dazu 20 % kleiner und größer
import sys,json;from netz import *
NETZE=[(q.split(':')[0],float(q.split(':')[1])) for q in sys.argv[2:]] or [('foto',.30),('foto_sim',.30),('foto_real',.25)]
M=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/met/keile.json'));E={}
def frei(D,U):  # Funde auf verwitterten Stellen weglassen
    return [d for d in D if not any(np.hypot((d[1]+d[3]-u[0]-u[2])/2,(d[2]+d[4]-u[1]-u[3])/2)<=.5*max(12,np.hypot(u[0]-u[2],u[1]-u[3])) for u in U)]
for n,s in NETZE:
    net=Netz(1);net.load_state_dict(torch.load(f'{ARBEIT}{n}.pt'));net.eval()
    for f in(.8,1,1.25):
        S=np.zeros(6)
        for a,m in M.items():
            G=m['keile'];g=np.array(G,float);sk=f*31/np.median(np.hypot(g[:,0]-g[:,2],g[:,1]-g[:,3]))
            b=cv2.resize(cv2.imread(f'{sys.argv[1]}/{a}_0.jpg',0).astype(np.float32),None,fx=sk,fy=sk,interpolation=cv2.INTER_AREA if sk<1 else cv2.INTER_CUBIC)
            h,w=[int(np.ceil(v/16)*16) for v in b.shape];b=cv2.copyMakeBorder(b,0,h-b.shape[0],0,w-b.shape[1],cv2.BORDER_REPLICATE)
            with torch.no_grad():o=net(torch.from_numpy(norm(b/255)[None,None].astype(np.float32)))[0]
            D=sorted(frei([[d[0],*(v/sk for v in d[1:])] for d in lesen(o,.05)],m['verwittert']),reverse=True);d=[q for q in D if q[0]>=s];r=np.random.default_rng(1)
            z=np.mean([len(treffer([[q[0],q[1]+u,q[2]+v,q[3]+u,q[4]+v,0] for q in d],G)[0]) for u,v in r.uniform(-1,1,(40,2))*[42,28]/sk])
            e=[len(G),len(treffer(d,G)[0]),len(d),z,len(treffer(D[:len(G)],G)[0]),min(len(D),len(G))];S+=e;E[f'{n} {f} {a}']=D
            print(f'{n:9} {f:4} {a}: {e[1]}/{e[0]} bei {e[2]} Funden, Zufall {z:.1f} | beste {e[5]}: {e[4]}')
        print(f'{n:9} {f:4} zusammen: {S[1]/S[0]:.0%} gefunden, {1-S[1]/S[2]:.0%} falsch, Zufall {S[3]/S[0]:.0%} | gleich viele Funde wie Keile: {S[4]/S[0]:.0%}\n',flush=True)
A=json.load(open(ARBEIT+'met.json')) if os.path.exists(ARBEIT+'met.json') else {};A.update(E);json.dump(A,open(ARBEIT+'met.json','w'))
