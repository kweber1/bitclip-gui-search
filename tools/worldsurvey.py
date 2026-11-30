# Claude 2026-11-24: run bkuni\worldsurvey.js in N node processes (no windows).  python worldsurvey.py [n=12] [seconds=20] [PAL]
import subprocess, sys, json, os
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); n = int(sys.argv[1]) if len(sys.argv) > 1 else 12; secs = sys.argv[2] if len(sys.argv) > 2 else '20'; ver = sys.argv[3] if len(sys.argv) > 3 else 'PAL'
c = json.load(open(B + r'\config.json')); node = c.get('node') or 'node'; rom = c[ver]['rom']
P = [subprocess.Popen([node, B + r'\worldsurvey.js', rom, str(i), str(n), secs, ver], creationflags=0x08000000, cwd=B, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL) for i in range(n)]
for p in P: p.wait()
print('WORLDSURVEY DONE', flush=True)
