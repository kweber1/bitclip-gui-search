// camrule.js -- collect (previous settled camera, new model angle) -> settled camera, with the exact camera, after lag punch cancels
const R=require('./routesim.js'); const C=require('./camsim.js'); const {bf,fb}=C; const F=Math.fround; const BKc=require('../../engine/bkcol.js');
function T(x,z){ const vx=F(F(355.620117)-x), vz=F(F(-357.104492)-z); const h=F(Math.sqrt(F(F(vz*vz)+F(vx*vx)))); return F(180-BKc.ml_acosf(F(vx/h))); }
let seed=+process.argv[2]||1; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff;};
const r=R.sim('tw-9',''); const {p,cam,st,wait}=r; const out=[]; let prev=bf(p.cam), prevT=bf(T(p.pos[0],p.pos[2]));
for(let i=0;i<+(process.argv[3]||40);i++){ // aim back toward the middle of the area so Banjo stays on the floor near the stretch
  const tx=-50+rnd()*8-4, tz=662+rnd()*8-4; let yaw=Math.atan2(tx-p.pos[0],tz-p.pos[2])*180/Math.PI+(rnd()*120-60); yaw=F(((yaw%360)+360)%360);
  st({face:yaw},2); wait(120); wait(10,3); st({B:true},3); for(let k=0;k<3;k++) st({A:true},3); wait(50,3); wait(150);
  const t=bf(T(p.pos[0],p.pos[2])), c=bf(p.cam); out.push([prev-prevT, t-prevT, c-t, p.pos[0].toFixed(2), p.pos[2].toFixed(2)].join(' ')); prev=c; prevT=t; }
console.log(out.join('\n'));
