// bkrand.js -- Claude 2026-11-24: the game's random number generator (core2/rand.c randf), bit for bit.
// State = three s32 words (US 1.0 D_803860E0 / E4 / E8; PAL 0x80386AC0 / C4 / C8). The game resets it only at power-on and when
// an attract demo starts (rand_reset); it is NOT reset when a room loads, so a room's random things (water bob phase at load,
// particles, enemies) follow from the words the generator holds at that moment.
//   new Rand([e0, e4, e8])   from a savestate (bkstate.js .rng)        Rand.seeded(n)  = the game's rand_seed(n): reset, then n calls
//   .f() = randf()   .f2(min, max) = randf2   .i2(min, max) = randi2   .shuffle() = rand_shuffle   .state() -> [e0, e4, e8]
(function (root) {
const F = Math.fround;
class Rand {
  constructor(s) { this.e0 = (s ? s[0] : 0x86D) | 0; this.e4 = (s ? s[1] : 0x2c060731) | 0; this.e8 = (s ? s[2] : 0x19f0458b) | 0; this.calls = 0; }
  static seeded(n) { const r = new Rand(); for (let i = 0; i < n; i++) r.f(); r.calls = 0; return r; }
  state() { return [this.e0, this.e4, this.e8]; }
  clone() { const r = new Rand([this.e0, this.e4, this.e8]); r.calls = this.calls; return r; }
  f() { this.calls++; if (this.log) this.log.push(this.tag || '?'); let out;   // log / tag: who drew it (check/actors_check.js RNG_PROF)
    if (this.e4 & 3) { const e8 = this.e8; this.e8 = (this.e8 + 1) | 0; this.e4 = (e8 + (this.e4 >> 2) + (this.e0 >> 6)) | 0; out = (((this.e0 + this.e4) | 0) % 0x2710) / 10000.0; }
    else { this.e0 = (Math.imul(this.e0, 0xCDD) / 100) | 0;   /* s32 multiply (wraps), then signed divide towards zero */
      this.e4 = (this.e4 + (this.e0 >> 8) + (this.e8 >> 13)) | 0; this.e8 = Math.imul(this.e8, this.e4 & 0x30f1); this.e8 = (this.e8 ^ 0x3fffffff) >> 2; this.e8 &= 0x7fffff;
      this.e4 = (this.e4 + this.e8) & 0xfffff; this.e0 ^= this.e4; this.e0 = (this.e0 >> (this.e8 & 3)) & 0x3fffffff; out = (this.e0 % 0x186A0) / 100000.0; }
    return F(out); }
  f2(min, max) { min = F(min); max = F(max); return F(min + F(this.f() * F(max - min))); }
  i2(min, max) { return Math.trunc(F(min + F(this.f() * F(max - min)))); }
  shuffle() { const t = this.tag; this.tag = 'shuffle'; this._shuffle(); this.tag = t; }
  _shuffle() { const start = Math.trunc(F(this.f() * 3.0)); for (let i = 2 + start; i !== 0; i--) this.f(); }
}
const api = { Rand, ADDR: { PAL: 0x386AC0, NTSC: 0x3860E0 } };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKRAND = api;
})(this);
