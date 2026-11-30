// clanker.js -- Claude 2026-11-30: Clanker (Clanker's Cavern, map 0x0B), ported from the decompilation's src/CC/ma/clanker.c
// (maClanker_update / maClanker_draw / maClanker_setState). Runs in Node (engine) and in the page.
//   const c = new Clanker({ rand, raised, meet: [x, y, z] }); each update: c.update(dt, playerPos); c.selectors(); c.boneOverrides(eyeRefs, playerPos)
// What is exact: the states (1 under water at y 0, 2 lifting +100/s, 3 raised at y 1100), his idle (ASSET_C3, 10 s loop) and bite
// (ASSET_C4, 10 s) switching when Banjo is within 200 of the greeting spot (setup node ACTOR_3B), the screw bulge (bone 0x40 scale toward
// 1.3, fading over 2 s), the fins (bones 0x44-0x49 at +-27 deg yaw under water), the eyes (bones 0x42 / 0x43) following Banjo, the blink
// (selectors 2 and 3, random 0.1-7 s gaps) and the squeak timer (random 3-6 s): both random draws use the game's generator in the same
// order as his code. Not exact yet: the 1-second blend when his animation changes (the game interpolates quaternions; this blends
// angles), and the order of his random draws relative to the room's other actors (that needs every actor of the room simulated).
(function (root) {
const F = Math.fround;
const IDLE = 0xC3, BITE = 0xC4, MODEL = 0x88E;
class Clanker {
  constructor(o = {}) { this.rand = o.rand || null; this.meet = o.meet || [0, -1e6, 0]; this.pos = [5500, 0, 0]; this.state = 0; this.unk8 = 1; this.unk3C = 1; this.unk4C = 0; this.unk50 = 0; this.unk54 = 1;
    this.anim = { id: 0, progress: 0, duration: 0, loops: 0, tdur: 0, tprog: 0, from: null }; this.met = false; this.timeDelta = 0; this.draws = 0;
    this.setState(o.raised ? 3 : 1); }
  setAnim(id, trans, dur) { const a = this.anim; a.from = trans > 0 && a.id ? { id: a.id, progress: a.progress } : null; a.id = id; a.progress = 0; a.duration = dur; a.loops = 0; a.tdur = trans; a.tprog = 0; }
  setState(n) { const cur = this.state; this.state = n; this.timeDelta = 0;
    if (n === 1) this.setAnim(IDLE, 0, 10);
    if (n === 3) { if (cur !== 2) this.setAnim(IDLE, 0, 10); this.pos[1] = 1100; } }
  raise() { if (this.state === 1) this.setState(2); }
  randf2(a, b) { this.draws++; return this.rand ? this.rand.f2(a, b) : (a + b) / 2; }
  // one game update: dt = time_getDelta() (frames / 50 on PAL, frames / 60 on NTSC); player = Banjo's position
  update(dt, player) { if (!this.state) return; dt = F(dt);
    const d = Math.hypot(player[0] - this.meet[0], player[1] - this.meet[1], player[2] - this.meet[2]); const meet = d < 200;
    this.timeDelta = F(this.timeDelta + dt);
    const a = this.anim; if (a.id && a.duration > 0) { a.progress = F(a.progress + F(dt / a.duration)); while (a.progress >= 1) { a.progress = F(a.progress - 1); a.loops++; } }
    if (a.tdur > 0) { a.tprog = Math.min(1, a.tprog + dt / a.tdur); if (a.tprog >= 1) { a.tdur = 0; a.from = null; } }
    if (this.state === 2) this.pos[1] = F(this.pos[1] + F(100 * dt));
    if (this.unk8 > 0) { this.unk8 = F(this.unk8 - F(dt / 2)); if (this.unk8 <= 0) this.unk8 = 0; }
    if (this.state === 1) { if (meet && a.id !== BITE) { this.setAnim(BITE, 1, 10); this.met = true; } if (!meet && a.id === BITE) this.setAnim(IDLE, 1, 10); }
    if (this.state === 2 && this.pos[1] >= 1100) this.setState(3);
    // ml_timer_update: counts down, true when it reaches 0
    this.unk3C = F(this.unk3C - dt); if (this.unk3C <= 0) { this.unk3C = 0; this.unk3C = F(this.randf2(3, 6)); }
    if (this.unk50 === 0) { this.unk54 = F(this.unk54 - dt); if (this.unk54 <= 0) { this.unk54 = 0; this.unk50 = 1; } }
    if (this.unk50) { this.unk4C = F(this.unk4C + this.unk50 * ((dt * 30.0) / 4)); if (this.unk4C > 1) { this.unk50 = -1; this.unk4C = 1; } else if (this.unk4C < 0) { this.unk50 = 0; this.unk4C = 0; this.unk54 = F(this.randf2(0.1, 7)); } } }
  // optional model parts (maClanker_draw): 1 = raised parts, 2 / 3 = eyelids (blink frame), 4-8 = far details (camera x >= 100: shown)
  selectors(camX = 1000) { const far = camX < 100 ? 0 : 1; const s = { 1: this.state === 3 ? 1 : 0, 2: 1, 3: 1, 4: far, 5: far, 6: far, 7: far, 8: far };
    if (far) { const t = Math.trunc(this.unk4C * 3.99 + 1); s[2] = t; s[3] = t; } return s; }
  // bone changes his draw makes on top of the animation: bone id -> { rot: [x, y, z] (deg) | scale: [x, y, z] }; eyes = the two eye
  // reference points (ref 0x10 for bone 0x42, 0x0F for 0x43) from the previous draw
  boneOverrides(eyes, player, baseScale40) { const o = {}; const s = baseScale40 || [1, 1, 1]; o[0x40] = { scale: s.map(v => v + (1.3 - v) * this.unk8) };
    if (this.state === 1) { for (const b of [0x44, 0x45, 0x46]) o[b] = { rot: [0, 27, 0] }; for (const b of [0x47, 0x48, 0x49]) o[b] = { rot: [0, -27, 0] }; }
    [[0x42, eyes && eyes[0x10]], [0x43, eyes && eyes[0x0F]]].forEach(([b, e]) => { if (!e) return; let v = [player[0] - e[0], player[1] - e[1], player[2] - e[2]]; const l = Math.hypot(...v) || 1; v = v.map(x => x / l); o[b] = { rot: [0, v[2] * 45, -v[1] * 45] }; });
    return o; }
}
Clanker.MODEL = MODEL; Clanker.ANIMS = [IDLE, BITE];
if (typeof module !== 'undefined' && module.exports) module.exports = { Clanker }; else root.Clanker = Clanker;
})(typeof self !== 'undefined' ? self : this);
