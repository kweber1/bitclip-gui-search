// Claude 2026-11-17: BizHawk program for a finisher solution: raw sticks for every update (prefix + z,a,b,c,d), neutral, lag on N+2,
// then the recovery (flutter toward the corridor: heading p+90, A held, Z on flutter update uz). usage: node mkbiz.js '<sol json>' p uz out.txt
const fs=require('fs'); const PROG=JSON.parse(fs.readFileSync(__dirname+'/prog-st1.json')); const N=PROG.N;
const sol=JSON.parse(process.argv[2]); const p=+process.argv[3], uz=+process.argv[4]; const fin=[sol.z,sol.a,sol.b,sol.c,sol.d];
const L=[`${-3372.7275641453452} 1381.0 ${345.75930275884457} 200`];
for(let k=0;k<N-4;k++){ const s=PROG.tr[k]; L.push(`R ${s.sx} ${s.sy} ${s.A?1:0} 0 0`); }
for(const s of fin) L.push(`R ${s.sx} ${s.sy} 0 0 0`);
L.push('R 0 0 0 0 0'); L.push('R 0 0 0 0 1'); // N+1 crossing, N+2 lag
for(let k=0;k<=uz;k++) L.push(k<uz?`H ${p+90} 1 1 0 0`:`R 0 0 1 1 0`);
for(let k=0;k<40;k++) L.push("R 0 0 1 0 0");
fs.writeFileSync(process.argv[5],L.join('\n')+'\n'); console.log('lines',L.length);
