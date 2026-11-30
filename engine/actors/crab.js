// crab.js -- Claude 2026-11-30: Snippets (Treasure Trove Cove, Clanker's Cavern), black Snippet, Mutie Snippets; ported from the
// decompilation's src/core2/ch/crab.c (chCrab_update). States: 1 idle, 2 wander, 3 turn to Banjo, 4 charge, 5 upside down,
// 6 flipping over, 7 flipping back. Runs its AI only with Banjo within 1900 (ActorInfo unk18). Notices Banjo within 1500 (after its 150-update cool-down), charges at 12 per update, turns away
// (135-175 deg) when it hits a wall or touches Banjo while facing him. Same simplifications as subaddie.js (walls).
// Not simulated: the black Snippet waiting for the castle code, Mutie Snippet dialogs, being flipped by Banjo.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
const TYPES = { 0x67: 'snippet', 0xF2: 'black snippet', 0xF5: 'mutie snippet' };
class Crab extends Subaddie {
  constructor(a, env) { super(a, env); this.active = 1900; this.black = a.id === 0xF2; this.name = TYPES[a.id]; }
  newSpeed() { this.speed = F(this.rand.f2(1.5, 2.3)); }                                                                    // __chCrab_802CB040
  notice() { if (this.black && !this.env.castleCode) return; if (this.u38_31) { this.u38_31--; return; }                     // __chCrab_802CB078
    if (this.nearActive(1500) && (this.black || this.playerInTerr())) { this.speed = 0; this.setState(3); } }
  turnAway() { this.setState(2); this.newSpeed(); this.randYaw(this.yawIdeal, 135, 175); this.u38_31 = 150; }               // __chCrab_802CB140
  onTouchPlayer() { if (this.state === 4 && this.facingYaw(80, this.yawToPlayer())) { this.turnAway(); this.setState(1); } }   // __chCrab_touch
  get hurtsPlayer() { return this.state >= 1 && this.state <= 4; }
  ow() { this.lifetime = F(3); this.setState(6); this.anim.once = true; if (this.markerId === 0x13) this.markerId = 0x16B; if (this.markerId === 0xDD) this.markerId = 0xDE; }   // __chCrab_ow: flipped over
  die() { this.lifetime = F(5); this.collidable = false; this.dead = true; }                                                             // __chCrab_die (despawns)
  filter() { return !(this.black && !this.env.castleCode); }                                                                              // __chCrab_802CB76C
  steps() { const row = this.black ? 0xD : 0;
    switch (this.state) {
      case 1: if (this.maybe(2, 0.03)) this.newSpeed(); this.notice(); break;
      case 2: this.turn(1); if (this.move(row) && this.facing(3)) this.randYaw(Math.trunc(this.yaw), 90, 150); this.maybePos(1, 0, 0.0075); this.notice(); break;
      case 3: this.yawIdeal = F(this.yawToPlayer()); this.turn(4); if (this.facing(3)) { this.setState(4); this.speed = F(12); } break;
      case 4: if ((this.env.globalTimer & 0xF) === 9) this.yawIdeal = F(this.yawToPlayer()); this.turn(7); if (this.move(row)) this.turnAway(); break;
      case 5: this.lifetime = F(Math.max(0, this.lifetime - this.env.dt)); if (this.lifetime === 0) { this.setState(7); this.anim.once = true; if (this.markerId === 0x16B) this.markerId = 0x13; if (this.markerId === 0xDE) this.markerId = 0xDD; } break;
      case 6: if (this.anim.stopped) { if (this.lifetime === 0) this.dead = true; else { this.setState(5); this.anim.once = false; } } break;
      case 7: if (this.anim.stopped) { this.setState(1); this.anim.once = false; } break; } }
}
Crab.TYPES = TYPES;
if (typeof module !== 'undefined' && module.exports) module.exports = { Crab }; else root.Crab = Crab;
})(typeof self !== 'undefined' ? self : this);
