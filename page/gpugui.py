# -*- coding: utf-8 -*-
# Claude 2026-11-19: the GPU search page for the 640 water switch skip (C-Up dive from the red-eye ledge).
# Also: 810 door clip routes (work\s35 s37 search). A small web server on this PC only (http://127.0.0.1:8640). The page lets you pick a start (spot + untimed ledge moves), the camera
# presses / twirls / swim sticks to try, queue the search (simulator stops -> swim76 v6 on the GPU -> rankings) and read every result
# in x/25 windows. One job runs at a time, and a job waits while any other search (swim76.exe, cupsim.py, batch*.py ...) is running.
# Start: python start_page.py in the tool folder (or double-click "Open the tool page.pyw")
# Files: work\gui\queue.json (queue + history), work\gui\jobs\<id>.json / .log (one job), work\gui\starts.json (starts made by the page),
#        work\gui\server.log.  Jobs are run by guijob.py.  No console windows are opened (CREATE_NO_WINDOW everywhere).
import os, sys, json, re, time, threading, subprocess, hashlib
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import guicat as C
J = os.path.join; WIN = os.name == 'nt'; NOWIN = 0x08000000; PORT = int(os.environ.get('GPUGUI_PORT', '8640'))
PY = sys.executable.replace('pythonw.exe', 'python.exe') if sys.executable else 'python'
LOCK = threading.RLock()
BKUNI = C.BKUNI; UJOBS = J(BKUNI, 'jobs')
def _node():   # node.exe: from the tool's config.json (python bksetup.py), else the usual place, else whatever is on the PATH
    try:
        n = json.load(open(J(BKUNI, 'config.json'), encoding='utf-8')).get('node')
        if n and os.path.isfile(n): return n
    except Exception: pass
    d = r'C:\Program Files\nodejs\node.exe'
    return d if WIN and os.path.isfile(d) else 'node'
NODE = _node()

# ------------------------------------------------------------------ results (rank-mp1/2/3.txt of every search folder)
DIRRE = re.compile(r'^ws(sim|conf|cup|full)-(134|143|u\d+)(.*)$')
ROWRE = re.compile(r'^(\d+)/(?:25|30) rel (\S+) ([LRN])(\d+)(UL|UR|U) R(\d+)-(\d+) (\S+) (\S+) k(\d+) push \[([\d, ]+)\] W \[(.*?)\] vy (\d+)-(\d+)(?: pull \[([\d, ]+)\])?')
GLONG = sorted(C.GNAME, key=len, reverse=True)
def parse_dir(name, codes):
    m = DIRRE.match(name)
    if not m: return None
    kind, spot, rest = m.groups(); flip = rest.endswith('-flip')
    if flip: rest = rest[:-5]
    for g in GLONG:
        if rest.endswith(g):
            code = rest[:-len(g)]
            if code not in codes and code + '-' in codes: code += '-'
            if code in codes: return dict(kind=kind, spot=spot, code=code or 's', combo=codes[code], group=g, flip=flip)
    return None
_fcache = {}   # rank file -> (mtime, rows)
def read_rank(path, codes):
    try: mt = os.path.getmtime(path)
    except OSError: return []
    c = _fcache.get(path)
    if c and c[0] == mt: return c[1]
    rows = []
    try:
        for l in open(path, encoding='utf-8', errors='replace'):
            m = ROWRE.match(l)
            if not m: continue
            d = parse_dir(m.group(2), codes)
            if not d: continue
            push = [int(x) for x in m.group(11).split(',')]
            rows.append(dict(n=int(m.group(1)), dir=m.group(2), spot=d['spot'], combo=d['combo'], code=d['code'], group=d['group'], flip=d['flip'], kind=d['kind'],
                             tw=m.group(3) + m.group(4), sw=m.group(5), R0=int(m.group(6)), R1=int(m.group(7)), ps=m.group(8), pl=m.group(9), k=int(m.group(10)),
                             push=push, W=re.findall(r"'([\d-]+)'", m.group(12)), vy0=int(m.group(13)), vy1=int(m.group(14)), pullw=[int(x) for x in m.group(15).split(',')] if m.group(15) else None))
    except OSError: pass
    _fcache[path] = (mt, rows); return rows
def WV(ver): return J(C.WORK, 'ntsc') if ver == 'NTSC' else C.WORK   # NTSC searches keep their folders under work\\ntsc
def qver(q): return 'NTSC' if (q.get('ver', ['PAL'])[0] == 'NTSC') else 'PAL'
_scans = {}
def scan(ver='PAL'):
    """Search folders of one game version (listed again at most every 5 s)."""
    with LOCK:
        _scan = _scans.setdefault(ver, {'t': 0, 'dirs': [], 'conf': {}}); W = WV(ver)
        if time.time() - _scan['t'] < 5: return _scan
        codes = C.all_codes(); dirs = []; conf = {}
        try: names = os.listdir(W)
        except OSError: names = []
        for nm in names:
            d = parse_dir(nm, codes)
            if not d: continue
            d['name'] = nm; dirs.append(d)
            if d['kind'] == 'conf':   # variants that were dumped in BizHawk
                try: vs = [v for v in os.listdir(J(W, nm)) if re.match(r'^[LRN]\d+U[LR]?$', v)]
                except OSError: vs = []
                conf.setdefault((d['spot'], d['code'], d['group']), set()).update(vs)
        _scan.update(t=time.time(), dirs=dirs, conf=conf, codes=codes); return _scan
def all_rows(mp, ver='PAL'):
    S = scan(ver); rows = []
    for d in S['dirs']:
        if d['flip']: continue
        rows += read_rank(J(WV(ver), d['name'], 'rank-mp%d.txt' % mp), S['codes'])
    # one row per setup: a simulator row is replaced by the BizHawk rows of the same variant when that variant was dumped in BizHawk
    out = []
    for r in rows:
        if r['kind'] in ('sim', 'full') and r['tw'] + r['sw'] in S['conf'].get((r['spot'], r['code'], r['group']), ()): continue
        out.append(r)
    return out
def results(q):
    mp = min(3, max(1, int(q.get('mp', ['2'])[0]))); minrel = int(q.get('minrel', ['1'])[0]); timer = q.get('timer', ['any'])[0]; spot = q.get('spot', [''])[0]
    combo = q.get('combo', [None])[0]; maxcam = int(q.get('maxcam', ['9'])[0]); src = q.get('src', ['any'])[0]; limit = min(1000, int(q.get('limit', ['200'])[0]))
    rows = []; hist = {}; minpull = int(q.get('minpull', ['1'])[0])
    g1 = lambda k: (q.get(k, [''])[0] or '').strip(); gi = lambda k: int(float(g1(k))) if re.match(r'^-?\d+(\.\d+)?$', g1(k)) else None
    F = dict(group=g1('group'), twdir=g1('twdir'), twmin=gi('twmin'), twmax=gi('twmax'), sw=g1('sw'), ps=g1('ps'), pl=g1('pl'), k=gi('k'), minpush=gi('minpush'), maxrel=gi('maxrel'), vymin=gi('vymin'), vymax=gi('vymax'))   # one filter per column of the table
    for r in all_rows(mp, qver(q)):
        if spot and r['spot'] != spot: continue
        if combo is not None and r['combo'] != combo: continue
        if timer == 'normal' and r['flip'] or timer == 'flipped' and not r['flip']: continue
        if C.GNAME[r['group']][4] > maxcam: continue
        if src == 'bizhawk' and r['kind'] not in ('conf', 'cup'): continue
        if minpull > 1 and (not r.get('pullw') or min(r['pullw']) < minpull): continue
        if F['group'] and r['group'] != F['group']: continue
        if F['twdir'] and r['tw'][0] != F['twdir']: continue
        if F['twmin'] is not None and int(r['tw'][1:]) < F['twmin']: continue
        if F['twmax'] is not None and int(r['tw'][1:]) > F['twmax']: continue
        if F['sw'] and r['sw'] != F['sw']: continue
        if F['ps'] and r['ps'] != F['ps']: continue
        if F['pl'] and r['pl'] != F['pl']: continue
        if F['k'] is not None and r['k'] != F['k']: continue
        if F['minpush'] is not None and min(r['push']) < F['minpush']: continue
        if F['maxrel'] is not None and r['n'] > F['maxrel']: continue
        if F['vymin'] is not None and r['vy0'] < F['vymin']: continue
        if F['vymax'] is not None and r['vy1'] > F['vymax']: continue
        hist[r['n']] = hist.get(r['n'], 0) + 1
        if r['n'] >= minrel: rows.append(r)
    seen = set(); uniq = []
    for r in sorted(rows, key=lambda r: (-r['n'], -min(r['push']), -sum(r['push']), C.GNAME[r['group']][4], r['spot'], r['code'], r['R0'])):
        key = (r['spot'], r['code'], r['group'], r['flip'], r['tw'], r['sw'], r['R0'], r['ps'], r['pl'], r['k'], r['kind'] in ('conf', 'cup'))
        if key in seen: continue
        seen.add(key); uniq.append(r)
    return dict(total=len(uniq), rows=uniq[:limit], hist=hist, mp=mp, rate=30 if qver(q) == 'NTSC' else 25)

