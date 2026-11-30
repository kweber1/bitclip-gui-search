// ledgestarts.js -- Claude 2026-11-27: ledgepre-out.txt -> starts file with the exact camera (exact engine replay of the whole opening). node ledgestarts.js part parts
'use strict'; process.env.C810_CAMSET='187.775985'; process.env.C810_START='424.828125 149.620895 11.492950 235'; process.env.C810_NOFP='1';
const R=require('./routesim.js'); const C=require('./camsim.js'); const {bf}=C; const fs=require('fs'); const part=+process.argv[2], parts=+process.argv[3];
const out=[]; let diff=0, n=0;
fs.readFileSync('ledgepre-out.txt','utf8').trim().split('\n').forEach((l,i)=>{ if(i%parts!==part) return; const a=l.split(' | '); const toks=a[2].split(','); const r=R.sim(toks.join(' '),''); const {p,cam}=r; n++;
  const ok=(bf(p.pos[0])===+a[6]&&bf(p.pos[2])===+a[7]); if(!ok) diff++;
  out.push([bf(p.pos[0]),bf(p.pos[2]),bf(p.yaw),(+a[1])-1,a[0],'TOK:'+toks.join(','),...[cam.rot[1],cam.D9C8[1],cam.pos[0],cam.pos[2],cam.D9E0[0],cam.D9E0[2]].map(bf),ok?'same':'DIFF '+p.pos[0].toFixed(6)+' '+p.pos[2].toFixed(6)].join(' ')); });
fs.writeFileSync(`ledgestarts-${part}.txt`,out.join('\n')+'\n'); console.log('part',part,n,'starts,',diff,'where the exact engine ends somewhere else than the fast sim');
