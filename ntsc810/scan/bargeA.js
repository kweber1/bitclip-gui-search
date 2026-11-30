const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
for(const yaw of [26,28,30,31.03,32,34]) for(const fr of [2,3]) for(const hold of [1,40]){ const p=new BM.Player(w,{map:0x93,pos:[F(-261.301025),0,F(282.392975)],yaw:F(yaw),version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},fr);
 p.step({Z:true},fr); p.step({Z:true},fr); let r,tags={}; for(let i=0;i<hold;i++){ r=p.step({Z:true,B:true},fr); } for(let i=0;i<300;i++){ r=p.step({},fr); tags[r.tag]=1; }
 console.log('facing',yaw,fr===3?'full lag':'no lag ',hold>1?'long barge ':'short barge','-> end',p.pos[0].toFixed(2),p.pos[2].toFixed(2),'travelled',Math.hypot(p.pos[0]+261.3,p.pos[2]-282.39).toFixed(1),'to clip spot',Math.hypot(p.pos[0]+44.8,p.pos[2]-658.2).toFixed(1),Object.keys(tags).join(',')); }
