# Höhenkarten 20 px/mm aus den Schrittscans, je Serie gemeinsames Raster
import numpy as np,sys,glob,re,cv2
T={'float':'<f4','uchar':'u1','int':'<i4','double':'<f8','uint':'<u4','float32':'<f4','uint8':'u1','ushort':'<u2','uint32':'<u4','int32':'<i4'}
def ply(p):
    b=open(p,'rb').read();e=b.index(b'end_header')+11;el=[]
    for l in b[:e].decode('latin1').split('\n'):
        w=l.split()
        if w[:1]==['element']:el.append([w[1],int(w[2]),[]])
        if w[:1]==['property'] and w[1]!='list':el[-1][2].append((w[2],T[w[1]]))
    d=el[0][2]
    if b'property list uchar int feature_vector' in b[:e] or b'feature_vector' in b[:e]:
        n=b[e+np.dtype(d).itemsize];art=[l.split()[3] for l in b[:e].decode('latin1').split('\n') if 'feature_vector' in l and l.startswith('property')][0]
        d=d+[('fn','u1'),('fv',T[art],(n,))] if n else d+[('fn','u1')]
    v=np.frombuffer(b,np.dtype(d),el[0][1],e);assert 'fn' not in v.dtype.names or (v['fn']==v['fn'][0]).all();X=np.stack([v['x'],v['y'],v['z']],1).astype(float)
    f=np.frombuffer(b,np.dtype([('n','u1'),('i','<i4',3)]),el[1][1],e+v.nbytes);assert (f['n']==3).all();return X,f['i']
def raster(X,I,x0,y1,w,H,s=20,n=4):
    D=np.zeros(H*w);N=np.zeros(H*w);A,B,C=X[I[:,0]],X[I[:,1]],X[I[:,2]];ok=np.cross(B-A,C-A)[:,2]>0;A,B,C=A[ok],B[ok],C[ok]
    for i in range(n+1):
        for j in range(n+1-i):
            Q=A+(B-A)*i/n+(C-A)*j/n;k=((y1-Q[:,1])*s).astype(int)*w+((Q[:,0]-x0)*s).astype(int);D+=np.bincount(k,Q[:,2],H*w);N+=np.bincount(k,minlength=H*w)
    m=(N>0).reshape(H,w);g=np.where(m,(D/np.maximum(N,1)).reshape(H,w),np.nan);return g,m
if __name__=='__main__':
    k=sys.argv[1];F=sorted(glob.glob(f'm/{k}-*.ply'));M=[ply(f) for f in F];lo=np.min([X.min(0) for X,_ in M],0);hi=np.max([X.max(0) for X,_ in M],0);print(k,len(F),lo,hi)
    x0,y1=lo[0]-.5,hi[1]+.5;w=int((hi[0]-x0+.5)*20);H=int((y1-lo[1]+.5)*20);G=[]
    for X,I in M:
        g,m=raster(X,I,x0,y1,w,H);print(round(m.mean(),2),end=' ');G.append(g)
    np.save(f'g{k}.npy',np.float32(G));print()
