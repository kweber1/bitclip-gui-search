const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
function run(name,inp){ const p=new BM.Player(w,{map:0x93,pos:[F(193.728470),0,F(640.398315)],yaw:F(274.784973),version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
  const x0=p.pos[0],z0=p.pos[2]; let last=0, lastMoveState='', states=[]; let px=x0,pz=z0;
  for(let i=0;i<200;i++){ const r=p.step(inp(i),3); if(p.pos[0]!==px||p.pos[2]!==pz){ last=i+1; } px=p.pos[0]; pz=p.pos[2]; const s=r.stateName||r.state; if(!states.length||states[states.length-1][0]!==s) states.push([s,1]); else states[states.length-1][1]++; }
  console.log(name.padEnd(34),'frames until he stops moving:',String(last).padStart(3),'| travels',Math.hypot(px-x0,pz-z0).toFixed(1).padStart(6),'|',states.slice(0,6).map(a=>a[0]+'x'+a[1]).join(' ')); }
run('punch cancel',i=>i===0?{B:true}:i<=3?{A:true}:{});
run('full punch',i=>i===0?{B:true}:{});
run('punch, Z held from frame 2',i=>i===0?{B:true}:i>=2?{Z:true}:{});
run('punch, Z held from frame 10',i=>i===0?{B:true}:i>=10?{Z:true}:{});
run('short barge',i=>i<2?{Z:true}:i===2?{Z:true,B:true}:{});
run('short barge, Z kept held',i=>i<2?{Z:true}:i===2?{Z:true,B:true}:{Z:true});
run('long barge',i=>i<2?{Z:true}:i===2?{Z:true,B:true}:i<80?{B:true}:{});
run('jump on the spot (A)',i=>i<4?{A:true}:{});
run('backflip on the spot',i=>i<2?{Z:true}:i<6?{Z:true,A:true}:{});
