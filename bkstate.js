// bkstate.js -- Claude 2026-11-19: read a start state for the simulator straight from an emulator savestate.
// Input: a BizHawk savestate (.State) or a BizHawk movie that starts from a savestate (.bk2), plus the user's own ROM (.z64).
// Output: the 8 MB of console RAM (big-endian) and the player / camera / timer values the simulator starts from.
//   node bkstate.js <state or bk2> <rom.z64> [--csv out.csv | --json | --camctl out.json]
// How RAM is found: the game's boot code sits at RAM 0x80000400 and is a copy of ROM 0x1000.., so the first 64 bytes of it are
// searched for in the savestate (as stored, and with each 32-bit word byte-swapped, which is how Mupen64Plus keeps RDRAM on a PC).
// No emulator is needed and nothing from the ROM is stored. Version (PAL / NTSC 1.0 / 1.1 / JP) is read from the ROM header.
'use strict';
const fs = require('fs'), zlib = require('zlib'), cp = require('child_process');
function unzip(buf) { // minimal zip reader: central directory, stored (0) and deflate (8) entries
  let e = buf.length - 22; while (e >= 0 && buf.readUInt32LE(e) !== 0x06054b50) e--; if (e < 0) return null;
  const n = buf.readUInt16LE(e + 10); let p = buf.readUInt32LE(e + 16); const out = {};
  for (let i = 0; i < n; i++) { if (buf.readUInt32LE(p) !== 0x02014b50) break; const method = buf.readUInt16LE(p + 10), csize = buf.readUInt32LE(p + 20), nl = buf.readUInt16LE(p + 28), el = buf.readUInt16LE(p + 30), cl = buf.readUInt16LE(p + 32), lo = buf.readUInt32LE(p + 42);
    const name = buf.toString('utf8', p + 46, p + 46 + nl); const ds = lo + 30 + buf.readUInt16LE(lo + 26) + buf.readUInt16LE(lo + 28); const data = buf.subarray(ds, ds + csize);
    out[name] = () => method === 0 ? data : method === 8 ? zlib.inflateRawSync(data) : (() => { throw new Error('zip method ' + method + ' in ' + name); })(); p += 46 + nl + el + cl; }
  return out; }
function unzstd(d) { if (zlib.zstdDecompressSync) return zlib.zstdDecompressSync(d);
  try { return Buffer.from(require('./vendor/fzstd.js').decompress(new Uint8Array(d))); } catch (e) {}   // bundled pure-JS zstd reader (older Node)
  const r = cp.spawnSync('zstd', ['-d', '-c'], { input: d, maxBuffer: 1 << 28 }); if (r.status === 0) return r.stdout;
  throw new Error('this savestate is zstd-compressed: needs Node 22.15+ (or the fzstd package, or zstd on the PATH)'); }
function coreOf(file) { const buf = fs.readFileSync(file); const z = buf.readUInt32LE(0) === 0x04034b50 ? unzip(buf) : null; if (!z) return { core: buf, names: [] };
  const names = Object.keys(z); const k = names.find(n => /^Core\.bin\.zst$/i.test(n)) || names.find(n => /^Core(\.bin)?$/i.test(n));
  if (!k) throw new Error(/\.bk2$/i.test(file) ? 'this movie starts from power-on, so it holds no savestate: play it in the emulator to the frame you want and save a state there' : 'no Core entry in ' + file + ' (' + names.join(', ') + ')');
  const d = z[k](); return { core: /\.zst$/i.test(k) ? unzstd(d) : d, names, sync: z['SyncSettings.json'] ? z['SyncSettings.json']().toString('utf8') : null }; }
const VERS = { NBKP: 'PAL', NBKE: 'NTSC', NBKJ: 'JP' };
function romInfo(romFile) { const fd = fs.openSync(romFile, 'r'); const b = Buffer.alloc(0x1040); fs.readSync(fd, b, 0, 0x1040, 0); fs.closeSync(fd);
  if (b.readUInt32BE(0) !== 0x80371240) throw new Error('the ROM must be in .z64 (big-endian) format');
  const code = b.toString('latin1', 0x3B, 0x3F), rev = b[0x3F]; const version = VERS[code] ? VERS[code] + (code === 'NBKE' ? (rev ? ' 1.1' : ' 1.0') : '') : null;
  if (!version) throw new Error('not a Banjo-Kazooie ROM (game code ' + code + ')'); return { code, rev, version, sig: b.subarray(0x1000, 0x1040) }; }
function ramOf(core, sig) { const sw = Buffer.alloc(sig.length); for (let i = 0; i < sig.length; i += 4) sw.writeUInt32LE(sig.readUInt32BE(i), i);
  let i = core.indexOf(sig), swapped = false; if (i < 0) { i = core.indexOf(sw); swapped = true; } if (i < 0x400 - 0x400 || i < 0) throw new Error('could not find the game\'s RAM in this savestate (is it a state of this ROM?)');
  const base = i - 0x400; let size = Math.min(0x800000, core.length - base); size &= ~3; const ram = Buffer.from(core.subarray(base, base + size)); if (swapped) ram.swap32(); return { ram, base, swapped }; }
