# Claude 2026-11-11 (launch_btnodes.py): start 8 BizHawk runs of bt_nodes.lua (spawn-point dump of every Tooie map) in the
# background, then return. Detached without consoles; BizHawk minimised without focus (tooie.py).
import subprocess, os, sys, json
HERE = os.path.dirname(os.path.abspath(__file__))
PARTS = [l.split()[2] for l in open(os.path.join(HERE, 'btnodes_parts.txt')) if l.strip()]
for i, maps in enumerate(PARTS):
    env = {'LUA': 'bt_nodes.lua', 'START': 'E:/banjo/research/tooie/boot2/idle.State', 'MAPS': maps, 'TIMEOUT': 3600, 'DUMPRAM': '1' if i < 2 else '0'}
    subprocess.Popen([sys.executable, os.path.join(HERE, 'tooie.py'), 'nodes%d' % i, json.dumps(env)], cwd=HERE,
                     creationflags=0x08000000 | 0x00000200, stdout=open(os.path.join(HERE, 'runner', 'out', 'nodes%d.log' % i), 'w'), stderr=subprocess.STDOUT)
print('launched', len(PARTS))