# ------------------------------------------------------------------ catalog (spots, moves, cameras, what was searched)
def catalog(q={}):
    ver = qver(q); S = scan(ver); reg = C.reg_load(); best = {}; ng = {}
    for d in S['dirs']:
        if not d['flip'] and d['kind'] in ('sim', 'cup', 'full') and os.path.exists(J(WV(ver), d['name'], 'rank-mp2.txt')): ng.setdefault((d['spot'], d['code']), set()).add(d['group'])
    for r in all_rows(2, ver):
        b = best.setdefault((r['spot'], r['code']), [0, 0]); b[1] += 1; b[0] = max(b[0], r['n'])
    spots = {}
    for sp in C.SPOTS:
        mv = {}; O = J(C.CUP, 'moves-' + sp)
        try: fs = sorted(f for f in os.listdir(O) if f.startswith('result-') and f.endswith('.csv'))
        except OSError: fs = []
        for f in fs:
            for l in open(J(O, f), encoding='utf-8', errors='replace'):
                t = l.strip().split(',')
                if len(t) >= 12 and C.combo_ok(t[0]):
                    try: mv[t[0]] = dict(x=float(t[1]), y=float(t[2]), z=float(t[3]), facing=float(t[4]), state=t[5])
                    except ValueError: pass
        base = mv.get('FU') or mv.get('J') or {}
        if not base and sp not in C.BUILTIN_SPOTS:   # your own spot: where the savestate stands (read when the spot was added)
            u = C.spots_load().get(sp, {}); q = u.get('pos') or [0, 0, 0]; base = dict(x=q[0], y=q[1], z=q[2], facing=u.get('facing') or 0, state='1')
        order = ['', 'P', 'P_P', 'B', 'BH', 'FUL_P', 'GHUR', 'FUR', 'FR', 'FDR', 'FD', 'FDL', 'FL', 'FUL']; skip = {'FU', 'FU_P', 'FU_P_P'}
        if base: mv[''] = dict(base, state='1')
        combos = [c for c in order if c in mv] + sorted(c for c in mv if c not in order and c not in skip)
        L = []
        for c in combos:
            e = mv[c]; si = C.start_info(sp, c, reg, ver); k = (sp, si['code']); b = best.get(k, [0, 0])
            L.append(dict(combo=c, words=C.combo_words(c), x=e['x'], y=e['y'], z=e['z'], facing=e['facing'], standing=e['state'] == '1', far=bool(base) and abs(e['x'] - base['x']) > 150,
                          groups=len(ng.get(k, ())), best=b[0], count=b[1], ready=os.path.exists(si['csv'])))
        spots[sp] = L
    return dict(spots=spots, names={sp: C.spot_name(sp) for sp in C.SPOTS}, own=C.spots_load(), groups=[dict(id=g[0], words=g[3], presses=g[4]) for g in C.GROUPS], dirs=C.DIRS, windows=WIN, root=C.ROOT)


# ------------------------------------------------------------------ 810 door clip routes (work\s35: s37 meet-in-the-middle search, PAL)
S35 = C.S35
def results810(q):
    run = q.get('run', [''])[0]; runs = []; rows = []
    try: fs = sorted(f for f in os.listdir(S35) if f.endswith('-hits.txt'))
    except OSError: fs = []
    for f in fs:
        tag = f[:-9]; p = J(S35, f)
        try: L = open(p, encoding='utf-8', errors='replace').read().splitlines(); mt = os.path.getmtime(p)
        except OSError: continue
        n = 0
        for i, l in enumerate(L):
            m = re.match(r'^(\d+) steps \|\s*(.*)$', l)
            if not m or i + 1 >= len(L): continue
            r = re.match(r'^\s*(\S+) \| (.*?) -> crack (\S+) (\S+) facing (\S+)', L[i + 1])
            if not r: continue
            n += 1
            if not run or run == tag: rows.append(dict(run=tag, steps=int(m.group(1)), pre=m.group(2).strip('[] '), start=r.group(1), route=r.group(2), cx=float(r.group(3)), cz=float(r.group(4)), facing=float(r.group(5))))
        if n: runs.append(dict(tag=tag, n=n, when=mt))
    rows.sort(key=lambda r: (r['steps'], r['run'])); return dict(runs=sorted(runs, key=lambda r: -r['when']), total=len(rows), rows=rows[:400])
NSETS = ['nl', 'cr1', 'cl1', 'dcl1', 'z1', 'z2', 'dcr1', 'zdz2cr2', 'dcl2', 'dcr2', 'z1cl1', 'z1cr1', 'z2cl1', 'z2cr1', 'zdz1cl2', 'zdz1cr2', 'zdz2cl2', 'rd', 'd0', 'dz1', 'dz2', 'drd', 'rt',
         'cl2', 'cr2', 'z1cl2', 'z1cr2', 'z2cl2', 'z2cr2', 'zdz1cl1', 'zdz1cr1', 'zdz2cl1', 'zdz2cr1', 'drt']   # camera sets of wss640\wss.py, in its order
NROW = re.compile(r"^(\d+)/30 rel (\S+) (\S+) R(\d+)-(\d+) (\S+) (\S+) k(\d+) push \[([\d, ]+)\] W \[(.*?)\] vy (\d+)-(\d+)(?: pull \[([\d, ]+)\])?")
def resultsn(q):
    """NTSC water launch rankings: work\\ntsc<spot>-<set>\\rank-mp<N>.txt from this page, plus the shipped results in research\\results\\ntsc640-spot134."""
    mp = min(3, max(2, int(q.get('mp', ['2'])[0]))); rows = []; seen = set()
    for base, src in ((C.WORK, 'this PC'), (J(BKUNI, 'research', 'results', 'ntsc640-spot134'), 'shipped')):
        try: names = sorted(os.listdir(base))
        except OSError: continue
        for nm in names:
            if not re.match(r'^ntsc\d+u?-\w+$', nm) or nm in seen: continue
            f = J(base, nm, 'rank-mp%d.txt' % mp)
            if not os.path.exists(f): continue
            seen.add(nm)
            for l in open(f, encoding='utf-8', errors='replace'):
                m = NROW.match(l)
                if m: rows.append(dict(n=int(m.group(1)), dir=m.group(2), tw=m.group(3), R0=int(m.group(4)), R1=int(m.group(5)), creep=m.group(6), pull=m.group(7), k=int(m.group(8)), push=[int(x) for x in m.group(9).split(',')], W=re.findall(r"'([\d-]+)'", m.group(10)), vy0=int(m.group(11)), vy1=int(m.group(12)), pullw=[int(x) for x in m.group(13).split(',')] if m.group(13) else None, src=src))
    rows.sort(key=lambda r: (-r['n'], -min(r['push']), -sum(r['push']))); return dict(total=len(rows), rows=rows[:300], sets=NSETS)
N810 = J(BKUNI, 'ntsc810', 'scan')
def results810n(q):
    """NTSC 810 routes found from the page: ntsc810\\scan\\camf-gui<id>-b<N>.txt, lines starting CLIP are confirmed by the full simulator."""
    runs = []; rows = []
    try: fs = sorted(f for f in os.listdir(N810) if re.match(r'^camf-gui\w+-b\d+\.txt$', f))
    except OSError: fs = []
    for f in fs:
        tag = f[5:-4]; n = 0
        try: L = open(J(N810, f), encoding='utf-8', errors='replace').read().splitlines(); mt = os.path.getmtime(J(N810, f))
        except OSError: continue
        for l in L:
            if not l.startswith('CLIP'): continue
            t = l.split('\t'); n += 1; rows.append(dict(run=tag, cols=t[1:], moves=sum(len(c.split()) for c in t[1:3]) if len(t) > 2 else 0))
        meta = {}
        try: meta = json.load(open(J(N810, tag.rsplit('-b', 1)[0] + '-meta.json')))
        except Exception: pass
        for r_ in rows:
            if r_['run'] == tag: r_['meta'] = meta
        runs.append(dict(tag=tag, n=n, total=len(L), when=mt, meta=meta))
    rows.sort(key=lambda r: (r['moves'], r['run'])); return dict(runs=sorted(runs, key=lambda r: -r['when']), total=len(rows), rows=rows[:400])
