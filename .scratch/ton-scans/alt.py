import numpy as np,cv2,json
s=20
def kr(g,sig):
    f=cv2.GaussianBlur(np.float32(g),(0,0),sig*s);gy,gx=np.gradient(f,1/s);gyy,_=np.gradient(gy,1/s);gxy,gxx=np.gradient(gx,1/s)
    return ((1+gx*gx)*gyy-2*gx*gy*gxy+(1+gy*gy)*gxx)/(1+gx*gx+gy*gy)**1.5   # 2H, konkav >0
def messen(g,masken,sig):
    K=kr(np.where(np.isnan(g),np.nanmedian(g),g),sig);o=[]
    for m in masken:
        d=cv2.dilate(np.uint8(m),np.ones((9,9)))>0;rand=d&~(cv2.erode(np.uint8(m),np.ones((7,7)))>0)
        o.append((np.percentile(-K[rand],85),np.percentile(K[m],92)))
    return np.array(o)
g=np.load('hs1174.npy');W=json.load(open('hs1174.json'));A=[]
for q in W:
    a=np.zeros(g.shape,np.uint8);cv2.fillPoly(a,[np.int32(q)],1);A.append(a>0)
F=[]
for l in ('1','2','5','9','12','15','20','36','13','17'):
    G=np.load(f'g{l}.npy');e=G[-1];d=G[-1]-G[0]
    E=np.load('E.npy');E=E[(E[:,0]==int(l))&(E[:,5]<.02)&(E[:,4]>.4)]
    P=[]
    n,lab=cv2.connectedComponents(np.uint8(np.nan_to_num(G[int(1)]-G[0])<-.1))
    for x in E[E[:,1]==1]:
        w=G[1];cx,cy=int(x[2]),int(x[3]);t=lab==lab[cy,cx]
        if lab[cy,cx] and t.sum()<8000:P.append(t)
    F.append((G[1],P))
for sig in (.08,.12):
    a=messen(g,A,sig);b=np.vstack([messen(G,P,sig) for G,P in F if P])
    print('Glättung',sig,'alt',len(a),'Radius Kante mm',np.round(1/np.median(a[:,0]),3),'Grund',np.round(1/np.median(a[:,1]),3),'| frisch',len(b),np.round(1/np.median(b[:,0]),3),np.round(1/np.median(b[:,1]),3))
    for ab in (.05,.1,.15,.2,.25,.3):
        c=np.vstack([messen(cv2.GaussianBlur(np.float32(np.where(np.isnan(G),np.nanmedian(G),G)),(0,0),ab*s),P,sig) for G,P in F if P]);print('   frisch + Abrieb',ab,np.round(1/np.median(c[:,0]),3),np.round(1/np.median(c[:,1]),3))