// RAM addresses (offsets into RDRAM). PAL from scripts\bk_cup_simtrace.lua; other versions are added as their tables are checked.
const ADDR = { PAL: { items: 0x386910, idleSeq: 0x37DF10, map: 0x383FB4, abil: 0x37CD70, pos: 0x37CF70, vel: 0x37CE88, yaw: 0x37D060, yawIdeal: 0x37D064, state: 0x37DB34, gtimer: 0x275478, updCount: 0x37F2B8, camYaw: 0x280CE4, camState: 0x37E3C4,
  zoneCnt: 0x36AE44, zonePtr: 0x36AE48, nodes: 0x37DFB0, camSel: 0x37C9E0, camMode: 0x37CA30, wasWater: 0x37C932, cubeList: 0x382970, clanker: 0x38A980, snow: 0x369700, sfxSrc: 0x382E90, splines: 0x3723F0, trk: 0x37CBD0, inWater: 0x37C931, grounded: 0x37C930, actorArr: 0x36EAE0, baAnim: 0x37C8F0, refPts: 0x363BF0, modelCache: 0x36ED40, propModels: 0x382D60, meshVec: 0x386B24, playerMarker: 0x37C940, baFlags: 0x37CBA0, pad: 0x285734,   // camera trigger spheres (gccube.c D_8036A9C4/C8, data = US + 0x480), camera nodes (sNcCameraNodeList), controller (D_8037C010.., D_8037C060..)
  blocks: { cam: [0x37E310, 0x2D4], viewport: [0x280CC0, 0x30], zonesel: [0x37C9E0, 0x20], player: [0x37C800, 0x1400], fp: [0x37E5E4, 0x11C] } },
  // US 1.0: core2 variables are PAL - 0x9D0, the room id PAL - 0x9E0; camera yaw, game timer from core1 (checked on research\ntsc\us10-start.State, 2026-11-20)
  'NTSC 1.0': { items: 0x385F40, idleSeq: 0x37D540, map: 0x3835D4, abil: 0x37C3A0, pos: 0x37C5A0, vel: 0x37C4B8, yaw: 0x37C690, yawIdeal: 0x37C694, state: 0x37D164, gtimer: 0x275618, updCount: 0x37E8E8, camYaw: 0x280EC4, camState: 0x37D9F4,
  zoneCnt: 0x36A9C4, zonePtr: 0x36A9C8, nodes: 0x37D5E0, camSel: 0x37C010, camMode: 0x37C060, wasWater: 0x37BF62, cubeList: 0x381FA0, clanker: 0x389FA0, snow: 0x369280, sfxSrc: 0x3824C0, splines: 0x371E70, trk: 0x37C200, inWater: 0x37BF61, grounded: 0x37BF60, actorArr: 0x36E560, baAnim: 0x37BF20, refPts: 0x363220, modelCache: 0x36E7C0, propModels: 0x382390, meshVec: 0x386144, playerMarker: 0x37BF70, baFlags: 0x37C1D0, pad: 0x285914,
  blocks: { cam: [0x37D940, 0x2D4], viewport: [0x280EA0, 0x30], zonesel: [0x37C010, 0x20], player: [0x37BE30, 0x1400], fp: [0x37DC14, 0x11C] } } };
// the room's camera data and the camera controller's values, for engine/bkcam.js (DynCam): { map, zones, nodes, ctl, wasWater }
function camCtl(ram, A, map) { const u = (a) => ram.readUInt32BE(a & 0x7FFFFF), i32 = (a) => ram.readInt32BE(a & 0x7FFFFF), f = (a) => ram.readFloatBE(a & 0x7FFFFF), v3 = (a) => [f(a), f(a + 4), f(a + 8)]; const isP = (p) => p > 0x80000400 && p < 0x80800000;
  const zones = []; const n = u(A.zoneCnt), zp = u(A.zonePtr);
  if (n > 0 && n < 400 && isP(zp)) for (let i = 0; i < n; i++) { const cnt = u(zp + 12 * i), node = u(zp + 12 * i + 4), q = u(zp + 12 * i + 8); const s = [];
    if (cnt < 2000 && isP(q)) for (let k = 0; k < cnt; k++) { const b = q + 20 * k; s.push([i32(b), i32(b + 4), i32(b + 8), i32(b + 12), (u(b + 16) >>> 1) & 7]); } zones.push({ node, s }); }
  const nodes = {};
  for (let i = 0; i < 0x46; i++) { const w = u(A.nodes + 8 * i), p = u(A.nodes + 8 * i + 4); if (!(w & 0xFF) || !isP(p)) continue; const t = w >>> 8;
    if (t === 3) nodes[i] = { type: 3, pos: v3(p), hs: f(p + 12), vs: f(p + 16), rot: f(p + 20), acc: f(p + 24), close: f(p + 28), far: f(p + 32), pyr: v3(p + 36), flag: u(p + 48) & 7 };
    else if (t === 1) nodes[i] = { type: 1, pos: v3(p), hs: f(p + 12), vs: f(p + 16), rot: f(p + 20), acc: f(p + 24), pyr: v3(p + 28), flag: u(p + 40) & 7 };
    else if (t === 2) nodes[i] = { type: 2, pos: v3(p), pyr: v3(p + 12) };
    else if (t === 4) nodes[i] = { type: 4, id: i32(p) }; }
  const c = A.camSel, m = A.camMode;
  const ctl = { g: i32(c), si: i32(c + 4), node: i32(c + 8), latch: v3(c + 0x10), force: ram[c + 0x1C], pend: ram[m], zoom: ram[m + 1], mode: ram[m + 2], dist: Array.from({ length: 9 }, (_, k) => i32(m + 4 + 4 * k)), t7: 0 };
  // setup props of the room (gccube.c sCubeList -> cubes -> NodeProp, 20 bytes each): the rail camera's trigger boxes (category 4, actor 0x16..0x2A)
  // and rail nodes (actor 0xCC..0xDF), each with its cube; and the room's splines (code_B9770.c D_80371E70: count + points)
  const props = []; let cube = null; const splines = [];
  if (A.cubeList) { const C = A.cubeList, cp = u(C), mn = [i32(C + 8), i32(C + 12), i32(C + 16)], mx = [i32(C + 20), i32(C + 24), i32(C + 28)], cnt = i32(C + 40), w = [i32(C + 48), i32(C + 52), i32(C + 56)];
    if (isP(cp) && cnt > 0 && cnt < 40000 && w.every((x, k) => x === mx[k] - mn[k] + 1) && cnt === w[0] * w[1] * w[2]) { cube = { min: mn, max: mx };
      for (let i = 0; i < cnt; i++) { const a = cp + 12 * i, w0 = u(a), n1 = (w0 >>> 11) & 0x3F, first = w0 & 0x1F, p1 = u(a + 4); if (!n1 || !isP(p1)) continue;
        const c = [i % w[0] + mn[0], Math.floor(i / w[0]) % w[1] + mn[1], Math.floor(i / (w[0] * w[1])) + mn[2]];
        for (let k = 0; k < n1; k++) { const b = (p1 + 20 * k) & 0x7FFFFF, hh = ram.readUInt16BE(b + 6), cat = (hh >>> 1) & 0x3F, actor = ram.readUInt16BE(b + 8);
          if (!((cat === 4 && actor >= 0x16 && actor <= 0x2A) || (actor >= 0xCC && actor <= 0xDF))) continue;
          props.push({ c, k, first: k < first ? 1 : 0, pos: [ram.readInt16BE(b), ram.readInt16BE(b + 2), ram.readInt16BE(b + 4)], rad: hh >>> 7, cat, actor, marker: ram[b + 10], scale: u(b + 12) & 0x7FFFFF }); } } } }
  if (A.splines) { const lp = u(A.splines), n = i32(A.splines + 8); if (isP(lp) && n > 0 && n < 500) for (let i = 0; i < n; i++) { const p = u(lp + 4 * i), c = isP(p) ? u(p) : 0; splines.push(c > 0 && c < 2000 ? Array.from({ length: c }, (_, k) => v3(p + 8 + 12 * k)) : []); } }
  return { map, zones, nodes, ctl, wasWater: ram[A.wasWater], props, cube, splines }; }
