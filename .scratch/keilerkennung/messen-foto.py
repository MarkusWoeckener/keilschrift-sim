# Netz (nur simuliert gelernt) auf das echte Foto, Schwelle aus der Simulation
# Aufruf: python messen-foto.py foto.pt <Schwelle> <web/haustiere/zeilen.png>   (Foto nicht im Repository)
import sys,json;from netz import *
import runpy;a=sys.argv[:];sys.argv=['x'];m=runpy.run_path(os.path.dirname(os.path.abspath(__file__))+'/../ton-aus-atf/foto-messen.py');G=[]
for g in m['R']:p=np.array(g[1:],float).reshape(3,2)-[100,200];G.append([*p[2],*((p[0]+p[1])/2),0])
net=Netz(1);net.load_state_dict(torch.load(ARBEIT+a[1]));net.eval();s=float(a[2])
I=cv2.imread(a[3],0).astype(np.float32)
for sk in(.22,.27,.316,.37,.43):
    b=cv2.resize(I,None,fx=sk,fy=sk,interpolation=cv2.INTER_AREA);h,w=[int(np.ceil(v/16)*16) for v in b.shape];b=cv2.copyMakeBorder(b,0,h-b.shape[0],0,w-b.shape[1],cv2.BORDER_REPLICATE)
    with torch.no_grad():o=net(torch.from_numpy(norm(b/255)[None,None].astype(np.float32)))[0]
    D=[[d[0],*(v/sk for v in d[1:])] for d in lesen(o,.05)]
    # nur Bereich der Handmaße werten (Zeichen dort vollständig vermessen)
    x=np.array(G);D=[d for d in D if any(np.hypot((d[1]+d[3]-g[0]-g[2])/2,(d[2]+d[4]-g[1]-g[3])/2)<90 for g in G)]
    z=[]
    for t in(s,s/2):
        d=[q for q in D if q[0]>=t];A,_=treffer(d,G);r=np.random.default_rng(1);zf=np.mean([len(treffer([[q[0],q[1]+u,q[2]+v,q[3]+u,q[4]+v,0] for q in d],G)[0]) for u,v in r.uniform(-1,1,(40,2))*[90,45]]);z.append(f'{len(A)}/45 bei {len(d)} Funden (Zufall {zf:.1f})')
    print(sk,' | '.join(z))
    json.dump(D,open(f'{ARBEIT}echt_{sk}.json','w'))
