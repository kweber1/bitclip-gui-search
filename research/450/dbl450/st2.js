// Claude 2026-11-17: stage 1 for the finisher, scored on what the clip needs: the between-layers update N (the update that lands in the base run)
// must end 0.4..1.9 above the lower layer at the nearest clip-window crack T (y_N = y_{N-1} + 0.04*vy_N), the state at N-4 must be within
// reach of T (|p - T| < 3) and slow (|v| < 60), and updates N-4..N must be in open air.
const {aim,start,step,F}=require('./exact.js'); const fs=require('fs');
const CR=fs.readFileSync(__dirname+'/cracks.txt','utf8').trim().split('\n').map(l=>l.split(' ').map(Number));
const lo=(x,z)=>{ const A=[-3411,1383,317],B=[-3512,1378,550],C=[-2874,1348,174]; const u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]], v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; return A[1]-(n[0]*(x-A[0])+n[2]*(z-A[2]))/n[1]; };
function sim(g,rec){ const st=start(); let stop=null; const segEnd=[g.k[0],g.k[0]+g.k[1],g.k[0]+g.k[1]+g.k[2]]; const tr=[];
  for(let k=0;k<36;k++){ const A=k<g.hA; let seg=k<segEnd[0]?0:k<segEnd[1]?1:k<segEnd[2]?2:-1; let s={sx:0,sy:0}; const cam=st.c.rot[1];
    if(seg>=0){ if(g.m[seg]>0.01) s=aim(cam,g.th[seg]+90,g.m[seg]); }
    else if(!stop){ const vx=st.p.vel[0], vz=st.p.vel[2]; if(vx||vz){ const h=Math.atan2(-vx,-vz)*180/Math.PI; s=aim(cam,h,g.mb); } }
    const vx0=st.p.vel[0], vz0=st.p.vel[2]; const r=step(st,s.sx,s.sy,A);
    if(!stop && seg<0 && (st.p.vel[0]*vx0+st.p.vel[2]*vz0)<=0) stop=k;
    tr.push({k,sx:s.sx,sy:s.sy,A,pos:st.p.pos.slice(),vel:st.p.vel.slice(),tag:r.tag}); if(k>3&&r.grounded) break; }
  const N=tr.findIndex(r=>r.tag==='GROUND'); if(N<6) return rec?null:-1e9; const pre=tr[N-1]; const yN=pre.pos[1]+0.04*(pre.vel[1]-108);
  const b=tr[N-5]; // state after N-5 = base for the finisher (it moves on N-4..N)
  for(let k=N-4;k<N;k++) if(tr[k].tag!=='AIR') return rec?null:-1e9;
  let best=-1e9, bt=null; for(const c of CR){ const d=Math.hypot(c[0]-b.pos[0],c[1]-b.pos[2]); const h=yN-lo(c[0],c[1]); const inWin=h>=0.45&&h<=1.85;
    const sc=(inWin?100:-20*Math.min(Math.abs(h-0.45),Math.abs(h-1.85)))-5*Math.max(0,d-2.5)-0.2*Math.max(0,Math.hypot(b.vel[0],b.vel[2])-50); if(sc>best){best=sc;bt={c,h,d}}; }
  if(rec) return {tr,N,yN,bt,score:best}; return best; }
module.exports={sim};
if(require.main===module){ let seed=+(process.argv[2]||1); const rand=()=>{ seed=(seed*1103515245+12345)%2147483648; return seed/2147483648; }; const r=a=>(rand()*2-1)*a;
  let best={x:0,z:0,th:[218.92148734517394,113.08512827791273,338.45802894402294],m:[1,0.9679107670783996,0],k:[8,3,1],mb:1,hA:13}; let bs=sim(best); console.log('start',bs, JSON.stringify(sim(best,true).bt));
  const out=[]; for(let it=0;it<+(process.argv[3]||800);it++){ const h=JSON.parse(JSON.stringify(best)); const w=it<400?1:0.4;
    for(let i=0;i<3;i++){ h.th[i]+=r(6*w); h.m[i]=Math.max(0,Math.min(1,h.m[i]+r(0.2*w))); if(rand()<0.12) h.k[i]=Math.max(i===0?1:0,h.k[i]+(rand()<0.5?-1:1)); }
    h.mb=Math.max(0.1,Math.min(1,h.mb+r(0.2*w))); if(rand()<0.1) h.hA=Math.max(10,Math.min(13,h.hA+(rand()<0.5?-1:1))); const c=sim(h);
    if(c>=100) out.push(h); if(c>bs){ bs=c; best=h; const R=sim(h,true); console.log(it,bs.toFixed(2),'N',R.N,'yN-lo',R.bt.h.toFixed(3),'d',R.bt.d.toFixed(2),JSON.stringify(h)); } }
  fs.writeFileSync(process.argv[4]||'/tmp/claude-0/st2-good.json',JSON.stringify(out)); console.log('in-window programs',out.length); }