def states810(q):
    """NTSC savestates standing in the 810 room (map 0x93) on this PC, newest first, for the 810 tab's list. Looks next to the NTSC base savestate
    (and two folders down), in BizHawk's N64 State folder, in ntsc810\\scan and in work. Results are cached by file time."""
    cf = C._conf(); nt = cf.get('NTSC') or {}; rom = nt.get('rom') or ''
    if not os.path.isfile(rom): return {'rom': False, 'states': [], 'note': 'your NTSC 1.0 ROM is not set: run  python bksetup.py'}
    dirs = []
    if nt.get('base_state'): dirs.append((os.path.dirname(nt['base_state']), 2))
    if cf.get('bizhawk'): dirs.append((J(os.path.dirname(cf['bizhawk']), 'N64', 'State'), 1))
    dirs += [(N810, 0), (C.WORK, 2), (J(BKUNI, 'state'), 1)]
    files = set()
    for d, depth in dirs:
        if not os.path.isdir(d): continue
        base = d.rstrip('\\/').count(os.sep)
        for root, ds, fs in os.walk(d):
            if root.count(os.sep) - base >= depth: ds[:] = []
            for f in fs:
                if f.lower().endswith('.state'): files.add(os.path.abspath(J(root, f)))
    for extra in (nt.get('state810'), J(C.GUI, 'state810.txt')):
        if extra and extra.endswith('.txt') and os.path.isfile(extra): extra = open(extra).read().strip()
        if extra and os.path.isfile(extra): files.add(os.path.abspath(extra))
    files = sorted(files, key=lambda f: -os.path.getmtime(f))[:150]
    cache_f = J(C.GUI, 'states810-cache.json')
    try: cache = json.load(open(cache_f))
    except Exception: cache = {}
    todo = [f for f in files if cache.get(f, {}).get('mt') != os.path.getmtime(f)]
    if todo:
        r = subprocess.run([NODE, J(BKUNI, 'page', 'states810.js'), rom, '0'], input=json.dumps(todo), capture_output=True, text=True, timeout=600, creationflags=NOWIN if WIN else 0)
        try: got = {x['path']: x for x in json.loads(r.stdout.strip().splitlines()[-1])}
        except Exception: got = {}
        for f in todo: cache[f] = dict(got.get(f) or {}, mt=os.path.getmtime(f))
        try: json.dump(cache, open(cache_f, 'w'))
        except OSError: pass
    out = [dict(cache[f], path=f) for f in files if cache.get(f, {}).get('map') == 0x93 and 'NTSC' in str(cache[f].get('version', ''))]
    saved = ''
    try: saved = open(J(C.GUI, 'state810.txt')).read().strip()
    except OSError: pass
    return {'rom': True, 'states': out, 'saved': saved if os.path.isfile(saved) else '', 'looked': len(files)}
def pathlive(q):
    """The running route search's latest snapshot (pathjob.js job.live): where it has been and its best line so far."""
    i = q.get('id', [''])[0]
    if not re.match(r'^[\w-]+$', i): raise ValueError('bad id')
    f = J(UJOBS, i + '.live.json')
    if not os.path.exists(f): return {'none': True}
    try: return json.load(open(f, encoding='utf-8'))
    except Exception: return {'none': True}
def clips810n(q):
    """The 177 NTSC 810 bitclip spots (lag punch cancel, A held, pause on update 20) from ntsc810\\scan\\clips-near.txt, for the 3D viewer."""
    seen, out = set(), []
    for l in open(J(N810, 'clips-near.txt')):
        a = l.split()
        if len(a) < 5 or a[0] != 'C' or (a[1], a[2]) in seen: continue
        seen.add((a[1], a[2])); out.append([float(a[3]), float(a[4])])
    return {'spots': out}
def sheet810n(body):
    """Per-move positions of one NTSC 810 route for the PDF sheet: replays it with ntsc810\\scan\\routesim.js (same start, camera and lag setting as the search)."""
    run = str(body.get('run', '')); pre = str(body.get('pre', '')); toks = str(body.get('toks', ''))
    if not re.match(r'^gui\w+-b\d+$', run) or not re.match(r'^[\w+\- ]*$', pre + toks): raise ValueError('bad route')
    try: m = json.load(open(J(N810, run.rsplit('-b', 1)[0] + '-meta.json')))
    except Exception: raise ValueError('the search settings of this run are missing')
    cf = C._conf().get('NTSC') or {}; st = '%r %r %r' % (m['x'], m['z'], m['facing']) + (' %r' % m['y'] if m.get('y') is not None else '')
    env = dict(os.environ, C810_START=st, C810_NOFP='1', C810_STATE=m.get('state') or cf.get('state810') or J(N810, 'c810-start.State'), C810_ROM=cf.get('rom') or '', LAGC='1' if m.get('lag', True) else '0', C810_CAMVALS=' '.join(repr(float(v)) for v in (m.get('camvals') or [])))
    if m.get('cam') is not None: env['C810_CAMSET'] = repr(m['cam'])
    r = subprocess.run([NODE, 'routesim.js', pre, toks], cwd=N810, capture_output=True, text=True, timeout=300, env=env, creationflags=NOWIN if WIN else 0); rows = []
    for l in r.stdout.splitlines():
        q = re.match(r'^(.*?)\s+(-?[\d.]+) (-?[\d.]+) facing (-?[\d.]+) cam (-?[\d.]+)', l)
        if q: rows.append(dict(label=q.group(1).strip(), x=float(q.group(2)), z=float(q.group(3)), facing=float(q.group(4)), cam=float(q.group(5))))
    if not rows: raise ValueError('could not replay the route: ' + (r.stderr or r.stdout)[-300:])
    return dict(rows=rows, meta=m)
def replay810(body):
    """One PAL 810 route played update by update for the 3D viewer (research\\pal810\\s35\\replay810.js: the GPU search's own float math)."""
    run = str(body.get('run', '')); start = str(body.get('start', '')); route = str(body.get('route', ''))
    if not re.match(r'^[\w-]+$', run) or not re.match(r'^\w+$', start) or not re.match(r'^[\w+\-|() ]*$', route): raise ValueError('bad route')
    fs = sorted(f for f in os.listdir(C.S35) if f.startswith('anchors_') and f.endswith('.txt')); fs.sort(key=lambda f: f != 'anchors_%s.txt' % start.lower())
    cands = [f for f in [run + '-anchors.txt'] + fs if os.path.exists(J(C.S35, f)) and any(l.split()[:1] == [start] for l in open(J(C.S35, f), errors='replace'))]
    if not cands: raise ValueError('the start %s is not in any anchors file' % start)
    line = '%s | %s -> crack %r %r facing %r' % (start, route, float(body.get('cx', 0)), float(body.get('cz', 0)), float(body.get('facing', 0)))
    tf = J(C.GUI, 'replay'); os.makedirs(tf, exist_ok=True); first = None
    for anch in cands:   # several anchor files can use the same start name: the right one is the one that ends on the crack
        of = J(tf, '810p-' + hashlib.md5((anch + '|' + line).encode()).hexdigest()[:16] + '.json')
        if not os.path.exists(of): r = subprocess.run([NODE, J(BKUNI, 'research', 'pal810', 's35', 'replay810.js'), J(C.S35, anch), line, of], capture_output=True, text=True, timeout=120, creationflags=NOWIN if WIN else 0)
        if not os.path.exists(of): continue
        b = open(of, 'rb').read(); first = first or b
        if json.loads(b).get('same'): return b
    if first is None: raise ValueError('could not replay the route')
    return first
def replay810n(body):
    """One NTSC 810 route played update by update for the 3D viewer (routesim.js with C810_TRACE: same start, camera and lag as the search)."""
    run = str(body.get('run', '')); pre = str(body.get('pre', '')); toks = str(body.get('toks', ''))
    if not re.match(r'^gui\w+-b\d+$', run) or not re.match(r'^[\w+\- ]*$', pre + toks): raise ValueError('bad route')
    try: m = json.load(open(J(N810, run.rsplit('-b', 1)[0] + '-meta.json')))
    except Exception: raise ValueError('the search settings of this run are missing')
    cf = C._conf().get('NTSC') or {}; st = '%r %r %r' % (m['x'], m['z'], m['facing']) + (' %r' % m['y'] if m.get('y') is not None else '')
    od = J(C.GUI, 'replay'); os.makedirs(od, exist_ok=True); of = J(od, '810n-' + hashlib.md5((run + '|' + pre + '|' + toks).encode()).hexdigest()[:16] + '.json')
    if not os.path.exists(of):
        env = dict(os.environ, C810_START=st, C810_NOFP='1', C810_STATE=m.get('state') or cf.get('state810') or J(N810, 'c810-start.State'), C810_ROM=cf.get('rom') or '', LAGC='1' if m.get('lag', True) else '0', C810_TRACE=of, C810_CAMVALS=' '.join(repr(float(v)) for v in (m.get('camvals') or [])))
        if m.get('cam') is not None: env['C810_CAMSET'] = repr(m['cam'])
        r = subprocess.run([NODE, 'routesim.js', pre, toks], cwd=N810, capture_output=True, text=True, timeout=300, env=env, creationflags=NOWIN if WIN else 0)
        if not os.path.exists(of): raise ValueError('could not replay the route: ' + (r.stderr or r.stdout)[-300:])
    return open(of, 'rb').read()
LIBF = J(C.GUI, 'library.json')
def lib_load():
    try: d = json.load(open(LIBF, encoding='utf-8'))
    except Exception: d = {}
    d.setdefault('starts', []); d.setdefault('targets', []); return d
def lib_save(d):
    os.makedirs(C.GUI, exist_ok=True); tmp = LIBF + '.tmp'; json.dump(d, open(tmp, 'w', encoding='utf-8'), indent=1); os.replace(tmp, LIBF)
