// camsim.js -- Claude 2026-11-25: does the exact camera engine (bkcam.js) reproduce the settled camera yaw after punch cancels?
// node camsim.js stateA stateB "inputs"   inputs: x<n>[L] = n right-away cancels (L = lag frames) ; tw<bits> = set the facing (a twirl)
'use strict';
const path = require('path'); const U = path.join(__dirname, '..', '..'), E = path.join(U, 'engine');
global.self = global; const BK = require(path.join(E, 'bkcol.js')); global.BK = BK; const BM = require(path.join(E, 'bkmove.js')); global.BKMOVE = BM; const RM = require(path.join(E, 'room.js')); const ST = require(path.join(U, 'bkstate.js')); const CAM = require(path.join(E, 'bkcam.js'));
const ROM = process.env.C810_ROM || (() => { try { return JSON.parse(require('fs').readFileSync(path.join(U, 'config.json'), 'utf8')).NTSC.rom; } catch (e) { return ''; } })(); /* your NTSC 1.0 ROM: env C810_ROM, or config.json (python bksetup.py) */ const bf = f => { const b = Buffer.alloc(4); b.writeFloatBE(f); return b.readUInt32BE(0); }, fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); };
// No savestate (Claude 2026-12-01): C810_STATE=none. The 810 room's camera is the zoom-node camera (state 0x11) the whole way from the cauldron to the
// door; these are its values as the game keeps them (node point = the room's camera home (355.62, 432.56, -357.10), distances, spring and turn rates;
// the same numbers route810*.c uses). C810_CAMVALS "x y z [pitch yaw]" = the camera's position and angles from your screen or RAM watch; without it
// the camera starts at the home point looking at Banjo, and settles from there like the game's does.
const CAM810 = { pos: [355.62005615234375, 432.56072998046875, -357.1037292480469], rot: [340, 160, 0], D9A8: [0, 0, 0], D9B8: [0, 0, 0], D9C8: [0, 0, 0], D9E0: [0, 0, 0], DB78: [0, 0, 0], DB84: [0, 0, 0], DB90: [0, 0, 0],
  D974: 130, D978: 100, D97C: 110, D980: 180, D984: 12, D988: 10, D98C: 120, D990: 120, D994: 850, D998: 900, D99C: 375, D9A0: 122.01776123046875, D9D4: 2.75, D9D8: 12, D9EC: 1.75, D9F0: 3.75, DB70: 94.2300033569336, DB9C: 0.6677969098091125,
  D9F6: 0, state: 17, DB40: 1, DAC0: [355.62005615234375, 432.56072998046875, -357.1037292480469], DAD0: [355.62005615234375, 432.56072998046875, -357.1037292480469], DADC: 1000, DAE0: 1000, DAE4: 0, DAE5: 0,
  DAF0: [0, 0, 0], DB00: [0, 0, 0], DB0C: 0, DB0D: 0, DB0E: 0, rate: 60, DC10: 0 };
let ROOM93 = null; const room93 = () => ROOM93 || (ROOM93 = RM.loadRoom(path.join(U, 'data', 'map0x93.gz.wasm')));   // parsed once per process (Claude 2026-12-01: the replay of each start was mostly this)
function loadNoState() { const F = Math.fround; const r = room93(); const world = new BK.World(BK.load_model(r.opa, 'opa'), null, BK.load_props(r.props || []), 0x93); world.camData = null;
  const s = JSON.parse(JSON.stringify(CAM810)); const v = (process.env.C810_CAMVALS || '').trim().split(/[\s,]+/).filter(Boolean).map(Number);
  if (v.length >= 3 && v.every(isFinite)) s.pos = v.slice(0, 3).map(F); if (v.length >= 5) s.rot = [F(v[3]), F(v[4]), 0]; s.D948 = s.pos.slice();
  const cam = new CAM.DynCam(world, s); const p = new BM.Player(world, { map: 0x93, pos: [0, 0, 0], yaw: 0, version: 'NTSC', cam: s.rot[1] });
  return { st: { pos: [0, 0, 0], yaw: 0, camYaw: s.rot[1] }, world, cam, camState: 0x11, p }; }
function load(f) { if (!f || f === 'none' || !require('fs').existsSync(f)) { if (f && f !== 'none' && !process.env.C810_ALLOWNOSTATE) throw new Error('savestate not found: ' + f); return loadNoState(); } const st = ST.read(f, ROM); const r = room93(); const world = new BK.World(BK.load_model(r.opa, 'opa'), null, BK.load_props(r.props || []), 0x93);
  const cc = st.camCtl; if (cc) world.camData = { map: 0x93, zones: cc.zones, nodes: cc.nodes, props: cc.props || [], cube: cc.cube, splines: cc.splines || [] };
  const c = CAM.fromRam(world, st.camBlock, undefined, cc && cc.ctl, 60); const p = new BM.Player(world, { map: 0x93, pos: st.pos, yaw: st.yaw, yawIdeal: st.yawIdeal, version: 'NTSC', cam: st.camYaw, trackerRaw: st.tracker || undefined, gtimer: st.gtimer + 1 });
  return { st, world, cam: c.cam, camState: c.state, p }; }
module.exports = { load, bf, fb };
if (require.main === module) { const A = load(process.argv[2]); const B = ST.read(process.argv[3], ROM); const { p, cam } = A; if (!cam) { console.log('camera mode not simulated: 0x' + A.camState.toString(16)); process.exit(); }
  console.log('A: pos', A.st.pos.map(v => v.toFixed(6)).join(' '), 'cam yaw', A.st.camYaw, bf(A.st.camYaw), 'engine cam yaw', cam.rot[1], bf(cam.rot[1]));
  const stepc = (u, fr) => { const r = p.step(u, fr); p.cam = cam.update(p.camView(u), fr); return r; };
  for (let i = 0; i < 30; i++) stepc({}, 2);
  for (const tok of process.argv[4].split(/\s+/)) { let m;
    if ((m = tok.match(/^tw(\d+)$/))) { stepc({ face: fb(+m[1]) }, 2); for (let i = 0; i < 60; i++) stepc({}, 2); }
    else if ((m = tok.match(/^x(\d+)(L?)$/))) { const fr = m[2] ? 3 : 2; for (let c = 0; c < +m[1]; c++) { stepc({ B: true }, fr); for (let i = 0; i < 3; i++) stepc({ A: true }, fr); for (let i = 0; i < 50; i++) stepc({}, fr); for (let i = 0; i < 250; i++) stepc({}, 2); console.log('  after a cancel: pos', bf(p.pos[0]), bf(p.pos[2]), 'cam yaw', cam.rot[1].toFixed(6), bf(cam.rot[1])); } } }
  console.log('B (BizHawk): pos', bf(B.pos[0]), bf(B.pos[2]), 'cam yaw', B.camYaw.toFixed(6), bf(B.camYaw), '| engine: pos', bf(p.pos[0]), bf(p.pos[2]), 'cam yaw', cam.rot[1].toFixed(6), bf(cam.rot[1]), '| diff', bf(cam.rot[1]) - bf(B.camYaw), 'float steps'); }
