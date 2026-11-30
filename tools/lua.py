# lua.py -- Claude 2026-11-20: run one Lua script in BizHawk (minimised, no windows) with environment values, wait for it to close.
# python lua.py <lua file> <rom> [KEY=VALUE ...]      (forward slashes; the script must end with client.exit())
import os, sys, time, json
B = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); sys.path.insert(0, B); import bksetup as conf
lua, rom = sys.argv[1].replace('/', os.sep), sys.argv[2].replace('/', os.sep); env = dict(a.split('=', 1) for a in sys.argv[3:]); t = time.time()
c = conf.load(); ver = next((v for v in ('PAL', 'NTSC') if os.path.normcase(c[v].get('rom') or '') == os.path.normcase(rom)), 'PAL')
cc = json.loads(json.dumps(c)); cc[ver]['rom'] = rom; cc[ver]['movie'] = env.get('BK_MOVIE', '').replace('/', os.sep)   # BK_MOVIE: for savestates that only load with the movie they were made under
conf.load = lambda: cc
conf.emu(lua, ver, env, timeout=int(env.get('BK_TIMEOUT', '300')), cfg_at=os.path.join(os.path.dirname(lua), 'cfg-' + os.path.basename(lua)))
print('done in %.0f s' % (time.time() - t))