def lib_put(body):
    """Save one of your own starts or targets (same name = replace)."""
    kind = body.get('kind'); it = body.get('item') or {}
    if kind not in ('starts', 'targets'): raise ValueError('kind must be starts or targets')
    name = str(it.get('name', '')).strip()[:60]
    if not name: raise ValueError('give it a name')
    num = lambda v: None if v in (None, '') else float(v)
    try:
        e = dict(name=name, version='NTSC' if it.get('version') == 'NTSC' else 'PAL', map=int(it['map']))
        if kind == 'starts': e.update(state=str(it.get('state') or '').strip().strip('"'), rom=str(it.get('rom') or '').strip().strip('"'), pos=[num(v) for v in (it.get('pos') or [None] * 3)], yaw=num(it.get('yaw')), cam=num(it.get('cam')))
        else: e.update(x=num(it.get('x')), y=num(it.get('y')), z=num(it.get('z')), goal='clip' if it.get('goal') == 'clip' else 'reach', note=str(it.get('note') or '')[:120])
    except (KeyError, TypeError, ValueError): raise ValueError('room and numbers are needed')
    with LOCK:
        d = lib_load(); d[kind] = [x for x in d[kind] if x.get('name') != name] + [e]; lib_save(d)
    return d
def lib_del(body):
    with LOCK:
        d = lib_load(); k = body.get('kind')
        if k in d: d[k] = [x for x in d[k] if x.get('name') != body.get('name')]; lib_save(d)
    return d
LEDGE_LIST = ['', 'P', 'P_P', 'J', 'JH', 'B', 'BH'] + ['F' + d for d in ('U', 'UR', 'R', 'DR', 'D', 'DL', 'L', 'UL')] + ['G' + d for d in ('U', 'UR', 'R', 'DR', 'D', 'DL', 'L', 'UL')] + ['GH' + d for d in ('U', 'UR', 'R', 'DR', 'D', 'DL', 'L', 'UL')] + ['J_P', 'P_J', 'FUL_P', 'FUR_P', 'FL_P', 'FR_P']
def ledge_run(e, combo, ver='PAL', out='-'):
    """One move list from a typed spot in the simulator. Returns ledge.js's JSON (where he ends, standing or not)."""
    if not os.path.exists(J(C.BKUNI, 'wss640', 'sim', ver.lower(), 'data', 'map0x76.gz.wasm')): raise ValueError('the room file is missing: run  python wss640\\wss.py fetch  once')
    r = subprocess.run([NODE, C.LEDGE, ver.lower(), J(C.START, 'cup134.csv'), out] + [repr(float(x)) for x in e['pos'] + [e['facing'], e['cam']]] + [combo], capture_output=True, text=True, timeout=300, creationflags=NOWIN if WIN else 0)
    try: return json.loads(r.stdout.strip().splitlines()[-1])
    except Exception: raise ValueError('the move simulator failed: ' + (r.stderr or r.stdout)[-300:])
def ledge_catalog(sid, e):
    from concurrent.futures import ThreadPoolExecutor
    with ThreadPoolExecutor(8) as ex: R = list(ex.map(lambda c: (c, ledge_run(e, c)), LEDGE_LIST))
    O = J(C.CUP, 'moves-' + sid); os.makedirs(O, exist_ok=True); L = []
    for c, r in R:
        if c == '':
            if not r.get('standing'): raise ValueError('Banjo does not stand still at these values in the simulator (he is at %.2f, %.2f, %.2f in state 0x%X). Check the numbers: they must be a spot on the ledge where he stands.' % (r['x'], r['y'], r['z'], r['state']))
            e['pos'] = [r['x'], r['y'], r['z']]; continue
        L.append('%s,%.6f,%.6f,%.6f,%.4f,%X,0,0,0,%.4f,0,0,sim,%.4f\n' % (c, r['x'], r['y'], r['z'], r['facing'], 1 if r.get('standing') and r.get('trotOK') else r['state'] if r['state'] != 1 else 0x4C, e['facing'], r['cam']))
    b0 = R[0][1]; L.insert(0, 'FU,%.6f,%.6f,%.6f,%.4f,1,0,0,0,%.4f,0,0,sim,%.4f\n' % (b0['x'], b0['y'], b0['z'], b0['facing'], e['facing'], b0['cam']))   # the list's base row (as the emulator lists have)
    open(J(O, 'result-sim.csv'), 'w').write(''.join(L))
def spot_add(body):
    """Your own spot for the water launch search. Either typed values (Banjo standing still on the ledge, not in Talon Trot: x, y, z, facing, and the camera angle),
    which need no emulator, or a PAL savestate standing on the ledge (played once in BizHawk; ledge moves can then be added)."""
    name = str(body.get('name', '')).strip()[:40]; st = str(body.get('state', '')).strip().strip('"')
    if not name: raise ValueError('give the spot a name')
    e = dict(name=name, added=time.strftime('%Y-%m-%d %H:%M'))
    if st:
        if not os.path.isfile(st): raise ValueError('savestate file not found: ' + st)
        e['state'] = st
        try:
            rom = (C._conf().get('PAL') or {}).get('rom') or ''
            if os.path.isfile(rom):
                r = read_state(dict(state=st, rom=rom))
                if r.get('map') not in (None, 0x76): raise ValueError('this savestate is in room 0x%X, not the 640 note door room (0x76)' % r['map'])
                if r.get('pos'): e.update(pos=r['pos'], facing=r.get('yaw'))
        except ValueError as x:
            if 'not the 640' in str(x): raise
    else:
        try: v = [float(body[k]) for k in ('x', 'y', 'z', 'facing', 'cam')]
        except Exception: raise ValueError('type x, y, z, facing and the camera angle (or give a savestate)')
        e.update(typed=True, pos=v[:3], facing=v[3], cam=v[4])
    with LOCK:
        d = C.spots_load(); n = 1
        while 'u%d' % n in d: n += 1
        sid = 'u%d' % n
        if e.get('typed'):   # every usual ledge move is played in the simulator now, so the Start list shows where each one ends (wss640\\sim\\ledge.js)
            ledge_catalog(sid, e)
        d[sid] = e; C.spots_save(d); _scans.clear()
    return dict(id=sid, spot=e)
def spot_del(body):
    with LOCK:
        d = C.spots_load(); d.pop(str(body.get('id')), None); C.spots_save(d); _scans.clear()
    return dict(ok=True)
def lag_predict(body):
    """PAL: how long the real console needs to draw the view a savestate shows (lag\\drawtime.js). 40 ms or more is a lag frame."""
    st, rom = str(body.get('state', '')).strip().strip('"'), str(body.get('rom', '')).strip().strip('"')
    if not os.path.isfile(st): raise ValueError('savestate file not found: ' + st)
    if not os.path.isfile(rom): raise ValueError('ROM file not found: ' + rom)
    r = subprocess.run([NODE, J(BKUNI, 'lag', 'drawtime.js'), st, rom], capture_output=True, text=True, timeout=180, cwd=BKUNI, env=dict(os.environ, BK_ROM=rom, NOCONSOLE='1'), creationflags=NOWIN if WIN else 0)
    out = (r.stdout or '').strip(); m = re.search(r'about ([\d.]+) ms', out)
    if not m: raise ValueError('could not predict this view: ' + (r.stderr or out)[-300:])
    return dict(ms=float(m.group(1)), lines=out.splitlines())
def fbits(v):
    import struct
    return struct.unpack('>I', struct.pack('>f', float(v)))[0]

# ------------------------------------------------------------------ pathing (bkuni\pathjob.js: routes of whole moves on the exact engine)
PATH_MOVES = ['walk', 'pause', 'turn', 'fptwirl', 'punch', 'cancel', 'punchZ', 'jump', 'bflip', 'roll', 'barge', 'bargeZ', 'bargeB', 'face', 'cface', 'creep', 'trot', 'trotjump', 'shock', 'flap', 'peck', 'buster', 'slide', 'ww', 'eggs', 'boots', 'trainers', 'fly', 'camL', 'camR', 'camZ', 'camB']
def rooms():
    try: return json.load(open(J(BKUNI, 'data', 'rooms.json'), encoding='utf-8'))
    except Exception: return []
def read_state(body):
    st, rom = str(body.get('state', '')).strip().strip('"'), str(body.get('rom', '')).strip().strip('"')
    if not os.path.isfile(st): raise ValueError('savestate file not found: ' + st)
    if not os.path.isfile(rom): raise ValueError('ROM file not found: ' + rom)
    r = subprocess.run([NODE, J(BKUNI, 'bkstate.js'), st, rom, '--json'], capture_output=True, text=True, timeout=120, creationflags=NOWIN if WIN else 0)
    try: return json.loads(r.stdout.strip().splitlines()[-1])
    except Exception: raise ValueError('could not read the savestate: ' + (r.stderr or r.stdout)[-300:])
