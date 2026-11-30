# Claude 2026-11-27: the 13-move frozen-barge opening (tw-34 h1 tw+22 lb tw-20 bg) with first person on landing frame 1 or 2 of each barge: finish for all four cases. python c810fz4x.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '187.775985'
subprocess.run([sys.executable, 'c810startx.py', 'fz4', 'startsFz4cam.txt', '424.828125 149.620895 11.492950 235', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
