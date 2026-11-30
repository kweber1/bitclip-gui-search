// Claude 2026-11-17: exact single air update (JUMP/FALL, not grounded, no collision) + exact stick table, for the MITM finisher.
const {STICKS,BM,F}=require('./exact.js'); const lib=BM.lib;
const W0={floorY:()=>0}; let tbl=null;
function stickTable(){ if(tbl) return tbl; // exact normalized stick values via the engine's own readInput + walkTarget
  const P=require('./exact.js').start().p;
  tbl=STICKS.map(s=>{ P.readInput({sx:s.sx,sy:s.sy}); P.walkTarget(); return {sx:s.sx,sy:s.sy,dist:P.stick.dist,angle:P.stick.angle,thv:P.thv}; });
  return tbl; }
const FR=lib.FRICTION[1], DT=F(0.04), K=F(DT/0.0333333), fsub=lib.fsub, fmul=lib.fmul, fadd=lib.fadd;
// state: {pos:[3], vel:[3], tyaw, grav, term}; cam = camera yaw used by this update. returns new {pos, vel, tyaw}
function air(s, st, cam){ let tyaw=s.tyaw; if(st.dist>0) tyaw=BM.mlNormalizeAngle(BM.mlNormalizeAngle(F(F(F(cam+st.angle))+90.0)));
  const tv=BM.rot_yaw(tyaw, st.thv);
  const vx=F(s.vel[0]+fmul(fsub(fmul(tv[0],FR),fmul(s.vel[0],FR)),K)), vz=F(s.vel[2]+fmul(fsub(fmul(tv[2],FR),fmul(s.vel[2],FR)),K));
  let vy=F(s.vel[1]+fmul(DT,s.grav)); if(vy<s.term) vy=s.term;
  const pos=[fadd(s.pos[0],fmul(vx,DT)), fadd(s.pos[1],fmul(vy,DT)), fadd(s.pos[2],fmul(vz,DT))];
  const vel=[Math.abs(vx)<0.0001?0:vx, vy, Math.abs(vz)<0.0001?0:vz]; return {pos,vel,tyaw,grav:s.grav,term:s.term}; }
module.exports={stickTable,air,FR,K,DT};
