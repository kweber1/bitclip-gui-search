/* clip810.c -- Claude 2026-11-25: C port of bkuni/engine/bkcol.js predict() (map collision only, no props, no water) for the
   810 NTSC egg-lag + pause punch-cancel clip scan (A held the whole jump).
   cl /O2 /fp:strict clip810.c      |  gcc -O2 -ffp-contract=off -o clip810 clip810.c -lm
   clip810 test cases.txt            -> one line per case: held hits grounded hc ybits xbits zbits
   clip810 scan cracks.txt free.txt out.txt part parts [ystep]                                                               */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
typedef float f32; typedef struct { int vi[3][3]; f32 v[3][3], ab[3], ac[3], lineN[3], unitN[3], tmin[3], tmax[3]; unsigned flags; } Tri;
static Tri *T; static int NT, NC, (*CELL)[2]; static int CMIN[3], CMAX[3], YS, ZS, SCALE; static f32 GN;
static f32 STORED[3][3]; static int HAS_STORED;
typedef struct { Tri*T; int NT,NC; int (*CELL)[2]; int CMIN[3],CMAX[3],YS,ZS,SCALE; f32 GN; } CL; static CL MAPCL, DOORCL; static int HAVE_DOOR;
static f32 DPOS[3], DGN, DSC, DW[4][4], DM[4][4], DR[4][4];
static void save_cl(CL*c){ c->T=T; c->NT=NT; c->NC=NC; c->CELL=CELL; memcpy(c->CMIN,CMIN,sizeof CMIN); memcpy(c->CMAX,CMAX,sizeof CMAX); c->YS=YS; c->ZS=ZS; c->SCALE=SCALE; c->GN=GN; }
static void use_cl(const CL*c){ T=c->T; NT=c->NT; NC=c->NC; CELL=c->CELL; memcpy(CMIN,c->CMIN,sizeof CMIN); memcpy(CMAX,c->CMAX,sizeof CMAX); YS=c->YS; ZS=c->ZS; SCALE=c->SCALE; GN=c->GN; }
#define FA(a,b) ((f32)((a)+(b)))
#define FS(a,b) ((f32)((a)-(b)))
#define FM(a,b) ((f32)((a)*(b)))
#define FD(a,b) ((f32)((a)/(b)))
static f32 dot3(const f32*a,const f32*b){ return FA(FA(FM(a[0],b[0]),FM(a[1],b[1])),FM(a[2],b[2])); }
static f32 lensq(const f32*a){ return FA(FA(FM(a[0],a[0]),FM(a[1],a[1])),FM(a[2],a[2])); }
static void vsub(const f32*a,const f32*b,f32*o){ o[0]=FS(a[0],b[0]); o[1]=FS(a[1],b[1]); o[2]=FS(a[2],b[2]); }
static void vadd(const f32*a,const f32*b,f32*o){ o[0]=FA(a[0],b[0]); o[1]=FA(a[1],b[1]); o[2]=FA(a[2],b[2]); }
static void vscale(const f32*a,f32 s,f32*o){ o[0]=FM(a[0],s); o[1]=FM(a[1],s); o[2]=FM(a[2],s); }
static void vcp(const f32*a,f32*o){ o[0]=a[0]; o[1]=a[1]; o[2]=a[2]; }
static void cross3(const f32*a,const f32*b,f32*o){ f32 r[3]; r[0]=FS(FM(a[1],b[2]),FM(a[2],b[1])); r[1]=FS(FM(a[2],b[0]),FM(a[0],b[2])); r[2]=FS(FM(a[0],b[1]),FM(a[1],b[0])); vcp(r,o); }
static f32 fsq(f32 x){ return (f32)sqrt((double)x); }
static void normalize(const f32*v,f32*o){ f32 l2=lensq(v); if(l2!=0){ f32 inv=(f32)(1.0/(double)fsq(l2)); vscale(v,inv,o); } else vcp(v,o); }
static void set_length(const f32*v,f32 len,f32*o){ f32 mag=fsq(lensq(v)); if(mag!=0) vscale(v,FD(len,mag),o); else vcp(v,o); }
static f32 dist2(const f32*a,const f32*b){ f32 d[3]; vsub(a,b,d); return lensq(d); }
static f32 absf(f32 x){ return x>0?x:-x; }
/* libultra sinf/cosf, acos table */
static double hexd(unsigned h,unsigned l){ uint64_t u=((uint64_t)h<<32)|l; double d; memcpy(&d,&u,8); return d; }
static double NP[5],RPI,PIHI,PILO; static unsigned short ACOS[10001];
static double rnd(double d){ return d>=0?trunc(d+0.5):trunc(d-0.5); }
static double poly(double dx){ double xsq=dx*dx; double p=((NP[4]*xsq+NP[3])*xsq+NP[2])*xsq+NP[1]; return dx+(dx*xsq)*p; }
static unsigned fbits(f32 f){ unsigned u; memcpy(&u,&f,4); return u; }
static f32 bitsf(unsigned u){ f32 f; memcpy(&f,&u,4); return f; }
static f32 lib_sinf(f32 x){ int xpt=(fbits(x)>>22)&0x1ff; if(xpt<0xff){ if(xpt>=0xe6) return (f32)poly((double)x); return x; }
  if(xpt<0x136){ double dx=x; double n=rnd(dx*RPI); dx=dx-n*PIHI; dx=dx-n*PILO; f32 r=(f32)poly(dx); return (((long long)n)&1)==0?r:-r; } return 0; }
