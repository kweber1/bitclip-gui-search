# Claude 2026-11-25: state 18, every punch cancel in lag, twirls + crouch turns: python c810s2lag.py BMIN BMAX
import subprocess, sys, os
env = dict(os.environ, LAGC='1', CAMPM='1')
subprocess.run([sys.executable, 'c810s2.py', 'p18lag', 'starts18.txt', sys.argv[1], sys.argv[2], '3', '1'], cwd=os.path.dirname(os.path.abspath(__file__)), creationflags=0x08000000, env=env)
