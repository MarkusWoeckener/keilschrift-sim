import json,sys,subprocess,struct,zlib,os
R=json.load(open('cd.json'));k=sys.argv[1];v=sorted([r for r in R if r[0].endswith('.ply') and r[0].split('/')[-2]==k],key=lambda r:r[4])
a=v[0][4];e=max(r[4]+r[2] for r in v)+1000
subprocess.run(['curl','-sf','-o',k+'.part','-r',f'{a}-{e}','https://zenodo.org/api/records/20608307/files/Meshes_processed.zip/content'],check=True)
b=open(k+'.part','rb').read();os.makedirs('m',exist_ok=True)
for n,m,cs,us,lo in v:
    o=lo-a;nl,xl=struct.unpack('<HH',b[o+26:o+30]);d=b[o+30+nl+xl:o+30+nl+xl+cs];d=zlib.decompress(d,-15) if m==8 else d
    assert len(d)==us;open('m/'+n.split('/')[-1].split('_')[0]+'.ply','wb').write(d)
os.remove(k+'.part')
