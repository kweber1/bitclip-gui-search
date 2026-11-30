# Claude 2026-11-11 (launch_btram.py): 4 BizHawk runs of bt_nodes.lua with DUMPRAM=2 (RDRAM of every listed map), one map per
# world, to read each world's actor-type table (prop id -> model) offline. Detached, no consoles, BizHawk minimised.
import subprocess, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
PARTS = ['0xB8,0xC7,0xD6', '0xFC,0x112,0x100', '0x127,0x136,0x15D', '0x14F,0x152,0x1A7']
for i, maps in enumerate(PARTS):
    env = {'LUA': 'bt_nodes.lua', 'START': 'E:/banjo/research/tooie/boot2/idle.State', 'MAPS': maps, 'TIMEOUT': 1800, 'DUMPRAM': '2'}
    subprocess.Popen([sys.executable, os.path.join(HERE, 'tooie.py'), 'ram%d' % i, json.dumps(env)], cwd=HERE,
                     creationflags=0x08000000 | 0x00000200, stdout=open(os.path.join(HERE, 'runner', 'out', 'ram%d.log' % i), 'w'), stderr=subprocess.STDOUT)
print('launched', len(PARTS))
