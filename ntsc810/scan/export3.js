// export3.js -- free-flight rows for the "B, then A + Start" patterns kk = KK0..KK1; node export3.js part parts
const H=require('./holdscan.js'); const fs=require('fs'); const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)};
const part=+process.argv[2], parts=+process.argv[3], K0=+(process.env.KK0||26), K1=+(process.env.KK1||75); const out=[];
for(let q=-650;q<=275;q++){ if(((q+650)%parts)!==part) continue; const y0=q===0?0:q*0.004; for(let kk=K0;kk<=K1;kk++){ const s=H.snap(y0,200+kk); out.push([q,200+kk,s.i,bf(s.p.pos[1]),bf(s.p.vel[1]),s.p.state].join(' ')); } }
fs.writeFileSync(`free3b-${part}.txt`,out.join('\n')+'\n'); console.log('rows',out.length);
