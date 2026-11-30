const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
const p=new BM.Player(w,{map:0x93,pos:[F(193.728470),0,F(640.398315)],yaw:F(274.784973),version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
p.step({Z:true},3); p.step({Z:true},3); let r=p.step({Z:true,B:true},3); let prev='',n=0;
for(let i=0;i<60;i++){ r=p.step({},3); const s=r.stateName||r.state; if(s!==prev||i>24&&i<36) console.log(i,s,r.pos[0].toFixed(6),r.pos[2].toFixed(6),'vel',r.vel[0].toFixed(3),r.vel[2].toFixed(3)); prev=s; }
