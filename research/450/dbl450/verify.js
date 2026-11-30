// Claude 2026-11-17: full-engine check of a finisher solution: program prefix, then z,a,b,c,d sticks on updates N-4..N, neutral after;
// lag (3 frames) on update N+2; then recovery: flutter (A) with stick toward the corridor, Z, and the corridor-floor check.
// usage: node verify.js '<solution json line>' [N]
const {start,step,BM,F,STICKS}=require('./exact.js'); const fs=require('fs');
const PROG=JSON.parse(fs.readFileSync(process.env.DBL_PROG||(__dirname+'/prog-st1.json'))); const N=PROG.N;
const sol=JSON.parse(process.argv[2]); const fin=[sol.z,sol.a,sol.b,sol.c,sol.d];
function run(lagAt,rec){ const st=start(); const log=[];
  for(let k=0;k<N+3;k++){ let s, A=false; if(k<N-4){ s=PROG.tr[k]; A=s.A; } else if(k<=N) s=fin[k-(N-4)]; else s={sx:0,sy:0};
    const r=step(st,s.sx,s.sy,A,k===lagAt?3:2); log.push([k,r.tag,r.pos.map(v=>v.toPrecision(9)).join(','),r.vel.map(v=>v.toPrecision(6)).join(','),r.stateName]); if(r.grounded) return {st,log,landed:k}; }
  return {st,log,landed:-1}; }
const base=run(-1); console.log('no lag: landed at',base.landed); for(const l of base.log.slice(N-5)) console.log(' ',l.join(' '));
const L=run(N+2); console.log('lag on',N+2,': landed',L.landed); for(const l of L.log.slice(N-1)) console.log(' ',l.join(' '));
if(L.landed<0){ // recovery: flutter toward the corridor (direction param p -> game yaw p+90) on the first update after the lag, Z on flutter update uz
  const {aim}=require('./exact.js'); let ok=0, first=null;
  for(let p=100;p<=165;p+=5) for(let uz=8;uz<=21;uz++){ const st=run(N+2).st;
    for(let k=0;k<60;k++){ const s=k<uz?aim(st.c.rot[1],p+90,1):{sx:0,sy:0}; const r=st.p.step({sx:s.sx,sy:s.sy,A:true,Z:k===uz,cam:st.c.rot[1]},2); st.c.update(st.p,2);
      if(st.p.pos[1]<1000) break; if(r.grounded&&k>uz+2) break; }
    if(st.p.grounded&&st.p.pos[1]>1370&&st.p.pos[0]<-3520){ ok++; if(!first) first={p,uz,end:st.p.pos.map(v=>v.toFixed(2))}; } }
  console.log('recovery combos that reach the corridor floor behind the door:',ok,'of',14*14, JSON.stringify(first)); }