function read(stateFile, romFile) { const rom = romInfo(romFile); const { core, names } = coreOf(stateFile); const { ram, base, swapped } = ramOf(core, rom.sig);
  const A = ADDR[rom.version.split(' ')[0] === 'NTSC' ? rom.version : rom.version] || null; const f = (a) => ram.readFloatBE(a), u = (a) => ram.readUInt32BE(a), hx = (a, n) => ram.toString('hex', a, a + n);
  const out = { version: rom.version, ramOffset: base, wordSwapped: swapped, ramBytes: ram.length, entries: names, ram };
  if (A) Object.assign(out, { pos: [f(A.pos), f(A.pos + 4), f(A.pos + 8)], vel: [f(A.vel), f(A.vel + 4), f(A.vel + 8)], yaw: f(A.yaw), yawIdeal: f(A.yawIdeal), yawU: f(A.yaw + 0xC), yawB: [f(A.yaw + 0x10), f(A.yaw + 0x14)] /* the hidden facing values the turn code keeps (yaw + 0xC, + 0x10, + 0x14) */, state: u(A.state), idleSeq: A.idleSeq ? u(A.idleSeq) : null /* bs/stand.c D_8037D540: the step of the idle animations */, eggs: A.items ? u(A.items + 0x0D * 4) : null /* ITEM_D_EGGS */, health: A.items ? u(A.items + 0x14 * 4) : null /* item counts (item.c), ITEM_14_HEALTH: honeycombs (PAL 0x386960 found by a hit taking one) */, gtimer: u(A.gtimer), pad0: A.pad ? (() => { const b = ram.readUInt16BE(A.pad); return { A: !!(b & 0x8000), B: !!(b & 0x4000), Z: !!(b & 0x2000), L: !!(b & 0x20), R: !!(b & 0x10), Cu: !!(b & 8), Cd: !!(b & 4), Cl: !!(b & 2), Cr: !!(b & 1), sx: ram.readInt8(A.pad + 2), sy: ram.readInt8(A.pad + 3) }; })() : null /* the pad the game had latched when the state was saved: the first update after loading uses it, whatever is pressed then */, camYaw: f(A.camYaw), map: u(A.map) & 0xFF, learned: u(A.abil), camBlock: hx(A.blocks.cam[0], A.blocks.cam[1]), camState: ram[A.camState], camCtl: A.zoneCnt ? camCtl(ram, A, u(A.map) & 0xFF) : null, snow: A.snow ? snowState(ram, A.snow) : null /* code_72060.c: the snowflakes (D_80369280, count, index) */, clanker: A.clanker && (u(A.map) & 0xFF) === 0x0B ? (() => { const c = A.clanker; return { state: ram[(c + 0x21) & 0x7FFFFF], unk8: f(c + 8), pos: [f(c + 0x28), f(c + 0x2C), f(c + 0x30)], timeDelta: f(c + 0x38), unk3C: f(c + 0x3C), met: ram[(c + 0x48) & 0x7FFFFF], unk4C: f(c + 0x4C), unk50: ram.readInt32BE((c + 0x50) & 0x7FFFFF), unk54: f(c + 0x54) }; })() : null,   /* Claude 2026-11-30: Clanker (src/CC/ma/clanker.c maClanker: his timers) */ meshes: A.meshVec ? (() => { try { return meshState(ram, A); } catch (e) { return []; } })() : [], meshThunder: A.meshVec ? ram[(A.meshVec - 4) & 0x7FFFFF] : 0 /* code_C5440.c D_80386140.unk0: the lightning's thunder on */, objects: A.actorArr ? (() => { try { return objects(ram, A); } catch (e) { return []; } })() : [], actors: A.actorArr ? (() => { try { return actorsState(ram, A); } catch (e) { return []; } })() : [], refPts: A.refPts ? (() => { try { const um = (x) => ram.readUInt32BE(x & 0x7FFFFF); const p = um(A.refPts); if (!(p > 0x80000400 && p < 0x807FFF00)) return null; const b = um(p); const v = (i) => [0, 1, 2].map(k => ram.readFloatBE((b + 12 * i + 4 * k) & 0x7FFFFF)); return [v(1), v(2)]; } catch (e) { return null; } })() : null,   /* Banjo's model points 1 and 2 as last drawn (ba/model.c D_80363780) */ anim: A.baAnim ? (() => { try { const um = (x) => ram.readUInt32BE(x & 0x7FFFFF); const ac = um(A.baAnim); if (!(ac > 0x80000400 && ac < 0x807FFF00)) return null; const an = um(ac); const fl = (x) => ram.readFloatBE(x & 0x7FFFFF);   /* Banjo's animation (ba/anim.c: the AnimCtrl at PAL 0x37C8F0, found by its idle animation in a savestate) */
      return { id: um(ac + 0x1C), t: an > 0x80000400 && an < 0x807FFF00 ? fl(an + 0x14) : null, prev: fl(ac + 4), sub: [fl(ac + 8), fl(ac + 0xC)], dur: fl(ac + 0x10), start: fl(ac + 0x18), type: ram[(ac + 0x20) & 0x7FFFFF], dir: ram[(ac + 0x21) & 0x7FFFFF], def: ram[(ac + 0x25) & 0x7FFFFF] }; } catch (e) { return null; } })() : null, touch: A.actorArr ? (() => { try { return touch(ram, A); } catch (e) { return null; } })() : null, inWater: A.inWater ? !!ram[A.inWater] : null, grounded: A.grounded ? !!ram[A.grounded] : null,
    tracker: (() => { if (!A.trk) return null; const tp = u(A.trk); return (tp > 0x80000400 && tp < 0x807FFF00) ? hx(tp & 0x7FFFFF, 0x60) : null; })(),   // the floor tracker block (struct0, 0x60 bytes)
    csvRow: [0, 0, 0, 'state', u(A.updCount), u(A.gtimer), ...[A.pos, A.pos + 4, A.pos + 8, A.vel, A.vel + 4, A.vel + 8, A.yaw, A.yawIdeal, A.state, A.camYaw].map(a => hx(a, 4)), hx(A.camState, 1), ...Object.values(A.blocks).map(([a, n]) => hx(a, n))].join(',') });
  else out.note = 'RAM read; the address table for ' + rom.version + ' is not filled in yet';
  { const ra = /PAL/.test(String(out.version)) ? 0x386AC0 : /NTSC|US/.test(String(out.version)) ? 0x3860E0 : 0; if (ra && ra + 12 <= ram.length) out.rng = [ram.readInt32BE(ra), ram.readInt32BE(ra + 4), ram.readInt32BE(ra + 8)]; }   /* Claude 2026-11-24: the game's random number generator (core2/rand.c), see engine/bkrand.js */
  try { out.portraits = portraits(ram, romFile); } catch (e) { out.portraits = null; }   /* Claude 2026-11-30: the text boxes' portraits (their voices and mouth frames) */
  return out; }