def clips(q):
    """Clip data of one room for the Clips panel (cut down once by bkuni\\clips.js, kept in data\\clips-0xNN.json)."""
    mp = int(q.get('map', ['0'])[0]); ver = 'NTSC' if q.get('ver', ['PAL'])[0] == 'NTSC' else 'PAL'; f = J(BKUNI, 'data', 'clips-0x%02X%s.json' % (mp, '-ntsc' if ver == 'NTSC' else ''))
    if not os.path.exists(f) or b'"v":2' not in open(f, 'rb').read(40):   # version 2 (2026-12-01): rooms without a holds list use the holdsA census
        r = subprocess.run([NODE, J(BKUNI, 'clips.js'), str(mp), ver], capture_output=True, text=True, timeout=600, cwd=BKUNI, creationflags=NOWIN if WIN else 0)
        if not os.path.exists(f): raise ValueError('no clip data for this room: ' + (r.stdout + r.stderr).strip()[-200:])
    return json.load(open(f, encoding='utf-8'))
STK = {'U': [0, 80], 'UR': [80, 80], 'UL': [-80, 80], 'D': [0, -80], 'DR': [80, -80], 'DL': [-80, -80], 'L': [-80, 0], 'R': [80, 0]}
def ws_replay(q):
    """One water launch setup played in the simulator from the ledge to the launch, for the 3D viewer (wss640\\sim\\replay.js)."""
    g = lambda k, d='': q.get(k, [d])[0]; ver = qver(q); S = scan(ver); d = parse_dir(g('dir'), S['codes'])
    if not d: raise ValueError('unknown result folder')
    if not re.match(r'^[LRN]\d+$', g('tw')) or g('sw') not in ('', 'U', 'UL', 'UR') or g('ps') not in STK or g('pl') not in STK: raise ValueError('bad setup')
    si = C.start_info(d['spot'], d['combo'], ver=ver)
    if not os.path.exists(si['csv']): raise ValueError('the start file of this spot is not on this computer (%s); run a search of the spot here first' % os.path.basename(si['csv']))
    gp = C.GNAME[d['group']]; job = dict(ver=ver.lower(), mode='cup', start=si['csv'], d=g('tw')[0], F=int(g('tw')[1:]), SK=g('sw') or 'UR', cam=gp[1], rd=int(gp[2]), R=int(g('R')), W=int(g('W')), creep=STK[g('ps')], k=int(g('k')), pull=STK[g('pl')], flip=1 if d['flip'] else 0)
    od = J(C.GUI, 'replay'); os.makedirs(od, exist_ok=True); key = hashlib.md5(json.dumps(job, sort_keys=True).encode()).hexdigest()[:16]; jf = J(od, key + '.job.json'); of = J(od, key + '.json')
    rf = J(BKUNI, 'wss640', 'sim', ver.lower(), 'data', 'map0x76.gz.wasm')
    if not os.path.exists(rf): subprocess.run([PY, J(BKUNI, 'wss640', 'wss.py'), 'fetch'], capture_output=True, timeout=300, cwd=J(BKUNI, 'wss640'), creationflags=NOWIN if WIN else 0)
    if not os.path.exists(of):
        json.dump(job, open(jf, 'w')); r = subprocess.run([NODE, J(BKUNI, 'wss640', 'sim', 'replay.js'), jf, of], capture_output=True, text=True, timeout=300, cwd=J(BKUNI, 'wss640', 'sim'), creationflags=NOWIN if WIN else 0)
        if not os.path.exists(of): raise ValueError('the replay failed: ' + (r.stdout + r.stderr).strip()[-300:])
    return open(of, 'rb').read()
def ws_replayn(q):
    """One NTSC water launch setup of wss.py (the recorded-swim search, work\\ntsc<spot>-<set>) played for the 3D viewer."""
    g = lambda k, d='': q.get(k, [d])[0]
    m = re.match(r'^ntsc(\d+)\w*?-(\w+?)(-flip)?$', g('dir')); t = re.match(r'^([LRN])(\d+)(UL|UR)?$', g('tw'))
    if not m or not t or g('ps') not in STK or g('pl') not in STK: raise ValueError('bad setup')
    import importlib.util; sp = importlib.util.spec_from_file_location('wss', J(BKUNI, 'wss640', 'wss.py')); W = importlib.util.module_from_spec(sp); sp.loader.exec_module(W)
    st = next((x for x in W.SETS if x[0] == m.group(2)), None)
    if not st: raise ValueError('unknown camera set ' + m.group(2))
    opt = dict(st[2]);
    if st[1] == 'D': opt['dive'] = [-80, 80] if t.group(3) == 'UL' else [80, 80]
    start = J(BKUNI, 'wss640', 'sim', 'ntsc', 'start', 's%s.csv' % m.group(1))
    if not os.path.exists(start): raise ValueError('no start file for spot ' + m.group(1))
    job = dict(ver='ntsc', mode='live', start=start, d=t.group(1), F=int(t.group(2)), live=opt, R=int(g('R')), W=int(g('W')), creep=STK[g('ps')], k=int(g('k')), pull=STK[g('pl')], flip=1 if m.group(3) else 0)
    od = J(C.GUI, 'replay'); os.makedirs(od, exist_ok=True); key = hashlib.md5(json.dumps(job, sort_keys=True).encode()).hexdigest()[:16]; jf = J(od, key + '.job.json'); of = J(od, key + '.json')
    if not os.path.exists(of):
        json.dump(job, open(jf, 'w')); r = subprocess.run([NODE, J(BKUNI, 'wss640', 'sim', 'replay.js'), jf, of], capture_output=True, text=True, timeout=300, cwd=J(BKUNI, 'wss640', 'sim'), creationflags=NOWIN if WIN else 0)
        if not os.path.exists(of): raise ValueError('the replay failed: ' + (r.stdout + r.stderr).strip()[-300:])
    return open(of, 'rb').read()
def banjo_model():
    """Banjo's model, textures and animations for the 3D viewer, read once from the user's ROM (tools/banjo_model.js -> data/banjo/banjo.json)."""
    f = J(BKUNI, 'data', 'banjo', 'banjo.json')
    if not os.path.exists(f):
        cf = C._conf(); rom = ((cf.get('PAL') or {}).get('rom')) or ((cf.get('NTSC') or {}).get('rom')) or ''
        r = subprocess.run([NODE, J(BKUNI, 'tools', 'banjo_model.js')] + ([rom] if rom else []), capture_output=True, text=True, timeout=300, cwd=BKUNI, creationflags=NOWIN if WIN else 0)
        if not os.path.exists(f): return {'error': 'Banjo\'s model is read from your ROM: ' + (r.stdout + r.stderr).strip()[-200:]}
    return open(f, 'rb').read()
def room_actors(q):
    """A room's actors (setup file) with their real models, read once from the user's ROM (tools/room_actors.js -> data/actors/0xNN.json)."""
    mp = int(q.get('map', ['0'])[0]); f = J(BKUNI, 'data', 'actors', '0x%02X.json' % mp)
    if not os.path.exists(f):
        cf = C._conf(); rom = ((cf.get('PAL') or {}).get('rom')) or ((cf.get('NTSC') or {}).get('rom')) or ''
        r = subprocess.run([NODE, J(BKUNI, 'tools', 'room_actors.js'), '0x%X' % mp] + ([rom] if rom else []), capture_output=True, text=True, timeout=300, cwd=BKUNI, creationflags=NOWIN if WIN else 0)
        if not os.path.exists(f): return {'error': (r.stdout + r.stderr).strip()[-200:]}
    return open(f, 'rb').read()
def room_model(q):
    """A room's real look (map models with textures), read once from the user's ROM (tools/room_model.js -> data/roommodel/0xNN.json)."""
    mp = int(q.get('map', ['0'])[0]); f = J(BKUNI, 'data', 'roommodel', '0x%02X.json' % mp)
    if not os.path.exists(f):
        r = subprocess.run([NODE, J(BKUNI, 'tools', 'room_model.js'), '0x%X' % mp], capture_output=True, text=True, timeout=300, cwd=BKUNI, creationflags=NOWIN if WIN else 0)
        if not os.path.exists(f): return {'error': (r.stdout + r.stderr).strip()[-300:]}
    return open(f, 'rb').read()
def roommap(q):
    """Top-down picture data of one room for the map (roommap.js, kept in data\\mapview-0xNN.json)."""
    mp = int(q.get('map', ['0'])[0]); ver = 'NTSC' if q.get('ver', ['PAL'])[0] == 'NTSC' else 'PAL'; f = J(BKUNI, 'data', 'mapview-0x%02X%s.json' % (mp, '-ntsc' if ver == 'NTSC' else ''))
    if not os.path.exists(f) or b'"v":2' not in open(f, 'rb').read(40):   # version 2 (2026-12-01): static objects' collision included
        r = subprocess.run([NODE, J(BKUNI, 'roommap.js'), str(mp), ver], capture_output=True, text=True, timeout=600, cwd=BKUNI, creationflags=NOWIN if WIN else 0)
        if not os.path.exists(f): raise ValueError('no map for this room: ' + (r.stdout + r.stderr).strip()[-200:])
    return open(f, 'rb').read()
