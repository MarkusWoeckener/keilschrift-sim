# Prüfblätter als PDF: python pruefblatt.py <Fotoordner> <Zielordner> [Inventarnummer]   (braucht reportlab und pypdf)
# Je Tafel eine Anleitung, eine Übersicht mit Seitenzahlen, dann jede Zeichengruppe groß (oben mit Pfeilen und Nummern,
# unten dasselbe Foto mit Raster für fehlende Keile) und ein ausfüllbarer Antwortbogen.
# Pfeile und Nummern sind Vektoren und bleiben beim Vergrößern scharf. Nummern wie in met/keile.json (keile, dann verwittert).
import sys,os,io,json,cv2,numpy as np,matplotlib;matplotlib.use('Agg')
import matplotlib.pyplot as plt,matplotlib.patheffects as pe
from matplotlib.backends.backend_pdf import PdfPages
M=json.load(open(os.path.dirname(os.path.abspath(__file__))+'/met/keile.json'))
F=['#d40000','#0050e0','#007a2f','#a800b8','#b85000']
# Reihenfolge der Blätter: (Nummer im Museum, Seite, Text)
B={'60.172':(325091,'Vorderseite','CDLI P108725 (CTMMA 1, 41)'),'86.11.248a':(321823,'Rückseite','CTMMA 1, 22a'),'11.217.12':(322456,'Vorderseite','CDLI P108698 (CTMMA 1, 14)'),'11.217.19':(322463,'Vorderseite','CDLI P108702 (CTMMA 1, 18)'),'11.217.21':(322465,'Vorderseite','CDLI P108711 (CTMMA 1, 26)')}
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
def raster(ax,x0,y0,x1,y1,k):  # Spalten A, B, … und Zeilen 1, 2, …; rund sieben Felder auf der langen Seite
    c=max(x1-x0,y1-y0)/7;nx,ny=max(2,round((x1-x0)/c)),max(2,round((y1-y0)/c));cx,cy=(x1-x0)/nx,(y1-y0)/ny
    for i in range(1,nx):ax.axvline(x0-.5+i*cx,color='black',lw=.8,alpha=.55);ax.axvline(x0-.5+i*cx,color='white',lw=.8,ls=(0,(5,5)))
    for i in range(1,ny):ax.axhline(y0-.5+i*cy,color='black',lw=.8,alpha=.55);ax.axhline(y0-.5+i*cy,color='white',lw=.8,ls=(0,(5,5)))
    for i in range(nx):ax.text(x0-.5+(i+.5)*cx,y0-.5-5*k,'ABCDEFGHIJ'[i],fontsize=15,fontweight='bold',ha='center',va='bottom')
    for i in range(ny):ax.text(x0-.5-6*k,y0-.5+(i+.5)*cy,str(i+1),fontsize=15,fontweight='bold',ha='right',va='center')
def seite(a,n,von,titel):
    fig=plt.figure(figsize=(8.27,11.69));fig.text(.5,.965,titel,ha='center',va='center',fontsize=19,fontweight='bold')
    fig.text(.5,.014,f'Prüfblatt {a}, Seite {n} von {von}',ha='center',va='center',fontsize=10.5);return fig
def absatz(fig,y,titel,text,x=.07):  # y in Zoll von oben; gibt die nächste freie Höhe zurück
    if titel:fig.text(x,1-y/11.69,titel,fontsize=14,fontweight='bold',va='top');y+=.29
    fig.text(x,1-y/11.69,text,fontsize=10.8,va='top',linespacing=1.4);return y+.262*(text.count('\n')+1)+.13
