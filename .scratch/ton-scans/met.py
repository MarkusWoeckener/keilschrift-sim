import json,subprocess,time,re
from concurrent.futures import ThreadPoolExecutor
g=lambda u:subprocess.run(['curl','-s','-m','20','https://collectionapi.metmuseum.org/public/collection/v1/'+u],capture_output=True).stdout
I=[]
o=0
while True:
    q=json.loads(subprocess.run(['curl','-s',f'https://collectionapi.metmuseum.org/public/collection/v1.1/search?departmentId=3&q=cuneiform%20tablet&limit=100&offset={o}'],capture_output=True).stdout);a=q.get('objectIDs') or [];n=len(set(I));I=list(dict.fromkeys(I+a));o+=len(a)
    if not a or len(I)==n or o>=q['total']:break
I=I;print(len(I));R=[]
def h(i):
    time.sleep(.3)
    try:return json.loads(g(f'objects/{i}'))
    except Exception:return None
with ThreadPoolExecutor(4) as x:R=[r for r in x.map(h,I) if r and 'title' in r]
json.dump(R,open('met.json','w'));print(len(R))
