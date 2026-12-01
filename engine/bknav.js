// bknav.js -- Claude 2026-11-24: long-distance navigator for Pathing. Crosses a whole room on the exact movement engine.
// Best-first search over Banjo's real states: from each state, hold the stick in one of `dirs` directions for `hold` updates
// (walking, or swimming when in water), or jump in a direction. States are merged by the floor cell they end in
// (cell x cell units, 80 high), ordered by updates so far + straight-line distance left / speed. Every update is the real one,
// so a route replays exactly; only the choice of what to try is approximate.
// Goal: o.nav.box {pos, r}  = a room-change trigger: the first update with Banjo's whole-number position strictly inside
//       pos +- r on every axis (the route is cut there), or o.nav.point {x, y, z, tol} = ends within tol (flat distance,
//       80 in height) and stays there when the stick is let go.
// Returns the same shape as bkchain.chainSearch.
(function (root) {
const F = Math.fround;

// ---- distance-to-goal field (Claude 2026-11-24): a coarse map of the room's floors, used only to steer the exact search.
// Columns of `g` units; in each column the floors (and water surfaces) found by straight-down rays; a step from one column's
// floor to a neighbour's is allowed when it is not more than `up` units higher (any drop is allowed). Distances are
// worked out from the goal outwards (Dijkstra). It ignores walls, so it can be too short, never used as a proof.
function makeField(world, G, goalR, o) { const g = o.fieldCell || 120, up = o.fieldUp || 230, maxCols = o.fieldCols || 40000, yTop = o.fieldTop, yBot = o.fieldBot; const t0 = Date.now();
  const cols = new Map(); let rays = 0;
  const col = (cx, cz) => { const k = cx + ',' + cz; let c = cols.get(k); if (c) return c; const x = F((cx + 0.5) * g), z = F((cz + 0.5) * g); const ys = [];
    for (let y = yTop; y > yBot && ys.length < 12;) { const s = [x, F(y), z], e = [x, F(y - 500), z], n = [0, 0, 0]; rays++; const t = world.line(s, e, n, 0x1E0000); if (t) { if (n[1] > 0.3) ys.push(e[1]); y = e[1] - 60; } else y -= 499; }
    // water surfaces (the swim ray's filter): Banjo travels on them
    for (let y = yTop; y > yBot;) { const s = [x, F(y), z], e = [x, F(y - 500), z], n = [0, 0, 0]; rays++; const t = world.line(s, e, n, 0xF800FF0F); if (t) { if (!ys.some(v => Math.abs(v - e[1]) < 20)) ys.push(e[1]); y = e[1] - 60; } else y -= 499; }
    c = { ys, d: ys.map(() => Infinity) }; cols.set(k, c); return c; };
  const POLES = (world.touch && world.touch.poles) || []; const SHOCK = ((world.touch && world.touch.pads) || []).filter(q => q.type === 'shock'); const poleJoin = (x, z, yLow, yHigh) => { for (const q of POLES) { if (Math.abs(q.bottom[0] - x) < g * 1.6 && Math.abs(q.bottom[2] - z) < g * 1.6 && q.bottom[1] <= yLow + 150 && q.top >= yHigh - 80) return true; }
    for (const q of SHOCK) { if (Math.abs(q.pos[0] - x) < g * 2.6 && Math.abs(q.pos[2] - z) < g * 2.6 && Math.abs(q.pos[1] - yLow) < 150 && yHigh - q.pos[1] < (o.shockRise || 2600)) return true; } return false; };   /* a pole, or a shock pad (Claude 2026-12-01), joins the floor at its foot to the floor above it */   // a pole joins the floor at its foot to the floor at its top
  const heap = []; const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  // goal: every floor inside the goal's reach in the columns it covers; if none, the nearest floor under it
  const gcx = Math.floor(G[0] / g), gcz = Math.floor(G[2] / g); const span = Math.max(0, Math.floor(goalR / g)); let seeded = 0;
  for (let dx = -span; dx <= span; dx++) for (let dz = -span; dz <= span; dz++) { const c = col(gcx + dx, gcz + dz); c.ys.forEach((y, i) => { if (Math.abs(y - G[1]) <= Math.max(goalR, 100)) { c.d[i] = 0; push([0, gcx + dx, gcz + dz, i]); seeded++; } }); }
  if (!seeded) { const c = col(gcx, gcz); let bi = -1; c.ys.forEach((y, i) => { if (y <= G[1] + 50 && (bi < 0 || y > c.ys[bi])) bi = i; }); if (bi >= 0) { c.d[bi] = G[1] - c.ys[bi]; push([c.d[bi], gcx, gcz, bi]); seeded++; } }
  // stop once the start's own floor has its distance and everything up to 1.25 x that + 600 is done (the rest of the room cannot be on a shorter way)
  const S0 = o.fieldStart; const sAt = () => { if (!S0) return Infinity; const c = cols.get(Math.floor(S0[0] / g) + ',' + Math.floor(S0[2] / g)); if (!c) return Infinity; let b = Infinity, by = -Infinity; for (let i = 0; i < c.ys.length; i++) if (c.ys[i] <= S0[1] + 60 && c.ys[i] > by && isFinite(c.d[i])) { by = c.ys[i]; b = c.d[i]; } return b; }; let lim = Infinity, pops = 0;
  while (heap.length && cols.size < maxCols) { const [d, cx, cz, i] = pop(); if (d > lim) break; if (lim === Infinity && (++pops & 255) === 0) { const v = sAt(); if (isFinite(v)) lim = v * 1.25 + 600; } const c = cols.get(cx + ',' + cz); if (d > c.d[i]) continue; const yb = c.ys[i];
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { if (!dx && !dz) continue; const a = col(cx + dx, cz + dz); const w = g * (dx && dz ? 1.41421 : 1);
      for (let j = 0; j < a.ys.length; j++) { const rise = yb - a.ys[j]; if (rise > up && !poleJoin((cx + 0.5) * g, (cz + 0.5) * g, a.ys[j], yb)) continue;
        // walls (Claude 2026-11-25): a level ray between the two columns, 50 and 100 above the higher floor; a hit = something taller than a jump stands between them
        if (o.fieldWalls !== false) { const top = Math.max(yb, a.ys[j]); const x0 = F((cx + 0.5) * g), z0 = F((cz + 0.5) * g), x1 = F((cx + dx + 0.5) * g), z1 = F((cz + dz + 0.5) * g); let blocked = false;
          // a doorway can be narrower than the columns: the step is open if any of three parallel lanes (centre, 45 to either side) is clear at both heights
          const L = Math.hypot(x1 - x0, z1 - z0), px = -(z1 - z0) / L, pz = (x1 - x0) / L; blocked = true;
          for (const off of [0, 45, -45]) { let clear = true; for (const hh of [50, 100]) { const n = [0, 0, 0]; rays++; if (world.line([F(x0 + px * off), F(top + hh), F(z0 + pz * off)], [F(x1 + px * off), F(top + hh), F(z1 + pz * off)], n, 0x1E0000)) { clear = false; break; } } if (clear) { blocked = false; break; } }
          if (blocked) continue; } const nd = d + w + (rise > 40 ? rise * 0.5 : 0); if (nd < a.d[j]) { a.d[j] = nd; push([nd, cx + dx, cz + dz, j]); } } } }
  const at = (p) => { const c = cols.get(Math.floor(p[0] / g) + ',' + Math.floor(p[2] / g)); if (!c) return Infinity; let best = Infinity, by = -Infinity; for (let i = 0; i < c.ys.length; i++) { if (c.ys[i] <= p[1] + 60 && c.ys[i] > by && isFinite(c.d[i])) { by = c.ys[i]; best = c.d[i]; } } return best === Infinity ? Infinity : best + Math.max(0, (p[1] - by)) * 0.2; };
  // for a Banjo under water: the best floor / surface of his column, plus the height to get to it
  const atAny = (p) => { const c = cols.get(Math.floor(p[0] / g) + ',' + Math.floor(p[2] / g)); if (!c) return Infinity; let best = Infinity; for (let i = 0; i < c.ys.length; i++) if (isFinite(c.d[i])) best = Math.min(best, c.d[i] + Math.abs(p[1] - c.ys[i])); return best; };
  return { at, atAny, cols: cols.size, rays, seeded, ms: Date.now() - t0 }; }
function navSearch(o, CH, BS, BM) {
  const C = CH.setup(Object.assign({}, o, { goal: 'reach' })); const N = o.nav || {}; const dirs = N.dirs || 16, hold = N.hold || 8, cell = N.cell || 60, speed = N.speed || 20, wgt = N.weight || 1.6;
  const box = N.box || null, pt = N.point || null; const G = box ? box.pos : [pt.x, pt.y, pt.z]; const tol = pt ? Math.max(pt.tol || 40, 1) : 0;
  let t0 = Date.now(); const tmax = (o.seconds || 60) * 1000; const P0 = C.P0; const yMin = Math.min(P0.pos[1], G[1]) - (N.drop || 3000);
  const inBox = (p) => { const x = Math.trunc(p[0]), y = Math.trunc(p[1]), z = Math.trunc(p[2]); return x > box.pos[0] - box.r && x < box.pos[0] + box.r && y > box.pos[1] - box.r && y < box.pos[1] + box.r && z > box.pos[2] - box.r && z < box.pos[2] + box.r; };
  const flat = (p) => Math.hypot(p[0] - G[0], p[2] - G[2]); const hs = (p) => Math.hypot(p[0] - G[0], (p[1] - G[1]) * (N.yWeight ?? 1), p[2] - G[2]);
  const FLD = N.fieldObj || (N.field === false ? null : makeField(o.world, G, box ? box.r : tol, Object.assign({ fieldTop: Math.max(P0.pos[1], G[1]) + (N.fieldAbove || 3000), fieldBot: Math.min(P0.pos[1], G[1]) - (N.fieldBelow || 3000), fieldStart: P0.pos.slice() }, N)));
  if (FLD && o.onProgress) o.onProgress(0.01, `floor map: ${FLD.cols} columns, ${FLD.rays} rays, ${FLD.ms} ms, start is ${isFinite(FLD.at(P0.pos)) ? FLD.at(P0.pos).toFixed(0) + ' from the goal over the floor' : 'not joined to the goal by floor'}`);
  t0 = Date.now();   // the floor map's own time is not counted against the search
  const startJoined = !!FLD && isFinite(FLD.at(P0.pos));
  const flyOn0 = N.fly !== false && !!(o.world.touch && (o.world.touch.pads || []).some(p => p.type === 'fly'));
  const PADS = flyOn0 ? o.world.touch.pads.filter(p => p.type === 'fly').slice(0, 6).map(p => ({ pos: p.pos, f: makeField(o.world, p.pos, 60, Object.assign({ fieldTop: Math.max(P0.pos[1], p.pos[1]) + 3000, fieldBot: Math.min(P0.pos[1], p.pos[1]) - 3000, fieldStart: P0.pos.slice() }, N)), rest: Math.hypot(p.pos[0] - G[0], p.pos[1] - G[1], p.pos[2] - G[2]) })) : [];
  t0 = Date.now();
  const viaPad = (p) => { let b = Infinity; for (const q of PADS) { const v = q.f.at(p); if (isFinite(v)) b = Math.min(b, v + q.rest + 300); } return b; };
  const h = (p, P) => { if (P && (P.state === 0x24 || P.state === 0x23)) return hs(p); if (FLD && PADS.length && !(P && UWk(P))) { const a = FLD.at(p), v = viaPad(p); if (isFinite(a) || isFinite(v)) return Math.max(Math.min(a, v), hs(p)); }
    if (!FLD) return hs(p); if (P && UWk(P)) { const v = FLD.atAny(p); return isFinite(v) ? Math.max(v + 150, hs(p) * 1.1) : hs(p) * 1.1 + (startJoined ? 3000 : 0); }   /* under water: no better than the way over the floor / surface when there is one */ const v = FLD.at(p); return isFinite(v) ? Math.max(v, hs(p)) : hs(p) * 3 + 2000; };
  // guide rail (Claude 2026-12-01): o.nav.rail = { pts: [[x, y, z], ...] from the start to the goal, width }. Banjo must stay within `width` (flat distance)
  // of the drawn line, and the distance still to go is measured along the line. Off the line by more than width = dropped.
  const mkRail = (R) => R && R.pts && R.pts.length >= 2 ? (() => { const P = R.pts.map(q => [+q[0], +q[1], +q[2]]); const cum = [0]; for (let i = 1; i < P.length; i++) cum.push(cum[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][2] - P[i - 1][2], P[i][1] - P[i - 1][1]));
    // the nearest piece of the line counts height too (a path drawn up a spiral of leaves passes over itself); 'off' is the flat distance to it, and
    // Banjo may be up to 350 above or 150 below the line there (jumps and drops), Claude 2026-12-01
    const at = (p) => { let best = Infinity, bestK = Infinity, left = 0, dyb = 0; for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i], dx = b[0] - a[0], dz = b[2] - a[2], L2 = dx * dx + dz * dz; let t = L2 ? ((p[0] - a[0]) * dx + (p[2] - a[2]) * dz) / L2 : 0; t = Math.max(0, Math.min(1, t));
        const d = Math.hypot(p[0] - (a[0] + dx * t), p[2] - (a[2] + dz * t)), dy = p[1] - (a[1] + (b[1] - a[1]) * t), k = Math.hypot(d, dy * 0.5); if (k < bestK) { bestK = k; best = d; dyb = dy; left = cum[P.length - 1] - (cum[i - 1] + t * Math.sqrt(L2)); } }
      return { off: dyb > 350 || dyb < -150 ? Infinity : best, left }; };
    return { at, width: Math.max(1, +R.width || 80), len: cum[P.length - 1] }; })() : null;
  const RAIL = mkRail(N.rail), RAIL2 = mkRail(N.rail2);   // rail2: the user's own guide path, kept while a refinement round follows the route found before
  // live view (Claude 2026-12-01): o.onLive({ expanded, closest, best: path of the node nearest the goal, seen: where the search has been })
  const LIVE = typeof o.onLive === 'function'; const liveSeen = []; let liveBest = null, liveBestH = Infinity, lastLive = 0;
  const livePath = (nd) => { const pts = []; for (let x = nd; x; x = x.parent) if (x.P && x.P.pos) pts.push([+x.P.pos[0].toFixed(1), +x.P.pos[1].toFixed(1), +x.P.pos[2].toFixed(1)]); return pts.reverse(); };
  const liveSend = (force) => { if (!LIVE || (!force && Date.now() - lastLive < 600)) return; lastLive = Date.now(); o.onLive({ expanded, closest, best: liveBest ? livePath(liveBest) : [], seen: liveSeen.slice() }); };
  const key = (P) => Math.floor(P.pos[0] / cell) + ',' + Math.floor(P.pos[1] / 80) + ',' + Math.floor(P.pos[2] / cell) + (P.inWater ? 'w' : '') + (UWk(P) ? 'u' + Math.round(P.yaw / 45) + ',' + Math.round((P.pitch || 0) / 30) : '') + (P.state === 0x14 || P.state === 0x15 || P.state === 0x16 || P.state === 0x08 || P.state === 0x71 || P.state === 0x45 ? 't' : '') + (P.state === 0x4F || P.state === 0x50 ? 'c' + Math.floor(P.pos[1] / 40) : '') + (P.state === 0x24 || P.state === 0x23 ? 'f' + Math.round(P.yaw / 30) + ',' + Math.round((P.pitch || 0) / 20) : '') + (!P.grounded && !P.inWater ? (P.vel[1] > 0 ? 'a' : 'b') : '');   /* Claude 2026-12-01: a rising Banjo is not merged with a falling one */
  const UWk = (P) => P.state === 0x2B || P.state === 0x2C || P.state === 0x39 || P.state === 0x30 || P.state === 0x7F;
  const stick = (d, cam) => BS.stickForM(d, Math.round(cam), 1);
  // binary heap on f
  const heap = []; const push = (n) => { heap.push(n); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (heap[p].f <= heap[i].f) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { let l = 2 * i + 1, r = l + 1, m = i; if (l < heap.length && heap[l].f < heap[m].f) m = l; if (r < heap.length && heap[r].f < heap[m].f) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  const seen = new Map(); const root = { P: P0, g: 0, f: h(P0.pos) / speed * wgt, parent: null, ins: [], label: '' }; push(root); seen.set(key(P0), 0);
  let closest = hs(P0.pos), expanded = 0, sims = 0, found = null, lastProg = 0;
  const acts = []; for (let i = 0; i < dirs; i++) acts.push({ d: i * 360 / dirs, jump: false }); if (N.jump !== false && (!o.chain || o.chain.jump !== false)) for (let i = 0; i < dirs; i += 2) acts.push({ d: i * 360 / dirs, jump: true });
  // diving (Claude 2026-11-24): B on the surface dives; under water A (paddle) or B (stroke) with the stick turning / pitching him
  const S = BM.S; const UW = new Set([S.DIVE_IDLE, S.DIVE_A, S.DIVE_B, S.DIVE_ENTER, S.DIVE_OW]); const diveOn = !!(o.chain && o.chain.dive) && N.dive !== false;
  // flight (Claude 2026-11-25): A on a flight pad takes off; in the air the stick turns / pitches him and A flaps (one red feather each)
  const FLY = 0x24, FLYIN = 0x23; const flyOn = N.fly !== false && !!(o.world.touch && (o.world.touch.pads || []).some(p => p.type === 'fly')) && S.FLY !== undefined;
  const flyActs = []; for (const fl of [0, 1]) for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) flyActs.push({ fly: 1, flap: fl, sx: sx * 80, sy: sy * 80 });
  // poles (Claude 2026-11-25): jumping into a pole grabs it; on it the stick climbs, A jumps off
  const CL = new Set([0x4F, 0x50]); const climbActs = [{ cl: 1, sy: 80 }, { cl: 1, sy: -80 }]; for (let i = 0; i < dirs; i += 2) climbActs.push({ cl: 2, d: i * 360 / dirs });
  // talon trot (steep slopes), backflip and jump + flap (height). Claude 2026-11-25
  const TR = new Set([0x14, 0x15, 0x16, 0x08, 0x71, 0x45]); const trotOn = N.trot !== false && (!o.chain || o.chain.trot !== false);
  const trotActs = [{ trotOut: 1 }]; for (let i = 0; i < dirs; i++) trotActs.push({ tr: 1, d: i * 360 / dirs }); for (let i = 0; i < dirs; i += 2) trotActs.push({ tr: 2, d: i * 360 / dirs });
  const shockActs = [{ sh: 1, d: null }]; for (let i = 0; i < dirs; i += 2) for (const sk of [4, 8, 12, 16, 24, 40]) shockActs.push({ sh: 1, d: i * 360 / dirs, sk });   /* stick neutral through the hop and the charge (held, he hops off the pad), then toward d for sk updates after the launch: how far he drifts */   /* on a shock pad (Claude 2026-12-01): A held through the hop and the charge (55 updates), stick toward d */
  const extraGround = []; if (trotOn) extraGround.push({ trotIn: 1 }); if (N.hjump !== false) for (let i = 0; i < dirs; i += 2) extraGround.push({ hj: 1, d: i * 360 / dirs }); if (N.bflipDir !== false) for (let i = 0; i < dirs; i += 2) extraGround.push({ bfd: 1, d: i * 360 / dirs });   /* Claude 2026-12-01: a full-height jump and a steered backflip, each to the landing (ledges) */ if (N.bflip !== false) extraGround.push({ bflip: 1 }); if (N.flap !== false) for (let i = 0; i < dirs; i += 2) extraGround.push({ jf: 1, d: i * 360 / dirs });
  const uwActs = []; for (const b of ['A', 'B']) for (const sx of [-1, 0, 1]) for (const sy of [-1, 0, 1]) uwActs.push({ uw: b, sx: sx * 80, sy: sy * 80 });
  while (heap.length && !found) { if (Date.now() - t0 > tmax) break; const n = pop(); expanded++;
    if (o.onProgress && Date.now() - lastProg > 1500) { lastProg = Date.now(); o.onProgress(Math.min(0.99, (Date.now() - t0) / tmax), `navigator: ${expanded.toLocaleString()} spots expanded, closest ${closest.toFixed(0)}`); }
    const under = UW.has(n.P.state); const flying = n.P.state === FLY || n.P.state === FLYIN; const onGround = n.P.grounded && !n.P.inWater && (n.P.state === 1 || n.P.state === 2 || n.P.state === 3 || n.P.state === 4 || n.P.state === 0x1F);
    const list = CL.has(n.P.state) ? climbActs : TR.has(n.P.state) ? trotActs : onGround && !(flyOn && n.P.onFlyPad) ? (n.P.onPad && N.shock !== false ? acts.concat(extraGround, shockActs) : acts.concat(extraGround)) : flying ? flyActs : (flyOn && n.P.onFlyPad && n.P.grounded && !n.P.inWater) ? acts.concat([{ takeoff: true }]) : under ? uwActs : (diveOn && n.P.inWater && (n.P.state === S.SWIM_IDLE || n.P.state === S.SWIM)) ? acts.concat([{ dive: true }]) : acts;
    for (const a of list) { if (a.jump && (n.P.inWater || !n.P.grounded)) continue; const Q = BS.clone(n.P); const ins = []; let dead = false, hit = false; a._air = 0; a._l = null; const len = a.sh ? 170 : a.hj ? 60 : a.bfd ? 70 : a.trotIn ? 18 : a.trotOut ? 14 : a.tr === 1 ? hold : a.tr === 2 ? 30 : a.bflip ? 44 : a.jf ? 44 : a.takeoff ? 70 : a.dive ? 30 : a.uw ? hold : a.jump ? hold + 4 : hold;
      for (let i = 0; i < len; i++) { let u; if (a.sh) { const s = a.d == null ? { sx: 0, sy: 0 } : stick(a.d, Q.cam ?? 0); u = a._l != null && i < a._l + (a.sk || 0) ? { sx: s.sx, sy: s.sy, A: i < 55 } : { A: i < 55 }; } else if (a.hj) { const s = stick(a.d, Q.cam ?? 0); u = { sx: s.sx, sy: s.sy }; if (i < 20) u.A = true; } else if (a.bfd) { if (i < 2) u = { Z: true, A: i === 1 }; else { const s = stick(a.d, Q.cam ?? 0); u = { sx: s.sx, sy: s.sy, Z: i < 3, A: i < 22 }; } } else if (a.trotIn) u = i === 1 ? { Z: true, Cl: true } : { Z: true }; else if (a.trotOut) u = {}; else if (a.tr) { const s = stick(a.d, Q.cam ?? 0); u = { Z: true, sx: s.sx, sy: s.sy }; if (a.tr === 2 && i < 14) u.A = true; } else if (a.bflip) u = i === 0 ? { Z: true } : { Z: i < 2, A: i < 22 }; else if (a.jf) { const s = stick(a.d, Q.cam ?? 0); u = { sx: s.sx, sy: s.sy }; if (i < 14 || i > 16) u.A = true; } else if (a.cl === 1) u = { sx: 0, sy: a.sy }; else if (a.cl === 2) { const s = stick(a.d, Q.cam ?? 0); u = { sx: s.sx, sy: s.sy }; if (i < 4) u.A = true; } else if (a.takeoff) { u = i < 2 ? { A: true } : {}; if (i > 4 && Q.state === FLY) break; } else if (a.fly) { u = { sx: a.sx, sy: a.sy }; if (a.flap && i < 2) u.A = true; } else if (a.dive) u = i === 0 ? { B: true } : {}; else if (a.uw) { u = { sx: a.sx, sy: a.sy }; u[a.uw] = true; } else { const s = stick(a.d, Q.cam ?? 0); u = { sx: s.sx, sy: s.sy }; if (a.jump && i < 6) u.A = true; } Q.step(u, 2); sims++; ins.push(u); if (a.hj || a.bfd) { if (!Q.grounded) a._air = ins.length; else if (a._air && i > 6) { a._air = 0; break; } } if (a.sh) { if (Q.state === BM.S.SHOCK_JUMP) { a._air = 1; if (a._l == null) a._l = i + 1; } else if (a._air && Q.grounded) { a._air = 0; break; } }   /* to the landing: off the ground first, then down again */
        if (Q.pos[1] < yMin || (Q._cam && Q._cam.unsim) || Q.padRisk || Q.cutscene || (RAIL && RAIL.at(Q.pos).off > RAIL.width) || (RAIL2 && RAIL2.at(Q.pos).off > RAIL2.width)) { dead = true; break; }   /* every update stays inside the guide rail */ if (box && inBox(Q.pos)) { hit = true; break; } }
      if (dead) continue; const g = n.g + ins.length; const node = { P: Q, g, parent: n, ins, label: a.sh ? (a.d == null ? 'shock jump straight up' : `shock jump ${a.d.toFixed(1)}°, stick for ${a.sk} updates after the launch`) + ' (A held 55) × ' + ins.length : a.hj ? `high jump ${a.d.toFixed(1)}° × ${ins.length}` : a.bfd ? `backflip ${a.d.toFixed(1)}° × ${ins.length}` : a.trotIn ? 'talon trot on (Z + C-Left) × ' + ins.length : a.trotOut ? 'talon trot off (let go of Z) × ' + ins.length : a.tr === 1 ? `trot ${a.d.toFixed(1)}° × ${ins.length}` : a.tr === 2 ? `trot jump ${a.d.toFixed(1)}° × ${ins.length}` : a.bflip ? 'backflip × ' + ins.length : a.jf ? `jump + flap ${a.d.toFixed(1)}° × ${ins.length}` : a.cl === 1 ? `climb ${a.sy > 0 ? 'up' : 'down'} × ${ins.length}` : a.cl === 2 ? `jump off the pole ${a.d.toFixed(1)}° × ${ins.length}` : a.takeoff ? 'take off (A on the flight pad) × ' + ins.length : a.fly ? `fly${a.flap ? ' + flap' : ''}, stick ${a.sx},${a.sy} × ${ins.length}` : a.dive ? 'dive (B) × ' + ins.length : a.uw ? `underwater ${a.uw} held, stick ${a.sx},${a.sy} × ${ins.length}` : (a.jump ? 'jump ' : Q.inWater ? 'swim ' : 'walk ') + a.d.toFixed(1) + '° × ' + ins.length };
      let hh = h(Q.pos, Q); const hd = hs(Q.pos); if (hd < closest) closest = hd;
      if (RAIL) { const r = RAIL.at(Q.pos); if (r.off > RAIL.width) continue; hh = Math.max(hs(Q.pos), r.left + r.off); }   // off the guide rail: dropped; on it: what is left along it
      if (LIVE) { if (liveSeen.length >= 4000) { for (let i = 0; i < 2000; i++) liveSeen[i] = liveSeen[2 * i + 1]; liveSeen.length = 2000; }   /* thin out evenly */ liveSeen.push([+Q.pos[0].toFixed(1), +Q.pos[1].toFixed(1), +Q.pos[2].toFixed(1)]); if (hh < liveBestH) { liveBestH = hh; liveBest = node; } liveSend(false); }
      if (hit) { found = node; break; }
      if (pt && flat(Q.pos) <= tol && Math.abs(Q.pos[1] - G[1]) <= 80) { const R = BS.clone(Q); const rest = []; let ok = true; for (let i = 0; i < 60; i++) { R.step({}, 2); sims++; rest.push({}); if (R.pos[1] < yMin) { ok = false; break; } if (i > 4 && Math.abs(R.vel[0]) < 1e-3 && Math.abs(R.vel[2]) < 1e-3 && (R.grounded || R.inWater)) break; }
        if (ok && flat(R.pos) <= tol && Math.abs(R.pos[1] - G[1]) <= 80) { found = { P: R, g: g + rest.length, parent: node, ins: rest, label: 'let go × ' + rest.length }; break; } }
      const k = key(Q); const old = seen.get(k); if (old != null && old <= g) continue; seen.set(k, g); node.f = g + hh / speed * wgt; push(node); } }
  const results = [];
  if (found) { const parts = [], steps = [], pts = []; for (let x = found; x; x = x.parent) { if (x.P && x.P.pos) pts.push(Array.from(x.P.pos)); if (!x.parent) break; parts.push(x.ins); steps.push(x.label); } parts.reverse(); steps.reverse(); pts.reverse();   /* pts: where he is after each step, for the page's map */
    // merge neighbouring equal steps for the text
    const merged = []; for (const s of steps) { const m = /^(.*) × (\d+)$/.exec(s); const lastS = merged[merged.length - 1]; const lm = lastS && /^(.*) × (\d+)$/.exec(lastS); if (m && lm && lm[1] === m[1]) merged[merged.length - 1] = m[1] + ' × ' + (+lm[2] + +m[2]); else merged.push(s); }
    const all = C.settleIns.concat(...parts); const P = found.P; const d = box ? 0 : flat(P.pos);
    results.push({ path: pts, kind: 'reach', holds: 0, move: box ? 'Entered the room-change zone' : 'Reached the spot', desc: box ? `enters the room-change zone at (${P.pos.map(v => v.toFixed(2)).join(', ')})` : `stands ${d.toFixed(2)} from the target, facing ${P.yaw.toFixed(3)}°`, key: 'nav', chain: merged, rows: [], start: o.start, moves: merged.length, updates: all.length, allInputs: all, holdAt: P.pos.slice(), standYaw: P.yaw, fromCrack: d, endState: P.state }); }
  if (LIVE) { if (found) liveBest = found; liveSend(true); }
  if (o.onProgress) o.onProgress(1, 'navigator done');
  return { fieldObj: FLD, traceOf: C.traceOf, field: FLD ? { cols: FLD.cols, rays: FLD.rays, ms: FLD.ms, startDist: FLD.at(P0.pos) } : null, results, closest: found ? (box ? 0 : results[0].fromCrack) : closest, tried: expanded, spots: seen.size, sims, exhausted: !heap.length && !found, known: null, seconds: (Date.now() - t0) / 1000 };
}
const api = { navSearch };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKNAV = api;
})(this);
