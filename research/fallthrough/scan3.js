// Claude 2026-11-29: whole-game engine scan for the floor fall-through at a vertical riser, BOTH ways of getting pinned:
//  way 1 (640 style)  : a Talon Trot JUMP pinned on the step edge at terminal fall speed (synthetic start, as the 9 Nov census)
//  way 2 (DoG style)  : plain Talon Trot run into the riser from 90 out (natural run; needs something to hold him: a corner / object)
// Objects: room props + every category-6 actor with a collision model (objprops.json). node scan2.js <map hex> [out dir]
'use strict';
const path=require('path'),fs=require('fs');const U='/mnt/user-data/uploads/banjo/bkuni',E=path.join(U,'engine');
global.self=global;const BK=require(path.join(E,'bkcol.js'));global.BK=BK;const BM=require(path.join(E,'bkmove.js'));global.BKMOVE=BM;const RM=require(path.join(E,'room.js'));const F=Math.fround;
const OBJ=JSON.parse(fs.readFileSync('/mnt/user-data/uploads/banjo/research/dog/gamescan-20261129/objprops.json'));
const mapHex=process.argv[2];const mid=parseInt(mapHex,16);const outDir=process.argv[3]||'out';fs.mkdirSync(outDir,{recursive:true});
const r=RM.loadRoom(path.join(U,'data','map0x'+mapHex.toUpperCase()+'.gz.wasm'));
const props=(r.props||[]).slice();let added=0;
for(const o of (OBJ.maps['0x'+mapHex.toUpperCase()]||[])){if(props.some(p=>Math.hypot(p.position[0]-o.position[0],p.position[1]-o.position[1],p.position[2]-o.position[2])<6))continue;props.push(Object.assign({},o,{collision:OBJ.models[String(o.model)]}));added++}
const w=new BK.World(BK.load_model(r.opa,'opa'),r.xlu?BK.load_model(r.xlu,'xlu'):null,BK.load_props(props),mid);
// ---- geometry soup (map + objects) for candidate points
const nrm=(a,b,c)=>{const u=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],v=[c[0]-a[0],c[1]-a[1],c[2]-a[2]];const n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]];const m=Math.hypot(n[0],n[1],n[2]);return m>1e-9?[n[0]/m,n[1]/m,n[2]/m]:null};
const T=[];const add=(V,tris,src)=>{for(const t of tris){const a=V[t[0]],b=V[t[1]],c=V[t[2]];const n=nrm(a,b,c);if(n)T.push({p:[a,b,c],n,src})}};
for(const k of ['opa','xlu'])if(r[k]&&r[k].collision)add(r[k].vertices,r[k].collision.triangles,'map');
for(const p of props){const m=p.collision;if(!m||!m.collision)continue;const yw=(p.rotation?p.rotation[1]:0)*Math.PI/180,cs=Math.cos(yw),sn=Math.sin(yw),sc=p.scale||1;const V=m.vertices.map(v=>[p.position[0]+v[0]*sc*cs+v[2]*sc*sn,p.position[1]+v[1]*sc,p.position[2]-v[0]*sc*sn+v[2]*sc*cs]);add(V,m.collision.triangles,'obj:'+(p.name||''))}
const inside=(px,pz,a,b,c)=>{const s=(p,q,r)=>(p[0]-r[0])*(q[2]-r[2])-(q[0]-r[0])*(p[2]-r[2]);const p=[px,0,pz];const d1=s(p,a,b),d2=s(p,b,c),d3=s(p,c,a);return !((d1<0||d2<0||d3<0)&&(d1>0||d2>0||d3>0))};
const CS=200,G=new Map();for(const f of T){if(f.n[1]<0.7)continue;const xs=f.p.map(q=>q[0]),zs=f.p.map(q=>q[2]);for(let i=Math.floor(Math.min(...xs)/CS);i<=Math.floor(Math.max(...xs)/CS);i++)for(let j=Math.floor(Math.min(...zs)/CS);j<=Math.floor(Math.max(...zs)/CS);j++){const k=i+','+j;if(!G.has(k))G.set(k,[]);G.get(k).push(f)}}
const floorsAt=(x,z)=>{const o=[];for(const f of (G.get(Math.floor(x/CS)+','+Math.floor(z/CS))||[]))if(inside(x,z,...f.p)){const a=f.p[0];o.push(a[1]-(f.n[0]*(x-a[0])+f.n[2]*(z-a[2]))/f.n[1])}return o};
const pts=[];const seen=new Set();
for(const t of T){if(!(t.n[1]>=0&&t.n[1]<0.02))continue;const hn=Math.hypot(t.n[0],t.n[2]);if(hn<0.5)continue;const nx=t.n[0]/hn,nz=t.n[2]/hn;
  const s=t.p.slice().sort((a,b)=>a[1]-b[1]);if(Math.abs(s[1][1]-s[0][1])>6||s[2][1]-s[0][1]<12)continue;const a=s[0],b=s[1];const L=Math.hypot(b[0]-a[0],b[2]-a[2]);if(L<24)continue;const Fy=(a[1]+b[1])/2;
  const n=Math.max(1,Math.floor(L/40));for(let i=0;i<n;i++){const u=(i+0.5)/n;const x=a[0]+(b[0]-a[0])*u,z=a[2]+(b[2]-a[2])*u;
    if(!floorsAt(x+20*nx,z+20*nz).some(y=>Math.abs(y-Fy)<=8))continue;const k=Math.round(x/20)+','+Math.round(Fy/10)+','+Math.round(z/20);if(seen.has(k))continue;seen.add(k);
    pts.push({x,y:Fy,z,nx,nz,src:t.src,top:Math.round(s[2][1]-Fy)})}}
