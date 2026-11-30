# Claude 2026-11-27: ledge -> long barge to the good standing zone -> short barge landing x -66..-106 along the door wall -> finish. python c810goodx.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '187.775985'
subprocess.run([sys.executable, 'c810startx.py', 'clean', 'startsCleancam.txt', '424.828125 149.620895 11.492950 235', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
