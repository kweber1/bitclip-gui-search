// honeycomb.js -- Claude 2026-11-30: empty honeycombs and honeycombs (actors 0x47, 0x50; src/core2/code_42CB0.c chHoneycomb_update).
// They turn at 200 degrees a second (the way picked by a random roll when they spawn) and every update roll four random numbers for
// their sparkles (a 3 % roll each). The sparkle particle (engine/bkfx.js shine: its own random numbers) appears when the honeycomb was
// drawn the frame before (engine/bkview.js). Touching one collects it (it is then gone here).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root; const FXM = typeof require !== 'undefined' ? require('../bkfx.js') : root.BKFX;
class Honeycomb extends Subaddie {
  get hurtsPlayer() { return false; }   // Claude 2026-12-01: harmless to touch (the default "hurts" made Banjo take damage from a Jinjo standing on a TTC shock pad)
  constructor(a, env) { super(a, env); this.name = a.id === 0x47 ? 'empty honeycomb' : 'honeycomb'; this.modelAsset = a.id === 0x50 ? 0x363 : 0;   /* ASSET_363_MODEL_HONEYCOMB (bundle_update's push) */ this.inited = false; this.spin = F(200); }
  fromGame(g) { super.fromGame(g); this.inited = true; if (g.lifetime === 200 || g.lifetime === -200) this.spin = F(g.lifetime); }   // lifetime_value holds the turn rate
  onTouchPlayer() { this.dead = true; this.collidable = false; } ow() { this.onTouchPlayer(); } die() { this.onTouchPlayer(); }
  steps() { if (typeof process !== 'undefined' && process.env.HC_TRACE) console.log('    hc gt ' + this.env.globalTimer + ' pos ' + this.pos.map(v => v.toFixed(2)) + ' b ' + (this.bundle ? [this.bundle.st, this.bundle.vx, this.bundle.vy, this.bundle.vz].map(v => +(+v).toFixed(1)) : '-'));
    if (!this.inited) { this.spin = this.rand.f() < 0.5 ? F(200) : F(-200); this.inited = true; }
    let y = F(this.yaw + F(this.env.dt * this.spin)); if (y >= 360) y = F(y - 360); if (y < 0) y = F(y + 360); this.yaw = this.yawIdeal = y;
    for (let i = 0; i < 4; i++) if (this.rand.f() < 0.03 && this._dr && this._dr.drawn && this.env.fx) FXM.shine(this.env.fx, this, i + 5); }   // a sparkle (common particle 8) on model point i + 5 when drawn last frame (marker unk14_21)
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Honeycomb }; else root.Honeycomb = Honeycomb;
})(typeof self !== 'undefined' ? self : this);
