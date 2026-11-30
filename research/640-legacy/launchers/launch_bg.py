# Claude 2026-11-20: start a python script in the background (no window) so the runner is free for the next job.
#   python launch_bg.py NAME script.py [args...]   -> log runner\\out\\bg-NAME.log, bg-NAME.done when it ends
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); name = sys.argv[1]; log = os.path.join(H, 'runner', 'out', 'bg-%s.log' % name)
code = "import subprocess,sys;f=open(sys.argv[1],'w');r=subprocess.run([sys.executable]+sys.argv[3:],stdout=f,stderr=subprocess.STDOUT,creationflags=0x08000000,cwd=sys.argv[2]);open(sys.argv[1][:-4]+'.done','w').write(str(r.returncode))"
subprocess.Popen([sys.executable, '-c', code, log, H] + sys.argv[2:], creationflags=0x08000000 | 0x00000200, cwd=H, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, close_fds=True)
print('started', name, flush=True)
