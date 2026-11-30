# Claude 2026-11-25: GPU clip scan.  python c810gpu.py build | verify | run TAG cracksfile ystep coupled
import subprocess, sys, os, glob
W = (os.environ.get('C810_DIR') or os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'scan')); NW = 0x08000000; cmd = sys.argv[1]
if cmd == 'build':
    vc = glob.glob(r'C:\Program Files*\Microsoft Visual Studio\*\*\VC\Auxiliary\Build\vcvars64.bat')[0]; nv = glob.glob(r'C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v11.8\bin\nvcc.exe')[0]
    bat = os.path.join(W, 'build-gpu.cmd')
    open(bat, 'w').write('@echo off\r\ncd /d %s\r\ncall "%s" >nul\r\n"%s" -O3 -arch=sm_89 -fmad=false -prec-div=true -prec-sqrt=true -ftz=false -allow-unsupported-compiler -D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH -Xcompiler "/openmp /fp:strict" -o clipgpu.exe clipgpu.cu > build-gpu.log 2>&1\r\necho exit %%errorlevel%% >> build-gpu.log\r\n' % (W, vc, nv))
    subprocess.run(['cmd', '/c', bat], creationflags=NW, cwd=W); print(open(os.path.join(W, 'build-gpu.log')).read()[-2500:])
elif cmd == 'verify':
    r = subprocess.run([os.path.join(W, 'clipgpu.exe'), 'scan', sys.argv[2] if len(sys.argv) > 2 else 'near3.txt', 'free4.txt', 'gpu-verify.txt', '0', '1', '2', '0', 'verify'], cwd=W, capture_output=True, text=True, creationflags=NW); print(r.stdout[-500:], r.stderr[-3000:])
else:
    tag, cracks, ystep, coupled = sys.argv[2:6]
    r = subprocess.run([os.path.join(W, 'clipgpu.exe'), 'scan', cracks, 'free4.txt', 'gpu-%s.txt' % tag, '0', '1', ystep, coupled, 'gpu'], cwd=W, creationflags=NW, stdout=subprocess.DEVNULL, stderr=open(os.path.join(W, 'gpulog-%s.txt' % tag), 'w')); print('exit', r.returncode)
