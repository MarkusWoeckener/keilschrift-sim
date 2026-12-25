# Prüfblätter als PDF: python pruefblatt.py <Fotoordner> <Zielordner> [Inventarnummer]
# Je Tafel eine Übersicht mit Seitenzahlen, dann jede Zeichengruppe groß: oben mit Pfeilen und Nummern, unten dasselbe Foto ohne alles.
# Pfeile und Nummern sind Vektoren und bleiben beim Vergrößern scharf. Nummern wie in met/keile.json (keile, dann verwittert).
import sys,os,json,cv2,numpy as np,matplotlib;matplotlib.use('Agg')
import matplotlib.pyplot as plt,matplotlib.patheffects as pe
from matplotlib.backends.backend_pdf import PdfPages
M=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/met/keile.json'))
F=['#d40000','#0050e0','#007a2f','#a800b8','#b85000']
def z(s):return [n for t in s.split() for n in(range(int(t.split('-')[0]),int(t.split('-')[-1])+1))]
R={'11.217.12':[('Zeile 1 und 2 links','1 7 8'),('Zeile 1 rechts','2-6'),('Zeile 2 rechts','9-11'),('Zeile 3 links','12-18'),('Zeile 3 rechts','19-24'),('Zeile 4 links','25-33'),('Zeile 4 Mitte','34-40'),('Zeile 4 rechts','41-48'),('Zeile 5 links','49-51'),('Zeile 5 Mitte','52-59'),('Zeile 5 rechts','60-65')],
'11.217.19':[('Zeile 1 links','1-3'),('Zeile 1 rechts','4-11'),('Zeile 2 links','12-15'),('Zeile 2 Mitte','16-21'),('Zeile 2 rechts','22-26'),('Zeile 3 links','27-34'),('Zeile 3 Mitte','35-40 110'),('Zeile 3 rechts, Teil 1','41-44'),('Zeile 3 rechts, Teil 2','45-54'),('Zeile 3 Rand, verwittert','100-109'),('Zeile 4 links','55-65'),('Zeile 4 rechts','66-71'),('Zeile 5 links, Teil 1','72-80'),('Zeile 5 links, Teil 2','81-84'),('Zeile 5 Mitte','85-90'),('Zeile 5 rechts, Teil 1','91-94 111'),('Zeile 5 rechts, Teil 2','95-99 112 113')],
'11.217.21':[('Zeile 1 links','1 2'),('Zeile 1 rechts','3-7'),('Zeile 2 links','8'),('Zeile 2 Mitte','9-16 76'),('Zeile 2 rechts, Teil 1','17-19 77'),('Zeile 2 rechts, Teil 2','20-26 78 79'),('Zeile 3 links','27-30'),('Zeile 3 rechts','31-35'),('Zeile 4 links','36-41 80 81'),('Zeile 4 Mitte','42-45 82'),('Zeile 4 rechts, Teil 1','46-49 93'),('Zeile 4 rechts, Teil 2','51-59'),('Zeile 4 Rand, verwittert','83-92'),('Zeile 5 links','50 60-68'),('Zeile 5 rechts','69-75')],
'60.172':[('Zeile 1, Teil 1','1-3'),('Zeile 1, Teil 2','4-8'),('Zeile 1, Teil 3','9-15'),('Zeile 1, Teil 4','16-20'),('Zeile 1, Teil 5','21-24 101-104'),('Zeile 2 links','25-30'),('Zeile 2 rechts','31-36 105-106'),('Zeile 3 links','37-43'),('Zeile 3 Mitte','44-50'),('Zeile 3 rechts','51-55 107-107'),('Zeile 4 links','56-60 108-108'),('Zeile 4 Mitte','61-62 109-110'),('Zeile 4 rechts, Teil 1','63-71 111-111'),('Zeile 4 rechts, Teil 2','72-74 112-115'),('Zeile 5 links','75-80'),('Zeile 5 Mitte, Teil 1','81-84'),('Zeile 5 Mitte, Teil 2','85-88'),('Zeile 5 rechts, Teil 1','89-94'),('Zeile 5 rechts, Teil 2','95-100')],
'86.11.248a':[('Zeile 1 links','1-7'),('Zeile 1 Mitte','8-11'),('Zeile 1 rechts','12-16'),('Zeile 2 links, Teil 1','17-24 106-111'),('Zeile 2 links, Teil 2','25-29 112-113'),('Zeile 2 Mitte','30-40'),('Zeile 2 rechts','41-43'),('Zeile 3 links','44-49'),('Zeile 3 Mitte','50-56'),('Zeile 3 rechts','57-65'),('Zeile 4 links','66-72'),('Zeile 4 Mitte','73-76'),('Zeile 4 rechts','77-82 114-114'),('Zeile 5 links','83-87'),('Zeile 5 Mitte, Teil 1','88-94'),('Zeile 5 Mitte, Teil 2','95-98'),('Zeile 5 rechts','99-105')]}
def abstand(p,a,b):
    t=np.clip(np.dot(p-a,b-a)/max(np.dot(b-a,b-a),1e-6),0,1);return np.hypot(*(p-a-t*(b-a)))
