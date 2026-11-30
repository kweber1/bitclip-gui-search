# run_h260.py -- Claude 2026-11-21: the 260 lag hunt on the PC with the lag model (BizHawk + lag\lagserver.js model 2), no console.
# Same styles as the console hunt (mods\sc64-crack-brute\sc64_pal260_hunt.py: pile fpd pilefp fegg zpile pausej idle mix ...).
# Each try: the 260 spot-1 savestate (Banjo on the exact origin, facing 0.5), the action, the origin written again (DIAGNOSTIC, as the console
# agent does), 2 updates, B 2 VI, A held J VI. The emulator plays with the console's lag frames from the model (run_lag.py), in both sound phases,
# so a lag frame the model predicts on the right update makes Banjo clip in the emulator too.
#   python run_h260.py WORKERS FAMILIES [--facings 0] [--phases 0,1] [--hold 7] [--tag NAME] [--only a,b]
#   -> check\out\h260\<tag>.csv (one row per try) + check\out\h260-<style>-f<f>-p<ph>.lag.csv (per frame)
import os, sys, json, struct, subprocess, threading, queue, time, csv, argparse
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); O = os.path.join(H, 'out'); IN = os.path.join(H, 'inputs', 'h260')
SB = os.path.join(B, '..', 'mods', 'sc64-crack-brute'); sys.path.insert(0, SB)
import sc64_pal260_hunt as HU
f2h = lambda v: '%08X' % struct.unpack('>I', struct.pack('>f', v))[0]
h2f = lambda s: struct.unpack('>f', struct.pack('>I', int(s, 16)))[0]
ORIG = json.load(open(os.path.join(SB, 'sc64-pal260-hunt', 'origins.json')))
SPOT1 = (3391.24951, 1250.0, 252.128098)
ITEMS = '37CD70=1FFFFF,37CD74=1FFF,386944=64,38694C=64,386950=14,386960=5'
SETTLE, PRE = 60, 4
BTN = [(0x8000, 'A'), (0x4000, 'B'), (0x2000, 'Z'), (0x1000, 'Start'), (8, 'Cu'), (4, 'Cd'), (2, 'Cl'), (1, 'Cr'), (0x10, 'R')]


def sb(v): return v - 256 if v > 127 else v


SPOT = None   # --spot X,Z: stand there instead of the 260 spot-1 origin (other rooms, e.g. the 765 door)


def place(facing):
    x, z = SPOT if SPOT else ORIG.get('1_%d' % facing, ORIG['1_0'])
    w = []
    for c in (0x37CF70, 0x37CF80, 0x37CBF8, 0x37CBE8): w += ['%X=%s' % (c, f2h(x)), '%X=%s' % (c + 8, f2h(z))]
    w += ['37D060=%s' % f2h(facing + 0.5), '37D064=%s' % f2h(facing + 0.5)]
    return ','.join(w)


def inputs(st, J):
    act = st['act']; bf = SETTLE + act + PRE; end = bf + st['runmax']
    lines = []
    for fr in range(end):
        t = fr - SETTLE; m = 0
        if t >= 0:
            for s0, ln, v in st['segs']:
                if s0 <= t < s0 + ln: m |= v
        if bf <= fr < bf + 2: m |= 0x4000
        if bf + 2 <= fr < bf + 2 + J: m |= 0x8000
        names = [n for b, n in BTN if m & b]
        sx, sy = sb((m >> 24) & 0xFF), sb((m >> 16) & 0xFF)
        lines.append('1 %s %d %d' % ('+'.join(names) or '-', sx, sy))
    return lines, bf


def analyse(csvp, bf):
    rows = list(csv.DictReader(open(csvp)))
    if not rows: return None
    longs, gt0, edges, ys, held = [], None, [], [], []; floor = [1250.0]
    for r in rows:
        fr = int(r['frame']); g = int(r['gt'])
        if gt0 is not None and g != gt0 and int(r['dtvi']) >= 3: longs.append(fr - bf)
        gt0 = g
        y = h2f(r['y']); rel = fr - bf
        if rel == 0: floor[0] = y
        if rel >= 0: ys.append(y)
        if 0 <= rel and floor[0] - 115 < y < floor[0] - 20: held.append(rel)
    # model slack to a lag frame, as the console's frame log measures it: deadline phi(prev) + 40 ms vs max(cpu, phi(prev) + draw)
    nfr = {}
    for r in rows:
        k = int(r['n'])
        if k not in nfr: nfr[k] = int(r['frame'])
    fj = os.path.join(os.path.dirname(csvp), 'lag-' + os.path.basename(csvp)[:-len('.lag.csv')], 'frames.jsonl')
    sl = []
    if os.path.exists(fj):
        phi = 20.0
        for l in open(fj):
            try: q = json.loads(l)
            except Exception: continue
            if 'err' in q or not q.get('draw'): continue
            s_ = phi + 40.12 - max(q['cpu'], phi + q['draw']); phi = q.get('phi', phi)
            if q['n'] in nfr: sl.append((round(s_, 2), nfr[q['n']] - bf, q['cpu'], q['draw']))
    sw = [x for x in sl if WIN0 <= x[1] <= WIN1]; sp = [x for x in sl if -80 <= x[1] < WIN0]
    edges = [(x[0], x[1]) for x in sw]
    post = [v for v in longs if v >= 0]
    clip = sum(1 for y in ys[-20:] if y < floor[0] - 115) >= 10
    me = min(edges) if edges else (None, None)
    return dict(longs=' '.join(map(str, longs)), first_long=post[0] if post else '', inwin=' '.join(str(v) for v in post if 42 <= v <= 48),
                held=('%d-%d' % (held[0], held[-1])) if held else '', jumped=int(max(ys) > floor[0] + 60) if ys else 0, clip=int(clip),
                edge_win=('%.2f' % me[0]) if me[0] is not None else '', edge_vi=me[1] if me[1] is not None else '',
                slack_pre=('%.2f' % min(sp)[0]) if sp else '', cpu_win=('%.1f' % max(x[2] for x in sw)) if sw else '', draw_win=('%.1f' % max(x[3] for x in sw)) if sw else '', miny='%.1f' % min(ys) if ys else '')


