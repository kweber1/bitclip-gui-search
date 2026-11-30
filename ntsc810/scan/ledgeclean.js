// ledgepre.js -- Claude 2026-11-27: ledge start; FIRST 1-2 punch cancels (normal frames or lag) after an optional turn, to shift the start,
// THEN twirl + long barge (Z let go, all lag), twirl + short barge (all lag). Keeps ends within 9 units of a clip spot.   node ledgepre.js part parts
'use strict';
const S=require('./sim810.js'); const fs=require('fs'); const BM=S.BM; const w=S.mkWorld(); const F=Math.fround;
const bf=f=>{const b=Buffer.alloc(4);b.writeFloatBE(f);return b.readUInt32BE(0)};
const X=F(424.828125), Y=235, Z=F(149.620895), YAW=F(11.492950), CAM=F(187.775985); const part=+process.argv[2]||0, parts=+process.argv[3]||1;
const nrm=a=>{ if(a>=360) a=F(a-360); if(a<0) a=F(a+360); return a; }; const TWS=F(90*F(0.0333333351));
const twirl=(y,t)=>{ if(!t) return y; let e=nrm(F(y+180)); const d=t>0?TWS:-TWS; for(let i=0;i<Math.abs(t);i++) e=nrm(F(e+d)); return nrm(F(e+180)); };
const ANGD=[90,45,0.009,315,270,225,179.991,135].map(F), DN=['U','UR','R','DR','D','DL','L','UL'];
const clips=[]; { const seen=new Set(); for(const l of fs.readFileSync('clips-near.txt','utf8').split('\n')){ const a=l.split(' '); if(a[0]!=='C'||seen.has(a[1]+a[2])) continue; seen.add(a[1]+a[2]); clips.push([+a[3],+a[4]]); } }
const dclip=(x,z)=>{ let b=1e9; for(const c of clips){ const d=Math.hypot(x-c[0],z-c[1]); if(d<b) b=d; } return b; };
const tw=k=>'tw'+(k>0?'+':'')+k;
const T0=[{tok:[],yaw:YAW}]; for(let k=-59;k<=60;k++) if(k) T0.push({tok:[tw(k)],yaw:twirl(YAW,k)});
ANGD.forEach((a,i)=>{ const y=nrm(F(F(CAM+a)+90.0)); let d=Math.abs(y-YAW); if(d>180) d=360-d; if(d<8) return; T0.push({tok:['cr'+DN[i]],yaw:y}); for(let k=-59;k<=60;k++) if(k) T0.push({tok:['cr'+DN[i],tw(k)],yaw:twirl(y,k)}); });
function mk(pos,yaw,fr){ const p=new BM.Player(w,{map:0x93,pos:[pos[0],pos[1],pos[2]],yaw,version:'NTSC',cam:0}); for(let i=0;i<4;i++) p.step({},fr); return p; }
function cancels(pos,yaw,n,fr){ const p=mk(pos,yaw,fr); let bad=false; const ck=r=>{ if(r.tag==='PUSH'||(r.hits&&r.hits!==0&&JSON.stringify(r.hits)!=='0')) bad=true; }; for(let c=0;c<n;c++){ ck(p.step({B:true},fr)); for(let i=0;i<3;i++) ck(p.step({A:true},fr)); for(let i=0;i<60;i++) ck(p.step({},fr)); } return bad?[0,0,0]:[p.pos[0],p.pos[1],p.pos[2]]; }   // reject cancels that touch anything (head bump under the overhang)
function barge(pos,yaw,long){ const p=mk(pos,yaw,3); let r; p.step({Z:true},3); p.step({Z:true},3); r=p.step({Z:true,B:true},3); if(long) for(let i=0;i<70;i++) r=p.step({B:true},3);
  let still=0,n=0; while(still<10&&n<500){ r=p.step({},3); n++; still=(r.state===1&&r.vel[0]===0&&r.vel[2]===0)?still+1:0; } return [p.pos[0],p.pos[1],p.pos[2]]; }
const out=[]; let idx=0, nL=0, nS=0; const seenP=new Set();
for(const t0 of T0) for(const kind of ['x']) for(const n of [0,1,2]){ idx++; if(idx%parts!==part) continue; const P0=n?cancels([X,Y,Z],t0.yaw,n,3):[X,Y,Z]; if(!n&&t0.tok.length&&!(t0.tok.length===1&&t0.tok[0].startsWith('cr'))) continue; if(P0[1]<230) continue; const key=bf(P0[0])+' '+bf(P0[2])+' '+bf(t0.yaw); if(seenP.has(key)) continue; seenP.add(key);
  for(let k1=-59;k1<=60;k1++){ const y1=twirl(t0.yaw,k1); let a=y1-330; a=((a+540)%360)-180; if(Math.abs(a)>12) continue; const L=barge(P0,y1,true); nL++; if(L[0]<128||L[0]>172||L[2]<612||L[2]>668) continue;
    for(let k2=-59;k2<=60;k2++){ const y2=twirl(y1,k2); if(y2<272||y2>281.5) continue; const E=barge(L,y2,false); nS++; if(E[0]>-66||E[0]<-106) continue; const dE=dclip(E[0],E[2]);
      const toks=[...t0.tok,...(n?[kind+n]:[]),...(k1?[tw(k1)]:[]),'lb',...(k2?[tw(k2)]:[]),'bg']; const cost=t0.tok.length+n+(k1?1:0)+1+(k2?1:0)+1;
      out.push([dE.toFixed(3),cost,toks.join(','),P0.map(v=>v.toFixed(6)).join(' '),L.map(v=>v.toFixed(6)).join(' '),E.map(v=>v.toFixed(6)).join(' '),bf(E[0]),bf(E[2]),bf(y2),y1.toFixed(3),y2.toFixed(3)].join(' | ')); } } }
fs.writeFileSync(`ledgeclean-out-${part}.txt`,out.join('\n')+(out.length?'\n':'')); console.log('part',part,'long barges',nL,'short barges',nS,'kept',out.length);