static f32 lib_cosf(f32 x){ int xpt=(fbits(x)>>22)&0x1ff; if(xpt<0x136){ double dx=absf(x); double n=rnd(dx*RPI+0.5); double dn=n-0.5; dx=dx-dn*PIHI; dx=dx-dn*PILO; f32 r=(f32)poly(dx); return (((long long)n)&1)==0?r:-r; } return 0; }
static void init_math(void){ NP[0]=hexd(0x3ff00000,0); NP[1]=hexd(0xbfc55554,0xbc83656d); NP[2]=hexd(0x3f8110ed,0x3804c2a0); NP[3]=hexd(0xbf29f6ff,0xeea56814); NP[4]=hexd(0x3ec5dbdf,0x0e314bfe);
  RPI=hexd(0x3fd45f30,0x6dc9c883); PIHI=hexd(0x400921fb,0x50000000); PILO=hexd(0x3e6110b4,0x611a6263);
  const double M_PI_=3.14159265358979323846; for(int i=0;i<=10000;i++){ f32 s=lib_sinf((f32)(i*90.0/10000*M_PI_/180)); ACOS[i]=(unsigned short)(((int)trunc((double)FM(s,65535.0f)))&0xFFFF); } }
static f32 ml_acosf(f32 x){ f32 xa=x>=0?x:-x; int target=((int)trunc((double)xa*65535.0))&0xFFFF; int lo=0,hi=10000,idx=10000;
  while((hi-lo>=2)&&target!=ACOS[idx]){ idx=(hi+lo)/2; if(target<ACOS[idx]) hi=idx; else lo=idx; } return (f32)(idx*90.0/10000.0); }
#define BAD_DTOR (3.141592654/180.0)
static f32 ml_cos_deg(f32 a){ return lib_cosf((f32)((double)a*BAD_DTOR)); }
static f32 sin_between(const f32*v1,const f32*v2){ f32 a=fsq(lensq(v1)), b=fsq(lensq(v2)); f32 c[3]; cross3(v1,v2,c); return FD(fsq(lensq(c)),FM(a,b)); }
static void f_80259554(const f32*v1,const f32*v2,const f32*v3,f32*o){ f32 t1[3],t2[3]; vsub(v2,v1,t1); vsub(v3,v1,t2); f32 mag=fsq(lensq(t2)); if(mag==0){ vcp(v1,o); return; }
  f32 t3=ml_acosf(FD(FM(sin_between(t1,t2),mag),mag)); f32 q[3]; set_length(t1,FM(ml_cos_deg(t3),mag),q); if(dot3(q,t2)>0) vadd(v1,q,o); else vsub(v1,q,o); }
static void f_802596AC(const f32*a1,const f32*a2,const f32*a3,f32*o){ f32 a0[3]; f_80259554(a1,a2,a3,a0); f32 a=dist2(a1,a2), b=dist2(a1,a0), c=dist2(a2,a0); if(a<b||a<c){ if(b<c) vcp(a1,a0); else vcp(a2,a0); } vcp(a0,o); }
static void nearest_on_edges(const f32*p,f32 tri[3][3],f32*o){ f32 s40[3],s34[3],s28[3]; f_802596AC(tri[0],tri[1],p,s40); f_802596AC(tri[1],tri[2],p,s34); f_802596AC(tri[2],tri[0],p,s28);
  f32 d54=dist2(s40,p), d50=dist2(s34,p), d4c=dist2(s28,p); if(d54<d50){ if(d4c<d54) vcp(s28,o); else vcp(s40,o); } else { if(d4c<d50) vcp(s28,o); else vcp(s34,o); } }
static void project_on_plane(const f32*p,f32 tri[3][3],f32*o){ f32 a[3],b[3],n[3]; vsub(tri[1],tri[0],a); vsub(tri[2],tri[0],b); cross3(a,b,n); normalize(n,n); f32 s=FS(dot3(n,p),dot3(n,tri[0])); f32 q[3]; vscale(n,s,q); vsub(p,q,o); }
/* cells */
static int cdiv(int a,int b){ return a/b; }
static int cells_for(const double*mn,const double*mx,int is_float,int*out){ if(SCALE==0){ out[0]=0; return 1; } int ms[3],xs[3];
  for(int i=0;i<3;i++){ int a,b; int ia=(int)trunc(mn[i]), ib=(int)trunc(mx[i]); (void)is_float; a=mn[i]>=0?cdiv(ia,SCALE):cdiv(ia,SCALE)-1; b=mx[i]>=0?cdiv(ib,SCALE):cdiv(ib,SCALE)-1;
    if(a<CMIN[i])a=CMIN[i]; if(CMAX[i]<a)a=CMAX[i]; if(b<CMIN[i])b=CMIN[i]; if(CMAX[i]<b)b=CMAX[i]; ms[i]=a-CMIN[i]; xs[i]=b-CMIN[i]; }
  int n=0; for(int z=ms[2];z<=xs[2];z++) for(int y=ms[1];y<=xs[1];y++) for(int x=ms[0];x<=xs[0];x++) out[n++]=ZS*z+x+y*YS; return n; }
