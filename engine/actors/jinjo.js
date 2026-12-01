// jinjo.js -- Claude 2026-11-30: Jinjos (actors 0x5E-0x62; src/core2/ch/jinjo.c chJinjo_update).
// Each stands on its spot; every update a 1.5 % roll makes it wave (with both hands when Banjo faces it within 55 degrees, else one);
// when Banjo is more than 22.5 degrees off its facing it hops round toward him (80 degrees a second). Touching Banjo collects it (it is
// then gone here; the game's fly-away and its particles are not modelled). Random numbers in the game's order while it stands.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
let ACOS = null; try { if (typeof require !== 'undefined') ACOS = require('../bkcol.js').ml_acosf; } catch (e) { }
function yawTo(s, t) { const d = [F(t[0] - s[0]), 0, F(t[2] - s[2])]; const h = F(Math.sqrt(F(F(d[2] * d[2]) + F(d[0] * d[0])))); if (h < 0.01) return 0;   // func_80257F18
  let y = ACOS ? ACOS(F(d[0] / h)) : F(Math.acos(d[0] / h) * 180 / Math.PI); if (d[2] < 0) y = F(180 - y); if (d[0] < 0) y = F(360 - y); return y; }
const s16 = v => ((Math.trunc(v) + 0x8000) & 0xFFFF) - 0x8000, u16 = v => Math.trunc(v) & 0xFFFF;
class Jinjo extends Subaddie {
  get hurtsPlayer() { return false; }   // Claude 2026-12-01: harmless to touch (the default "hurts" made Banjo take damage from a Jinjo standing on a TTC shock pad)
  constructor(a, env) { super(a, env); this.name = 'jinjo'; this.inited = false; }
  onTouchPlayer() { if (this.state < 5) { this.dead = true; this.collidable = false; } }                // __chJinjo_collected
  ow() { } die() { }
  steps() { const dt = this.env.dt; if (!this.inited) this.inited = true;
    const eye = this.env.player; const a = yawTo(this.pos, eye); const d = s16(s16(F(this.yaw * 182.04444)) - s16(Math.trunc(F(a * 182.04444))));
    const P = this.env.P, feet = this.env.feet || eye; let sees = false;
    if (P) { const b = u16(F(yawTo(this.pos, feet) * 182.044444)), c = u16(F((P.yaw || 0) * 182.044444)); const t = 0x8000 - u16(b - c); sees = Math.abs(t) < 55 * 182.044444; }   // func_8028AED4
    switch (this.state) {
      case 1: if (this.rand.f() < 0.015) { this.setStateDir(sees ? 3 : 2, 0, -1); this.anim.once = true; } break;
      case 2: case 3: if (this.atAnim(0.99)) { this.setStateDir(1, 0, -1); this.anim.once = false; } break;
      case 4: if (this.atAnim(0.99)) { this.setStateDir(1, 0, -1); this.anim.once = false; }
        else { let y = this.yaw; if (d >= 0) y = F(y - F(80 * dt)); else y = F(y + F(80 * dt)); if (y >= 360) y = F(y - 360); else if (y < 0) y = F(y + 360); this.yaw = y; } break; }
    if (this.state < 4 && !(Math.abs(d) <= 0x1000)) { this.setStateDir(4, 0, -1); this.anim.once = true; } }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Jinjo }; else root.Jinjo = Jinjo;
})(typeof self !== 'undefined' ? self : this);
