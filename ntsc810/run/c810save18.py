import subprocess, sys, os
subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18lag.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900',
                'C810_PRE=crR tw+13', 'C810_ROUTE=crU tw+45 x1 crR tw-41 x1 tw-27 x1 crD', 'C810_SX=3260723896', 'C810_SZ=1143311032', 'C810_SY=1133650838', 'C810_PX=0', 'C810_PZ=0', 'C810_PY=0', 'C810_TAG=save18', 'C810_SAVE18=1'], capture_output=True, text=True, creationflags=0x08000000)
print(open(r'E:\banjo\research\ntsc\s38check\c810-auto-save18.txt').read())
