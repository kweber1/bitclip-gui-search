const S=require('./sim810.js'); const fs=require('fs'); const w=S.mkWorld(); const cl=w.opa; const H=require('./holdscan.js');
console.log('xlu',!!w.xlu,'min',cl.min,'max',cl.max,'ys',cl.y_stride,'zs',cl.z_stride,'scale',cl.scale,'cells',cl.cells.length,'tris',cl.tris.length,'gn',cl.global_norm);
const fl={}; for(const t of cl.tris) fl[t.flags>>>0]=(fl[t.flags>>>0]||0)+1; console.log('flags',fl);
for(const p of w.props) console.log('prop',p.pos.map(v=>+v.toFixed(1)),'gn',p.gn,'sc',p.sc);
let o=[`${cl.min.join(' ')} ${cl.max.join(' ')} ${cl.y_stride} ${cl.z_stride} ${cl.scale} ${cl.cells.length} ${cl.tris.length} ${cl.global_norm}`];
for(const c of cl.cells) o.push(c[0]+' '+c[1]);
for(const t of cl.tris) o.push([t.flags>>>0,...t.vi[0],...t.vi[1],...t.vi[2]].join(' '));
fs.writeFileSync('col93.txt',o.join('\n')+'\n');
if(process.argv[2]==='free'){ const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)}; const out=[]; const q0=+process.argv[3], q1=+process.argv[4];
  for(let q=q0;q<=q1;q++){ const y0=q===0?0:q*0.004; for(const k of (process.env.MODE3?Array.from({length:25},(_,i)=>201+i):process.env.MODE2?[101,102,103,104,105,106,107,108]:[-1,...Array.from({length:30},(_,i)=>i+1)])){ const s=H.snap(y0,k); out.push([q,k,s.i,bf(s.p.pos[1]),bf(s.p.vel[1]),s.p.state].join(' ')); } }
  fs.writeFileSync(`free${process.env.MODE3?'3':process.env.MODE2?'2':''}-${q0}-${q1}.txt`,out.join('\n')+'\n'); console.log('free rows',out.length); }
