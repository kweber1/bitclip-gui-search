// Claude 2026-11-29: theory-only scan of every map for the DoG-skip corner shape (no emulator).
// Shape (from the known corner, map 0x93 vertex (2213,240,1798)): at a floor-level vertex, a LOW LEDGE riser (30-110 high, walkable top)
// meets a TALL wall (150+ high) at a concave 40-140 degree corner, with floor on the approach side. Extra marks: a leaning riser triangle
// (normal y 0.05-0.4, like the sliver there) and what lies under the floor (nothing = void, or a lower floor).
'use strict';
const path=require('path'),fs=require('fs');const R=require(path.join(__dirname,'..','..','..','bkuni','engine','room.js'));
const nrm=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const m=Math.hypot(n[0],n[1],n[2]);return m?[n[0]/m,n[1]/m,n[2]/m]:null};
const inside=(px,pz,a,b,c)=>{const s=(p,q,r)=>(p[0]-r[0])*(q[2]-r[2])-(q[0]-r[0])*(p[2]-r[2]);const p=[px,0,pz];const d1=s(p,a,b),d2=s(p,b,c),d3=s(p,c,a);return !((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))};
function scan(file){const d=R.loadRoom(file);const out=[];
  for(const part of ['opa','xlu']){const m=d[part];if(!m||!m.collision)continue;const V=m.vertices;const T=[];
    for(const t of m.collision.triangles){const a=V[t[0]],b=V[t[1]],c=V[t[2]];const n=nrm(a,b,c);if(!n)continue;T.push({p:[a,b,c],n,lo:Math.min(a[1],b[1],c[1]),hi:Math.max(a[1],b[1],c[1]),x0:Math.min(a[0],b[0],c[0]),x1:Math.max(a[0],b[0],c[0]),z0:Math.min(a[2],b[2],c[2]),z1:Math.max(a[2],b[2],c[2])})}
    const floors=T.filter(t=>t.n[1]>0.7);const G=new Map();const cs=200;
    for(const f of floors)for(let i=Math.floor(f.x0/cs);i<=Math.floor(f.x1/cs);i++)for(let j=Math.floor(f.z0/cs);j<=Math.floor(f.z1/cs);j++){const k=i+','+j;if(!G.has(k))G.set(k,[]);G.get(k).push(f)}
    const floorsAt=(x,z)=>{const r=[];for(const f of (G.get(Math.floor(x/cs)+','+Math.floor(z/cs))||[]))if(inside(x,z,...f.p)){const a=f.p[0];r.push(a[1]-(f.n[0]*(x-a[0])+f.n[2]*(z-a[2]))/f.n[1])}return r};
    const near=(x,z,y,tol)=>floorsAt(x,z).some(v=>Math.abs(v-y)<=tol);
    const byv=new Map();for(const t of T){if(Math.abs(t.n[1])>=0.4)continue;for(const p of t.p){const k=p.join(',');if(!byv.has(k))byv.set(k,[]);byv.get(k).push(t)}}
    const seen=new Set();
    for(const [k,ws] of byv){const v=k.split(',').map(Number);const F=v[1];
      const ris=ws.filter(t=>Math.abs(t.lo-F)<=6&&t.hi>=F+30&&t.hi<=F+110);const tall=ws.filter(t=>t.lo<=F+20&&t.hi>=F+150);
      if(!ris.length||!tall.length)continue;
      for(const r of ris)for(const w of tall){const hr=Math.hypot(r.n[0],r.n[2]),hw=Math.hypot(w.n[0],w.n[2]);const a=[r.n[0]/hr,r.n[2]/hr],b=[w.n[0]/hw,w.n[2]/hw];const dot=a[0]*b[0]+a[1]*b[1];if(dot<-0.77||dot>0.77)continue;
        for(const s1 of [1,-1])for(const s2 of [1,-1]){let bx=s1*a[0]+s2*b[0],bz=s1*a[1]+s2*b[1];const mm=Math.hypot(bx,bz);if(mm<0.3)continue;bx/=mm;bz/=mm;
          if(!near(v[0]+35*bx,v[2]+35*bz,F,12)||!near(v[0]+80*bx,v[2]+80*bz,F,20))continue;
          // walkable top behind the riser
          const tx=v[0]+35*bx-70*s1*a[0],tz=v[2]+35*bz-70*s1*a[1];const tops=floorsAt(tx,tz).filter(y=>y>=F+25&&y<=F+115);if(!tops.length)continue;
          const key=part+k+Math.round(Math.atan2(bx,bz)*9/Math.PI);if(seen.has(key))continue;seen.add(key);
          const lean=ris.some(t=>t.n[1]>=0.05&&t.n[1]<0.4);const px=v[0]+35*bx,pz=v[2]+35*bz;
          const below=floorsAt(px,pz).filter(y=>y<F-20).sort((p,q)=>q-p)[0];
          const below2=floorsAt(v[0]-40*s2*b[0]+10*bx,v[2]-40*s2*b[1]+10*bz).filter(y=>Math.abs(y-F)<40);   // floor at about the same height on the far side of the tall wall
          out.push({map:d.map,name:d.name,part,x:v[0],y:F,z:v[2],bx:+bx.toFixed(3),bz:+bz.toFixed(3),ledge:Math.round(tops[0]-F),angle:Math.round(Math.acos(dot)*180/Math.PI),lean,under:below===undefined?'void':Math.round(F-below),beyond:below2.length>0})}}}}
  return out}
const files=fs.readdirSync(R.DATA).filter(f=>/^map0x..\.gz\.wasm$/.test(f));const all=[];
for(const f of files){try{const o=scan(path.join(R.DATA,f));all.push(...o);console.log(f.slice(3,7),o.length?o[0].name:'',o.length,'lean+void',o.filter(c=>c.lean&&c.under==='void').length)}catch(e){console.log(f,'ERR',e.message.slice(0,80))}}
fs.writeFileSync(path.join(__dirname,'wedge-candidates.json'),JSON.stringify(all));
const L=['map,name,part,x,y,z,bx,bz,ledge,angle,lean,under,beyond'];for(const c of all)L.push([c.map,c.name,c.part,c.x,c.y,c.z,c.bx,c.bz,c.ledge,c.angle,c.lean,c.under,c.beyond].join(','));fs.writeFileSync(path.join(__dirname,'wedge-candidates.csv'),L.join('\n'));
console.log('total',all.length);
