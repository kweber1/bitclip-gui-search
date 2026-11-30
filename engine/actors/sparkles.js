// sparkles.js -- Claude 2026-11-30: actors that only twinkle, for their random numbers (each sparkle is a one-particle emitter of its own,
// engine/bkpart.js: the emitter's spawn-timer randf2 when it is made, then 0..0.01 again, then the particle's 17).
//   0x355-0x358 (src/FP/fpspawnqueue.c func_80391040, Freezeezy Peak's tree decorations): drawn the update before, Banjo moving (his
//     velocity not (0, -1, 0)), every 8th update: a 50 % roll, then randi2(0, 8) (6 for 0x358) picks the model point 5.. it shines at
//   0x1E6 (src/core2/code_55180.c func_802DC208): in the view (50), Banjo moving, every 32nd update: a 10 % roll for a sparkle
// Both run only with Banjo within 3000 (ActorInfo unk18).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const PART = typeof require !== 'undefined' ? require('../bkpart.js') : root.BKPART;
const VW = typeof require !== 'undefined' ? require('../bkview.js') : root.BKVIEW;
// code_55180.c func_802DC110 + D_80368004: scale 0.2..0.4 -> 0.8..1.0, spawn interval 0..0.01, life 0.1..0.12, fade 0 / 0.7, 1 particle
function sparkleEmit(M, pos) { if (!M) return; const e = M.newEmitter(1); e.pos = pos.map(F); e.frames = [1, 6]; e.scale0 = [F(0.2), F(0.4)]; e.scale1 = [F(0.8), F(1.0)];
  e.setInterval(0.0, 0.01); e.life = [F(0.1), F(0.12)]; e.fadeIn = 0; e.fadeOut = F(0.7); e.emitN(1); }
const moving = env => { const P = env.P; if (!P || !P.vel) return true; return !(P.vel[0] === 0.0 && P.vel[1] === -1.0 && P.vel[2] === 0.0); };   // func_80390FC0 / func_802DC188
class TreeSparkle extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'tree sparkle'; this.active = 3000; this.anim = { id: 0, t: 0, dur: 1, stopped: true }; }
  get hurtsPlayer() { return false; }
  steps() { if (!(this._dr && this._dr.drawn)) return; if (!moving(this.env)) return; if ((this.env.globalTimer | 0) & 7) return;
    if (this.rand.f() < 0.5) { const a1 = this.id === 0x358 ? 6 : 8; const i = this.rand.i2(0, a1) + 5; const p = (this.refPoint && this.refPoint(i)) || this.pos; sparkleEmit(this.env.pem, p); } }
}
class SparkleSpot extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'sparkle'; this.active = 3000; this.anim = { id: 0, t: 0, dur: 1, stopped: true }; }
  get hurtsPlayer() { return false; }
  steps() { const v = this.env.lastView; const V = v ? new VW.View(v.pos, v.rot) : null;
    if (V && V.sphere(this.pos, 50.0) && moving(this.env) && !((this.env.globalTimer | 0) & 0x1F) && this.rand.f() < 0.1) sparkleEmit(this.env.pem, this.pos); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { TreeSparkle, SparkleSpot, sparkleEmit }; else Object.assign(root, { TreeSparkle, SparkleSpot });
})(typeof self !== 'undefined' ? self : this);
