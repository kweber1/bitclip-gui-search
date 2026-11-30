# Claude 2026-11-27: door start (-63.055725, 671.684387, 280.776) with the console camera yaw 157.850982, search with the corrected distance bound. python c810d63r.py BMIN BMAX
import os, subprocess, sys
os.environ['C810_CAMSET'] = '157.850982'; os.environ['MAXT'] = '3'
subprocess.run([sys.executable, 'c810startxe.py', 'd63t3', 'startsD63camR.txt', '-63.055725 671.684387 280.776', sys.argv[1], sys.argv[2]], creationflags=0x08000000)
