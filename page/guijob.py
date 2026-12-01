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
    if si['state'] and os.path.exists(si['state']): return
    if combo == '': raise RuntimeError('the savestate of this spot is missing: ' + (si['state'] or 'not set'))
    if not C.spot_state(spot): raise RuntimeError('ledge moves need a spot added from a savestate: a typed spot has no savestate to play the moves from. Use "No move", or add the spot from a savestate.')
    if si['known'] and spot in C.BUILTIN_SPOTS and C.LEGACY: raise RuntimeError('missing savestate ' + si['state'])
    if not os.path.exists(C.spot_state(spot)) or not os.path.exists(C.spot_cfg(spot) or ''):
        raise RuntimeError('this start has to be played in BizHawk once. It needs the spot\'s savestate (%s) and a BizHawk config (set "bizhawk_config" with  python bksetup.py). For the two built-in spots put your own preledge.State and cfg.json in %s, or add the place as your own spot.' % (C.spot_state(spot) or 'not set', C.R0(spot)))
    import cfgfix
    O = J(C.CUP, 'moves-' + spot); os.makedirs(O, exist_ok=True); lst = 'listgui.txt'; open(J(O, lst), 'w').write(combo.replace('_', ' ') + '\n')
    cfg = J(O, 'cfggui.json'); shutil.copy(C.spot_cfg(spot), cfg); cfgfix.unique_saveram(cfg)
    log('new move list: running it in BizHawk to see where he ends (%s)' % C.combo_words(combo)); t = time.time()
    bizhawk('bk_ledge_moves.lua', cfg, dict(LM_OUT=fwd(O) + '/', LM_LIST=lst, LM_START=fwd(C.spot_state(spot))), 1200)
    row = None; rf = J(O, 'result-listguitxt.csv')
    if os.path.exists(rf):
        for l in open(rf):
            t_ = l.strip().split(',')
            if t_ and t_[0] == combo and len(t_) >= 12: row = t_
    if not row: raise RuntimeError('the move test gave no result (%s)' % (open(J(O, 'done-listguitxt.txt')).read().strip() if os.path.exists(J(O, 'done-listguitxt.txt')) else 'no done file'))
    log('ends at x %.2f, y %.2f, z %.2f, facing %.2f, state %s (%.0f s)' % (float(row[1]), float(row[2]), float(row[3]), float(row[4]), row[5], time.time() - t))
    if row[5] != '1': raise RuntimeError('this move list does not end standing on the ledge (state %s: he falls in the water), so there is nothing to search' % row[5])
    if not os.path.exists(si['state']): raise RuntimeError('missing savestate ' + si['state'])
def ensure_start(spot, combo, ver='PAL'):
    """The simulator's start file (the state after the Talon Trot entry). A typed spot: made by the ledge-move simulator, per game version.
    A savestate spot: made once per start from a short BizHawk trace."""
    reg = C.reg_load(); si = C.start_info(spot, combo, reg, ver)
    if os.path.exists(si['csv']) and si['wait1'] is not None: return si
    if si.get('typed'):
        e = C.spots_load()[spot]; os.makedirs(C.START, exist_ok=True)
        r = subprocess.run([NODE, C.LEDGE, ver.lower(), J(C.START, 'cup134.csv'), si['csv']] + [repr(float(x)) for x in e['pos'] + [e['facing'], e['cam']]] + [combo], capture_output=True, text=True, timeout=300, creationflags=NOWIN)
        try: q = json.loads(r.stdout.strip().splitlines()[-1])
        except Exception: raise RuntimeError('the move simulator failed: ' + (r.stderr or r.stdout)[-300:])
        if not os.path.exists(si['csv']): raise RuntimeError('with these moves he does not end standing on the ledge in Talon Trot (%s: ends at %.2f, %.2f, %.2f, state 0x%X), so there is nothing to search' % (C.combo_words(combo), q['x'], q['y'], q['z'], q['state']))
        log('start made in the simulator (%s): after the moves he stands at %.3f, %.3f, %.3f facing %.3f' % (ver, q['x'], q['y'], q['z'], q['facing'])); return si
    ensure_state(spot, combo, si)
    import cfgfix
    O = J(C.CUP, 'simtrace', si['csvname']); os.makedirs(O, exist_ok=True); open(J(O, 'list0.txt'), 'w').write('N 0 U\n'); cfg = J(O, 'cfg0.json'); shutil.copy(C.spot_cfg(spot), cfg); cfgfix.unique_saveram(cfg)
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
def top_rows(name, n=5, ver='PAL'):
    f = J(WV(ver), name, 'rank-mp2.txt')
    return [l.strip()[:170] for l in open(f) if re.match(r'^\d+/\d+ rel', l)][:n] if os.path.exists(f) else []
