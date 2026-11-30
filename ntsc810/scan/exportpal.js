// exportpal.js -- PAL free-flight rows: A held K updates (1..10), one LAG update on update k (none, 1..30). node exportpal.js
const H=require('./holdscan_pal.js'); const fs=require('fs'); const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)};
const out=[];
for(let q=-6;q<=6;q++){ const y0=q===0?0:q*0.004; for(let K=1;K<=10;K++) for(let k=-1;k<=30;k++){ if(k===0) continue; const code=1000+K*40+k+1; const s=H.snap(y0,code); out.push([q,code,s.i,bf(s.p.pos[1]),bf(s.p.vel[1]),s.p.state].join(' ')); } }
fs.writeFileSync('freepal.txt',out.join('\n')+'\n'); console.log('rows',out.length);
