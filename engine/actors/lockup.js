// lockup.js -- Claude 2026-11-30: Lockups (actors 0x151 slow / 0x152 medium / 0x153 fast, the underwater chests of Treasure Trove Cove;
// src/TTC/ch/lockup.c chLockup_update). Closed for 30 / 20 / 10 updates, opens (animation 0xBC, solid from 15 % of it), stays open
// as long, then shuts (closing only while drawn on screen; taken as always drawn). No random numbers.
// Not modelled: pulling Banjo in while it is open (func_8028F428), the first-meeting text.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const TICKS = { 0x151: 0x1E, 0x152: 0x14, 0x153: 0xA };
class Lockup extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'lockup'; this.active = 2500; this.inited = false; this.closedN = 0; this.openN = 0; this.ticks = TICKS[a.id] || 10000; }
  ow() { } die() { }
  steps() { const A = this.anim;
    switch (this.state) {
      case 1: if (!this.inited) { this.setStateDir(1, 0.2, 1); this.collidable = false; this.u38_31 = 0; this.inited = true; }
        this.closedN++; if (!(this.closedN < this.ticks)) { this.closedN = 0; this.setStateDir(2, 0.2, 1); this.u38_31 = 1; } break;
      case 2: if (this.atAnim(0.5)) this.setStateDir(3, 0.5, 1); if (0.15 < A.t) this.collidable = true; break;
      case 3: this.openN++; if (!(this.openN < this.ticks)) { this.openN = 0; this.setStateDir(4, 0.5, 1); } break;
      case 4: case 5: if (this.atAnim(0.99)) { this.setStateDir(1, 0.2, 1); this.collidable = false; this.u38_31 = 0; } break; } }
  fromGame(g) { super.fromGame(g); const L = Buffer.from(g.local, 'hex'); this.closedN = L.readInt32BE(0); this.openN = L.readInt32BE(4); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Lockup }; else root.Lockup = Lockup;
})(typeof self !== 'undefined' ? self : this);
