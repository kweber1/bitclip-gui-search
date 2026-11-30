# -*- coding: utf-8 -*-
# Claude 2026-11-19: names shared by the GPU search page (gpugui.py) and its job runner (guijob.py):
# camera groups, ledge moves, and where each start's files live.
import os, json, re
J = os.path.join; HERE = os.path.dirname(os.path.abspath(__file__))
# Two ways to run: (1) inside the author's full work folder (...\mods\sc64-crack-brute\gpugui, with the search tools next to it).
# (2) standalone, as <tool folder>\page\ of the universal tool (the GitHub layout): the 640 tab runs the packaged search in wss640\
# (PAL), the 810 tab runs the PAL route search in research\pal810\s35, and everything is written under work\.
def _legacy_root():
    e = os.environ.get('BANJO_ROOT')
    if e: return e
    p = os.path.dirname(os.path.dirname(os.path.dirname(HERE)))
    return p if os.path.isdir(J(p, 'mods', 'sc64-crack-brute', 'port76')) else None
LROOT = _legacy_root(); LEGACY = LROOT is not None
BKUNI = os.environ.get('BKUNI') or (J(LROOT, 'bkuni') if LEGACY else os.path.dirname(HERE))
ROOT = LROOT if LEGACY else BKUNI
WORK = J(ROOT, 'work'); GUI = J(WORK, 'gui'); JOBS = J(GUI, 'jobs')
if LEGACY:
    CUP = J(ROOT, 'research', 'cupstrat'); H = J(ROOT, 'mods', 'sc64-crack-brute'); START = J(H, 'port76', 'start'); S35 = J(WORK, 's35'); SIM = J(H, 'port76'); LUA = J(ROOT, 'scripts')
    def R0(spot): return J(ROOT, 'research', 'rbb-lobby', 'claude-76-humanroute-20261022', 'restroute', 'v100ws450', 's%s-main' % spot)
else:
    CUP = J(WORK, 'cupstrat'); H = J(ROOT, 'wss640'); SIM = J(H, 'sim', 'pal'); START = J(SIM, 'start'); S35 = J(ROOT, 'research', 'pal810', 's35'); LUA = J(H, 'emu')
    def R0(spot): return J(CUP, 'base', 's%s-main' % spot)   # your own files for new starts: preledge.State (Banjo standing on the lip spot) and cfg.json (a BizHawk config)
    def _seed_moves():   # the list of tested ledge moves ships in wss640\moves; copy it to the work folder once so new tests can be added next to it
        import shutil
        for sp in ('134', '143'):
            src = J(H, 'moves', 'moves-' + sp); dst = J(CUP, 'moves-' + sp)
            if os.path.isdir(src) and not os.path.isdir(dst):
                os.makedirs(dst, exist_ok=True)
                for f in os.listdir(src): shutil.copy(J(src, f), J(dst, f))
    try: _seed_moves()
    except OSError: pass
BUILTIN_SPOTS = ['134', '143']
# Your own spots (640 room): work\gui\spots.json  { "u1": {"name": ..., "state": <PAL savestate, Banjo standing on the ledge before the Talon Trot>, "pos": [x,y,z], "facing": f} }
def spots_load():
    try: return json.load(open(J(GUI, 'spots.json'), encoding='utf-8'))
    except Exception: return {}
def spots_save(d):
    os.makedirs(GUI, exist_ok=True); tmp = J(GUI, 'spots.json.tmp'); json.dump(d, open(tmp, 'w', encoding='utf-8'), indent=1); os.replace(tmp, J(GUI, 'spots.json'))
def all_spots(): return BUILTIN_SPOTS + sorted(spots_load(), key=lambda k: int(k[1:]))
class _Spots(list):   # C.SPOTS always reflects the file
    def __iter__(self): return iter(all_spots())
    def __contains__(self, x): return x in all_spots()
SPOTS = _Spots()
def spot_name(spot): return 'Spot ' + spot if spot in BUILTIN_SPOTS else (spots_load().get(spot, {}).get('name') or spot)
def _conf():
    try: return json.load(open(J(BKUNI, 'config.json'), encoding='utf-8'))
    except Exception: return {}
def spot_state(spot):
    """The savestate a spot's searches start from (Banjo standing on the ledge, before the Talon Trot)."""
    if spot in BUILTIN_SPOTS: return J(R0(spot), 'preledge.State')
    return spots_load().get(spot, {}).get('state') or ''
def spot_cfg(spot):
    """A BizHawk config to copy for the emulator runs of this spot."""
    f = J(R0(spot), 'cfg.json') if spot in BUILTIN_SPOTS else ''
    return f if f and os.path.exists(f) else (_conf().get('bizhawk_config') or f)
# short name, camera script (bk_cup_twdump / cupstops), hold R, words, number of presses
GROUPS = [('nl', '', '0', 'No camera presses', 0), ('cl1', 'C Left:1', '0', 'C-Left ×1', 1), ('cr1', 'C Right:1', '0', 'C-Right ×1', 1),
          ('z1', 'C Down:1', '0', 'Zoom ×1', 1), ('z2', 'C Down:2', '0', 'Zoom ×2', 2), ('cl2', 'C Left:2', '0', 'C-Left ×2', 2), ('cr2', 'C Right:2', '0', 'C-Right ×2', 2),
          ('z1cl1', 'C Down:1;C Left:1', '0', 'Zoom ×1 + C-Left ×1', 2), ('z1cr1', 'C Down:1;C Right:1', '0', 'Zoom ×1 + C-Right ×1', 2),
          ('z2cl1', 'C Down:2;C Left:1', '0', 'Zoom ×2 + C-Left ×1', 3), ('z2cr1', 'C Down:2;C Right:1', '0', 'Zoom ×2 + C-Right ×1', 3),
          ('z1cl2', 'C Down:1;C Left:2', '0', 'Zoom ×1 + C-Left ×2', 3), ('z1cr2', 'C Down:1;C Right:2', '0', 'Zoom ×1 + C-Right ×2', 3),
          ('z2cl2', 'C Down:2;C Left:2', '0', 'Zoom ×2 + C-Left ×2', 4), ('z2cr2', 'C Down:2;C Right:2', '0', 'Zoom ×2 + C-Right ×2', 4),
          ('rd', '', '1', 'R held during the swim', 0), ('rt', 'R:1', '0', 'R tap', 1)]
