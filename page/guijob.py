# -*- coding: utf-8 -*-
# Claude 2026-11-19: runs one job of the GPU search page (gpugui.py).  python guijob.py <work\gui\jobs\<id>.json>   (cwd = mods\sc64-crack-brute)
#   search : start (ledge-move state -> short BizHawk trace -> port76\start\<name>.csv, made once per start), then per camera set:
#            simulator stops (port76 cupstops.js, 16 node processes) -> swim76 v6 on the GPU (cupgpu6, fast or full) -> rank-mp1/2/3.txt
#            fast: stops research\cupstrat\sim-<tag><camera>, work\wssim-<tag><camera>[-flip]
#            full: stops research\cupstrat\simf-<job id>-<camera>, work\wsfull-<tag><camera>[-flip]
#   confirm: BizHawk dumps of chosen variants + the full GPU search (cupconfirm.py) -> work\wsconf-<tag><camera>
#   move   : only test where a new list of ledge moves ends (bk_ledge_moves.lua)
# BizHawk runs minimised without focus; no console windows (CREATE_NO_WINDOW). Lines "PROGRESS i/n text" are read by the page.
import os, sys, json, time, subprocess, shutil, re
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import guicat as C
sys.path.insert(0, C.H)
J = os.path.join; NOWIN = 0x08000000 if os.name == 'nt' else 0
def _conf():   # standalone layout: paths come from config.json (python bksetup.py)
    try: return json.load(open(J(C.BKUNI, 'config.json'), encoding='utf-8'))
    except Exception: return {}
if C.LEGACY:
    NODE = r'C:\Program Files\nodejs\node.exe'; EMU = J(C.ROOT, 'tools', 'BizHawk-2.11.1', 'EmuHawk.exe'); ROM = J(C.ROOT, 'roms', 'banjo.eu.pal.z64')
else:
    _c = _conf(); NODE = _c.get('node') or shutil.which('node') or 'node'; EMU = _c.get('bizhawk') or ''; ROM = (_c.get('PAL') or {}).get('rom') or ''
    if EMU and os.path.isdir(EMU): EMU = J(EMU, 'EmuHawk.exe')
def log(s): print(time.strftime('%H:%M:%S ') + str(s), flush=True)
def prog(i, n, text): print('PROGRESS %d/%d %s' % (i, n, text), flush=True)
def fwd(p): return p.replace('\\', '/')
def bizhawk(lua, cfg, env, timeout):
    si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7   # minimised, no focus
    if not (EMU and os.path.isfile(EMU) and ROM and os.path.isfile(ROM)): raise RuntimeError('this step needs BizHawk and your PAL ROM: run  python bksetup.py  first')
    p = subprocess.Popen([EMU, '--lua=' + J(C.LUA, lua), '--config=' + cfg, '--audiosync=false', ROM], env=dict(os.environ, **env), startupinfo=si, creationflags=NOWIN)
    try: p.wait(timeout=timeout)
    except subprocess.TimeoutExpired: p.kill(); raise RuntimeError('BizHawk did not finish in %d s (%s)' % (timeout, lua))
