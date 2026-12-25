import numpy as np,subprocess,cv2,os
def sim(v,P,h=.2,tempo=2.1,ruhe=.3,Y=.09,bulk=6,mu=0,dicke=2.4,pc=.45,mehr=0,w=.3,tv=.15,haft=0,s=.05,thr=4):
    ny,nx=v.shape;PC=pc+mehr*np.clip(-cv2.GaussianBlur(np.minimum(v,0),(0,0),w/s)/tv,0,1);b=np.concatenate([[nx,ny,s],v.ravel(),PC.ravel(),np.ravel(P),[h,tempo,ruhe,Y,bulk,mu,dicke,haft]]).astype(float).tobytes()
    r=subprocess.run(['./sim'],input=b,capture_output=True,env={**os.environ,'OMP_NUM_THREADS':str(thr)},check=True).stdout
    q=np.frombuffer(r,float);sx,sy,hh=int(q[0]),int(q[1]),q[2];z=q[4:].reshape(sy,sx);yy,xx=np.mgrid[:ny,:nx]*s/hh
    st=cv2.remap(np.float32(v),np.float32(np.mgrid[:sy,:sx][1]*hh/s),np.float32(np.mgrid[:sy,:sx][0]*hh/s),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
    return cv2.remap(np.float32(z-st),np.float32(xx),np.float32(yy),cv2.INTER_LINEAR,borderMode=cv2.BORDER_REPLICATE)
