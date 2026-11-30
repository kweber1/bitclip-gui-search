const R=require('./routesim.js'); const C=require('./camsim.js'); const {bf}=C; const F=Math.fround; const BKc=require('../../engine/bkcol.js');
function T(x,z){ const vx=F(F(355.620117)-x), vz=F(F(-357.104492)-z); const h=F(Math.sqrt(F(F(vz*vz)+F(vx*vx)))); return F(180-BKc.ml_acosf(F(vx/h))); }
const pre=process.argv[2], route=process.argv[3];
for(const w of (process.argv[4]||'0').split(',').map(Number)){ const r=R.sim(pre,route,w?{wc:w}:{}); const offs=r.rows.filter(x=>x.label.startsWith('crouch')||x.label.startsWith('punch')||x.label.startsWith('full')).map(x=>x.label.slice(0,6)+':'+(x.cb-bf(T(x.x,x.z)))).join(' ');
  const q=r.p; let res='no clip', land; for(let i=0;i<40;i++){ const s=q.step(i===0?{B:true}:{A:true}, i===20?2:3); if(i===0) land=bf(s.pos[0])+' '+s.tag; if(i>3&&s.pos[1]<-118&&!s.held){res='CLIP';break;} if(i>3&&s.grounded&&s.pos[1]>-30) break; }
  console.log('wait',w||'default', '| camera minus model:',offs,'| final lands',land,res); }
