// Claude 2026-11-17: zone camera (dynamic camera state 0x11) for the 450-door area of MAP 0x6F, JS port of bkcam_port.h cam11_update
// with this area's node (219.697647, 1728.58801, 177.173187), close = far = 1000, spring 1.75/3.75, turn 2.75/12.
const {BK}=require('./lib.js');
const F=Math.fround; const BAD_DTOR=3.141592654/180.0;
const NX=F(219.697647), NY=F(1728.58801), NZ=F(177.173187), CLOSE=F(1000), FAR=F(1000), D9EC=F(1.75), D9F0=F(3.75), D9D4=F(2.75), D9D8=F(12);
function norm(a){ a=F(a); if(a<0){ a=norm(-a); a=F(360-a); } if(a>=360) a=F(a-360*Math.trunc(a/360)); return a; }
function diff(a,b){ let d=F(a-b); while(d>180) d=F(d-360); while(d<=-180) d=F(d+360); return d; }
function hv(a,b){ const dx=F(b[0]-a[0]), dy=F(b[1]-a[1]), dz=F(b[2]-a[2]); const ft2=F(F(dx*dx)+F(dz*dz)); const hd=F(Math.sqrt(ft2)); let o2,o1;
  if(hd>0.01){ o2=BK.ml_acosf(F(dx/hd)); if(dz<0) o2=F(180-o2); if(dx<0) o2=F(360-o2); } else o2=0;
  const dist=F(Math.sqrt(F(F(dy*dy)+ft2))); if(dist>0.01){ o1=BK.ml_acosf(F(dy/dist)); if(hd<0) o1=F(180-o1); if(dy<0) o1=F(360-o1); } else o1=0; return [o1,o2]; }
function setLen(v,len){ const m=F(Math.sqrt(F(F(F(v[0]*v[0])+F(v[1]*v[1]))+F(v[2]*v[2])))); if(m!==0){ const k=F(len/m); return [F(v[0]*k),F(v[1]*k),F(v[2]*k)]; } return v.slice(); }
class Cam11 { constructor(pos,rot,sv=[0,0,0],tv=[0,0]){ this.pos=pos.map(F); this.rot=rot.map(F); this.sv=sv.map(F); this.tv=tv.map(F); }
  clone(){ return new Cam11(this.pos,this.rot,this.sv,this.tv); }
  update(P,frames=2){ const fl=P.floorY(); const t=[P.pos[0],P.pos[1],P.pos[2]].map(F); if(F(fl+130)<t[1]) t[1]=F(t[1]+F(-50)); else t[1]=F(fl+80);
    let s24=[F(this.pos[0]-t[0]),0,F(this.pos[2]-t[2])]; let s20=F(Math.sqrt(F(F(s24[0]*s24[0])+F(s24[2]*s24[2])))); if(s20<CLOSE) s20=CLOSE; if(FAR<s20) s20=FAR;
    const s34=[F(NX-t[0]),0,F(NZ-t[2])]; const s30=F(Math.sqrt(F(F(s34[0]*s34[0])+F(s34[2]*s34[2])))); if(s30<s20) s20=s30;
    s24=setLen(s34,s20); s24[0]=F(s24[0]+t[0]); s24[2]=F(s24[2]+t[2]); s24[1]=NY;
    const p=this.pos.slice(); const n=frames*6; const dd=[0,0,0];
    for(let i=0;i<n;i++){ for(let k=0;k<3;k++){ const d=F(s24[k]-p[k]); const s48=F(D9EC*(0.003333*d)); const s3c=F(s48-this.sv[k]); this.sv[k]=F(this.sv[k]+s3c*0.003333*D9F0); dd[k]=d; }
      for(let k=0;k<3;k++){ const v=this.sv[k], d=dd[k]; if(Math.abs(d)<Math.abs(v) && 0.0<=F(v*d)){ this.sv[k]=0; p[k]=s24[k]; } }
      for(let k=0;k<3;k++) p[k]=F(p[k]+this.sv[k]); }
    this.pos=p; const [o1,o2]=hv(t,this.pos); const tr=[norm(-o1),o2]; const dt=F(Math.min(frames*(1.0/50),0.06));
    const cr=this.rot.slice(); const d0=diff(tr[0],cr[0]), d1=diff(tr[1],cr[1]);
    const s44=[F(F(d0*dt)*D9D4),F(F(d1*dt)*D9D4)]; let s38=[F(s44[0]-this.tv[0]),F(s44[1]-this.tv[1])]; s38=[F(D9D8*(0.0333*s38[0])),F(D9D8*(0.0333*s38[1]))];
    this.tv[0]=F(this.tv[0]+s38[0]); this.tv[1]=F(this.tv[1]+s38[1]);
    if(Math.abs(d0)<Math.abs(this.tv[0]) && F(this.tv[0]*d0)>0){ this.tv[0]=0; cr[0]=tr[0]; }
    if(Math.abs(d1)<Math.abs(this.tv[1]) && F(this.tv[1]*d1)>0){ this.tv[1]=0; cr[1]=tr[1]; }
    cr[0]=norm(F(cr[0]+this.tv[0])); cr[1]=norm(F(cr[1]+this.tv[1])); this.rot=cr; return this.rot[1]; } }
module.exports={Cam11};
