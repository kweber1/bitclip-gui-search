// bkweather.js -- Claude 2026-11-30: the falling snow of Freezeezy Peak (src/core2/code_72060.c func_802F919C, run by gsworld_update's
// func_802F7E54 before anything else of the update), for its random numbers: every flake drifts sideways by randf() x 30 - 15 (x on even
// updates, z on odd ones) and falls; one flake an update is checked and goes when it is more than 1300 from Banjo (the last one takes its
// place); while it snows (state 1) a new flake is made each update up to 100 (randf2 distance 100..1300 ahead of the camera's facing,
// randf height, randf2 spread of 100 degrees when Banjo stands still, 70 when he moves, randf2 fall speed). The flakes' places come from
// a savestate (bkstate.js snow). The draw (func_802F962C) drops flakes it does not draw that are 300 under Banjo. Not modelled: the camera under water stopping it, the rain of other rooms (func_802F8CD0 / func_802F83AC).
(function (root) {
'use strict';
const F = Math.fround;
const BK = root.BK || (typeof require !== 'undefined' ? require('./bkcol.js') : null);
const BAD_DTOR = 3.141592654 / 180.0;
class Snow {
  constructor(st) { this.last = st.last.map(F); this.d = st.d.map(F); this.state = st.state | 0; this.n = st.n | 0; this.idx = st.idx | 0;
    this.fl = st.flakes.map(q => ({ p: q.slice(0, 3).map(F), v: q.slice(3, 6).map(F) })); }
  // env: rand, dt, globalTimer; pos = Banjo's position now; V = the viewport as the last update left it (engine/bkview.js View)
  update(R, dt, gt, pos, V) { dt = F(dt); const t = R.tag; R.tag = 'snow';
    this.low = F(pos[1] - 300.0);   // D_8038104C
    const side = (gt & 1) * 2; this.d = [0, 1, 2].map(k => F(pos[k] - this.last[k])); this.last = pos.map(F);
    for (let i = 0; i < this.n; i++) { const f = this.fl[i]; for (let k = 0; k < 3; k++) f.p[k] = F(f.p[k] + F(f.v[k] * dt)); f.v[side] = F(f.v[side] + (R.f() * 30.0 - 15.0)); }
    this.idx++;
    if (this.idx < this.n) { const f = this.fl[this.idx]; const dx = F(f.p[0] - pos[0]), dy = F(f.p[1] - pos[1]), dz = F(f.p[2] - pos[2]);
      if (F(Math.sqrt(F(F(F(dx * dx) + F(dy * dy)) + F(dz * dz)))) > 1300.0) { this.n--; if (this.idx < this.n) this.fl[this.idx] = { p: this.fl[this.n].p.slice(), v: this.fl[this.n].v.slice() }; } }   // func_802F9134
    else this.idx = 0;
    if (this.state === 1 && this.n < 100) { const dist = R.f2(100.0, 1300.0); let q = [0, F(R.f() * 200.0 + 200.0), F(-dist)];
      const d = this.d; const spread = F(F(F(d[0] * d[0]) + F(d[1] * d[1])) + F(d[2] * d[2])) < 25.0 ? 100.0 : 70.0;
      const yaw = F(F(V ? V.rot[1] : 0) + R.f2(-spread, spread)); const yr = F(yaw * BAD_DTOR), c = BK.lib_cosf(yr), s = BK.lib_sinf(yr);
      q = [F(F(q[2] * s) + F(q[0] * c)), q[1], F(F(q[2] * c) - F(q[0] * s))]; q = [F(q[0] + pos[0]), F(q[1] + pos[1]), F(q[2] + pos[2])];
      if (dist < 650.0 && V) { const P2 = V.P[2]; for (let k = 0; k < 5 && F(F(F(F(P2[0] * q[0]) + F(P2[1] * F(q[1] - 10.0))) + F(P2[2] * q[2])) + P2[3]) <= 0.0; k++) q[1] = F(q[1] + 200.0); }   // viewport_isPointPlane_3f
      this.fl[this.n] = { p: q, v: [0, R.f2(-150.0, -50.0), 0] }; this.n++; }
    R.tag = t; }
  // func_802F962C (the draw): a flake that is not drawn (17000 box, above -200, in the view by the light model's global norm) and is
  // more than 300 under Banjo goes
  draw(V, gn) { if (!this.n || !V) return; gn = F(gn || 0);
    for (let i = 0; i < this.n; i++) { const p = this.fl[i].p; const d = [F(p[0] - V.pos[0]), F(p[1] - V.pos[1]), F(p[2] - V.pos[2])];
      const drawn = -17000.0 < d[0] && d[0] < 17000.0 && p[1] > -200.0 && -17000.0 < d[2] && d[2] < 17000.0 && V.sphere(p, gn);
      if (!drawn && this.low != null && p[1] < this.low) { this.n--; if (i < this.n) this.fl[i] = { p: this.fl[this.n].p.slice(), v: this.fl[this.n].v.slice() }; i--; } } }
  save() { return { low: this.low, last: this.last.slice(), d: this.d.slice(), state: this.state, n: this.n, idx: this.idx, fl: this.fl.slice(0, this.n).map(f => ({ p: f.p.slice(), v: f.v.slice() })) }; }
  restore(s) { Object.assign(this, { low: s.low, last: s.last.slice(), d: s.d.slice(), state: s.state, n: s.n, idx: s.idx, fl: s.fl.map(f => ({ p: f.p.slice(), v: f.v.slice() })) }); }
}
const api = { Snow };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKWEATHER = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);
