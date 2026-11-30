# Claude 2026-11-29: run bk_76_ntsc_routecheck.lua (NTSC BizHawk, minimised, no windows). python ntsccheck.py TAG frames.txt "R list" "W list" [KEY=VALUE ...]
import subprocess, sys, os
t = sys.argv[1]; out = r'E:\banjo\research\cupstrat\ntsc-check\%s.txt' % t
r = subprocess.run([sys.executable, r'E:\banjo\bkuni\tools\lua.py', 'E:/banjo/scripts/bk_76_ntsc_routecheck.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=3000',
    'NC_OUT=' + out.replace('\\', '/'), 'NC_FRAMES=' + sys.argv[2], 'NC_R=' + sys.argv[3], 'NC_W=' + sys.argv[4]] + sys.argv[5:], capture_output=True, text=True, creationflags=0x08000000)
print(r.stdout[-200:], r.stderr[-300:]); print(open(out).read()[-3000:] if os.path.exists(out) else 'no out')
