// breakables.js -- Claude 2026-11-30: things an attack breaks (core2/code_4C020.c func_802D3CE8 / code_4C020_breakableObjectSfx, the
// "die" of their collision): wooden doors and hatches (MMM, RBB, TTC, CCW), windows (MMM, RBB ship, CCW Nabnut), the Lair's grates,
// the Rareware box, the ice ball and the glass eye. Which attack breaks which is the game's collision table (engine/actors/collide.js).
// Broken: gone at once (marker_despawn), and so is its collision (`solids`, the actor's own prop, made from its model when the savestate
// does not hold it). The ones that do something else when hit (gate locks, iron gate, brick walls, cobwebs, the coffin lid, the
// picture eyes) are not handled here. Also: Gnawty's den furniture (CCW, code_76C0_ccwGnawtysStuffUpdate), solid, moved to its place.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const BREAK = new Set([0x107, 0x9A, 0x9C, 0x9D, 0x9E, 0xA1, 0xE7, 0xEA, 0x108, 0x263, 0x11F, 0x11A, 0x118, 0x119, 0x22D, 0x22E, 0x123, 0x1F2, 0x1F3, 0x235, 0x236, 0x237, 0x238, 0x239, 0x11E, 0x121, 0xEB, 0xED, 0x270, 0x26E, 0x26F, 0x243]);
class Solid extends Subaddie {
  constructor(a, env) { super(Object.assign({}, a, { anims: a.anims || [] }), env); this.solids = []; this.vinit = false; this.hidden = false; }
  setSolid() { for (const p of this.solids) p.off = !!this.dead; if (this.solids.length && this.world) this.world._anyOff = true; }
  get hurtsPlayer() { return false; }
  onTouchPlayer() { } ow() { }
  save() { const W = this.world, S = this.solids; this.world = null; this.solids = null; const s = super.save(); this.world = W; this.solids = S; delete s.world; delete s.solids; return s; }
  restore(s) { super.restore(s); this.setSolid(); }
}
class Breakable extends Solid {
  constructor(a, env) { super(a, env); this.name = (a.name || 'breakable') + ' (breakable)'; }
  die() { if (this.dead) return; this.dead = true; this.collidable = false; this.setSolid(); }   // code_4C020_breakableObjectSfx: marker_despawn
  update() { if (!this.vinit) this.vinit = true; }
}
class GnawtyStuff extends Solid {   // Gnawty's den, bed and shelves: actor_collisionOff, solid, moved to (325.8, 600, 0) on their first update
  constructor(a, env) { super(a, env); this.name = a.name || "gnawty's den"; this.collidable = false; }
  update() { if (this.vinit) return; this.vinit = true; this.pos = [F(325.8), F(600), 0]; const pr = this.solids[0], BK = this.env.BK; if (pr && BK) { pr.pos = this.pos.map(v => F(Math.trunc(v))); pr.W = BK.w2m(pr.pos, pr.rot, pr.sc); pr.M = BK.m2w(pr.pos, pr.rot, pr.sc); if (this.world) this.world._groups = null; } }
}
GnawtyStuff.SOLID_ANYWHERE = true;
Breakable.isBreakable = marker => BREAK.has(marker);
if (typeof module !== 'undefined' && module.exports) module.exports = { Breakable, GnawtyStuff }; else Object.assign(root, { Breakable, GnawtyStuff });
})(typeof self !== 'undefined' ? self : this);
