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
        for a in re.finditer(r'\{\s*([\w]+)\s*,\s*([-\d.e]+)f?\s*\}', m.group(2)):
            nm = a.group(1); L.append([int(nm, 0) if re.match(r'^(0x[\da-fA-F]+|\d+)$', nm) else E.get(nm, 0), float(a.group(2))])
        anims[m.group(1)] = L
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
        tab.setdefault(str(aid), []).append(dict(info=m.group(1), actor=p[1], model=mdl, startAnim=p[3], anims=anims.get(p[4].lstrip('&'), []), update=p[5], update2=p[6], draw=p[7], file=os.path.relpath(f, D)))
HERE = os.path.dirname(os.path.abspath(__file__))
json.dump(tab, open(os.path.join(HERE, 'actor_table.json'), 'w'), indent=0)
print(len(tab), 'actor ids,', sum(len(v) for v in tab.values()), 'ActorInfo entries,', len(anims), 'animation lists')
for k in ('4', '6', '5', '0x67'):
    print(k, tab.get(str(int(k, 0)), '-'))
