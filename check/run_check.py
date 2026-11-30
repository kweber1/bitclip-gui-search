# run_check.py -- Claude 2026-11-19/20: one simulator check: BizHawk trace (minimised, no windows), then node check.js.
# python run_check.py <name> <savestate> <inputs.txt> <map file> [PAL|NTSC] [end x,y,z [update the route ends on]]      -> check\out\<name>.csv / .txt
import subprocess, os, sys, time
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); sys.path.insert(0, B); import bksetup as conf
name, state, inputs, mapf = sys.argv[1:5]; ver = sys.argv[5] if len(sys.argv) > 5 else 'PAL'; end = sys.argv[6:8]; O = os.path.join(H, 'out'); os.makedirs(O, exist_ok=True)
csv = os.path.join(O, name + '.csv')
for f in (csv, csv + '.done'):
    if os.path.exists(f): os.replace(f, f + '.old')
t = time.time(); fw = lambda p: p.replace('\\', '/')
conf.emu(os.path.join(H, 'bk_check.lua'), ver, dict(CK_STATE=fw(state), CK_INPUTS=fw(inputs), CK_OUT=fw(csv), CK_VER=ver, CK_ADDR=fw(os.path.join(B, 'addr.lua'))), timeout=1800, cfg_at=os.path.join(O, 'emu-' + name))
print('trace %.0f s: %s' % (time.time() - t, open(csv + '.done').read().strip() if os.path.exists(csv + '.done') else 'no done file'), flush=True)
C = conf.load(); rom = (C.get(ver) or C.get(ver.lower()) or {}).get('rom') if isinstance(C.get(ver) or C.get(ver.lower()), dict) else None
if rom:   # the room's camera zones / nodes from the savestate, so the checker runs the camera too
    subprocess.run([C['node'], os.path.join(B, 'bkstate.js'), state, rom, '--camctl', csv[:-4] + '.camctl.json'], capture_output=True, text=True, creationflags=conf.NOWIN)
    subprocess.run([C['node'], os.path.join(B, 'bkstate.js'), state, rom, '--objects', csv[:-4] + '.objects.json'], capture_output=True, text=True, creationflags=conf.NOWIN)   # objects with collision as they are in the savestate
    subprocess.run([C['node'], os.path.join(B, 'bkstate.js'), state, rom, '--meshes', csv[:-4] + '.meshes.json'], capture_output=True, text=True, creationflags=conf.NOWIN)   # animated water as it is in the savestate
    subprocess.run([C['node'], os.path.join(B, 'bkstate.js'), state, rom, '--touch', csv[:-4] + '.touch.json'], capture_output=True, text=True, creationflags=conf.NOWIN)   # shock / flight pads as they are in the savestate
env = dict(os.environ); env.setdefault('CK_CAM', 'sim')
r = subprocess.run([C['node'], os.path.join(H, 'check.js'), csv, mapf, ver] + end, capture_output=True, text=True, creationflags=conf.NOWIN, env=env)
open(os.path.join(O, name + '.txt'), 'w').write(r.stdout + r.stderr); print(r.stdout + r.stderr)
