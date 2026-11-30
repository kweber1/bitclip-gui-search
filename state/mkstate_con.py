# mkstate_con.py -- Claude 2026-11-21: make a savestate with the CONSOLE's game file (its save data copied from a console RAM dump) so the
# emulator draws the same room as the N64 (the 8 rooms that differed: 0x77 79 35 07 6E 27 76 02).
#   python mkstate_con.py <out.State> <room> <way in> [x,y,z | -] [facing | -] [dump name, default statue71]
# Copies from sc64-pal-lagmap\ramdump\<dump>-8037xxxx.bin: file progress 0x80383B80-0x80383BCF, collectibles 0x80383CA0-0x80383CDF,
# items 0x80386910-0x8038698F, learned moves 0x8037CD70-0x8037CD7F; then the game's own room change (forced), as mkstate.py.
import os, sys, subprocess
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H)
RD = os.path.join(B, '..', 'mods', 'sc64-crack-brute', 'sc64-pal-lagmap', 'ramdump')
out, room, wayin = sys.argv[1:4]; pos = sys.argv[4] if len(sys.argv) > 4 else '-'; yaw = sys.argv[5] if len(sys.argv) > 5 else '-'; dump = sys.argv[6] if len(sys.argv) > 6 else 'statue71'
c7 = open(os.path.join(RD, dump + '-80370000.bin'), 'rb').read(); c8 = open(os.path.join(RD, dump + '-80380000.bin'), 'rb').read()
def con(a, n):
    a &= 0xFFFFFF
    return (c7[a - 0x370000:a - 0x370000 + n] if a < 0x380000 else c8[a - 0x380000:a - 0x380000 + n])
parts = []
for a, n in ((0x383B80, 0x50), (0x383CA0, 0x40), (0x386910, 0x80), (0x37CD70, 0x10)):
    parts.append('%X:%s' % (a, con(a, n).hex()))
env = dict(os.environ, MK_SETB=','.join(parts), MK_FORCE='1')
r = subprocess.run([sys.executable, os.path.join(H, 'mkstate.py'), out, '-', room, wayin, pos, yaw, '1', 'PAL'], env=env, capture_output=True, text=True, creationflags=0x08000000)
print(r.stdout + r.stderr)
