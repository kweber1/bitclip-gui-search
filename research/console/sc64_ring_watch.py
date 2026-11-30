# Claude 2026-11-23: live lag watch on the real N64 (NTSC agent v25, K_RING free-play ring).
# Reads every game update while you play and writes the same update log the BizHawk HUD writes,
# so the "Banjo lag watch + tools" window shows real console lag.  python sc64_ring_watch.py [seconds]
# Viewer commands handled here: note, tp, warp, loadpos (position state), inf (eggs/red/gold/health/lives/air),
# move / allmoves / nomoves, noclip.
import csv, json, math, os, re, struct, sys, time
from sc64_crack_brute import SC64, Agent, SC64Error, JOB_MAGIC
K_RING, K_PLACE, K_CHEAT, K_SETUP, K_PEEK, K_POKE = 8, 9, 10, 1, 11, 12
F_NOPLACE, F_ANYMAP, F_CAM, F_CAMBLK = 2, 524288, 0x100000, 0x200000
# v26 camera block (US 1.0): camera modules .bss 0x8037D840 (284 words) + player camera mode 0x8037C060 (10 words); staged at 0x80730000
CAM_A, CAM_AN, CAM_B, CAM_BN, CAMSTG = 0x8037D840, 284, 0x8037C060, 10, 0x80730000
CAMDIR = os.path.join(r'E:\banjo\research\ntsc\lagwatch', 'camstates')
INF_BITS = {'eggs': 1, 'red': 2, 'gold': 4, 'health': 8, 'lives': 16, 'air': 32}
ALL_MOVES = (1 << 19) - 1
LW = r'E:\banjo\research\ntsc\lagwatch'
HUD = r'E:\banjo\mods\banjo-debug-hud\banjo-debug-hud-v1.3.0.lua'
COLS = ["wall_time", "emu_vi", "map", "dt_vi", "gap_vi", "lag", "fps", "x", "y", "z", "facing", "moving_yaw", "camera_yaw",
        "camera_x", "camera_y", "camera_z", "state", "state_name", "stick_x", "stick_y", "buttons", "speed_xz", "vy",
        "lag_total", "updates_total", "note"]
STOP = os.path.join(LW, 'ring-stop')


def states():
    try:
        t = open(HUD, encoding='utf-8', errors='replace').read()
        return {int(a, 16): b for a, b in re.findall(r'\[0x([0-9A-Fa-f]+)\]="([^"]+)"', t[t.index('local states'):t.index('local button_bits')])}
    except Exception:
        return {}


def f32(b): return struct.unpack('>f', struct.pack('>I', b))[0]


