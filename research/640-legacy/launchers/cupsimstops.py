# Claude 2026-11-19: only the simulator stops of one group (no GPU), for checks.  python cupsimstops.py <start> <outdir under research\cupstrat> "<cam>" <rd> [NP]
import subprocess, os, sys, time
H = os.path.dirname(os.path.abspath(__file__)); NODE = r'C:\Program Files\nodejs\node.exe'; PORT = os.path.join(H, 'port76'); NP = int(sys.argv[5]) if len(sys.argv) > 5 else 8
O = os.path.join(r'E:\banjo\research\cupstrat', sys.argv[2]); os.makedirs(O, exist_ok=True); V = ['%s %d %s' % ('L', f, sk) for sk in ('UR', 'U', 'UL') for f in range(1, 200, 2)]; open(O + r'\vall.txt', 'w').write(''.join(v + '\n' for v in V)); t = time.time()
P = [subprocess.Popen([NODE, os.path.join(PORT, 'tools', 'port76', 'cupstops.js'), os.path.join(PORT, 'start', sys.argv[1] + '.csv'), O, sys.argv[3], sys.argv[4], O + r'\vall.txt', '%d/%d' % (i, NP)], cwd=PORT, stdout=subprocess.DEVNULL, stderr=open(O + r'\err%d.txt' % i, 'w'), creationflags=0x08000000) for i in range(NP)]
for p in P: p.wait()
print('%d variants in %.1f s' % (sum(1 for v in V if os.path.exists(O + r'\meta-%s.csv' % v.replace(' ', ''))), time.time() - t)); print(''.join(open(O + r'\err%d.txt' % i).read()[:300] for i in range(NP)))
