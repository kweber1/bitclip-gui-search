import importlib.util, json, struct, sys, csv
from pathlib import Path
sys.argv=['x']; src=open('wedgescan3.py').read().split("names = {")[0]
exec(src)
tab=map_table(); want=[0x93,0x05,0x2A,0x1C,0x1D,0x6A,0x72,0x8C]; out={}
for mid in want:
    T=[]
    for kind in ('opa','xlu'):
        if not tab[mid][kind]: continue
        m=bk.model(assets.get(tab[mid][kind]))
        if not m['collision']: continue
        V=m['vertices']
        for t in m['collision']['triangles']: T.append([list(V[t[0]]),list(V[t[1]]),list(V[t[2]])])
    out['0x%02X'%mid]=T
json.dump(out,open('maps-tris.json','w')); print({k:len(v) for k,v in out.items()})