static void store(const Tri*t){ if(t){ for(int k=0;k<3;k++) for(int j=0;j<3;j++) STORED[k][j]=(f32)t->vi[k][j]; HAS_STORED=1; } }
static const unsigned FILT=0x5E0000;
static int tri_test(const Tri*t,const f32*n,const f32*pos,f32 r2,double rd,int mode,f32*nsum,int*matched){ /* shared by sphere (mode 0) and iteration (mode 1) */
  const f32 (*tc)[3]=t->v; f32 s0[3]; vsub(pos,tc[0],s0); f32 th=dot3(s0,n);
  if(mode==0){ if(th<=-rd||rd<=th) return 0; } else { if(-rd>=th||th>=rd) return 0; }
  f32 l2=lensq(n); if(l2==0) return 0; f32 k=FD(-th,l2); f32 pp[3]={FA(pos[0],FM(k,n[0])),FA(pos[1],FM(k,n[1])),FA(pos[2],FM(k,n[2]))};
  int pa=absf(n[0])>absf(n[1])?0:1; pa=absf(n[2])>absf(n[pa])?2:pa; int i1=(pa+1)%3,i2=(pa+2)%3;
  f32 a0=FS(pp[i1],tc[0][i1]), a1=t->ab[i1], a2=t->ac[i1], b0=FS(pp[i2],tc[0][i2]), b1=t->ab[i2], b2=t->ac[i2];
  f32 den=FS(FM(a1,b2),FM(b1,a2)); f32 u=FD(FS(FM(a0,b2),FM(b0,a2)),den);
  if(mode==0){ if(0<=u&&u<=1){ f32 w=FD(FS(FM(a1,b0),FM(b1,a0)),den); if(0<=w&&w<=1&&FA(u,w)<=1){ *matched=1; vadd(nsum,n,nsum); return 1; } } }
  else { f32 w=FD(FS(FM(a1,b0),FM(b1,a0)),den); if(0<=u&&u<=1&&0<=w&&w<=1&&0<=FS(1.0f,FA(u,w))){ *matched=1; vadd(nsum,n,nsum); return 1; } }
  f32 s[3][3]; for(int i=0;i<3;i++){ vsub(pos,tc[i],s[i]); if(lensq(s[i])<r2){ *matched=1; vadd(nsum,n,nsum); return 1; } }
  for(int i=0;i<3;i++){ f32 e[3]; vsub(tc[(i+1)%3],tc[i],e); f32 el=lensq(e); normalize(e,e); f32 d0=dot3(e,s[i]);
    if(d0>=0&&FM(d0,d0)<=el){ f32 q[3]={FS(s[i][0],FM(d0,e[0])),FS(s[i][1],FM(d0,e[1])),FS(s[i][2],FM(d0,e[2]))}; if(lensq(q)<r2){ *matched=1; vadd(nsum,n,nsum); return 1; } } }
  return 0; }
static const Tri* cl_sphere(const f32*pos,f32 radius,f32*nout){ double rp=(double)radius+0.5; f32 mn[3],mx[3]; double dmn[3],dmx[3]; for(int i=0;i<3;i++){ mn[i]=(f32)((double)pos[i]-rp); mx[i]=(f32)((double)pos[i]+rp); dmn[i]=mn[i]; dmx[i]=mx[i]; }
  for(int i=0;i<3;i++) if(mx[i]<=-GN||mn[i]>=GN) return NULL;
  const Tri*matched=NULL; f32 acc[3]={0,0,0}; double rd=(double)radius-0.5; f32 r2=FM(radius,radius); int cells[512]; int nc=cells_for(dmn,dmx,1,cells);
  for(int c=0;c<nc;c++){ if(cells[c]<0||cells[c]>=NC) continue; int st=CELL[cells[c]][0], n=CELL[cells[c]][1];
    for(int k=st;k<st+n;k++){ const Tri*t=&T[k]; if(t->flags&FILT) continue;
      if(mx[0]<t->tmin[0]||t->tmax[0]<mn[0]) continue; if(mx[1]<t->tmin[1]||t->tmax[1]<mn[1]) continue; if(mx[2]<t->tmin[2]||t->tmax[2]<mn[2]) continue;
      const f32*n3=t->unitN; if(n3[0]==0&&n3[1]==0&&n3[2]==0) continue; int m=0; tri_test(t,n3,pos,r2,rd,0,acc,&m); if(m) matched=t; } }
  if(matched) normalize(acc,nout); store(matched); return matched; }
typedef struct { const Tri*t; f32 n[3]; } Ent;
static int fast_check(const f32*p1,const f32*p2,const f32*vel,f32 margin,Ent*act){ f32 mn[3],mx[3]; double dmn[3],dmx[3];
  for(int i=0;i<3;i++){ if(p1[i]<p2[i]){ mn[i]=p1[i]; mx[i]=p2[i]; } else { mn[i]=p2[i]; mx[i]=p1[i]; } mn[i]=FS(mn[i],margin); mx[i]=FA(mx[i],margin); dmn[i]=mn[i]; dmx[i]=mx[i]; }
  for(int i=0;i<3;i++) if(mx[i]<=-GN||mn[i]>=GN) return -1;
  int cells[512]; int nc=cells_for(dmn,dmx,1,cells); int na=0;
  for(int c=0;c<nc;c++){ if(cells[c]<0||cells[c]>=NC) continue; int st=CELL[cells[c]][0], n=CELL[cells[c]][1];
    for(int k=st;k<st+n;k++){ const Tri*t=&T[k]; if(t->flags&FILT) continue;
      if(t->tmin[0]>mx[0]||t->tmax[0]<mn[0]) continue; if(t->tmin[1]>mx[1]||t->tmax[1]<mn[1]) continue; if(t->tmin[2]>mx[2]||t->tmax[2]<mn[2]) continue;
      f32 n3[3]; vcp(t->unitN,n3);
      if(t->flags&0x10000){ f32 d[3]; vsub(p1,t->v[0],d); if(dot3(d,n3)<0){ n3[0]=-n3[0]; n3[1]=-n3[1]; n3[2]=-n3[2]; } } else if(dot3(n3,vel)>0) continue;
      act[na].t=t; vcp(n3,act[na].n); na++; if(na>100) return na; } }
  return na; }
static const Ent* iteration(const Ent*act,int na,const f32*pos,f32 radius,f32*nsum){ const Ent*coll=NULL; nsum[0]=nsum[1]=nsum[2]=0; double rd=(double)radius-0.5; f32 r2=FM(radius,radius);
  for(int i=0;i<na;i++){ int m=0; tri_test(act[i].t,act[i].n,pos,r2,rd,1,nsum,&m); if(m) coll=&act[i]; } return coll; }