def anleitung(a,m,nr,von,seiten):
    oid,s,text=B[a];k,v=len(m['keile']),len(m['verwittert']);fig=seite(a,1,von,f'Prüfblatt {nr} von {len(B)}: Keilschrifttafel {a}, {s}')
    y=absatz(fig,.75,'Worum es geht','Ein Computerprogramm soll auf Fotos von Keilschrifttafeln die einzelnen Keile finden. Um zu messen,\nwie gut es das kann, braucht es eine richtige Lösung zum Vergleich. Diese Lösung hat eine KI (Claude)\nnach Augenschein auf dem Foto eingezeichnet. Sie ist noch von keiner Fachperson geprüft.')
    y=absatz(fig,y,'Die Bitte','Bitte prüfen, ob die eingezeichneten Pfeile die Keile richtig wiedergeben:\n1. Ist jeder nummerierte Pfeil wirklich ein Keil?\n2. Stimmen Lage und Richtung? Der Pfeil beginnt am Kopf und endet an der Spitze.\n3. Fehlen Keile, die auf dem Foto zu erkennen sind?\nEs geht nur um die Keile, nicht um Lesung oder Übersetzung. Kleine Abweichungen sind unwichtig,\nsolange klar ist, welcher Keil gemeint ist.')
    yb=y+.05;J=cv2.imread(f'{sys.argv[1]}/86.11.248a_0.jpg',0);q=M['86.11.248a']['keile'][57];x0,x1=int(min(q[0],q[2])-150),int(max(q[0],q[2])+150);y0,y1=int(q[3]-45),int(q[1]+45)
    ax,kk=feld(fig,J,x0,y0,x1,y1,(.55,11.69-yb-2.45,2.35,2.4));ax.annotate('',q[:2],q[2:4],arrowprops=dict(arrowstyle='-|>,head_width=.35,head_length=.7',color=F[0],lw=3.2,shrinkA=0,shrinkB=0,path_effects=[pe.Stroke(linewidth=6,foreground='white'),pe.Normal()]))
    for t,px,py,d in(('Kopf',q[2],q[3],4),('Spitze',q[0],q[1],-4)):ax.annotate(t,(px,py),xytext=(x1+8*kk,py+d*kk),fontsize=13,fontweight='bold',va='center',annotation_clip=False,arrowprops=dict(arrowstyle='-',color='black',lw=1.2))
    y=absatz(fig,yb,'So sind die Seiten aufgebaut',f'Seite 2 zeigt die ganze Tafel als Wegweiser.\nSeiten 3 bis {von-1} zeigen je eine Zeichengruppe groß:\noben mit Pfeilen, unten dasselbe Foto mit Raster (A1, B3 …).\nFarben dienen nur der Unterscheidung.\nGestrichelte Pfeile sind verwitterte Stellen. Sie zählen\nnicht mit, Anmerkungen dazu sind freiwillig.\nDünne graue Pfeile ohne Nummer gehören zu anderen Seiten\nund gelten dort.',x=.47)
    y=max(y,yb+2.6)
    y=absatz(fig,y,'So soll die Antwort aussehen',f'Auf dem Antwortbogen (Seite {von}) gibt es für jede Seite eine Zeile. Er lässt sich am Bildschirm\nausfüllen. Genauso gut sind ein Ausdruck mit Handschrift oder eine einfache E-Mail in dieser Form:')
    bsp=['Seite 3: alles richtig','Seite 4: 12 kein Keil','Seite 5: 17 umgekehrt','Seite 6: 21 falsch, Kopf B2, Spitze B5','Seite 7: fehlt, Kopf C1, Spitze E1','Seite 8: 30 unsicher'];erk=['alle Pfeile stimmen, keiner fehlt','an dieser Stelle ist kein Keil','Kopf und Spitze sind vertauscht','Keil liegt anders, Felder laut Raster unten','hier fehlt ein Keil, Felder laut Raster unten','auf dem Foto nicht zu entscheiden']
    y+=.02;h=.245*len(bsp)+.16;fig.add_artist(plt.Rectangle((.07,1-(y+h-.03)/11.69),.86,h/11.69,fc='#eef1f6',ec='#8090a8',lw=1))
    for i,(p,e) in enumerate(zip(bsp,erk)):yy=1-(y+.19+.245*i-.03)/11.69;fig.text(.085,yy,p,fontsize=11.5,fontweight='bold',va='center');fig.text(.52,yy,e,fontsize=11.5,va='center')
    y+=h+.12
    y=absatz(fig,y,None,'(Erfundene Beispiele.) Seiten ohne Angabe gelten als nicht geprüft. Deshalb bitte auch „alles richtig“\nvermerken. Teilantworten helfen schon, auch einzelne Seiten. Die Antwort bitte an Markus.')
    y=absatz(fig,y,'Zu dieser Tafel',f'{k} Keile'+(f' und {v} verwitterte Stellen' if v else '')+f' auf {seiten} Seiten. Text: {text}, Ur-III-Zeit.\nWie viele Keile ein Zeichen hat, richtet sich nach der Umzeichnung von M. Sigrist (CTMMA 1, 1988).\nFoto: The Metropolitan Museum of Art, gemeinfrei. Original in voller Größe:');y-=.13
    u=f'https://www.metmuseum.org/art/collection/search/{oid}';fig.text(.07,1-y/11.69,u,fontsize=10.8,va='top',color='#0040b0',url=u);assert y<11.45,y
    return fig
