# Ergebnisbilder zu messen-met.py: python bild-met.py <Fotoordner> <Zielordner>   je Tafel die Funde von foto_real
# grün: richtig gefunden, orange: falscher Fund, blau: übersehen (Vermessung)
import sys,json;from netz import *
M=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/met/keile.json'));E=json.load(open(ARBEIT+'met.json'))
for a,m in M.items():
    I=cv2.imread(f'{sys.argv[1]}/{a}_0.jpg');G=m['keile'];g=np.array(G,float);l=np.median(np.hypot(g[:,0]-g[:,2],g[:,1]-g[:,3]));K=170/l
    p=np.array(G+m['verwittert'],float)[:,:4].reshape(-1,2);o=np.maximum(p.min(0)-.7*l,0).astype(int);u=(p.max(0)+.7*l).astype(int)
    b=cv2.resize(I[o[1]:u[1],o[0]:u[0]],None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC);D=[d[1:] for d in E[f'foto_real 1 {a}'] if d[0]>=.25];A,B=treffer([[0,*d] for d in D],G)
    L=[(q,(230,80,0)) for j,q in enumerate(G) if j not in B]+[(q,(0,110,255)) for j,q in enumerate(D) if j not in A]+[(q,(30,150,0)) for j,q in enumerate(D) if j in A]
    for q,c in L:
        t,h=[tuple(int(v) for v in (np.array(p)-o)*K) for p in(q[:2],q[2:4])]
        for f,d in(((255,255,255),13),(c,7)):cv2.arrowedLine(b,h,t,f,d,cv2.LINE_AA,tipLength=.18)
    cv2.imwrite(f'{sys.argv[2]}/Ergebnis-{a}.jpg',b,[1,88])
