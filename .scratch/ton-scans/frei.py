# Freistehende frische Keile: Form und Wulst, alles in mm und relativ zur Tiefe
import numpy as np,cv2,sys,glob,re
from scipy import ndimage as nd
s=20;E=[];P=[]
def richten(d,maske):  # Ebene im Ring abziehen
    y,x=np.nonzero(maske);A=np.c_[x,y,np.ones(len(x)),x*x/1e3,x*y/1e3,y*y/1e3];k=np.linalg.lstsq(A,d[maske],rcond=None)[0]
    yy,xx=np.mgrid[:d.shape[0],:d.shape[1]];return k[0]*xx+k[1]*yy+k[2]+k[3]*xx*xx/1e3+k[4]*xx*yy/1e3+k[5]*yy*yy/1e3
for f in sorted(glob.glob('g*.npy'),key=lambda f:int(re.findall(r'\d+',f)[-1])):
    G=np.load(f);k=f[1:-4]
    for i in range(1,len(G)):
        g=G[i];d=g-G[i-1];w=~np.isnan(d);med=np.where(w,d,0).astype(np.float32);gl=cv2.GaussianBlur(med,(0,0),50)
        roh=med-cv2.medianBlur(cv2.resize(med,None,fx=.1,fy=.1,interpolation=cv2.INTER_AREA),5).repeat(1,0).mean()*0
        # Kontakt über starke lokale Senkung gegen Umfeld
        z=np.where(w,g,np.nanmedian(g)).astype(np.float32);umf=cv2.resize(cv2.medianBlur(np.float32(cv2.resize(med,None,fx=.2,fy=.2,interpolation=cv2.INTER_AREA)),5),med.shape[::-1])
        klein=cv2.resize(med,None,fx=.1,fy=.1,interpolation=cv2.INTER_AREA);gr=cv2.resize(nd.median_filter(klein,31),med.shape[::-1])
        lab,n=nd.label((med-gr<-.08)&cv2.erode(w.astype(np.uint8),np.ones((41,41))).astype(bool))
        for q in range(1,n+1):
            m=lab==q
            if m.sum()<300:continue
            y,x=np.nonzero(m);r=70;y0,y1_,x0,x1=max(0,y.min()-r),y.max()+r,max(0,x.min()-r),x.max()+r
            D=d[y0:y1_,x0:x1];M=m[y0:y1_,x0:x1];alle=(lab[y0:y1_,x0:x1]>0);W=w[y0:y1_,x0:x1];di=cv2.distanceTransform(np.uint8(~M),2,5)/s;da=cv2.distanceTransform(np.uint8(~alle),2,5)/s
            ring=W&(da>1.8)&(di<3.5)
            if ring.sum()<1500:continue
            D=D-richten(D,ring);res=np.std(D[ring])
            V=G[i-1][y0:y1_,x0:x1];nah=W&(di<1.6);glatt=np.nanstd(V[nah]-cv2.GaussianBlur(np.nan_to_num(V,nan=np.nanmedian(V)).astype(np.float32),(0,0),20)[nah])
            tief=-np.nanpercentile(D[M],.5)
            C=D<-.02;C=nd.label(C&W)[0];C=C==np.bincount(C[M]).argmax()
            sd=np.where(C,-1,1)*(cv2.distanceTransform(np.uint8(~C),2,5)+cv2.distanceTransform(np.uint8(C),2,5)-.5)/s
            eigen=W&(da<=np.minimum(di+.01,9))
            E.append((int(k),i,x.mean(),y.mean(),tief,res,glatt,-D[C].sum()/400,D[eigen&~C&(sd<1.8)&(D>0)].sum()/400,np.nanpercentile(D[eigen&~C&(sd<1)],99)))
            P.append([np.nanmean(D[eigen&(sd>=a)&(sd<a+.1)]) for a in np.arange(-.4,2,.1)])
E=np.array(E);P=np.array(P);np.save('E.npy',E);np.save('P.npy',P)
f=(E[:,6]<.02)&(E[:,5]<.02);print(len(E),'frei',f.sum())
for e in E[f]:print(' '.join(f'{v:.3g}' for v in e),'| Wulst/Keil',round(e[8]/e[7],2),'Höhe/Tiefe',round(e[9]/e[4],3))
if f.any():print('Profil Mittel/Tiefe, Abstand mm -.4..',np.round(np.nanmean(P[f]/E[f,4][:,None],0),3))
