// dialog.js -- Claude 2026-11-30: the game's text boxes (src/core2/gc/dialog.c gcdialog_*, src/core2/gc/zoombox.c gczoombox_*) for their
// timing: when a text opens, how long each line takes to print and scroll, and on which update the box has closed and the caller's
// callback runs (an actor waiting for its text: Gruntilda's end of phase 1 ...). Nothing is drawn; the portrait's mouth animation and its
// voice sounds are left out (they draw random numbers in the game: gczoombox_draw / func_80315C90 -- not counted here).
// Texts: data/dialog/<US|PAL>.json from tools/dialog_texts.js, keyed by the decompilation's (US) text numbers.
// Order in the game's update (gsworld_update): actors, Banjo, eggs, ..., then func_80310D2C (queued texts / dialog_update + both boxes).
// Input per update: { A, B, Z } as the controller's face / side button state for this update (A, B: pressed this update; Z: held),
// frames = the update's video frames (time_getDeltaReal_frames), dt = time_getDelta.
(function (root) {
const F = Math.fround;
const AC = typeof require !== 'undefined' ? require('./bkmove.js') : root.BKMOVE;
const ONCE = AC.ONCE, STOPPED = AC.STOPPED;
const SLIDE = [70, 35, 18, 9, 4, 2, 1];   // D_8036D924
const MAX_STR = 8;   // ZOOMBOX_MAX_STRING_COUNT
const strlen = s => { let n = 0; while (n < s.length && s[n] !== 0) n++; return n; };   // bk_strlen on a byte array
const big = s => s[0] === 0xFD && s[1] === 0x6A;   // func_8031B604
function printLen(s, len) { let n = 0, skip = false; for (let i = 0; i < len; i++) { if (s[i] === 0xFD) skip = true; else if (!skip) n++; else skip = false; } return n; }   // __get_str_print_len
function lineBreak(s, w) { let i = strlen(s); while (i > 0 && (w < printLen(s, i) || s[i] !== 0x20)) i--; return i; }   // _gczoombox_findLineBreak
const punct = (c, b) => b ? (c === 1 || c === 0x34 || c === 0x40 || c === 0x42) : (c === 0x2E || c === 0x21 || c === 0x2C || c === 0x2D || c === 0x3F);   // func_803156F0
const u8 = v => v & 0xFF, s8 = v => (v << 24) >> 24, s16 = v => (v << 16) >> 16;

class Zoombox {   // gczoombox_new(y, portrait, arg2, top, callback)
  constructor(y, portrait, arg2, top, cb) {
    this.cb = cb; this.state = 0xB; this.portrait = portrait; this.u134 = 0; this.strCnt = 0; this.cur = 0; this.u139 = arg2; this.u13A = 0x20; this.raw = [];
    this.u15E = 0; this.u15D = 0; this.f19 = 0; this.u15C = 0; this.u160 = null; this.u160off = 0; this.u166 = 0; this.u164 = y; this.f24 = top ? 1 : 0;
    this.u181 = 0; this.u18A = 0; this.u180 = 0; this.u18C = F(0); this.u194 = F(0.999); this.u198 = F(1); this.u183 = 0; this.u16C = 0; this.u16E = 0;
    this.f31 = this.f30 = this.f29 = this.f28 = this.f27 = this.f26 = this.f25 = this.f23 = this.f17 = this.f16 = this.f14 = this.f13 = 0; this.f11 = 1;
    this.row0 = []; this.row1 = []; this.line = [];
    this.anim = new AC.AnimCtrl(); this.anim.reset(); this.anim.id = 0x138; this.anim.go();   // ASSET_138_ANIM_ZOOMBOX
    this.setTiming(15, 5, 2, 0.4, 0, 0); }
  setTiming(cps, wait, scroll, animDur, canSpeed, primary) { this.u182 = u8(wait); this.u184 = u8(scroll); this.u190 = F(1.0 / cps); this.anim.dur = F(animDur); this.f12 = canSpeed ? 1 : 0; this.f10 = primary ? 1 : 0; }   // gczoombox_func_803184C8
  call(st) { if (this.u134 !== st) { if (this.cb) this.cb(this.portrait, st); this.u134 = st; } }   // func_80316E84
  setStrings(list) { if ((this.u13A & 4) || !list || !list.length) return false; this.cur = 0; this.strCnt = list.length; this.raw = list.slice(0, MAX_STR); this.u13A |= 4; return true; }   // gczoombox_setStrings
  clearStrings() { this.raw = []; this.strCnt = 0; this.u13A &= ~4 & 0xFF; }   // func_8031843C
  open() { this.u13A |= 1; } close() { this.u13A |= 0x10; } maximize() { this.u13A |= 2; } minimize() { this.u13A |= 8; }
  y14() { return this.f19 ? 0xF : 0xC; }
  setRowY() { if (this.f31 && !this.f26) this.u16C = s16(Math.trunc(0.5 * this.y14() * this.u198 + this.u166)); else { this.u16C = this.u166; this.u16E = s16(this.u16C + this.y14()); } }   // func_80315484
  printed() { if (this.f26 || this.f31) { this.state = 3; this.u181 = s8(this.u182); } else this.state = 4; this.u15E = this.u15C; this.f23 = 0; }   // func_80315524
  openAnim() { this.state = 5; this.anim.type = ONCE; this.anim.dir = 1; this.u134 = 0; this.f16 = 1; this.u13A &= ~2 & 0xFF; }   // func_8031556C
  closeAnim() { this.state = 6; this.anim.type = ONCE; this.anim.dir = 0; this.f16 = 1; this.f23 = 0; this.row0 = []; this.row1 = []; this.f30 = this.f29 = this.f27 = this.f26 = this.f31 = 0; this.u134 = 0; this.u13A &= ~8 & 0xFF; }   // func_803155C8
  slideIn() { this.state = 8; this.u13A &= ~1 & 0xFF; }   // func_80316E08
  slideOut() { this.state = 9; this.u13A &= ~0x10 & 0xFF; }   // func_80316E60
  loadSprite(p) { if (p === this.portrait || (this.state !== 6 && this.state !== 0xA && this.state !== 0xB && this.state !== 9)) return false;   // gczoombox_loadSprite
    if (this.state !== 0xB && this.state !== 9) { this.f14 = 1; this.f13 = 1; } this.portrait = p; return true; }
  update(inp, frames, dt) {   // gczoombox_update
    const A = !!inp.A, Z = !!inp.Z;
    switch (this.state) {
      case 1: {
        if (this.u15D) this.u160off += this.u15C + 1;
        else { this.u160 = this.raw[this.cur]; this.u160off = 0; this.f19 = big(this.u160) ? 1 : 0; this.u166 = s16(Math.trunc((this.f19 ? 0x11 : 0x14) * this.u198 + this.u164)); }
        const s = this.u160.slice(this.u160off); this.u15C = u8(strlen(s));
        if (this.u15C >= 24) { this.u15C = u8(lineBreak(s, 24)); this.u15D = 1; } else this.u15D = 0;
        this.line = s.slice(0, this.u15C);
        if (!this.u15D) this.cur++;
        if (this.u15D || this.cur < this.strCnt) { this.f25 = 0; this.f31 = 0; } else { this.f25 = 1; this.f31 = 1; }
        if (this.f27) { this.f26 = 1; this.f30 = 1; this.f29 = 0; } else this.f26 = 0;
        this.state = 2; this.u180 = 0; this.u15E = 0; this.u18C = F(0); if (this.f19) this.u15E += 2; this.f23 = 1; this.setRowY(); break; }
      case 2: {
        let t = this.u190; if (this.f19) t = F(t * 1.5); if (A && this.f12) t = F(t * 0.5); else if (Z && this.f12) t = F(t * 2.0);
        this.u18C = F(this.u18C + dt);
        while (t < this.u18C && this.u15C >= this.u15E) { this.u15E = u8(this.u15E + 1); if (punct(this.line[this.u15E] | 0, this.f19)) this.u18C = F(this.u18C - ((A && this.f12) ? 0.05 : 0.1)); this.u18C = F(this.u18C - t); }
        if (this.f26) this.f29 = 1; else { this.f27 = 1; this.f30 = 1; }
        if (this.u15C < this.u15E) this.printed(); break; }
      case 3:
        if ((A && this.f12) || this.u181 < 0) { this.state = 4; this.u183 = u8(Math.trunc(0.5 * frames * this.u184)); } else this.u181 = s8(this.u181 - 1); break;
      case 4:
        if (A && this.f12) { this.u183 = u8(Math.trunc(0.5 * frames * (this.u184 + 2))); this.f23 = 0; } else if (this.f12 && Z) this.u183 = u8(Math.trunc(0.5 * frames * (this.u184 - 1)));
        this.f17 = 0;
        if (this.f26 || this.f31) {
          if (this.f25) { this.clearStrings(); this.state = 0xA; }
          if (!this.f23 && !this.f25) { this.f17 = 1; this.u16C = s16(this.u16C - this.u183); this.u16E = s16(this.u16E - this.u183); }
          if (!this.f25 && this.u166 - this.y14() >= this.u16C) { this.u16C = this.u166; this.u16E = s16(this.y14() + this.u16C); this.f30 = 1; this.f29 = 0; this.state = 1; } }
        else if (!this.f23) this.state = 1;
        break;
      case 0xA:
        this.call(3);
        if (this.u13A & 8) { this.f27 = 0; this.closeAnim(); } else if (this.u13A & 4) { this.f25 = 0; this.u134 = 0; this.state = 4; } break;
      case 5:
        if (this.f16) this.anim.update(dt);
        if (this.f16 && this.anim.isAt(this.u194)) { this.anim.type = STOPPED; this.anim.timer = this.anim.anim = this.u194; this.f14 = this.f13 = 0; this.f16 = 0; }
        if (!this.f16) { this.call(2); if (this.u13A & 4) this.state = 1; else if (this.u13A & 8) this.closeAnim(); } break;
      case 6:
        if (this.f16) this.anim.update(dt);
        if (this.f16 && this.anim.stopped()) { this.f14 = this.f13 = 0; this.f16 = 0; }
        if (!this.f16) { this.call(4); if (this.u13A & 0x10) this.slideOut(); else if (this.u13A & 2) this.openAnim(); } break;
      case 7: this.raw = []; this.state = 0; this.strCnt = 0; this.call(6); break;   // func_80315C1C
      case 8:
        if (this.u18A === 6) { this.call(1); if (this.u13A & 2) this.openAnim(); else if (this.u13A & 0x10) this.slideOut(); } else this.u18A++; break;
      case 9:
        if (this.u18A === 0) { this.call(5); if (this.u13A & 0x20) this.state = 7; else if (this.u13A & 1) this.slideIn(); } else this.u18A--; break;
      case 0xB: if (this.u13A & 1) this.slideIn(); break; } }
  closeNow() {   // func_803188B4
    if (this.state === 0 || this.state === 7 || this.state === 9) return false; if (this.state === 6 && this.u134 === 4) return false;
    if (this.state === 8) { this.f16 = 0; this.state = 6; } else if (this.state !== 6) this.closeAnim(); this.clearStrings(); this.u13A &= ~2 & 0xFF; return true; }
}

class Dialog {   // g_Dialog
  constructor(texts) { this.texts = texts || {}; this.reset(); }
  reset() { this.lists = [[], []]; this.zb = [null, null]; this.idx = [0, 0]; this.cmd = [-1, -1]; this.keep = [0, 0]; this.done5 = [0, 0]; this.state = 0; this.flags = 0;
    this.c31 = this.c29 = this.c27 = this.c25 = 0; this.n15 = 0; this.active = 0; this.max6 = true; this.confirmed = -1; this.queue = []; this.text = -1; this.caller = null; this.callback = null; this.trigger = null; this.calls = []; }
  has() { return this.text !== -1; }
  // gcdialog_showDialog(text, flags, pos, marker, callback, trigger): returns whether the text was taken. A text asked for while another
  // shows is queued only with flag 4 or 0x20 (0x20 also closes the one showing).
  show(text, flags, caller, callback, trigger) {
    if (!this.has()) { this.load(text, flags, caller, callback, trigger); return true; }
    if (flags & 0x20) { if (!(this.flags & 0x80)) this.closeAll(); }
    if ((flags & 4) || (flags & 0x20)) { if (this.queue.length < 4) this.queue.push({ text, flags, caller, callback, trigger }); return true; }
    return false; }
  closeAll() { if (this.has()) this.setState(6); else if (this.state !== 6) { this.c25 = 0; for (let i = 0; i < 2; i++) { this.keep[i] = 0; if (this.zb[i]) this.c25 += this.zb[i].closeNow() ? 1 : 0; } if (this.c25) this.state = 6; } }   // func_803114D0
  load(text, flags, caller, callback, trigger) {   // func_80310B1C / loadAndCreateDialogs
    const T = this.texts[text] || [[[-4, [0]]], [[-4, [0]]]]; this.lists = [T[0].map(e => ({ cmd: e[0], str: e[1] })), T[1].map(e => ({ cmd: e[0], str: e[1] }))];
    this.c29 = 0; this.c31 = this.c25 = 0; this.c27 = 0; this.n15 = 0;
    for (let i = 0; i < 2; i++) { const L = this.lists[i]; let j = 0; while (j < L.length && L[j].cmd < -4) j++;
      this.cmd[i] = L.length ? L[0].cmd : -1; this.idx[i] = 0; this.done5[i] = 0; const c = L[j] ? L[j].cmd : -4;
      if (c >= 0) { if (!this.keep[i]) this.zb[i] = new Zoombox(i ? 0 : 0xA0, c + 0xC, 0, i === 1, (p, s) => this.onBox(p, s)); else this.c31++; this.n15++; }
      else if (c < -2) { if (this.keep[i]) { this.zb[i].close(); this.n15++; } else this.zb[i] = null; this.keep[i] = 0; }
      else if (this.keep[i]) { this.n15++; this.c31++; } }
    this.text = text; this.flags = flags; this.active = this.cmd[0] < 0 ? 0 : 1; this.max6 = true; this.confirmed = -1; this.caller = caller || null; this.callback = callback || null; this.trigger = trigger || null;
    this.setState(1);
    if (this.mapFight && text > 0x10EC) this.timing(3, 4, 0x1E); else this.timing(5, 2, 0xF); }   // MAP_90 and not an entering text: 30 characters a second
  timing(wait, scroll, cps) { for (const z of this.zb) if (z) z.setTiming(cps, wait, scroll, 0.4, this.flags & 2, this.flags & 0x80); }   // func_80310A5C
  setState(n) {   // dialog_setState
    if (this.state === 6 && n === 6) return;
    if (n === 1) { for (let i = 0; i < 2; i++) if (this.zb[i] && !this.keep[i]) this.zb[i].open(); }
    else if (n === 5) { for (let i = 0; i < 2; i++) if (this.zb[i] && !this.keep[i]) { this.zb[i].minimize(); this.zb[i].close(); } }
    else if (n === 6) {
      for (let i = 0; i < 2; i++) { const L = this.lists[i]; for (let j = this.idx[i]; L[j] && (L[j].cmd < -4 || L[j].cmd >= 0); j++) if (L[j].cmd === -7 && this.trigger) this.trigger(this.caller, this.text, L[j].str[0]); }
      this.c25 = 0; for (let i = 0; i < 2; i++) { this.keep[i] = 0; if (this.zb[i]) this.c25 += this.zb[i].closeNow() ? 1 : 0; } }
    else if (n === 7) { this.finish(); n = 0; }
    else if (n === 8) { this.finish(); for (let i = 0; i < 2; i++) if (!this.keep[i]) this.zb[i] = null; }
    this.state = n; }
  finish() { const cb = this.callback, caller = this.caller, text = this.text, conf = this.confirmed; this.clear(); if (cb) this.calls.push(() => cb(caller, text, conf)); }   // func_8030F338 (the callback runs after the boxes' update)
  clear() { this.lists = [[], []]; if (!this.keep[0] && !this.keep[1]) this.zb = [null, null]; this.text = -1; this.n15 = 0; this.flags = 0; this.caller = null; this.callback = null; this.trigger = null; }   // clearDialog
  onBox(p, st) {   // newZoomboxCallback
    if (st === 1) this.c31++;
    else if (st === 3) this.setState(2);
    else if (st === 4) {
      if (this.state === 6) { this.c25--; if (this.c25 === 0) this.setState((this.keep[0] ? 1 : 0) + (this.keep[1] ? 1 : 0) ? 8 : 5); return; }
      const k = (this.keep[0] ? 1 : 0) + (this.keep[1] ? 1 : 0); if (k > this.c29) { this.c29++; if (this.n15 === this.c29 + this.c27) this.setState(8); } }
    else if (st === 6) { this.c27++; if (this.c27 === this.n15) this.setState(7); if (this.n15 === this.c29 + this.c27) this.setState(8); } }
  step() {   // dialog_update
    switch (this.state) {
      case 1: { let n = 0; for (let i = 0; i < 2; i++) if (!this.zb[i]) n++; if (n === 2) this.setState(7); else if (this.c31 === this.n15) { this.c31 = 0; this.setState(2); } break; }
      case 2: { const a = this.active, z = this.zb[a];
        if (!z || z.state === 0 || this.done5[a]) { this.active ^= 1; break; }
        const L = this.lists[a], e = L[this.idx[a]] || { cmd: -4, str: [0] }; this.cmd[a] = e.cmd;
        switch (e.cmd) {
          case -2: if (this.idx[a] === 0) this.c29++; z.minimize(); this.keep[a] = 1; this.done5[a] = 1; this.active ^= 1; this.max6 = true; break;
          case -1: this.keep[a] = 2; this.state = 4; break;
          case -4: z.minimize(); z.close(); this.keep[a] = 0; this.done5[a] = 1; this.active ^= 1; this.max6 = true; break;
          case -7: if (this.trigger) this.trigger(this.caller, this.text, e.str[0]); this.idx[a]++; break;
          case -9: case -8: do { this.idx[a]++; } while (L[this.idx[a]] && (L[this.idx[a]].cmd === -8 || L[this.idx[a]].cmd === -9)); break;
          case -6: { if (this.idx[a]) z.minimize(); if (!this.idx[a] && this.keep[a] === 2) z.minimize(); this.keep[a] = 0; this.idx[a]++; this.active ^= 1; this.max6 = true; break; }
          case -5: z.minimize(); this.keep[a] = 0; this.idx[a]++; this.active ^= 1; this.max6 = true; break;
          case -3: this.keep[a] = 0; this.state = 4; break;
          default:
            if (!strlen(e.str)) { this.idx[a]++; break; }
            if (z.loadSprite(this.cmd[a] + 12)) { z.minimize(); this.max6 = true; }
            if (this.max6) { z.maximize(); this.max6 = false; }
            { let j = this.idx[a]; const S = []; while (L[j] && L[j].cmd === this.cmd[a] && j - this.idx[a] < 8) { S.push(L[j].str); j++; } z.setStrings(S); this.idx[a] = j; }
            this.setState(3); }
        break; }
      case 3: if ((this.flags & 1) && this.input.B1) { this.setState(6); break; } break;   // (L + R + B skip not simulated)
      case 4: if (this.input.A1) this.confirmed = 1; else if (this.input.B1) this.confirmed = 0; if (this.confirmed !== -1) this.setState(this.keep[this.active] ? 8 : 5); break;
      case 7: case 8: this.setState(0); break; }
    for (let i = 0; i < 2; i++) if (this.zb[i]) this.zb[i].update(this.input, this.frames, this.dt); }
  // func_80310D2C, once an update after the actors and Banjo: a queued text starts when none shows, else the dialog runs
  update(input, frames, dt) { this.input = input || {}; this.frames = frames || 2; this.dt = F(dt);
    if (!this.has() && this.queue.length) { const q = this.queue.shift(); this.load(q.text, q.flags, q.caller, q.callback, q.trigger); }
    else this.step();
    const C = this.calls; this.calls = []; for (const f of C) f(); }
  // save / restore for the route search: plain copies; the callbacks stay the same functions (they act on actors restored in place)
  snap() { const o = {}; for (const k of Object.keys(this)) { if (k === 'texts' || k === 'calls' || k === 'input') continue; const v = this[k]; o[k] = k === 'zb' ? v.map(z => z ? zcopy(z) : null) : k === 'lists' ? v : k === 'queue' ? v.map(q => Object.assign({}, q)) : Array.isArray(v) ? v.slice() : v; } return o; }
  restoreSnap(o) { for (const k of Object.keys(o)) { const v = o[k]; this[k] = k === 'zb' ? v.map(z => z ? zcopy(z) : null) : k === 'lists' ? v : k === 'queue' ? v.map(q => Object.assign({}, q)) : Array.isArray(v) ? v.slice() : v; }
    for (const z of this.zb) if (z) z.cb = (p, st) => this.onBox(p, st); this.calls = []; }
}
function zcopy(z) { const c = Object.assign(Object.create(Zoombox.prototype), z); c.anim = Object.assign(Object.create(Object.getPrototypeOf(z.anim)), z.anim); c.raw = z.raw.slice(); return c; }
const api = { Dialog, Zoombox };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.BKDIALOG = api;
})(typeof self !== 'undefined' ? self : this);
