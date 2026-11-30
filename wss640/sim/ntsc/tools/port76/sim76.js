// sim76.js -- Claude 2026-11-08: emulator-free replacement of bk_76_twirl_dump2.lua (640 note-door room, PAL, TW_DT2 lockstep).
// From a start state (row 0 of a bk_76_trace.lua trace = the spot's preledge state after the user's rows 1..100) it plays the same
// frame-level input script (first-person twirl, settle, the user's rows 216..596, swim-down Up for R frames, release, 20 updates) and
// writes the same per-variant stops (GPU SW_FULL rows) the emulator dump writes. Player: bkmove.js; camera: cam76.js (follow + rail).
'use strict';
const fs = require('fs'), zlib = require('zlib'); global.self = global;
const ROOT = __dirname + '/../..';
const BK = require(ROOT + '/bkcol.js'); global.BK = BK; const BM = require(ROOT + '/bkmove.js'); const { Cam76, camFromHex } = require('./cam76.js');
const F = Math.fround; const { S, lib } = BM; const PHYS = lib.PHYS;
const hf = (h) => Buffer.from(h, 'hex').readFloatBE(0);
// ---- world
let WC = null, WB = null;
function worlds() { if (WC) return; const raw = zlib.gunzipSync(fs.readFileSync(ROOT + '/data/map0x76.gz.wasm'));   // older room files are JSON, the published ones are the compact BKB1 format
  const room = raw.toString('latin1', 0, 4) === 'BKB1' ? require(__dirname + '/../../../../../engine/bkb.js').decode(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length)) : JSON.parse(raw);
  const opa = BK.load_model(room.opa, 'opa'), xlu = room.xlu ? BK.load_model(room.xlu, 'xlu') : null;
  WC = new BK.World(opa, xlu, BK.load_props((room.props || []).filter(p => p.kind === 'model_prop')), 0x76);
  WB = new BK.World(opa, xlu, BK.load_props(room.props || []), 0x76); }
// ---- first-person look (bs/dronelook.c, nc/ba/1p.c); trot variant 0x9A (in the trot set: no model flip)
const DRONE = lib.addState('TROT_DRONE', 0x9A);
lib.INIT[DRONE] = function () { this.setUpdateTypes(1, 3, PHYS.NORMAL); this.thv = 0; this.vel = [F(0), F(0), F(0)];
  this.fp = { state: 1, timer: F(1), eye: lib.mlNormalizeAngle(F(this.yaw + 180)) }; };
lib.UPDATE[DRONE] = function () { let n = 0; const fp = this.fp;
  if (fp.state === 2) { let e = F(fp.eye - F(F(this.stick.x * F(90)) * this.dt)); fp.eye = lib.mlNormalizeAngle(e); this.setIdeal(F(e + 180));
    let ex = this.pressed('A') || this.pressed('B') || this.pressed('Cu');
    if (!this.inWater && !this.isAboveFloorBy(25)) ex = true;
    if (ex) n = S.TROT_IDLE; }
  this.setState(n); };
lib.END[DRONE] = function () { this.fp.state = 3; };
const _readInput = BM.Player.prototype.readInput;
BM.Player.prototype.readInput = function (inp) { for (const k of ['Cu', 'Cd']) { if (!this.keys[k]) this.keys[k] = [0, 1]; const h = !!inp[k]; const c = this.keys[k]; c[0] = h ? c[0] + 1 : 0; c[1] = c[0] ? 0 : c[1] + 1; }
  return _readInput.call(this, inp); };
BM.Player.prototype.trotNext = function (n) { // func_802A8D84 (with the first-person check)
  if (this.stick.zone > 0) n = S.TROT_WALK; if (this.pressed('Cu')) n = DRONE; if (this.shouldFall()) n = S.TROT_FALL; if (this.released('Z')) n = S.TROT_EXIT;
  if (this.pressed('A')) n = S.TROT_JUMP; if (this.shouldSlideTrot()) n = S.TROT_SLIDE; return n; };
// ---- deep copy (keeps prototypes, shares the worlds)
function clone(o, seen = new Map()) { if (o === null || typeof o !== 'object') return o; if (o === WB || o === WC || o instanceof BK.World) return o; if (seen.has(o)) return seen.get(o);
  if (ArrayBuffer.isView(o)) { const c = o.slice(); seen.set(o, c); return c; }
  if (Array.isArray(o)) { const c = []; seen.set(o, c); for (const v of o) c.push(clone(v, seen)); return c; }
  const c = Object.create(Object.getPrototypeOf(o)); seen.set(o, c); for (const k of Object.keys(o)) c[k] = (k === 'world' || k === 'W') ? o[k] : clone(o[k], seen); return c; }
// ---- start state from a trace's first row
function startFromTrace(file) { const lines = fs.readFileSync(file, 'utf8').replace(/\r/g, '').split('\n', 12); const gi = lines[0].split(',').indexOf('gt'); let phaseRow = 2; for (let j = 2; j < lines.length; j++) if (lines[j].split(',')[gi] !== lines[j - 1].split(',')[gi]) { phaseRow = j - 1; break; } const H = lines[0].split(','); const c = lines[1].split(','); const r = {}; H.forEach((h, i) => r[h] = c[i]);
  const pf = (a) => hf(r.player.substr((a - 0x8037C800) * 2, 8));
  return { phaseRow, yawU: pf(0x8037D06C), yawB: [pf(0x8037D070), pf(0x8037D074)], bf62: parseInt(r.player.substr((0x8037C932 - 0x8037C800) * 2, 2), 16) !== 0, pos: [hf(r.x), hf(r.y), hf(r.z)], vel: [hf(r.vx), hf(r.vy), hf(r.vz)], yaw: hf(r.yaw), yawI: hf(r.yawI), state: parseInt(r.state, 16), gt: +r.gt, cammod: r.cammod }; }
