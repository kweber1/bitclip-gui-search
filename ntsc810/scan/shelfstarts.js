// shelfstarts.js -- Claude 2026-11-27: shelfsearch-out.txt rows (end within argv[2] of a clip spot) -> starts file with the exact camera for route810d search2
'use strict';
const R=require('./routesim.js'); const C=require('./camsim.js'); const {bf}=C; const fs=require('fs'); const MAXD=+process.argv[2]||16;
const tk=n=>n==='no turn'?[]:n.split(', ').map(s=>{ const w=s.split(' '); return w[0]==='twirl'?'tw'+(w[1]==='left'?'+':'-')+w[2]:'cr'+w[2]; });
const out=[]; let diff=0;
for(const l of fs.readFileSync('shelfsearch-out.txt','utf8').trim().split('\n')){ const a=l.split(' | '); if(+a[0]>MAXD) continue; const toks=[...tk(a[3]),'lb',...tk(a[8]),a[1]==='short'?'bg':'fp']; const r=R.sim(toks.join(' '),''); const {p,cam}=r; const e=a[10].split(' ').map(Number);
  const ok=Math.abs(p.pos[0]-e[0])<1e-5&&Math.abs(p.pos[2]-e[2])<1e-5; if(!ok) diff++;
  out.push([bf(p.pos[0]),bf(p.pos[2]),bf(p.yaw),toks.length-1,a[0],'TOK:'+toks.join(','),...[cam.rot[1],cam.D9C8[1],cam.pos[0],cam.pos[2],cam.D9E0[0],cam.D9E0[2]].map(bf)].join(' ')); }
fs.writeFileSync(process.argv[3],out.join('\n')+'\n'); console.log(out.length,'starts,',diff,'where the exact sim ends somewhere else than the fast one');
