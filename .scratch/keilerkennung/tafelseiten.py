# Aufruf: python tafelseiten.py MaiCuBeDa_Annotations_Mixed.zip   schreibt real.pkl in den Arbeitsordner
# Der Datensatz enthält keine ganzen Bilder. Aus Wort- und Zeilenausschnitten entsteht jede Tafelseite mit eingezeichneten Keilen neu.
import os,zipfile,json,re,sys,pickle,numpy as np,cv2,collections
ARBEIT=os.environ.get('KEIL_ARBEIT','/tmp/w')+'/'
z=zipfile.ZipFile(sys.argv[1]);N=z.namelist();NS=set(N)
def poly(a):
    v=a['target']['selector']['value'];m=re.search(r'points="([^"]*)"',v)
    return np.array([p.split(',') for p in m[1].split()],float) if m else None
def koerper(a,p):return next((b.get('value') for b in a['body'] if b.get('purpose')==p),None)
def bild(n):return cv2.imdecode(np.frombuffer(z.read(n),np.uint8),cv2.IMREAD_UNCHANGED)
def flaeche(f):
    d=json.loads(z.read(f'charannotations/{f}.png.json'));dims=[a['target'].get('dimensions') for a in d.values() if a['target'].get('dimensions')];B,H=(dims[0]['x'],dims[0]['y']) if dims else (0,0)
    W=[(koerper(a,'Wedgetype'),poly(a)) for a in d.values() if 'edge' in json.dumps(a['body']) and poly(a) is not None];return B,H,W,d
def boxen(art,f):
    s={'line':'lineannotations/lines_','word':'wordannotations/words_'}[art];r={}
    for a in json.loads(z.read(f'{s}{f}.png.json')).values():
        t=a['target']['source']
        if t.endswith('_'+f):r[t]=[int(float(v)) for v in re.findall(r'-?[\d.]+',a['target']['selector']['value'].split('points=')[1])[:4]]
    return r
def mosaik(f):
    B,H,W,d=flaeche(f);alle=np.concatenate([p for _,p in W]+[poly(a) for a in d.values() if poly(a) is not None]);B=max(B,int(alle[:,0].max())+40);H=max(H,int(alle[:,1].max())+40)
    M=np.zeros((H,B),np.float32);C=np.zeros((H,B),bool);st=[0,0,0]
    def setze(b,x,y):
        h,w=b.shape[:2];h=min(h,H-y);w=min(w,B-x)
        if x<0 or y<0 or h<=0 or w<=0:return
        g=b[:h,:w,0].astype(np.float32);m=b[:h,:w,3]>0 if b.ndim==3 and b.shape[2]==4 else np.ones((h,w),bool);t=M[y:y+h,x:x+w];c=C[y:y+h,x:x+w];n=m&~c;t[n]=g[n];c[n]=True
    for t,(x0,x1,y0,y1) in boxen('word',f).items():
        n=f'word/{t}.png'
        if n in NS:
            b=bild(n)
            if abs(b.shape[1]-(x1-x0))<=1 and abs(b.shape[0]-(y1-y0))<=1:setze(b,x0,y0);st[0]+=1
            else:st[1]+=1
    # Zeilen: Lage durch Vergleich mit schon gesetzten Wörtern
    zl=[]
    for n in N:
        if n.startswith('line/') and n.endswith('_'+f+'.png'):
            b=bild(n);h,w=b.shape[:2]
            if h>H or w>B:continue
            g=b[:,:,0].astype(np.float32);k=.25;MM=cv2.resize(M,None,fx=k,fy=k,interpolation=cv2.INTER_AREA);CC=cv2.resize(C.astype(np.float32),None,fx=k,fy=k,interpolation=cv2.INTER_AREA);gg=cv2.resize(g,None,fx=k,fy=k,interpolation=cv2.INTER_AREA)
            MM=cv2.copyMakeBorder(MM,0,4,0,4,cv2.BORDER_CONSTANT);CC=cv2.copyMakeBorder(CC,0,4,0,4,cv2.BORDER_CONSTANT);CC=(CC>.99).astype(np.float32);MM=MM*CC
            # maskierte Summe der Quadratabstände
            o=np.ones_like(gg);cr=lambda A,T:cv2.matchTemplate(A,T,cv2.TM_CCORR);cnt=cr(CC,o);D=(cr(MM*MM,o)-2*cr(MM,gg)+cr(CC,gg*gg))/np.maximum(cnt,1);D[cnt<.2*gg.size]=1e9
            i=np.unravel_index(D.argmin(),D.shape);bb=(1e9,)
            for y in range(max(0,i[0]*4-5),min(H-h,i[0]*4+5)+1):
                for x in range(max(0,i[1]*4-5),min(B-w,i[1]*4+5)+1):
                    c=C[y:y+h:3,x:x+w:3]
                    if c.sum()>50:
                        q=np.mean((M[y:y+h:3,x:x+w:3][c]-g[::3,::3][c])**2)
                        if q<bb[0]:bb=(q,x,y)
            if bb[0]<30:zl.append((b,*bb[1:]));st[2]+=1
    for b,x,y in zl:setze(b,x,y)
    return M,C,W,st
if __name__=='__main__':
    F=sorted({n.split('/')[1][:-9] for n in N if n.startswith('charannotations/') and n.endswith('.json')});F=[f for f in F if any(n.startswith('wedge/') and n.endswith('_'+f+'.png') for n in N)]
    D={f:mosaik(f)[:3] for f in F};pickle.dump(D,open(ARBEIT+'real.pkl','wb'));print(len(D),'Seiten',sum(len(d[2]) for d in D.values()),'Keile')