static const Tri* moving_sphere(const f32*p1,f32*p2,f32 radius,f32*nout,int steps){ f32 vel[3]; vsub(p2,p1,vel); Ent act[128]; int na=fast_check(p1,p2,vel,(f32)((double)radius+0.5),act); if(na<=0) return NULL;
  f32 tn[3]; const Ent*coll=iteration(act,na,p2,radius,tn); if(!coll) return NULL; f32 normal[3]; vcp(tn,normal); f32 dist_[3]; vsub(p2,p1,dist_); vcp(p1,p2); f32 start=0,end=1;
  for(int s=0;s<steps;s++){ f32 cur=(f32)(((double)start+(double)end)*0.5); f32 cp[3]={FA(p1[0],FM(cur,dist_[0])),FA(p1[1],FM(cur,dist_[1])),FA(p1[2],FM(cur,dist_[2]))}; f32 tn2[3]; const Ent*c2=iteration(act,na,cp,radius,tn2);
    if(c2){ vcp(tn2,normal); end=cur; coll=c2; } else { vcp(cp,p2); start=cur; } }
  normalize(normal,nout); store(coll->t); return coll->t; }
static const Tri* cl_line(const f32*start,f32*end,f32*nout,unsigned filt){ const Tri*res=NULL; int mn[3],mx[3]; f32 d[3]; double dmn[3],dmx[3];
#define BOUNDS() { for(int i=0;i<3;i++){ if(start[i]<end[i]){ mn[i]=(int)trunc((double)start[i]); mx[i]=(int)trunc((double)end[i]); } else { mn[i]=(int)trunc((double)end[i]); mx[i]=(int)trunc((double)start[i]); } mn[i]-=1; mx[i]+=1; } vsub(end,start,d); }
  BOUNDS(); for(int i=0;i<3;i++) if((f32)mx[i]<=-GN||GN<=(f32)mn[i]) return NULL;
  for(int i=0;i<3;i++){ dmn[i]=mn[i]; dmx[i]=mx[i]; } int cells[512]; int nc=cells_for(dmn,dmx,0,cells);
  for(int c=0;c<nc;c++){ if(cells[c]<0||cells[c]>=NC) continue; int st=CELL[cells[c]][0], n=CELL[cells[c]][1];
    for(int k=st;k<st+n;k++){ const Tri*t=&T[k]; if(t->flags&filt) continue; const int (*vi)[3]=t->vi;
      if(vi[0][0]<mn[0]&&vi[1][0]<mn[0]&&vi[2][0]<mn[0]) continue; if(vi[0][0]>mx[0]&&vi[1][0]>mx[0]&&vi[2][0]>mx[0]) continue;
      if(vi[0][2]<mn[2]&&vi[1][2]<mn[2]&&vi[2][2]<mn[2]) continue; if(vi[0][2]>mx[2]&&vi[1][2]>mx[2]&&vi[2][2]>mx[2]) continue;
      if(vi[0][1]<mn[1]&&vi[1][1]<mn[1]&&vi[2][1]<mn[1]) continue; if(vi[0][1]>mx[1]&&vi[1][1]>mx[1]&&vi[2][1]>mx[1]) continue;
      f32 nn[3]; vcp(t->lineN,nn); f32 ls[3],le[3]; vsub(start,t->v[0],ls); vsub(end,t->v[0],le); f32 a=dot3(ls,nn), b=dot3(le,nn);
      if(!(a>=0&&b>=0)&&!(a<=0&&b<=0)){ if((t->flags&0x10000)&&a<0){ nn[0]=-nn[0]; nn[1]=-nn[1]; nn[2]=-nn[2]; }
        f32 nd=dot3(nn,d); f32 p=dot3(t->v[0],nn); if(nd==0) continue; f32 tt=FD(-FS(dot3(nn,start),p),nd); if(tt<=0||tt>=1) continue;
        f32 cur[3]={FA(start[0],FM(tt,d[0])),FA(start[1],FM(tt,d[1])),FA(start[2],FM(tt,d[2]))};
        int pa=absf(nn[0])>absf(nn[1])?0:1; pa=absf(nn[2])>absf(nn[pa])?2:pa; int i1=(pa+1)%3,i2=(pa+2)%3;
        f32 f0=FS(cur[i1],t->v[0][i1]), f1=t->ab[i1], f2=t->ac[i1], e0=FS(cur[i2],t->v[0][i2]), e1=t->ab[i2], e2=t->ac[i2];
        f32 den=FS(FM(f1,e2),FM(e1,f2)); f32 u=FD(FS(FM(f0,e2),FM(e0,f2)),den); if(u<0||1<u) continue;
        f32 w=FD(FS(FM(f1,e0),FM(e1,f0)),den); if(w<0||w>1) continue; if(FA(u,w)>1) continue;
        res=t; vcp(cur,end); normalize(nn,nout); BOUNDS(); } } }
  store(res); return res; }
static void mapply(f32 m[4][4],const f32*v,f32*o){ f32 r[3]; for(int i=0;i<3;i++) r[i]=FA(FA(FA(FM(v[0],m[0][i]),FM(v[1],m[1][i])),FM(v[2],m[2][i])),m[3][i]); o[0]=r[0]; o[1]=r[1]; o[2]=r[2]; }
static f32 vdist(const f32*a,const f32*b){ return fsq(dist2(a,b)); }
static void store_back(void){ if(HAS_STORED) for(int k=0;k<3;k++) mapply(DM,STORED[k],STORED[k]); }
static f32 dist_to_line(const f32*s,const f32*e,const f32*p){ f32 dir[3]; vsub(e,s,dir); f32 L=fsq(lensq(dir)); if(L<0.01) return vdist(s,p); f32 off[3]; vsub(p,s,off); f32 pd=fsq(lensq(off)); if(pd<0.01) return pd;
  f32 pf=FD(dot3(dir,off),FM(L,pd)); f32 pr=FD(FM(pf,pd),L); f32 q[3]={FA(s[0],FM(dir[0],pr)),FA(s[1],FM(dir[1],pr)),FA(s[2],FM(dir[2],pr))}; return vdist(q,p); }
