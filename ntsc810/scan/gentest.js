const S=require('./sim810.js'); const fs=require('fs'); const BK=S.BK; const w=S.mkWorld(); const F=Math.fround;
const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)}, fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
const L=fs.readFileSync(process.argv[2],'utf8').trim().split('\n'); let seed=12345; const rnd=()=>{seed=(seed*1103515245+12345)&0x7fffffff; return seed/0x7fffffff;};
const cs=[],rs=[]; const N=+process.argv[3]||3000;
for(let i=0;i<N;i++){ const a=L[Math.floor(rnd()*L.length)].split(' '); let xb=+a[0], zb=+a[1]; if(rnd()<0.2) xb+=Math.floor(rnd()*5)-2; const x=fb(xb), z=fb(zb);
  const yo=F(rnd()<0.7? -38-rnd()*8 : 60*rnd()-10), yt=F(yo-(rnd()<0.5?30+rnd()*50:rnd()*130)); const hc=Math.floor(rnd()*4);
  const p=BK.predict(w,[x,yo,z],[x,yt,z],{grounded:false,tracker:new BK.Tracker({mode:2}),hold_counter:hc,height:80,radius:35});
  cs.push([xb,zb,bf(yo),bf(yt),hc].join(' ')); rs.push([p.held?1:0,p.hits,p.grounded?1:0,p.hold_counter_after,bf(p.result[1]),bf(p.result[0]),bf(p.result[2])].join(' ')); }
fs.writeFileSync('cases.txt',cs.join('\n')+'\n'); fs.writeFileSync('cases-js.txt',rs.join('\n')+'\n');
