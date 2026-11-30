# Claude 2026-11-25: door-zone cracks with the build that includes the door model: python c810door.py N
import subprocess, sys, os
os.environ['C810EXE'] = 'clip810b.exe'
subprocess.run([sys.executable, 'c810cs.py', 'door', 'cr400.txt', sys.argv[1], '2', '1'], creationflags=0x08000000, cwd=os.path.dirname(os.path.abspath(__file__)))