def main():
    secs = float(sys.argv[1]) if len(sys.argv) > 1 else 6 * 3600
    names = states()
    link = SC64()
    try: link.reset()
    except SC64Error as e: print('warning:', e)
    ag = Agent(link, log=lambda *a: None)
    r = ag.ping()
    if not r or r.get('version', 0) < 25:
        sys.exit('needs the v25 agent on the cart (ping: %s)' % (r and r.get('version')))
    ver = r.get('version', 25)
    def job(kind, flags=0, x=0, y=0, z=0, yaw=0, w3=None, w18=0, timeout=5, cam=None):
        w = [0] * 64; w[0], w[1], w[2], w[3], w[4], w[5], w[6], w[18] = JOB_MAGIC, kind, flags, x, y, z, yaw, w18
        if cam is not None: w[2] |= F_CAM; w[20:25] = cam
        if w3 is not None: w[3] = w3
        w[62] = 1800
        return ag.run(w, timeout=timeout, want_trace=False)
    def fb(v): return struct.unpack('>I', struct.pack('>f', float(v)))[0]
    def peek(a, n):                                    # v26
        w = [0] * 64; w[0], w[1], w[3], w[4] = JOB_MAGIC, K_PEEK, a, n
        r = ag.run(w, timeout=3, want_trace=False)
        if not r or r['status'] != 1: return None
        return list(struct.unpack('>%dI' % n, link.read(SC64.DATA_BUFFER + 0x200, n * 4)))
    def poke(a, words):                                # v26, 56 words per job
        for k in range(0, len(words), 56):
            part = words[k:k + 56]
            w = [0] * 64; w[0], w[1], w[3], w[4] = JOB_MAGIC, K_POKE, a + k * 4, len(part); w[5:5 + len(part)] = part
            r = ag.run(w, timeout=3, want_trace=False)
            if not r or r['status'] != 1: return False
        return True
    def cam_save(nm):
        a = peek(CAM_A, CAM_AN); b = peek(CAM_B, CAM_BN)
        if not a or not b: return False
        os.makedirs(CAMDIR, exist_ok=True)
        json.dump({'console': 'ntsc', 'a': a, 'b': b}, open(os.path.join(CAMDIR, nm + '.json'), 'w'))
        return True
    def cam_stage(nm):                                 # True if the block is staged for F_CAMBLK
        try: d = json.load(open(os.path.join(CAMDIR, nm + '.json')))
        except Exception: return False
        if d.get('console') != 'ntsc' or len(d['a']) != CAM_AN or len(d['b']) != CAM_BN: return False
        return poke(CAMSTG, d['a'] + [0] * (0x470 // 4 - CAM_AN) + d['b'])
    infmask_box = [0]
    def ring(a, n):
        w = [0] * 64; w[0], w[1], w[3], w[4] = JOB_MAGIC, K_RING, a, n
        r = ag.run(w, timeout=3, want_trace=False)
        if not r: return None, None, []
        n, tot, first = r['ntrace'], r['updates'], r['move_n']
        raw = link.read(SC64.DATA_BUFFER + 0x200, n * 48) if n else b''
        return tot, first, [struct.unpack_from('>12I', raw, i * 48) for i in range(n)]
    learned = [0]
    flyst = [0]
    def cheat(set_learned=None, fly=0, grunty=0):
        nonlocal_inf = infmask_box[0]
        w = [0] * 64; w[0], w[1], w[3] = JOB_MAGIC, K_CHEAT, nonlocal_inf
        if set_learned is not None: w[4], w[5] = set_learned & 0xFFFFFFFF, 1
        w[6] = fly                                     # no clip: 1 on, 2 off
        w[8] = grunty                                  # 1 = Grunty taunt now
        r = ag.run(w, timeout=5, want_trace=False)
        if r and r['status'] == 1: learned[0] = r['move_n']; flyst[0] = r['move_vx']
        return r
    cheat()
    tot, _, _ = ring(0, 0)
    nxt = tot
    tag = time.strftime('%Y%m%d-%H%M%S')
    name = 'updates-n64-%s.csv' % tag
    f = open(os.path.join(LW, name), 'w', newline=''); wr = csv.writer(f); wr.writerow(COLS); f.flush()
    open(os.path.join(LW, 'current.txt'), 'w').write(name + '\n')
    cmdp = os.path.join(LW, 'cmd.txt'); last_cmd = 0
    try:
        for line in open(cmdp):
            w = line.split()
            if w and w[0].isdigit(): last_cmd = max(last_cmd, int(w[0]))
    except OSError: pass
    vi = 0; recent = []; nlag = nup = 0; prev = None; notes = 0; msg = 'N64 live: connected (agent v%d)' % ver
    pos = (0, 0, 0); mapb = 0; facing = 0.0; camv = (0, 0, 0, 0, 0); t_end = time.time() + secs; lost = 0
    print('watching', name, 'from update', tot, flush=True)
    while time.time() < t_end and not os.path.exists(STOP):
        tot, first, ents = ring(nxt, 56)
        if tot is None:
            lost += 1; msg = 'N64 not answering (%d)' % lost; time.sleep(0.5)
        else:
            if first is not None and first > nxt and ents:
                msg = 'missed %d updates (read too slow)' % (first - nxt)
            for e in ents:
                i, b1, x, y, z, yaw, cam, pad, cx, cy, cz, cp = e
                dt = b1 & 0xff; st = (b1 >> 8) & 0xff; mapb = (b1 >> 16) & 0xff
                vi += dt; nup += 1; lag = 1 if dt >= 3 else 0; nlag += lag
                recent.append(vi); recent = [v for v in recent if v > vi - 60]
                X, Y, Z = f32(x), f32(y), f32(z)
                if prev and dt:
                    sp = math.hypot(X - prev[0], Z - prev[2]) / (dt / 60.0); vy = (Y - prev[1]) / (dt / 60.0)
                else: sp = vy = 0.0
                prev = (X, Y, Z); pos = prev; facing = f32(yaw)
                camv = (f32(cx), f32(cy), f32(cz), f32(cp), f32(cam))
                sx = (pad >> 8) & 0xff; sy = pad & 0xff
                sx = sx - 256 if sx > 127 else sx; sy = sy - 256 if sy > 127 else sy
                wr.writerow([time.strftime('%H:%M:%S'), vi, '0x%02X' % mapb, dt, dt, lag, len(recent),
                             '%.6f' % X, '%.6f' % Y, '%.6f' % Z, '%.6f' % f32(yaw), '%.6f' % f32(yaw), '%.6f' % f32(cam),
                             '%.6f' % camv[0], '%.6f' % camv[1], '%.6f' % camv[2], '0x%02X' % st, names.get(st, 'Other state'), sx, sy, '0x%04X' % (pad >> 16),
                             '%.1f' % sp, '%.1f' % vy, nlag, nup, ''])
                nxt = i + 1
            if first is not None and not ents and tot is not None and tot > nxt + 1024:
                nxt = tot   # far behind: jump to now
            f.flush()
        # viewer commands: notes work; the rest are BizHawk only
        try:
            for line in open(cmdp):
                w = line.split()
                if not w or not w[0].isdigit() or int(w[0]) <= last_cmd: continue
                last_cmd = int(w[0])
                if w[1:2] == ['note']:
                    notes += 1
                    wr.writerow([time.strftime('%H:%M:%S'), vi, '0x%02X' % mapb, 2, 2, 0, len(recent), '%.6f' % pos[0], '%.6f' % pos[1],
                                 '%.6f' % pos[2], 0, 0, 0, '', '', '', '', '', 0, 0, '', 0, 0, nlag, nup, 'NOTE %d' % notes]); f.flush()
                    msg = 'Note %d written' % notes
                elif w[1:2] == ['inf'] and len(w) >= 4 and w[2] not in INF_BITS:
                    msg = 'Infinite %s: BizHawk only (N64: eggs, red, gold, health)' % w[2]
                elif w[1:2] == ['inf'] and len(w) >= 4 and w[2] in INF_BITS:
                    infmask_box[0] = (infmask_box[0] | INF_BITS[w[2]]) if w[3] == '1' else (infmask_box[0] & ~INF_BITS[w[2]])
                    r = cheat()
                    msg = ('Infinite %s %s' % (w[2], 'ON' if w[3] == '1' else 'OFF')) if r and r['status'] == 1 else 'infinite: no answer'
                elif w[1:2] in (['move'], ['allmoves'], ['nomoves']):
                    cur = learned[0]
                    if w[1] == 'allmoves': new = cur | ALL_MOVES
                    elif w[1] == 'nomoves': new = cur & ~ALL_MOVES
                    else:
                        bit = 1 << int(w[2]); new = (cur | bit) if w[3] == '1' else (cur & ~bit)
                    r = cheat(new)
                    msg = 'Moves updated' if r and r['status'] == 1 else 'moves: no answer'
                elif w[1:2] == ['savecam'] and len(w) >= 3:
                    if ver < 26: msg = 'Camera saved as position only (rail camera needs agent v26 on the cart)'
                    else: msg = 'State saved with the full camera' if cam_save(w[2]) else 'camera save: no answer'
                elif w[1:2] == ['grunty']:
                    r = cheat(grunty=1)
                    msg = 'Grunty taunt requested (plays in Lair rooms)' if r and r['status'] == 1 else 'grunty: no answer'
                elif w[1:2] == ['noclip'] and len(w) >= 3:
                    r = cheat(fly=1 if w[2] == '1' else 2)
                    msg = ('No clip ' + ('ON: walls off, floors stay, no falling below your height' if flyst[0] else 'OFF')) if r and r['status'] == 1 else 'no clip: no answer'
                elif w[1:2] == ['tp'] and len(w) >= 5:
                    r = job(K_PLACE, x=fb(w[2]), y=fb(w[3]), z=fb(w[4]), yaw=fb(w[5] if len(w) > 5 else facing))
                    msg = 'Teleported' if r and r['status'] == 1 else 'teleport failed (%s)' % (r and r['status'])
                elif w[1:2] in (['loadpos'], ['warp']):
                    # loadpos map x y z yaw reload(0/1) | warp map exit
                    if w[1] == 'warp':
                        m, ex = int(w[2]), int(w[3]) if len(w) > 3 else 1
                        msg = 'Warping to %02X...' % m
                        r = job(K_SETUP, F_ANYMAP | F_NOPLACE, w18=(m << 8) | (ex or 1), timeout=40)
                        msg = 'Warped to %02X' % m if r and r['status'] == 1 else 'warp failed (%s)' % (r and r['status'])
                    else:
                        cb = [t[3:] for t in w if t.startswith('cb=')]; w = [t for t in w if not t.startswith('cb=')]
                        m = int(w[2]); x, y, z, yw = (fb(v) for v in w[3:7]); reload = len(w) < 8 or w[7] == '1'
                        cam = [fb(v) for v in w[8:13]] if len(w) >= 13 else None
                        fl = F_CAMBLK if (cb and ver >= 26 and cam_stage(cb[0])) else 0
                        if reload or m != mapb:
                            r = job(K_SETUP, F_ANYMAP | fl, x=x, y=y, z=z, yaw=yw, w18=(m << 8) | 1, timeout=40, cam=cam)
                        else:
                            r = job(K_PLACE, fl, x=x, y=y, z=z, yaw=yw, cam=cam)
                        ok = r and r['status'] == 1
                        msg = ('Position state loaded' + (' with the full camera' if fl else ' (camera position only)')) if ok else 'load failed (%s)' % (r and r['status'])
                    job(3)   # K_END: hand the game back (K_SETUP opens a session)
                    if infmask_box[0]: cheat()
                else:
                    msg = '"%s" only works in BizHawk, not on the N64' % ' '.join(w[1:])
        except OSError: pass
        try:
            open(os.path.join(LW, 'status.txt.tmp'), 'w').write(
                'rom=N64 (agent v%d)\nmessage=%s\nlast_cmd=%d\nnoclip=%d\nmoves=%d\ncam=%.6f %.6f %.6f %.6f %.6f\npos=%.6f %.6f %.6f\nfacing=%.6f\nmap=%d\ninfinite=%s\n' % (
                    ver, msg, last_cmd, flyst[0], learned[0], *camv, pos[0], pos[1], pos[2], facing, mapb, ','.join(k for k, b in INF_BITS.items() if infmask_box[0] & b)))
            os.replace(os.path.join(LW, 'status.txt.tmp'), os.path.join(LW, 'status.txt'))
        except OSError: pass
        time.sleep(0.25)
    print('stopped; %d updates, %d lag' % (nup, nlag), flush=True)


if __name__ == '__main__':
    main()
