# Claude 2026-11-29: theory-only whole-game scan v2 for the DoG-skip mechanism, with object models added. No emulator.
# Mechanism (exact engine trace, see project doc): on a fast move the centre ray stops on a wall triangle whose normal y is in [0, 0.02)
# and the game keeps the target HEIGHT; a neighbouring leaning triangle (normal y 0.02..0.43) in the same face lets Banjo sit closer than
# 35 to that wall and lifts him off the floor every update so his fall speed builds. Needs: V (near-vertical) + L (leaning) sharing an edge,
# floor ending at their base, nothing under that floor, and a second wall/object close by to wedge against.
import importlib.util, json, math, re, struct, sys, collections
from pathlib import Path
ROOT = Path(__file__).resolve().parents[3]
spec = importlib.util.spec_from_file_location('bk', ROOT/'scripts/inspect-810.py'); bk = importlib.util.module_from_spec(spec); spec.loader.exec_module(bk)
rom = (ROOT/'roms/banjo.eu.pal.z64').read_bytes(); assets = bk.Assets(rom)
def map_table():
    best = {}
    for offset, data in bk.code_streams(rom, assets.base + assets.entries[-1][0]):
        p = 0
        while True:
            p = data.find(b'\x00\x01', p)
            if p < 0 or p+48 > len(data): break
            a = struct.unpack_from('>3H', data, p); b = struct.unpack_from('>3H', data, p+24)
            if a[0] == 1 and b[0] == 2 and 0 < a[1] < assets.count and 0 < b[1] < assets.count:
                table = {}; q = p
                while q+24 <= len(data):
                    mid, opa, xlu = struct.unpack_from('>3H', data, q); scale = struct.unpack_from('>f', data, q+20)[0]
                    if not (0 < mid <= 0xB0 and 0 < opa < assets.count and xlu < assets.count and .05 < scale < 20): break
                    table[mid] = dict(opa=opa, xlu=xlu); q += 24
                if 0x93 in table and len(table) > len(best): best = table
            p += 2
    return best
names = {int(k,16): v.replace('_',' ').title() for k,v in re.findall(r'^\s*MAP_([0-9A-F]+)_(\w+)', (ROOT/'decomp/include/enums.h').read_text(), re.M)}
# actor id -> model asset, from every ActorInfo in the decomp (ids are in the enum names)
A2M = {}; ANAME = {}
for f in (ROOT/'decomp/src').rglob('*.c'):
    t = f.read_text(errors='replace')
    for m in re.finditer(r'ActorInfo\s+\w+\s*=\s*\{\s*([^,]+),\s*([^,]+),\s*([^,]+),', t):
        a = re.search(r'ACTOR_([0-9A-F]+)_?(\w*)', m.group(2)) or re.match(r'\s*0x([0-9A-Fa-f]+)()', m.group(2)); s = re.search(r'ASSET_([0-9A-F]+)_', m.group(3)) or re.match(r'\s*0x([0-9A-Fa-f]+)', m.group(3))
        if a and s: A2M[int(a.group(1),16)] = int(s.group(1),16); ANAME[int(a.group(1),16)] = a.group(2) or ''
MC = {}
def mcol(aid):
    if aid not in MC:
        try: m = bk.model(assets.get(aid)); MC[aid] = m if m['collision'] else None
        except Exception: MC[aid] = None
    return MC[aid]
def nrm(a,b,c):
    u=[b[i]-a[i] for i in range(3)]; v=[c[i]-a[i] for i in range(3)]
    n=(u[1]*v[2]-u[2]*v[1], u[2]*v[0]-u[0]*v[2], u[0]*v[1]-u[1]*v[0]); m=math.sqrt(sum(k*k for k in n))
    return tuple(k/m for k in n) if m>1e-9 else None
