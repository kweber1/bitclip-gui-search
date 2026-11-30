# make_mapmodels.py -- Claude 2026-11-30: map id -> its two room models (opaque, see-through) and scale, from the decompilation's
# core2/mapModel.c table:  python research/actors/make_mapmodels.py <decomp folder>  ->  research/actors/map_models.json
import re, os, sys, json
D = sys.argv[1] if len(sys.argv) > 1 else '../banjo-kazooie'; HERE = os.path.dirname(os.path.abspath(__file__))
src = open(os.path.join(HERE, 'make_table.py')).read(); ns = {}; exec(src.split('E=enums(')[0], ns)
E = ns['enums'](open(os.path.join(D, 'include', 'enums.h')).read())
t = open(os.path.join(D, 'src', 'core2', 'mapModel.c')).read(); out = {}
for m in re.finditer(r'\{\s*(MAP_\w+)\s*,\s*(\w+)\s*,\s*(\w+)\s*,\s*\{[^}]*\}\s*,\s*\{[^}]*\}\s*,\s*([-\d.]+)f?\s*\}', t):
    v = lambda x: int(x, 0) if re.match(r'^(0x[\da-fA-F]+|\d+)$', x) else E.get(x, 0)
    out[str(v(m.group(1)))] = dict(name=m.group(1), opa=v(m.group(2)), xlu=v(m.group(3)), scale=float(m.group(4)))
json.dump(out, open(os.path.join(HERE, 'map_models.json'), 'w'), indent=0); print(len(out), 'maps')
