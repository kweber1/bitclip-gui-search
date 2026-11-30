# get_clipdata.py -- download the published Bit-Clip Lab room files (collision + every clip list) into data\ .
#   python tools/get_clipdata.py [PAL|NTSC|both] [room, e.g. 0x93]        default: both versions, every room in data\rooms.json
# Files already there are skipped. Prints "PROGRESS i/n text" lines for the page. Rooms the site has no file for are listed at the end.
import json, os, sys, urllib.request
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); D = os.path.join(B, 'data'); os.makedirs(D, exist_ok=True)
a = [x for x in sys.argv[1:]]; vers = ['PAL', 'NTSC'] if not a or a[0].lower() == 'both' else [a[0].upper()]
rooms = [int(a[1], 0)] if len(a) > 1 else [r['map'] for r in json.load(open(os.path.join(D, 'rooms.json'), encoding='utf-8'))]
def get(u):
    try: return urllib.request.urlopen(u, timeout=120).read()
    except Exception: return None
todo = [(v, m) for v in vers for m in rooms]; missing = []; got = 0; size = 0
for i, (v, m) in enumerate(todo):
    h = '%02X' % m; name = 'map0x%s.gz.wasm' % h if v == 'PAL' else 'map0x%s.ntsc.wasm' % h; f = os.path.join(D, name)
    print('PROGRESS %d/%d %s room 0x%s' % (i, len(todo), v, h), flush=True)
    if os.path.exists(f): continue
    base = 'https://kweber1.github.io/%s/data/' % ('bitclip-lab-bk-pal' if v == 'PAL' else 'bitclip-lab-bk-us'); b = get(base + name)
    if b is None and v == 'PAL':   # large rooms are published in parts
        parts = []
        while True:
            q = get(base + 'map0x%s.gz.%d.wasm' % (h, len(parts)))
            if q is None: break
            parts.append(q)
        b = b''.join(parts) if parts else None
    if not b: missing.append('%s 0x%s' % (v, h)); continue
    tmp = f + '.part'; open(tmp, 'wb').write(b); os.replace(tmp, f); got += 1; size += len(b)
print('PROGRESS %d/%d done' % (len(todo), len(todo)))
print('downloaded %d files (%.0f MB); %d already there or missing' % (got, size / 1e6, len(todo) - got))
if missing: print('no published file for: ' + ', '.join(missing))
