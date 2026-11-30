// punch18.js -- Claude 2026-11-25: from state "18", every twirl / crouch turn, then a full punch with every update 3 frames (exact engine)
const S=require('./sim810.js'); const fs=require('fs'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)}, fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
const X=F(63.720825), Z=F(613.663025), YAW=F(320.156982), CAM=fb(1126384861);
const nrm=a=>{ if(a>=360) a=F(a-360); if(a<0) a=F(a+360); return a; }; const TWS=F(90*F(0.0333333351));
const twirl=(y,t)=>{ let e=nrm(F(y+180)); const d=t>0?TWS:-TWS; for(let i=0;i<Math.abs(t);i++) e=nrm(F(e+d)); return nrm(F(e+180)); };
const ANGD=[90,45,0.009,315,270,225,179.991,135].map(F), DN=['U','UR','R','DR','D','DL','L','UL'];
const turns=[]; for(let t=-59;t<=60;t++) turns.push({name:t===0?'no turn':`twirl ${t>0?'left':'right'} ${Math.abs(t)}`,yaw:twirl(YAW,t),cost:t===0?0:1});
ANGD.forEach((a,i)=>{ const y=nrm(F(F(CAM+a)+90.0)); let d=Math.abs(y-YAW); if(d>180) d=360-d; if(d>=8) turns.push({name:'crouch turn '+DN[i],yaw:y,cost:1}); });
const out=[];
for(const t of turns){ const p=new BM.Player(w,{map:0x93,pos:[X,0,Z],yaw:t.yaw,version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
  let r=p.step({B:true},3), n=1, still=0, bad=''; while(still<10&&n<200){ r=p.step({},3); n++; if(r.tag!=='GROUND') bad=r.tag; still=(r.state===1&&r.vel[0]===0&&r.vel[2]===0)?still+1:0; }
  const dx=p.pos[0]+44.8, dz=p.pos[2]-658.23; out.push({...t,x:p.pos[0],y:p.pos[1],z:p.pos[2],d:Math.hypot(dx,dz),bad,n});
  }
out.sort((a,b)=>a.d-b.d); for(const o of out.slice(0,16)) console.log(o.name.padEnd(16),'facing',o.yaw.toFixed(6),bf(o.yaw),'-> punch ends',o.x.toFixed(6),o.y.toFixed(4),o.z.toFixed(6),'bits',bf(o.x),bf(o.z),'dist to clip stretch',o.d.toFixed(2),o.bad,o.n);
fs.writeFileSync('punch18.json',JSON.stringify(out.map(o=>({...o,xb:bf(o.x),zb:bf(o.z),yb:bf(o.yaw)}))));