def path_results(q):
    jid = q.get('id', [''])[0]; out = []
    try: fs = sorted((f for f in os.listdir(UJOBS) if f.endswith('.result.json')), reverse=True)
    except OSError: fs = []
    for f in fs[:40]:
        i = f[:-12]
        if jid and i != jid: continue
        try: r = json.load(open(J(UJOBS, f), encoding='utf-8'))
        except Exception: continue
        e = dict(id=i, map=r.get('map'), version=r.get('version'), camera=r.get('camera'), found=r.get('found'), closest=r.get('closest'), spots=r.get('spots'), seconds=r.get('seconds'), goal=r['job'].get('goal'), target=r['job'].get('target'), start=r.get('start'), fromState=bool(r['job'].get('start', {}).get('state')))
        if jid:
            e['stateNames'] = r.get('stateNames'); e['job'] = dict(target=r['job'].get('target'))
            e['routes'] = []
            for x in r.get('routes', []):
                y = {k: x.get(k) for k in ('n', 'kind', 'moves', 'updates', 'steps', 'final', 'desc', 'end', 'facing', 'dist', 'checkable', 'path', 'trace')}; cf = J(BKUNI, 'check', 'out', '%s-r%d.txt' % (i, x['n']))
                if os.path.exists(cf): y['check'] = open(cf, encoding='utf-8', errors='replace').read()[:1500]
                e['routes'].append(y)
        out.append(e)
    return dict(jobs=out)

# ------------------------------------------------------------------ queue
QF = J(C.GUI, 'queue.json'); Q = {'jobs': []}; PROC = {}; BUSY = {'t': 0, 'who': []}
def q_save():
    os.makedirs(C.GUI, exist_ok=True); tmp = QF + '.tmp'; json.dump(Q, open(tmp, 'w', encoding='utf-8'), indent=1); os.replace(tmp, QF)
def q_load():
    try: Q.update(json.load(open(QF, encoding='utf-8')))
    except Exception: pass
    for j in Q['jobs']:
        if j['status'] in ('running', 'waiting'): j['status'] = 'interrupted'; j['note'] = 'The page was closed while this job was running.'
    Q['jobs'] = Q['jobs'][-60:]
OTHER = re.compile(r'(s3\d_run|trot810\w*|cupsim|spotrun|batch\d+|cupconfirm|cuppunch\w*|cupall|cupgpu\d*|bench76\w*|v6check|gem76\w*|gap76\w*|wdist76|wmin76|notwirl76|speedq76)\.py', re.I)
def others_running(maxage=10):
    """Other searches on this PC (not started by the page): swim76.exe or one of the search scripts. Windows only."""
    if not WIN: return []
    if time.time() - BUSY['t'] < maxage: return BUSY['who']
    who = []
    try:
        ps = "Get-CimInstance Win32_Process | Where-Object { $_.Name -match '^(python|pythonw|swim76|s3[0-9]\\w*|trot810\\w*|a810\\w*)\\.exe$' } | ForEach-Object { $_.Name + '|' + $_.CommandLine }"
        r = subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', ps], capture_output=True, text=True, timeout=30, creationflags=NOWIN)
        for l in r.stdout.splitlines():
            nm, _, cmd = l.partition('|')
            if 'guijob.py' in cmd: continue
            if not nm.lower().startswith('python'): who.append(nm + ' (a GPU search)')
            else:
                m = OTHER.search(cmd)
                if m: who.append(m.group(0))
    except Exception as e: who = []; log('busy check failed: %r' % e)
    BUSY.update(t=time.time(), who=sorted(set(who))); return BUSY['who']
def title(s):
    if s['type'] == 'path':
        nm = next((r['name'] for r in rooms() if r['map'] == s['map']), 'room 0x%X' % s['map'])
        return 'Pathing: %s (%s) — %s (%.1f, %.1f), up to %d moves, %d s' % (nm, s['version'], 'route + clip move at' if s['goal'] == 'clip' else 'route to', s['target']['x'], s['target']['z'], s['depth'], s['seconds'])
    if s['type'] == 'pathcheck': return 'BizHawk check: pathing %s, route %d' % (s['pathId'], s['route'])
    if s['type'] == 'clip810':
        T = {'verified': 'the 10 verified clip cracks', 'redline': 'the 11,999 red-line cracks', 'every': 'every crack (103,402)'}
        return '810 clip route: from %s to %s — up to %d + %d moves, %d min limit' % ({'popb': 'PopB', 'popa': 'PopA', 'custom': 'a custom start'}[s['start']], T[s['targets']], s['dmax'], s['rmax'], s['minutes'])
    if s['type'] == 'getdata': return 'Download the clip data of every room (%s)' % ('PAL and NTSC' if s['version'] == 'both' else s['version'])
    if s['type'] == 'searchn': return 'Water launch (NTSC): spot %s, %d camera set%s, %s' % (s['spot'], len(s['sets']), '' if len(s['sets']) == 1 else 's', 'fast' if s['fast'] else 'full')
    if s['type'] == 'clip810n': return '810 clip route (NTSC): from (%.3f, %.3f) facing %.3f, %d to %d moves' % (s['x'], s['z'], s['facing'], s['bmin'], s['bmax'])
    st = '%s, %s' % (C.spot_name(s['spot']), C.combo_words(s['combo']).lower())
    if s['type'] == 'search':
        tw = ('twirl %s %d–%d' % ({'L': 'Left', 'R': 'Right'}[s['twirlDir']], s['twirlFrom'], s['twirlTo'])) + (' + no twirl' if s.get('noTwirl') else '')
        return 'Search (%s): %s — %d camera set%s, %s, swim %s, %s' % (s.get('version', 'PAL'), st, len(s['groups']), '' if len(s['groups']) == 1 else 's', tw, '/'.join(s['sticks']), 'fast' if s['fast'] else 'full')
    if s['type'] == 'confirm': return 'BizHawk check: %s — %s' % (st, ', '.join('%s %s' % (C.GNAME[i['group']][3], i['variant']) for i in s['items']))
    return 'Test move: ' + st
