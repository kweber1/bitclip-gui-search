# Claude 2026-11-25: BizHawk check of the 11-move route from the user's punch end (-53.596282, 655.170593) facing 282.128997
import subprocess, sys, os
NW = 0x08000000; H = os.path.dirname(os.path.abspath(__file__))
subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900',
                'C810_ROUTE=tw-54 x1 tw-13 x3 tw-50 x1 tw+52 x1 tw-13', 'C810_SX=3260441240', 'C810_SZ=1143196395', 'C810_SY=1133318275', 'C810_PX=3258871268', 'C810_PZ=1143205935', 'C810_PY=1111524376', 'C810_TAG=u1'], capture_output=True, text=True, creationflags=NW)
print(open(r'E:\banjo\research\ntsc\s38check\c810-auto-u1.txt').read(), flush=True)
subprocess.run([sys.executable, 'c810final.py', r'E:/banjo/research/ntsc/s38check/c810-auto-u1-before-final.State', r'E:/banjo/research/810/c810-final-u1'], cwd=H, creationflags=NW)
