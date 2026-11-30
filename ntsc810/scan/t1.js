const S=require('./sim810.js'); const w=S.mkWorld(); const fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
function run(x,z,yaw,K,k,log){const pat=Array(60).fill(3); if(k>=0)pat[k]=2; const r=S.tryClip(w,[x,0,z],yaw,K,pat,{log}); const c=r.rows[0]; return [r.clip,r.at,c.pos[0],c.pos[1],c.pos[2],c.tag];}
console.log('known', run(-47.468456,655.618774,45,9,20));
console.log('route final', run(fb(3258535386),fb(1143296319),fb(1133847150)-141,9,20));
for(const k of [-1,18,19,20,21,22]) for(const K of [8,9,10]) console.log('route final k',k,'K',K, run(fb(3258535386),fb(1143296319),157.268982,K,k).slice(0,2).join(' '));
console.log('other spot', run(-44.757366-2.4734948,658.252441-2.4734948,45,9,20));