// ---- the text boxes' portraits (core2/gc/zoombox.c D_8036C6C0, 0x2C bytes each: sprite, offsets, five voice sounds {sfx, sample rate,
// pitch}), found in RAM by Gruntilda's three voices (the first entry), with each sprite's frame count (gczoombox: the mouth) from the ROM.
// ROM data: it is read from the user's savestate / ROM when a room is loaded, not kept in the repository.
function portraits(ram, romFile) { const pat = Buffer.from('00EC4E203F8CCCCD00ED4E203F8CCCCD00EE4E203F8CCCCD', 'hex'); const at = ram.indexOf(pat); if (at < 4) return null;
  const base = at - 4; let A = null; try { A = require('./tools/bkasset.js').open(romFile); } catch (e) { A = null; } const fc = new Map(); const out = [];
  for (let i = 0; i < 0x80; i++) { const b = base + 0x2C * i; if (b + 0x2C > ram.length) break; const spr = ram.readInt16BE(b); if (spr <= 0 || spr > 0x1000) break;
    if (!fc.has(spr)) { let n = 0; try { const x = A && A.asset(spr); n = x && x.length >= 2 ? x.readInt16BE(0) : 0; } catch (e) { n = 0; } fc.set(spr, n); }
    const sfx = []; for (let k = 0; k < 5; k++) { const q = b + 4 + 8 * k; sfx.push([ram.readInt16BE(q), ram.readInt16BE(q + 2), ram.readFloatBE(q + 4)]); }
    out.push({ sprite: spr, x: ram.readInt8(b + 2), y: ram.readInt8(b + 3), frames: fc.get(spr), sfx }); }
  return out; }
// ---- objects with collision, as they are in the savestate (code_A5BC0.c func_803311D4 and its sphere versions): for every cube of the room, in
// the game's order, the props the collision code looks at: model props (setup-file scenery with a collision list, when the model is loaded) and
// actor props (initialised, with a loaded model that has a collision list). An actor whose model is animated uses its own posed vertex buffer
// (func_80330C74), which is read here too. Output = the list engine/bkcol.js load_props() takes (model-space geometry + position / rotation / scale).
// They are a snapshot: the simulator treats them as not moving.
function objects(ram, A) { const u = (a) => ram.readUInt32BE(a & 0x7FFFFF), i32 = (a) => ram.readInt32BE(a & 0x7FFFFF), i16 = (a) => ram.readInt16BE(a & 0x7FFFFF), u16 = (a) => ram.readUInt16BE(a & 0x7FFFFF), f = (a) => ram.readFloatBE(a & 0x7FFFFF); const isP = (p) => p > 0x80000400 && p < 0x807FFF00;
  if (!A.cubeList || !A.actorArr) return [];
  const geo = new Map(); const model = (mp, vp) => { const key = mp + ':' + vp; if (geo.has(key)) return geo.get(key);   // BKModelBin -> { vertices, vertex_header, collision }
    let g = null; if (isP(mp) && u(mp) === 0xB) { const co = u(mp + 0x1C), vo = u(mp + 0x10); const vl = isP(vp) ? vp : (vo ? mp + vo : 0);
      if (co && vl) { const cl = mp + co; const hd = Array.from({ length: 11 }, (_, k) => i16(cl + 2 * k)); const nc = hd[8], nt = hd[10]; const vh = Array.from({ length: 12 }, (_, k) => i16(vl + 2 * k)); const nv = vh[10];
        if (nc >= 0 && nc < 20000 && nt > 0 && nt < 60000 && nv > 0 && nv < 20000) { const cells = [], tris = [], verts = [];
          for (let k = 0; k < nc; k++) cells.push([i16(cl + 0x18 + 4 * k), i16(cl + 0x18 + 4 * k + 2)]); const tb = cl + 0x18 + 4 * nc;
          for (let k = 0; k < nt; k++) { const b = tb + 12 * k; tris.push([i16(b), i16(b + 2), i16(b + 4), i16(b + 6), i32(b + 8)]); }
          for (let k = 0; k < nv; k++) { const b = vl + 0x18 + 16 * k; verts.push([i16(b), i16(b + 2), i16(b + 4)]); }
          if (tris.every(t => t[0] >= 0 && t[0] < nv && t[1] >= 0 && t[1] < nv && t[2] >= 0 && t[2] < nv)) g = { vertices: verts, vertex_header: vh, collision: { header: hd.slice(0, 10), cells, triangles: tris } }; } } }
    geo.set(key, g); return g; };
  const C = A.cubeList, cp = u(C), mn = [i32(C + 8), i32(C + 12), i32(C + 16)], mx = [i32(C + 20), i32(C + 24), i32(C + 28)], cnt = i32(C + 40), w = [i32(C + 48), i32(C + 52), i32(C + 56)]; const out = [];
  if (!(isP(cp) && cnt > 0 && cnt < 40000 && w.every((x, k) => x === mx[k] - mn[k] + 1) && cnt === w[0] * w[1] * w[2])) return [];
  const arr = u(A.actorArr), mc = u(A.modelCache), pm = A.propModels ? u(A.propModels) : 0;
  const cube = (a, name) => { if (!isP(a)) return; const n2 = (u(a) >>> 5) & 0x3F, p2 = u(a + 8); if (!n2 || !isP(p2)) return;
    for (let k = 0; k < n2; k++) { const b = p2 + 12 * k, fl = u16(b + 10), w0 = u(b), pos = [i16(b + 4), i16(b + 6), i16(b + 8)];
      if (!(fl & 0x10)) continue;                                                          // isNotFeatherEggOrNote
      if (!(fl & 1) && (fl & 2)) { const idx = w0 >>> 20; const mp = isP(pm) ? u(pm + 12 * idx) : 0; const g = model(mp, 0); if (!g) continue;      // model prop
        out.push({ name: 'model prop 0x' + idx.toString(16), kind: 'model_prop', cube: name, order_index: k, collision: g, position: pos, rotation: [0, ((w0 >>> 8) & 0xFF) * 2, (w0 & 0xFF) * 2], scale: Math.fround((fl >>> 8) / 100.0) }); }
      else if ((fl & 1) && (fl & 8) && isP(w0) && isP(arr) && isP(mc)) { const w14 = u(w0 + 0x14), w2c = u(w0 + 0x2C); const ai = w2c >>> 21, act = arr + 8 + ai * 0x180; if (u(act) !== w0) continue;   // actor prop (the actor must point back at this marker)
        const ci = (u(act + 0x44) >>> 14) & 0x3FF, mp = u(mc + 20 * ci), F4 = u(act + 0xF4); const vp = (F4 >>> 30) & 1 ? u(act + 0x14C + 4 * ((F4 >>> 29) & 1)) : 0; const g = model(mp, isP(vp) ? vp : 0); if (!g) { out.push({ name: 'actor marker 0x' + ((w14 >>> 11) & 0x3FF).toString(16) + ' model 0x' + ((u16(w0 + 0x3E) >>> 2) & 0x1FFF).toString(16) + ' (model not loaded yet)', kind: 'actor', cube: name, order_index: k, collision: null, unloaded: 1, position: pos, rotation: [(w2c >>> 12) & 0x1FF, w14 >>> 23, (w2c >>> 3) & 0x1FF], scale: f(act + 0x128), posed: 0 }); continue; }   /* Claude 2026-11-24: a solid actor whose model the game has not loaded yet (never drawn): it becomes solid when Banjo gets near; pathjob.js gives it the room file's collision */
        out.push({ name: 'actor marker 0x' + ((w14 >>> 11) & 0x3FF).toString(16) + ' model 0x' + ((u16(w0 + 0x3E) >>> 2) & 0x1FFF).toString(16), kind: 'actor', cube: name, order_index: k, collision: g, position: pos, rotation: [(w2c >>> 12) & 0x1FF, w14 >>> 23, (w2c >>> 3) & 0x1FF], scale: f(act + 0x128), posed: isP(vp) ? 1 : 0 }); } } };
  for (let i = 0; i < cnt; i++) cube(cp + 12 * i, [i % w[0] + mn[0], Math.floor(i / w[0]) % w[1] + mn[1], Math.floor(i / (w[0] * w[1])) + mn[2]]);
  cube(u(C + 0x40), 'global');
  return out; }