FIRST810N = tuple(m + sp for m in ('punch', 'punchz', 'barge', 'bargerel', 'bargehold') for sp in ('_lag', '_nolag'))   # ntsc810/scan/moves810.js
def check_spec(s):
    if s.get('type') == 'path':
        try:
            mp = int(s['map']); T = s['target']; tgt = dict(x=float(T['x']), z=float(T['z']))
            if T.get('y') not in (None, ''): tgt['y'] = float(T['y'])
            st = s['start']
            if st.get('state'):
                start = dict(state=str(st['state']).strip().strip('"'), rom=str(st['rom']).strip().strip('"'))
                if not os.path.isfile(start['state']) or not os.path.isfile(start['rom']): raise ValueError('savestate or ROM file not found')
            else: start = dict(pos=[float(v) for v in st['pos']], yaw=float(st['yaw']), cam=float(st['cam']))
        except (KeyError, TypeError): raise ValueError('pathing needs a room, a start and a target')
        mv = {k: bool(s.get('moves', {}).get(k)) for k in PATH_MOVES}
        if not any(mv.values()): raise ValueError('tick at least one move')
        mu = {k: int(v) for k, v in (s.get('maxUse') or {}).items() if k in PATH_MOVES and str(v).strip() != '' and int(v) >= 0}
        out = dict(type='path', version='NTSC' if s.get('version') == 'NTSC' else 'PAL', map=mp, start=start, target=tgt, goal='clip' if s.get('goal') == 'clip' else 'reach', reachTol=float(s.get('reachTol', 1)),
                   moves=mv, maxUse=mu, depth=max(1, min(30, int(s.get('depth', 3)))), beam=max(10, min(20000, int(s.get('beam', 120)))), seconds=max(10, min(86400, int(s.get('seconds', 120)))), objective='time' if s.get('objective') == 'time' else 'moves', dive=bool(s.get('dive')))
        lm = {k: True for k, v in (s.get('lagMoves') or {}).items() if v and k in PATH_MOVES}; lo = {k: True for k, v in (s.get('lagOnly') or {}).items() if v and k in lm}
        if lm: out.update(lagMoves=lm, lagOnly=lo)
        if s.get('seed') not in (None, ''): out['seed'] = max(0, min(10**9, int(s['seed'])))   # rand_seed(n): the generator n draws after power-on
        if s.get('rng'): out['rng'] = [int(v) & 0xFFFFFFFF if int(v) >= 0 else int(v) for v in s['rng']][:3]
        for k in ('goldFeathers', 'eggs'):
            if s.get(k) not in (None, ''): out[k] = max(0, min(255, int(s[k])))   # items carried (wonderwing, Fire eggs)
        if s.get('nav'): out['nav'] = True   # long-distance navigator (walk and jump across the room) instead of the exact move chain
        if s.get('seamPts'):   # a clip target on a seam: every clipping crack of that seam counts (bkchain.js o.seamPts / o.spotPts)
            pts = [[float(q[0]), float(q[1]), float(q[2])] for q in s['seamPts'][:2000]]; out['options'] = dict(seamPts=pts, spotPts=pts, spotTol=0.2)   # [x, y, z] (bksearch.js seamOf)
        if s.get('live'): out['live'] = True   # write <job>.live.json while it runs (the 3D viewer shows the search as it goes)
        R = s.get('rail') or {}
        if R.get('pts'):   # guide rail: drawn points (the start and the target are added at its ends), Banjo stays within width of the line
            out['rail'] = dict(pts=[[float(q[0]), float(q[1]), float(q[2])] for q in R['pts'][:200]], width=max(1.0, min(5000.0, float(R.get('width', 80)))))
        if s.get('reachFacing') not in (None, ''): out.update(reachFacing=float(s['reachFacing']), reachFacingTol=float(s.get('reachFacingTol', 1)))
        if s.get('enemies') in ('around', 'kill', 'both'): out['enemies'] = s['enemies']   # an enemy in the way: go around it, kill it, or try both (pathjob.js)
        if s.get('actorCheck') is False: out['actorCheck'] = False   # ignore the moving actors (routes are not played with them)
        TH = []   # more goals after the first (pathjob.js job.then): searched one after another from where the last one ends
        for g in (s.get('then') or [])[:4]:
            try: tt = dict(x=float(g['target']['x']), z=float(g['target']['z']))
            except (KeyError, TypeError, ValueError): raise ValueError('every further goal needs x and z')
            if g['target'].get('y') not in (None, ''): tt['y'] = float(g['target']['y'])
            e = dict(target=tt, goal=g.get('goal') if g.get('goal') in ('reach', 'clip', 'pass') else 'reach', reachTol=max(0.001, min(5000.0, float(g.get('reachTol') or (1 if g.get('goal') == 'clip' else 40)))))
            if g.get('seconds'): e['seconds'] = max(10, min(86400, int(g['seconds'])))
            TH.append(e)
        if TH: out['then'] = TH
        return out
    if s.get('type') == 'pathcheck':
        pid = str(s.get('pathId', '')); n = int(s.get('route', 0)); rf = J(UJOBS, pid + '.result.json')
        if not re.match(r'^[\w-]+$', pid) or not os.path.exists(rf): raise ValueError('no such pathing job')
        if not os.path.exists(J(UJOBS, '%s.route%d.txt' % (pid, n))): raise ValueError('this route has no input file (only the first 5 routes, and no first-person twirls yet)')
        if not json.load(open(rf, encoding='utf-8'))['job']['start'].get('state'): raise ValueError('a BizHawk check needs a start that came from a savestate')
        return dict(type='pathcheck', pathId=pid, route=n)
    if s.get('type') == 'clip810':
        if s.get('start') not in ('popb', 'popa', 'custom') or s.get('targets') not in ('verified', 'redline', 'every'): raise ValueError('pick a start and a target list')
        out = dict(type='clip810', start=s['start'], targets=s['targets'], dmax=int(s.get('dmax', 4)), rmax=int(s.get('rmax', 2)), minutes=int(s.get('minutes', 30)), mask=(int(s.get('mask', 63)) | 2) & 8191)
        if not (0 <= out['dmax'] <= 6 and 1 <= out['rmax'] <= 2 and 1 <= out['minutes'] <= 600): raise ValueError('moves 0-6, table 1-2, time 1-600 minutes')
        if s['start'] == 'custom':
            try: v = [float(s[k]) for k in ('x', 'z', 'facing', 'cam')]
            except Exception: raise ValueError('custom start needs x, z, facing and camera angle')
            out.update(x=v[0], z=v[1], facing=v[2], cam=v[3], bits=[fbits(a) for a in v])
        return out
    if s.get('type') == 'getdata':
        v = s.get('version') if s.get('version') in ('PAL', 'NTSC') else 'both'; return dict(type='getdata', version=v)
    if s.get('type') == 'searchn':
        sets = [x for x in s.get('sets', []) if x in NSETS]
        if s.get('spot') not in ('134', '143') or not sets: raise ValueError('pick a spot and at least one camera set')
        return dict(type='searchn', spot=s['spot'], sets=sets, fast=bool(s.get('fast', True)))
    if s.get('type') == 'clip810n':
        opt = lambda k, f: None if s.get(k) in (None, '') else f(s[k])
        try: out = dict(type='clip810n', x=float(s['x']), z=float(s['z']), facing=float(s['facing']), bmin=int(s.get('bmin', 10)), bmax=int(s.get('bmax', 12)), y=opt('y', float), cam=opt('cam', float),
                        maxTwirl=opt('maxTwirl', int), crouch=bool(s.get('crouch', True)), lag=bool(s.get('lag', True)), twirlLag=bool(s.get('twirlLag', False)), first=[f for f in (s['first'] if 'first' in s else ['punch_lag', 'punch_nolag', 'barge_lag', 'barge_nolag']) if f in FIRST810N], state=str(s.get('state') or '').strip().strip('"'), two=bool(s.get('two')), camvals=[float(v) for v in (s.get('camvals') or [])][:5] or None)
        except Exception: raise ValueError('the start needs x, z and facing (numbers)')
        if out['state'] and out['state'] != 'none' and not os.path.isfile(out['state']): raise ValueError('savestate file not found: ' + out['state'])
        if not (1 <= out['bmin'] <= out['bmax'] <= 15): raise ValueError('moves: 1 to 15, from <= to')
        return out
    if s.get('type') not in ('search', 'confirm', 'move'): raise ValueError('unknown job type')
    if s.get('spot') not in C.SPOTS: raise ValueError('unknown spot')
    c = s.get('combo', '')
    if not isinstance(c, str) or not C.combo_ok(c) or len(c.split('_')) > 4: raise ValueError('bad move list (at most 4 moves)')
    out = dict(type=s['type'], spot=s['spot'], combo=c, version='NTSC' if s.get('version') == 'NTSC' else 'PAL')
    if out['version'] == 'NTSC' and s['type'] != 'search': raise ValueError('BizHawk steps (new ledge moves, the BizHawk check) are PAL only for now')
    if s['type'] == 'search':
        g = [x for x in s.get('groups', []) if x in C.GNAME]; st = [x for x in s.get('sticks', []) if x in ('U', 'UR', 'UL')]
        if not g: raise ValueError('pick at least one camera set')
        if not st: raise ValueError('pick at least one swim stick')
        a, b = int(s.get('twirlFrom', 1)), int(s.get('twirlTo', 199))
        if not (1 <= a <= b <= 199): raise ValueError('twirl frames must be 1 to 199, from <= to')
        if s.get('twirlDir') not in ('L', 'R'): raise ValueError('twirl direction')
        out.update(groups=g, sticks=st, twirlFrom=a, twirlTo=b, twirlDir=s['twirlDir'], noTwirl=bool(s.get('noTwirl')), fast=bool(s.get('fast', True)))
    elif s['type'] == 'confirm':
        it = [dict(group=i['group'], variant=i['variant']) for i in s.get('items', []) if i.get('group') in C.GNAME and re.match(r'^[LRN]\d{1,3}(UL|UR|U)$', str(i.get('variant', '')))]
        if not it or len(it) > 16: raise ValueError('nothing to check')
        out.update(items=it)
    return out
def q_add(spec):
    with LOCK:
        for j in Q['jobs']:
            if j['status'] in ('queued', 'waiting', 'running') and j['spec'] == spec: raise ValueError('this job is already in the queue')
        jid = time.strftime('%Y%m%d-%H%M%S'); n = 1
        while any(j['id'] == jid for j in Q['jobs']): n += 1; jid = time.strftime('%Y%m%d-%H%M%S') + '-%d' % n
        j = dict(id=jid, spec=spec, title=title(spec), status='queued', added=time.time(), started=None, ended=None, note='')
        Q['jobs'].append(j); q_save(); return j
def q_stop(jid):
    with LOCK:
        for j in Q['jobs']:
            if j['id'] != jid: continue
            if j['status'] in ('queued', 'waiting'): j['status'] = 'removed'; j['ended'] = time.time()
            elif j['status'] == 'running':
                p = PROC.get(jid)
                if p and WIN: subprocess.run(['taskkill', '/F', '/T', '/PID', str(p.pid)], capture_output=True, creationflags=NOWIN)
                elif p: p.kill()
                j['status'] = 'stopped'; j['ended'] = time.time()
            q_save(); return j
    raise ValueError('no such job')
