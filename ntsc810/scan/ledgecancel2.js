const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
for(const fr of [2,3]){ const p=new BM.Player(w,{map:0x93,pos:[F(424.828125),235,F(149.620895)],yaw:F(332.492950),version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},fr);
 for(let c=0;c<2;c++){ let push=0,maxy=0; for(let i=0;i<70;i++){ const r=p.step(i===0?{B:true}:i<=3?{A:true}:{},fr); if(r.tag==='PUSH') push++; if(r.pos[1]>maxy) maxy=r.pos[1]; } console.log(fr===2?'no lag':'lag','cancel',c+1,'ends',p.pos[0].toFixed(6),p.pos[2].toFixed(6),'top of jump',maxy.toFixed(1),'pushed on',push,'updates'); } }
