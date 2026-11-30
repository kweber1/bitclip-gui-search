# Claude 2026-11-27: finish search only (startsLedgecam.txt already built): python c810ledgex2.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '187.775985'
subprocess.run([sys.executable, 'c810startx.py', 'ledge', 'startsLedgecam.txt', '424.828125 149.620895 11.492950 235', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
