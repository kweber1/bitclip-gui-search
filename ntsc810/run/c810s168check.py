# Claude 2026-11-27: BizHawk check (real inputs, barge + cancels in forced lag) of the 13-move route from (168.247192, 627.661560, 331.776).
import subprocess, sys, os, re, struct
H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000
fb = lambda v: struct.unpack('<I', struct.pack('<f', v))[0]; NS = '%d %d %d' % (fb(168.247192), fb(627.661560), fb(331.776)); t = 's168-1'
subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18lag.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=1200', 'C810_NEWSTART=' + NS, 'C810_MOVE1=barge',
                'C810_PRE=tw-18', 'C810_ROUTE=tw-54 x2 tw-8 x1 crU tw+28 x3 tw+33', 'C810_SX=3263311611', 'C810_SZ=1143267745', 'C810_SY=0', 'C810_PX=3258488357', 'C810_PZ=1143297302', 'C810_PY=1126231116', 'C810_TAG=' + t], capture_output=True, text=True, creationflags=NW)
f = os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s.txt' % t); txt = open(f).read() if os.path.exists(f) else 'no log'; print(txt, flush=True)
if 'EXACT' in txt.split('before the final')[-1]:
    out = r'E:\banjo\research\810\c810-final-' + t
    subprocess.run([sys.executable, 'c810final.py', os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s-before-final.State' % t), out], cwd=H, creationflags=NW)
    ft = open(os.path.join(out, 'final.txt')).read() if os.path.exists(os.path.join(out, 'final.txt')) else ''
    print('final cancel: ' + ('CLIPS with the pause on update 20' if re.search(r'index 2[12]: CLIP', ft) else 'no clip'), flush=True); print(ft[-1500:])
print('DONE')
