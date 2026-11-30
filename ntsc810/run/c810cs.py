# Claude 2026-11-25: python c810cs.py TAG cracksfile N [ystep] -> N clip810.exe scan processes; then `python c810cs.py test` compares the MSVC build with the JS engine cases
import subprocess, sys, os
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000
if sys.argv[1] == 'test':
    r = subprocess.run([os.path.join(W, 'clip810.exe'), 'test', 'cases.txt'], cwd=W, capture_output=True, text=True, creationflags=NW)
    a = r.stdout.split('\n'); b = open(os.path.join(W, 'cases-js.txt')).read().split('\n'); c = open(os.path.join(W, 'cases-c.txt')).read().split('\n')
    print('lines', len(a), 'differ from gcc build', sum(1 for x, y in zip(a, c) if x != y), 'differ from JS', sum(1 for x, y in zip(a, b) if x != y)); sys.exit()
tag, f, n = sys.argv[1], sys.argv[2], int(sys.argv[3]); ys = sys.argv[4] if len(sys.argv) > 4 else '1'
EXE = os.environ.get('C810EXE', 'clip810.exe'); XA = sys.argv[5:6]
P = [subprocess.Popen([os.path.join(W, EXE), 'scan', f, 'free.txt', 'cs-%s-%d.txt' % (tag, k), str(k), str(n), ys] + XA, creationflags=NW, cwd=W, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, 'cslog-%s-%d.txt' % (tag, k)), 'w')) for k in range(n)]
for p in P: p.wait()
print('done', [p.returncode for p in P])
