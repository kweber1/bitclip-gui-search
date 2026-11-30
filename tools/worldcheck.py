# Claude 2026-11-24: play a worldpath.js route in BizHawk.  python worldcheck.py <job name under bkuni\jobs\world> [PAL|NTSC]
import sys, os, json
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, B); import bksetup as conf
name = sys.argv[1]; ver = sys.argv[2] if len(sys.argv) > 2 else 'PAL'; J = B + r'\jobs\world' + '\\' + name
W = json.load(open(J + '.world.json')); R = W['route']; fw = lambda p: p.replace('\\', '/')
legs = [l for l in R['legs'] if l['kind'] != 'auto']
files = [J + '.world.room%d-0x%02X.txt' % (R['legs'].index(l) + 1, l['map']) for l in legs]
start = legs[0]['start']; start = B + start.split('bkuni', 1)[1].replace('/', '\\') if 'bkuni' in start and not os.path.exists(start) else start
out = J + '.worldcheck.csv'
conf.emu(os.path.join(B, 'check', 'bk_worldcheck.lua'), ver, dict(WC_STATE=fw(start), WC_LEGS=';'.join(fw(f) for f in files), WC_MAPS=';'.join(str(l['map']) for l in legs), WC_OUT=fw(out), WC_VER=ver, WC_ADDR=fw(os.path.join(B, 'addr.lua'))), timeout=1200, cfg_at=J + '.worldcheck')
print(open(out).read() if os.path.exists(out) else 'no output'); print('WORLDCHECK DONE')
