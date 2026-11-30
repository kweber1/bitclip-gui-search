// skel.js -- Claude 2026-11-30: the game's skeletal animation player (core2/skeletalanim.c) for actors that animate through it
// (unk148: Grille Chompa, Whipcrack, Teehee, ...): set(id, transition, duration) restarts at 0 keeping the playback type,
// update(dt) runs after the actor's AI each update (code_9E370.c actor loop): loop, once (stops at 0.99999), backwards, stopped.
(function (root) {
const F = Math.fround;
const LOOP = 1, ONCE = 2, BACK = 3, STOP = 4;
class Skel {
  constructor() { this.id = 0; this.p = 0; this.prev = 0; this.dur = 0; this.behavior = LOOP; this.loops = 0; }
  set(id, trans, dur) { this.p = 0; this.dur = F(dur); this.loops = 0; this.id = id; this.prev = 0; }                       // skeletalAnim_set
  setBehavior(b) { this.behavior = b; } setProgress(p) { this.p = F(p); } setDuration(d) { this.dur = F(d); }
  crossed(x) { return this.prev < x && x <= this.p; }                                                                      // the actors' "(prev < x) && (x <= p)" tests
  update(dt) { if (!this.id) return; this.prev = this.p; if (!(this.dur > 0)) return;                                       // skeletalAnim_update
    if (this.behavior === LOOP) { this.p = F(this.p + F(dt / this.dur)); while (this.p >= 1) { this.p = F(this.p - 1); this.loops++; } }
    else if (this.behavior === ONCE && this.loops === 0) { this.p = F(this.p + F(dt / this.dur)); if (this.p >= 1) { this.p = F(0.99999); this.loops++; } }
    else if (this.behavior === BACK && this.p > 0) { this.p = F(this.p - F(dt / this.dur)); if (this.p < 0) this.p = 0; } }
  save() { return Object.assign({}, this); } restore(s) { Object.assign(this, s); }
}
Skel.LOOP = LOOP; Skel.ONCE = ONCE; Skel.BACK = BACK; Skel.STOP = STOP;
if (typeof module !== 'undefined' && module.exports) module.exports = { Skel }; else root.Skel = Skel;
})(typeof self !== 'undefined' ? self : this);
