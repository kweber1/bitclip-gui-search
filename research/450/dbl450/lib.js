// Claude 2026-11-17: engine + PAL MAP 0x6F for the 450 double-floor search. Uses the repository's engine (../../../engine) and the room file
// data/map0x6F.gz.wasm (fetch it once from the top folder: node getroom.js 0x6F), or the file named in DBL_ROOM.
const D=__dirname+'/../../../engine/';
const BK=require(D+'bkcol.js'); global.BK=BK; const BM=require(D+'bkmove.js'); require(D+'bkmove_misc.js');
const BKB=require(D+'bkb.js'); const fs=require('fs'); const zlib=require('zlib');
let b=zlib.gunzipSync(fs.readFileSync(process.env.DBL_ROOM||(__dirname+'/../../../data/map0x6F.gz.wasm')));
const R=BKB.decode(b.buffer.slice(b.byteOffset,b.byteOffset+b.length)); const MAP=0x6F;
const opa=BK.load_model(R.opa,'opa'), xlu=R.xlu?BK.load_model(R.xlu,'xlu'):null, props=BK.load_props(R.props||[]);
function world(){ return new BK.World(opa,xlu,props,MAP); }
const F=Math.fround;
function airPlayer(pos,vel,o={}){ const p=new BM.Player(world(),{map:MAP,pos,vel,yaw:o.yaw??0,cam:o.cam??0,version:'PAL',grounded:false,state:BM.S.FALL});
  if(o.state===BM.S.JUMP){ p.setState(BM.S.JUMP); p.v.ph=o.ph??1; } p.vel=vel.map(F); p.grav=F(o.grav??-2700); p.pos=pos.map(F); if(o.keys) for(const k in o.keys) p.keys[k]=o.keys[k]; return p; }
function stand(x,z){ const p=new BM.Player(world(),{map:MAP,pos:[x,1500,z],yaw:0,cam:0,version:'PAL',grounded:false,state:BM.S.FALL});
  for(let i=0;i<40;i++){ p.step({},2); if(p.grounded && p.state===BM.S.IDLE) break; } for(let i=0;i<30;i++) p.step({},2); return p; }
module.exports={BK,BM,R,MAP,world,airPlayer,stand,F};
