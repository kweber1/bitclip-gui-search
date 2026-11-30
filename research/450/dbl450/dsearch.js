// Claude 2026-11-17: 450 double-floor clip, feasibility search. A standing jump with up to 3 stick segments in the air, then a brake
// (stick exactly opposite the velocity) until the velocity flips. Score = highest position minus the lower floor layer at the stop point,
// for stops within 1.5 of the clip seam (x -3462..-3345). Clip needs about 192.0. usage: node dsearch.js <seed> <minutes> <out.txt>
const {BM,F,stand}=require('./lib.js');
const seed=+process.argv[2], mins=+process.argv[3], OUT=process.argv[4]; const fs=require('fs');
let s=seed*2654435761>>>0; const rand=()=>{ s^=s<<13; s>>>=0; s^=s>>>17; s^=s<<5; s>>>=0; return s/4294967296; };
const lo=(x,z)=>{ const A=[-3411,1383,317],B=[-3512,1378,550],C=[-2874,1348,174]; const u=[B[0]-A[0],B[1]-A[1],B[2]-A[2]], v=[C[0]-A[0],C[1]-A[1],C[2]-A[2]];
  const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; return A[1]-(n[0]*(x-A[0])+n[2]*(z-A[2]))/n[1]; };
const seamD=(x,z)=>{ const dx=638,dz=-376,L=Math.hypot(dx,dz); return ((x+3512)*(-dz)/L + (z-550)*(dx)/L); };
const rad=Math.PI/180;
function sim(g){ const p=stand(g.x,g.z); if(!p.grounded) return -1e9; let maxy=-1e9, stop=null; const segEnd=[g.k[0],g.k[0]+g.k[1],g.k[0]+g.k[1]+g.k[2]];
  for(let k=0;k<36;k++){ const inp={A:k<g.hA}; let seg=k<segEnd[0]?0:k<segEnd[1]?1:k<segEnd[2]?2:-1;
    if(seg>=0){ inp.cam=F(g.th[seg]-90); inp.sy=Math.round(g.m[seg]); }
    else if(!stop){ const vh=Math.hypot(p.vel[0],p.vel[2]); if(vh<1e-9) stop={x:p.pos[0],z:p.pos[2]}; else { const pp=Math.atan2(p.vel[2]/vh,-p.vel[0]/vh)/rad; inp.cam=F(pp-90); inp.sy=Math.round(g.mb); } }
    const vx0=p.vel[0], vz0=p.vel[2]; const r=p.step(inp,2);
    if(!stop && seg<0 && (p.vel[0]*vx0+p.vel[2]*vz0)<=0) stop={x:p.pos[0],z:p.pos[2]};
    if(r.pos[1]>maxy) maxy=r.pos[1]; if(k>3&&r.grounded) break; }
  if(!stop) return -1e9; const sd=seamD(stop.x,stop.z); if(stop.x<-3462||stop.x>-3345) return -1e9;
  const sc=maxy-lo(stop.x,stop.z); return Math.abs(sd)<=1.5 ? sc : sc-50-Math.abs(sd); }
function randG(){ if(rand()<0.35) return {x:-3380+(rand()*2-1)*12,z:345+(rand()*2-1)*12,th:[222+(rand()*2-1)*10,rand()*360,rand()*360],m:[80,rand()*80,rand()*80],k:[8,Math.floor(rand()*4),Math.floor(rand()*3)],mb:60+rand()*20,hA:13};
  let x,z; do{ x=-3470+rand()*190; z=260+rand()*340; } while(Math.abs(seamD(x,z))>160);
  return {x,z,th:[rand()*360,rand()*360,rand()*360],m:[80,rand()*80,rand()*80],k:[1+Math.floor(rand()*12),Math.floor(rand()*8),Math.floor(rand()*6)],mb:20+rand()*60,hA:13}; }
function mut(g,w){ const h=JSON.parse(JSON.stringify(g)); const r=(a)=>(rand()*2-1)*a*w;
  h.x+=r(5); h.z+=r(5); for(let i=0;i<3;i++){ h.th[i]+=r(12); h.m[i]=Math.max(0,Math.min(80,h.m[i]+r(25))); if(rand()<0.15) h.k[i]=Math.max(i===0?1:0,h.k[i]+(rand()<0.5?-1:1)); }
  h.mb=Math.max(8,Math.min(80,h.mb+r(20))); if(rand()<0.08) h.hA=Math.max(9,Math.min(13,h.hA+(rand()<0.5?-1:1))); return h; }
const t0=Date.now(); let gbest=-1e9, n=0;
while(Date.now()-t0<mins*60000){ let g=randG(), sc=sim(g); n++;
  for(let it=0; it<500; it++){ const h=mut(g, it<250?1:0.3); const c=sim(h); n++; if(c>sc){ sc=c; g=h; } }
  if(sc>gbest){ gbest=sc; fs.appendFileSync(OUT, `${new Date().toISOString()} best ${sc.toFixed(3)} sims ${n} ${JSON.stringify(g)}\n`); }
  else fs.appendFileSync(OUT, `${new Date().toISOString()} restart ${sc.toFixed(3)} sims ${n}\n`);
}
fs.appendFileSync(OUT, `DONE sims ${n} best ${gbest.toFixed(3)}\n`);
