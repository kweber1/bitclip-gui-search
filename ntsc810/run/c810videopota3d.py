# Claude 2026-11-27: in-game (BizHawk) video capture of the post-bit route from the door start. python c810video.py TAG
import subprocess, sys, os, struct, glob
H = os.path.dirname(os.path.abspath(__file__)); NW = 0x08000000
fb = lambda v: struct.unpack('<I', struct.pack('<f', v))[0]; t = sys.argv[1] if len(sys.argv) > 1 else 'pota3-3pin'
V = os.path.join(r'E:\banjo\Claude outputs\810-setup-video-20261127', t); os.makedirs(V, exist_ok=True)
NS = '%d %d %d' % (fb(-63.055725), fb(671.684387), fb(280.776))
ROUTE = 'crL tw-11 x2 crR tw-39 x2 tw+6 x4'
r = subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_videopin.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=3000', 'C810_NEWSTART=' + NS, 'C810_CAMSETBITS=%d' % fb(157.850982), 'C810_MOVE1=none', 'C810_CAMPIN=%d' % fb(157.850982),
                'C810_PRE=', 'C810_ROUTE=' + ROUTE, 'C810_SX=0', 'C810_SZ=0', 'C810_SY=0', 'C810_PX=3258658574', 'C810_PZ=1143292383', 'C810_PY=1125460608', 'C810_TAG=vid-' + t, 'C810_VID=' + V.replace('\\', '/') + '/'], capture_output=True, text=True, creationflags=NW)
print(r.stdout[-500:], r.stderr[-500:])
f = os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-vid-%s.txt' % t); print(open(f).read() if os.path.exists(f) else 'no log'); print(len(glob.glob(os.path.join(V, '*.png'))), 'frames'); print('DONE')
