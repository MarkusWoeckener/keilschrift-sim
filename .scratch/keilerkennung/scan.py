# Aufruf: python scan.py <Ordner HS_1174 aus doi.org/10.5281/zenodo.6506560>   macht aus dem 3D-Modell eine Höhenkarte mit Keilen
import os,sys,numpy as np,re,glob,cv2
ARBEIT=os.environ.get('KEIL_ARBEIT','/tmp/w')+'/'
P=sys.argv[1].rstrip('/')+'/';b=open(P+'3dmodel/HS_1174_HeiCuBeDa_GigaMesh.ply','rb').read();e=b.index(b'end_header')+11;h=b[:e].decode('latin1');print([l for l in h.split('\n') if l.startswith(('element','property'))])
T={'float':'<f4','uchar':'u1','int':'<i4','double':'<f8','uint':'<u4','float32':'<f4','uint8':'u1','ushort':'<u2'}
el=[];
for l in h.split('\n'):
    w=l.split()
    if w[:1]==['element']:el.append([w[1],int(w[2]),[]])
    if w[:1]==['property'] and w[1]!='list':el[-1][2].append((w[2],T[w[1]]))
v=np.frombuffer(b,np.dtype(el[0][2]),el[0][1],e);X=np.stack([v['x'],v['y'],v['z']],1).astype(float);o=e+v.nbytes
f=np.frombuffer(b,np.dtype([('n','u1'),('i','<i4',3)]),el[1][1],o);print(set(f['n'][:1000]),X.min(0),X.max(0));I=f['i']
W=[]
for p in sorted(glob.glob(P+'annotations/3D/wedges/*.ply')):
    t=open(p).read();n=int(re.search(r'vertex (\d+)',t)[1]);q=np.array([l.split()[:2] for l in t.split('end_header\n')[1].split('\n')[:n]],float)[:n//2];W.append(q)
from collections import Counter
print(len(W),Counter(len(w) for w in W))
# Höhenkarte 20 px/mm, Aufsicht: dichte Punktabtastung je Dreieck, höchster z-Wert
s=20;x0,y1=X[:,0].min()-1,X[:,1].max()+1;w=int((X[:,0].max()+1-x0)*s);H=int((y1-X[:,1].min()+1)*s);D=np.full(H*w,-1e9)
A,B,C=X[I[:,0]],X[I[:,1]],X[I[:,2]];ok=np.cross(B-A,C-A)[:,2]>0;A,B,C=A[ok],B[ok],C[ok];n=7
for i in range(n+1):
    for j in range(n+1-i):
        Q=A+(B-A)*i/n+(C-A)*j/n;np.maximum.at(D,((y1-Q[:,1])*s).astype(int)*w+((Q[:,0]-x0)*s).astype(int),Q[:,2])
D=D.reshape(H,w);m=D>-1e8;print(D.shape,m.mean());g=np.where(m,D,0).astype(np.float32);k=lambda a:cv2.GaussianBlur(a,(0,0),2);f2=k(g)/np.maximum(k(m.astype(np.float32)),1e-3);g=np.where(m,g,f2);tief=cv2.GaussianBlur(m.astype(np.float32),(0,0),6)
g[~m&(tief<.4)]=np.median(g[m]);np.save(ARBEIT+'scan.npy',g);np.save(ARBEIT+'maske.npy',m)
L=[]
hp=cv2.GaussianBlur(g,(0,0),.7)-cv2.GaussianBlur(g,(0,0),20);bild=np.uint8(np.clip(hp/1.2*127+150,0,255));bild=cv2.cvtColor(bild,cv2.COLOR_GRAY2BGR)
for q in W:
    p=(q-[x0,y1])*[s,-s];cv2.polylines(bild,[np.int32(p)],True,(0,0,255),2);L.append(p.tolist())
import json;json.dump(L,open(ARBEIT+'scan.json','w'));cv2.imwrite(ARBEIT+'scan.jpg',bild)
