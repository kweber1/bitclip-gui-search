const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
for(const yaw of [305,317,329]) for(const [nm,seq] of [['long, Z let go',(i)=>i<2?{Z:true}:i===2?{Z:true,B:true}:i<70?{B:true}:{}],['long, Z kept',(i)=>i<2?{Z:true}:i<70?{Z:true,B:true}:{}],['short',(i)=>i<2?{Z:true}:i===2?{Z:true,B:true}:{}],['punch',(i)=>i===2?{B:true}:{}]]){
 const p=new BM.Player(w,{map:0x93,pos:[F(424.828125),235,F(149.620895)],yaw:F(yaw),version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
 const tags={}; let r,st={}; for(let i=0;i<400;i++){ r=p.step(seq(i),3); tags[r.tag]=(tags[r.tag]||0)+1; st[r.stateName||r.state]=1; }
 console.log(yaw,nm.padEnd(15),'end',p.pos[0].toFixed(3),p.pos[1].toFixed(2),p.pos[2].toFixed(3),'travel',Math.hypot(p.pos[0]-424.83,p.pos[2]-149.62).toFixed(1),'to clip',Math.hypot(p.pos[0]+44.8,p.pos[2]-658.2).toFixed(1),JSON.stringify(tags),Object.keys(st).join(',')); }