def WV(ver): return J(C.WORK, 'ntsc') if ver == 'NTSC' else C.WORK
def gpu_stage(O, name, fast, ver='PAL'):
    """Stops folder O -> GPU search -> <work>\\<name>\\rank-mp1/2/3.txt (work\\ for PAL, work\\ntsc\\ for NTSC)."""
    if C.LEGACY:
        if ver != 'PAL': raise RuntimeError('NTSC searches run from the GitHub layout of the tool, not from this work folder')
        import cupgpu6; return cupgpu6.gpu_stage(O, name, log, fast=fast)
    os.environ['WSS_WORK'] = WV(ver); os.environ['WSS_FAST'] = '1' if fast else '0'; v = ver.lower()
    import wss
    if not os.path.exists(J(wss.GPU, 'swim76_%s.exe' % v)): raise RuntimeError('the GPU search program is not built yet: run  python wss640\\wss.py build %s  (needs an NVIDIA GPU, CUDA and Visual Studio)' % v)
    t = time.time(); n = wss.gpu_stage(v, O, name)
    for mp in (1, 2, 3):
        if os.path.isdir(J(WV(ver), 'exits', name)): wss.rank(v, name, mp)
    log('GPU + ranking done %s: %d searches, %.0f s' % (name, n, time.time() - t)); return n
