const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
for(const yaw of [7.034958,31.034958,52.034958]){ const p=new BM.Player(w,{map:0x93,pos:[F(-261.301025),0,F(282.392975)],yaw:F(yaw),version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
 p.step({Z:true},3); p.step({Z:true},3); let r=p.step({Z:true,B:true},3); const o=[]; for(let i=0;i<60;i++){ r=p.step({},3); if((r.stateName||'')==='LANDING') o.push(p.pos[0].toFixed(6)+', '+p.pos[2].toFixed(6)); } console.log('facing',yaw,'| landing frame 1:',o[0],'| frame 2:',o[1]); }
