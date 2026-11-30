# Claude 2026-11-25: one route from real state 18 in BizHawk: python c810one18.py TAG "PRE tokens" "ROUTE tokens" SX SZ SY PX PZ PY
import subprocess, sys, os
tag, pre, route, sx, sz, sy, px, pz, py = sys.argv[1:10]
subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18lag.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900',
                'C810_PRE=' + pre, 'C810_ROUTE=' + route, 'C810_SX=' + sx, 'C810_SZ=' + sz, 'C810_SY=' + sy, 'C810_PX=' + px, 'C810_PZ=' + pz, 'C810_PY=' + py, 'C810_TAG=' + tag], capture_output=True, text=True, creationflags=0x08000000)
print(open(r'E:\banjo\research\ntsc\s38check\c810-auto-%s.txt' % tag).read())
