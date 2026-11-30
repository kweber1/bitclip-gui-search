// honeycomb.js -- Claude 2026-11-30: empty honeycombs and honeycombs (actors 0x47, 0x50; src/core2/code_42CB0.c chHoneycomb_update).
// They turn at 200 degrees a second (the way picked by a random roll when they spawn) and every update roll four random numbers for
// their sparkles (a 3 % roll each). The sparkle particle itself (and the random numbers it takes) only appears when the honeycomb was
// drawn the frame before, which needs the game's camera: not simulated. Touching one collects it (it is then gone here).
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Honeycomb extends Subaddie {
  constructor(a, env) { super(a, env); this.name = a.id === 0x47 ? 'empty honeycomb' : 'honeycomb'; this.inited = false; this.spin = F(200); }
  fromGame(g) { super.fromGame(g); this.inited = true; if (g.lifetime === 200 || g.lifetime === -200) this.spin = F(g.lifetime); }   // lifetime_value holds the turn rate
  onTouchPlayer() { this.dead = true; this.collidable = false; } ow() { this.onTouchPlayer(); } die() { this.onTouchPlayer(); }
  steps() { if (!this.inited) { this.spin = this.rand.f() < 0.5 ? F(200) : F(-200); this.inited = true; }
    let y = F(this.yaw + F(this.env.dt * this.spin)); if (y >= 360) y = F(y - 360); if (y < 0) y = F(y + 360); this.yaw = this.yawIdeal = y;
    for (let i = 0; i < 4; i++) this.rand.f(); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Honeycomb }; else root.Honeycomb = Honeycomb;
})(typeof self !== 'undefined' ? self : this);
