import subprocess, sys, os
B = r'E:\banjo'; H = os.path.dirname(os.path.abspath(__file__))
r = subprocess.run([sys.executable, os.path.join(B, 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_p18c.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900'], capture_output=True, text=True, creationflags=0x08000000)
print(open(os.path.join(B, 'research', 'ntsc', 's38check', 'c810-p18c-check.txt')).read(), flush=True)
subprocess.run([sys.executable, 'c810final.py', 'E:/banjo/research/ntsc/s38check/c810-p18c-before-final.State', 'E:/banjo/research/810/c810-final-p18c'], cwd=H, creationflags=0x08000000)
