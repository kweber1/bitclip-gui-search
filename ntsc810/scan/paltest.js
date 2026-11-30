const H=require('./holdscan_pal.js'); const fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
const C={popb5:[3264208009,1142828943],r1:[3261669427,1143087414],r2:[3262019828,1143062102],r4:[3264507066,1142785737],r6:[3268622653,1142191139]};
for(const [n,[xb,zb]] of Object.entries(C)){ const x=fb(xb),z=fb(zb); let line=n+' ('+x+', '+z+'): ';
  for(let K=4;K<=9;K++){ const res=[]; for(let k=-1;k<=30;k++){ if(k===0) continue; let r; try{ r=H.run(x,z,0,1000+K*40+k+1);}catch(e){ r={err:String(e).slice(0,40)}; } if(r&&(r.clip||r.type==='F'||r.through)) res.push(k); if(K===7&&k===-1&&n==='popb5') console.log('sample result',JSON.stringify(r).slice(0,300)); }
    line+=' K'+K+':['+res.join(',')+']'; }
  console.log(line); }
