const R=require('./routesim.js'); const C=require('./camsim.js'); const {bf}=C;
const pre='crR tw+13', base='crDL x1 crR tw-41 x1 tw-27 x1';
for(const [tail,opt] of [['crD',{}],['crD',{allLag:true}],['crD',{allLag:'start'}]]){ const r=R.sim(process.argv[2]||pre,(process.argv[3]||base)+' '+tail,opt); console.log(JSON.stringify(opt), r.rows.map(x=>x.cb).join(' ')); const last=r.rows[r.rows.length-1]; const q=r.p; let res='no clip',land;
  for(let i=0;i<40;i++){ const s=q.step(i===0?{B:true}:{A:true}, i===20?2:3); if(i===0) land=bf(s.pos[0])+' '+s.tag; if(i>3&&s.pos[1]<-118&&!s.held){res='CLIP';break;} if(i>3&&s.grounded&&s.pos[1]>-30) break; }
  console.log(tail.padEnd(16),'camera',last.cb,'facing',last.yb,'(needs 1126070480)','| final lands',land,res); }