def antwortbogen(a,n,zeilen):  # ausfüllbare Seite
    from reportlab.pdfgen.canvas import Canvas
    from reportlab.lib.colors import HexColor,black,white
    b=io.BytesIO();c=Canvas(b,pagesize=(595.4,841.7));c.setFont('Helvetica-Bold',19);c.drawCentredString(297.7,806,f'Antwortbogen {a}')
    c.setFont('Helvetica',11);c.drawString(40,784,'Je Seite entweder „alles richtig“ ankreuzen oder die Korrekturen eintragen. Leere Zeile = nicht geprüft.')
    c.drawString(40,769,'Kurzform: 12 kein Keil; 17 umgekehrt; 21 falsch, Kopf B2, Spitze B5; fehlt, Kopf C1, Spitze E1; 30 unsicher')
    c.setFont('Helvetica-Bold',11);c.drawString(40,748,'Seite');c.drawString(78,748,'alles richtig');c.drawString(152,748,'Korrekturen (Nummern der Pfeile auf der Seite stehen klein darüber)')
    h=min(40,(742-92)/len(zeilen));y=742
    for i,(s,num) in enumerate(zeilen):
        y-=h;c.setFillColor(HexColor('#f0f3f8') if i%2==0 else white);c.rect(36,y,524,h,stroke=0,fill=1);c.setFillColor(black)
        c.setFont('Helvetica-Bold',14);c.drawString(44,y+h/2-5,str(s));c.acroForm.checkbox(name=f'{a}_S{s}_richtig',tooltip=f'Seite {s}: alles richtig',x=102,y=y+h/2-9,size=18,borderWidth=1,buttonStyle='check')
        c.setFont('Helvetica',7.5);c.drawString(154,y+h-8.5,num);c.acroForm.textfield(name=f'{a}_S{s}_Korrekturen',tooltip=f'Seite {s}: Korrekturen',x=152,y=y+2,width=404,height=h-12.5,fontSize=9,borderWidth=.5,maxlen=2000,fieldFlags='multiline',fillColor=white)
    c.setFont('Helvetica-Bold',11);c.drawString(40,y-15,'Sonstiges, zum Beispiel Keile außerhalb der Rahmen auf Seite 2');c.acroForm.textfield(name=f'{a}_Sonstiges',tooltip='Sonstiges',x=36,y=30,width=524,height=y-50,fontSize=10,borderWidth=.5,maxlen=5000,fieldFlags='multiline',fillColor=white)
    c.setFont('Helvetica',10.5);c.drawCentredString(297.7,11,f'Prüfblatt {a}, Seite {n} von {n}');c.save();b.seek(0);return b
def packen(b,bogen,ziel,titel):  # Fotos als JPEG, damit die Dateien in eine E-Mail passen
    from pypdf import PdfWriter
    w=PdfWriter();w.append(b);w.append(bogen);w.add_metadata({'/Title':titel})
    for p in w.pages:
        for j in p.images:j.replace(j.image.convert('L'),quality=88)
    w.compress_identical_objects();w.write(ziel)
