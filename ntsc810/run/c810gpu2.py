# Claude 2026-11-25: GPU clip scan with arbitrary input patterns (work\c810\pat.txt from pat5.js). python c810gpu2.py TAG [parts]
import subprocess, sys, os, glob
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; tag = sys.argv[1]; parts = int(sys.argv[2]) if len(sys.argv) > 2 else 24
vc = glob.glob(r'C:\Program Files*\Microsoft Visual Studio\*\*\VC\Auxiliary\Build\vcvars64.bat')[0]; nv = r'C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v11.8\bin\nvcc.exe'
bat = os.path.join(W, 'build-gpu2.cmd')
open(bat, 'w').write('@echo off\r\ncd /d %s\r\ncall "%s" >nul\r\n"%s" -O3 -arch=sm_89 -fmad=false -prec-div=true -prec-sqrt=true -ftz=false -allow-unsupported-compiler -D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH -Xcompiler "/openmp /fp:strict" -o clipgpu2.exe clipgpu2.cu > build-gpu2.log 2>&1\r\necho exit %%errorlevel%% >> build-gpu2.log\r\n' % (W, vc, nv))
subprocess.run(['cmd', '/c', bat], creationflags=NW, cwd=W); print(open(os.path.join(W, 'build-gpu2.log')).read()[-600:], flush=True)
for cr in ('near3.txt', 'mix.txt'):
    r = subprocess.run([os.path.join(W, 'clipgpu2.exe'), 'scan', cr, 'pat.txt', 'gpu2-verify.txt', '0', '1', '2', '0', 'verify'], cwd=W, capture_output=True, text=True, creationflags=NW); print(r.stderr[-330:], flush=True)
    if ' 0 DIFFERENT' not in r.stderr: print('GPU and CPU differ: not running'); sys.exit(1)
for p in range(parts):
    lg = os.path.join(W, 'gpu2log-%s-%d.txt' % (tag, p))
    subprocess.run([os.path.join(W, 'clipgpu2.exe'), 'scan', 'cr400.txt', 'pat.txt', 'gpu2-%s-%d.txt' % (tag, p), str(p), str(parts), '2', '0', 'gpu'], cwd=W, creationflags=NW, stdout=subprocess.DEVNULL, stderr=open(lg, 'w'))
    print(p, open(lg).read().strip().split('\n')[-2:], flush=True)
print('ALL DONE')
