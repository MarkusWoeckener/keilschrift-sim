# Aufruf: python messen-echt.py foto,foto_sim,foto_real <Prozessorkerne> <zeilen.png>   Schwelle von den Prüftafeln, Messung an Testtafeln, HS 1174 und Haustier-Foto
import sys,runpy;import netz;from echtdaten import *
torch.set_num_threads(int(sys.argv[2]));S0=seiten();mods=sys.argv[1].split(',')
def setN(n):netz.S=n;netz.rausch.__defaults__=(n,)
def lauf(net,art,Z,r):
    x=netz.aufnahme(Z.astype(np.float32),r,art).astype(np.float32)
    with torch.no_grad():return net(torch.from_numpy(x[None]))[0]
def seite(net,art,s,k,seed):
    f=MED/s['med']*k;h,w=s['Z'].shape;n=int(np.ceil(max(h,w)*f/16)*16);setN(n);Z,C,L=ausschnitt(s,np.float32([[f,0,0],[0,f,0]]),(n,n));r=np.random.default_rng(seed)
    o=lauf(net,art,Z*1.4,r);D=[d for d in lesen(o,.05) if C[min(n-1,max(0,int((d[2]+d[4])/2))),min(n-1,max(0,int((d[1]+d[3])/2)))]];return D,L.tolist()
def quote(E,s):
    t=f=n=0
    for D,G in E:d=[q for q in D if q[0]>=s];a,_=treffer(d,G);t+=len(a);f+=len(d);n+=len(G)
    return 2*t/(f+n),t/n,1-t/max(f,1),n
a=sys.argv[:];sys.argv=['x'];m=runpy.run_path(os.path.dirname(os.path.abspath(__file__))+'/../ton-aus-atf/foto-messen.py');GF=[]
for g in m['R']:p=np.array(g[1:],float).reshape(3,2)-[100,200];GF.append([*p[2],*((p[0]+p[1])/2),0])
I=cv2.imread(a[3],0).astype(np.float32)
def foto(net,sk,s):
    b=cv2.resize(I,None,fx=sk,fy=sk,interpolation=cv2.INTER_AREA);h,w=[int(np.ceil(v/16)*16) for v in b.shape];b=cv2.copyMakeBorder(b,0,h-b.shape[0],0,w-b.shape[1],cv2.BORDER_REPLICATE)
    with torch.no_grad():o=net(torch.from_numpy(netz.norm(b/255)[None,None].astype(np.float32)))[0]
    D=[[d[0],*(v/sk for v in d[1:])] for d in lesen(o,.05)];D=[d for d in D if any(np.hypot((d[1]+d[3]-g[0]-g[2])/2,(d[2]+d[4]-g[1]-g[3])/2)<90 for g in GF)]
    json.dump(D,open(f'{ARBEIT}{net.name}_echt_{sk}.json','w'));d=[q for q in D if q[0]>=s];return len(treffer(d,GF)[0]),len(d)
z0=np.load(ARBEIT+'scan.npy')
W=json.load(open(ARBEIT+'scan.json'));G0=[]
for q in W:
    q=np.array(q);h=(q[0]+q[1])/2;t=(q[3]+q[4])/2 if len(q)==6 else q[np.argmax(np.hypot(*(q-h).T))];G0.append([*t,*h,np.hypot(*(q[0]-q[1]))/2])
hull=cv2.convexHull(np.float32([p for q in W for p in q]))
def scan(net,art,s,f=.5):
    R=[]
    for i in range(3 if art=='tiefe' else 12):
        setN(512);z=cv2.resize(z0,None,fx=f,fy=f,interpolation=cv2.INTER_AREA)*f;h,w=z.shape;z=cv2.copyMakeBorder(z,0,512-h,0,512-w,cv2.BORDER_REPLICATE)
        D=[[d[0],*(v/f for v in d[1:])] for d in lesen(lauf(net,art,z,np.random.default_rng(i)),s)];D=[d for d in D if cv2.pointPolygonTest(hull,((d[1]+d[3])/2,(d[2]+d[4])/2),True)>-8];R.append((len(treffer(D,G0)[0]),len(D)))
    return np.mean(R,0)
for mo in mods:
    art=mo.split('_')[0];net=Netz(4 if art=='licht4' else 1);net.load_state_dict(torch.load(f'{ARBEIT}{mo}.pt'));net.eval();net.name=mo
    E={t:[seite(net,art,s,1,j) for s in S0 if s['teil']==t for j in((0,) if art=='tiefe' else (0,1,2))] for t in('val','test')}
    s=max(np.arange(.1,.75,.05),key=lambda q:quote(E['val'],q)[0]);q=quote(E['test'],s);print(f'{mo}: Schwelle {s:.2f} | Testtafeln F1 {q[0]:.2f} gefunden {q[1]:.0%} falsch {q[2]:.0%} (n={q[3]}) | HS 1174 Scan',*np.round(scan(net,art,s),1),end='')
    if art=='foto':print(' | Haustier-Foto',{k:foto(net,k,s) for k in(.27,.316,.37)},end='')
    print(flush=True)