def nummern(Q,k):  # freie Plätze für die Nummern; k = Bildpunkte je Punkt Schriftgröße
    P={}
    for n,q in sorted(Q.items(),key=lambda e:np.hypot(e[1][0]-e[1][2],e[1][1]-e[1][3])):
        s,h=np.array(q[:2],float),np.array(q[2:4],float);best=None
        for t in(0,.25,.5,.75,1):
            for r in(11,17,25,35):
                for w in range(0,360,30):
                    p=h+t*(s-h)+r*k*np.array([np.cos(np.radians(w)),np.sin(np.radians(w))])
                    e=sum(max(0,23*k-np.hypot(*(p-o)))*6 for o in P.values())/k+sum(max(0,12*k-abstand(p,np.array(g[:2],float),np.array(g[2:4],float)))*2.5 for g in Q.values())/k+r*.5+t*7
                    if best is None or e<best[0]:best=(e,p,h+t*(s-h))
        P[n]=best[1];Q[n]=q+[best[2]]
    return P
def zeichne(ax,Q,k,verw):
    P=nummern(Q,k)
    for n,q in Q.items():
        c=F[n%len(F)];d=n in verw;rand=[pe.Stroke(linewidth=7,foreground='white'),pe.Normal()]
        s,h=np.array(q[:2],float),np.array(q[2:4],float);ax.plot(*zip(h,s),color=c,lw=3.2,ls=(0,(3,1.5)) if d else '-',path_effects=rand,solid_capstyle='round',zorder=3)
        u=(s-h)/np.hypot(*(s-h));v=np.array([-u[1],u[0]]);l=13*k;l=min(l,.45*np.hypot(*(s-h)));ax.fill(*zip(s+u*l*.15,s-u*l+v*l*.5,s-u*l-v*l*.5),fc=c,ec='white',lw=1.2,zorder=4)
        a=q[5];ax.plot(*zip(a,P[n]),color=c,lw=1.3,zorder=5)
        ax.text(*P[n],str(n),fontsize=19,fontweight='bold',color='white',ha='center',va='center',zorder=6,bbox=dict(boxstyle='round,pad=0.18',fc=c,ec='white',lw=1.2))
def feld(fig,I,x0,y0,x1,y1,kasten):  # Ausschnitt möglichst groß in den Kasten (Zoll) setzen
    X,Y,W,H=kasten;f=min(W/(x1-x0),H/(y1-y0));w,h=f*(x1-x0),f*(y1-y0);fw,fh=fig.get_size_inches()
    ax=fig.add_axes([(X+(W-w)/2)/fw,(Y+(H-h)/2)/fh,w/fw,h/fh]);v=max(1,150*f)
    a=I[y0:y1,x0:x1];ax.imshow(cv2.resize(a,None,fx=v,fy=v,interpolation=cv2.INTER_CUBIC),cmap='gray',vmin=0,vmax=255,extent=(x0-.5,x1-.5,y1-.5,y0-.5),interpolation='none');ax.set_xlim(x0-.5,x1-.5);ax.set_ylim(y1-.5,y0-.5);ax.axis('off');return ax,1/f/72
