'use strict';
const path=require('path'),fs=require('fs');const U='/mnt/user-data/uploads/banjo/bkuni',E=path.join(U,'engine');
global.self=global;const BK=require(path.join(E,'bkcol.js'));global.BK=BK;const BM=require(path.join(E,'bkmove.js'));global.BKMOVE=BM;const RM=require(path.join(E,'room.js'));const F=Math.fround;
const OBJ=JSON.parse(fs.readFileSync('/mnt/user-data/uploads/banjo/research/dog/gamescan-20261129/objprops.json'));
const r=RM.loadRoom(path.join(U,'data','map0x75.gz.wasm'));const props=(r.props||[]).slice();
for(const o of (OBJ.maps['0x75']||[])){if(props.some(p=>Math.hypot(p.position[0]-o.position[0],p.position[1]-o.position[1],p.position[2]-o.position[2])<6))continue;props.push(Object.assign({},o,{collision:OBJ.models[String(o.model)]}))}
const w=new BK.World(BK.load_model(r.opa,'opa'),r.xlu?BK.load_model(r.xlu,'xlu'):null,BK.load_props(props),0x75);
const stick=(h)=>{const e=(h+270)*Math.PI/180;return {sx:Math.round(127*Math.cos(e)),sy:Math.round(127*Math.sin(e))}};
function trot(pos,yaw,ver,fr){const p=new BM.Player(w,{map:0x75,pos,yaw,version:ver,cam:0});for(let i=0;i<6;i++)p.step({Z:true},fr);for(let i=0;i<3;i++)p.step({Z:true,Cl:true},fr);for(let i=0;i<14;i++)p.step({Z:true},fr);for(let i=0;i<40&&p.state!==0x15&&p.state!==0x16;i++)p.step({Z:true},fr);return p}
const mode=process.argv[2];const CL={A:{y:153,z:339,x0:-208,x1:208},B:{y:76,z:492,x0:-208,x1:208},C:{y:-884,z:6302,x0:45,x1:565}}[process.argv[3]];const side=+(process.argv[4]||1); // side: +1 = Banjo stands at z > edge
const TIM=[['NTSC',2],['NTSC',3],['PAL',2]];const out=[];
function fin(p,Fy,fr){let st='';for(let k=0;k<80;k++){const q=p.step({},fr);st=q.stateName;if(q.grounded)break;if(q.pos[1]<Fy-3000)break}return p.pos.map(v=>+v.toFixed(1)).join(' ')+' '+(p.grounded?'ground':'falling')}
const hin=side>0?180:0;
for(const [ver,fr] of TIM){
 if(mode==='trot'){for(let x=CL.x0;x<=CL.x1;x+=26)for(const D of [50,70,90,120,160,220,300])for(let da=-40;da<=40;da+=5){
   const sx=x-D*Math.sin((hin+da)*Math.PI/180)*1,sz=CL.z+side*0+(-D*Math.cos((hin+da)*Math.PI/180));   // start so that heading hin+da points at (x, edge)
   let p;try{p=trot([sx,CL.y,sz],hin+da,ver,fr)}catch(e){continue}if(p.state!==0x15&&p.state!==0x16)continue;if(Math.abs(p.pos[1]-CL.y)>3)continue;
   let py=p.pos[1],held=0,clip=null;for(let k=1;k<=170;k++){const q=p.step(Object.assign({Z:true},stick(hin+da)),fr);const y=q.pos[1];if(py>CL.y-5&&y<py-60&&y<CL.y-40&&held>=3){clip=k;break}if(!q.grounded&&y>CL.y+2&&y<CL.y+70)held++;else if(q.grounded)held=0;py=y;if(Math.abs(q.pos[2]-CL.z)>400)break}
   out.push([ver+fr,'trot',x,D,da,clip?1:0,clip||0,clip?fin(p,CL.y,fr):''].join(','))}}
 else{for(let x=CL.x0;x<=CL.x1;x+=40)for(const d of [36,40,45,50,56,62,70,80])for(const ah of [2,8,20])for(const k0 of [0,3,6,9,12,16,20,26])for(const da of [-8,0,8]){
   let p;try{p=trot([x,CL.y,CL.z+side*d],hin,ver,fr)}catch(e){continue}if(p.state!==0x15)continue;if(Math.abs(p.pos[1]-CL.y)>3)continue;
   let py=p.pos[1],held=0,clip=null,maxvy=0;for(let k=0;k<320;k++){const inp={Z:true,A:k<ah};if(k>=k0)Object.assign(inp,stick(hin+da));const q=p.step(inp,fr);const y=q.pos[1];if(-q.vel[1]>maxvy)maxvy=-q.vel[1];if(k>3&&py>CL.y-5&&y<py-60&&y<CL.y-40&&held>=3){clip=k;break}if(!q.grounded&&y>CL.y+2&&y<CL.y+70)held++;else if(q.grounded){held=0;if(k>40&&q.stateName!=='TROT_JUMP')break}py=y}
   out.push([ver+fr,'jump',x,d,ah,k0,da,clip?1:0,clip||0,Math.round(maxvy),clip?fin(p,CL.y,fr):''].join(','))}}}
fs.writeFileSync('mmm-'+mode+'-'+process.argv[3]+'.csv',out.join('\n'));const n=out.length,c=out.filter(l=>l.split(',')[mode==='trot'?5:7]==='1').length;console.log(mode,process.argv[3],'runs',n,'clips',c);
