# run_lagrange.py -- Claude 2026-11-20: a route's lag on a PAL console as a range. Plays the route three times in BizHawk with the lag model:
# as predicted, with every frame 0.7 ms faster (best case) and 0.7 ms slower (worst case). 0.7 ms is about what the model is off by near the 40 ms line.
#   python run_lagrange.py <name> <savestate> <inputs.txt> [margin ms]      -> check\out\<name>-lo / -mid / -hi .lag.csv and <name>.lagrange.txt
import subprocess, os, sys, csv
H = os.path.dirname(os.path.abspath(__file__)); name, state, inputs = sys.argv[1:4]; m = float(sys.argv[4]) if len(sys.argv) > 4 else 0.7; O = os.path.join(H, 'out'); lines = []
for tag, sh in (('lo', -m), ('mid', 0.0), ('hi', m)):
    subprocess.run([sys.executable, os.path.join(H, 'run_lag.py'), '%s-%s' % (name, tag), state, inputs, '%g' % sh], capture_output=True, text=True, creationflags=0x08000000 if os.name == 'nt' else 0)
    p = os.path.join(O, '%s-%s.lag.csv' % (name, tag)); steps = []; last = None
    if os.path.exists(p):
        for r in csv.DictReader(open(p)):
            if r['n'] != last: steps.append(int(r['dtvi'])); last = r['n']
    lines.append('%-22s %3d game updates, %3d lag steps, %4d VI in all   %s' % ({'lo': 'best case (-%.1f ms)' % m, 'mid': 'as predicted', 'hi': 'worst case (+%.1f ms)' % m}[tag], len(steps), sum(s >= 3 for s in steps), sum(steps), ''.join(str(min(s, 9)) for s in steps[:100])))
open(os.path.join(O, name + '.lagrange.txt'), 'w').write('\n'.join(lines) + '\n'); print('\n'.join(lines), flush=True)
