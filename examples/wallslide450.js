// wallslide450.js -- the "extra height" jump from the 450 note door work, on this repository's engine (PAL, map 0x6F).
// A standing jump held against the alcove wall gets pushed up by the wall on every rising update, so it tops out higher than a plain jump.
//   node examples/wallslide450.js [room file]        (without a file the room is fetched once into data/)
// Expected (checked 2026-11-30 on this engine and on the engine copy the 450 search used): plain jump +172.64, wall-slide jump +186.50,
// 13.86 higher, top on update 12. Simulator only: this jump was not played in BizHawk.
'use strict';
const path = require('path'); const E = path.join(__dirname, '..', 'engine');
const BK = require(path.join(E, 'bkcol.js')); global.BK = BK; const BM = require(path.join(E, 'bkmove.js')); require(path.join(E, 'bkmove_misc.js')); const RM = require(path.join(E, 'room.js'));
const F = Math.fround;
(async () => {
  const R = RM.loadRoom(process.argv[2] || await RM.roomFile(0x6F, 'PAL'));
  const opa = BK.load_model(R.opa, 'opa'), xlu = R.xlu ? BK.load_model(R.xlu, 'xlu') : null, props = BK.load_props(R.props || []);
  const stand = (x, z) => { const p = new BM.Player(new BK.World(opa, xlu, props, 0x6F), { map: 0x6F, pos: [x, 1500, z], yaw: 0, cam: 0, version: 'PAL', grounded: false, state: BM.S.FALL });
    for (let i = 0; i < 40; i++) { p.step({}, 2); if (p.grounded && p.state === BM.S.IDLE) break; } for (let i = 0; i < 30; i++) p.step({}, 2); return p; };
  // seg = [stick direction (motion = (cos, -sin)), stick size 0..80, updates]; A held for hA updates
  const jump = (segs, hA) => { const p = stand(-3372.7275641453452, 345.75930275884457); const y0 = p.pos[1]; let top = -1e9, at = -1, k = 0;
    const plan = []; for (const [th, m, n] of segs) for (let i = 0; i < n; i++) plan.push([th, m]);
    for (; k < 24; k++) { const inp = { A: k < hA }; if (plan[k] && plan[k][1] > 0) { inp.cam = F(plan[k][0] - 90); inp.sy = Math.round(plan[k][1]); }
      const r = p.step(inp, 2); if (r.pos[1] > top) { top = r.pos[1]; at = k; } if (k > 3 && r.grounded) break; }
    return { rise: top - y0, top, at }; };
  const plain = jump([], 13), wall = jump([[218.8, 67, 8], [113.3, 59, 3]], 13);
  console.log('plain jump      : +' + plain.rise.toFixed(2) + ' (top ' + plain.top.toFixed(3) + ', update ' + plain.at + ')');
  console.log('wall-slide jump : +' + wall.rise.toFixed(2) + ' (top ' + wall.top.toFixed(3) + ', update ' + wall.at + ')');
  console.log('extra height    : ' + (wall.rise - plain.rise).toFixed(2));
  if (!(wall.rise - plain.rise > 13)) { console.log('FAIL: the wall-slide jump should be about 13.9 higher'); process.exit(1); }
  console.log('OK');
})();
