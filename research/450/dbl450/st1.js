// stage 1 with the exact camera: heading program -> raw sticks (aim), brake opposite the velocity. score as before.
const {STICKS,aim,start,step,F}=require('./exact.js');
const lo=(x,z)=>{ const A=[-3411,1383,317],B=[-3512,1378,550],C=[-2874,1348,174]; const u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]], v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; return A[1]-(n[0]*(x-A[0])+n[2]*(z-A[2]))/n[1]; };
const seamD=(x,z)=>{ const dx=638,dz=-376,L=Math.hypot(dx,dz); return ((x+3512)*(-dz)/L + (z-550)*(dx)/L); };
function sim(g,rec){ const st=start(); let maxy=-1e9, stop=null; const segEnd=[g.k[0],g.k[0]+g.k[1],g.k[0]+g.k[1]+g.k[2]]; const tr=[];
  for(let k=0;k<36;k++){ const A=k<g.hA; let seg=k<segEnd[0]?0:k<segEnd[1]?1:k<segEnd[2]?2:-1; let s={sx:0,sy:0};
    const cam=st.c.rot[1];
    if(seg>=0){ if(g.m[seg]>0.01) s=aim(cam,g.th[seg]+90,g.m[seg]); }
    else if(!stop){ const vx=st.p.vel[0], vz=st.p.vel[2]; if(vx||vz){ const h=Math.atan2(-vx,-vz)*180/Math.PI; s=aim(cam,h,g.mb); } }
    const vx0=st.p.vel[0], vz0=st.p.vel[2]; const r=step(st,s.sx,s.sy,A);
    if(!stop && seg<0 && (st.p.vel[0]*vx0+st.p.vel[2]*vz0)<=0) stop={x:st.p.pos[0],z:st.p.pos[2],k};
    if(rec) tr.push({k,sx:s.sx,sy:s.sy,A,pos:st.p.pos.slice(),vel:st.p.vel.slice(),cam:st.c.rot[1],tag:r.tag});
    if(r.pos[1]>maxy) maxy=r.pos[1]; if(k>3&&r.grounded) break; }
  if(rec) return {tr,stop,maxy};
  if(!stop) return -1e9; const sd=seamD(stop.x,stop.z); if(stop.x<-3424||stop.x>-3370) return -1e9;
  const sc=maxy-lo(stop.x,stop.z); return Math.abs(sd)<=1.5 ? sc : sc-50-Math.abs(sd); }
module.exports={sim,lo,seamD};
if(require.main===module){
  const g={x:0,z:0,th:[218.8027773041278,113.28967043794691,335.6030537204817],m:[1,0.963,0],k:[8,3,1],mb:1,hA:13};
  console.log('old best with exact camera:',sim(g));
  let best=g, bs=sim(g); let seed=+(process.argv[2]||1); const rand=()=>{ seed=(seed*1103515245+12345)%2147483648; return seed/2147483648; }; const r=a=>(rand()*2-1)*a;
  for(let it=0;it<+(process.argv[3]||1500);it++){ const h=JSON.parse(JSON.stringify(best)); const w=it<800?1:0.3;
    for(let i=0;i<3;i++){ h.th[i]+=r(8*w); h.m[i]=Math.max(0,Math.min(1,h.m[i]+r(0.25*w))); if(rand()<0.12) h.k[i]=Math.max(i===0?1:0,h.k[i]+(rand()<0.5?-1:1)); }
    h.mb=Math.max(0.1,Math.min(1,h.mb+r(0.2*w))); const c=sim(h); if(c>bs){ bs=c; best=h; console.log(it,bs.toFixed(3),JSON.stringify(best)); } }
}
