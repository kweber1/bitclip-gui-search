# Claude 2026-11-25: which way does the settled camera sit after a twirl / after cancels? BizHawk, real inputs, from the punch end of "twirl right 9".
import subprocess, sys, os
NW = 0x08000000; H = os.path.dirname(os.path.abspath(__file__))
subprocess.run([sys.executable, 'killproc.py', 'python.exe', 'c810auto.py', 'route810c.exe', 'search2'], cwd=H, creationflags=NW)
T = sys.argv[1:] or ['tw+17 x1 crD', 'tw-41 x1 crD', 'x1 crD', 'tw+57 x1 crD x1 crU', 'tw-30 x1 crD x2 crU', 'x2 crD tw+20 crU']
for i, r in enumerate(T):
    subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900',
                    'C810_ROUTE=' + r, 'C810_SX=3260517934', 'C810_SZ=1143340503', 'C810_SY=1133679640', 'C810_PX=0', 'C810_PZ=0', 'C810_PY=0', 'C810_TAG=camtest%d' % i], capture_output=True, text=True, creationflags=NW)
    print('==', r); print(open(r'E:\banjo\research\ntsc\s38check\c810-auto-camtest%d.txt' % i).read(), flush=True)
