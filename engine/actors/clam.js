// clam.js -- Claude 2026-11-30: Snippet-like hopping clams (actor 0x69, Treasure Trove Cove; src/TTC/ch/clam.c __chClam_updateFunc).
// It hops (animation 0x24, 1 s, falling 5 a update from an upward speed that makes the hop last) toward the nearest blue egg or red
// feather in its territory, or toward Banjo when he is within 1200 and in its territory: speed = distance / (half the updates per
// second), at most 17, along its facing (movement row 4), only if the landing (that far ahead) is in its territory. Otherwise, at the
// start of its idle animation and with a 50 % roll, it hops a random small distance and turns a random amount (randi2 draws); stopped
// by a wall, it turns back next time. It eats an egg or feather it lands on (eating animation, three gulps). Turns 5 an update toward
// its target. Touching Banjo makes him drop an egg and a feather (not modelled here); killed: gone.
// Random numbers in the game's order. Eggs and feathers are the room's own (setup) ones; the ones Banjo shoots are not modelled.
(function (root) {
const F = Math.fround;
const { Subaddie } = typeof require !== 'undefined' ? require('./subaddie.js') : root;
class Clam extends Subaddie {
  constructor(a, env) { super(a, env); this.name = 'clam'; this.active = 4500; this.inited = false; this.u1C0 = 0; this.eat = 0; this.eaten = null; }
  inT(p) { return this.terrIndex(p, this.t25 - 1, this.t18 - 1) !== -1; }   // func_80307258 on its own territory
  idle() { this.setStateDir(1, 0.01, 1); this.anim.once = false; this.anim.dur = F(this.rand.f2(1.9, 2.1)); }   // __chClam_func_80386454
  target(k) { const items = (this.env.items || []).filter(i => !i.gone); let egg = null, ed = Infinity, fea = null, fd = Infinity;   // __chClam_updateFuncTarget
    for (const i of items) { const d = Math.hypot(i.pos[0] - this.pos[0], i.pos[1] - this.pos[1], i.pos[2] - this.pos[2]); if (i.id === 0x52 && d < ed) { ed = d; egg = i; } if (i.id === 0x129 && d < fd) { fd = d; fea = i; } }
    let t = null, d = 0, pl = false;
    if (fd < ed && fd < 16000 && fea && this.inT(fea.pos)) { t = fea.pos; d = fd; }
    else if (ed < fd && ed < 16000 && egg && this.inT(egg.pos)) { t = egg.pos; d = ed; }
    else if (this.nearActive(1200) && this.playerInTerr()) { const p = this.env.player; d = F(Math.sqrt(F(Math.trunc(F(F(F((this.pos[0] - p[0]) ** 2) + F((this.pos[1] - p[1]) ** 2)) + F((this.pos[2] - p[2]) ** 2)))))); t = this.env.feet || p; pl = true; }
    else return false;
    this.speed = F(d / k); this.yawIdeal = F(Subaddie.yawTo(this.pos[0], this.pos[2], t[0], t[2]));
    if (0x11 < this.speed) this.speed = 17; else if (!pl) this.rand.f2(0.9, 1.0); return true; }
  aim(a) { if (!this.t25) return false; this.anim.dur = 1.0; const k = Math.trunc(F(F(this.env.fps || 50) / Math.round(this.env.dt * (this.env.fps || 50))) * 0.5);   // __chClam_rotateTowardTarget
    if (this.u1C0 !== 0 || !this.target(k)) {
      if (this.anim.t < 0.1 && this.rand.f() < 0.5) {
        if (this.u1C0 !== 0) { a *= 2; this.speed = this.rand.i2(0, 8); this.yawIdeal = F(this.yawIdeal + this.rand.i2(-a, a)); }
        else if (this.rand.f() < 0.4) { this.speed = 0; this.yawIdeal = F(this.yawIdeal + this.rand.i2(-a, a)); }
        else { this.speed = this.rand.i2(5, 17); this.yawIdeal = this.yaw; }
        this.u1C0 = 0; }
      else { this.u1C0 = 0; return false; } }
    const f0 = F(this.speed * k); this.vel[1] = F(F(F(0.3 * f0) / k) - F(Math.trunc(Math.trunc(k * -5) / 2)));
    if (this.terrAhead(Math.trunc(this.yawIdeal), Math.trunc(f0))) return true;
    this.u1C0 = 1; this.speed = 0; this.yawIdeal = this.yaw; return false; }
  die() { this.dead = true; this.collidable = false; }
  steps() { const fy = this.state !== 3 ? this.floorAt(this.pos) : this.pos[1];
    if (!this.inited) { this.inited = true; this.anim.dur = 2.0; }
    if (this.state !== 3) { const it = (this.env.items || []).find(i => !i.gone && Math.hypot(i.pos[0] - this.pos[0], i.pos[1] - this.pos[1], i.pos[2] - this.pos[2]) < 30 + 25);   // func_80320EB0 (prop within 30)
      if (it && this.pos[1] <= F(fy + 15) && F(fy - 15) <= this.pos[1]) { this.pos[1] = fy; this.eaten = it.id; this.setStateDir(3, 0.01, 1); this.anim.once = false; this.vel[0] = 0; this.anim.dur = 0.6; it.gone = true; } }
    switch (this.state) {
      case 1: if (this.aim(140)) { this.setStateDir(2, 0.01, 1); this.anim.once = true; this.anim.dur = 1.0; this.rand.f2(1.0, 1.1); } else this.anim.dur = 2.0; break;
      case 2: this.pos[1] = F(this.pos[1] + this.vel[1]); this.vel[1] = F(this.vel[1] - 5);
        if (this.pos[1] <= fy) { this.pos[1] = fy; if (this.atAnim(0.99) || 0.98 < this.anim.t) this.idle(); }
        else if (this.move(4) !== 0) this.u1C0 = 1; break;
      case 3: if (this.atAnim(0.99)) this.vel[0] = F(this.vel[0] + 1);
        if (3 <= this.vel[0]) { this.idle(); break; }
        if (this.atAnim(0.8) && this.vel[0] === 2) { this.rand.f2(0.8, 0.9); break; } break; }
    this.turn(5); }
  fromGame(g) { super.fromGame(g); this.u1C0 = F(g.home[0]); }
}
if (typeof module !== 'undefined' && module.exports) module.exports = { Clam }; else root.Clam = Clam;
})(typeof self !== 'undefined' ? self : this);
