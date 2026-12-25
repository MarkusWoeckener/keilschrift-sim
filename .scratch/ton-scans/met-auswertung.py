import json,re,numpy as np
R=json.load(open('met.json'));from collections import defaultdict
D=defaultdict(list)
for r in R:
    if 'tablet' not in r['title'].lower():continue
    m=re.search(r'([\d.]+)\s*[x×]\s*([\d.]+)\s*[x×]\s*([\d.]+)\s*cm',r.get('dimensions') or '')
    if not m:continue
    t=r['title'].lower();a=tuple(float(v)*10 for v in m.groups())
    k='Schule' if re.search('school|lexical|exercise|student|sign list',t) else 'Brief' if 'letter' in t else 'Liste' if re.search('list|account|ledger|roster|inventory|balance',t) else 'Quittung' if re.search('receipt|disburse|deliver',t) else 'sonst'
    D[k].append(a+(r['objectID'],r['period'],r['title'][:80],r['dimensions'][:60]))
for k,v in D.items():
    A=np.array([x[:3] for x in v]);print(k,len(v),'10/25/50/75/90 %',[np.percentile(A[:,i],[10,25,50,75,90]).round().tolist() for i in range(3)]);print('   kleinste',sorted(v)[:2])
print([x[3:] for x in D['Schule']][:20])