// ---- things the player can "touch" (ba/marker.c baMarker_update -> gccube.c func_80303D78 -> code_A5BC0.c func_803322F0): every prop of the
// room's cubes that answers the player's query (touch table bit 0), with the sphere the game tests: centre = pos + off, radius R (the player adds 32 / 28).
// kind 'model' (id = model asset), 'sprite' (id = sprite asset), 'actor' (id = marker id, model = model asset). custom = the actor uses its own hit
// shapes (animated models; not a plain sphere). pad: 'shock' / 'fly' for the things that set the pad flags.
function touch(ram, A) { const u = (a) => ram.readUInt32BE(a & 0x7FFFFF), i16 = (a) => ram.readInt16BE(a & 0x7FFFFF), u16 = (a) => ram.readUInt16BE(a & 0x7FFFFF), i32 = (a) => ram.readInt32BE(a & 0x7FFFFF), f = (a) => ram.readFloatBE(a & 0x7FFFFF); const isP = (p) => p > 0x80000400 && p < 0x807FFF00;
  if (!A.cubeList || !A.actorArr || !A.modelCache) return null; const tb = u(A.modelCache + 4); if (!isP(tb)) return null; const mask = (id) => (ram[(tb + (id >> 2)) & 0x7FFFFF] >> ((id & 3) * 2)) & 3;
  const C = A.cubeList, cp = u(C), mn = [i32(C + 8), i32(C + 12), i32(C + 16)], mx = [i32(C + 20), i32(C + 24), i32(C + 28)], cnt = i32(C + 40), w = [i32(C + 48), i32(C + 52), i32(C + 56)]; const out = [];
  if (!(isP(cp) && cnt > 0 && cnt < 40000 && w.every((x, k) => x === mx[k] - mn[k] + 1) && cnt === w[0] * w[1] * w[2])) return null;
  const arr = u(A.actorArr), mc = u(A.modelCache), pm = A.propModels ? u(A.propModels) : 0, ps = A.propModels ? u(A.propModels + 4) : 0; const me = A.playerMarker ? u(A.playerMarker) : 0;
  const vl = (mp) => { if (!isP(mp) || u(mp) !== 0xB) return null; const vo = u(mp + 0x10); return vo ? mp + vo : null; };
  const cube = (a, name) => { if (!isP(a)) return; const n2 = (u(a) >>> 5) & 0x3F, p2 = u(a + 8); if (!n2 || !isP(p2)) return;
    for (let k = 0; k < n2; k++) { const b = p2 + 12 * k, fl = u16(b + 10), w0 = u(b), pos = [i16(b + 4), i16(b + 6), i16(b + 8)]; if (!(fl & 0x10)) continue;
      if (fl & 1) { const m = w0; if (!isP(m) || m === me) continue; const m14 = u(m + 0x14), m2c = u(m + 0x2C), h3e = u16(m + 0x3E); const id = (m14 >>> 11) & 0x3FF, model = (h3e >>> 2) & 0x1FFF, scaled = h3e & 1;
        if (!(m2c & 1) || !model || !(mask(model) & 1)) continue; const act = isP(arr) ? arr + 8 + (m2c >>> 21) * 0x180 : 0; const own = act && u(act) === m; if (scaled && own && (u(act + 0x44) & 8)) continue;   /* despawning */
        const sc = scaled && own ? f(act + 0x128) : 1; const isModel = !!(fl & 2); const u18 = u(m + 0x18); const custom = isModel && isP(u18) && u(u18 + 0xC) !== 0;
        let R = m14 & 0x7FF, off = [i16(m + 0x38), i16(m + 0x3A), i16(m + 0x3C)];
        if (!R && isModel && own && isP(mc)) { const v = vl(u(mc + 20 * ((u(act + 0x44) >>> 14) & 0x3FF))); if (v) { R = Math.trunc(i16(v + 0x12)); off = [0, 1, 2].map(j => Math.trunc(Math.fround(i16(v + 0xC + 2 * j) * sc))); } }
        let shapes = null; if (isModel && own && isP(mc)) { const mp = u(mc + 20 * ((u(act + 0x44) >>> 14) & 0x3FF)); const so = isP(mp) && u(mp) === 0xB ? u(mp + 0x14) : 0; if (so) { const L = mp + so, c0 = i16(L), c2 = i16(L + 2), c4 = i16(L + 4); let q = L + 8 + 0x18 * c0; const cyl = [];
          for (let j = 0; j < c2; j++, q += 0x10) cyl.push({ r: i16(q), len: i16(q + 2), pos: [i16(q + 4), i16(q + 6), i16(q + 8)], rot: [ram[(q + 10) & 0x7FFFFF] * 2, ram[(q + 11) & 0x7FFFFF] * 2, ram[(q + 12) & 0x7FFFFF] * 2], bone: ram.readInt8((q + 14) & 0x7FFFFF) }); shapes = { box: c0, sph: c4, bound: i16(L + 6), cyl }; } }
        out.push({ kind: 'actor', id, model, pos, off, R: R ? Math.fround(R * sc) : null, custom: custom ? 1 : 0, scale: sc, rot: [(m2c >>> 12) & 0x1FF, m14 >>> 23, (m2c >>> 3) & 0x1FF], shapes, anim: isP(u(m + 0x20)) ? 1 : 0, cube: name, pad: (id === 0xD4 || id === 0x242) ? 'shock' : (id === 0x45 || id === 0x240 || id === 0x261) ? 'fly' : undefined }); }
      else if (fl & 2) { const idx = w0 >>> 20, id = idx + 0x2D1; if (!(mask(id) & 1)) continue; let R = isP(pm) ? f(pm + 12 * idx + 8) : 0;
        if (!R && isP(pm)) { const v = vl(u(pm + 12 * idx)); if (v) R = Math.fround(Math.fround((fl >>> 8) * (i16(v + 0x16) * 0.5)) / 100); }
        const v0 = isP(pm) ? vl(u(pm + 12 * idx)) : null;
        out.push({ kind: 'model', id, pos, off: [0, R || 0, 0], R: R || null, ps: fl >>> 8, norm: v0 ? i16(v0 + 0x16) : null, custom: 0, cube: name, yAdd: 1, pad: id === 0x2DD ? 'shock' : id === 0x2E8 ? 'fly' : undefined }); }
      else { const idx = w0 >>> 20, id = idx + 0x572; if (!(mask(id) & 1)) continue; const R = isP(ps) ? f(ps + 16 * idx + 12) : 0;
        out.push({ kind: 'sprite', id, pos, off: [0, R || 0, 0], R: R || null, custom: 0, cube: name, yAdd: 1 }); } } };
  for (let i = 0; i < cnt; i++) cube(cp + 12 * i, [i % w[0] + mn[0], Math.floor(i / w[0]) % w[1] + mn[1], Math.floor(i / (w[0] * w[1])) + mn[2]]);
  cube(u(C + 0x40), 'global');
  const pl = isP(me) ? { off: [i16(me + 0x38), i16(me + 0x3A), i16(me + 0x3C)], collidable: u(me + 0x2C) & 1, drawn: (u(me + 0x14) >>> 21) & 1 } : null;
  // the pads, in the form engine/bkmove.js tests: actor pads are an upright cylinder (their model's hit shape: shock r 95 len 76 at y 38, flight r 80 len 64 at y 32,
  // times the actor's scale) inside a bounding sphere; setup-file pads (model props) are a sphere of radius R sitting on the pad's origin (R = half the model's size x the prop's scale)
  const DEF = { shock: { r: 95, len: 76, y: 38, bound: 178, norm: 178 }, fly: { r: 80, len: 64, y: 32, bound: 150, norm: 150 } }; const pads = []; const notes = [];
  for (const o of out) { if (!o.pad) continue; const D = DEF[o.pad];
    if (o.kind === 'actor') { let c = D, bound = D.bound; if (o.shapes) { if (o.shapes.box || o.shapes.sph || o.shapes.cyl.length !== 1 || o.shapes.cyl[0].rot[0] !== 90 || o.shapes.cyl[0].pos[0] || o.shapes.cyl[0].pos[2] || o.anim) { notes.push(o.pad + ' pad at ' + o.pos.join(' ') + ': hit shapes not handled'); continue; } c = { r: o.shapes.cyl[0].r, len: o.shapes.cyl[0].len, y: o.shapes.cyl[0].pos[1] }; bound = o.shapes.bound; }
      if (o.rot[0] || o.rot[2]) { notes.push(o.pad + ' pad at ' + o.pos.join(' ') + ': tilted, not handled'); continue; }
      pads.push({ type: o.pad, shape: 'cyl', pos: o.pos, cy: Math.fround(o.pos[1] + c.y * o.scale), rad: Math.fround(c.r * o.scale), hl: Math.fround(c.len / 2 * o.scale), bound: Math.fround(bound * o.scale) }); }
    else pads.push({ type: o.pad, shape: 'sph', pos: o.pos, model: o.id, R: o.R, Rown: Math.fround(Math.fround(o.ps * ((o.norm || D.norm) * 0.5)) / 100) }); }
  // poles and other climbable things (Claude 2026-11-25): ch/climbBase.c actors (marker 0x35). bottom = the actor's position, top = its local +0 (found at
  // spawn), radius = actorTypeSpecificField, type = local +0xC (2 = Banjo can climb off the top). Only actors in state 2 (ready) are listed.
  const poles = []; { const fl = (a) => ram.readFloatBE(a & 0x7FFFFF); const arr = u(A.actorArr); if (isP(arr)) { const n = i32(arr); for (let i = 0; i < n && i < 400; i++) { const act = arr + 8 + i * 0x180; const m = u(act); if (!isP(m) || u(m) === 0) continue;
      if (((u(m + 0x14) >>> 11) & 0x3FF) !== 0x35 || (u(act + 0x10) >>> 26) !== 2) continue;
      poles.push({ bottom: [fl(act + 4), fl(act + 8), fl(act + 12)], top: fl(act + 0x80), radius: u(act + 0xF4) & 0x1FF, type: i16(act + 0x88) }); } } }
  return { props: out, pads, poles, notes, player: pl, flags: A.baFlags ? { fly: ram[A.baFlags + 1], shock: ram[A.baFlags + 2] } : null }; }
