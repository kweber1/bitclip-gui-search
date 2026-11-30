// pathmover.js -- Claude 2026-11-30: an actor that spawned on one of the room's paths (engine/spline.js). In the game such an actor runs only
// its update2 (actor_update_func_80326224 -> func_80343DEC) while it is on the path, so this replaces its own code: it moves along the
// path at its speed, waits, turns, starts animations and jumps where the path's key nodes say, and is touched like any other actor.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const SPL = typeof require !== 'undefined' ? require('../spline.js') : root.BKSPLINE;
class PathMover extends Subaddie {
  constructor(a, env) { super(a, env); this.name = (a.name || 'actor') + ' (on a path)'; this.sp = a.path.path; this.t = F(a.path.t); this.speed = F(100); this.wait = 0; this.music = 0; this.started = false;
    this.yawIdeal = F(a.yaw); this.pitch = 0; this.pitchIdeal = 0; this.f4 = 0; this.f8 = 0; this.f7 = 0; this.f6 = 0; this.turnDiv = 3; this.f424 = 0; this.i70 = 0; this.i74 = 0;
    this.y13 = 0; this.y21 = 0; this.p31 = 0; this.p22 = 0; this.s140 = 0; this.s144 = 0; this.vis = 0; this.alpha = 255; this.fadeT = 0; this.fadeAcc = 0; this.marker = a.marker | 0; this.model = a.model | 0; }
  stepPath() { const env = this.env; if (env.splineMode == null) env.splineMode = 0; if (this.sp == null || this.sp < 0) return;   // actor_update_func_80326224 / func_80343DEC
    const E = { dt: env.dt, feet: env.feet, player: env.player, mode: env.splineMode, again: 0 }; SPL.step(this, env.splines || [], E); env.splineMode = E.mode; }
  placeProp() { const pr = this.prop; if (!pr) return; const BK = this.env.BK; pr.pos = this.pos.map(v => F(Math.trunc(v))); pr.rot = [Math.trunc(this.pitch || 0), Math.trunc(this.yaw), Math.trunc(this.roll || 0)].map(F); pr.sc = F(this.scale || 1);   // the marker's position and rotation (whole numbers, func_8032F6A4)
    pr.W = BK.w2m(pr.pos, pr.rot, pr.sc); pr.M = BK.m2w(pr.pos, pr.rot, pr.sc); pr.R = BK.m2w(null, pr.rot, F(1)); pr.gn = F(pr.cl.global_norm * pr.sc); pr.off = !this.solid; if (this.world) this.world._anyOff = true; }
  save() { const W = this.world, P = this.prop; this.world = null; this.prop = null; const s = super.save(); this.world = W; this.prop = P; delete s.world; delete s.prop; return s; }
  restore(s) { super.restore(s); this.placeProp(); }
  update() { if (this.dead) return; const env = this.env; this.stepPath();
    if (this.vis) { this.fadeAcc = F(this.fadeAcc + env.dt); if (this.fadeT < this.fadeAcc) this.fadeAcc = this.fadeT;   // func_80326324 on a path
      const k = this.fadeT !== 0 ? this.fadeAcc / this.fadeT : 1; if (this.vis === 1) { this.alpha = this.fadeT !== 0 ? Math.trunc(255 * k) : 255; if (this.alpha === 255) this.vis = 0; } else { this.alpha = this.fadeT !== 0 ? 255 - Math.trunc(k * 255) : 0; if (this.alpha === 0) this.vis = 0; } }
    this.hidden = this.alpha === 0; this.animStep(); }
  fromGame(g) { Subaddie.prototype.fromGame.call(this, g); const q = g.path; if (q) { for (const k of ['sp', 't', 'speed', 'wait', 'f8', 'f7', 'f6', 'f4', 'turnDiv', 'i70', 'i74', 'y21', 'y13', 'p31', 'p22', 'f424', 's140', 's144']) this[k] = q[k]; this.started = !!q.started; }
    if (g.pitchIdeal != null) this.pitchIdeal = F(g.pitchIdeal); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { PathMover }; else root.PathMover = PathMover;
})(typeof self !== 'undefined' ? self : this);
