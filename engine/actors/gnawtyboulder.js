// gnawtyboulder.js -- Claude 2026-11-30: the boulder in front of Gnawty's house in Click Clock Wood (actor 0x2AC, src/CCW/ch/gnawtyboulder.c).
// A beak barge, beak buster, wonderwing or 5 eggs break it (its "ow" in the game's collision table; Banjo bounces off as the table says):
// it is gone at once, and so is its collision (the solid actor prop the savestate holds for it: mapactors.js gives it `solids`).
// Not modelled: the cutscene that follows (the camera and Banjo held still for 4 s), the smoke and rock particles (they use random numbers).
(function (root) {
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class GnawtyBoulder extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: [] }), env); this.name = 'gnawty boulder'; this.vinit = false; this.state = 0; this.solids = []; }
  setSolid() { for (const p of this.solids) p.off = !!this.dead; if (this.solids.length && this.world) { this.world._anyOff = true; } }
  onTouchPlayer() { } die() { }
  ow() { if (this.state === 1) { this.state = 2; this.dead = true; this.collidable = false; this.setSolid(); } }   // chGnawtyBoulder_die (its "ow" slot) -> state 2: marker_despawn
  update() { if (!this.vinit) { this.vinit = true; this.state = 1; } }
  save() { const W = this.world, S = this.solids; this.world = null; this.solids = null; const s = super.save(); this.world = W; this.solids = S; delete s.world; delete s.solids; return s; }
  restore(s) { super.restore(s); this.setSolid(); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { GnawtyBoulder }; else root.GnawtyBoulder = GnawtyBoulder;
})(typeof self !== 'undefined' ? self : this);