// ---- the dump script, frame by frame: [sx, sy, keys]
const KEYS = [['A', 5], ['B', 6], ['Z', 7], ['Start', 8], ['L', 9], ['R', 10], ['Cu', 11], ['Cd', 12], ['Cl', 13], ['Cr', 14]];
let ROWS = null;
function liveRows(file) { if (ROWS) return ROWS; ROWS = {}; for (const l of fs.readFileSync(file, 'utf8').replace(/\r/g, '').split('\n')) { const t = l.split(','); if (t[0] === '4') ROWS[+t[1]] = t; } return ROWS; }
function rowFrame(t) { const k = {}; for (const [n, i] of KEYS) if (t[i - 1] === '1') k[n] = true; return [+t[2], +t[3], k]; }   // KEYS hold the Lua (1-based) column numbers
function preScript(d, Fn, o, rows) { const fr = []; const st = (sx, sy, keys) => fr.push([sx, sy, Object.fromEntries((keys || []).map(k => [k, true]))]);
  const sx = d === 'L' ? -80 : 80;
  const TS = 1.2; const span = (a, b, fn) => { const n = Math.ceil((b - a + 1) * TS); for (let j = 0; j < n; j++) { const v = Math.min(b, a + Math.floor(j / TS)); fn(v); } };   // NTSC: the user's 50 Hz rows stretched to 60 Hz
  if (d === 'N') { span(101, 215, (v) => fr.push(rowFrame(rows[v]))); }
  else { for (let i = 0; i < 3; i++) st(0, 0, ['Z', 'Cu']); for (let i = 0; i < 60; i++) st(0, 0, ['Z']); for (let i = 0; i < Fn - 1; i++) st(sx, 0, ['Z']); st(sx, 0, ['Z', 'Start']);
    for (let i = 0; i < 40; i++) st(0, 0, ['Z']); for (let i = 0; i < 6; i++) st(0, 0, ['Z', 'Start']); for (let i = 0; i < 30; i++) st(0, 0, ['Z']); for (let i = 0; i < 3; i++) st(0, 0, ['Z', 'Cu']); for (let i = 0; i < 60; i++) st(0, 0, ['Z']); }
  for (let i = 0; i < (o.settle || 0); i++) st(0, 0, ['Z']);
  const tap = (n, key) => { if (n > 0) { for (let k = 0; k < n; k++) { for (let i = 0; i < 3; i++) st(0, 0, ['Z', key]); for (let i = 0; i < 20; i++) st(0, 0, ['Z']); } for (let i = 0; i < 60; i++) st(0, 0, ['Z']); } };
  tap(o.zoom || 0, o.camkey || 'Cd'); for (let i = 0; i < (o.settle2 || 0); i++) st(0, 0, ['Z']);
  tap(o.zoom2 || 0, o.camkey2); for (let i = 0; i < (o.settle3 || 0); i++) st(0, 0, ['Z']);
  // bk_76_diagdump.lua: from row 484 the stick is the swim-down diagonal (o.dive = [dx, dy])
  const nPre = fr.length; span(216, 596, (v) => { const r = rowFrame(rows[v]); if (o.dive && v >= 484) { r[0] = o.dive[0]; r[1] = o.dive[1]; } fr.push(r); });
  return { frames: fr, nPre, f0: fr.length + 1 }; }   // trace row numbers: frames[i] is row i+1; f0 = first swim-down row
// ---- the game's frame -> update schedule: an update on every other row (phase from the start), reading the previous row's input;
// a Start press read by an update pauses after it; a new Start press while paused resumes on the first in-phase row >= press + 35;
// the second resume is followed by one long (4-frame) update slot (BizHawk; no effect with TW_DT2 except one skipped slot).
class Sched { constructor(phase, lagPause = 2, lagSlot = 1) { this.phase = phase; this.lagPause = lagPause; this.lagSlot = lagSlot; this.paused = false; this.resumeAt = -1; this.pauses = 0; this.skip = false; this.prevStart = false; this.lastStartRow = false; }
  // returns true if row f (1-based) is an update; inp(f) gives row f's input
  isUpdate(f, inp) { if (f === this.flipAt) this.phase ^= 1; const pr = inp(f - 1), st = !!(pr && pr[2].Start);
    if (this.paused) { const cur = inp(f), prv = inp(f - 1); if (this.resumeAt < 0 && cur && cur[2].Start && !(prv && prv[2].Start)) { let r = f + 35; while ((r & 1) !== this.phase) r++; this.resumeAt = r; }
      if (f === this.resumeAt) { this.paused = false; this.resumeAt = -1; this.pauses++; if (this.pauses === this.lagPause) this.skip = this.lagSlot; this.prevStart = st; return true; } return false; }
    if ((f & 1) !== this.phase) return false;
    if (typeof this.skip === 'number' && this.skip > 0) { if (--this.skip === 0) { this.skip = false; return false; } }
    if (st && !this.prevStart) { this.prevStart = st; this.paused = true; return true; }
    this.prevStart = st; return true; } }
module.exports = { worlds, startFromTrace, preScript, liveRows, Sched, clone, DRONE, get WB() { return WB; }, get WC() { return WC; } };
