const S=require('./sim810.js'); const fs=require('fs'); const w=S.mkWorld(); const BM=S.BM; const F=Math.fround;
const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)};
let seed=777; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff;}; const cs=[],rs=[];
for(let i=0;i<1500;i++){ const x=F(-120+rnd()*200), z=F(560+rnd()*150), yaw=F(rnd()*360), three=rnd()<0.5?1:0;
  const p=new BM.Player(w,{map:0x93,pos:[x,0,z],yaw,version:'NTSC',cam:0}); const r0=p.step({},2); if(!r0.grounded||r0.pos[0]!==x||r0.pos[2]!==z){ continue; } p.step({},2);
  const r=p.step({B:true},three?3:2); cs.push([bf(x),bf(z),bf(yaw),three].join(' ')); rs.push(bf(r.pos[0])+' '+bf(r.pos[2])+' '+r.tag+' '+r.hits); }
fs.writeFileSync('claw-cases.txt',cs.join('\n')+'\n'); fs.writeFileSync('claw-js.txt',rs.join('\n')+'\n'); console.log(cs.length);
