# Claude 2026-11-30: run bk_76_ntsc_stopcheck.lua (NTSC BizHawk, minimised). python ntscstop.py TAG stops.txt "W list" [KEY=VALUE ...]
import subprocess, sys, os
t = sys.argv[1]; out = r'E:\banjo\research\cupstrat\ntsc-check\%s.txt' % t
r = subprocess.run([sys.executable, r'E:\banjo\bkuni\tools\lua.py', 'E:/banjo/scripts/bk_76_ntsc_stopcheck.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=3000',
    'NC_OUT=' + out.replace('\\', '/'), 'NC_STOPS=' + sys.argv[2], 'NC_W=' + sys.argv[3]] + sys.argv[4:], capture_output=True, text=True, creationflags=0x08000000)
print(r.stdout[-200:], r.stderr[-300:]); print(open(out).read()[-2500:] if os.path.exists(out) else 'no out')
