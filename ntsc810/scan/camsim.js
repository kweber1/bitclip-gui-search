// camsim.js -- Claude 2026-11-25: does the exact camera engine (bkcam.js) reproduce the settled camera yaw after punch cancels?
// node camsim.js stateA stateB "inputs"   inputs: x<n>[L] = n right-away cancels (L = lag frames) ; tw<bits> = set the facing (a twirl)
'use strict';
const path = require('path'); const U = path.join(__dirname, '..', '..'), E = path.join(U, 'engine');
global.self = global; const BK = require(path.join(E, 'bkcol.js')); global.BK = BK; const BM = require(path.join(E, 'bkmove.js')); global.BKMOVE = BM; const RM = require(path.join(E, 'room.js')); const ST = require(path.join(U, 'bkstate.js')); const CAM = require(path.join(E, 'bkcam.js'));
const ROM = process.env.C810_ROM || (() => { try { return JSON.parse(require('fs').readFileSync(path.join(U, 'config.json'), 'utf8')).NTSC.rom; } catch (e) { return ''; } })(); /* your NTSC 1.0 ROM: env C810_ROM, or config.json (python bksetup.py) */ const bf = f => { const b = Buffer.alloc(4); b.writeFloatBE(f); return b.readUInt32BE(0); }, fb = u => { const b = Buffer.alloc(4); b.writeUInt32BE(u >>> 0); return b.readFloatBE(0); };
function load(f) { const st = ST.read(f, ROM); const r = RM.loadRoom(path.join(U, 'data', 'map0x93.gz.wasm')); const world = new BK.World(BK.load_model(r.opa, 'opa'), null, BK.load_props(r.props || []), 0x93);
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
