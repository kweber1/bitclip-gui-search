# Claude 2026-11-28: BizHawk egg pick-up test by the 810 door. python c810eggtest.py TAG
import subprocess, sys, os
t = sys.argv[1]
subprocess.run([sys.executable, r'E:\banjo\bkuni\tools\lua.py', 'E:/banjo/scripts/bk_c810_eggtest2.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=3000', 'C810_TAG=egg-' + t], capture_output=True, text=True, creationflags=0x08000000)
f = r'E:\banjo\research\ntsc\s38check\c810-auto-egg-%s.txt' % t; print(open(f).read() if os.path.exists(f) else 'no log'); print('DONE')
