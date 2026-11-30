// window.js -- Claude 2026-11-27: the short barge lands on a WINDOW of x values (console: -40.8642 .. -40.8650, z 660.035522).
// Do 1 or 2 lag punch cancels (any of the 120 twirl facings) pull the window together onto fewer spots?
'use strict';
const S=require('./sim810.js'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)}, fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
const nrm=a=>{ if(a>=360) a=F(a-360); if(a<0) a=F(a+360); return a; }; const TWS=F(90*F(0.0333333351));
const twirl=(y,t)=>{ let e=nrm(F(y+180)); const d=t>0?TWS:-TWS; for(let i=0;i<Math.abs(t);i++) e=nrm(F(e+d)); return nrm(F(e+180)); };
const Z=F(660.035522), Y0=F(274.784973); const xb0=bf(F(-40.864193)); const XS=[]; for(let d=0;d<=210;d+=6) XS.push(fb(xb0+d));
function cancel(pos,yaw,n){ const p=new BM.Player(w,{map:0x93,pos:[pos[0],pos[1],pos[2]],yaw,version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},3);
  for(let c=0;c<n;c++){ p.step({B:true},3); for(let i=0;i<3;i++) p.step({A:true},3); for(let i=0;i<60;i++) p.step({},3); } return [p.pos[0],p.pos[1],p.pos[2]]; }
const settle=(x)=>{ const p=new BM.Player(w,{map:0x93,pos:[x,0,Z],yaw:Y0,version:'NTSC',cam:0}); for(let i=0;i<10;i++) p.step({},3); return [p.pos[0],p.pos[1],p.pos[2]]; };
const starts=XS.map(settle); console.log(XS.length,'start x values across the window; distinct starts',new Set(starts.map(s=>bf(s[0])+' '+bf(s[2]))).size);
const rows=[];
for(let t=-59;t<=60;t++){ const yaw=t?twirl(Y0,t):Y0; for(const n of [1,2]){ const ends=starts.map(s=>cancel(s,yaw,n)); const set=new Set(ends.map(e=>bf(e[0])+' '+bf(e[2]))); const xs=ends.map(e=>e[0]); rows.push({t,yaw,n,distinct:set.size,spread:Math.max(...xs)-Math.min(...xs),e:ends[0]}); } }
rows.sort((a,b)=>a.distinct-b.distinct||a.spread-b.spread);
console.log('fewest distinct end spots (out of',XS.length,'):'); rows.slice(0,12).forEach(r=>console.log(r.distinct,'spots | twirl',r.t,'facing',r.yaw.toFixed(3),'|',r.n,'cancel(s) | x spread',r.spread.toExponential(2),'| e.g. ends',r.e[0].toFixed(6),r.e[2].toFixed(6)));
const hist={}; rows.forEach(r=>hist[r.distinct]=(hist[r.distinct]||0)+1); console.log('how many (facing, cancels) give N distinct ends:',JSON.stringify(hist));
