# Claude 2026-11-25: state 18 with crouch turns: search total = B moves, then check every candidate in BizHawk with real inputs
# (the crouch-turn facing depends on the settled camera, which only the game decides).   python c810auto.py B [maxchecks]
import subprocess, sys, os, re, collections
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); B = sys.argv[1]; MAXC = int(sys.argv[2]) if len(sys.argv) > 2 else 60; NW = 0x08000000
tag = 'p18pm' + B; hits = os.path.join(W, 'hits2-%s.txt' % tag); S = open(os.path.join(W, 'auto-summary-%s.txt' % B), 'w')
def pretok(p):
    o = []
    for part in p.split('_+_'):
        w = part.split('_')
        if w[0] == 'twirl': o.append('tw%s%s' % ('+' if w[1] == 'left' else '-', w[2]))
        elif w[0] == 'crouch': o.append('cr' + w[2])
    return ' '.join(o)
def P(*a):
    S.write(' '.join(str(x) for x in a) + '\n'); S.flush()
if not os.path.exists(hits) or 'total moves %s:' % B not in open(os.path.join(W, 'route2log-%s.txt' % tag)).read():
    subprocess.run([sys.executable, 'c810s2.py', tag, 'starts18.txt', B, B, '3', '1'], cwd=H, creationflags=NW, env=dict(os.environ, CAMPM='1'))
P(open(os.path.join(W, 'route2log-%s.txt' % tag)).read().strip().split('\n')[-1])
starts = {}
for l in open(os.path.join(W, 'starts18.txt')):
    a = l.split(); starts.setdefault(a[5], (a[0], a[1], a[2]))
G = collections.OrderedDict()
for l in open(hits):
    p = [x.strip() for x in l.split('|')]; pre, toks = p[1], p[3]; m = re.search(r'final facing \S+ \((\d+)\) from \(.*?\) bits (\d+) (\d+)', p[4])
    key = (pre, re.sub(r'\(cam[+-]\d\)', '', toks)); G.setdefault(key, []).append((m.group(2), m.group(3), m.group(1), toks, l.strip()))
P(len(G), 'different input sequences among', sum(len(v) for v in G.values()), 'candidate routes')
order = sorted(G.items(), key=lambda kv: (min(len(re.findall(r'cam(?!\+3)', t[3])) for t in kv[1]), kv[0][1].count('cr')))
n = ok = 0
for (pre, toks), plans in order[:MAXC]:
    n += 1; t = 'b%s-%d' % (B, n); sx, sz, sy = starts[pre]
    subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900',
                    'C810_PRE=' + pretok(pre), 'C810_ROUTE=' + toks, 'C810_SX=' + sx, 'C810_SZ=' + sz, 'C810_SY=' + sy, 'C810_PX=' + plans[0][0], 'C810_PZ=' + plans[0][1], 'C810_PY=' + plans[0][2], 'C810_TAG=' + t], capture_output=True, text=True, creationflags=NW)
    f = os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s.txt' % t); txt = open(f).read() if os.path.exists(f) else ''
    m = re.search(r'before the final cancel: \(.*?\) bits (\d+) (\d+) facing \S+ bits (\d+)', txt); got = m.groups() if m else None
    match = [p for p in plans if got and (p[0], p[1], p[2]) == got]
    P('%d. %s | punch | %s -> %s' % (n, pre, toks, 'EXACT: ' + match[0][4] if match else 'miss ' + str(got)))
    if match:
        ok += 1; out = r'E:\banjo\research\810\c810-final-' + t
        subprocess.run([sys.executable, 'c810final.py', os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s-before-final.State' % t), out], cwd=H, creationflags=NW)
        ft = open(os.path.join(out, 'final.txt')).read() if os.path.exists(os.path.join(out, 'final.txt')) else ''
        P('   final cancel: ' + ('CLIPS with the pause on update 20' if re.search(r'index 21: CLIP', ft) else 'no clip'))
P('checked', n, 'exact', ok, 'DONE')