WIN0, WIN1 = 26, 60


def main():
    ap = argparse.ArgumentParser(); ap.add_argument('workers', type=int); ap.add_argument('families')
    ap.add_argument('--facings', default='0'); ap.add_argument('--phases', default='0,1'); ap.add_argument('--hold', type=int, default=7)
    ap.add_argument('--tag', default='h260'); ap.add_argument('--only'); ap.add_argument('--state', default=os.path.join(B, 'states', 'h260-s1.State'))
    ap.add_argument('--after', help='wait for runner\\out\\bg-NAME.done first (another batch)')
    ap.add_argument('--spot', help='X,Z to stand on (default: the 260 spot-1 origin)')
    a = ap.parse_args()
    global SPOT
    if a.spot: SPOT = tuple(float(v) for v in a.spot.split(','))
    if a.after:
        dn = os.path.join(SB, 'runner', 'out', 'bg-%s.done' % a.after)
        while not os.path.exists(dn): time.sleep(60)
    os.makedirs(IN, exist_ok=True); os.makedirs(os.path.join(O, 'h260'), exist_ok=True)
    styles = {}
    for fam in a.families.split(','):
        for k, v in HU.family(fam).items(): styles[k] = dict(v, family=fam)
    if a.only: styles = {k: v for k, v in styles.items() if k in a.only.split(',')}
    res_p = os.path.join(O, 'h260', a.tag + '.csv'); have = set()
    if os.path.exists(res_p): have = {(r['style'], r['facing'], r['phase']) for r in csv.DictReader(open(res_p))}
    jobs = []
    for name, st in styles.items():
        for f in [int(x) for x in a.facings.split(',')]:
            if 'facing' in st and int(st['facing']) != f: continue     # styles made for one facing
            for ph in [int(x) for x in a.phases.split(',')]:
                if (name, str(f), str(ph)) in have: continue
                jobs.append((name, st, f, ph))
    print('%d emulator tries (%d styles), %d at a time' % (len(jobs), len(styles), a.workers), flush=True)
    cols = ['time', 'family', 'style', 'facing', 'phase', 'hold', 'act', 'b_frame', 'jumped', 'held', 'clip', 'miny', 'longs', 'first_long', 'inwin', 'edge_win', 'edge_vi', 'slack_pre', 'cpu_win', 'draw_win', 'run']
    new = not os.path.exists(res_p); fo = open(res_p, 'a', newline=''); wr = csv.DictWriter(fo, cols)
    if new: wr.writeheader(); fo.flush()
    q = queue.Queue(); [q.put(j) for j in jobs]; lock = threading.Lock(); done = [0]; t0 = time.time()
    def work():
        while True:
            try: name, st, f, ph = q.get_nowait()
            except queue.Empty: return
            lines, bf = inputs(st, 2 * a.hold)
            ip = os.path.join(IN, '%s.txt' % name); open(ip, 'w').write('\n'.join(lines) + '\n')
            run = '%s-%s-f%d-p%d' % ('h260' if a.tag.startswith('h260') else a.tag, name, f, ph)   # other rooms get their own run names
            env = dict(os.environ, LAG_SET=ITEMS + ',' + place(f), CK_SETAT='%d:%s' % (SETTLE + st['act'], place(f)), LAG_DUMP='0')
            r = subprocess.run([sys.executable, os.path.join(H, 'run_lag.py'), run, a.state, ip] + (['flip'] if ph else []), env=env, capture_output=True, text=True, creationflags=0x08000000)
            res = analyse(os.path.join(O, run + '.lag.csv'), bf) if os.path.exists(os.path.join(O, run + '.lag.csv')) else None
            row = dict(time=time.strftime('%H:%M:%S'), family=st['family'], style=name, facing=f, phase=ph, hold=a.hold, act=st['act'], b_frame=bf, run=(r.stdout.strip().split('\n') or [''])[0][:80])
            if res: row.update(res)
            with lock:
                wr.writerow(row); fo.flush(); done[0] += 1
                print('%4d/%d %.0f s %-28s f%d p%d: jump %s held %s%s longs %s%s edge %s@%s' % (done[0], len(jobs), time.time() - t0, name, f, ph, row.get('jumped', '?'), row.get('held', '') or '-',
                      ' CLIP' if row.get('clip') else '', row.get('longs', '') or '-', ' IN WINDOW' if row.get('inwin') else '', row.get('edge_win', ''), row.get('edge_vi', '')), flush=True)
    ts = [threading.Thread(target=work) for _ in range(a.workers)]; [t.start() for t in ts]; [t.join() for t in ts]
    rows = [r for r in csv.DictReader(open(res_p)) if r.get('edge_win')]
    rows.sort(key=lambda r: float(r['edge_win']))
    print('closest (model slack to a lag frame in B+%d..%d, ms; console base ~22-27):' % (WIN0, WIN1))
    for r in rows[:20]: print('  %6s @%-3s %-28s f%s p%s longs %s%s' % (r['edge_win'], r['edge_vi'], r['style'], r['facing'], r['phase'], r['longs'] or '-', ' CLIP' if r['clip'] == '1' else ''))
    print('H260 DONE %.0f s' % (time.time() - t0), flush=True)


if __name__ == '__main__':
    main()
