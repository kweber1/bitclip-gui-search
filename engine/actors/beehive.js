// beehive.js -- Claude 2026-11-30: beehives (actor 0x12, src/core2/ch/beehive.c): sway (idle animation), and break when hit (the
// collision table's die result: claw, barge, egg ...): break animation once, no more collision, removed when it ends. Exact: no random
// numbers in its own code. Not modelled: the honeycombs, steam and wood pieces it spawns (their own actors), the meet-the-hive text.
(function (root) {
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Beehive extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'beehive'; }
  get hurtsPlayer() { return false; }
  die() { this.setState(2); this.anim.once = true; this.collidable = false; }   // chBeehive_die
  steps() { if (this.state === 2 && this.anim.stopped) this.dead = true; }       // func_80326310
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Beehive }; else root.Beehive = Beehive;
})(typeof self !== 'undefined' ? self : this);