// ---- engine tests
const stick=(h)=>{const e=(h+270)*Math.PI/180;return {sx:Math.round(127*Math.cos(e)),sy:Math.round(127*Math.sin(e))}};
function trot(pos,yaw,ver,fr){const p=new BM.Player(w,{map:mid,pos,yaw,version:ver,cam:0});for(let i=0;i<6;i++)p.step({Z:true},fr);for(let i=0;i<3;i++)p.step({Z:true,Cl:true},fr);for(let i=0;i<14;i++)p.step({Z:true},fr);for(let i=0;i<40&&p.state!==0x15&&p.state!==0x16;i++)p.step({Z:true},fr);return p}
function watch(p,inp,fr,Fy,n){let py=p.pos[1],held=0;for(let k=1;k<=n;k++){const x=p.step(inp,fr);const y=x.pos[1];
    if(py>Fy-5&&y<py-80&&y<Fy-60&&held>=5&&floorsAt(x.pos[0],x.pos[2]).some(fy=>fy>y+30&&fy<Fy+20)){   // a floor must be directly above him (otherwise he just dropped off the side of the step)
      let low=y,st=x.stateName,gr=false,k2=0;for(;k2<60;k2++){const q=p.step(inp,fr);if(q.pos[1]<low)low=q.pos[1];st=q.stateName;if(q.grounded||q.pos[1]>Fy-5){gr=true;break}if(/SWIM|WATER|DIVE/.test(st||''))break;if(q.pos[1]<Fy-3000)break}
      return {clip:1,at:k,y:+y.toFixed(1),after:(p.pos[1]>Fy-5)?'back up':gr?('lands '+Math.round(Fy-p.pos[1])+' below'):/SWIM|WATER|DIVE/.test(st||'')?('water '+Math.round(Fy-p.pos[1])+' below'):'void'}}
    if(!x.grounded&&y>Fy+2&&y<Fy+60)held++;else if(x.grounded)held=0;py=y;if(y<Fy-200)break}
  return {clip:0}}
const TIM=[['NTSC',3],['PAL',2]];const res=[];let nrun=0;const t0=Date.now();
for(const c of pts){const hin=(Math.atan2(-c.nx,-c.nz)*180/Math.PI+360)%360;const row={map:'0x'+mapHex.toUpperCase(),name:r.name,x:Math.round(c.x),y:Math.round(c.y),z:Math.round(c.z),riser_top:c.top,src:c.src};let any=false;
  for(const [ver,fr] of TIM){
    // way 1: trot jump, then placed pinned at terminal speed
    let c1=0,n1=0,aft1={};
    if(floorsAt(c.x+60*c.nx,c.z+60*c.nz).some(y=>Math.abs(y-c.y)<=12)){for(const da of [-12,-5,0,5,12]){try{const p=trot([c.x+60*c.nx,c.y,c.z+60*c.nz],hin,ver,fr);if(p.state!==0x15&&p.state!==0x16)continue;p.step({Z:true,A:true},fr);p.step({Z:true,A:true},fr);for(let i=0;i<4;i++)p.step({Z:true},fr);if(p.state!==0x08)continue;
        const X=F(c.x+18.4*c.nx),Z=F(c.z+18.4*c.nz),Y=F(c.y+14);p.pos=[X,Y,Z];p.vel=[F(-680*c.nx),F(-4000),F(-680*c.nz)];p.grounded=false;p.stable=false;p.holdCounter=0;p.tracker.unk1C=[X,Y,Z];if(p.tracker.unk28)p.tracker.unk28=[X,Y,Z];p.fallStart=[X,Y,Z];
        n1++;nrun++;const o=watch(p,Object.assign({Z:true},stick(hin+da)),fr,c.y,150);if(o.clip){c1++;aft1[o.after]=(aft1[o.after]||0)+1}}catch(e){if(!global._e){global._e=1;console.log("ERR",e.stack.split("\n").slice(0,4).join(" | "))}}}}
    // way 2: plain trot from 90 out
    let c2=0,n2=0,aft2={};
    if(floorsAt(c.x+90*c.nx,c.z+90*c.nz).some(y=>Math.abs(y-c.y)<=12)){for(const da of [-45,-25,-10,0,10,25,45]){try{const p=trot([c.x+90*c.nx,c.y,c.z+90*c.nz],hin+da,ver,fr);if(p.state!==0x15&&p.state!==0x16)continue;n2++;nrun++;const o=watch(p,Object.assign({Z:true},stick(hin+da)),fr,c.y,130);if(o.clip){c2++;aft2[o.after]=(aft2[o.after]||0)+1}}catch(e){if(!global._e){global._e=1;console.log("ERR",e.stack.split("\n").slice(0,4).join(" | "))}}}}
    const tag=ver+fr;row['w1_'+tag]=c1+'/'+n1;row['w2_'+tag]=c2+'/'+n2;row['w1after_'+tag]=Object.entries(aft1).map(e=>e.join(':')).join(' ');row['w2after_'+tag]=Object.entries(aft2).map(e=>e.join(':')).join(' ');if(c1||c2)any=true}
  if(any)res.push(row)}
fs.writeFileSync(path.join(outDir,mapHex.toUpperCase()+'.json'),JSON.stringify({map:mapHex,name:r.name,points:pts.length,objects_added:added,runs:nrun,ms:Date.now()-t0,hits:res}));
console.log(mapHex,r.name,'points',pts.length,'objs+',added,'runs',nrun,'hits',res.length,((Date.now()-t0)/1000).toFixed(0)+'s');
