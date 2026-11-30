# survey.py -- Claude 2026-11-20: run the same walk-around input in many rooms and see where the simulator and the game part ways.
# python survey.py <inputs file under check\inputs> <room hex> [<room hex> ...]     -> check\out\survey.txt (one line per room) + the usual check files
# Per room: fetch the room data (once), make a savestate at the room's first way in (state\mkstate.py), trace + compare (run_check.py).
import subprocess, os, sys, json, re, time
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); NOWIN = 0x08000000; sys.path.insert(0, B); import bksetup as _conf; NODE = _conf.load()['node']
rooms = {r['map']: r['name'] for r in json.load(open(os.path.join(B, 'data', 'rooms.json')))}; ent = json.load(open(os.path.join(B, 'data', 'entries.json')))
inp = sys.argv[1]; VER = 'NTSC' if 'ver=NTSC' in sys.argv else 'PAL'; sys.argv = [x for x in sys.argv if not x.startswith('ver=')]; SFX = '-ntsc' if VER == 'NTSC' else ''; out = open(os.path.join(H, 'out', 'survey.txt'), 'a'); os.makedirs(os.path.join(H, 'out'), exist_ok=True)
def run(a): return subprocess.run(a, capture_output=True, text=True, cwd=B, creationflags=NOWIN)
def say(s): out.write(s + '\n'); out.flush(); print(s, flush=True)
say('--- %s inputs %s version %s' % (time.strftime('%Y-%m-%d %H:%M'), inp, VER))
for hx in sys.argv[2:]:
    m = int(hx, 16); nm = rooms.get(m, '?'); tag = '%02X' % m; t = time.time()
    try:
        mapf = os.path.join(B, 'data', 'map0x%s.gz.wasm' % tag)
        if not os.path.exists(mapf):
            r = run([NODE, os.path.join(B, 'getroom.js'), '0x' + tag, 'PAL'])
            if not os.path.exists(mapf): say('%s %s | no room data: %s' % (tag, nm, r.stdout.strip()[-80:])); continue
        st = os.path.join(B, 'states', 'room-%s%s.State' % (tag, SFX)); ex = ent.get(str(m), [1])
        made = ''
        for e in ex[:3]:   # try the room's ways in until Banjo ends up standing
            r = run([sys.executable, os.path.join(B, 'state', 'mkstate.py'), st, '-', str(m), str(e), '-', '-', '1', VER]); made = r.stdout.strip()
            if ' ok map %d ' % m in made and 'settled true' in made: break
        if 'ok map %d ' % m not in made: say('%s %s | no start: %s' % (tag, nm, made[-140:])); continue
        r = run([sys.executable, os.path.join(H, 'run_check.py'), 'survey-' + tag + SFX, st, os.path.join(H, 'inputs', inp), mapf, VER]); L = r.stdout.splitlines()
        head = next((l for l in L if l.startswith('map 0x')), 'no result: ' + (r.stdout + r.stderr)[-200:]); lag = next((l for l in L if l.startswith('updates longer')), ''); sts = next((l for l in L if l.startswith('states the game')), '')
        first = next((l for l in L if l.startswith('frame ')), '')
        cam = ' | '.join(l[:170] for l in L if l.startswith(('camera mode at', 'camera yaw', 'floor height')))
        say('%s%s %s | %s | %s | lag updates: %d | %s%s' % (tag, SFX, nm, re.sub(r'^.* ok map \d+ ', 'start ', made)[:70], head.split(': ', 1)[-1], lag.count('('), sts.replace('states the game went through: ', '')[:150], (' | FIRST: ' + first[:150]) if first else '') + ((' | ' + cam) if cam else ''))
    except Exception as e: say('%s %s | failed: %r' % (tag, nm, e))
    say('    (%.0f s)' % (time.time() - t)) if False else None
say('SURVEY DONE')
