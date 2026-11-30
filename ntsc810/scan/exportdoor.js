const S=require('./sim810.js'); const fs=require('fs'); const w=S.mkWorld(); const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)};
console.log('margin',w.margin, w.props.map(p=>[p.pos.map(Math.round).join(','),JSON.stringify(p.cube),p.order,p.cl.scale,p.cl.tris.length].join(' ')).join(' | '));
const p=w.props.find(p=>Math.abs(p.pos[0]-87)<1); const fl={}; for(const t of p.cl.tris) fl[t.flags>>>0]=(fl[t.flags>>>0]||0)+1; console.log('door flags',fl,'rot',p.rot,'cells',p.cl.cells.length,'gn',p.cl.global_norm);
const o=[]; o.push(p.pos.map(bf).join(' ')+' '+bf(p.gn)+' '+bf(p.sc)); const c=p.cl; o.push(`${c.min.join(' ')} ${c.max.join(' ')} ${c.y_stride} ${c.z_stride} ${c.scale} ${c.cells.length} ${c.tris.length} ${c.global_norm}`); for(const q of c.cells) o.push(q[0]+' '+q[1]);
const mm=[]; for(const M of [p.W,p.M,p.R]) mm.push(M.m.flat().map(v=>bf(Math.fround(v))).join(' ')); o.splice(1,0,...mm);
for(const t of p.cl.tris) o.push([t.flags>>>0,...t.vi[0],...t.vi[1],...t.vi[2]].join(' '));
fs.writeFileSync('door.txt',o.join('\n')+'\n');
