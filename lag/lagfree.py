# lagfree.py -- Claude 2026-11-21: the PAL lag model without the emulator.
# Each action block is recorded once (BizHawk + lag model 2, or the console's frame log) as the extra CPU and drawing time it adds to every frame,
# measured from the block's start. A sequence of blocks + the punch cancel is then just the sum of those costs on top of the room's steady frame,
# run through the console's frame pacer (lag\pacer.js, ported below). That gives the lag pattern of any timing in microseconds, no emulator;
# the patterns go into the GPU punch-cancel search (census-v2 bkpc.exe pcancel2) for every crack spot.
#   python lagfree.py check  [TAG]          does the sum predict runs it was not built from (same block, other wait before B)?
#   python lagfree.py search [TAG] [OUT]    every recorded block x every B delay 0..150 VI, both sound phases -> OUT.json (patterns) + summary
# Runs come from check\out\h260\<TAG>.csv (run_h260.py) and check\out\lag-<run>\frames.jsonl.
import os, sys, json, csv, math, collections
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); O = os.path.join(B, 'check', 'out')
VI, LATE = 20.0, 0.12
SETTLE, PRE = 60, 4


def pacer(seq, T=2):
    """seq: [(cpu, draw)] per frame -> [(dt, slack)]; slack = ms more work that frame could take before it becomes a T+1 frame"""
    phi = VI; out = []
    for cpu, draw in seq:
        span = max(cpu, phi + draw, phi + VI * (T - 1)); over = span - phi - LATE
        k = max(T - 1, math.floor(max(over, 0) / VI + 1e-9)); dt = k + 1
        slack = phi + VI * T + LATE - max(cpu, phi + draw)
        ex = max(span - phi, VI * (dt - 1)); nphi = VI - (ex - VI * (dt - 1))
        phi = nphi if 1e-6 < nphi <= VI else VI
        out.append((dt, slack))
    return out


def load(run):
    """-> {vi_from_start: (cpu, draw)} for every frame the model looked at (vi = emulator frame - SETTLE), sound phase from the run name"""
    fj = os.path.join(O, 'lag-' + run, 'frames.jsonl'); lc = os.path.join(O, run + '.lag.csv')
    if not (os.path.exists(fj) and os.path.exists(lc)): return None
    nfr = {}
    for r in csv.DictReader(open(lc)):
        k = int(r['n'])
        if k not in nfr: nfr[k] = int(r['frame'])
    tr = {}
    for l in open(fj):
        try: q = json.loads(l)
        except Exception: continue
        if 'err' in q or not q.get('draw') or q['n'] not in nfr: continue
        tr[nfr[q['n']] - SETTLE] = (q['cpu'], q['draw'])
    return tr


def runs(tag):
    p = os.path.join(O, 'h260', tag + '.csv')
    return [r for r in csv.DictReader(open(p))] if os.path.exists(p) else []


def block_of(style):
    """styles that differ only in the wait before B share one block: pile_n4_w40 -> pile_n4"""
    a = style.split('_')
    return '_'.join(x for x in a if not (x[0] == 'w' and x[1:].isdigit())) if a else style


