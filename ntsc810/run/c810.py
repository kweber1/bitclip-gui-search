# Claude 2026-11-25: 810 NTSC clip-spot research helpers (no windows).
#   python c810.py build                 -> work\c810\crackscan.exe (MSVC, strict float)
#   python c810.py scan R N [cx cz]      -> N processes, work\c810\cr-R-<k>.txt
#   python c810.py node N script.js args -> N node processes: script.js args <k> <N>, logs work\c810\log-<tag>-<k>.txt  (env C810TAG)
#   python c810.py exe N prog args       -> N processes of work\c810\prog args <k> <N>
import subprocess, sys, os, json, glob
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; cmd = sys.argv[1]
if cmd == 'build':
    src = sys.argv[2] if len(sys.argv) > 2 else 'crackscan.c'; out = os.path.splitext(src)[0] + '.exe'
    vc = glob.glob(r'C:\Program Files*\Microsoft Visual Studio\*\*\VC\Auxiliary\Build\vcvars64.bat')[0]
    bat = os.path.join(W, 'build-' + os.path.splitext(src)[0] + '.cmd'); extra = ' '.join(sys.argv[3:])
    open(bat, 'w').write('@echo off\r\ncd /d %s\r\ncall "%s" >nul\r\ncl /nologo /O2 /fp:strict /openmp %s %s /Fe:%s > build-%s.log 2>&1\r\necho exit %%errorlevel%% >> build-%s.log\r\n' % (W, vc, extra, src, out, src, src))
    subprocess.run(['cmd', '/c', bat], creationflags=NW, cwd=W); print(open(os.path.join(W, 'build-%s.log' % src)).read()[-1500:])
elif cmd == 'scan':
    R = sys.argv[2]; n = int(sys.argv[3]); c = sys.argv[4:6] if len(sys.argv) > 5 else ['87', '776']; P = []
    for k in range(n):
        o = open(os.path.join(W, 'cr-%s-%d.txt' % (R, k)), 'w'); e = open(os.path.join(W, 'cr-%s-%d.log' % (R, k)), 'w')
        P.append(subprocess.Popen([os.path.join(W, 'crackscan.exe'), 'tris.txt', R, c[0], c[1], str(n), str(k)], creationflags=NW, cwd=W, stdout=o, stderr=e))
    for p in P: p.wait()
    print('scan done', [p.returncode for p in P])
elif cmd in ('node', 'exe'):
    n = int(sys.argv[2]); tag = os.environ.get('C810TAG', 'run'); P = []
    cfg = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'config.json'))); node = cfg.get('node') or 'node'
    for k in range(n):
        lg = open(os.path.join(W, 'log-%s-%d.txt' % (tag, k)), 'w')
        args = [a.replace('{k}', str(k)) for a in sys.argv[3:]]
        head = [node] if cmd == 'node' else []; 
        if cmd == 'exe': args[0] = os.path.join(W, args[0])
        P.append(subprocess.Popen(head + args + [str(k), str(n)], creationflags=NW, cwd=W, stdout=lg, stderr=subprocess.STDOUT))
    for p in P: p.wait()
    print(cmd, 'done', [p.returncode for p in P])