// ---- the room's actors as the game has them (Claude 2026-11-30), for engine/actors/mapactors.js attach(.., { state }): every live actor
// in the actor array (code_9E370.c suBaddieActorArray, 0x180 bytes each, updated from the last to the first), with the fields the
// ported AIs use: position, state, facing, speed, counters, timers, health, its animation (anctrl + animation timer, or the skeletal
// animation), the spawn position (= its setup position, to match it to the room's setup), marker id and collidable.
// code_72060.c (the weather's snowflakes, Freezeezy Peak): D_80369280 -> { last player position, its change, state (u8 +0x18), flakes (+0x1C):
// 100 x { position, velocity } }, D_80369284 = the number of flakes, D_8036928C = the flake checked next (each 4 bytes after the pointer)
function snowState(ram, at) { const u = a => ram.readUInt32BE(a & 0x7FFFFF), f = a => ram.readFloatBE(a & 0x7FFFFF); const p = u(at); if (!(p > 0x80000400 && p < 0x807FFF00)) return null;
  const n = ram.readInt32BE(at + 4 & 0x7FFFFF), idx = ram.readInt32BE(at + 0xC & 0x7FFFFF), fl = u(p + 0x1C); const flakes = [];
  if (fl > 0x80000400 && fl < 0x807FFF00) for (let i = 0; i < n && i < 100; i++) { const q = fl + 0x18 * i; flakes.push([f(q), f(q + 4), f(q + 8), f(q + 12), f(q + 16), f(q + 20)]); }
  return { last: [f(p), f(p + 4), f(p + 8)], d: [f(p + 12), f(p + 16), f(p + 20)], state: ram[(p + 0x18) & 0x7FFFFF], n, idx, flakes }; }