def worker():
    while True:
        try:
            time.sleep(2)
            with LOCK:
                run = next((j for j in Q['jobs'] if j['status'] == 'running'), None)
                if run:
                    p = PROC.get(run['id'])
                    if p is None or p.poll() is not None:
                        rc = p.returncode if p else 1; run['status'] = 'done' if rc == 0 else 'failed'; run['ended'] = time.time(); PROC.pop(run['id'], None); q_save()
                    continue
                nxt = next((j for j in Q['jobs'] if j['status'] in ('queued', 'waiting')), None)
            if not nxt: continue
            who = [] if nxt['spec']['type'] in ('path', 'pathcheck') else others_running(maxage=8)   # pathing runs on the CPU: it does not wait for GPU searches
            with LOCK:
                if nxt['status'] not in ('queued', 'waiting'): continue
                if who:
                    if nxt['status'] != 'waiting' or nxt.get('note') != 'Waiting: another search is running (%s).' % ', '.join(who):
                        nxt['status'] = 'waiting'; nxt['note'] = 'Waiting: another search is running (%s).' % ', '.join(who); q_save()
                    continue
                if not WIN and nxt['spec']['type'] not in ('path', 'getdata'): nxt['status'] = 'failed'; nxt['note'] = 'This kind of job needs the Windows setup (GPU or emulator). Route searches run anywhere.'; nxt['ended'] = time.time(); q_save(); continue
                os.makedirs(C.JOBS, exist_ok=True); jf = J(C.JOBS, nxt['id'] + '.json'); json.dump(dict(nxt['spec'], id=nxt['id']), open(jf, 'w', encoding='utf-8'))
                lo = open(J(C.JOBS, nxt['id'] + '.log'), 'w', encoding='utf-8')
                sp = nxt['spec']
                if sp['type'] == 'path':
                    os.makedirs(UJOBS, exist_ok=True); pj = J(UJOBS, nxt['id'] + '.json'); json.dump(dict(sp, id=nxt['id']), open(pj, 'w', encoding='utf-8')); cmd = [NODE, J(BKUNI, 'pathjob.js'), pj]; cwd = BKUNI
                elif sp['type'] == 'getdata': cmd = [PY, '-u', J(BKUNI, 'tools', 'get_clipdata.py'), sp['version']]; cwd = BKUNI
                elif sp['type'] == 'pathcheck':
                    r = json.load(open(J(UJOBS, sp['pathId'] + '.result.json'), encoding='utf-8')); x = next(q for q in r['routes'] if q['n'] == sp['route']); h = '%02X' % r['map']
                    cmd = [PY, '-u', J(BKUNI, 'check', 'run_check.py'), '%s-r%d' % (sp['pathId'], sp['route']), r['job']['start']['state'], J(UJOBS, '%s.route%d.txt' % (sp['pathId'], sp['route'])),
                           J(BKUNI, 'data', 'map0x%s.gz.wasm' % h), r['version'], ','.join(repr(float(v)) for v in x['end'])] + ([str(int(x['endUpdate']))] if x.get('endUpdate') else []); cwd = BKUNI
                else: cmd = [PY, '-u', J(HERE, 'guijob.py'), jf]; cwd = C.H
                PROC[nxt['id']] = subprocess.Popen(cmd, cwd=cwd, stdout=lo, stderr=subprocess.STDOUT, creationflags=NOWIN if WIN else 0, env=dict(os.environ, PYTHONIOENCODING='utf-8'))
                nxt['status'] = 'running'; nxt['started'] = time.time(); nxt['note'] = ''; q_save()
        except Exception as e: log('worker error: %r' % e); time.sleep(5)
def job_view(j):
    v = dict(j); v['progress'] = None; v['tail'] = ''
    if j['status'] in ('running', 'done', 'failed', 'stopped'):
        try:
            with open(J(C.JOBS, j['id'] + '.log'), 'rb') as f:
                f.seek(0, 2); n = f.tell(); f.seek(max(0, n - 6000)); t = f.read().decode('utf-8', 'replace')
            L = t.splitlines()[(1 if n > 6000 else 0):]; pr = [l for l in L if 'PROGRESS ' in l]
            if pr:
                m = re.search(r'PROGRESS (\d+)/(\d+) ?(.*)', pr[-1])
                if m: v['progress'] = dict(i=int(m.group(1)), n=int(m.group(2)), text=m.group(3))
            v['tail'] = '\n'.join(l for l in L if 'PROGRESS ' not in l)[-3500:]
        except OSError: pass
    return v
def status():
    with LOCK: jobs = [dict(j) for j in Q['jobs']]
    act = [job_view(j) for j in jobs if j['status'] in ('running', 'waiting', 'queued')]
    done = [job_view(j) for j in jobs if j['status'] not in ('running', 'waiting', 'queued', 'removed')][-8:][::-1]
    return dict(now=time.time(), active=act, history=done, others=others_running(maxage=20) if not any(j['status'] == 'running' for j in jobs) else [])

# ------------------------------------------------------------------ http
def log(s):
    try:
        os.makedirs(C.GUI, exist_ok=True); open(J(C.GUI, 'server.log'), 'a', encoding='utf-8').write(time.strftime('%Y-%m-%d %H:%M:%S ') + s + '\n')
    except OSError: pass
class Hd(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def host_ok(self): return (self.headers.get('Host') or '').split(':')[0] in ('127.0.0.1', 'localhost')
    def send(self, code, body, ctype='application/json; charset=utf-8'):
        b = body if isinstance(body, bytes) else (json.dumps(body) if not isinstance(body, str) else body).encode('utf-8')
        self.send_response(code); self.send_header('Content-Type', ctype); self.send_header('Content-Length', str(len(b))); self.send_header('Cache-Control', 'no-store'); self.end_headers(); self.wfile.write(b)
    def do_GET(self):
        if not self.host_ok(): return self.send(403, {'error': 'local use only'})
        u = urlparse(self.path); q = parse_qs(u.query)
        try:
            if u.path in ('/', '/index.html'): return self.send(200, open(J(HERE, 'gui.html'), 'rb').read(), 'text/html; charset=utf-8')
            if u.path in ('/engine/bkrand.js', '/engine/actors/clanker.js'): return self.send(200, open(J(BKUNI, *u.path.strip('/').split('/')), 'rb').read(), 'text/javascript; charset=utf-8')   # engine code the page runs too
            if u.path == '/api/ping': return self.send(200, {'ok': True, 'app': 'gpugui', 'legacy': True, 'layout': 'full' if C.LEGACY else 'standalone'})
            if u.path == '/api/catalog': return self.send(200, catalog(q))
            if u.path == '/api/results': return self.send(200, results(q))
            if u.path == '/api/results810': return self.send(200, results810(q))
            if u.path == '/api/resultsn': return self.send(200, resultsn(q))
            if u.path == '/api/results810n': return self.send(200, results810n(q))
            if u.path == '/api/states810': return self.send(200, states810(q))
            if u.path == '/api/clips810n': return self.send(200, clips810n(q))
            if u.path == '/api/pathlive': return self.send(200, pathlive(q))
            if u.path == '/api/library': return self.send(200, lib_load())
            if u.path == '/api/rooms': return self.send(200, dict(rooms=rooms(), moves=PATH_MOVES))
            if u.path == '/api/pathresults': return self.send(200, path_results(q))
            if u.path == '/api/roommap': return self.send(200, roommap(q))
            if u.path == '/api/clips': return self.send(200, clips(q))
            if u.path == '/api/banjo': return self.send(200, banjo_model())
            if u.path == '/api/roomactors': return self.send(200, room_actors(q))
            if u.path == '/api/roommodel': return self.send(200, room_model(q))
            if u.path == '/api/wsreplay': return self.send(200, ws_replay(q))
            if u.path == '/api/wsreplayn': return self.send(200, ws_replayn(q))
            if u.path == '/api/status': return self.send(200, status())
            return self.send(404, {'error': 'not found'})
        except ValueError as e: return self.send(400, {'error': str(e)})
        except Exception as e: log('GET %s: %r' % (self.path, e)); return self.send(500, {'error': repr(e)})
    def do_POST(self):
        # a custom header + JSON body: other web pages cannot send this to the local server
        if not self.host_ok() or self.headers.get('X-GUI') != '1': return self.send(403, {'error': 'local use only'})
        try:
            n = int(self.headers.get('Content-Length') or 0); body = json.loads(self.rfile.read(n).decode('utf-8') or '{}') if n < 100000 else {}
            if self.path == '/api/run': return self.send(200, {'ok': True, 'job': q_add(check_spec(body))})
            if self.path == '/api/readstate': return self.send(200, read_state(body))
            if self.path == '/api/sheet810n': return self.send(200, sheet810n(body))
            if self.path == '/api/replay810n': return self.send(200, replay810n(body))
            if self.path == '/api/replay810': return self.send(200, replay810(body))
            if self.path == '/api/lag': return self.send(200, lag_predict(body))
            if self.path == '/api/library': return self.send(200, lib_put(body))
            if self.path == '/api/library/delete': return self.send(200, lib_del(body))
            if self.path == '/api/spots': return self.send(200, spot_add(body))
            if self.path == '/api/spots/delete': return self.send(200, spot_del(body))
            if self.path == '/api/stop': return self.send(200, {'ok': True, 'job': q_stop(str(body.get('id')))})
            return self.send(404, {'error': 'not found'})
        except ValueError as e: return self.send(400, {'error': str(e)})
        except Exception as e: log('POST %s: %r' % (self.path, e)); return self.send(500, {'error': repr(e)})
if __name__ == '__main__':
    try: srv = ThreadingHTTPServer(('127.0.0.1', PORT), Hd)
    except OSError: sys.exit(0)   # already running
    q_load(); log('started on port %d, root %s' % (PORT, C.ROOT)); threading.Thread(target=worker, daemon=True).start()
    try: srv.serve_forever()
    except KeyboardInterrupt: pass
