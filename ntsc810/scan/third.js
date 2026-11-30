// positions of the short barge frozen on landing frame 1 / 2 from the long barge's third console spot (189.033478, 634.062561)
const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
const p=new BM.Player(w,{map:0x93,pos:[F(189.033478),0,F(634.062561)],yaw:F(275.492920),version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
p.step({Z:true},3); p.step({Z:true},3); let r=p.step({Z:true,B:true},3); const o=[]; let idle=0; for(let i=0;i<60;i++){ r=p.step({},3); const s=r.stateName||''; if(s==='LANDING'||(s==='IDLE'&&idle++<1)) o.push(p.pos[0].toFixed(6)+' '+p.pos[2].toFixed(6)); } console.log(o.join('\n'));
