# make_table.py -- Claude 2026-11-30: actor id -> ActorInfo (model asset, animation list, update functions, source file), from a checkout of
# the decompilation (github.com/n64decomp/banjo-kazooie):  python research/actors/make_table.py <decomp folder>  -> research/actors/actor_table.json
# builds research/actors/actor_table.json from the decompilation: actor id -> name, model asset, animations, update function, source file
import re, os, json, glob
import sys; D = sys.argv[1] if len(sys.argv) > 1 else '../banjo-kazooie'
def enums(text):
    vals = {}
    for m in re.finditer(r'enum\s+(\w+)\s*\{(.*?)\}', text, re.S):
        v = -1
        for line in re.sub(r'/\*.*?\*/|//[^\n]*', '', m.group(2), flags=re.S).split(','):
            line = re.sub(r'//.*', '', line).strip()
            if not line: continue
            mm = re.match(r'(\w+)\s*(?:=\s*(.+))?$', line, re.S)
            if not mm: continue
            if mm.group(2):
                try: v = int(eval(mm.group(2).strip(), {}, vals))
                except Exception: v += 1
            else: v += 1
            vals[mm.group(1)] = v
    return vals
E=enums(open(D+'/include/enums.h').read())
src = {f: open(f, errors='replace').read() for f in glob.glob(D+'/src/**/*.c', recursive=True)}
anims = {}
for f, t in src.items():
    for m in re.finditer(r'ActorAnimationInfo\s+(\w+)\s*\[\s*\w*\s*\]\s*=\s*\{(.*?)\};', t, re.S):
        L = []
        for a in re.finditer(r'\{\s*([\w]+)\s*,\s*([-\d.e]+f?|NULL)\s*\}', m.group(2)):   # {NULL, NULL} entries count too (state 0)
            nm = a.group(1); v = a.group(2).rstrip('f'); L.append([int(nm, 0) if re.match(r'^(0x[\da-fA-F]+|\d+)$', nm) else E.get(nm, 0), 0.0 if v == 'NULL' else float(v)])
        anims[m.group(1)] = L
def num(x):   # ActorInfo.unk18 / draw_distance (0 = the default; code_A5BC0.c __marker_draw: draw_distance / 0x400)
    x = x.strip().rstrip('f')
    try: return int(x, 0)
    except Exception:
        try: return int(float(x))
        except Exception: return E.get(x, 0)
def sh(x):   # ActorInfo.shadow_scale (code_9E370.c: an actor with one gets a shadow actor 0x108 when drawn within 3500 of the camera)
    try: return float(x.strip().rstrip('f'))
    except Exception: return 0.0
tab = {}
for f, t in src.items():
    for m in re.finditer(r'ActorInfo\s+(\w+)\s*=\s*\{(.*?)\};', t, re.S):
        p = [x.strip() for x in re.sub(r'/\*.*?\*/|//[^\n]*', '', m.group(2), flags=re.S).replace('\n', ' ').split(',')]
        if len(p) < 8: continue
        aid = E.get(p[1], None)
        if aid is None:
            try: aid = int(p[1], 0)
            except Exception: continue
        mdl = E.get(p[2]); 
        if mdl is None:
            try: mdl = int(p[2], 0)
            except Exception: mdl = 0
        mk = E.get(p[0]);
        if mk is None:
            try: mk = int(p[0], 0)
            except Exception: mk = None
        tab.setdefault(str(aid), []).append(dict(info=m.group(1), actor=p[1], marker=mk, model=mdl, startAnim=p[3], anims=anims.get(p[4].lstrip('&'), []), update=p[5], update2=p[6], draw=p[7], unk18=num(p[8]), drawDist=num(p[9]), shadow=sh(p[10]) if len(p) > 10 else 0.0, file=os.path.relpath(f, D)))
HERE = os.path.dirname(os.path.abspath(__file__))
# spawn flags (spawnableActorList_add(&info, spawn, ACTOR_FLAG_x | ...)); ACTOR_FLAG_UNKNOWN_5 (0x20) = its marker keeps bone matrices
# (code_9E370.c: marker->unk20), which makes its hitboxes follow its animation (code_A5BC0.c func_80330974)
AF = {m.group(1): eval(m.group(2).replace('<<', '<<')) for m in re.finditer(r'#define\s+(ACTOR_FLAG_\w+)\s+\(([^)]*)\)', open(D + '/include/actor.h').read())}
for f, t in src.items():
    for m in re.finditer(r'spawnableActorList_add\w*\(\s*&?(\w+)\s*,\s*\w+\s*,\s*([^,;)]*)', t):
        fl = 0
        for x in m.group(2).split('|'):
            x = x.strip(); fl |= AF.get(x, 0) if not re.match(r'^(0x[\da-fA-F]+|\d+)$', x) else int(x, 0)
        for L in tab.values():
            for e in L:
                if e['info'] == m.group(1): e['flags'] = e.get('flags', 0) | fl
# core2/code_B62B0.c collision_table: marker -> [union, claw, roll, fast fall, peck, barge, buster, bomb, egg, wonderwing, croc bite, other contact]
col = {}
t = src[[f for f in src if f.endswith('core2/code_B62B0.c')][0]]
for m in re.finditer(r'\{\s*(\w+)\s*,\s*(0x[\da-fA-F]+)\s*,\s*\{([^}]*)\}\s*\}', t):
    mk = E.get(m.group(1));
    if mk is None:
        try: mk = int(m.group(1), 0)
        except Exception: continue
    v = [int(x.strip(), 0) for x in m.group(3).split(',') if x.strip()]
    if len(v) == 11 and str(mk) not in col: col[str(mk)] = [int(m.group(2), 0)] + v
json.dump(col, open(os.path.join(HERE, 'collision_table.json'), 'w'))
print(len(col), 'collision table rows')
json.dump(tab, open(os.path.join(HERE, 'actor_table.json'), 'w'), indent=0)

print(len(tab), 'actor ids,', sum(len(v) for v in tab.values()), 'ActorInfo entries,', len(anims), 'animation lists')
for k in ('4', '6', '5', '0x67'):
    print(k, tab.get(str(int(k, 0)), '-'))
