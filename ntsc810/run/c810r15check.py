import subprocess, sys, os
B = r'E:\banjo'
r = subprocess.run([sys.executable, os.path.join(B, 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_r15.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64',
                    'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900'], capture_output=True, text=True, creationflags=0x08000000)
print(r.stdout[-2000:], r.stderr[-2000:])
print(open(os.path.join(B, 'research', 'ntsc', 's38check', 'c810-r15-check.txt')).read())
