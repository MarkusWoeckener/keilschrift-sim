import struct,json
T=9935486333;b=open('tail.bin','rb').read();base=T-len(b)
e=b.rfind(b'PK\x05\x06');z=b.rfind(b'PK\x06\x06')
n,_,size,off=struct.unpack('<QQQQ',b[z+24:z+56]) if z>=0 else (0,0,*struct.unpack('<II',b[e+12:e+20]))
p=off-base;R=[]
while b[p:p+4]==b'PK\x01\x02':
    m,=struct.unpack('<H',b[p+10:p+12]);cs,us=struct.unpack('<II',b[p+20:p+28]);nl,xl,cl=struct.unpack('<HHH',b[p+28:p+34]);lo,=struct.unpack('<I',b[p+42:p+46])
    name=b[p+46:p+46+nl].decode();x=b[p+46+nl:p+46+nl+xl];i=0
    while i<len(x):
        t,l=struct.unpack('<HH',x[i:i+4])
        if t==1:
            v=list(struct.unpack('<%dQ'%(l//8),x[i+4:i+4+l]))
            if us==0xffffffff:us=v.pop(0)
            if cs==0xffffffff:cs=v.pop(0)
            if lo==0xffffffff:lo=v.pop(0)
        i+=4+l
    R.append((name,m,cs,us,lo));p+=46+nl+xl+cl
json.dump(R,open('cd.json','w'));print(len(R))
from collections import defaultdict
D=defaultdict(list)
for r in R:
    if r[0].endswith('.ply'):D[r[0].split('/')[-2]].append(r)
for k,v in D.items():print(k,len(v),round(sum(r[2] for r in v)/1e6),'MB',min(r[4] for r in v),end=' | ')
