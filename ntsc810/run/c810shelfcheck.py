# Claude 2026-11-27: BizHawk check (real inputs, barges + cancels in forced lag) of the 13-move route from the ledge (424.828125, 235, 149.620895) facing 11.492950, camera yaw 187.775985.
import subprocess, sys, os, re, struct
H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000
fb = lambda v: struct.unpack('<I', struct.pack('<f', v))[0]; NS = '%d %d %d %d' % (fb(424.828125), fb(149.620895), fb(11.492950), fb(235.0)); t = sys.argv[1] if len(sys.argv) > 1 else 'shelf-1'
ROUTE = sys.argv[2] if len(sys.argv) > 2 else 'crR tw+19 lb tw-20 bg tw-14 x1 tw-45 x1 tw-51 x2 tw-49'; PLAN = sys.argv[3:6] if len(sys.argv) > 5 else ['3258447938', '1143299878', '1126025460']
subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18lag.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=1500', 'C810_NEWSTART=' + NS, 'C810_CAMSETBITS=1127990951', 'C810_MOVE1=none',
                'C810_PRE=', 'C810_ROUTE=' + ROUTE, 'C810_SX=0', 'C810_SZ=0', 'C810_SY=0', 'C810_PX=' + PLAN[0], 'C810_PZ=' + PLAN[1], 'C810_PY=' + PLAN[2], 'C810_TAG=' + t], capture_output=True, text=True, creationflags=NW)
f = os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s.txt' % t); txt = open(f).read() if os.path.exists(f) else 'no log'; print(txt, flush=True)
if 'EXACT' in txt.split('before the final')[-1]:
    out = r'E:\banjo\research\810\c810-final-' + t
    subprocess.run([sys.executable, 'c810final.py', os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s-before-final.State' % t), out], cwd=H, creationflags=NW)
    ft = open(os.path.join(out, 'final.txt')).read() if os.path.exists(os.path.join(out, 'final.txt')) else ''
    print('final cancel: ' + ('CLIPS with the pause on update 20' if re.search(r'index 2[12]: CLIP', ft) else 'no clip'), flush=True); print(ft[-1200:])
print('DONE')
