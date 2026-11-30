#!/usr/bin/env python3
"""
Claude 2026-11-20: PAL lag map with the frame itself. As sc64_pal_lagmap.py (rooms from a plan, still views, drawing time from the
v14 frame log), and for every view the frame's display list is copied too (sc64_pal_framegrab.py), so the pixels the RDP went over
are known exactly instead of being modelled.

  python sc64_pal_lagmap2.py PLAN TAG [VIEWS]
    -> sc64-pal-lagmap\\TAG.csv (one row per view), TAG_frames.csv (every frame), TAG\\MAP-VIEW.ramz (the frame)
  Ends in the Statue Room (map 0x71, entry 1, 260 door closed).
"""
import csv, os, sys, time, statistics
import sc64_pal765b as P
import sc64_pal_v3 as V
import sc64_pal_tm14 as T
import sc64_pal_lagmap as M
import sc64_pal_framegrab as G
from sc64_crack_brute import b2f

W = M.W


def measure_view(ag, link, s0, segs, act, grabto):
    n0 = T.head(ag, link); rr = ag.run(M.job(s0['x'], s0['y'], s0['z'], s0['yaw'], segs, act), timeout=60 + act // 25); n1 = T.head(ag, link)
    if not rr or rr['status'] != 1: return 'status %s' % (rr and rr['status'])
    s = M.state(ag, link); fr = T.analyse(T.ring_range(ag, link, max(n0, n1 - 400), n1))
    z, gi = G.grab(ag, link)
    # the RDP's own counters (DPC_CLOCK, BUF_BUSY, PIPE_BUSY, TMEM_BUSY at 0xA4100010, 24 bits at 62.5 MHz): read several times a few frames apart;
    # busy / clock between two reads = the share of time the RDP's command buffer was busy / textures were loading. Read-only.
    dpc = []
    for _ in range(10):
        t = time.time(); w = V.peek(ag, link, 0xA4100010, 4)
        if w and len(w) == 4: dpc.append((t, [x & 0xFFFFFF for x in w]))
    buf = pipe = tmem = clk = 0
    for (t0, a), (t1, b) in zip(dpc, dpc[1:]):
        d = [(y - x) & 0xFFFFFF for x, y in zip(a, b)]
        if t1 - t0 < 0.24 and abs(d[0] / 62.5e6 - (t1 - t0)) < 0.06 and d[0] > 0: clk += d[0]; buf += d[1]; pipe += d[2]; tmem += d[3]
    gi = dict(gi) if isinstance(gi, dict) else {'why': gi}; gi.update(dpc_clk=clk, dpc_buf=buf, dpc_pipe=pipe, dpc_tmem=tmem)
    if z is not None: open(grabto, 'wb').write(z)
    for _ in range(3):                                   # leave first person before the next placement
        sx = M.state(ag, link) if (s and s['fp']) else None
        if not sx or not sx['fp']: break
        ag.run(M.job(s0['x'], s0['y'], s0['z'], s0['yaw'], [(10, 3, M.CU)], 50), timeout=30)
    if not fr or not s: return 'no frames'
    ve = fr[-1]['vi']; st = [q for q in fr if ve - 14 - W < q['vi'] <= ve - 14]
    if len(st) < 10: return 'only %d still frames' % len(st)
    return s, st, gi


def main():
    plan, tag = sys.argv[1], sys.argv[2]
    VW = M.views(); names = sys.argv[3].split(',') if len(sys.argv) > 3 else ['def', 'cr2', 'z1'] + [k for k in VW if k.startswith('fp')]
    rooms = [l.split('#')[0].split() for l in open(os.path.join(M.HERE, plan)) if l.split('#')[0].strip()]
    link, ag, r = T.connect(); print('agent v%d map %02X mode %d' % (r['version'], r['map'], r['mode']), flush=True)
    T.head(ag, link); fd = os.path.join(M.OUT, tag); os.makedirs(fd, exist_ok=True)
    p1 = os.path.join(M.OUT, tag + '.csv'); new = not os.path.exists(p1); f1 = open(p1, 'a', newline=''); w1 = csv.writer(f1)
    p2 = os.path.join(M.OUT, tag + '_frames.csv'); new2 = not os.path.exists(p2); f2 = open(p2, 'a', newline=''); w2 = csv.writer(f2)
    FK = ['k', 'vi', 'timer', 'dt', 'period_ms', 'cpu_ms', 'rdp_ms', 'ready_ms', 'phi_ms']
    if new: w1.writerow(['map', 'exit', 'view', 'x', 'y', 'z', 'yaw', 'state', 'fp', 'cam_x', 'cam_y', 'cam_z', 'cam_pitch', 'cam_yaw', 'frames', 'draw_med', 'draw_p10', 'draw_p90',
                         'draw_max', 'cpu_med', 'cpu_max', 'phi_med', 'lag', 'rdp0', 'frame_file', 'pages', 'steady', 'dpc_clk', 'dpc_buf', 'dpc_pipe', 'dpc_tmem'])
    if new2: w2.writerow(['map', 'exit', 'view'] + FK)
    t00 = time.time()
    for rm in rooms:
        mp, ex = int(rm[0], 16), int(rm[1])
        rr = ag.run([P.JOB_MAGIC, P.K_ROOM, 0, ex, mp, 0x3C if mp == 0x71 else 0], timeout=100)
        if not rr or rr['status'] != 1: print('map %02X exit %d: warp status %s, skipped' % (mp, ex, rr and rr['status']), flush=True); continue
        time.sleep(2.5); s0 = M.state(ag, link)
        if not s0 or s0['map'] != mp: print('map %02X: not there after the warp, skipped' % mp, flush=True); continue
        if len(rm) >= 6: s0['x'], s0['y'], s0['z'], s0['yaw'] = float(rm[2]), float(rm[3]), float(rm[4]), float(rm[5])      # a spot of my own instead of the way in
        print('map %02X exit %d: Banjo at %.1f %.1f %.1f facing %.1f (%.0f s)' % (mp, ex, s0['x'], s0['y'], s0['z'], s0['yaw'], time.time() - t00), flush=True)
        for nm in names:
            segs, act = VW[nm]; fn = '%02X-%d-%s%s.ramz' % (mp, ex, nm, ('-' + rm[6]) if len(rm) >= 7 else '')
            res = measure_view(ag, link, s0, segs, act, os.path.join(fd, fn))
            if isinstance(res, str): print('  %-6s %s' % (nm, res), flush=True); continue
            s, st, gi = res
            for q in st: w2.writerow(['%02X' % mp, ex, nm] + [q.get(k, '') for k in FK])
            ok = [q for q in st if q['rdp_ms'] > 0]; dr = sorted(q['rdp_ms'] - q['phi_ms'] for q in ok) or [0.0]; cp = sorted(q['cpu_ms'] for q in st); pc = lambda a, f: a[int(f * (len(a) - 1))]
            vp = s['vp']; cam = [b2f(v) for v in vp[4:7]] + [b2f(v) for v in vp[8:11]]
            w1.writerow(['%02X' % mp, ex, nm, '%.3f' % s['x'], '%.3f' % s['y'], '%.3f' % s['z'], '%.3f' % s['yaw'], '%X' % s['state'], s['fp']] + ['%.3f' % v for v in cam[:5]] +
                        [len(st), '%.2f' % statistics.median(dr), '%.2f' % pc(dr, 0.1), '%.2f' % pc(dr, 0.9), '%.2f' % dr[-1], '%.2f' % statistics.median(cp), '%.2f' % cp[-1],
                         '%.2f' % statistics.median(q['phi_ms'] for q in st), sum(q['dt'] >= 3 for q in st), len(st) - len(ok), fn, gi.get('pages', 0), gi.get('steady', 0), gi.get('dpc_clk', 0), gi.get('dpc_buf', 0), gi.get('dpc_pipe', 0), gi.get('dpc_tmem', 0)])
            f1.flush(); f2.flush()
            print('  %-6s cam %8.1f %7.1f %8.1f pitch %6.1f yaw %6.1f | draw med %5.2f max %5.2f | cpu med %5.2f | lag %d | frame: %s' % (
                nm, cam[0], cam[1], cam[2], cam[3], cam[4], statistics.median(dr), dr[-1], statistics.median(cp), sum(q['dt'] >= 3 for q in st), gi), flush=True)
    rr = ag.run([P.JOB_MAGIC, P.K_ROOM, 0, 1, 0x71, 0x3C], timeout=100)
    print('back to the Statue Room: status %s (%.0f s in all)' % (rr and rr['status'], time.time() - t00), flush=True)


if __name__ == '__main__':
    main()