static int point_on_line(const f32*pt,f32 margin,const f32*s,const f32*e){ if(margin<=dist_to_line(s,e,pt)) return 0; f32 mid[3]={FD(FA(s[0],e[0]),2.0f),FD(FA(s[1],e[1]),2.0f),FD(FA(s[2],e[2]),2.0f)}; if(FA(vdist(mid,s),margin)<=vdist(mid,pt)) return 0; return 1; }
static const Tri* w_line(const f32*start,f32*end,f32*nout,unsigned filt){ const Tri*res=cl_line(start,end,nout,filt);
  if(HAVE_DOOR&&point_on_line(DPOS,DGN,start,end)){ f32 os[3],oe[3],n[3]; mapply(DW,start,os); mapply(DW,end,oe); vcp(nout,n); use_cl(&DOORCL); const Tri*t=cl_line(os,oe,n,filt); use_cl(&MAPCL);
    if(t){ mapply(DM,oe,end); mapply(DR,n,nout); store_back(); res=t; } }
  return res; }
static const Tri* w_sphere(f32*c,f32 radius,f32*nout){ const Tri*res=cl_sphere(c,radius,nout);
  if(HAVE_DOOR&&!(DGN<=FS(vdist(c,DPOS),radius))){ f32 oc[3],n[3]; mapply(DW,c,oc); vcp(nout,n); use_cl(&DOORCL); const Tri*t=cl_sphere(oc,FD(radius,DSC),n); use_cl(&MAPCL); if(t){ mapply(DM,oc,c); mapply(DR,n,nout); store_back(); res=t; } }
  return res; }
static const Tri* w_moving_sphere(const f32*p1,f32*p2,f32 radius,f32*nout,int steps){ const Tri*res=moving_sphere(p1,p2,radius,nout,steps);
  if(HAVE_DOOR&&!(DGN<=FS(vdist(p2,DPOS),radius))){ f32 o1[3],o2[3],n[3]; mapply(DW,p1,o1); mapply(DW,p2,o2); vcp(nout,n); use_cl(&DOORCL); const Tri*t=moving_sphere(o1,o2,FD(radius,DSC),n,steps); use_cl(&MAPCL); if(t){ mapply(DM,o2,p2); mapply(DR,n,nout); store_back(); res=t; } }
  return res; }
/* floor tracker, mode 2, no water in this room: floor height and normal under pos; returns 0 = no floor */
static const Tri* ray(const f32*pos,f32 a1,f32 a2,unsigned filt,f32*ry,f32*rn){ f32 s[3],e[3]; vcp(pos,s); vcp(pos,e); s[1]=FA(s[1],a1); e[1]=FA(e[1],a2); f32 n[3]={0,0,0}; const Tri*t=w_line(s,e,n,filt); *ry=e[1]; vcp(n,rn); return t; }
static const Tri* ray500(const f32*pos,f32 a1,f32 a2,unsigned filt,f32*ry,f32*rn){ if(absf(FS(a2,a1))>500){ const Tri*t;
    if(a1<a2){ t=ray(pos,a1,FA(a1,500.0f),filt,ry,rn); if(!t) t=ray(pos,FS(FA(a1,500.0f),1.0f),a2,filt,ry,rn); } else { t=ray(pos,a1,FS(a1,500.0f),filt,ry,rn); if(!t) t=ray(pos,FA(FS(a1,500.0f),1.0f),a2,filt,ry,rn); } return t; }
  return ray(pos,a1,a2,filt,ry,rn); }
static int floor_at(const f32*pos,f32*fy,f32*fn){ f32 ry,rn[3]; const Tri*t=ray500(pos,56.0f,-1300.0f,0x400000,&ry,rn);
  if(!t){ *fy=-9000.0f; fn[0]=0; fn[1]=1; fn[2]=0; return 0; }
  if(rn[1]<0&&!(t->flags&0x10000)){ f32 sp64=FS(ry,pos[1]); t=ray500(pos,FS(sp64,1.0f),FS(sp64,1300.0f),0x400000|0x1E0000,&ry,rn); if(t){ *fy=ry; vcp(rn,fn); return 1; } *fy=-9000.0f; fn[0]=0; fn[1]=1; fn[2]=0; return 0; }
  *fy=ry; vcp(rn,fn); return 1; }
typedef struct { int held,hits,grounded,hc; f32 res[3]; } PR;
typedef struct { f32 u0[3],uC[3],u34[3],u28[3],u1C[3]; int u8C; const Tri*u18; } Pass;
static void floor_snap(f32*pos,int*grounded,const f32*d238){ f32 fy,n[3]; floor_at(pos,&fy,n); int prev=*grounded; *grounded=0;
  if(!(n[1]<0.432)){ if(pos[1]<=fy){ pos[1]=fy; *grounded=1; } else if(prev!=0&&d238[1]<0){ if(n[1]<0.9){ if(pos[1]<FA(fy,30.0f)){ pos[1]=fy; *grounded=1; } } else if(pos[1]<FA(fy,5.0f)){ pos[1]=fy; *grounded=1; } } } }