def inside(px,pz,a,b,c):
    def s(p,q,r): return (p[0]-r[0])*(q[2]-r[2])-(q[0]-r[0])*(p[2]-r[2])
    p=(px,0,pz); d1=s(p,a,b);d2=s(p,b,c);d3=s(p,c,a)
    return not((d1<0 or d2<0 or d3<0) and (d1>0 or d2>0 or d3>0))
OUT = []
for mid, desc in sorted(map_table().items()):
    T = []   # (a,b,c,n,src)
    for kind in ('opa','xlu'):
        if not desc[kind]: continue
        try: m = bk.model(assets.get(desc[kind]))
        except Exception: continue
        if not m['collision']: continue
        V = m['vertices']
        for t in m['collision']['triangles']:
            a,b,c = V[t[0]],V[t[1]],V[t[2]]; n = nrm(a,b,c)
            if n: T.append((tuple(a),tuple(b),tuple(c),n,'map'))
    if not T: continue
    nobj = 0
    try: nodes = bk.nodes(assets.get(mid+0x71C))
    except Exception: nodes = []
    for nd in nodes:
        aid = nd.get('actor_id'); mdl = A2M.get(aid)
        if mdl is None or nd.get('category') not in (6,): continue
        m = mcol(mdl)
        if not m: continue
        sc = (nd.get('scale_raw') or 100)/100.0; yw = math.radians(nd.get('yaw') or 0); cs, sn = math.cos(yw), math.sin(yw); px,py,pz = nd['position']
        def tf(v): x,y,z = v[0]*sc, v[1]*sc, v[2]*sc; return (px + x*cs + z*sn, py + y, pz - x*sn + z*cs)
        V = [tf(v) for v in m['vertices']]; nobj += 1
        for t in m['collision']['triangles']:
            a,b,c = V[t[0]],V[t[1]],V[t[2]]; n = nrm(a,b,c)
            if n: T.append((a,b,c,n,'obj %X %s' % (aid, ANAME.get(aid,''))))
    floors = [t for t in T if t[3][1] > 0.7]
    G = collections.defaultdict(list); CS = 200
    for f in floors:
        xs=[p[0] for p in f[:3]]; zs=[p[2] for p in f[:3]]
        for i in range(int(min(xs)//CS), int(max(xs)//CS)+1):
            for j in range(int(min(zs)//CS), int(max(zs)//CS)+1): G[(i,j)].append(f)
    def floors_at(x,z):
        r=[]
        for f in G.get((int(x//CS),int(z//CS)),()):
            if inside(x,z,*f[:3]): a=f[0]; n=f[3]; r.append(a[1]-(n[0]*(x-a[0])+n[2]*(z-a[2]))/n[1])
        return r
    walls = [t for t in T if abs(t[3][1]) < 0.3]
    WG = collections.defaultdict(list)
    for wq in walls:
        xs=[p[0] for p in wq[:3]]; zs=[p[2] for p in wq[:3]]
        for i in range(int(min(xs)//CS), int(max(xs)//CS)+1):
            for j in range(int(min(zs)//CS), int(max(zs)//CS)+1): WG[(i,j)].append(wq)
    Vs = [t for t in T if 0 <= t[3][1] < 0.02 and math.hypot(t[3][0],t[3][2]) > 0.5]
    Ls = [t for t in T if 0.02 <= t[3][1] < 0.43]
    LE = collections.defaultdict(list)
    for l in Ls:
        for i in range(3):
            e = tuple(sorted((tuple(round(k,1) for k in l[i]), tuple(round(k,1) for k in l[(i+1)%3])))); LE[e].append(l)
    seen = set(); cnt = 0
    for v in Vs:
        F0 = min(p[1] for p in v[:3]); top = max(p[1] for p in v[:3])
        if top - F0 < 20: continue
        hn = math.hypot(v[3][0], v[3][2]); nx, nz = v[3][0]/hn, v[3][2]/hn
        for i in range(3):
            e = tuple(sorted((tuple(round(k,1) for k in v[i]), tuple(round(k,1) for k in v[(i+1)%3]))))
            for l in LE.get(e, ()):
                hl = math.hypot(l[3][0], l[3][2])
                if hl < 0.5 or (l[3][0]*nx + l[3][2]*nz)/hl < 0.9: continue     # same face
                # the place: low end of the shared edge / base of V
                base = [p for p in v[:3] if p[1] <= F0 + 6]
                if len(base) != 2: continue                                         # V stands on the floor with a base edge
                ends = [p for p in (v[i], v[(i+1)%3]) if p[1] <= F0 + 6]            # the shared (diagonal) edge must come down to the floor at one end
                if len(ends) != 1: continue
                if not all(p[1] >= F0 + 20 for p in l[:3] if tuple(round(k,1) for k in p) not in e): continue   # L is the upper triangle
                bx, bz = ends[0][0], ends[0][2]
                far = [p for p in base if p is not ends[0]][0]; ux, uz = far[0]-bx, far[2]-bz; ul = math.hypot(ux,uz)
                if ul < 40: continue
                bx += 37*ux/ul; bz += 37*uz/ul                                       # where Banjo sits: ~37 along the base from the corner
                fr = [y for y in floors_at(bx + 30*nx, bz + 30*nz) if abs(y - F0) <= 10]
                if not fr: continue                                                 # floor in front, at the base
                under = [y for y in floors_at(bx + 30*nx, bz + 30*nz) + floors_at(bx - 5*nx, bz - 5*nz) + floors_at(bx + 8*nx, bz + 8*nz) if F0 - 600 < y < F0 - 20]
                ledge = max(max(p[1] for p in l[:3]), top) - F0
                if not (46 <= ledge <= 115): continue
                diag_h = ledge*37/ul                                              # height of the V/L boundary where he sits (needs to be low: <= ~22)
                # second surface to wedge against: tall-ish wall/object, 40-140 degrees to V, within 70 of the base point
                part = None
                for wq in WG.get((int(bx//CS), int(bz//CS)), ()):
                    if wq is v or wq is l: continue
                    hw = math.hypot(wq[3][0], wq[3][2]); d = (wq[3][0]*nx + wq[3][2]*nz)/hw
                    if not (-0.77 < d < 0.77): continue
                    ys = [p[1] for p in wq[:3]]
                    if min(ys) > F0 + 40 or max(ys) < F0 + 60: continue
                    dist = abs(sum(wq[3][k]*((bx,F0+40,bz)[k] - wq[0][k]) for k in range(3)))
                    xs=[p[0] for p in wq[:3]]; zs=[p[2] for p in wq[:3]]
                    if dist < 75 and max(ys) >= F0 + 100 and min(xs)-70 <= bx <= max(xs)+70 and min(zs)-70 <= bz <= max(zs)+70: part = wq[4]; 
                    if part and part != 'map': break
                key = (round(bx/40), round(F0/20), round(bz/40))
                if key in seen: continue
                seen.add(key); cnt += 1
                OUT.append(dict(map='0x%02X' % mid, name=names.get(mid,''), x=round(bx), y=round(F0), z=round(bz), wall_ny=round(v[3][1],4), lean_ny=round(l[3][1],3), ledge=round(ledge), boundary_h=round(diag_h,1),
                                wall_src=v[4], partner=part or 'none', under='void' if not under else 'floor %d below' % round(F0-max(under)), objects=nobj))
    if cnt: print('0x%02X %-28s tris %6d objects %3d candidates %d' % (mid, names.get(mid,'')[:28], len(T), nobj, cnt), flush=True)
import csv
with open(Path(__file__).parent/'wedge-candidates-v3.csv','w',newline='') as f:
    w = csv.DictWriter(f, fieldnames=list(OUT[0].keys())); w.writeheader(); w.writerows(OUT)
print('total', len(OUT), 'with partner', sum(o['partner']!='none' for o in OUT), 'partner+void', sum(o['partner']!='none' and o['under']=='void' for o in OUT))
