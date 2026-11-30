# Claude 2026-11-25: python c810fs.py TAG cracksfile N [YSTEP] [KMAX] -> N node fastscan.js processes, work\c810\fs-TAG-<k>.txt
import subprocess, sys, os, json
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); tag, f, n = sys.argv[1], sys.argv[2], int(sys.argv[3]); env = dict(os.environ)
if len(sys.argv) > 4: env['YSTEP'] = sys.argv[4]
if len(sys.argv) > 5: env['KMAX'] = sys.argv[5]
node = json.load(open(r'E:\banjo\bkuni\config.json')).get('node') or 'node'
P = [subprocess.Popen([node, 'fastscan.js', f, 'fs-%s-%d.txt' % (tag, k), str(k), str(n)], creationflags=0x08000000, cwd=W, env=env, stdout=open(os.path.join(W, 'fslog-%s-%d.txt' % (tag, k)), 'w'), stderr=subprocess.STDOUT) for k in range(n)]
for p in P: p.wait()
print('done', [p.returncode for p in P])
