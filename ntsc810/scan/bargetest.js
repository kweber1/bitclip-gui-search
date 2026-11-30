'use strict';
const C = require('./camsim.js'); const R = require('./routesim.js'); const F = Math.fround;
const r0 = R.sim('', ''); console.log('start', r0.p.pos[0], r0.p.pos[1], r0.p.pos[2], r0.p.yaw, 'cam', r0.p.cam, C.bf(r0.p.cam));
for (const fr of [3, 2]) for (const n of [0, 1, 2, 5, 10, 50]) for (const bh of [1, 2, 3]) { const r = R.sim('tw-18', ''); const { p, st, wait } = r;
  wait(10, fr); st({ Z: true }, fr); st({ Z: true }, fr); for (let i = 0; i < bh; i++) st({ Z: true, B: true }, fr); for (let i = 0; i < n; i++) st({ Z: true }, fr); let k = 0, last; for (; k < 300; k++) { last = st({}, fr); }
  console.log('frames', fr, 'B held', bh, 'Z after', n, '->', p.pos[0].toFixed(6), p.pos[2].toFixed(6), 'dist', Math.hypot(p.pos[0] - 168.247192, p.pos[2] - 627.66156).toFixed(2), last.stateName || last.state); }
