// Claude 2026-11-17: 450 double-floor exact-stop finisher. From the stage-1 program's state after update Z0-1 (Z0 = N-4), update Z0 takes
// stick z (one base per z), A and B are enumerated over every distinct stick, C must land EXACTLY on a double-crack float (stick target looked up),
// D must leave |vx|<=0.003, |vz|<=0.0003 (no float movement afterwards). Fast exact air steps (fast.js, checked against the full engine);
// candidates re-checked with the full engine. usage: node mitm.js <zFrom> <zTo> <out>  (z = indices into the stick table)
const {start,step,BM,F}=require('./exact.js'); const {stickTable,air,FR,K,DT}=require('./fast.js'); const {Cam11}=require('./cam11.js');
const fs=require('fs'); const T=stickTable(); const OUT=process.argv[4];
const PROG=JSON.parse(fs.readFileSync(process.env.DBL_PROG||(__dirname+'/prog-st1.json'))); // {tr:[{sx,sy,A}], N}
const CR=fs.readFileSync(process.env.DBL_CRACKS||(__dirname+'/cracks.txt'),'utf8').trim().split('\n').map(l=>{ const a=l.split(' '); return [F(+a[0]),F(+a[1])]; });
const buf=new ArrayBuffer(4), fv=new Float32Array(buf), iv=new Uint32Array(buf); const bits=f=>{fv[0]=f; return iv[0];};
const CRB=new Set(CR.map(c=>bits(c[0])+','+bits(c[1])));
const W=start().p.world; const TRK=new (start().p.tracker.constructor)({});
function floorAt(p){ const [t,r]=TRK._ray500(W,[F(p[0]),F(p[1]),F(p[2])],F(56),F(-1300),0x400000); return t?r.y:F(-9000); }
function camAfter(cam,pos){ const c=cam.clone(); c.update({pos,floorY:()=>floorAt(pos)},2); return c; }
// stick index by thv: sorted unique thv -> sorted angles
const byThv=new Map(); T.forEach((s,i)=>{ if(s.dist===0) return; if(!byThv.has(s.thv)) byThv.set(s.thv,[]); byThv.get(s.thv).push(i); });
const THV=[...byThv.keys()].sort((a,b)=>a-b); for(const k of THV) byThv.get(k).sort((a,b)=>T[a].angle-T[b].angle);
function lookup(tx,tz,cam,tolR,tolA){ const m=Math.hypot(tx,tz); if(m<25) return []; const psi=Math.atan2(tx,tz)*180/Math.PI; let need=((psi-cam-90)%360+360)%360;
  const out=[]; const dA=(tolR/m)*180/Math.PI+tolA;
  let lo=0,hi=THV.length; while(lo<hi){ const md=(lo+hi)>>1; if(THV[md]<m-tolR) lo=md+1; else hi=md; }
  for(let j=lo;j<THV.length&&THV[j]<=m+tolR;j++){ const L=byThv.get(THV[j]); for(const sh of [-360,0,360]){ const a0=need+sh-dA, a1=need+sh+dA;
      let l=0,h=L.length; while(l<h){ const md=(l+h)>>1; if(T[L[md]].angle<a0) l=md+1; else h=md; } for(let q=l;q<L.length&&T[L[q]].angle<=a1;q++) out.push(L[q]); } }
  return out; }
// base: replay the program up to update Z0-1 in the full engine
const N=PROG.N, Z0=N-4; const st0=start(); for(let k=0;k<Z0;k++){ const r=PROG.tr[k]; step(st0,r.sx,r.sy,r.A); }
const s0={pos:st0.p.pos.slice(),vel:st0.p.vel.slice(),tyaw:st0.p.tyaw,grav:st0.p.grav,term:st0.p.term}; const cam0=st0.c.clone();
const zFrom=+process.argv[2], zTo=Math.min(+process.argv[3],T.length); let cand=0, exactC=0, sols=0; const t0=Date.now();
const log=(s)=>fs.appendFileSync(OUT,s+'\n');
for(let zi=zFrom; zi<zTo; zi++){
  const sZ=air(s0,T[zi],cam0.rot[1]); const camZ=camAfter(cam0,sZ.pos);
  for(let ai=0; ai<T.length; ai++){
    const sA=air(sZ,T[ai],camZ.rot[1]); const camA=camAfter(camZ,sA.pos); const cA=camA.rot[1]; const cCest=F(cA+(cA-camZ.rot[1]));
    for(let bi=0; bi<T.length; bi++){
      const sB=air(sA,T[bi],cA);
      for(const c of CR){ const dx=c[0]-sB.pos[0], dz=c[1]-sB.pos[2]; if(dx>1.85||dx<-1.85||dz>1.85||dz<-1.85) continue;
        const vcx=dx/0.04, vcz=dz/0.04; const tx=sB.vel[0]+(vcx-sB.vel[0])/(FR*K), tz=sB.vel[2]+(vcz-sB.vel[2])/(FR*K);
        const L=lookup(tx,tz,cCest,0.05,0.07); if(!L.length) continue; cand+=L.length;
        const camB=camAfter(camA,sB.pos);
        for(const ci of L){ const sC=air(sB,T[ci],camB.rot[1]); if(sC.pos[0]!==c[0]||sC.pos[2]!==c[1]) continue; exactC++;
          const camC=camAfter(camB,sC.pos); const vx=sC.vel[0], vz=sC.vel[2]; const dtx=vx+(0-vx)/(FR*K), dtz=vz+(0-vz)/(FR*K);
          const LD=lookup(dtx,dtz,camC.rot[1],0.05,0.0005); 
          for(const di of LD){ const sD=air(sC,T[di],camC.rot[1]); if(Math.abs(sD.vel[0])<=0.003&&Math.abs(sD.vel[2])<=0.0003&&sD.pos[0]===c[0]&&sD.pos[2]===c[1]){ sols++;
              log(JSON.stringify({z:T[zi],a:T[ai],b:T[bi],c:T[ci],d:T[di],crack:c,vD:sD.vel,yD:sD.pos[1]})); } }
          if(exactC<=20) log('exactC '+JSON.stringify({zi,ai,bi,ci,crack:c,vC:sC.vel}));
        } } } }
  log(`z ${zi} done cand ${cand} exactC ${exactC} sols ${sols} t ${((Date.now()-t0)/1000).toFixed(0)}s`); }
log('DONE');
