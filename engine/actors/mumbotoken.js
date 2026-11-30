// mumbotoken.js -- Claude 2026-11-30: a Mumbo token (actor 0x2D, src/core2/ch/mumbotoken.c chMumboToken_update): while it was drawn the
// frame before (marker unk14_21, engine/bkview.js), a 10 % roll each update makes a white sparkle (common particle 0x11, engine/bkfx.js)
// at a random point around it (x +-30, 25..55 up, z +-30). Touching it collects it (gone here; the score and text box are not simulated).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const FXM = typeof require !== 'undefined' ? require('../bkfx.js') : root.BKFX;
class MumboToken extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'mumbo token'; this.anim = { id: 0, t: 0, dur: 1, stopped: true }; }
  onTouchPlayer() { this.dead = true; this.collidable = false; } ow() { this.onTouchPlayer(); } die() { this.onTouchPlayer(); }
  get hurtsPlayer() { return false; }
  update() { if (this.dead) return;
    if (this._dr && this._dr.drawn && this.rand.f() < 0.1) { const p = [F(this.pos[0] + F(this.rand.f2(-30.0, 30.0))), F(this.pos[1] + F(this.rand.f2(25.0, 55.0))), F(this.pos[2] + F(this.rand.f2(-30.0, 30.0)))];
      if (this.env.fx) FXM.sparkle(this.env.fx, p); } }
}
// a jiggy (actor 0x46, src/core2/ch/jiggy.c chjiggy_update): turns at 230 degrees a second; while drawn the frame before, four 1.5 %
// rolls each update for a shine on its model points 5..8 (common particle 8). Touching it collects it (gone here).
class Jiggy extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'jiggy'; this.anim = { id: 0, t: 0, dur: 1, stopped: true }; this.state = 1; }
  onTouchPlayer() { this.dead = true; this.collidable = false; } ow() { this.onTouchPlayer(); } die() { this.onTouchPlayer(); }
  get hurtsPlayer() { return false; }
  update() { if (this.dead) return;
    if (this._dr && this._dr.drawn) for (let i = 0; i < 4; i++) if (this.rand.f() < 0.015 && this.env.fx) FXM.shine(this.env.fx, this, i + 5);
    if (this.state === 1) { this.state = 2; return; }
    if (this.state === 2) { let y = F(this.yaw + F(this.env.dt * 230.0)); if (360.0 <= y) y = F(y - 360.0); this.yaw = y; this.yawIdeal = y; } }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { MumboToken, Jiggy }; else Object.assign(root, { MumboToken, Jiggy });
})(typeof self !== 'undefined' ? self : this);
