# Bilder zu messen-met.py: python bild-met.py <Fotoordner> <Zielordner>   Prüfblatt mit Nummern und Ergebnis von foto_real
import sys,json;from netz import *
M=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/met/keile.json'));E=json.load(open(ARBEIT+'met.json'));K=4;Z=[]
def pfeil(b,q,c,o,d=2):cv2.arrowedLine(b,*[tuple(int(v) for v in (np.array(p)-o)*K) for p in(q[2:4],q[:2])],c,d,cv2.LINE_AA,tipLength=.15)
for a,m in M.items():
    I=cv2.imread(f'{sys.argv[1]}/{a}_0.jpg');G=m['keile'];p=np.array(G+m['verwittert'],float)[:,:4].reshape(-1,2);o=np.maximum(p.min(0)-30,0).astype(int);u=(p.max(0)+30).astype(int)
    leer=cv2.resize(I[o[1]:u[1],o[0]:u[0]],None,fx=K,fy=K,interpolation=cv2.INTER_CUBIC);b=leer.copy();n=0
    for L,c in((G,(0,0,220)),(m['verwittert'],(220,110,0))):
        for q in L:
            n+=1;pfeil(b,q,c,o);x,y=[int(v) for v in((np.array(q[2:4])-o)*K)]
            for f,d in(((255,255,255),5),(c,2)):cv2.putText(b,str(n),(x-10,y-4),0,.62,f,d,cv2.LINE_AA)
    cv2.imwrite(f'{sys.argv[2]}/Pruefblatt-{a}.png',b)
    D=[d for d in E[f'foto_real 1 {a}'] if d[0]>=.25];A,B=treffer(D,G)
    # grün: richtig gefunden, orange: falscher Fund, blau: übersehen (Vermessung)
    b=leer.copy()
    for j,g in enumerate(G):
        if j not in B:pfeil(b,g,(230,90,0),o)
    for j,d in enumerate(D):pfeil(b,d[1:],(40,160,0) if j in A else (0,120,255),o,3 if j in A else 2)
    Z.append(cv2.copyMakeBorder(cv2.resize(b,(int(b.shape[1]*1500/b.shape[0]),1500),interpolation=cv2.INTER_AREA),0,0,0,20,cv2.BORDER_CONSTANT,value=(255,255,255)))
cv2.imwrite(sys.argv[2]+'/Ergebnis-Museumsfotos.png',np.hstack(Z))