def ensure_state(spot, combo, si):
    """The savestate after the ledge moves (standing still). New move lists are run once in BizHawk."""
    if os.path.exists(si['state']): return
    if si['known']: raise RuntimeError('missing savestate ' + si['state'])
    if not os.path.exists(J(C.R0(spot), 'preledge.State')) or not os.path.exists(J(C.R0(spot), 'cfg.json')):
        raise RuntimeError('a new move list has to be played in BizHawk once. Put your own files in %s : preledge.State (PAL savestate with Banjo standing on lip spot %s before the moves) and cfg.json (a copy of your BizHawk config.ini)' % (C.R0(spot), spot))
    import cfgfix
    O = J(C.CUP, 'moves-' + spot); os.makedirs(O, exist_ok=True); lst = 'listgui.txt'; open(J(O, lst), 'w').write(combo.replace('_', ' ') + '\n')
    cfg = J(O, 'cfggui.json'); shutil.copy(J(C.R0(spot), 'cfg.json'), cfg); cfgfix.unique_saveram(cfg)
    log('new move list: running it in BizHawk to see where he ends (%s)' % C.combo_words(combo)); t = time.time()
    bizhawk('bk_ledge_moves.lua', cfg, dict(LM_OUT=fwd(O) + '/', LM_LIST=lst, LM_START=fwd(J(C.R0(spot), 'preledge.State'))), 1200)
    row = None; rf = J(O, 'result-listguitxt.csv')
    if os.path.exists(rf):
        for l in open(rf):
            t_ = l.strip().split(',')
            if t_ and t_[0] == combo and len(t_) >= 12: row = t_
    if not row: raise RuntimeError('the move test gave no result (%s)' % (open(J(O, 'done-listguitxt.txt')).read().strip() if os.path.exists(J(O, 'done-listguitxt.txt')) else 'no done file'))
    log('ends at x %.2f, y %.2f, z %.2f, facing %.2f, state %s (%.0f s)' % (float(row[1]), float(row[2]), float(row[3]), float(row[4]), row[5], time.time() - t))
    if row[5] != '1': raise RuntimeError('this move list does not end standing on the ledge (state %s: he falls in the water), so there is nothing to search' % row[5])
    if not os.path.exists(si['state']): raise RuntimeError('missing savestate ' + si['state'])
def ensure_start(spot, combo):
    """The simulator's start file (the state after the Talon Trot entry). Made once per start from a short BizHawk trace."""
    reg = C.reg_load(); si = C.start_info(spot, combo, reg)
    if os.path.exists(si['csv']) and si['wait1'] is not None: return si
    ensure_state(spot, combo, si)
    import cfgfix
    O = J(C.CUP, 'simtrace', si['csvname']); os.makedirs(O, exist_ok=True); open(J(O, 'list0.txt'), 'w').write('N 0 U\n'); cfg = J(O, 'cfg0.json'); shutil.copy(J(C.R0(spot), 'cfg.json'), cfg); cfgfix.unique_saveram(cfg)
    tr = J(O, 'trace-N0U.csv'); t = time.time()
    if not os.path.exists(tr):
        log('making the start file for the simulator (short BizHawk run)')
        bizhawk('bk_cup_simtrace.lua', cfg, dict(CUP_OUT=fwd(O) + '/', CUP_LIST='list0.txt', CUP_CAM='', CUP_RD='0', CUP_TR_R='20', CUP_START=fwd(si['state'])), 900)
    if not os.path.exists(tr): raise RuntimeError('no start trace (%s)' % (open(J(O, 'done-list0txt.txt')).read().strip() if os.path.exists(J(O, 'done-list0txt.txt')) else 'no done file'))
    with open(tr) as f: L = [next(f) for _ in range(12)]
    gi = L[0].split(',').index('gt'); wait1 = 0
    if L[1].split(',')[gi] != L[2].split(',')[gi]: L = [L[0]] + L[2:]; wait1 = 1   # the game updates on the very next frame: start one frame later (see spotrun.py)
    open(si['csv'], 'w').write(''.join(L))
    reg.setdefault(spot, {})[combo] = dict(code=si['code'], csv=si['csvname'], wait1=wait1, made=time.strftime('%Y-%m-%d %H:%M')); C.reg_save(reg)
    log('start file made: %s (%.0f s)' % (si['csvname'], time.time() - t)); return C.start_info(spot, combo, reg)
def top_rows(name, n=5):
    f = J(C.WORK, name, 'rank-mp2.txt')
    return [l.strip()[:170] for l in open(f) if re.match(r'^\d+/25 rel', l)][:n] if os.path.exists(f) else []
