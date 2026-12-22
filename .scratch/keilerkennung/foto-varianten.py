# Wie ../ton-aus-atf/foto-atf.py, aber mit wählbaren Zeichenformen. Aufruf: python foto-varianten.py <zeilen.png> <ausgabe.json> <schrift|fremd|beide|eigen>
# fremd: Handmaße der ANDEREN Vorkommen desselben Zeichens auf der Tafel, eigen: Handmaße desselben Vorkommens (Obergrenze).
import sys,os,json,math,subprocess,numpy as np,cv2
from scipy.ndimage import maximum_filter,gaussian_filter
from concurrent.futures import ThreadPoolExecutor
cv2.setNumThreads(1)
HIER=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../ton-aus-atf')
ZEILEN=[['𒇻','𒍞'],['𒇻','𒋻','𒋻','𒁺'],['𒇻','𒊑','𒊑','𒂵']]   # udu ad4 / udu ku5 ku5 ra2 / udu ri ri ga
KD=json.loads(subprocess.check_output(['node','-e',"const fs=require('fs');console.log(JSON.stringify(new Function(fs.readFileSync('"+HIER+"/keile.js','utf8')+';return Keildaten')()))"]))
# Tafelnahe Zeichenformen, von Claude am Foto der ZWEITEN Tafel (parallel.png) abgelesen, für die es keine Handmessung gibt.
# Sie ersetzen mit der Angabe "parallel" die Schriftform. Je Keil: Spitze x, y, Kopfecke x, y, Kopfecke x, y in Pixeln jenes Fotos.
PARALLEL={
 '𒇻':[[155,222,55,178,35,225],[112,268,62,243,45,278],[130,318,48,285,25,338],[45,290,15,213,70,216],[122,312,100,215,157,225]],
 '𒍞':[[772,162,680,113,728,97],[765,98,712,80,765,45],[820,145,745,100,800,60]],
 '𒋻':[[290,245,210,218,275,163],[400,278,303,190,285,262],[250,315,235,273,275,283]],
 '𒁺':[[750,220,627,145,620,225],[800,262,675,240,625,300],[800,258,750,220,810,160],[828,270,826,150,872,157]],
 '𒊑':[[345,415,225,360,215,430],[245,450,228,358,265,372],[275,450,262,372,315,375],[335,460,287,440,328,420],[385,470,343,350,415,352]],
 '𒂵':[[685,423,620,385,612,437],[840,365,685,390,707,455],[703,408,692,372,725,368],[645,420,627,365,680,380],[840,405,725,345,770,310]]}
