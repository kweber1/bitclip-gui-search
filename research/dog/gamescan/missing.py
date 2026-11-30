import os,re
src=open('wedgescan3.py').read().split("A2M = {}")[0]
exec(src)
tab=map_table(); have={int(f[5:7],16) for f in os.listdir(ROOT/'bkuni/data') if re.match(r'map0x..\.gz\.wasm',f)}
miss=[]
for mid in sorted(tab):
    if mid in have: continue
    n=0
    for kind in ('opa','xlu'):
        if tab[mid][kind]:
            try:
                m=bk.model(assets.get(tab[mid][kind])); n+=len(m['collision']['triangles']) if m['collision'] else 0
            except Exception: pass
    miss.append((mid,names.get(mid,''),n))
print(len(tab),'maps in the game table;',len(have),'room files')
for m in miss: print('0x%02X'%m[0],m[1],'tris',m[2])