for a,m in M.items():
    if len(sys.argv)>3 and sys.argv[3]!=a:continue
    A=m['keile']+m['verwittert'];verw=set(range(len(m['keile'])+1,len(A)+1));g=[n for _,s in R[a] for n in z(s)];assert sorted(g)==list(range(1,len(A)+1)),(a,set(range(1,len(A)+1))^set(g),len(g))
    I=cv2.imread(f'{sys.argv[1]}/{a}_0.jpg',0)
    with PdfPages(f'{sys.argv[2]}/Pruefblatt-{a}.pdf') as pdf:
        p=np.array(A,float)[:,:4].reshape(-1,2);o=np.maximum(p.min(0)-32,0).astype(int);u=np.minimum(p.max(0)+32,[I.shape[1],I.shape[0]]).astype(int)
        fig=plt.figure(figsize=(8.27,11.69));fig.text(.5,.955,f'Prüfblatt {a}: Übersicht',ha='center',fontsize=20,fontweight='bold')
        fig.text(.07,.075,f'{len(m["keile"])} Keile'+(f', dazu {len(verw)} an verwitterten Stellen (gestrichelt)' if verw else '')+'. Der Pfeil zeigt vom Kopf zur Spitze.\nDie großen Zahlen sind Seitenzahlen. Dort steht die Zeichengruppe groß, darunter ohne Pfeile.\nBitte falsche und fehlende Keile mit Nummer nennen.\nFoto: The Metropolitan Museum of Art, gemeinfrei. Text: '+('CDLI '+m['cdli'] if m['cdli'] else 'CTMMA 1, Nr. 22a')+'.',fontsize=11.5,va='center',linespacing=1.5)
        ax,_=feld(fig,I,*o,*u,(.35,1.75,7.57,9.1))
        for i,(_,s) in enumerate(R[a]):  # Kasten je Zeichengruppe mit der Seitenzahl
            p=np.array([A[n-1][:4] for n in z(s)],float).reshape(-1,2);(x0,y0),(x1,y1)=p.min(0)-2,p.max(0)+2;c=F[i%len(F)]
            ax.add_patch(plt.Rectangle((x0,y0),x1-x0,y1-y0,fill=False,ec='white',lw=5));ax.add_patch(plt.Rectangle((x0,y0),x1-x0,y1-y0,fill=False,ec=c,lw=2.5))
            ax.text((x0+x1)/2,(y0+y1)/2,str(i+2),fontsize=20,fontweight='bold',color='white',ha='center',va='center',bbox=dict(boxstyle='round,pad=0.2',fc=c,ec='white',lw=1.5))
        pdf.savefig(fig);plt.close(fig)
        for i,(t,s) in enumerate(R[a]):
            N=z(s);p=np.array([A[n-1][:4] for n in N],float).reshape(-1,2);c0,c1=p.min(0),p.max(0);r=max(9,.13*max(c1-c0));x0,y0=np.maximum(c0-r,0).astype(int);x1,y1=np.minimum(np.ceil(c1+r),[I.shape[1],I.shape[0]]).astype(int)
            fig=plt.figure(figsize=(8.27,11.69));fig.text(.5,.962,f'Seite {i+2}: {t}',ha='center',fontsize=20,fontweight='bold')
            ax,k=feld(fig,I,x0,y0,x1,y1,(.3,5.75,7.67,5.3));zeichne(ax,{n:list(A[n-1]) for n in N},k,verw);feld(fig,I,x0,y0,x1,y1,(.3,.25,7.67,5.3));pdf.savefig(fig);plt.close(fig)
