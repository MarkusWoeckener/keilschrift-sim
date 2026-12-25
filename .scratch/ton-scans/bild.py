import sys;sys.argv=['x'];exec(open('wert.py').read().split("if __name__")[0])
from PIL import Image,ImageDraw,ImageFont
A=np.load('D_h=.4_pc=1e9.npy');B=np.load('D_mu=1_pc=.4_mehr=3_tv=.12_w=.9.npy');assert len(A)==len(B)==len(V)
A=[anw(K[q],d) for q,d in zip(V,A)];B=[anw(K[q],d) for q,d in zip(V,B)]
ea=np.array([werte(K[q],d)[0] for q,d in zip(V,A)]);eb=np.array([werte(K[q],d)[0] for q,d in zip(V,B)])
print('besser',(eb<ea).mean());w=[]
for fr in (True,False):
    I=[i for i,q in enumerate(V) if bool(K[q]['frei'])==fr];g=np.array([ea[i]/eb[i] for i in I]);w.append(I[np.argsort(g)[len(g)//2]])
print([(V[i],K[V[i]]['T'],ea[i],eb[i]) for i in w])
S=620;F=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',n)
def bild(k,d):
    q=k['v']+d;a,b=np.nonzero(k['K']);y,x=int(a.mean()),int(b.mean());r=52;y=min(max(y,r),189-r);x=min(max(x,r),189-r)
    z=cv2.resize(np.float32(q[y-r:y+r,x-r:x+r]),(S,S),interpolation=cv2.INTER_CUBIC);z=cv2.GaussianBlur(z,(0,0),4);m=2*r/20/S
    gy,gx=np.gradient(z,m);l=np.array([-.62,-.5,.6]);n=1/np.sqrt(1+gx*gx+gy*gy);h=np.clip((-gx*l[0]-gy*l[1]+l[2])*n,0,1)
    return Image.fromarray(np.uint8(np.clip(h[...,None]*np.array([255,190,135])*1.15+12,0,255)))
W_=3*S+4*40;H_=170+2*(S+110)+30;o=Image.new('RGB',(W_,H_),'white');D=ImageDraw.Draw(o)
for j,t in enumerate(['Scan','Bisher','Jetzt']):D.text((40+j*(S+40)+S/2,85),t,font=F(84),fill='black',anchor='mm')
for i,(p,t) in enumerate(zip(w,['Einzelner Keil','Keil neben anderen'])):
    k=K[V[p]];y=170+i*(S+110)
    for j,d in enumerate([k['d'],A[p],B[p]]):o.paste(bild(k,d),(40+j*(S+40),y))
    D.text((40,y+S+50),t,font=F(56),fill='black',anchor='lm')
o.save('Keile-Scan-Vergleich.png')
