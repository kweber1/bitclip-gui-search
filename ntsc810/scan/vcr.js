const S=require('./sim810.js'); const fs=require('fs'); const w=S.mkWorld(); const BK=S.BK;
const fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)}, bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)};
function miss(x,z,y){ const t=new BK.Tracker({mode:2}); t.unk1C=[x,y,z]; t.unk28=[x,y,z]; t.update(w); return t.posX<-8000; }
const L=fs.readFileSync(process.argv[2],'utf8').trim().split('\n'); let bad=0,n=0,fn=0,nn=0; const set=new Set(L.map(l=>l.split(' ').slice(0,2).join(' ')));
for(let i=0;i<L.length;i+=7){ const a=L[i].split(' '); const x=fb(+a[0]),z=fb(+a[1]); n++; if(!miss(x,z,-7)) bad++;
  for(const d of [[1,0],[-1,0],[0,1],[0,-1],[2,1]]){ const xb=(+a[0])+d[0], zb=(+a[1])+d[1]; if(set.has(xb+' '+zb)) continue; nn++; if(miss(fb(xb),fb(zb),-7)) fn++; } }
console.log('checked',n,'not a miss in the engine',bad,'; neighbours not in list',nn,'that the engine says miss',fn);
