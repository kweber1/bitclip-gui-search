# run_lagregress2.py (any rooms, optional flip) -- from run_lagregress.py -- Claude 2026-11-20: the fixed test of the lag model: the seven console sweeps (run forward 150 VI) against BizHawk with the model.
#   python run_lagregress.py [tag]     runs the seven emulator runs (about 2.5 minutes) and prints lag\movecmp.py's table; console data must exist (mvXX / sw31run sweeps)
import subprocess, os, sys
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); tag = sys.argv[1] if len(sys.argv) > 1 else 'reg'; NW = 0x08000000 if os.name == 'nt' else 0; pairs = []
ROOMS = sys.argv[2].split(',') if len(sys.argv) > 2 else ['71', '0D', '75', '80', '1B', '12', '31']; MODE = sys.argv[3] if len(sys.argv) > 3 else ''   # run_lagregress2.py TAG ROOM,ROOM,... [flip]
OLD = {'71': 'mv71', '0D': 'mv0D', '75': 'mv75', '80': 'mv80', '1B': 'mv1B', '12': 'mv12', '31': 'sw31run'}
for room, sweep in [(r, OLD.get(r, 'fw' + r)) for r in ROOMS]:
    nm = '%s%s' % (tag, room); subprocess.run([sys.executable, os.path.join(H, 'run_lag.py'), nm, os.path.join(B, 'states', 'room-%s.State' % room), os.path.join(H, 'inputs', 'lagrun.txt')] + ([MODE] if MODE else []), capture_output=True, text=True, creationflags=NW); pairs += [sweep, nm]
r = subprocess.run([sys.executable, os.path.join(B, 'lag', 'movecmp.py')] + pairs, capture_output=True, text=True, creationflags=NW)
out = [l for l in (r.stdout + r.stderr).splitlines() if 'updates' in l or 'same frame' in l or 'drawing time' in l]; open(os.path.join(H, 'out', tag + '.regress.txt'), 'w').write('\n'.join(out) + '\n'); print('\n'.join(out), flush=True)