def gpu_stage(O, name, fast):
    """Stops folder O -> GPU search -> work\\<name>\\rank-mp1/2/3.txt."""
    if C.LEGACY:
        import cupgpu6; return cupgpu6.gpu_stage(O, name, log, fast=fast)
    os.environ['WSS_WORK'] = C.WORK; os.environ['WSS_FAST'] = '1' if fast else '0'
    import wss
    if not os.path.exists(J(wss.GPU, 'swim76_pal.exe')): raise RuntimeError('the GPU search program is not built yet: run  python wss640\\wss.py build pal  (needs an NVIDIA GPU, CUDA and Visual Studio)')
    t = time.time(); n = wss.gpu_stage('pal', O, name)
    for mp in (1, 2, 3):
        if os.path.isdir(J(C.WORK, 'exits', name)): wss.rank('pal', name, mp)
    log('GPU + ranking done %s: %d searches, %.0f s' % (name, n, time.time() - t)); return n
def search(job):
    if not C.LEGACY and not os.path.exists(J(C.SIM, 'data', 'map0x76.gz.wasm')): raise RuntimeError('the room file is missing: run  python wss640\\wss.py fetch  once')
    si = ensure_start(job['spot'], job['combo']); T0 = time.time()
    V = (['N 0 %s' % sk for sk in job['sticks']] if job.get('noTwirl') else []) + ['%s %d %s' % (job['twirlDir'], f, sk) for sk in job['sticks'] for f in range(job['twirlFrom'], job['twirlTo'] + 1) if f % 2 == 1]
    log('%d dives per camera set (%s), start %s, tag %s' % (len(V), 'fast' if job['fast'] else 'full', si['csvname'], si['tag'])); G = job['groups']; total = 0
    for i, g in enumerate(G):
        _, cam, rd, words, _ = C.GNAME[g]; prog(i, len(G), 'camera: ' + words); t = time.time()
        O = J(C.CUP, ('sim-%s%s' % (si['tag'], g)) if job['fast'] else ('simf-%s-%s' % (job['id'], g))); os.makedirs(O, exist_ok=True)
        vf = J(O, 'vgui-%s.txt' % job['id']); open(vf, 'w').write(''.join(v + '\n' for v in V)); NP = min(16, max(1, len(V) // 4))
        P = [subprocess.Popen([NODE, J(C.SIM, 'tools', 'port76', 'cupstops.js'), si['csv'], O, cam, rd, vf, '%d/%d' % (k, NP)], cwd=C.SIM, stdout=subprocess.DEVNULL, stderr=open(J(O, 'err%d.txt' % k), 'w'), creationflags=NOWIN) for k in range(NP)]
        for p in P: p.wait()
        err = ''.join(open(J(O, 'err%d.txt' % k)).read()[:300] for k in range(NP)).strip()
        if err: log('simulator message: ' + err[:400])
        nd = sum(1 for v in V if os.path.exists(J(O, 'states-%s.txt' % v.replace(' ', ''))) and os.path.getsize(J(O, 'states-%s.txt' % v.replace(' ', ''))) > 0)
        name = ('wssim-' if job['fast'] else 'wsfull-') + si['tag'] + g
        gpu_stage(O, name, job['fast'])
        rows = top_rows(name, 3); total += len(top_rows(name, 10 ** 6))
        log('%s: %d of %d dives reach the tunnel, %.0f s%s' % (words, nd, len(V), time.time() - t, '' if rows else '; no setup with push 2/25+'))
        for r in rows: log('    ' + r)
    prog(len(G), len(G), 'done'); log('SEARCH DONE: %d camera sets, %.0f s, %d setups with push 2/25 or more on every release update (see the Results table)' % (len(G), time.time() - T0, total))
def confirm(job):
    if not C.LEGACY: raise RuntimeError('the BizHawk check of 640 setups is not part of this layout yet (it needs the dump scripts and a lip savestate). The search and the Results table work without it.')
    si = ensure_start(job['spot'], job['combo'])
    pn = '0' if job['combo'] == '' else '1' if job['combo'] == 'P' else '2' if job['combo'] == 'P_P' else 'm:%s:%s:%d' % (job['combo'], si['code'], si['wait1'] or 0)
    a = [job['spot'], pn] + ['%s:%s' % (i['group'], i['variant']) for i in job['items']]; prog(0, 1, 'BizHawk dumps, then the full GPU search'); log('cupconfirm.py ' + ' '.join(a))
    p = subprocess.Popen([sys.executable, '-u', J(C.H, 'cupconfirm.py')] + a, cwd=C.H, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, creationflags=NOWIN)
    for l in p.stdout: log(l.rstrip()[:300])
    if p.wait(): raise RuntimeError('cupconfirm.py failed (%d)' % p.returncode)
    prog(1, 1, 'done'); log('CHECK DONE (the Results table now shows BizHawk rows for these variants)')
def move(job):
    reg = C.reg_load(); si = C.start_info(job['spot'], job['combo'], reg); prog(0, 1, 'running the moves in BizHawk')
    if os.path.exists(si['state']): log('this move list was already tested (see the Start list)')
    else: ensure_state(job['spot'], job['combo'], si)
    prog(1, 1, 'done'); log('MOVE TEST DONE')
def clip810(job):
    """PAL 810 door: exact-model routes from a start to a clip crack (work/s35/s37wm.exe, meet-in-the-middle). Output work/s35/gui-<id>-hits.txt and -log.txt"""
    W = C.S35; tag = 'gui-' + job['id']; exe = J(W, 's37wm.exe')
    if not os.path.exists(exe): raise RuntimeError('missing ' + exe + ' : build it once with build-s37wm.cmd in that folder (needs an NVIDIA GPU, CUDA and Visual Studio)')
    if job['start'] == 'custom':
        anch = tag + '-anchors.txt'; open(J(W, anch), 'w').write('Start %d %d %d %d 0\n' % tuple(job['bits']))
        log('custom start x %.6f z %.6f facing %.6f camera %.6f' % (job['x'], job['z'], job['facing'], job['cam']))
    else: anch = 'anchors_%s.txt' % job['start']
    tg = {'verified': 'targets.txt', 'redline': 'targets_redline.txt', 'every': 'targets_every.txt'}[job['targets']]; secs = job['minutes'] * 60; t = time.time()
    log('s37wm.exe search %s crack-bits-e24-e22.txt %d %d %d %s   (targets %s)' % (anch, job['dmax'], job['rmax'], secs, tag, tg)); lf = J(W, tag + '-log.txt')
    with open(lf, 'w') as lg:
        p = subprocess.Popen([exe, 'search', anch, 'crack-bits-e24-e22.txt', str(job['dmax']), str(job['rmax']), str(secs), tag, '400000000', '0'], cwd=W, stdout=lg, stderr=subprocess.STDOUT, env=dict(os.environ, S36TGTS=tg, S35L='1'), creationflags=NOWIN)
        shown = set()
        while p.poll() is None:
            time.sleep(5)
            try: L = open(lf, errors='replace').read().splitlines()
            except OSError: continue
            for l in L:
                if ('NEW SHORTEST' in l or l.startswith('anchors on') or l.startswith('targets:') or l.startswith('backward table')) and l not in shown: shown.add(l); log(l.strip()[:300])
            b = [l for l in L if l.strip().startswith('budget ')]
            if b:
                m = re.search(r'budget (\d+)', b[-1]); prog(int(m.group(1)), job['dmax'] + 1, b[-1].strip()[:120])
    L = open(lf, errors='replace').read().splitlines()
    for l in L[-6:]: log(l.strip()[:300])
    if any('anchors on the modelled floor: 0' in l for l in L): raise RuntimeError('the start is not on the modelled 810 floor (or is on a crack)')
    hf = J(W, tag + '-hits.txt'); n = sum(1 for l in open(hf) if ' steps |' in l) if os.path.exists(hf) else 0
    prog(job['dmax'] + 1, job['dmax'] + 1, 'done'); log('810 SEARCH DONE: %d route%s found in %.0f s (see the 810 tab). Each route must be screened in BizHawk: most crack arrivals do not clip.' % (n, '' if n == 1 else 's', time.time() - t))
if __name__ == '__main__':
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    try: {'search': search, 'confirm': confirm, 'move': move, 'clip810': clip810}[job['type']](job)
    except Exception as e:
        import traceback; log('JOB FAILED: %s' % e); traceback.print_exc(); sys.exit(1)
