# Aufruf: python3 foto-messen.py ergebnis.json [...]   Vergleicht gefundene Keile mit der Handmessung in belege.js.
# Treffer wie in foto-versuch.py: Mitte höchstens 0,35 Keillängen daneben, Richtung unter 25°, Länge 0,5- bis 2-fach.
import sys,os,json,subprocess,numpy as np
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../../web/haustiere/belege.js')
R=json.loads(subprocess.check_output(['node','-e',"const s=new Function(require('fs').readFileSync('"+B+"','utf8')+';return sheepLesson')();console.log(JSON.stringify(Object.entries(s.occurrences).flatMap(([k,o])=>o.cuts.map(c=>[k,...c.points.flat()]))))"]))
def mass(s,k):s,k=np.array(s,float),np.array(k,float);d=s-k;return (s+k)/2,np.degrees(np.arctan2(d[1],d[0])),np.hypot(*d)
G=[]
for g in R:
    p=np.array(g[1:],float).reshape(3,2)-[100,200];G.append((g[0],*mass(p[2],(p[0]+p[1])/2),np.hypot(*(p[0]-p[1]))/2))
def paare(D):
    P=sorted((np.hypot(*(d[0]-g[1]))/g[3],i,j) for i,d in enumerate(D) for j,g in enumerate(G) if np.hypot(*(d[0]-g[1]))<.35*g[3] and abs((d[1]-g[2]+180)%360-180)<25 and .5<d[2]/g[3]<2)
    a,b,t=set(),set(),[]
    for _,i,j in P:
        if i not in a and j not in b:a.add(i);b.add(j);t.append((i,j))
    return t
if __name__=='__main__':
    for f in sys.argv[1:]:
        K=json.load(open(f))['keile'];D=[mass(k['spitze'],k['kopf']) for k in K];t=paare(D)
        print(f,':',len(t),'von',len(G),'Handkeilen gefunden,',len(D)-len(t),'von',len(D),'Funden falsch')
        if t:
            e=np.array([[np.hypot(*(D[i][0]-G[j][1]))*3/190,abs((D[i][1]-G[j][2]+180)%360-180),abs(D[i][2]/G[j][3]-1)*100,abs(K[i]['halb']/G[j][4]-1)*100] for i,j in t])
            print('  Abweichung der Treffer (Median): Mitte %.2f mm-Näherung (190 px = 3 mm), Richtung %.0f°, Länge %.0f %%, Kopfbreite %.0f %%'%tuple(np.median(e,0)))
        print('  je Zeichen:',' '.join(f"{z} {sum(G[j][0]==z for _,j in t)}/{sum(g[0]==z for g in G)}" for z in dict.fromkeys(g[0] for g in G)))
        print('  Treffer-Nr.:',sorted(i for i,_ in t))
        if all('start' in k for k in K):print('  Startlage ohne Anpassung:',len(paare([mass(k['start'][:2],k['start'][2:]) for k in K])))
        r=np.random.default_rng(1);z=[]
        for _ in range(200):
            v={q:r.uniform(-1,1,2)*[90,45] for q in {(k['zeile'],k['nr']) for k in K}};z.append(len(paare([(d[0]+v[(k['zeile'],k['nr'])],d[1],d[2]) for d,k in zip(D,K)])))
        print('  Zufall (Zeichen verschoben):',round(np.mean(z),1))