static PR predict(const f32*old_in,const f32*tgt,int grounded_in,int hold_counter){ const f32 h=80.0f, r=35.0f; f32 old[3]; vcp(old_in,old); f32 d238[3]; vsub(tgt,old,d238); int grounded=grounded_in?1:0;
  f32 sp390[3]; vcp(old,sp390); f32 c[3]={old[0],FA(old[1],h),old[2]}; f32 nrm[3]={0,0,0};
  if(w_sphere(c,r,nrm)){ sp390[0]=FA(old[0],FM(nrm[0],r)); sp390[1]=FA(old[1],FM(nrm[1],r)); sp390[2]=FA(old[2],FM(nrm[2],r)); vcp(sp390,old);
    f32 a[3],b[3]; vcp(old,a); vcp(old,b); a[1]=FA(a[1],100.0f); b[1]=FS(b[1],500.0f); f32 n2[3]={0,0,0}; const Tri*t2=w_line(a,b,n2,FILT); if(t2&&(!(n2[1]<0)||(t2->flags&0x10000))&&old[1]<b[1]) old[1]=b[1]; }
  Pass P[6]; const Tri*last204=NULL; int count=0; int i=0;
  while(i<5){ Pass*cur=&P[i]; Pass*prev=i?&P[i-1]:NULL; if(i){ vcp(prev->u0,cur->u0); vcp(prev->uC,cur->uC); } else { vcp(tgt,cur->u0); vcp(old,cur->uC); } cur->u18=NULL; cur->u1C[0]=cur->u1C[1]=cur->u1C[2]=0;
    f32 *u0=cur->u0,*uC=cur->uC; f32 sp364[3]; vcp(u0,sp364); f32 sp380[3]; vsub(u0,uC,sp380); f32 tf=FS(FM(r,2.0f),4.0f);
    if(lensq(sp380)>FM(tf,tf)){ f32 sp38c=u0[1]; f32 s34[3],s28[3],s20[3],s2c[3],dd[3]; vcp(uC,s34); vcp(u0,s28); s34[1]=FA(s34[1],h); s28[1]=FA(s28[1],h); vcp(s28,s20); vsub(s20,s34,dd); set_length(dd,FS(r,1.0f),s2c); vadd(s20,s2c,s20); f32 n44[3]={0,0,0};
      const Tri*lh=w_line(s34,s20,n44,FILT);
      if(lh){ vsub(s20,s2c,s20); vcp(s20,s28); s28[1]=FS(s28[1],h); vcp(s28,u0); f32 spn[3]; normalize(sp380,spn); if(dot3(spn,n44)>0){ lh=NULL; vcp(sp364,u0); } }
      if(lh){ if(n44[1]>=0&&n44[1]<0.02) u0[1]=sp38c; } }
    floor_snap(u0,&grounded,d238); cur->u8C=grounded;
    cur->u34[0]=uC[0]; cur->u34[1]=FA(h,uC[1]); cur->u34[2]=uC[2]; cur->u28[0]=u0[0]; cur->u28[1]=FA(h,u0[1]); cur->u28[2]=u0[2];
    f32 n1c[3]={0,0,0}; const Tri*hit=w_moving_sphere(cur->u34,cur->u28,r,n1c,3); cur->u18=hit; vcp(n1c,cur->u1C);
    if(!hit) break;
    count++; last204=hit;
    if(i==2){ if(hit==P[0].u18&&hit!=prev->u18){ f32 s[3]; vadd(cur->u1C,prev->u1C,s); normalize(s,cur->u1C); }
      if(cur->u18==P[0].u18){ if(cur->u18==prev->u18&&HAS_STORED){ f32 u68[3][3]; memcpy(u68,STORED,sizeof u68); f32 s380[3],s3a0[3],dd[3]; project_on_plane(u0,u68,s380); vsub(u0,s380,dd); set_length(dd,FA(r,1.0f),s3a0); vadd(s380,s3a0,s380);
          if(!(cur->u18->flags&0x10000)){ f32 a[3]={s380[0],FA(s380[1],h),s380[2]}, b[3]={u0[0],FA(u0[1],h),u0[2]}; const Tri*hh=w_moving_sphere(a,b,r,cur->u1C,3); if(hh){ u0[0]=b[0]; u0[1]=FS(b[1],h); u0[2]=b[2]; } cur->u18=hh; }
          else vcp(s380,u0); } } }
    if(cur->u8C==0&&cur->u18&&d238[1]<0){ if(absf(cur->u1C[1])<0.01&&HAS_STORED){ f32 u68[3][3]; memcpy(u68,STORED,sizeof u68); f32 s380[3],s374[3],q[3]; project_on_plane(u0,u68,s380); vscale(cur->u1C,FA(r,1.0f),q); vadd(s380,q,s374);
        f32 a[3]={s374[0],FA(s374[1],h),s374[2]}, b[3]={s380[0],FA(s380[1],h),s380[2]}; const Tri*hh=w_moving_sphere(a,b,r,cur->u1C,3); if(hh){ s380[0]=b[0]; s380[1]=FS(b[1],h); s380[2]=b[2]; } cur->u18=hh; u0[0]=s380[0]; u0[2]=s380[2]; } }
    if(cur->u1C[1]>0.999&&cur->u18){ f32 u68[3][3]; memcpy(u68,STORED,sizeof u68); f32 near_[3]; nearest_on_edges(u0,u68,near_); f32 s[3]={FS(u0[0],near_[0]),0,FS(u0[2],near_[2])}; set_length(s,FA(1.0f,r),s); vadd(s,near_,s); u0[0]=s[0]; u0[2]=s[2]; }
    else if(cur->u1C[0]!=0||cur->u1C[1]!=0||cur->u1C[2]!=0){ f32 a[3],b[3],dd[3]; vsub(u0,uC,a); vsub(cur->u28,cur->u34,b); vsub(a,b,dd); f32 ph=-dot3(cur->u1C,dd); if(5>ph) ph=5.0f;
      u0[0]=FA(u0[0],FM(ph,cur->u1C[0])); u0[1]=FA(u0[1],FM(ph,cur->u1C[1])); u0[2]=FA(u0[2],FM(ph,cur->u1C[2])); }
    i++; }
  PR o; o.held=(i==5); int falling_hold=o.held&&grounded==0&&last204!=NULL&&tgt[1]<old[1]; if(o.held) vcp(sp390,o.res); else vcp(P[i].u0,o.res);
  o.grounded=grounded; if(hold_counter==3) o.grounded=1; o.hc=falling_hold?(hold_counter+1<3?hold_counter+1:3):0; o.hits=count; return o; }
