# run_lag.py -- Claude 2026-11-20: play a route in BizHawk with the real PAL console's lag frames (see check\bk_lag.lua, lag\lagserver.js).
# python run_lag.py <name> <savestate> <inputs.txt> [off]      -> check\out\<name>.lag.csv (one row per emulator frame) + <name>.lag.txt (summary)
#   off = only measure: the emulator runs as usual and the table shows where a console would lag.
import subprocess, os, sys, time, json
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); sys.path.insert(0, B); import bksetup as conf
name, state, inputs = sys.argv[1:4]; off = len(sys.argv) > 4 and sys.argv[4] == 'off'; shift = sys.argv[4] if len(sys.argv) > 4 and sys.argv[4] != 'off' else '0'   # a number: every frame that many ms slower (+) / faster (-)
flip = 'flip' in shift; shift = shift.replace('flip', '') or '0'; os.environ['LAG_FLIP'] = '1' if flip else '0'   # 'flip' (or e.g. 0.3flip): the sound task on the other VI (a console run can have either)
os.environ['LAG_SHIFT'] = shift; O = os.path.join(H, 'out'); os.makedirs(O, exist_ok=True)
X = os.path.join(O, 'lag-' + name); os.makedirs(X, exist_ok=True); csv = os.path.join(O, name + '.lag.csv'); fw = lambda p: p.replace('\\', '/')
for f in (csv, csv + '.done', os.path.join(X, 'req.txt'), os.path.join(X, 'ack.txt')):
    if os.path.exists(f): os.replace(f, f + '.old')
C = conf.load(); srv = subprocess.Popen([C['node'], os.path.join(B, 'lag', 'lagserver.js'), X], creationflags=conf.NOWIN, stdout=subprocess.DEVNULL, stderr=open(os.path.join(X, 'server.err'), 'w'))
t = time.time()
try: conf.emu(os.path.join(H, 'bk_lag.lua'), 'PAL', dict(CK_STATE=fw(state), CK_INPUTS=fw(inputs), CK_OUT=fw(csv), CK_ADDR=fw(os.path.join(B, 'addr.lua')), LAG_DIR=fw(X), LAG_OFF='1' if off else '0', CK_SET=os.environ.get('LAG_SET', '')), timeout=3600, cfg_at=os.path.join(O, 'emu-lag-' + name))
finally:
    time.sleep(0.5)
    if srv.poll() is None: srv.kill()
done = open(csv + '.done').read().strip() if os.path.exists(csv + '.done') else 'no done file'
fr = [json.loads(l) for l in open(os.path.join(X, 'frames.jsonl'))] if os.path.exists(os.path.join(X, 'frames.jsonl')) else []
lines = ['run %.0f s: %s | %d game frames looked at%s' % (time.time() - t, done, len(fr), ' (measuring only)' if off else '')]
if fr:
    dr = [f['draw'] for f in fr if 'err' not in f]; lag = [f for f in fr if f.get('want', 2) >= 3]; edge = [f for f in fr if f.get('edge', 99) < 1.0]; err = [f for f in fr if 'err' in f]
    if dr: lines.append('drawing time per frame: median %.1f ms, longest %.1f ms' % (sorted(dr)[len(dr) // 2], max(dr)))
    lines.append('longer frames on a console: %d%s' % (len(lag), (' (game update ' + ', '.join(str(f['upd']) for f in lag[:40]) + ')') if lag else ''))
    if edge: lines.append('close calls (within 1 ms of the line; a real console can go either way): update ' + ', '.join(str(f['upd']) for f in edge[:40]))
    if err: lines.append('%d frames could not be read: %s' % (len(err), err[0]['err']))
open(os.path.join(O, name + '.lag.txt'), 'w').write('\n'.join(lines) + '\n'); print('\n'.join(lines), flush=True)
