// punch81.js -- Claude 2026-11-25: start (81.467071, 620.984802) facing 321.623992 cam 164.339950: every turn before the punch, full punch all lag -> starts81.txt
const S=require('./sim810.js'); const fs=require('fs'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)}, fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
const X=F(81.467071), Z=F(620.984802), YAW=F(321.623992), CAM=fb(1126455047);
const nrm=a=>{ if(a>=360) a=F(a-360); if(a<0) a=F(a+360); return a; }; const TWS=F(90*F(0.0333333351));
const twirl=(y,t)=>{ let e=nrm(F(y+180)); const d=t>0?TWS:-TWS; for(let i=0;i<Math.abs(t);i++) e=nrm(F(e+d)); return nrm(F(e+180)); };
const ANGD=[90,45,0.009,315,270,225,179.991,135].map(F), DN=['U','UR','R','DR','D','DL','L','UL']; const tn=t=>`twirl ${t>0?'left':'right'} ${Math.abs(t)}`;
const turns=[{name:'no turn',yaw:YAW,cost:0}]; for(let t=-59;t<=60;t++) if(t) turns.push({name:tn(t),yaw:twirl(YAW,t),cost:1});
ANGD.forEach((a,i)=>{ const y=nrm(F(F(CAM+a)+90.0)); let d=Math.abs(y-YAW); if(d>180) d=360-d; if(d<8) return; turns.push({name:'crouch turn '+DN[i],yaw:y,cost:1}); for(let t=-59;t<=60;t++) if(t) turns.push({name:'crouch turn '+DN[i]+' + '+tn(t),yaw:twirl(y,t),cost:2}); });
const out=[];
for(const t of turns){ let a=t.yaw-292; a=((a+540)%360)-180; if(Math.abs(a)>40) continue;   // only punches that go toward the clip stretch
  const p=new BM.Player(w,{map:0x93,pos:[X,0,Z],yaw:t.yaw,version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
  let r=p.step({B:true},3), n=1, still=0, bad=''; while(still<10&&n<200){ r=p.step({},3); n++; if(r.tag!=='GROUND') bad=r.tag; still=(r.state===1&&r.vel[0]===0&&r.vel[2]===0)?still+1:0; }
  const d=Math.hypot(p.pos[0]+44.8,p.pos[2]-658.23); if(bad||d>(+process.argv[2]||30)) continue; out.push(`${bf(p.pos[0])} ${bf(p.pos[2])} ${bf(t.yaw)} ${t.cost} ${d.toFixed(2)} ${t.name.replace(/ /g,'_')}`); }
fs.writeFileSync('starts81.txt',out.join('\n')+'\n'); console.log(out.length,'punch ends within 30 units');