static void load(const char*fn){ FILE*f=fopen(fn,"r"); if(!f){ fprintf(stderr,"no %s\n",fn); exit(1); } float gn; fscanf(f,"%d %d %d %d %d %d %d %d %d %d %d %f",&CMIN[0],&CMIN[1],&CMIN[2],&CMAX[0],&CMAX[1],&CMAX[2],&YS,&ZS,&SCALE,&NC,&NT,&gn); GN=gn;
  CELL=malloc(sizeof(int)*2*NC); for(int i=0;i<NC;i++) fscanf(f,"%d %d",&CELL[i][0],&CELL[i][1]); T=calloc(NT,sizeof(Tri));
  for(int i=0;i<NT;i++){ Tri*t=&T[i]; int a[9]; fscanf(f,"%u %d %d %d %d %d %d %d %d %d",&t->flags,a,a+1,a+2,a+3,a+4,a+5,a+6,a+7,a+8); for(int k=0;k<3;k++) for(int j=0;j<3;j++){ t->vi[k][j]=a[k*3+j]; t->v[k][j]=(f32)a[k*3+j]; }
    vsub(t->v[1],t->v[0],t->ab); vsub(t->v[2],t->v[0],t->ac); f32 cr[3]; cross3(t->ab,t->ac,cr); const f32 L=100000.0f;
    if(L<cr[0]||L<cr[1]||L<cr[2]||cr[0]<-L||cr[1]<-L||cr[2]<-L){ t->lineN[0]=FD(cr[0],L); t->lineN[1]=FD(cr[1],L); t->lineN[2]=FD(cr[2],L); } else vcp(cr,t->lineN);
    normalize(cr,t->unitN); for(int j=0;j<3;j++){ f32 mn=t->v[0][j],mx=t->v[0][j]; for(int k=1;k<3;k++){ if(t->v[k][j]<mn)mn=t->v[k][j]; if(t->v[k][j]>mx)mx=t->v[k][j]; } t->tmin[j]=mn; t->tmax[j]=mx; } }
  fclose(f); }
static void load_door(const char*fn){ FILE*f=fopen(fn,"r"); if(!f) return; unsigned u[16]; fscanf(f,"%u %u %u %u %u",&u[0],&u[1],&u[2],&u[3],&u[4]); DPOS[0]=bitsf(u[0]); DPOS[1]=bitsf(u[1]); DPOS[2]=bitsf(u[2]); DGN=bitsf(u[3]); DSC=bitsf(u[4]);
  f32 (*MM[3])[4]={DW,DM,DR}; for(int m=0;m<3;m++) for(int i=0;i<16;i++){ unsigned q; fscanf(f,"%u",&q); MM[m][i/4][i%4]=bitsf(q); } fclose(f); HAVE_DOOR=1; }
/* free-flight table: [q+QOFF][k+1] */
#define QLO (-650)
#define QHI 275
static struct { int i; f32 y,vy; int ok; } FREE_[QHI-QLO+1][512];
#define YQ 0.004
typedef struct { int clip,at,holds; char type; } RR; static int ONLYDOOR=-1; static int MODE2=0, KK0=1, KK1=25;   /* MODE2: k = N: the first N updates (from the claw) are 2 frames, the rest 3 */
static RR fast(f32 x,f32 z,int q,int k){ RR o={0,99,0,'-'}; if(q<QLO||q>QHI||!FREE_[q-QLO][k+1].ok){ o.at=-1; return o; } f32 y=FREE_[q-QLO][k+1].y, vy=FREE_[q-QLO][k+1].vy; int i0=FREE_[q-QLO][k+1].i, hc=0;
  const f32 DT3=0.05f, DT2=(f32)(2*(1.0/60)), G=-2700.0f, TERM=-4000.0f;
  for(int i=i0;i<i0+14;i++){ int kk4=(MODE2==4)?((k+1)%40)-1:0; f32 dt=(MODE2==4?(i==kk4):MODE2==3?(i>=(k-1)/25+1&&i<(k-1)/25+1+(k-1)%25+1):MODE2?(i<k):(i==k))?DT2:DT3; vy=FA(vy,FM(dt,G)); if(vy<TERM) vy=TERM; f32 tg=FA(y,FM(vy,dt)); f32 a[3]={x,y,z}, b[3]={x,tg,z}; PR r=predict(a,b,0,hc);
    if(r.held){ o.holds++; hc=r.hc; continue; }
    if(!(r.res[0]==x&&r.res[2]==z)){ o.at=i; return o; }
    if(r.grounded){ o.at=i; if(r.res[1]<-100){ o.clip=1; o.type='L'; } return o; }
    y=r.res[1]; hc=r.hc; if(y<-125){ o.clip=1; o.at=i; o.type='F'; return o; } }
  return o; }
