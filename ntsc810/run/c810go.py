# Claude 2026-11-25: stop the first scan, rebuild, run every crack with the build that includes the door model: python c810go.py N
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000
subprocess.run([sys.executable, 'killproc.py', 'clip810.exe', 'scan'], cwd=H, creationflags=NW)
subprocess.run([sys.executable, 'c810.py', 'build', 'clip810b.c'], cwd=H, creationflags=NW)
os.environ['C810EXE'] = 'clip810b.exe'
subprocess.run([sys.executable, 'c810cs.py', 'all2', 'cr400.txt', sys.argv[1], '2'], cwd=H, creationflags=NW)
