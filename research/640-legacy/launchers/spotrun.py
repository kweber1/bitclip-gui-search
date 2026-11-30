# Claude 2026-11-19: whole cup-dive search from a new standing-on-the-ledge savestate, without the emulator except for one short trace:
#  1. BizHawk trace (bk_cup_simtrace.lua, variant N 0 U, a few seconds) -> port76\start\<name>.csv (the simulator's start state after the trot entry)
#  2. cupsim.py <name> <tag> all 16 1 (simulator stops + swim76 v6 fast mode, 17 camera groups, both timers)
#  3. the best rows of the rankings
# python spotrun.py <name>=<savestate path>=<tag>=<cfg spot 134|143> [more ...]      log: runner\out\spotrun.log (via launch_spotrun.py)
import subprocess, os, shutil, sys, time, re
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
H = os.path.dirname(os.path.abspath(__file__)); W = r'E:\banjo\work'; C = r'E:\banjo\research\cupstrat'; R = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'
def log(s): print(s, flush=True)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7
def key(l):   # 2/25 rel dir v R.. push pull k push [a, b] ...
    m = re.search(r'push \[([0-9, ]+)\]', l); p = [int(x) for x in m.group(1).split(',')] if m else [0]; return (-min(p), -sum(p))
for a in sys.argv[1:]:
    name, state, tag, sp = a.split('='); st = os.path.join(H, 'port76', 'start', name + '.csv'); t0 = time.time()
    if not os.path.exists(st):
        O = C + r'\simtrace\%s' % name; os.makedirs(O, exist_ok=True); open(O + r'\list0.txt', 'w').write('N 0 U\n'); cfg = O + r'\cfg0.json'; shutil.copy(R + r'\s%s-main\cfg.json' % sp, cfg); cfgfix.unique_saveram(cfg)
        p = subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', r'--lua=E:\banjo\scripts\bk_cup_simtrace.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                             env=dict(os.environ, CUP_OUT=O.replace('\\', '/') + '/', CUP_LIST='list0.txt', CUP_CAM='', CUP_RD='0', CUP_TR_R='20', CUP_START=state.replace('\\', '/')), startupinfo=si, creationflags=0x08000000)
        try: p.wait(timeout=900)
        except subprocess.TimeoutExpired: p.kill()
        tr = O + r'\trace-N0U.csv'
        if not os.path.exists(tr): log('%s: no trace (%s)' % (name, open(O + r'\done-list0txt.txt').read().strip() if os.path.exists(O + r'\done-list0txt.txt') else 'no done file')); continue
        with open(tr) as f: L = [next(f) for _ in range(12)]
        gi = L[0].split(',').index('gt')
        if L[1].split(',')[gi] != L[2].split(',')[gi]: L = [L[0]] + L[2:]   # the game updates on the very next frame: start one frame later, so the script's 1-frame Start presses land on read frames (BizHawk: wait 1 frame with Z held first)
        open(st, 'w').write(''.join(L)); c = L[1].split(','); log('%s start trace %.0f s: state %s' % (name, time.time() - t0, c[14]))
    r = subprocess.run([sys.executable, '-u', os.path.join(H, 'cupsim.py'), name, tag, 'all', '16', '1'], cwd=H, capture_output=True, text=True, creationflags=0x08000000)
    open(os.path.join(H, 'runner', 'out', 'cupsim.log'), 'a').write(r.stdout + r.stderr)
    rows = []
    for d in sorted(os.listdir(W)):
        if d.startswith('wssim-' + tag) and not d.endswith('-flip') and os.path.exists(os.path.join(W, d, 'rank-mp2.txt')):
            rows += [l.strip() for l in open(os.path.join(W, d, 'rank-mp2.txt')) if l.startswith('2/25') or l.startswith('3/25') or l[:1].isdigit() and 'rel' in l]
    rows = sorted(set(rows), key=key)
    log('=== %s (%s): %d setups with push 2+ on every release update, %.0f s in all; best:' % (tag, name, len(rows), time.time() - t0))
    for l in rows[:12]: log('   ' + l[:200])
log('SPOTRUN DONE ' + time.strftime('%H:%M'))