for nr,a in enumerate(B,1):
    m=M[a]
    if len(sys.argv)>3 and sys.argv[3]!=a:continue
    A=m['keile']+m['verwittert'];verw=set(range(len(m['keile'])+1,len(A)+1));g=[n for _,s in R[a] for n in z(s)];assert sorted(g)==list(range(1,len(A)+1)),(a,set(range(1,len(A)+1))^set(g),len(g))
    I=cv2.imread(f'{sys.argv[1]}/{a}_0.jpg',0);von=len(R[a])+3;b=io.BytesIO()
    with PdfPages(b) as pdf:
        fig=anleitung(a,m,nr,von,len(R[a]));pdf.savefig(fig);plt.close(fig)
        p=np.array(A,float)[:,:4].reshape(-1,2);o=np.maximum(p.min(0)-32,0).astype(int);u=np.minimum(p.max(0)+32,[I.shape[1],I.shape[0]]).astype(int)
        fig=seite(a,2,von,f'Übersicht {a}, {B[a][1]}');fig.text(.5,.918,'Die Zahlen sind Seitenzahlen: Dort ist die umrahmte Stelle groß zu sehen.\nKeile außerhalb der Rahmen bitte auf dem Antwortbogen unter „Sonstiges“ nennen.',ha='center',fontsize=12)
        ax,_=feld(fig,I,*o,*u,(.35,.45,7.57,10.0))
        for i,(_,s) in enumerate(R[a]):  # Kasten je Zeichengruppe mit der Seitenzahl
            p=np.array([A[n-1][:4] for n in z(s)],float).reshape(-1,2);(x0,y0),(x1,y1)=p.min(0)-2,p.max(0)+2;c=F[i%len(F)]
            ax.add_patch(plt.Rectangle((x0,y0),x1-x0,y1-y0,fill=False,ec='white',lw=5));ax.add_patch(plt.Rectangle((x0,y0),x1-x0,y1-y0,fill=False,ec=c,lw=2.5))
            ax.text((x0+x1)/2,(y0+y1)/2,str(i+3),fontsize=20,fontweight='bold',color='white',ha='center',va='center',bbox=dict(boxstyle='round,pad=0.2',fc=c,ec='white',lw=1.5))
        pdf.savefig(fig);plt.close(fig);zeilen=[]
        for i,(t,s) in enumerate(R[a]):
            N=z(s);p=np.array([A[n-1][:4] for n in N],float).reshape(-1,2);c0,c1=p.min(0),p.max(0);r=max(9,.13*max(c1-c0));x0,y0=np.maximum(c0-r,0).astype(int);x1,y1=np.minimum(np.ceil(c1+r),[I.shape[1],I.shape[0]]).astype(int)
            fest=[n for n in N if n not in verw];zeilen.append((i+3,f'{t}: '+', '.join(map(str,fest))+(('; ' if fest else '')+'verwittert (freiwillig): '+', '.join(str(n) for n in N if n in verw) if set(N)&verw else '')))
            fig=seite(a,i+3,von,f'Seite {i+3}: {t}');fig.text(.5,.94,'Sind das alle Keile, und stimmen Lage und Richtung (Kopf zu Spitze)?',ha='center',va='center',fontsize=12)
            ax,k=feld(fig,I,x0,y0,x1,y1,(.3,5.95,7.67,4.85))
            for n,q in enumerate(A,1):  # Nachbarn von anderen Seiten, damit sie nicht als fehlend gelten
                if n in N:continue
                h=np.array(q[2:4],float);d=np.array(q[:2],float)-h;l=np.hypot(*d);e=d/l;f=np.array([-e[1],e[0]]);w=min(9*k,.3*l);sp=h+d
                for c,lw in(('#333333',4.6),('#d8d8d8',2.4)):
                    for v in(h,sp-w*e+w*.6*f,sp-w*e-w*.6*f):ax.plot(*zip(v,sp),color=c,lw=lw,solid_capstyle='round',zorder=1.5 if lw>4 else 2)
            zeichne(ax,{n:list(A[n-1]) for n in N},k,verw);fig.text(.5,5.75/11.69,'Dasselbe Foto mit Raster. Fehlende Keile bitte so angeben: fehlt, Kopf B2, Spitze D2',ha='center',va='center',fontsize=12)
            ax,k=feld(fig,I,x0,y0,x1,y1,(.6,.4,7.2,4.85));raster(ax,x0,y0,x1,y1,k);pdf.savefig(fig);plt.close(fig)
    b.seek(0);packen(b,antwortbogen(a,von,zeilen),f'{sys.argv[2]}/Pruefblatt-{nr}-von-{len(B)}_{a}.pdf',f'Prüfblatt {nr} von {len(B)}: Keilschrifttafel {a}')