def search(job):
    ver = job.get('version', 'PAL'); SIMV = C.SIM if (ver == 'PAL' or C.LEGACY) else J(C.H, 'sim', 'ntsc'); CUPV = C.CUP if ver == 'PAL' else J(C.CUP, 'ntsc')
    if not C.LEGACY and not os.path.exists(J(SIMV, 'data', 'map0x76.gz.wasm')): raise RuntimeError('the room file is missing: run  python wss640\\wss.py fetch  once')
    si = ensure_start(job['spot'], job['combo'], ver); T0 = time.time()
    V = (['N 0 %s' % sk for sk in job['sticks']] if job.get('noTwirl') else []) + ['%s %d %s' % (job['twirlDir'], f, sk) for sk in job['sticks'] for f in range(job['twirlFrom'], job['twirlTo'] + 1) if f % 2 == 1]
    log('%d dives per camera set (%s), start %s, tag %s' % (len(V), 'fast' if job['fast'] else 'full', si['csvname'], si['tag'])); G = job['groups']; total = 0
    for i, g in enumerate(G):
        _, cam, rd, words, _ = C.GNAME[g]; prog(i, len(G), 'camera: ' + words); t = time.time()
        O = J(CUPV, ('sim-%s%s' % (si['tag'], g)) if job['fast'] else ('simf-%s-%s' % (job['id'], g))); os.makedirs(O, exist_ok=True)
        vf = J(O, 'vgui-%s.txt' % job['id']); open(vf, 'w').write(''.join(v + '\n' for v in V)); NP = min(16, max(1, len(V) // 4))
        P = [subprocess.Popen([NODE, J(SIMV, 'tools', 'port76', 'cupstops.js'), si['csv'], O, cam, rd, vf, '%d/%d' % (k, NP)], cwd=SIMV, stdout=subprocess.DEVNULL, stderr=open(J(O, 'err%d.txt' % k), 'w'), creationflags=NOWIN) for k in range(NP)]
        for p in P: p.wait()
        err = ''.join(open(J(O, 'err%d.txt' % k)).read()[:300] for k in range(NP)).strip()
        if err: log('simulator message: ' + err[:400])
        nd = sum(1 for v in V if os.path.exists(J(O, 'states-%s.txt' % v.replace(' ', ''))) and os.path.getsize(J(O, 'states-%s.txt' % v.replace(' ', ''))) > 0)
        name = ('wssim-' if job['fast'] else 'wsfull-') + si['tag'] + g
        gpu_stage(O, name, job['fast'], ver)
        rows = top_rows(name, 3, ver); total += len(top_rows(name, 10 ** 6, ver))
        log('%s: %d of %d dives reach the tunnel, %.0f s%s' % (words, nd, len(V), time.time() - t, '' if rows else '; no setup with push 2+'))
        for r in rows: log('    ' + r)
    if ver == 'NTSC': log('NTSC: launches from the stop onward were confirmed on the emulator; the swim from the ledge to the stop uses the same inputs as PAL at NTSC timing and is not confirmed.')
    prog(len(G), len(G), 'done'); log('SEARCH DONE: %d camera sets, %.0f s, %d setups with push 2 or more on every release update (see the Results table)' % (len(G), time.time() - T0, total))
def confirm(job):
    si = ensure_start(job['spot'], job['combo'])
    if not C.LEGACY: return confirm_here(job, si)
    pn = '0' if job['combo'] == '' else '1' if job['combo'] == 'P' else '2' if job['combo'] == 'P_P' else 'm:%s:%s:%d' % (job['combo'], si['code'], si['wait1'] or 0)
    a = [job['spot'], pn] + ['%s:%s' % (i['group'], i['variant']) for i in job['items']]; prog(0, 1, 'BizHawk dumps, then the full GPU search'); log('cupconfirm.py ' + ' '.join(a))
    p = subprocess.Popen([sys.executable, '-u', J(C.H, 'cupconfirm.py')] + a, cwd=C.H, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, creationflags=NOWIN)
    for l in p.stdout: log(l.rstrip()[:300])
    if p.wait(): raise RuntimeError('cupconfirm.py failed (%d)' % p.returncode)
    prog(1, 1, 'done'); log('CHECK DONE (the Results table now shows BizHawk rows for these variants)')
def confirm_here(job, si):
    """GitHub layout: dump the chosen variants in BizHawk (emu\\bk_cup_twdump.lua, one emulator per camera set), then the full GPU search of those dumps."""
    import cfgfix
    st = si['state']; base_cfg = C.spot_cfg(job['spot']) or ''
    if not os.path.exists(st) or not os.path.exists(base_cfg):
        raise RuntimeError('the BizHawk check needs your own files: %s (PAL savestate for this start) and %s (a copy of your BizHawk config.ini)' % (st, base_cfg))
    tag = 'wsconf-' + si['tag']; want = {}
    for i in job['items']:
        m = re.match(r'([LRN])(\d+)(\w+)', i['variant']); want.setdefault(i['group'], []).append('%s %s %s' % m.groups())
    prog(0, 2, 'BizHawk dumps'); P = []; t = time.time(); sinfo = subprocess.STARTUPINFO(); sinfo.dwFlags |= subprocess.STARTF_USESHOWWINDOW; sinfo.wShowWindow = 7
    if not (EMU and os.path.isfile(EMU) and ROM and os.path.isfile(ROM)): raise RuntimeError('this step needs BizHawk and your PAL ROM: run  python bksetup.py  first')
    for g, vs in want.items():
        O = J(C.CUP, 'conf-%s%s' % (si['tag'], g)); os.makedirs(O, exist_ok=True); open(J(O, 'list0.txt'), 'w').write(''.join(v + '\n' for v in vs)); cfg = J(O, 'cfg0.json'); shutil.copy(base_cfg, cfg); cfgfix.unique_saveram(cfg)
        _, cam, rd, _, _ = C.GNAME[g]
        P.append(subprocess.Popen([EMU, '--lua=' + J(C.LUA, 'bk_cup_twdump.lua'), '--config=' + cfg, '--audiosync=false', ROM], startupinfo=sinfo, creationflags=NOWIN,
                                  env=dict(os.environ, CUP_OUT=fwd(O) + '/', CUP_LIST='list0.txt', CUP_P='4', CUP_CAM=cam, CUP_RD=rd, CUP_START=fwd(st), CUP_WAIT1=str(si['wait1'] or 0), CUP_INLOG=fwd(J(C.LUA, 'x-inputlog.txt')))))
    for p in P:
        try: p.wait(timeout=3600)
        except subprocess.TimeoutExpired: p.kill()
    log('BizHawk dumps done, %.0f s' % (time.time() - t)); prog(1, 2, 'full GPU search of the dumps')
    for g in want:
        name = tag + g; gpu_stage(J(C.CUP, 'conf-%s%s' % (si['tag'], g)), name, False)
        for r in top_rows(name, 5): log('    ' + r)
    prog(2, 2, 'done'); log('CHECK DONE (the Results table now shows BizHawk rows for these variants)')
def move(job):
    reg = C.reg_load(); si = C.start_info(job['spot'], job['combo'], reg); prog(0, 1, 'running the moves in BizHawk')
    if os.path.exists(si['state']): log('this move list was already tested (see the Start list)')
    else: ensure_state(job['spot'], job['combo'], si)
    prog(1, 1, 'done'); log('MOVE TEST DONE')
def clip810(job):
    """PAL 810 door: exact-model routes from a start to a clip crack (work/s35/s37wm.exe, meet-in-the-middle). Output work/s35/gui-<id>-hits.txt and -log.txt"""
    W = C.S35; tag = 'gui-' + job['id']; mask = (int(job.get('mask', 63)) | 2) & 8191   # bits 64-2048: lag versions of the moves
    exe = J(W, 's37wm.exe' if mask == 63 else 's37wm-m%d.exe' % mask)
    if mask != 63 and not os.path.exists(exe):   # a build of the search without the moves that were unticked (about a minute, once per choice)
        prog(0, job['dmax'] + 1, 'building the search for this choice of moves'); src = open(J(W, 'build-s37wm.cmd')).read()
        bat = J(W, 'build-s37wm-m%d.cmd' % mask); open(bat, 'w').write(src.replace('-DKWM=50', '-DKWM=50 -DMVMASK=%d' % mask).replace('s37wm.exe', 's37wm-m%d.exe' % mask).replace('build-s37wm.log', 'build-s37wm-m%d.log' % mask))
        subprocess.run(['cmd', '/c', bat], cwd=W, creationflags=NOWIN)
        if not os.path.exists(exe): raise RuntimeError('could not build the search: ' + open(J(W, 'build-s37wm-m%d.log' % mask), errors='replace').read()[-400:])
    if not os.path.exists(exe): raise RuntimeError('missing ' + exe + ' : build it once with build-s37wm.cmd in that folder (needs an NVIDIA GPU, CUDA and Visual Studio)')
    if job['start'] == 'custom':
        anch = tag + '-anchors.txt'; open(J(W, anch), 'w').write('Start %d %d %d %d 0\n' % tuple(job['bits']))
        log('custom start x %.6f z %.6f facing %.6f camera %.6f' % (job['x'], job['z'], job['facing'], job['cam']))
    else: anch = 'anchors_%s.txt' % job['start']
    tg = {'verified': 'targets.txt', 'redline': 'targets_redline.txt', 'every': 'targets_every.txt'}[job['targets']]; secs = job['minutes'] * 60; t = time.time()
    log(os.path.basename(exe) + ' search %s crack-bits-e24-e22.txt %d %d %d %s   (targets %s)' % (anch, job['dmax'], job['rmax'], secs, tag, tg)); lf = J(W, tag + '-log.txt')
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
def searchn(job):
    """NTSC water launch search (wss640\\wss.py run ntsc): stops simulator -> swim76_ntsc.exe -> rankings in work\\ntsc<spot>-<set>."""
    H = J(C.BKUNI, 'wss640'); exe = J(H, 'gpu', 'swim76_ntsc.exe')
    if not os.path.exists(J(H, 'sim', 'ntsc', 'data', 'map0x76.gz.wasm')): raise RuntimeError('the room file is missing: run  python wss640\\wss.py fetch  once')
    if not os.path.exists(exe): raise RuntimeError('the NTSC search program is not built yet: run  python wss640\\wss.py build ntsc')
    G = job['sets']; prog(0, len(G), 'starting')
    p = subprocess.Popen([sys.executable, '-u', J(H, 'wss.py'), 'run', 'ntsc', job['spot']] + G + ['--fast' if job['fast'] else '--full'], cwd=H, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, creationflags=NOWIN,
                         env=dict(os.environ, WSS_WORK=C.WORK, WSS_NODE=NODE)); n = 0
    for l in p.stdout:
        log(l.rstrip()[:300])
        if 'stop files' in l or 'already done' in l: n += 1; prog(min(n, len(G)), len(G), 'camera sets done: %d of %d' % (n, len(G)))
    if p.wait(): raise RuntimeError('wss.py failed (%d)' % p.returncode)
    prog(len(G), len(G), 'done'); log('NTSC SEARCH DONE. These are launches from the stop onward; the swim to the stop is not confirmed on NTSC.')
def state810_saved():
    try: p = open(J(C.GUI, 'state810.txt')).read().strip(); return p if os.path.isfile(p) else ''
    except OSError: return ''
def clip810n(job):
    """NTSC 810 door: routes from a start to one of the lag punch-cancel clip spots (ntsc810: route810d search + exact-camera replay). Output ntsc810\\scan\\camf-gui<id>-b<N>.txt"""
    W = J(C.BKUNI, 'ntsc810', 'scan'); RUN = J(C.BKUNI, 'ntsc810', 'run'); tag = 'gui' + job['id'].replace('-', '')
    st = '%r %r %r' % (job['x'], job['z'], job['facing']) + (' %r' % job['y'] if job.get('y') is not None else '')
    rom = (C._conf().get('NTSC') or {}).get('rom') or ''; state = job.get('state') or (C._conf().get('NTSC') or {}).get('state810') or state810_saved() or J(W, 'c810-start.State')
    if job.get('state') == 'none': state = 'none'   # no savestate: the built-in 810 room camera (ntsc810/scan/camsim.js), camera values typed in
    if state != 'none' and not os.path.isfile(rom): raise RuntimeError('your NTSC 1.0 ROM is not set: run  python bksetup.py (or tick "No savestate")')
    if state != 'none' and not os.path.isfile(state): raise RuntimeError('this search needs an NTSC 1.0 savestate standing anywhere in the 810 note door room (it supplies the room\'s camera and objects). On the 810 tab pick one from "Savestates found on this PC" or type its path. Not found: ' + state)
    if state != 'none':
        try: open(J(C.GUI, 'state810.txt'), 'w').write(state)   # remembered for the next search
        except OSError: pass
    def sh(cmd, cwd, env=None, t=7200):
        r = subprocess.run(cmd, cwd=cwd, capture_output=True, text=True, creationflags=NOWIN, env=dict(os.environ, **(env or {})), timeout=t)
        if r.returncode: raise RuntimeError('%s failed: %s' % (os.path.basename(str(cmd[1])), (r.stderr or r.stdout)[-400:]))
        return r.stdout
    prog(0, 5, 'room file'); sh([NODE, J(C.BKUNI, 'getroom.js'), '0x93'], C.BKUNI)
    env = dict(C810_START=st, C810_NOFP='1', C810_STATE=state, C810_ROM=rom); prog(1, 5, 'camera at the start')
    if job.get('cam') is not None: env['C810_CAMSET'] = repr(job['cam'])
    if job.get('camvals'): env['C810_CAMVALS'] = ' '.join(repr(float(v)) for v in job['camvals'])   # camera x y z [pitch yaw] (no savestate)
    if job.get('two'): env['C810_TWO'] = '1'   # two moves (barge + barge) before the punch cancels: for starts far from the door
    if job.get('maxTwirl') is not None: env['MAXT'] = str(job['maxTwirl'])
    env['C810_ALLOWCT'] = '1' if job.get('crouch', True) else '0'
    env['LAGC'] = '1' if job.get('lag', True) else '0'
    env['TWL'] = '1' if job.get('twirlLag') else '0'   # also twirls made in lag (4.5 degrees an update)
    env['C810_FIRST'] = ','.join(job.get('first', ['punch_lag', 'punch_nolag', 'barge_lag', 'barge_nolag']))   # only the first moves asked for (moves810.js)
    job['state'] = state   # the savestate (or 'none') actually used: the PDF sheet and the replay use the same
    json.dump(job, open(J(W, tag + '-meta.json'), 'w'))
    o = sh([NODE, 'startdoor.js', tag + '-door.txt'], W, env); m = re.search(r'cam yaw (\S+) (\d+)', o)
    if not m: raise RuntimeError('could not settle the camera at this start: ' + o[-300:])
    env['C810_CAMBITS'] = m.group(2); log('start %s, camera %s %s%s' % (st, 'set to' if job.get('cam') is not None else 'settles at', m.group(1), ' (no savestate: the built-in 810 camera)' if state == 'none' else ''))
    prog(2, 5, 'first moves'); sh([NODE, 'firstmove.js', tag + '-starts0.txt', '30'], W, env)
    FM = job.get('first', ['punch_lag', 'punch_nolag', 'barge_lag', 'barge_nolag'])   # first moves allowed (firstmove.js names end with one of these)
    keep = [l for l in open(J(W, tag + '-starts0.txt')) if l.strip() and any(l.split()[5].endswith(f) for f in FM)]
    open(J(W, tag + '-starts.txt'), 'w').write(''.join(keep))
    if keep:   # the exact camera of every start: one replay each, split over the CPU's cores (2026-12-01: two-move openings give thousands)
        P = max(1, min(16, (os.cpu_count() or 4) - 1, (len(keep) + 49) // 50)); procs = []; log('%d starts: the exact camera for each, on %d processes' % (len(keep), P))
        for k in range(P):
            open(J(W, '%s-starts-p%d.txt' % (tag, k)), 'w').write(''.join(keep[k::P]))
            procs.append(subprocess.Popen([NODE, 'startscam.js', '%s-starts-p%d.txt' % (tag, k), '%s-startscam-p%d.txt' % (tag, k)], cwd=W, env=dict(os.environ, **env), creationflags=NOWIN, stdout=subprocess.DEVNULL, stderr=subprocess.PIPE, text=True))
        errs = [p.communicate()[1] for p in procs]
        if any(p.returncode for p in procs): raise RuntimeError('startscam.js failed: ' + ' '.join(e[-300:] for e in errs if e))
        with open(J(W, tag + '-startscam.txt'), 'w') as o:
            for k in range(P): o.write(open(J(W, '%s-startscam-p%d.txt' % (tag, k))).read())
    else: open(J(W, tag + '-startscam.txt'), 'w').close()
    with open(J(W, tag + '-door.txt')) as f0: door = f0.read()
    if float(door.split()[4]) <= 30: open(J(W, tag + '-startscam.txt'), 'a').write(door)   # the start itself is a candidate only when it is already at the clip stretch (from far away the search explodes)
    n = sum(1 for l in open(J(W, tag + '-startscam.txt')) if l.strip()); log('%d starting points for the search (the start itself + first moves that end near the clip stretch)' % n)
    prog(3, 5, 'route search, %d to %d moves' % (job['bmin'], job['bmax']))
    p = subprocess.Popen([sys.executable, '-u', 'c810startx.py', tag, tag + '-startscam.txt', st, str(job['bmin']), str(job['bmax'])], cwd=RUN, stdout=subprocess.PIPE, stderr=subprocess.STDOUT, text=True, creationflags=NOWIN, env=dict(os.environ, **env))
    for l in p.stdout: log(l.rstrip()[:300])
    if p.wait(): raise RuntimeError('the route search failed (%d)' % p.returncode)
    f = J(W, 'camf-%s-b%d.txt' % (tag, job['bmax'])); n = sum(1 for l in open(f) if l.startswith('CLIP')) if os.path.exists(f) else 0
    prog(5, 5, 'done'); log('810 NTSC SEARCH DONE: %d route%s confirmed by the full simulator (see the 810 tab). Lag is assumed, not measured: confirm on the emulator, then on a console.' % (n, '' if n == 1 else 's'))
if __name__ == '__main__':
    job = json.load(open(sys.argv[1], encoding='utf-8'))
    try: {'search': search, 'confirm': confirm, 'move': move, 'clip810': clip810, 'clip810n': clip810n, 'searchn': searchn}[job['type']](job)
    except Exception as e:
        import traceback; log('JOB FAILED: %s' % e); traceback.print_exc(); sys.exit(1)
