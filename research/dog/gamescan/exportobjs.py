import json, sys, math
src=open('wedgescan3.py').read().split("OUT = []")[0]
exec(src)
tab=map_table(); out={}
for mid in sorted(tab):
    try: nodes=bk.nodes(assets.get(mid+0x71C))
    except Exception: continue
    L=[]
    for nd in nodes:
        aid=nd.get('actor_id'); mdl=A2M.get(aid)
        if mdl is None or nd.get('category')!=6: continue
        m=mcol(mdl)
        if not m: continue
        L.append(dict(kind='actor',actor_id=aid,name='ACTOR_%X_%s'%(aid,ANAME.get(aid,'')),cls='static',position=list(nd['position']),rotation=[0,nd.get('yaw') or 0,0],scale=(nd.get('scale_raw') or 100)/100.0,cube=nd.get('cube'),order_index=0,model=mdl))
    if L: out['0x%02X'%mid]=L
models={str(k):dict(vertex_header=list(v['vertex_header']),vertices=[list(x) for x in v['vertices']],collision=dict(header=list(v['collision']['header']),cells=[list(c) for c in v['collision']['cells']],triangles=[list(t) for t in v['collision']['triangles']])) for k,v in MC.items() if v}
json.dump(dict(maps=out,models=models),open('objprops.json','w')); print(len(out),'maps',sum(len(v) for v in out.values()),'objects',len(models),'models')
