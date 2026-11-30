# Claude 2026-11-27: Pot B door start (-60.484336, 670.269775, 280.937988), 2026-11-28 with the console camera yaw 157.958984, search with the corrected distance bound. python c810d63r.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '157.958984'
subprocess.run([sys.executable, 'c810startx.py', 'potb', 'startsPotBcamR.txt', '-60.484336 670.269775 280.937988', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
