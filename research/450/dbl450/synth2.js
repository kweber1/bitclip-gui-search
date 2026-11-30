// synthetic check of a stage-2 program: run to update N-1, put Banjo exactly on crack T with zero horizontal speed, neutral, lag on N+2, recovery
const {start,step,aim,F}=require('./exact.js'); const {sim}=require('./st2.js');
const g=JSON.parse(process.argv[2]); const R=sim(g,true); const N=R.N, T=R.bt.c; console.log('N',N,'T',T,'yN-lo',R.bt.h.toFixed(3));
const prog=R.tr.map(r=>({sx:r.sx,sy:r.sy,A:r.A}));
function base(){ const st=start(); for(let k=0;k<=N-1;k++){ const s=prog[k]; step(st,s.sx,s.sy,s.A); } st.p.pos[0]=F(T[0]); st.p.pos[2]=F(T[1]); st.p.vel[0]=0; st.p.vel[2]=0; return st; }
let st=base(); let clip=true; for(let k=N;k<N+6;k++){ const r=step(st,0,0,false,k===N+2?3:2); console.log(' ',k,r.tag,r.pos.map(v=>v.toFixed(2)).join(','),r.vel[1].toFixed(0)); if(r.grounded) clip=false; }
let ok=0,first=null; if(clip) for(let p=100;p<=165;p+=5) for(let uz=8;uz<=21;uz++){ const st=base(); for(let k=N;k<=N+2;k++) step(st,0,0,false,k===N+2?3:2);
  for(let k=0;k<60;k++){ const s=k<uz?aim(st.c.rot[1],p+90,1):{sx:0,sy:0}; const r=st.p.step({sx:s.sx,sy:s.sy,A:true,Z:k===uz,cam:st.c.rot[1]},2); st.c.update(st.p,2); if(st.p.pos[1]<1000) break; if(r.grounded&&k>uz+2) break; }
  if(st.p.grounded&&st.p.pos[1]>1370&&st.p.pos[0]<-3520){ ok++; if(!first) first={p,uz,end:st.p.pos.map(v=>v.toFixed(2))}; } }
console.log('clip',clip,'recovery ok',ok,'of',14*14,JSON.stringify(first));
require('fs').writeFileSync(process.argv[3]||'/tmp/claude-0/prog.json',JSON.stringify({g,N,T,tr:prog}));