int main(int c,char**v){ init_math(); load_door("door.txt"); if(HAVE_DOOR){ load("doorcl.txt"); save_cl(&DOORCL); } load("col93.txt"); save_cl(&MAPCL);
  if(!strcmp(v[1],"test")){ FILE*f=fopen(v[2],"r"); unsigned xb,zb,yo,yt; int hc;
    while(fscanf(f,"%u %u %u %u %d",&xb,&zb,&yo,&yt,&hc)==5){ f32 a[3]={bitsf(xb),bitsf(yo),bitsf(zb)}, b[3]={bitsf(xb),bitsf(yt),bitsf(zb)}; HAS_STORED=0; PR r=predict(a,b,0,hc); printf("%d %d %d %d %u %u %u\n",r.held,r.hits,r.grounded,r.hc,fbits(r.res[1]),fbits(r.res[0]),fbits(r.res[2])); }
    return 0; }
  if(!strcmp(v[1],"scan")){ FILE*f=fopen(v[3],"r"); int q,k,i,st; unsigned yb,vb; if(getenv("MODE2")) MODE2=1; if(getenv("MODE3")) MODE2=3; if(getenv("KK0")) KK0=atoi(getenv("KK0")); if(getenv("KK1")) KK1=atoi(getenv("KK1")); while(fscanf(f,"%d %d %d %u %u %d",&q,&k,&i,&yb,&vb,&st)==6){ if(k>=1000){ k=k-1000-1; MODE2=4; } else if(k>=200) k-=200; else if(k>=100) k-=100; if(q<QLO||q>QHI) continue; FREE_[q-QLO][k+1].i=i; FREE_[q-QLO][k+1].y=bitsf(yb); FREE_[q-QLO][k+1].vy=bitsf(vb); FREE_[q-QLO][k+1].ok=1; } fclose(f);
    int part=atoi(v[5]), parts=atoi(v[6]), ystep=c>7?atoi(v[7]):1; if(c>8) ONLYDOOR=atoi(v[8]); int KMAX=30; f=fopen(v[2],"r"); FILE*out=fopen(v[4],"w"); char line[256]; long long li=-1,n=0,nc=0,nprop=0,nrange=0,npred=0,nbehind=0;
    while(fgets(line,sizeof line,f)){ li++; if(li%parts!=part) continue; unsigned xb,zb; if(sscanf(line,"%u %u",&xb,&zb)!=2) continue; f32 x=bitsf(xb), z=bitsf(zb); n++;
      if(ONLYDOOR>=0){ int dz=(z>715.0f&&x>-282.0f&&x<160.0f); if(dz!=ONLYDOOR) continue; }
      if(z>780.0f){ nbehind++; continue; }   /* behind the door wall */
      f32 lvl=0; int nl=0; { static const double OF[4][2]={{0.06,0},{-0.06,0},{0,0.06},{0,-0.06}}; for(int a=0;a<4;a++){ f32 p[3]={(f32)((double)x+OF[a][0]),5.0f,(f32)((double)z+OF[a][1])}; f32 fy,fn[3]; HAS_STORED=0; if(floor_at(p,&fy,fn)&&fy>-30&&fy<30){ if(!nl||fy<lvl) lvl=fy; nl++; } } } if(!nl) continue;
      int qmin=1<<30,qmax=-(1<<30),nq=0; for(int a=0;a<360;a+=4) for(int ri=0;ri<3;ri++){ double rr=(MODE2==1)?(ri==0?1.45:ri==1?1.55:1.65):(ri==0?3.2:ri==1?3.5:3.8); f32 p[3]; p[0]=(f32)((double)x-rr*sin(a*3.14159265358979323846/180)); p[1]=5.0f; p[2]=(f32)((double)z-rr*cos(a*3.14159265358979323846/180));
          f32 fy,fn[3]; HAS_STORED=0; if(!floor_at(p,&fy,fn)) continue; if(fy<lvl-1.5f||fy>lvl+1.5f) continue; int qq=(int)floor((double)fy/YQ+0.5); if(qq<qmin)qmin=qq; if(qq>qmax)qmax=qq; nq++; }
      if(!nq) continue; int qa=qmin-1,qb=qmax+1; if(qmin==0&&qmax==0){ qa=qb=0; }
      if(qa<QLO||qb>QHI){ fprintf(out,"R %u %u %d %d\n",xb,zb,qa,qb); nrange++; if(qa<QLO)qa=QLO; if(qb>QHI)qb=QHI; }
      if(MODE2==4){ int coupled=getenv("COUPLED")!=NULL; for(q=qa;q<=qb;q+=ystep) for(int K=1;K<=10;K++){ HAS_STORED=0; int slot0=K*40+(-1)+1-1; RR base=fast(x,z,q,slot0); if(base.clip){ fprintf(out,"C %u %u %.9g %.9g %d %d %c %d %d K%d\n",xb,zb,x,z,q,-1,base.type,base.at,base.holds,K); nc++; }
          int km=base.at+1; if(km>30) km=30; for(k=1;k<=km;k++){ if(coupled&&(k<K||k>K+2)) continue; RR r=fast(x,z,q,K*40+k+1-1); if(r.clip){ fprintf(out,"C %u %u %.9g %.9g %d %d %c %d %d K%d\n",xb,zb,x,z,q,k,r.type,r.at,r.holds,K); nc++; } } } }
      else if(MODE2){ for(q=qa;q<=qb;q+=ystep) for(k=(MODE2==3?KK0:1);k<=(MODE2==3?KK1:8);k++){ HAS_STORED=0; RR r=fast(x,z,q,k); if(r.clip){ fprintf(out,"C %u %u %.9g %.9g %d %d %c %d %d\n",xb,zb,x,z,q,(MODE2==3?200:100)+k,r.type,r.at,r.holds); nc++; } } }
      else
      for(q=qa;q<=qb;q+=ystep){ HAS_STORED=0; RR base=fast(x,z,q,-1); if(base.clip){ fprintf(out,"C %u %u %.9g %.9g %d -1 %c %d %d\n",xb,zb,x,z,q,base.type,base.at,base.holds); nc++; }
        int km=base.at+1; if(km>KMAX) km=KMAX; for(k=1;k<=km;k++){ RR r=fast(x,z,q,k); if(r.clip){ fprintf(out,"C %u %u %.9g %.9g %d %d %c %d %d\n",xb,zb,x,z,q,k,r.type,r.at,r.holds); nc++; } } }
      if(n%20000==0){ fprintf(stderr,"%lld cracks, %lld clip lines, %lld door zone, %lld range\n",n,nc,nprop,nrange); fflush(out); } }
    fprintf(stderr,"done %lld cracks, %lld clip lines, %lld behind the door, %lld range\n",n,nc,nbehind,nrange); fclose(out); return 0; }
  return 1; }