class Model:
    def __init__(self, tags):
        self.rows = []
        for t in tags: self.rows += runs(t)
        self.tr = {}
        for r in self.rows:
            if r['facing'] != '0': continue
            run = 'h260-%s-f%s-p%s' % (r['style'], r['facing'], r['phase']); t = load(run)
            if t: self.tr[(r['style'], r['phase'])] = (t, int(r['act']), int(r['b_frame']) - SETTLE)
        self.steady, self.pc = {}, {}
        for ph in ('0', '1'):
            base = [v for (s, p), v in self.tr.items() if p == ph and s.startswith('base_')]
            if not base: continue
            pre = [c for t, a, b in base for vi, c in t.items() if vi < b - 4]
            self.steady[ph] = (sorted(x[0] for x in pre)[len(pre) // 2], sorted(x[1] for x in pre)[len(pre) // 2])
            acc = collections.defaultdict(list)
            for t, a, b in base:
                for vi, (c, d) in t.items():
                    if vi >= b - 4: acc[vi - b].append((c - self.steady[ph][0], d - self.steady[ph][1]))
            self.pc[ph] = {k: (sum(x[0] for x in v) / len(v), sum(x[1] for x in v) / len(v)) for k, v in acc.items()}
        self.tmpl = {}
        for (s, ph), (t, a, b) in self.tr.items():
            if s.startswith('base_') or ph not in self.steady: continue
            if 'pause' in s and os.environ.get('LAGFREE_PAUSE') != '1': continue   # a lag frame while paused does not move Banjo: pause blocks can't be summed like the others
            st, pc = self.steady[ph], self.pc[ph]; tm = {}
            for vi, (c, d) in t.items():
                if vi > b + 60: continue      # after the hold the run's own landing (idle-anim reload, eggs underfoot) is tied to ITS B, not to the block: don't carry it
                e = pc.get(vi - b, (0.0, 0.0)) if vi >= b - 4 else (0.0, 0.0)
                tm[vi] = (c - st[0] - e[0], d - st[1] - e[1])
            key = (block_of(s), ph)
            if key not in self.tmpl or b > self.tmpl[key][2]: self.tmpl[key] = (tm, a, b, s)   # keep the run with the latest B (longest clean block)

    def predict(self, block, ph, bvi, runmax=110):
        """frames from the block start to B + runmax with B at bvi VI after the block start -> [(vi, cpu, draw)]"""
        tm, a, b0, src = self.tmpl[(block, ph)]; st, pc = self.steady[ph], self.pc[ph]
        seq = []; vi = 1
        while vi <= bvi + runmax:
            e = tm.get(vi) or tm.get(vi - 1) or tm.get(vi + 1)
            if e is None:     # past the recorded block: its extra cost has died out (or not recorded) -> steady
                e = (0.0, 0.0)
            p = pc.get(vi - bvi, (0.0, 0.0)) if vi >= bvi - 4 else (0.0, 0.0)
            seq.append((vi, st[0] + e[0] + p[0], st[1] + e[1] + p[1]))
            vi += 2
        return seq


def lagpattern(seq, bvi, n=46):
    """pacer over the frames -> long updates (VI after B), the pattern string from the B update (2/3 per update), min slack B+26..60"""
    res = pacer([(c, d) for v, c, d in seq]); longs = []; slack_win = 99.0; shift = 0; pat = []
    for (v, c, d), (dt, sl) in zip(seq, res):
        rel = v + shift - bvi
        if dt >= 3: longs.append(rel); shift += dt - 2
        if 26 <= rel <= 60: slack_win = min(slack_win, sl)
        if rel >= 0 and len(pat) < n: pat.append('3' if dt >= 3 else '2')
    return longs, ''.join(pat).ljust(n, '2'), slack_win


def check(tags):
    M = Model(tags); err = []; done = 0
    print('blocks recorded: %d (from %d runs at facing 0); steady frame %s' % (len(M.tmpl), len(M.tr), {k: tuple(round(x, 2) for x in v) for k, v in M.steady.items()}))
    for (s, ph), (t, a, b) in sorted(M.tr.items()):
        key = (block_of(s), ph)
        if s.startswith('base_') or key not in M.tmpl or M.tmpl[key][3] == s: continue     # only runs the block was NOT built from
        seq = M.predict(key[0], ph, b); pr = {v: (c, d) for v, c, d in seq}
        e = [(pr[v][0] - c, pr[v][1] - d) for v, (c, d) in t.items() if v in pr]
        if not e: continue
        ps = lagpattern(seq, b)[2]
        real = pacer([t[v] for v in sorted(t)]); rs = min(sl for (v, _), (dt, sl) in zip(sorted(t.items()), real) if 26 <= v - b <= 60) if t else None
        ec = [abs(x[0]) for x in e]; ed = [abs(x[1]) for x in e]; done += 1
        err.append((s, ph, sorted(ec)[len(ec) // 2], max(ec), sorted(ed)[len(ed) // 2], max(ed), ps, rs))
    print('%-26s %2s | cpu err med/max | draw err med/max | slack in window predicted / emulator run' % ('run (not used to build)', 'ph'))
    for s, ph, a1, a2, b1, b2, ps, rs in err: print('%-26s %2s | %5.2f %6.2f | %5.2f %6.2f | %6.2f / %6.2f' % (s, ph, a1, a2, b1, b2, ps, rs if rs is not None else -1))
    if err:
        print('over %d runs: median cpu err %.2f ms, draw err %.2f ms, slack err median %.2f ms' % (len(err), sorted(x[2] for x in err)[len(err) // 2], sorted(x[4] for x in err)[len(err) // 2],
              sorted(abs(x[6] - x[7]) for x in err if x[7] is not None)[len(err) // 2]))


def predict_combo(M, parts, ph, bvi, runmax=110):
    """parts: [(block, start VI)] superposed on the steady frame, B at bvi (VI from the first block's start)"""
    st, pc = M.steady[ph], M.pc[ph]; seq = []; vi = 1
    while vi <= bvi + runmax:
        c, d = st
        for blk, t0 in parts:
            tm = M.tmpl[(blk, ph)][0]; e = tm.get(vi - t0) or tm.get(vi - t0 - 1) or tm.get(vi - t0 + 1)
            if e: c += e[0]; d += e[1]
        if vi >= bvi - 4:
            p = pc.get(vi - bvi, (0.0, 0.0)); c += p[0]; d += p[1]
        seq.append((vi, c, d)); vi += 2
    return seq


def search(tags, outp):
    M = Model(tags); pats = {}; best = []; per = {}
    for (blk, ph), (tm, a, b0, src) in sorted(M.tmpl.items()):     # one block, every wait before B 0..150 VI
        for w in range(0, 151):
            bvi = a + PRE + w; seq = M.predict(blk, ph, bvi); longs, pat, sw = lagpattern(seq, bvi)
            pats.setdefault(pat, []).append(('%s w%d' % (blk, w), ph)); best.append((sw, blk, ph, w, longs))
            per[blk] = min(per.get(blk, 99), sw)
    top = sorted(per, key=per.get)[:15]; npair = 0
    for A in top:                                                   # two blocks one after the other (the closest 15), then the punch cancel
        for Bk in top:
            for ph in ('0', '1'):
                if (A, ph) not in M.tmpl or (Bk, ph) not in M.tmpl: continue
                aA, aB = M.tmpl[(A, ph)][1], M.tmpl[(Bk, ph)][1]
                for gap in (16, 30, 60):
                    for w in range(0, 61, 2):
                        bvi = aA + gap + aB + PRE + w; seq = predict_combo(M, [(A, 0), (Bk, aA + gap)], ph, bvi); longs, pat, sw = lagpattern(seq, bvi)
                        pats.setdefault(pat, []).append(('%s +%d %s w%d' % (A, gap, Bk, w), ph)); best.append((sw, A + ' then ' + Bk + ' gap %d' % gap, ph, w, longs)); npair += 1
    best.sort()
    lagp = {p: v for p, v in pats.items() if '3' in p}
    print('%d blocks: %d single sequences + %d two-block sequences -> %d different lag patterns, %d of them with a lag frame' % (len(per), len(best) - npair, npair, len(pats), len(lagp)))
    print('closest to a lag frame on B+26..60 (ms; the plain punch cancel is ~25):')
    for sw, blk, ph, w, longs in best[:25]: print('  %6.2f  %-40s phase %s  wait %3d VI  long updates (VI after B) %s' % (sw, blk, ph, w, longs or '-'))
    with open(outp, 'w') as f:
        for i, (p, who) in enumerate(sorted(lagp.items(), key=lambda kv: -len(kv[1]))): f.write('one m%d 1 %s\n' % (i, p))
    json.dump({p: who[:20] for p, who in lagp.items()}, open(outp + '.who.json', 'w'))
    print('%d lag patterns -> %s (for the GPU search)' % (len(lagp), outp))


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else 'check'
    tags = (sys.argv[2] if len(sys.argv) > 2 else 'h260all,h260test').split(',')
    if cmd == 'check': check(tags)
    else: search(tags, sys.argv[3] if len(sys.argv) > 3 else os.path.join(O, 'h260', 'lagfree-pats.txt'))
