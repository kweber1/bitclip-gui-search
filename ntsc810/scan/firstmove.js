// firstmove.js -- Claude 2026-11-27 (moves added 2026-11-30): any start (env C810_START "x z facing", C810_CAMBITS): optional turn, then a
// first move (moves810.js: full punch, punch + Z, short barge, barge-release, barge with B held), all in lag and at normal speed
// -> starts file (ends within argv[3] units of the clip stretch).   node firstmove.js out.txt [maxdist]
// env C810_FIRST = comma list of first moves to try (names as in moves810.js, e.g. "punch_lag,bargehold_nolag"; default: all)
// env TWL=1 also tries first-person twirls made in lag (each lag update turns 4.5 degrees instead of 3: dronelook.c, 90 x dt)
const S=require('./sim810.js'); const fs=require('fs'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround; const MV=require('./moves810.js');
const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)}, fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
const a0=process.env.C810_START.split(/\s+/).map(Number); const X=F(a0[0]), Z=F(a0[1]), YAW=F(a0[2]), CAM=fb(+process.env.C810_CAMBITS);
const nrm=a=>{ if(a>=360) a=F(a-360); if(a<0) a=F(a+360); return a; }; const TWS=F(90*F(0.0333333351)), TWL=F(90*F(0.05));
const twirl=(y,t,s=TWS)=>{ let e=nrm(F(y+180)); const d=t>0?s:-s; for(let i=0;i<Math.abs(t);i++) e=nrm(F(e+d)); return nrm(F(e+180)); };
const ANGD=[90,45,0.009,315,270,225,179.991,135].map(F), DN=['U','UR','R','DR','D','DL','L','UL']; const tn=(t,l)=>`twirl ${t>0?'left':'right'} ${Math.abs(t)}${l?' lag':''}`;
const LAGT=process.env.TWL==='1'; const tws=(y,pre,cost)=>{ const o=[]; for(let t=-59;t<=60;t++) if(t){ o.push({name:pre+tn(t),yaw:twirl(y,t),cost}); if(LAGT&&Math.abs(t)<=40) o.push({name:pre+tn(t,1),yaw:twirl(y,t,TWL),cost}); } return o; };
const turns=[{name:'',yaw:YAW,cost:0}].concat(tws(YAW,'',1));
ANGD.forEach((a,i)=>{ const y=nrm(F(F(CAM+a)+90.0)); let d=Math.abs(y-YAW); if(d>180) d=360-d; if(d<8) return; turns.push({name:'crouch turn '+DN[i],yaw:y,cost:1}); turns.push(...tws(y,'crouch turn '+DN[i]+' + ',2)); });
const ALL=[]; for(const k of Object.keys(MV.MOVES)) ALL.push(k+' lag',k+' nolag'); const WANT=process.env.C810_FIRST?process.env.C810_FIRST.split(',').map(s=>s.trim().replace('_',' ')):ALL;
const bear=Math.atan2(-44.8-X,658.23-Z)*180/Math.PI; const out=[]; const cnt={};
for(const mv of WANT){ const [k,sp]=mv.split(' '); const M=MV.MOVES[k]; if(!M) continue; const fr=sp==='nolag'?2:3; const seq=M.seq(fr);
  for(const t of turns){ let a=t.yaw-bear; a=((a+540)%360)-180; if(Math.abs(a)>40) continue;
    const p=new BM.Player(w,{map:0x93,pos:[X,a0.length>3?F(a0[3]):0,Z],yaw:t.yaw,version:"NTSC",cam:0}); for(let i=0;i<4;i++) p.step({},fr);
    let r, bad=''; const chk=r=>{ if(r.tag==='HOLD'||r.tag==='PUSH') bad=r.tag; };   /* wall contact or a ledge hold: not exact enough; a drop off the ledge (AIR) is fine */
    for(const u of seq){ r=p.step(u,fr); chk(r); }
    let n=0, still=0; while(still<10&&n<400){ r=p.step({},fr); n++; chk(r); still=(r.state===1&&r.vel[0]===0&&r.vel[2]===0)?still+1:0; }
    const d=Math.hypot(p.pos[0]+44.8,p.pos[2]-658.23); if(bad||still<10||d>(+process.argv[3]||30)) continue; cnt[mv]=(cnt[mv]||0)+1; if(!(cnt[mv+' best']<d)) cnt[mv+' best']=+d.toFixed(2);
    out.push(`${bf(p.pos[0])} ${bf(p.pos[2])} ${bf(t.yaw)} ${t.cost} ${d.toFixed(2)} ${((t.name?t.name+' + ':'')+mv).replace(/ /g,'_')}`); } }
fs.writeFileSync(process.argv[2],out.join('\n')+'\n'); console.log(out.length,'starts',JSON.stringify(cnt));
