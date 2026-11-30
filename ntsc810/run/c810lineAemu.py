# Claude 2026-11-27: BizHawk: from pop-out spot A facing 31.034958, two short beak barges; normal frames / full lag / emulator's own timing (+ eggs).
import subprocess, sys, os, struct
NW = 0x08000000; fb = lambda v: struct.unpack('<I', struct.pack('<f', v))[0]; NS = '%d %d %d' % (0xC382A688, 0x438D324D, fb(31.034958))
for m, eg in (('norm', '0'), ('lag', '0'), ('emu', '0'), ('emu', '1')):
    t = 'lineA-%s%s' % (m, 'e' if eg == '1' else '')
    subprocess.run([sys.executable, os.path.join(r'E:\banjo', 'bkuni', 'tools', 'lua.py'), 'E:/banjo/scripts/bk_c810_auto18lag.lua', 'E:/banjo/roms/Banjo-Kazooie (Us v1.0).z64', 'BK_MOVIE=E:/banjo/research/ntsc/us10-carrier.bk2', 'BK_TIMEOUT=900', 'C810_NEWSTART=' + NS, 'C810_LINE=' + m, 'C810_LINEEGGS=' + eg, 'C810_TAG=' + t], capture_output=True, text=True, creationflags=NW)
    f = os.path.join(r'E:\banjo\research\ntsc\s38check', 'c810-auto-%s.txt' % t); print('====', m, 'eggs' if eg == '1' else ''); print(''.join(l for l in open(f) if l.startswith(('STATE', 'start'))) if os.path.exists(f) else 'no log', flush=True)
print('DONE')
