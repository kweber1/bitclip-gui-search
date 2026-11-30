// shelfsearch.js -- Claude 2026-11-27: from the shelf (424.828125, 235, 149.620895) facing 11.492950, camera yaw 187.775985:
// turn (twirl / crouch turn / both) + LONG beak barge (Z let go, all lag), then turn + PUNCH or SHORT barge (all lag); closest ends to the 177 clip spots.
'use strict';
const S=require('./sim810.js'); const fs=require('fs'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround; const R=require('./routesim.js'); const C=require('./camsim.js');
const X=F(424.828125), Y=235, Z=F(149.620895), YAW=F(11.492950), CAM=F(187.775985);
const nrm=a=>{ if(a>=360) a=F(a-360); if(a<0) a=F(a+360); return a; }; const TWS=F(90*F(0.0333333351));
const twirl=(y,t)=>{ let e=nrm(F(y+180)); const d=t>0?TWS:-TWS; for(let i=0;i<Math.abs(t);i++) e=nrm(F(e+d)); return nrm(F(e+180)); };
const ANGD=[90,45,0.009,315,270,225,179.991,135].map(F), DN=['U','UR','R','DR','D','DL','L','UL'];
const clips=[]; { const seen=new Set(); for(const l of fs.readFileSync('clips-near.txt','utf8').split('\n')){ const a=l.split(' '); if(a[0]!=='C'||seen.has(a[1]+a[2])) continue; seen.add(a[1]+a[2]); clips.push([+a[3],+a[4]]); } }
const dclip=(x,z)=>{ let b=1e9; for(const c of clips){ const d=Math.hypot(x-c[0],z-c[1]); if(d<b) b=d; } return b; };
function turns(yaw,cam){ const t=[{tok:'',name:'no turn',yaw,cost:0}]; for(let k=-59;k<=60;k++) if(k) t.push({tok:'tw'+(k>0?'+':'')+k,name:`twirl ${k>0?'left':'right'} ${Math.abs(k)}`,yaw:twirl(yaw,k),cost:1});
  ANGD.forEach((a,i)=>{ const y=nrm(F(F(cam+a)+90.0)); let d=Math.abs(y-yaw); if(d>180) d=360-d; if(d<8) return; t.push({tok:'cr'+DN[i],name:'crouch turn '+DN[i],yaw:y,cost:1}); for(let k=-59;k<=60;k++) if(k) t.push({tok:'cr'+DN[i]+' tw'+(k>0?'+':'')+k,name:`crouch turn ${DN[i]}, twirl ${k>0?'left':'right'} ${Math.abs(k)}`,yaw:twirl(y,k),cost:2}); }); return t; }
function move(pos,yaw,kind){ const p=new BM.Player(w,{map:0x93,pos:[pos[0],pos[1],pos[2]],yaw,version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3); let r;
  if(kind==='long'){ p.step({Z:true},3); p.step({Z:true},3); r=p.step({Z:true,B:true},3); for(let i=0;i<70;i++) r=p.step({B:true},3); }
  else if(kind==='short'){ p.step({Z:true},3); p.step({Z:true},3); r=p.step({Z:true,B:true},3); } else r=p.step({B:true},3);
  let still=0,n=0,bad=''; while(still<10&&n<500){ r=p.step({},3); n++; if(r.tag==='PUSH'||r.tag==='WALL') bad=r.tag; still=(r.state===1&&r.vel[0]===0&&r.vel[2]===0)?still+1:0; } return {pos:[p.pos[0],p.pos[1],p.pos[2]],bad}; }
// stage 1
const T1=turns(YAW,CAM); const keep=[]; const seenY=new Set();
for(const t of T1.sort((a,b)=>a.cost-b.cost)){ const kb=C.bf(t.yaw); if(seenY.has(kb)) continue; seenY.add(kb); let a=t.yaw-317; a=((a+540)%360)-180; if(Math.abs(a)>40) continue; const r=move([X,Y,Z],t.yaw,'long'); const d=dclip(r.pos[0],r.pos[2]); if(d<300) keep.push({t,r,d}); }
console.error('stage 1: long-barge landings within 300 of the clips:',keep.length);
const out=[];
keep.forEach((k,idx)=>{ process.env.C810_START=`${X} ${Z} ${YAW} ${Y}`; process.env.C810_NOFP='1'; const rs=R.sim((k.t.tok+' lb').trim(),''); const p=rs.p; const L=[p.pos[0],p.pos[1],p.pos[2]]; const cam=p.cam; const same=(C.bf(L[0])===C.bf(k.r.pos[0])&&C.bf(L[2])===C.bf(k.r.pos[2]));
  const T2=turns(p.yaw,cam); const sy=new Set();
  for(const t2 of T2.sort((a,b)=>a.cost-b.cost)){ const kb=C.bf(t2.yaw); if(sy.has(kb)) continue; sy.add(kb); const br=Math.atan2(-44.8-L[0],658.2-L[2])*180/Math.PI; let a=t2.yaw-br; a=((a+540)%360)-180; if(Math.abs(a)>60) continue;
    for(const kind of ['short','punch']){ const r=move(L,t2.yaw,kind); const d=dclip(r.pos[0],r.pos[2]); if(d<25) out.push({d,kind,cost:k.t.cost+t2.cost+2,t1:k.t.name,y1:k.t.yaw,L,cam,same,t2:t2.name,y2:t2.yaw,end:r.pos,bad:r.bad}); } }
  if(idx%10===0) console.error(idx,'of',keep.length,'hits',out.length); });
out.sort((a,b)=>a.d-b.d);
fs.writeFileSync('shelfsearch-out.txt',out.map(o=>[o.d.toFixed(3),o.kind,o.cost,o.t1,o.y1.toFixed(6),o.L.map(v=>v.toFixed(6)).join(' '),'cam '+o.cam.toFixed(6),o.same?'fast=exact':'FASTDIFF',o.t2,o.y2.toFixed(6),o.end.map(v=>v.toFixed(6)).join(' '),o.bad].join(' | ')).join('\n')+'\n');
console.log('results',out.length); for(const kind of ['short','punch']){ console.log('== best with',kind); out.filter(o=>o.kind===kind).slice(0,12).forEach(o=>console.log(o.d.toFixed(2),'| moves',o.cost,'|',o.t1,'-> long barge ->',o.L.map(v=>v.toFixed(3)).join(', '),'|',o.t2,'->',kind,'->',o.end[0].toFixed(6),o.end[2].toFixed(6))); }
