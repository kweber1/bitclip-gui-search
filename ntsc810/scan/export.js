const S=require('./sim810.js'); const fs=require('fs'); const w=S.mkWorld(); const R=+process.argv[2]||450; const D=[87,776];
let out=[],n=0; for(const cl of [w.opa,w.xlu]){ if(!cl) continue; console.log(cl.name,cl.tris.length,'gn',cl.global_norm,'scale',cl.scale);
 for(const t of cl.tris){ n++; const near=t.vi.some(p=>Math.hypot(p[0]-D[0],p[2]-D[1])<R+50)|| (t.tmin[0]<D[0]+R&&t.tmax[0]>D[0]-R&&t.tmin[2]<D[1]+R&&t.tmax[2]>D[1]-R); if(!near) continue;
  out.push([cl.name==='opa'?0:1,t.idx,t.flags>>>0,...t.vi[0],...t.vi[1],...t.vi[2]].join(' ')); } }
fs.writeFileSync('tris.txt',out.join('\n')+'\n'); console.log('tris',out.length,'of',n,'props',w.props.length, w.props.map(p=>[p.pos.map(v=>Math.round(v)).join(','), p.cl?p.cl.tris.length:0].join(':')).join(' | '));
