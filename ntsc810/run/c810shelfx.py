# Claude 2026-11-27: exact-camera route search from the shelf start (424.828125, 235, 149.620895) facing 11.492950, camera yaw 187.775985: python c810shelfx.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '187.775985'
subprocess.run([sys.executable, 'c810startx.py', 'shelf', 'startsShelfcam.txt', '424.828125 149.620895 11.492950 235', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