function actorsState(ram, A) { const u = (a) => ram.readUInt32BE(a & 0x7FFFFF), i32 = (a) => ram.readInt32BE(a & 0x7FFFFF), f = (a) => ram.readFloatBE(a & 0x7FFFFF); const isP = (p) => p > 0x80000400 && p < 0x807FFF00;
  const out = []; const arr = u(A.actorArr); if (!isP(arr)) return out; const n = i32(arr);
  for (let i = 0; i < n && i < 400; i++) { const act = arr + 8 + i * 0x180; const m = u(act); if (!isP(m)) continue; const w10 = u(act + 0x10), w38 = u(act + 0x38), w44 = u(act + 0x44), wF4 = u(act + 0xF4), w138 = u(act + 0x138), w16C = u(act + 0x16C);
    const a = { index: i, id: (w44 >>> 14) & 0x3FF, marker: (u(m + 0x14) >>> 11) & 0x3FF, collidable: !!(u(m + 0x2C) & 1), pos: [f(act + 4), f(act + 8), f(act + 12)], state: w10 >>> 26, t25: (w10 >>> 19) & 0x7F, t18: (w10 >>> 13) & 0x3F, u10_12: (w10 >>> 9) & 15, home: [f(act + 0x1C), f(act + 0x20), f(act + 0x24)],
      speed: f(act + 0x28), vel: [f(act + 0x2C), f(act + 0x30), f(act + 0x34)], u38_31: w38 >>> 22, u38_0: w38 & 1, despawn: (w44 >>> 3) & 1, yaw: f(act + 0x50), lifetime: f(act + 0x60), yawIdeal: f(act + 0x64), pitch: f(act + 0x68), pitchIdeal: f(act + 0x6C),
      local: ram.slice((act + 0x7C) & 0x7FFFFF, (act + 0xEC) & 0x7FFFFF).toString('hex'), initialized: (wF4 >>> 21) & 1, roll: f(act + 0x110), soundT: f(act + 0x114), spawn: [f(act + 0x118), f(act + 0x11C), f(act + 0x120)], scale: f(act + 0x128),
      health: [ram[(act + 0x164) & 0x7FFFFF], ram[(act + 0x165) & 0x7FFFFF]], u166: ram[(act + 0x166) & 0x7FFFFF], u138_9: (w138 >>> 9) & 1, volatileInit: (w16C >>> 4) & 1, alpha: (u(act + 0x124) >>> 12) & 0xFF, u124_11: (u(act + 0x124) >>> 10) & 3,
      u124_7: (u(act + 0x124) >>> 7) & 1, blink: (u(act + 0x124) >>> 4) & 3, blinkN: (u(act + 0x124) >>> 1) & 7, u58: u(act + 0x58) & 7 /* bit 0 = unk58_0 (drawn), bit 2 = unk58_2 */,
      sfx0: A.sfxSrc && ram[(act + 0x7C) & 0x7FFFFF] ? f(A.sfxSrc + ram[(act + 0x7C) & 0x7FFFFF] * 0x44 + 0x34) : null /* the volume of the sound source whose index is the first byte of its local data (code_85800.c sfxsources[i].unk34): Buzzbombs' buzz */ };   // Claude 2026-11-30: eye blink (code_9E370.c func_803255FC) and draw flags
    { const pp = u(m), cb = u(m + 4); if (isP(pp) && isP(cb)) { const cw = u(cb), p2 = u(cb + 8); a.cube = A.cubeList && cb === u(A.cubeList + 0x3C) ? 'out' : A.cubeList && cb === u(A.cubeList + 0x40) ? 'global' : [cw >> 27, (cw << 5) >> 27, (cw << 10) >> 27]; a.cubeAt = isP(p2) ? ((pp - p2) / 12) | 0 : -1; a.propOn = (ram.readUInt16BE((pp + 10) & 0x7FFFFF) >>> 4) & 1; } a.drawn = (u(m + 0x14) >>> 21) & 1; }   // drawn: marker unk14_21 (set by its last draw)   // propOn: prop isNotFeatherEggOrNote (0: neither updated nor drawn)   // the cube its prop is in (code_A5BC0.c) and its place in the cube's list
    { const sp = ((w44 >>> 4) & 0x3FF) << 22 >> 22; if (sp >= 0) { const w78 = u(act + 0x78); a.path = { sp, t: f(act + 0x48), speed: f(act + 0x4C), wait: f(act + 0x54), started: (w44 >>> 1) & 1, f8: (w10 >>> 8) & 1, f7: (w10 >>> 7) & 1, f6: (w10 >>> 5) & 3, f4: (w10 >>> 4) & 1, turnDiv: (w10 >>> 2) & 3,   /* Claude 2026-11-30: an actor on a path (engine/spline.js) */
      i70: f(act + 0x70), i74: f(act + 0x74), y21: (w38 >>> 13) & 0x1FF, y13: (w38 >>> 4) & 0x1FF, p31: w78 >>> 23, p22: (w78 >>> 14) & 0x1FF, f424: (wF4 >>> 23) & 3, s140: f(act + 0x140), s144: f(act + 0x144) }; } }
    const ac = u(act + 0x14); if (isP(ac)) { const an = u(ac); a.anim = { id: u(ac + 0x1C), prev: f(ac + 4), dur: f(ac + 0x10), start: f(ac + 0x18), sub: [f(ac + 8), f(ac + 0xC)], type: ram[(ac + 0x20) & 0x7FFFFF], dir: ram[(ac + 0x21) & 0x7FFFFF], t: isP(an) ? f(an + 0x14) : null, asset: isP(an) ? u(an + 0x10) : null }; }
    const sk = u(act + 0x148); if (isP(sk)) a.skel = { id: ram.readInt16BE((sk + 0x16) & 0x7FFFFF), p: f(sk + 8), dur: f(sk + 0xC), behavior: ram[(sk + 0x15) & 0x7FFFFF], loops: i32(sk + 0x18), prev: f(sk + 0x1C) };
    if (a.id === 0x34D) { const L = act + 0x7C, n = i32(L), bp = u(L + 8); if (isP(bp) && n > 0 && n < 200) { a.bees = []; for (let k = 0; k < n; k++) { const q = bp + 0x30 * k; const v = []; for (let j = 0; j < 12; j++) v.push(f(q + 4 * j)); a.bees.push(v); } } }   // the bee swarm's bees (beeswarm.c local->unk8: position, velocity, target, angles + speed)
    out.push(a); }
  return out; }
