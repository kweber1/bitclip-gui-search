# Claude 2026-11-28: watch the 13-move searches from the door start (-61.754154, 672.270751); as soon as a route with at most 4 punch cancels in a row appears,
# run it in BizHawk (bk_c810_video.lua: real inputs, forced lag, final cancel) and write the outcome to work\c810\auto61-results.txt. Up to 3 routes. python c810auto61.py
import os, re, subprocess, sys, time, struct, glob
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; fb = lambda v: struct.unpack('<I', struct.pack('<f', v))[0]
OUT = os.path.join(W, 'auto61-results.txt'); done = set(); n = 0; t0 = time.time()
def log(s):
    open(OUT, 'a').write(time.strftime('%H:%M:%S ') + s + '\n'); print(s, flush=True)
def runlen(toks):
    best = cur = 0
    for t in toks:
        m = re.match(r'x(\d+)$', t)
        if m: cur += int(m.group(1)); best = max(best, cur)
        else: cur = 0
    return best, cur
log('watching')
while time.time() - t0 < 8 * 3600 and n < 3:
    fin = True
    for tag in ('d61t3r4-b13', 'd61t3-b13'):
        lg = os.path.join(W, 'route2log-%s.txt' % tag); hf = os.path.join(W, 'hits2-%s.txt' % tag)
        if tag == 'd61t3r4-b13' and not (os.path.exists(lg) and 'total moves 13:' in open(lg).read()): fin = False
        if not os.path.exists(hf): continue
        for line in open(hf):
            m = re.search(r'\| punch \| (.*?) \| final facing [\d.]+ \((\d+)\) from \([^)]*\) bits (\d+) (\d+)', line)
            if not m: continue
            route = m.group(1).replace('(cam+0)', '').strip(); toks = route.split(); best, tail = runlen(toks)
            if route in done or best > 4: continue
            done.add(route); n += 1; t = 'auto61-%d' % n; V = os.path.join(r'E:\banjo\Claude outputs\810-setup-video-20261127', t); os.makedirs(V, exist_ok=True)
            log('FOUND %s | longest run of cancels %d, cancels right before the clip %d | twirls %d | from %s' % (route, best, tail, sum(x.startswith('tw') for x in toks), tag))
            subprocess.run([sys.executable, r'E:\banjo\bkuni\tools\lua.py', 'E:/banjo/scripts/bk_c810_video.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=3000',
                'C810_NEWSTART=%d %d %d' % (fb(-61.754154), fb(672.270751), fb(280.847991)), 'C810_CAMSETBITS=%d' % fb(157.922988), 'C810_MOVE1=none', 'C810_PRE=', 'C810_ROUTE=' + route, 'C810_SX=0', 'C810_SZ=0', 'C810_SY=0',
                'C810_PX=' + m.group(3), 'C810_PZ=' + m.group(4), 'C810_PY=' + m.group(2), 'C810_TAG=vid-' + t, 'C810_VID=' + V.replace('\\', '/') + '/'], capture_output=True, text=True, creationflags=NW)
            f = os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-vid-%s.txt' % t); txt = open(f).read() if os.path.exists(f) else ''
            ex = 'EXACT' if re.search(r'before the final cancel.*EXACT', txt) else 'MISS'; cl = 'CLIP' if 'CLIPK' in txt else 'no clip'
            log('EMULATOR %s: %s before the clip, %s  (log %s)' % (t, ex, cl, f))
            if n >= 3: break
        if n >= 3: break
    if fin and n == 0: time.sleep(30)
    if fin:
        time.sleep(20)
        if all(r in done for r in done): 
            log('search finished; tested %d' % n); break
    time.sleep(20)
log('DONE')
