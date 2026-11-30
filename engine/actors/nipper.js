// nipper.js -- Claude 2026-11-30: Nipper (actor 0x117, the giant crab of Treasure Trove Cove; src/TTC/ch/nipper.c __chNipper_updateFunc).
// He waits until Banjo is within 1300 and active, in front of him (within 35 degrees of his facing) and not beyond x -5680; then he
// attacks (animation 0xBF, two snaps: 1.2 s, 1.05 s after one hit, 0.9 s after two), and between attacks waits vulnerable (0xBD) for
// 120 / 80 / 40 updates. Hit while vulnerable (collision table): ow (1.3 s), then back to attacking; the third hit kills him.
// Uses his touch, ow and die scripts; his marker is 0x16C for the part Banjo can hurt. No random numbers.
// Not modelled: the first-meeting text and camera (he goes straight to attacking), the music.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Nipper extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'nipper'; this.inited = false; this.lifetime = 120; this.snaps = 0; }
  attack() { this.setStateDir(3, 0, -1); this.anim.once = false; this.snaps = 0;   // __chNipper_setAnimationDuration (subaddie_set_state_looped)
    const k = Math.trunc(this.lifetime); if (k === 120) this.anim.dur = 1.2; else if (k === 80) this.anim.dur = 1.05; else if (k === 40) this.anim.dur = 0.9; }
  shows() { const d = F(this.yaw - this.yawToPlayer()); const p = this.env.feet || this.env.player; if (p[0] < -5680) return false; return this.nearActive(1300) && -35 < d && d < 35; }
  hurt() { this.setStateDir(4, 0.01, 1); this.anim.once = true; }
  die() { if (this.lifetime === 40) { this.setStateDir(6, 0.01, 1); this.anim.once = true; return; } if (this.lifetime === 80) { this.hurt(); this.lifetime = 40; return; } this.hurt(); this.lifetime = 80; }   // __chNipper_dieFunc
  markerFor(v) { return v === 1 ? 0x16C : 0xA5; }   // __chNipper_determineMarkerId
  ow() { }
  steps() { const A = this.anim;
    switch (this.state) {
      case 1: if (!this.inited) { this.setStateDir(1, 0.01, 1); this.lifetime = 120; this.inited = true; } if (this.shows()) this.attack(); break;
      case 2: if (!this.shows()) { this.setState(1); A.once = false; break; } if (this.lifetime <= this.u38_31) { this.attack(); break; } this.u38_31++; break;
      case 3: if (this.atAnim(0.99)) this.snaps++; if (2 <= this.snaps) { this.setState(2); A.once = false; this.u38_31 = 0; } break;
      case 4: if (this.atAnim(0.99)) this.attack(); break;
      case 6: this.collidable = false; if (this.atAnim(0.6)) break; if (this.atAnim(0.99)) this.setStateDir(7, 0.01, 1); break;
      case 7: this.collidable = false; break; } }
  fromGame(g) { super.fromGame(g); this.snaps = Math.trunc(F(g.home[0])); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Nipper }; else root.Nipper = Nipper;
})(typeof self !== 'undefined' ? self : this);
