// toler.js -- Claude 2026-11-27: does the post-bit finish still clip if the short barge lands a few float steps off in x? (z fixed 660.035522)
'use strict';
const R=require('./routesim.js'); const C=require('./camsim.js'); const {bf,fb}=C; const F=Math.fround;
const xb0=bf(F(-40.864193)); const res=[];
for(let d=-10; d<=130; d++){ const x=fb(xb0+d); process.env.C810_START=`${x} 660.035522 274.784973`; process.env.C810_NOFP='1'; delete process.env.C810_CAMSET;
  const r=R.sim('', 'tw-14 x1 tw-45 x1 tw-51 x1 x1 tw-49'); const q=r.p; let clip=false, land=null;
  for(let i=0;i<40;i++){ const s=q.step(i===0?{B:true}:{A:true}, i===20?2:3); if(i===0) land=[s.pos[0],s.pos[2]]; if(i>3&&s.pos[1]<-118&&!s.held){ clip=true; break; } if(i>3&&s.grounded&&s.pos[1]>-30) break; }
  res.push([d,x,clip,land]); }
let run='';
for(const [d,x,c,l] of res) run+=c?'C':'.';
console.log('x steps from -10 to +130 float steps (more negative x), C = clips:'); console.log(run);
console.log('clips at', res.filter(r=>r[2]).length,'of',res.length,'| x range tested', res[0][1], 'to', res[res.length-1][1]);