NUR2=len(sys.argv)>3 and sys.argv[3]=='parallel';STILE=('p2',) if NUR2 else ('ob','na')
voll=cv2.imread(sys.argv[1],0).astype(np.float32)
A=cv2.resize(voll,None,fx=.5,fy=.5,interpolation=cv2.INTER_AREA);H,W=A.shape
B=gaussian_filter(A,.7)-gaussian_filter(A,14);B/=np.sqrt(gaussian_filter(B*B,25)+16)
# Zeilen aus den waagerechten Trennlinien: vier gleichmäßig verteilte helle Linien, bestes Gitter.
gy=np.median((gaussian_filter(A,1)-gaussian_filter(A,6))[:,W//5:W*3//4],1);best=None
for y0 in range(20,110):
    for d in range(55,100):
        ys=[y0+i*d for i in range(4)]
        if ys[-1]>=H-2:continue
        s=sum(gy[max(0,y-6):y+7].max() for y in ys)
        if best is None or s>best[0]:best=(s,ys)
LINIEN=[max(range(max(0,y-6),min(H,y+7)),key=lambda i:gy[i]) for y in best[1]]
WK=np.arange(-180,180,12);LL=np.array([26,38,55,78,110]);HR=np.array([.16,.28,.45])
def schablone(L,h,w,az):
    R=int(max(L/2,h)+5);y,x=np.mgrid[-R:R+1,-R:R+1].astype(np.float32);c,s=math.cos(math.radians(w)),math.sin(math.radians(w))
    u=x*c+y*s+L/2;v=-x*s+y*c;T=h*.7
    z=np.maximum(-T+T*np.abs(v)/h+T*u/L,-T*u/(L*.12));z=np.where((u<0)|(u>L)|(z>0),0,z)
    dy,dx=np.gradient(z);n=np.sqrt(dx*dx+dy*dy+1);t=(-dx*math.cos(az)-dy*math.sin(az))*.8/n+.6/n-.6
    m=(u>-4)&(u<L+3)&(np.abs(v)<h*(1-np.clip(u,0,L)/L)+4);t=cv2.GaussianBlur(np.where(m,t-t[m].mean(),0).astype(np.float32),(0,0),.8)
    m=m.astype(np.float32);return t*m,m,R
def karte(L,hr,w,az):
    t,m,R=schablone(L,max(5,L*hr),w,az);P=cv2.copyMakeBorder(B.astype(np.float32),R,R,R,R,cv2.BORDER_REFLECT)
    f=lambda a,b:cv2.filter2D(a,-1,b,borderType=cv2.BORDER_CONSTANT)[R:R+H,R:R+W]
    n=m.sum();t=t-m*(t.sum()/n);m1=f(P,m);var=np.maximum(f(P*P,m)-m1*m1/n,n*.12)
    return (f(P,t)/np.sqrt(var*(t*t).sum())).astype(np.float32)
def alle(az,L=range(len(LL)),HRi=range(len(HR)),wi=range(len(WK))):
    J=[(w,l,h) for w in wi for l in L for h in HRi]
    with ThreadPoolExecutor(1) as ex:return dict(zip(J,ex.map(lambda j:karte(LL[j[1]],HR[j[2]],WK[j[0]],az),J)))
# Licht: Richtung, bei der die typischen Keilrichtungen (rechts, unten, rechts unten) am deutlichsten im Foto liegen.
innen=np.s_[LINIEN[0]:LINIEN[3],10:W-10]
def lichtwert(a):
    K=alle(math.radians(a),[2,3],[1],[int((x+180)//12) for x in (0,48,84)]);return float(np.mean([np.partition(k[innen].ravel(),-250)[-250:].mean() for k in K.values()]))
LW=[(lichtwert(a),a) for a in range(0,360,20)];LICHT=max(LW)[1];K=alle(math.radians(LICHT))
MODUS=sys.argv[3]
sys.path.insert(0,HIER);import importlib.util as iu
sp=iu.spec_from_file_location('fm',HIER+'/foto-messen.py');fm=iu.module_from_spec(sp);sp.loader.exec_module(fm)
ORTE={'𒇻':[('u2',0,0),('u3',1,0),('u4',2,0)],'𒋻':[('k1',1,1),('k2',1,2)],'𒊑':[('ri1',2,1),('ri2',2,2)],'𒍞':[('ad',0,1)],'𒁺':[('ra',1,3)],'𒂵':[('ga',2,3)]}
HAND={}
for g in fm.R:
    p=np.array(g[1:],float).reshape(3,2);HAND.setdefault(g[0],[]).append([p[2][0],-p[2][1],(p[0][0]+p[1][0])/2,-(p[0][1]+p[1][1])/2,math.hypot(*(p[0]-p[1]))/2])
JETZT=None
def form(c,stil):
    if stil.startswith('h:'):k=np.array(HAND[stil[2:]],float)
    elif stil=='p2':k=np.array([[a,-b,(x1+x2)/2,-(y1+y2)/2,math.hypot(x1-x2,y1-y2)/2] for a,b,x1,y1,x2,y2 in PARALLEL[c]])
    else:k=np.array(KD[stil]['z'][c][2:],float).reshape(-1,5)
    x0=min(np.minimum(k[:,0],k[:,2]));y0=min(np.minimum(k[:,1],k[:,3]));y1=max(np.maximum(k[:,1],k[:,3]));x1=max(np.maximum(k[:,0],k[:,2]))
    s=y1-y0;return [((a-x0)/s,(y1-b)/s,(c2-x0)/s,(y1-e)/s,h/s) for a,b,c2,e,h in k],(x1-x0)/s
def teile(L,h,w):
    wi=int(round((w+180)/12))%30;li=int(np.argmin(np.abs(np.log(LL/L))));hi=int(np.argmin(np.abs(np.log(HR/(h/L)))))
    return [((wi+a)%30,l,q) for a in (-1,0,1) for l in (li-1,li,li+1) if 0<=l<len(LL) for q in {hi,max(0,hi-1),min(2,hi+1)}]
SCHWELLE=.30;zwischen={}
def teilkarte(L,h,w,r):
    k=tuple(teile(L,h,w))+(r,)
    if k not in zwischen:zwischen[k]=maximum_filter(np.maximum.reduce([K[j]-.03*(j!=k[len(k)//2]) for j in k[:-1]]),2*r+1)
    return zwischen[k]
def stile(c,zeile,nr):
    f=['h:'+k for k,z,n in ORTE[c] if (z,n)!=(zeile,nr)];return {'schrift':STILE,'fremd':f or STILE,'beide':(*STILE,*f),'eigen':['h:'+k for k,z,n in ORTE[c] if (z,n)==(zeile,nr)]}[MODUS]
def suche(c,zeile,nr):
    o,u=LINIEN[zeile],LINIEN[zeile+1];aus=[]
    for stil in stile(c,zeile,nr):
        if stil in('ob','na') and c not in KD[stil]['z']:continue
        ks,b=form(c,stil)
        for S in (50,60,70,82):
            for ax in ((.85,1,1.2) if NUR2 else (.75,1)):
                br=b*S*ax;r=max(3,int(S*.13));Z=None;ys=np.arange(max(0,o-14),min(H-5,u-S+22),3).astype(int);xs=np.arange(8,max(9,int(W-br-4)),3)
                if not len(ys) or not len(xs):continue
                for sx,sy,kx,ky,h in ks:
                    p=np.array([sx*ax,sy])*S;q=np.array([kx*ax,ky])*S;d=p-q;m=(p+q)/2
                    T=teilkarte(max(20,np.hypot(*d)),h*S,math.degrees(math.atan2(d[1],d[0])),r)
                    Y=np.clip(ys+int(m[1]),0,H-1);X=np.clip(xs+int(m[0]),0,W-1);w=np.maximum(T[np.ix_(Y,X)]-SCHWELLE,0);Z=w if Z is None else Z+w
                Z=Z/len(ks);i=Z.argmax(0)
                for n,x in enumerate(xs):aus.append((float(Z[i[n],n]),int(x),int(ys[i[n]]),S,ax,stil,x+br))
    return sorted(aus,reverse=True)
def setze(zeile):
    # Reihenfolge der Zeichen ist bekannt: beste gemeinsame Lage ohne starke Überlappung.
    kand=[]
    for nr,c in enumerate(ZEILEN[zeile]):
        l=suche(c,zeile,nr);b=[]
        for a in l:
            if sum(abs(a[1]-q[1])<8 for q in b)<2:b.append(a)
            if len(b)>=70:break
        kand.append(b)
    tab=[[(a[0],None) for a in kand[0]]]
    for i in range(1,len(kand)):
        t=[]
        for a in kand[i]:
            v=[(tab[-1][j][0]+a[0],j) for j,p in enumerate(kand[i-1]) if a[1]>p[6]-.15*(p[6]-p[1]) and a[1]>p[1]+15]
            t.append(max(v) if v else (-9,None))
        tab.append(t)
    j=max(range(len(tab[-1])),key=lambda n:tab[-1][n][0]);w=[]
    for i in range(len(kand)-1,-1,-1):w.append(kand[i][j]);j=tab[i][j][1] if tab[i][j][1] is not None else 0
    return w[::-1]
def nachstellen(v,X,Y,L,h,w,r):
    # Lage, Länge, Breite und Richtung stufenlos nachziehen, solange die Ähnlichkeit mit dem Foto steigt.
    P=cv2.copyMakeBorder(B.astype(np.float32),160,160,160,160,cv2.BORDER_REFLECT)
    def wert(q):
        x,y,l,k,a=q
        if not(18<l<130 and max(4.5,.1*l)<k<.6*l and abs(x-X)<=r and abs(y-Y)<=r and abs(a-w)<=15 and abs(math.log(l/L))<.5):return -1
        t,m,R=schablone(l,k,a,math.radians(LICHT));g=cv2.getRectSubPix(P,(2*R+1,2*R+1),(x+160,y+160));n=m.sum();t=t-m*(t.sum()/n);u=(g-(g*m).sum()/n)*m
        return float((u*t).sum()/math.sqrt(max((u*u).sum(),n*.12)*(t*t).sum()))
    q=np.array([X,Y,L,max(5,h),w],float);b=wert(q);st=np.array([3,3,L*.15,h*.2,6])
    while st[4]>.8:
        besser=False
        for i in range(5):
            for d in (-1,1):
                z=q.copy();z[i]+=d*st[i];c=wert(z)
                if c>b+1e-4:q,b,besser=z,c,True
        if not besser:st=st/2
    return (b,*map(float,q))
def feinlage(c,a,zeile,nr):
    _,x,y,S,ax,stil,_=a;aus=[];r=max(3,int(S*.13))
    for sx,sy,kx,ky,h in form(c,stil)[0]:
        p=np.array([x+sx*ax*S,y+sy*S]);q=np.array([x+kx*ax*S,y+ky*S]);d=p-q;m=(p+q)/2;w=math.degrees(math.atan2(d[1],d[0]));b=None
        for j in teile(max(20,np.hypot(*d)),h*S,w):
            y0,x0=max(0,int(m[1])-r),max(0,int(m[0])-r);F=K[j][y0:int(m[1])+r+1,x0:int(m[0])+r+1]
            if not F.size:continue
            f=np.unravel_index(F.argmax(),F.shape)
            if b is None or F[f]>b[0]:b=(float(F[f]),x0+int(f[1]),y0+int(f[0]),j)
        if b is None:continue
        v,X,Y,(wi,li,hi)=b;L=float(LL[li]);v,X,Y,L,hh,ww=nachstellen(v,X,Y,L,L*float(HR[hi]),float(WK[wi]),r);w=math.radians(ww);e=np.array([math.cos(w),math.sin(w)])*L/2
        aus.append(dict(zeichen=c,zeile=zeile+2,nr=nr,wert=v,spitze=[2*(X+e[0]),2*(Y+e[1])],kopf=[2*(X-e[0]),2*(Y-e[1])],halb=2*hh,start=[float(2*p[0]),float(2*p[1]),float(2*q[0]),float(2*q[1])]))
    # Fast gleiche Keile desselben Zeichens nur einmal
    aus.sort(key=lambda k:-k['wert']);b=[]
    for k in aus:
        m=np.add(k['spitze'],k['kopf'])/2
        if k['wert']>=SCHWELLE and all(np.hypot(*(m-np.add(g['spitze'],g['kopf'])/2))>14 for g in b):b.append(k)
    return b
if __name__=='__main__':
    print('Trennlinien',[2*y for y in LINIEN],'Licht',LICHT,[(a,round(v,3)) for v,a in LW]);alles=[];lagen=[]
    for z in range(3):
        for nr,(c,a) in enumerate(zip(ZEILEN[z],setze(z))):lagen.append((z+2,c,round(a[0],3),2*a[1],2*a[2],2*a[3],a[4],a[5],round(2*a[6])));print(*lagen[-1]);alles+=feinlage(c,a,z,nr)
    json.dump(dict(keile=alles,lagen=lagen),open(sys.argv[2],'w'),ensure_ascii=False);print(len(alles),'Keile')
