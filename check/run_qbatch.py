# run_qbatch.py -- Claude 2026-11-21: the emulator side of the console test queue (sc64_pal_lagsweep4.py q<style>-<room> runs).
#   python run_qbatch.py [WORKERS] [PREFIX]     every finished console run that has no emulator run yet, both sound phases, WORKERS at a time
#   emulator run names: e<style>-<room> (sound phase as the emulator has it, per-frame command lists kept) and e<style>-<room>f (the other phase)
#   items and moves are set to the console's (learned moves 001FFFFF / 00001FFF, eggs 100, red feathers 100, gold feathers 20 (10 for wonder), health 5)
import os, sys, json, subprocess, time, threading, queue, re
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); L = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap'); O = os.path.join(H, 'out')
N = int(sys.argv[1]) if len(sys.argv) > 1 else 12; PRE = sys.argv[2] if len(sys.argv) > 2 else 'q'; SUF = sys.argv[3] if len(sys.argv) > 3 else ''; EXTRA = dict(kv.split('=', 1) for kv in sys.argv[4].split(',')) if len(sys.argv) > 4 else {}   # e.g. LAG_PIPE2=pipe2_v6.json,LAG_BIAS2=bias2_v6.json   # SUF: a rerun under new names (e<...><SUF>), emulator sound phase only
ST = os.path.join(B, 'states'); IN = os.path.join(H, 'inputs')
def state_of(room):
    if room.startswith('93door'): return os.path.join(ST, 'lag-93.State')
    if len(room) == 2 and os.path.exists(os.path.join(ST, 'pad-%s.State' % room)) and not os.path.exists(os.path.join(ST, 'room-%s.State' % room)): return os.path.join(ST, 'pad-%s.State' % room)
    return os.path.join(ST, 'room-%s.State' % room)
jobs = []
for f in sorted(os.listdir(L)):
    if not f.endswith('_info.json') or f.startswith('qtest') or not (re.match(PRE[3:], f[:-10]) if PRE.startswith('re:') else f.startswith(PRE)): continue   # PRE 're:<regex>' matches whole run names
    tag = f[:-10]; style, room = tag[1:].split('-', 1)
    if not os.path.exists(os.path.join(L, tag + '_frames.csv')): continue
    if not os.path.exists(os.path.join(IN, 'q-%s.txt' % style)) and os.path.exists(os.path.join(IN, 'q-%s.txt' % style[:-1])): style = style[:-1]      # repeats: qrunb, qwalkg, qrunlongh ... (one letter after the style)
    if style == 'padfly': st = os.path.join(ST, 'pad-%s.State' % room)
    else: st = state_of(room)
    if EXTRA.get('QB_STATE'): st = EXTRA['QB_STATE'] if os.path.isabs(EXTRA['QB_STATE']) else os.path.join(ST, EXTRA['QB_STATE'])   # Claude 2026-11-21: another start state (e.g. one with the console's game file)
    inp = os.path.join(IN, 'q-%s.txt' % style)
    if not os.path.exists(st) or not os.path.exists(inp): print('skip', tag, 'no state or inputs', flush=True); continue
    gold = 10 if style == 'wonder' else 20
    sets = '37CD70=1FFFFF,37CD74=1FFF,386944=64,38694C=64,386950=%X,386960=5' % gold
    for ph in (('',) if SUF else ('', 'f')):
        name = 'e' + tag[1:] + ph + SUF
        if os.path.exists(os.path.join(O, name + '.lag.csv.done')): continue
        jobs.append((name, st, inp, ph, sets))
print(len(jobs), 'emulator runs to do,', N, 'at a time', flush=True)
q = queue.Queue(); [q.put(j) for j in jobs]; lock = threading.Lock(); done = [0]; t0 = time.time()
def work():
    while True:
        try: name, st, inp, ph, sets = q.get_nowait()
        except queue.Empty: return
        env = dict(os.environ, LAG_SET=sets, LAG_DUMP='0' if (ph or SUF) else '1', **EXTRA)
        sh = EXTRA.get('SHIFT', ''); arg = (sh + 'flip') if ph else sh   # SHIFT=0.1: every frame 0.1 ms slower (run_lag.py's shift)
        r = subprocess.run([sys.executable, os.path.join(H, 'run_lag.py'), name, st, inp] + ([arg] if arg else []), env=env, capture_output=True, text=True, creationflags=0x08000000)
        with lock:
            done[0] += 1; last = (r.stdout.strip().split('\n') or [''])[0]
            print('%4d/%d %.0f s %s: %s' % (done[0], len(jobs), time.time() - t0, name, last[:120]), flush=True)
ts = [threading.Thread(target=work) for _ in range(N)]; [t.start() for t in ts]; [t.join() for t in ts]
print('QBATCH DONE %.0f s' % (time.time() - t0), flush=True)
