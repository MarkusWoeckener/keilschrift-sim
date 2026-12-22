# ATF-Lage + Zeichenform (Weg 2), bestätigt durch das angelernte Netz (Weg 3)
# Aufruf: python messen-varianten.py [foto_sim|foto_real]   vergleicht die Ausgaben schrift/fremd/beide/eigen.json, allein und mit dem Netz (vorher messen-foto.py)
import sys,json;from netz import *;VOR=sys.argv[1]+'_' if len(sys.argv)>1 else ''
import runpy;sys.argv=['x'];m=runpy.run_path(os.path.dirname(os.path.abspath(__file__))+'/../ton-aus-atf/foto-messen.py');G=[]
for g in m['R']:p=np.array(g[1:],float).reshape(3,2)-[100,200];G.append([*p[2],*((p[0]+p[1])/2),0])
def aehnlich(a,b,c,w):
    l=np.hypot(b[0]-b[2],b[1]-b[3]);k=np.hypot(a[0]-a[2],a[1]-a[3]);d=np.hypot((a[0]+a[2]-b[0]-b[2])/2,(a[1]+a[3]-b[1]-b[3])/2)
    an=abs((np.degrees(np.arctan2(a[1]-a[3],a[0]-a[2])-np.arctan2(b[1]-b[3],b[0]-b[2]))+180)%360-180);return d/l if d<c*l and an<w and .4<k/l<2.5 else None
for f in('schrift','fremd','beide','eigen'):
    K=json.load(open(f'{ARBEIT}{f}.json'))['keile'];S=[k['start'] for k in K];print(f,'allein: %d von %d'%(len(treffer([[0,*s,0] for s in S],G)[0]),len(S)))
    for sk in('0.316','0.37'):
        N=json.load(open(f'{ARBEIT}{VOR}echt_{sk}.json'));P=sorted((v-.3*n[0],i,j) for i,s in enumerate(S) for j,n in enumerate(N) if (v:=aehnlich(n[1:5],s,.5,35)) is not None);a={};b=set()
        for _,i,j in P:
            if i not in a and j not in b:a[i]=j;b.add(j)
        best=[N[j] for j in a.values()];alle=best+[[0,*s,0] for i,s in enumerate(S) if i not in a]
        print(f,sk,'nur bestätigte: %d von %d Funden'%(len(treffer(best,G)[0]),len(best)),'| alle: %d von %d'%(len(treffer(alle,G)[0]),len(alle)))
