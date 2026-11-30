# check_stop.py -- NTSC emulator check of search results from their own stop state (BizHawk, through ..\..\tools\lua.py).
# python check_stop.py <tag> <stops file> "<W list>" [KEY=VALUE ...]     stops file: "R <states.txt row>" or "R <row> W k creepX creepY pullX pullY parity" per line
# KEY=VALUE: NC_STATE=<an NTSC savestate anywhere in the game>, NC_K, NC_CX/NC_CY (creep), NC_PX/NC_PY (pull), NC_PHASE, NC_FOLLOW (updates followed after leaving the water),
# NC_AIR=hold|neutral|back (stick in the air), NC_VID=<folder/> (screenshot every frame). Output: ..\work\check\<tag>.txt
import subprocess, sys, os, json
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(os.path.dirname(H)); t = sys.argv[1]
out = os.path.join(os.path.dirname(H), 'work', 'check', t + '.txt'); os.makedirs(os.path.dirname(out), exist_ok=True)
rom = json.load(open(os.path.join(B, 'config.json')))['NTSC']['rom']
r = subprocess.run([sys.executable, os.path.join(B, 'tools', 'lua.py'), os.path.join(H, 'bk_76_ntsc_stopcheck.lua').replace('\\', '/'), rom.replace('\\', '/'), 'BK_TIMEOUT=3000',
    'NC_OUT=' + out.replace('\\', '/'), 'NC_STOPS=' + sys.argv[2], 'NC_W=' + sys.argv[3]] + sys.argv[4:], capture_output=True, text=True, creationflags=0x08000000 if os.name == 'nt' else 0)
print(r.stdout[-200:], r.stderr[-300:]); print(open(out).read()[-2500:] if os.path.exists(out) else 'no output')
