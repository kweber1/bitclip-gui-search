const S=require('./sim810.js'); const w=S.mkWorld(); const p=w.props.find(p=>Math.abs(p.pos[0]-87)<1); let mn=[1e9,1e9,1e9],mx=[-1e9,-1e9,-1e9];
for(const t of p.cl.tris) for(const v of t.v){ const q=p.M.apply(v); for(let i=0;i<3;i++){ mn[i]=Math.min(mn[i],q[i]); mx[i]=Math.max(mx[i],q[i]); } } console.log(mn,mx);
