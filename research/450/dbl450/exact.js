// Claude 2026-11-17: exact (BizHawk-validated) model of the 450 double-floor approach: player (bitclip-lab JS) + zone camera 0x11 (cam11.js),
// raw sticks. start = the settled state from trace t2 (placed at S, settled 200 frames).
const LIB='./lib.js'; const {BM,F,stand}=require(LIB); const {Cam11}=require('./cam11.js');
const S0={x:-3372.7275641453452,z:345.75930275884457, cam:{pos:[-2373.82666,1728.58801,298.88269],rot:[344.96994,92.6910172],sv:[0,0,0],tv:[6.71387261e-06,-3.82875533e-06]}};
function nrm(v,mx){ if(v>0){ v=Math.min(Math.max(v,7),mx); return Math.floor(((v-7)*80)/(mx-7))/80; } if(v<0){ v=Math.max(Math.min(v,-7),-mx); return Math.ceil(((v+7)*80)/(mx-7))/80; } return 0; }
// stick table: raw (sx,sy) with distinct normalized values -> normalized x,y, dist (clamped 1), angle (deg, atan2 approx for aiming only)
const STICKS=[]; { const seen=new Set(); for(let sx=-80;sx<=80;sx++) for(let sy=-80;sy<=80;sy++){ const nx=nrm(sx,59), ny=nrm(sy,61); const k=nx+','+ny; if(seen.has(k)) continue; seen.add(k); const d=Math.hypot(nx,ny); STICKS.push({sx,sy,nx,ny,d:Math.min(d,1),a:Math.atan2(ny,nx)*180/Math.PI}); } }
function aim(cam,hdeg,mag){ // same choice rule as the Lua (heading = game yaw)
  const a=(hdeg-cam-90)*Math.PI/180; let best=1e9,b=STICKS[0];
  for(const s of STICKS){ if(s.d===0) continue; const da=Math.abs(Math.atan2(Math.sin(s.a*Math.PI/180-a),Math.cos(s.a*Math.PI/180-a)))*180/Math.PI; const e=da+100*Math.abs(s.d-mag); if(e<best){best=e;b=s;} }
  return b; }
function start(){ const p=stand(S0.x,S0.z); const c=new Cam11(S0.cam.pos,S0.cam.rot,S0.cam.sv,S0.cam.tv); return {p,c}; }
function step(st,sx,sy,A,frames=2){ const r=st.p.step({sx,sy,A,cam:st.c.rot[1]},frames); st.c.update(st.p,frames); return r; }
module.exports={S0,STICKS,aim,start,step,nrm,BM,F};
