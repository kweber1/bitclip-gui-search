const H=require('./holdscan.js'); const fs=require('fs'); const fb=u=>{const b=Buffer.alloc(4);b.writeUInt32BE(u>>>0);return b.readFloatBE(0)};
const L=fs.readFileSync(process.argv[2],'utf8').trim().split('\n').filter(l=>l[0]==='C'); let ok=0,bad=0,n=0; const step=Math.max(1,Math.floor(L.length/60));
for(let i=0;i<L.length;i+=step){ const a=L[i].split(' '); const q=+a[5], k=+a[6]; const r=H.run(fb(+a[1]),fb(+a[2]),q===0?0:q*0.004,k); n++; if(r.clip&&r.type===a[7]) ok++; else { bad++; if(bad<4) console.log('differs',L[i],JSON.stringify(r)); } }
console.log('checked',n,'same in the full engine',ok,'different',bad);
