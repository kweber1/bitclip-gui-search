# mkstate.py -- Claude 2026-11-20: make a savestate at a chosen place (BizHawk, minimised, no windows).
# python mkstate.py <out.State> <base savestate or - for the version's own> <room id (decimal or 0x..)> <way-in number> [x,y,z | -] [facing | -] [allmoves 1/0] [PAL|NTSC]
import os, sys, time
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); sys.path.insert(0, B); import bksetup as conf
out, base, mp, ex = sys.argv[1:5]; pos = sys.argv[5] if len(sys.argv) > 5 else ''; yaw = sys.argv[6] if len(sys.argv) > 6 else ''; allm = sys.argv[7] if len(sys.argv) > 7 else '1'; ver = sys.argv[8] if len(sys.argv) > 8 else 'PAL'
# optional 9th argument (Claude 2026-11-24): seed=N (the game's rand_seed(N): reset, then N calls) or rng=E0,E4,E8 (hex words). Written just before the room change.
seed = sys.argv[9] if len(sys.argv) > 9 else ''
def _s32(v): v &= 0xFFFFFFFF; return v - (1 << 32) if v & 0x80000000 else v
def _div(a, b): q = abs(a) // abs(b); return q if (a >= 0) == (b > 0) else -q
def _randf(s):   # core2/rand.c randf on three s32 words (same as engine/bkrand.js)
    e0, e4, e8 = s
    if e4 & 3: e4n = _s32(e8 + (e4 >> 2) + (e0 >> 6)); e8 = _s32(e8 + 1); e4 = e4n
    else:
        e0 = _s32(_div(_s32(e0 * 0xCDD), 100)); e4 = _s32(e4 + (e0 >> 8) + (e8 >> 13)); e8 = _s32(e8 * (e4 & 0x30f1)); e8 = _s32(e8 ^ 0x3fffffff) >> 2; e8 &= 0x7fffff
        e4 = (e4 + e8) & 0xfffff; e0 = _s32(e0 ^ e4); e0 = (e0 >> (e8 & 3)) & 0x3fffffff
    return [e0, e4, e8]
rng = ''
if seed.startswith('seed='):
    s = [0x86D, 0x2c060731, 0x19f0458b]
    for _ in range(int(seed[5:])): s = _randf(s)
    rng = ','.join(str(v & 0xFFFFFFFF) for v in s)
elif seed.startswith('rng='): rng = ','.join(str(int(v, 16)) for v in seed[4:].split(','))
out = out.replace('/', '\\'); os.makedirs(os.path.dirname(out), exist_ok=True); base = conf.load()[ver]['base_state'] if base == '-' else base; fw = lambda p: p.replace('\\', '/')
if os.path.exists(out + '.txt'): os.replace(out + '.txt', out + '.txt.old')
t = time.time()
conf.emu(os.path.join(H, 'bk_mkstate.lua'), ver, dict(MK_STATE=fw(base), MK_MAP=str(int(mp, 0)), MK_EXIT=ex, MK_POS='' if pos in ('', '-') else pos, MK_YAW='' if yaw in ('', '-') else yaw, MK_ALLMOVES=allm, MK_OUT=fw(out), MK_VER=ver, MK_RNG=rng, MK_ADDR=fw(os.path.join(B, 'addr.lua'))), timeout=900, cfg_at=out)
print('%.0f s: %s' % (time.time() - t, open(out + '.txt').read().strip() if os.path.exists(out + '.txt') else 'no result file'))