// ---- animated map surfaces (code_C5440.c D_80386140: a vector of mesh transforms, element = model, uid, transform id, values).
// Water bob (transform 3) and waves (5) with the values they have in the savestate, for engine/bkmesh.js attach(.., { state }).
function meshState(ram, A) { const u = (a) => ram.readUInt32BE(a & 0x7FFFFF), i16 = (a) => ram.readInt16BE(a & 0x7FFFFF), f = (a) => ram.readFloatBE(a & 0x7FFFFF); const isP = (p) => p > 0x80000400 && p < 0x807FFF00;
  if (!A.meshVec) return []; const P = u(A.meshVec); if (!isP(P)) return []; const es = u(P), b = u(P + 4), e = u(P + 8); if (es < 0x38 || es > 0x400 || b !== P + 0x10 || e < b || (e - b) % es || (e - b) / es > 400) return [];
  const out = []; for (let q = b; q < e; q += es) { const x = ram[(q + 6) & 0x7FFFFF], o = { uid: i16(q + 4), xform: x };
    if (x === 3) Object.assign(o, { u4: f(q + 0xC), u8: f(q + 0x10), uC: i16(q + 0x14), uE: i16(q + 0x16), dy: i16(q + 0x18), u14: f(q + 0x1C), u18: f(q + 0x20), u1C: f(q + 0x24) });
    else if (x === 8) Object.assign(o, { a: i16(q + 8), u2: i16(q + 0xA), u4: ram.readInt32BE((q + 0xC) & 0x7FFFFF), u8: ram.readInt32BE((q + 0x10) & 0x7FFFFF), uC: ram.readInt32BE((q + 0x14) & 0x7FFFFF), u10: f(q + 0x18), u14: f(q + 0x1C) });   // code_C8490.c lightning (Struct76s)
    else if (x === 0) Object.assign(o, { u0: f(q + 8) });   // code_C5F00.c flicker
    else if (x === 5) Object.assign(o, { u0: f(q + 8), u4: f(q + 0xC), u8: f(q + 0x10), uC: f(q + 0x14), u10: f(q + 0x18), u14: f(q + 0x1C), u20: f(q + 0x28), u24: f(q + 0x2C), u2C: f(q + 0x34) });
    else { /* every other transform (2 = scripted moves: doors, gates, lids ...): not simulated, but where its vertices are NOW is read, so a door that
              has already moved is where the game has it. BKModel = { mesh list, vertex list }; the mesh list holds each uid's vertex numbers. */
      const md = u(q), ml = isP(md) ? u(md) : 0, vl = isP(md) ? u(md + 4) : 0;
      if (isP(ml) && isP(vl)) { const nm = i16(ml); let a = ml + 2; o.nv = i16(vl + 0x14); for (let k = 0; k < nm && k < 4000; k++) { const id = i16(a), n = i16(a + 2); if (n < 0 || n > 20000) break;
          if (id === o.uid) { o.vtx = []; for (let j = 0; j < n; j++) { const vi = i16(a + 4 + 2 * j), b = vl + 0x18 + 16 * vi; o.vtx.push([vi, i16(b), i16(b + 2), i16(b + 4)]); } break; } a += 4 + 2 * n; } }
      if (x === 2) { o.moving = ram[(q + 8 + 0x29) & 0x7FFFFF]; o.t = f(q + 8 + 0x44); o.T = f(q + 8 + 0x48); } }
    out.push(o); }
  return out; }
module.exports = { read, coreOf, romInfo, ramOf, camCtl, objects, meshState, touch, ADDR };
if (require.main === module) { const [st, rom, flag, csv] = process.argv.slice(2);
  if (flag === '--json') { let j; try { const r = read(st, rom); j = { version: r.version, pos: r.pos, vel: r.vel, yaw: r.yaw, state: r.state, camYaw: r.camYaw, map: r.map, learned: r.learned, note: r.note }; } catch (e) { j = { error: e.message }; } console.log(JSON.stringify(j)); return; }
  const r = read(st, rom);
  if (flag === '--touch') { fs.writeFileSync(csv, JSON.stringify(r.touch)); const t = r.touch; console.log('wrote', csv, '|', t ? t.props.length + ' touchable things, pads: ' + (t.pads.map(o => o.type + ' ' + o.shape + ' at ' + o.pos.join(' ') + (o.shape === 'cyl' ? ' r ' + o.rad + ' half-height ' + o.hl : ' R ' + o.R + ' own ' + o.Rown)).join('; ') || 'none') + (t.notes.length ? ' | ' + t.notes.join('; ') : '') + ' | player ' + JSON.stringify(t.player) + ' flags ' + JSON.stringify(t.flags) : 'no data'); return; }
  if (flag === '--meshes') { fs.writeFileSync(csv, JSON.stringify(r.meshes)); console.log('wrote', csv, '|', r.meshes.length, 'animated surfaces:', r.meshes.map(o => o.uid + '/' + o.xform + (o.vtx ? ' (' + o.vtx.length + ' vertices' + (o.moving ? ', moving' : '') + ')' : '')).join(', ')); return; }
  if (flag === '--objects') { fs.writeFileSync(csv, JSON.stringify(r.objects)); console.log('wrote', csv, '|', r.objects.length, 'objects with collision:', r.objects.map(o => o.name + (o.posed ? ' (posed)' : '')).join(', ')); return; }
  if (flag === '--camctl') { fs.writeFileSync(csv, JSON.stringify(r.camCtl)); console.log('wrote', csv, '|', r.camCtl.zones.length, 'camera zones,', Object.keys(r.camCtl.nodes).length, 'camera nodes'); return; }
  console.log('version', r.version, '| RAM at offset', r.ramOffset, r.wordSwapped ? '(word-swapped)' : '(big-endian)', '|', r.ramBytes, 'bytes');
  if (r.pos) { console.log('position', r.pos.map(v => v.toFixed(6)).join(', '), '| velocity', r.vel.map(v => v.toFixed(3)).join(', ')); console.log('facing', r.yaw.toFixed(4), '| state 0x' + r.state.toString(16), '| camera yaw', r.camYaw.toFixed(4), '| game timer', r.gtimer); } else console.log(r.note);
  if (flag === '--csv' && r.csvRow) { fs.writeFileSync(csv, 'frame,sx,sy,keys,upd,gt,x,y,z,vx,vy,vz,yaw,yawI,state,vpyaw,camstate,cammod,viewport,zonesel,player,fp\n' + r.csvRow + '\n'); console.log('wrote', csv); } }
