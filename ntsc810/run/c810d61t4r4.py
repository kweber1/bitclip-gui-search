# Claude 2026-11-27: door start (-61.754154, 672.270751, 280.847991), 2026-11-28 with the console camera yaw 157.922988, search with the corrected distance bound. python c810d63r.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '157.922988'; os.environ['MAXT'] = '4'; os.environ['MAXRUN'] = '4'   # at most 3 twirls
subprocess.run([sys.executable, 'c810startxe.py', 'd61t4r4', 'startsD61camR.txt', '-61.754154 672.270751 280.847991', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
