# Claude 2026-11-25 (s39_run.py): PAL 810 routes from PopB with few TURNS (s39.cu: crouch-face + twirl turns, step budget), so that routes are
# ranked by steps where every turn and every move is one step.  python s39_run.py <tag> <fturn> <Dmax> <Rmax> <secs> <anchors> <targets>
import os, subprocess, sys, time
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), 's35'); os.chdir(W); NOWIN = 0x08000000
NV = r'"C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v11.8\bin\nvcc.exe" -O3 -arch=sm_89 -fmad=false -prec-div=true -prec-sqrt=true -ftz=false -allow-unsupported-compiler -D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH -Xcompiler /openmp'
tag, ft, Dmax, Rmax, secs, anch, tg = sys.argv[1:8]; exe = 's39'   # ft = step budget (S39BUD)
if not os.path.exists(exe + '.exe') or os.path.getmtime('s39.cu') > os.path.getmtime(exe + '.exe'):
    open('build-%s.cmd' % exe, 'w').write('@echo off\ncd /d %~dp0\ncall "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\n' + NV + ' -DKWF=0 -DKWM=0  -o ' + exe + '.exe s39.cu > build-' + exe + '.log 2>&1\necho exit %errorlevel% >> build-' + exe + '.log\n')
    subprocess.run(['cmd', '/c', os.path.join(W, 'build-%s.cmd' % exe)], creationflags=NOWIN); print(exe, open('build-%s.log' % exe).read()[-200:], flush=True)
t = time.time(); env = dict(os.environ, S36TGTS=tg, S35L='1', S38CAP='1.6e9', S39BUD=ft)
with open(tag + '-log.txt', 'w') as lg:
    subprocess.run([os.path.join(W, exe + '.exe'), 'search', anch, 'crack-bits-e24-e22.txt', Dmax, Rmax, secs, tag, '400000000', '7'], cwd=W, stdout=lg, stderr=subprocess.STDOUT, env=env, creationflags=NOWIN | 0x4000)
log = open(tag + '-log.txt').read(); fin = [l for l in log.split('\n') if l.startswith('FINISHED') or 'NEW SHORTEST' in l]
print('%s %s D%s R%s: %s (%.0f s)' % (tag, exe, Dmax, Rmax, ' | '.join(fin[-3:]) if fin else 'no FINISHED line', time.time() - t), flush=True)
