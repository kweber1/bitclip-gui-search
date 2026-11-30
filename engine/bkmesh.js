// bkmesh.js -- animated map vertices that collision sees (core2/code_C5440.c mesh transforms). The map models' mesh lists
// (data/meshes.json, from tools/meshes.py on the PAL ROM) tag groups of vertices by uid; every game update, after the player,
// gsworld_update -> func_8034C9D4 runs each group's transform, which writes the model bin's vertex list -- the same list the
// collision functions read. So Banjo's next update collides with the water as it was moved after his previous one.
// Modelled: uid 700-799 (xform 5, code_C7CC0.c: per-vertex waves, the Lair's water) and uid 300-399 (xform 3, code_C76D0.c:
// whole-mesh bob, level water). Not modelled: xform 2 (400-499, 600-699: scripted moves started by objects), colour/texture-only ones.
// The waves start at 0 when the map loads (xform 3 starts at a random phase randf2(0,1)), so a run needs the time since the map
// loaded: opts.t0 (seconds of game dt summed since load) or per-mesh phases.
(function (root) {
'use strict';
const BK = root.BK || (typeof require !== 'undefined' ? require('./bkcol.js') : null);
const F = Math.fround; const sinf = BK.lib_sinf, cosf = BK.lib_cosf; const BAD_PI = 3.141592654;
const trunc16 = (x) => { let v = Math.trunc(x); v = ((v % 65536) + 65536) % 65536; return v >= 32768 ? v - 65536 : v; };

class Wave5 { // func_8034EE2C / func_8034EF60 / func_8034EC50
  constructor(cl, uid, idx) {
    this.cl = cl; this.uid = uid; this.idx = idx; const V = cl.V0; const mn = [0, 1, 2].map(i => Math.min(...idx.map(k => V[k][i]))), mx = [0, 1, 2].map(i => Math.max(...idx.map(k => V[k][i])));
    const a = uid - 700; this.u0 = (a >= 0 && a < 0xB) ? F(a / 10.0) : F(1.0); this.u4 = 0; this.u8 = 0; this.u2C = 0;
    this.uC = F(mn[1] + (mx[1] - mn[1]) * 0.5); this.u10 = F(mn[0]); this.u14 = F(mn[2]); this.u20 = F(((mx[1] - mn[1]) * 0.5) / 2); this.u24 = F(this.u20 * 2);
  }
  advance(dt) { dt = F(dt); this.u2C = F(this.u2C + dt); this.u4 = F(this.u4 + F(F(dt * this.u0) * 3)); this.u8 = F(this.u8 + dt * (this.u0 + 0.01) * 3); }
  apply() {
    const V = this.cl.V; const out = [];
    for (const k of this.idx) { const v = V[k];
      const t0 = F(this.u4 + F(F(v[0] - this.u10) * F(200.0))), t1 = F(this.u8 + F(F(v[2] - this.u14) * F(200.0)));
      const d = F(F(sinf(t0) + cosf(t1)) * this.u20); out.push([k, [v[0], trunc16(F(this.uC + d)), v[2]]]); }
    return this.cl.setVerts(out);
  }
}
class Wave3 { // func_8034E6A8 / func_8034E8E4 / func_8034E660. uC -> uE over u1C seconds = a scripted level change (the Sandcastle's water); uE stays as the level
  constructor(cl, uid, idx, phase) { this.cl = cl; this.uid = uid; this.idx = idx; this.u4 = F(phase ?? 0.5); this.u8 = F(uid - 300); this.uC = 0; this.uE = 0; this.u14 = 0; this.u18 = 0; this.u1C = 0; this.dy = 0; }
  advance(dt) { dt = F(dt); this.u4 = F(this.u4 + dt);
    const c = cosf(F(this.u4 * 0.5 * BAD_PI)), s = sinf(F(this.u4 * 0.11 * BAD_PI));
    const sp2C = F(s * (this.u8 * 0.25) + (this.u8 * 0.75) * c);
    if (this.u14 < this.u1C) { this.u18 = this.u14; this.u14 = F(this.u14 + dt); if (this.u1C < this.u14) this.u14 = this.u1C; }
    let sp28 = (this.u14 < this.u1C) ? F(this.uC + F(F(this.u14 / this.u1C) * (this.uE - this.uC))) : F(this.uE);
    sp28 = F(sp28 + sp2C); this.dy = trunc16(sp28 >= 0.0 ? sp28 + 0.5 : sp28 - 0.5); }
  // Claude 2026-11-24: the bob is a whole number of units, so the rebuilt triangles of each level are kept and swapped in
  // (same triangle values as rebuilding; a search that steps thousands of Banjos no longer rebuilds the sea every update)
  apply() { const cl = this.cl; if (cl._w3 === undefined) cl._w3 = new Map(); const key = this.uid + ':' + this.dy; if (cl._w3cur && cl._w3cur[this.uid] === this.dy) return 0;
    const V0 = cl.V0, V = cl.V; let c = cl._w3.get(key); let n;
    if (!c) { n = cl.setVerts(this.idx.map(k => [k, [V[k][0], trunc16(V0[k][1] + this.dy), V[k][2]]])); if (!this._tl) { const set = new Set(); for (const k of this.idx) for (const i of cl._vt[k]) set.add(i); this._tl = Array.from(set); }
      c = { ys: this.idx.map(k => V[k][1]), tris: this._tl.map(i => cl.tris[i]) }; if (cl._w3.size < 4000) cl._w3.set(key, c); }
    else { for (let j = 0; j < this.idx.length; j++) V[this.idx[j]][1] = c.ys[j]; for (let j = 0; j < this._tl.length; j++) cl.tris[this._tl[j]] = c.tris[j]; n = this._tl.length; }
    if (!cl._w3cur) cl._w3cur = {}; cl._w3cur[this.uid] = this.dy; return n; }
}

// attach the transforms of map `mapId` to a World; returns the controller (world.meshes). opts: { t0, phase3: {uid: phase}, steps }
// opts.state = the game's own values for each transform, read from a savestate (bkstate.js meshState): then nothing is guessed.
// save() / restore(): the moving values of every wave, so each simulated Banjo can carry the water as it is at his own moment.
function attach(world, meshes, mapId, opts = {}) {
  const key = '0x' + mapId.toString(16).toUpperCase().padStart(2, '0'); const m = meshes[key]; const list = [];
  if (m) for (const [kind, cl] of [['opa', world.opa], ['xlu', world.xlu]]) {
    if (!cl || !m[kind]) continue;
    for (const [uid, idx] of m[kind]) {
      const ok = idx.filter(k => k < cl.V.length); if (!ok.length) continue;
      if (uid >= 700 && uid < 800) list.push(new Wave5(cl, uid, ok));
      else if (uid >= 300 && uid < 400) list.push(new Wave3(cl, uid, ok, (opts.phase3 || {})[uid]));
    }
  }
  const ctl = { list, time: 0,
    tick(dt) { for (const w of list) { w.advance(dt); w.apply(); } this.time += dt; },
    // jump to `t` seconds after the map loaded using a fixed step (the game sums each update's dt; pass the real steps when known)
    save() { const a = []; for (const w of list) { if (w instanceof Wave5) a.push(w.u4, w.u8, w.u2C); else a.push(w.u4, w.u14, w.u18, w.dy); } return a; },
    restore(a) { let i = 0; for (const w of list) { if (w instanceof Wave5) { w.u4 = a[i++]; w.u8 = a[i++]; w.u2C = a[i++]; } else { w.u4 = a[i++]; w.u14 = a[i++]; w.u18 = a[i++]; w.dy = a[i++]; } w.apply(); } },
    seek(t, step) { step = F(step ?? 0.04); while (this.time + step / 2 < t) { for (const w of list) w.advance(step); this.time += step; } for (const w of list) w.apply(); } };
  if (opts.wave5) for (const w of list) if (w instanceof Wave5) { const v = opts.wave5[w.uid] || opts.wave5; w.u4 = F(v.u4); w.u8 = F(v.u8); w.u2C = F(v.u2C ?? 0); }
  if (opts.state) { const used = new Set(); ctl.unmodelled = opts.state.filter(e => e.xform !== 3 && e.xform !== 5).map(e => e.uid);
    // the other transforms (scripted moves: doors, gates ...) are not run, but the savestate says where their vertices are now: put them there
    ctl.placed = []; ctl.moving = [];
    for (const e of opts.state) { if (e.xform === 3 || e.xform === 5 || !e.vtx || !e.vtx.length) continue; if (e.moving) ctl.moving.push(e.uid);
      for (const cl of [world.opa, world.xlu]) { if (!cl || (e.nv != null && cl.V.length !== e.nv)) continue; const ch = e.vtx.filter(v => v[0] >= 0 && v[0] < cl.V.length && (cl.V[v[0]][0] !== v[1] || cl.V[v[0]][1] !== v[2] || cl.V[v[0]][2] !== v[3]));
        if (ch.length) { cl.setVerts(ch.map(v => [v[0], [v[1], v[2], v[3]]])); ctl.placed.push(e.uid); } break; } }
    for (const w of list) { const x = w instanceof Wave5 ? 5 : 3; const k = opts.state.findIndex((e, n) => !used.has(n) && e.uid === w.uid && e.xform === x); if (k < 0) continue; used.add(k); const e = opts.state[k];
      if (x === 5) { w.u0 = F(e.u0); w.u4 = F(e.u4); w.u8 = F(e.u8); w.uC = F(e.uC); w.u10 = F(e.u10); w.u14 = F(e.u14); w.u20 = F(e.u20); w.u24 = F(e.u24); w.u2C = F(e.u2C); }
      else { w.u4 = F(e.u4); w.u8 = F(e.u8); w.uC = e.uC; w.uE = e.uE; w.dy = e.dy; w.u14 = F(e.u14); w.u18 = F(e.u18); w.u1C = F(e.u1C); } }
    world.meshes = ctl; for (const w of list) w.apply(); return ctl; }
  world.meshes = ctl; if (opts.wave5) { for (const w of list) w.apply(); return ctl; } if (opts.t0) ctl.seek(opts.t0, opts.step); else for (const w of list) w.apply();
  return ctl;
}
const api = { attach, Wave5, Wave3 };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKMESH = api;
})(typeof self !== 'undefined' ? self : this);
