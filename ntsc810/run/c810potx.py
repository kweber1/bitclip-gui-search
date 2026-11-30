# Claude 2026-11-27: from cauldron spot A: turn, short barge + first person, twirl, short barge + first person, finish. python c810potx.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '136.034958'
subprocess.run([sys.executable, 'c810startx.py', 'pot', 'startsPotcam.txt', '-261.301025 282.392975 312.453003', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
