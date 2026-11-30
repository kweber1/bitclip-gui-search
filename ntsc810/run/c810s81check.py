# Claude 2026-11-25: BizHawk check (real inputs, lag cancels) of real-camera routes from the new start (81.467071, 620.984802, 321.623992).
#   python c810s81check.py camf-file [max]
import subprocess, sys, os, re, struct
H = os.path.dirname(os.path.abspath(__file__)); W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; MAXN = int(sys.argv[2]) if len(sys.argv) > 2 else 3
fb = lambda v: struct.unpack('<I', struct.pack('<f', v))[0]; NS = '%d %d %d' % (fb(81.467071), fb(620.984802), fb(321.623992))
def prename(p): return '_+_'.join(('twirl_%s_%s' % ('left' if t[2] == '+' else 'right', t[3:])) if t.startswith('tw') else 'crouch_turn_' + t[2:] for t in p.split())
starts = {}
for l in open(os.path.join(W, 'starts81.txt')):
    a = l.split(); starts.setdefault(a[5], (a[0], a[1], a[2]))
n = 0; seen = set()
for l in sorted(open(os.path.join(W, sys.argv[1]))):
    p = l.rstrip('\n').split('\t')
    if p[0] != 'CLIP' or (p[2], p[3]) in seen: continue
    seen.add((p[2], p[3])); n += 1
    if n > MAXN: break
    m = re.search(r'before final: (\d+) (\d+) facing (\d+)', p[4]); t = 's81-%d' % n; sx, sz, sy = starts[prename(p[2])]
    subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18lag.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900', 'C810_NEWSTART=' + NS,
                    'C810_PRE=' + p[2], 'C810_ROUTE=' + p[3], 'C810_SX=' + sx, 'C810_SZ=' + sz, 'C810_SY=' + sy, 'C810_PX=' + m.group(1), 'C810_PZ=' + m.group(2), 'C810_PY=' + m.group(3), 'C810_TAG=' + t], capture_output=True, text=True, creationflags=NW)
    f = os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s.txt' % t); txt = open(f).read() if os.path.exists(f) else ''
    print('%d. %s | punch | %s' % (n, p[2], p[3])); print('\n'.join(x for x in txt.split('\n') if x.startswith(('start', 'state 18', 'punch', 'before'))), flush=True)
    if 'EXACT' in txt.split('before the final')[-1]:
        out = r'E:\banjo\research\810\c810-final-' + t
        subprocess.run([sys.executable, 'c810final.py', os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s-before-final.State' % t), out], cwd=H, creationflags=NW)
        ft = open(os.path.join(out, 'final.txt')).read() if os.path.exists(os.path.join(out, 'final.txt')) else ''
        print('   final cancel: ' + ('CLIPS with the pause on update 20' if re.search(r'index 2[12]: CLIP', ft) else 'no clip'), flush=True)
print('DONE')
