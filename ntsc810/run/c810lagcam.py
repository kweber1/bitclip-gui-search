import subprocess, sys, os
for tag, lc in (('camlag', '1'),):
    subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18lag.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900',
                    'C810_PRE=crR tw+13', 'C810_ROUTE=crDL x1 crR tw-41 x1 tw-27 x1 crD', 'C810_SX=3260723896', 'C810_SZ=1143311032', 'C810_SY=1133650838', 'C810_PX=3258509487', 'C810_PZ=1143297111', 'C810_PY=1126070480', 'C810_TAG=' + tag, 'C810_LAGCAM=' + lc], capture_output=True, text=True, creationflags=0x08000000)
    print('==', tag); print(open(r'E:\banjo\research\ntsc\s38check\c810-auto-%s.txt' % tag).read(), flush=True)
