// croctus.js -- Claude 2026-11-30: Croctus (actor 0x1FA, Bubblegloop Swamp's five egg-eating plants; src/BGS/ch/croctus.c chCroctus_update).
// Only the lowest-numbered one left (the setup's selector 1-5) is shown and solid; the others wait hidden. Its mouth opens and closes on
// a fixed cycle: closed 0.7 s, opens (animation 0x14B) to 62 %, stays open 0.13 + 0.175 x (5 - n) s, closes; the open and close
// speed is 0.4 + 0.25 x (5 - n) s for the whole animation. No random numbers. Not modelled: being fed (eggs), the cutscenes and the jiggy.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Croctus extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'croctus'; this.n = a.selector | 0; this.vinit = false; }
  get hidden() { if (this._propOff != null) return !!this._propOff; const L = (this.env.list || []).filter(h => h.id === 0x1FA && !h.dead); return L.some(h => h.n < this.n); }
  get collidable() { return !this.hidden; } set collidable(v) { }
  get propOff() { return this._propOff != null ? !!this._propOff : this.hidden; }   // the waiting ones have their prop switched off: the game does not update them (the savestate says which)
  ow() { } die() { }
  dur() { this.anim.dur = F(0.4 + 0.9999999999999999 * (F(5 - this.n) * 0.25)); }   // func_80387C90
  steps() { const dt = this.env.dt;
    if (!this.vinit) { this.vinit = true; this.setStateDir(this.state, 0, 1); this.lifetime = 0; return; }   // func_803289EC(this, 0, 1)
    switch (this.state) {
      case 1: this.lifetime = F(this.lifetime + dt); if (0.7 <= this.lifetime) { this.setStateDir(2, 0, 1); this.dur(); this.lifetime = 0; } break;
      case 2: if (this.atAnim(0.62)) this.setStateDir(3, 0.62, 1); break;
      case 3: this.lifetime = F(this.lifetime + dt); if (this.lifetime >= 0.13 + 0.7 / 4 * (5 - this.n)) { this.setStateDir(4, 0.62, 1); this.dur(); this.lifetime = 0; } break;
      case 4: if (this.atAnim(0)) this.setStateDir(1, 0, 1); break; } }
  fromGame(g) { super.fromGame(g); this.vinit = !!g.volatileInit; }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Croctus }; else root.Croctus = Croctus;
})(typeof self !== 'undefined' ? self : this);