GNAME = {g[0]: g for g in GROUPS}
DIRS = {'U': 'Up', 'UR': 'Up-Right', 'R': 'Right', 'DR': 'Down-Right', 'D': 'Down', 'DL': 'Down-Left', 'L': 'Left', 'UL': 'Up-Left'}
TOKEN = re.compile(r'^(P|JH|J|BH|B|(F|GH|G)(UL|UR|DL|DR|U|D|L|R))$')
def token_words(t):
    if t == 'P': return 'punch'
    if t == 'J': return 'jump'
    if t == 'JH': return 'jump (A held)'
    if t == 'B': return 'barge'
    if t == 'BH': return 'barge (B held)'
    m = TOKEN.match(t)
    if not m: return t
    d = DIRS[m.group(3)]
    return {'F': 'crouch-face %s', 'G': 'sideways barge %s', 'GH': 'sideways barge %s (B held)'}[m.group(2)] % d
def combo_ok(c): return c == '' or all(TOKEN.match(t) for t in c.split('_'))
def combo_words(c):
    if not c: return 'No move'
    T = c.split('_'); out = []; i = 0
    while i < len(T):
        n = 1
        while i + n < len(T) and T[i + n] == T[i]: n += 1
        out.append(token_words(T[i]) + (' ×%d' % n if n > 1 else '')); i += n
    s = ', then '.join(out); return s[0].upper() + s[1:]
def reg_load():
    try: return json.load(open(J(GUI, 'starts.json'), encoding='utf-8'))
    except Exception: return {}
def reg_save(reg):
    os.makedirs(GUI, exist_ok=True); tmp = J(GUI, 'starts.json.tmp'); json.dump(reg, open(tmp, 'w', encoding='utf-8'), indent=1); os.replace(tmp, J(GUI, 'starts.json'))
def known_code(combo):
    K = {'': 's', 'P': 'p1', 'P_P': 'p2', 'B': 'bA-', 'BH': 'bhA-', 'FUL_P': 'fulpA-', 'GHUR': 'ghurA-'}
    if combo in K: return K[combo]
    m = re.match(r'^F(UL|UR|DL|DR|D|L|R)$', combo)
    return 'f' + m.group(1).lower() + 'A-' if m else None
def is_typed(spot): return bool(spots_load().get(spot, {}).get('typed'))
LEDGE = J(os.path.dirname(HERE), 'wss640', 'sim', 'ledge.js')   # the ledge-move simulator (typed spots: no emulator)
def start_info(spot, combo, reg=None, ver='PAL'):
    """Where a start's files are. code = the tag after the spot in folder names (work\\wssim-<spot><code><camera>).
    A typed spot's start files are made by the simulator (wss640\\sim\\ledge.js), one per game version."""
    code = known_code(combo); known = code is not None
    if is_typed(spot):
        if not known: code = 'm' + combo.lower().replace('_', '') + '-'
        csv = 'cup' + spot + code.rstrip('-') + ('' if ver == 'PAL' else 'n')
        return dict(spot=spot, combo=combo, code=code, tag=spot + code, csv=J(START, csv + '.csv'), csvname=csv, state='', wait1=0, known=known, typed=True)
    if known:
        csv = {'134': 'cup134', '143': 'cup143m'}.get(spot, 'cup' + spot + 's') if combo == '' else 'cup' + spot + code.rstrip('-')
        wait1 = 1 if code.endswith('A-') else 0
    else:
        code = 'm' + combo.lower().replace('_', '') + '-'; csv = 'cupg' + spot + code.rstrip('-')
        wait1 = ((reg if reg is not None else reg_load()).get(spot, {}).get(combo, {}) or {}).get('wait1')
    if combo == '': state = spot_state(spot)
    elif combo in ('P', 'P_P'): state = J(CUP, 'punch-' + spot, 'punch%d.State' % (1 if combo == 'P' else 2))
    else: state = J(CUP, 'moves-' + spot, combo + '.State')
    return dict(spot=spot, combo=combo, code=code, tag=spot + code, csv=J(START, csv + '.csv'), csvname=csv, state=state, wait1=wait1, known=known)
def all_codes(reg=None):
    """code -> combo for every start we can name (for reading folder names back)."""
    reg = reg if reg is not None else reg_load(); out = {}
    C = ['', 'P', 'P_P', 'B', 'BH', 'FUL_P', 'GHUR'] + ['F' + d for d in ('UL', 'UR', 'DL', 'DR', 'D', 'L', 'R')]
    for sp in all_spots():
        for c in C + list(reg.get(sp, {})):
            out[start_info(sp, c, reg)['code']] = c
    out[''] = ''   # work\wscup-134<camera>: the first (BizHawk) search of the spot with no move
    return out
