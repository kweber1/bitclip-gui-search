/* route810.c -- Claude 2026-11-25: shortest route (twirls + right-away punch cancels) from the "use-2" start to ANY clip spot.
   modes: claw cases.txt | twirl | search ...   (collision / floor code shared with clip810.c) */
/* route810d.c -- Claude 2026-11-25: route810c.c + the exact camera inside search2 (crouch turns use the one real camera value). Starts file needs 6 camera columns (startscam.js). */
#define main clip_main
#include "clip810.c"
#undef main
#define NFX 120
static int LAGC=0;   /* LAGC = 1: every punch cancel's claw update is a 3-frame (lag) update */
static f32 SC2,SC3; static const f32 DTN=0.0333333351f, DTL=0.0500000007f;
static void rinit(void){ SC2=(f32)((double)DTN/0.0333333); SC3=(f32)((double)DTL/0.0333333); }
static f32 nrmA(f32 a){ if(a>=360.0f) a=(f32)(a-360.0f); if(a<0.0f) a=(f32)(a+360.0f); return a; }
static f32 twirl(f32 yaw,int t){ f32 TWS=(f32)(90.0f*DTN); f32 e=nrmA((f32)(yaw+180.0f)); f32 d=t>0?TWS:-TWS; int n=t>0?t:-t; for(int i=0;i<n;i++) e=nrmA((f32)(e+d)); return nrmA((f32)(e+180.0f)); }
/* the claw step vector for a facing on a floor with unit normal n; three = 3-frame update */
static void clawvec(f32 yaw,const f32*n,int three,f32*dx,f32*dz){ f32 a=(f32)((double)yaw*BAD_DTOR); f32 sn=lib_sinf(a), cs=lib_cosf(a); f32 tmp=FA(FM(0.0f,lib_sinf(0.0f)),FM(lib_cosf(0.0f),160.0f));
  f32 tx=FA(FM(tmp,sn),FM(cs,0.0f)), tz=FS(FM(tmp,cs),FM(sn,0.0f));
  f32 l2=FA(FA(FM(tx,tx),0.0f),FM(tz,tz)); f32 s0=tx,s2=tz,s1=0; if(l2!=0){ f32 inv=(f32)(1.0/(double)fsq(l2)); s0=FM(tx,inv); s1=FM(0.0f,inv); s2=FM(tz,inv); }
  f32 s44=FA(FA(FM(s0,n[0]),FM(s1,n[1])),FM(s2,n[2]));
  if(s44!=0){ f32 k; if(s44<0){ f32 s40=(f32)(0.5*(double)s44); k=(f32)(1.0+(double)s40); } else { f32 s40=(f32)((double)s44*0.2); k=(f32)((double)s40+1.0); } tx=FM(tx,k); tz=FM(tz,k); }
  const f32 fr=0.29f; f32 sc=three?SC3:SC2, dt=three?DTL:DTN; f32 vx=FA(0.0f,FM(FS(FM(tx,fr),FM(0.0f,fr)),sc)), vz=FA(0.0f,FM(FS(FM(tz,fr),FM(0.0f,fr)),sc));
  if(absf(vx)<0.0001) vx=0; if(absf(vz)<0.0001) vz=0; *dx=FM(vx,dt); *dz=FM(vz,dt); }
static int *RL[2], RLN[2];
static void build_lists(void){ for(int s=0;s<2;s++){ double mn[3]={s?10:-10,-1299,650}, mx[3]={s?10:-10,58,650}; int cells[512]; int nc=cells_for(mn,mx,0,cells); RL[s]=malloc(sizeof(int)*NT); RLN[s]=0;
    for(int c=0;c<nc;c++){ if(cells[c]<0||cells[c]>=NC) continue; int st=CELL[cells[c]][0], n=CELL[cells[c]][1]; for(int k=st;k<st+n;k++){ const Tri*t=&T[k]; if(t->tmax[0]<-134||t->tmin[0]>94||t->tmax[2]<590||t->tmin[2]>716) continue; RL[s][RLN[s]++]=k; } } } }
static int floor_xz(f32 x,f32 z,f32*fy,f32*fn){ f32 p[3]={x,2.0f,z}; if(RL[0]&&x>-130.0f&&x<90.0f&&z>594.0f&&z<712.0f&&!(x>-2.0f&&x<2.0f)){ int s=x>0; TLIST=RL[s]; TLN=RLN[s]; int r=floor_at(p,fy,fn); TLIST=NULL; return r; } return floor_at(p,fy,fn); }
typedef struct { unsigned nb[3]; f32 dx[2],dz[2]; int ok; } CV; static CV CVT[NFX][12];
static void clawcached(int g,f32 yaw,const f32*n,int three,f32*dx,f32*dz){ unsigned b0=fbits(n[0]),b1=fbits(n[1]),b2=fbits(n[2]); CV*row=CVT[g]; for(int i=0;i<12;i++){ if(!row[i].ok) break; if(row[i].nb[0]==b0&&row[i].nb[1]==b1&&row[i].nb[2]==b2){ *dx=row[i].dx[three]; *dz=row[i].dz[three]; return; } } clawvec(yaw,n,three,dx,dz); }
static void claw_prefill(const f32*yaws){ /* every floor normal in the region */ f32 norms[12][3]; int nn=0; for(int s=0;s<2;s++) for(int k=0;k<RLN[s];k++){ const Tri*t=&T[RL[s][k]]; f32 n[3]; normalize(t->lineN,n); if(n[1]<0.5f) continue; int dup=0; for(int m=0;m<nn;m++) if(!memcmp(norms[m],n,12)) dup=1; if(!dup&&nn<12) memcpy(norms[nn++],n,12); }
  for(int g=0;g<NFX;g++) for(int m=0;m<nn;m++){ CV*e=&CVT[g][m]; e->nb[0]=fbits(norms[m][0]); e->nb[1]=fbits(norms[m][1]); e->nb[2]=fbits(norms[m][2]); clawvec(yaws[g],norms[m],0,&e->dx[0],&e->dz[0]); clawvec(yaws[g],norms[m],1,&e->dx[1],&e->dz[1]); e->ok=1; } fprintf(stderr,"%d floor normals in the region, %d + %d floor triangles\n",nn,RLN[0],RLN[1]); }

/* ---------------- route search ---------------- */
#include <omp.h>
#define NF 120
static f32 FYAW[NF]; static f32 SX,SZ; static int BUDGET;
#define MM 3
typedef struct { uint64_t key; uint64_t m[MM+1][2]; unsigned char any; } HE;   /* m[c] = facings with completion cost c; any = completion cost with any facing (0 = none) */ static HE*HT; static uint64_t HMASK; static long long HN;
static uint64_t hkey(f32 x,f32 z){ return ((uint64_t)fbits(x)<<32)|fbits(z); }
static uint64_t hmix(uint64_t k){ k^=k>>33; k*=0xff51afd7ed558ccdULL; k^=k>>33; k*=0xc4ceb9fe1a85ec53ULL; k^=k>>33; return k; }
static HE* hfind(uint64_t k,int add){ uint64_t i=hmix(k)&HMASK; for(;;){ HE*e=&HT[i]; if(e->key==k) return e; if(e->key==0){ if(!add) return NULL; e->key=k; HN++; return e; } i=(i+1)&HMASK; } }
#define BIT(m,g) (((m)[(g)>>6]>>((g)&63))&1)
#define SET(m,g) ((m)[(g)>>6]|=1ULL<<((g)&63))
typedef struct { unsigned xb,zb; int nq; short q[128]; signed char k[128]; } Clip; static Clip*CL_; static int NCL;
typedef struct { uint64_t key; int ci; } CE; static CE*CT; static uint64_t CMASK;
static int clip_at(f32 x,f32 z){ uint64_t k=hkey(x,z); uint64_t i=hmix(k)&CMASK; for(;;){ if(CT[i].key==k) return CT[i].ci; if(CT[i].key==0) return -1; i=(i+1)&CMASK; } }
static int clip_ok(int ci,int q){ for(int t=0;t<CL_[ci].nq;t++){ int dq=CL_[ci].q[t]-q; if(dq>=-1&&dq<=1) return 1; } return 0; }
/* is (x,z) with facing g a final origin? (3-frame claw lands on a clip crack, origin height inside that crack's window) */
static int final_ok(f32 x,f32 z,int g,const f32*fn,f32 fy,f32*lx,f32*lz){ f32 dx,dz; clawcached(g,FYAW[g],fn,1,&dx,&dz); f32 cx=FA(x,dx), cz=FA(z,dz); int ci=clip_at(cx,cz); if(ci<0) return -1; int q=(int)floor((double)fy/YQ+0.5); if(!clip_ok(ci,q)) return -1; if(lx){ *lx=cx; *lz=cz; } return ci; }
#define GX0 (-140.0) 
#define GZ0 (590.0)
#define GW 960
#define GH 560
static float *DG;
static float dnear(f32 x,f32 z){ int i=(int)(((double)x-GX0)*4), j=(int)(((double)z-GZ0)*4); if(i<0||j<0||i>=GW||j>=GH) return 1e9f; return DG[j*GW+i]; }
static int region_ok(f32 x,f32 z){ return x>-130.0f&&x<90.0f&&z>595.0f&&z<712.0f; }
typedef struct { int g[20], n[20], r; } Path;
static long long NODES;
#pragma omp threadprivate(NODES)
static FILE*HITS; static int BEST; static long long NHITS;
/* print every way to finish from (x,z,f) with at most `left` more moves */
static void finish_rec(Path*p,int cost,f32 x,f32 z,int f,int left,f32 fy,const f32*fn){ 
  for(int gf=0;gf<NF;gf++){ int ft=(gf!=f); if(ft>left) continue; f32 lx,lz; int ci=final_ok(x,z,gf,fn,fy,&lx,&lz); if(ci<0) continue;
    #pragma omp critical
    { fprintf(HITS,"cost %d runs",cost+ft); for(int i=0;i<p->r;i++) fprintf(HITS," %d:%d",p->g[i],p->n[i]); fprintf(HITS," final %d origin %u %u (%.6f %.6f y %.6f) lands %u %u (%.9g %.9g)\n",gf,fbits(x),fbits(z),x,z,fy,fbits(lx),fbits(lz),lx,lz); fflush(HITS); NHITS++; if(cost+ft<BEST) BEST=cost+ft; } }
  if(left<1) return;
  for(int g=0;g<NF;g++){ int tc=(g!=f); if(p->r>0&&g==f&&0) continue; if(tc+1>left) continue; f32 cx=x,cz=z,n3[3],fy2; vcp(fn,n3); int r=p->r; int merge=(r>0&&p->g[r-1]==g&&!tc); if(!merge){ p->g[r]=g; p->n[r]=0; p->r=r+1; } int ri=merge?r-1:r; int n0=p->n[ri];
    for(int n=1;tc+n<=left;n++){ f32 dx,dz; clawcached(g,FYAW[g],n3,LAGC,&dx,&dz); cx=FA(cx,dx); cz=FA(cz,dz); if(!region_ok(cx,cz)||!floor_xz(cx,cz,&fy2,n3)) break; p->n[ri]=n0+n; 
      /* after this run: either final (any facing) or another run with a different facing */
      for(int gf=0;gf<NF;gf++){ int ft=(gf!=g); if(tc+n+ft>left) continue; f32 lx,lz; int ci=final_ok(cx,cz,gf,n3,fy2,&lx,&lz); if(ci<0) continue;
        #pragma omp critical
        { fprintf(HITS,"cost %d runs",cost+tc+n+ft); for(int i=0;i<p->r;i++) fprintf(HITS," %d:%d",p->g[i],p->n[i]); fprintf(HITS," final %d origin %u %u (%.6f %.6f y %.6f) lands %u %u (%.9g %.9g)\n",gf,fbits(cx),fbits(cz),cx,cz,fy2,fbits(lx),fbits(lz),lx,lz); fflush(HITS); NHITS++; if(cost+tc+n+ft<BEST) BEST=cost+tc+n+ft; } }
      if(left-tc-n>=2){ for(int g2=0;g2<NF;g2++){ if(g2==g) continue; f32 ex=cx,ez=cz,m3[3],fy3; vcp(n3,m3); int r2=p->r; p->g[r2]=g2; p->r=r2+1;
          for(int n2=1;tc+n+1+n2<=left;n2++){ f32 dx2,dz2; clawcached(g2,FYAW[g2],m3,LAGC,&dx2,&dz2); ex=FA(ex,dx2); ez=FA(ez,dz2); if(!region_ok(ex,ez)||!floor_xz(ex,ez,&fy3,m3)) break; p->n[r2]=n2;
            for(int gf=0;gf<NF;gf++){ int ft=(gf!=g2); if(tc+n+1+n2+ft>left) continue; f32 lx,lz; int ci=final_ok(ex,ez,gf,m3,fy3,&lx,&lz); if(ci<0) continue;
              #pragma omp critical
              { fprintf(HITS,"cost %d runs",cost+tc+n+1+n2+ft); for(int i=0;i<p->r;i++) fprintf(HITS," %d:%d",p->g[i],p->n[i]); fprintf(HITS," final %d origin %u %u (%.6f %.6f y %.6f) lands %u %u (%.9g %.9g)\n",gf,fbits(ex),fbits(ez),ex,ez,fy3,fbits(lx),fbits(lz),lx,lz); fflush(HITS); NHITS++; if(cost+tc+n+1+n2+ft<BEST) BEST=cost+tc+n+1+n2+ft; } } }
          p->r=r2; } } }
    p->n[ri]=n0; p->r=r; } }
static f32 C2MAX,C3MAX;
static int needof(f32 x,f32 z){ double d=(double)dnear(x,z)-(double)C3MAX; if(d<=0) return 0; return (int)ceil(d/(double)(LAGC?C3MAX:C2MAX)-1e-9); }
static void dfs(f32 x,f32 z,int f,int cost,Path*p){ NODES++;
  HE*e=hfind(hkey(x,z),0);
  if(e){ int c=99; for(int L=0;L<=MM;L++) if(BIT(e->m[L],f)){ c=L; break; } if(e->any&&e->any<c) c=e->any; if(cost+c<=BUDGET){ f32 fy,fn[3]; if(floor_xz(x,z,&fy,fn)){ Path q=*p; finish_rec(&q,cost,x,z,f,BUDGET-cost<MM?BUDGET-cost:MM,fy,fn); } } }
  if(cost>=BUDGET-MM) return;
  if(cost+needof(x,z)>BUDGET) return;
  f32 fy,fn[3]; if(!floor_xz(x,z,&fy,fn)) return;
  for(int g=0;g<NF;g++){ int tc=(g!=f); if(p->r>0&&g==f) continue; if(cost+tc+1>BUDGET-MM) continue; f32 cx=x,cz=z; f32 n3[3]; vcp(fn,n3); int r=p->r; p->g[r]=g; p->r=r+1;
    for(int n=1; cost+tc+n<=BUDGET-MM; n++){ f32 dx,dz; clawcached(g,FYAW[g],n3,LAGC,&dx,&dz); cx=FA(cx,dx); cz=FA(cz,dz); if(!region_ok(cx,cz)) break;
      if(cost+tc+n+needof(cx,cz)>BUDGET) break;
      f32 fy2; if(!floor_xz(cx,cz,&fy2,n3)) break;
      p->n[r]=n; dfs(cx,cz,g,cost+tc+n,p); }
    p->r=r; } }
static int cmpclip(const void*a,const void*b){ const Clip*p=a,*q=b; if(p->xb!=q->xb) return p->xb<q->xb?-1:1; return p->zb<q->zb?-1:(p->zb>q->zb); }
static int search_main(int c,char**v){ HAVE_DOOR=0; if(getenv("LAGC")) LAGC=atoi(getenv("LAGC")); /* search clips.txt startx_bits startz_bits startyaw_bits budgetmin budgetmax out.txt [type L|F|A] */
  SX=bitsf((unsigned)strtoul(v[3],0,10)); SZ=bitsf((unsigned)strtoul(v[4],0,10)); f32 yaw0=bitsf((unsigned)strtoul(v[5],0,10)); int b0=atoi(v[6]), b1=atoi(v[7]); char want=c>9?v[9][0]:'L';
  for(int t=0;t<NF;t++) FYAW[t]=twirl(yaw0,t<=60?t:t-120);   /* index 0 = the start facing; 1..60 = left steps; 61..119 = right steps (t-120) */
  build_lists(); claw_prefill(FYAW);
  /* clips */
  FILE*f=fopen(v[2],"r"); char line[256]; int cap=1<<20; CL_=malloc(sizeof(Clip)*cap); Clip*last=NULL; 
  while(fgets(line,sizeof line,f)){ if(line[0]!='C') continue; unsigned xb,zb; double xx,zz; int q,k,at,holds; char ty; if(sscanf(line,"C %u %u %lf %lf %d %d %c %d %d",&xb,&zb,&xx,&zz,&q,&k,&ty,&at,&holds)!=9) continue; if(want!='A'&&ty!=want) continue;
    if(!last||last->xb!=xb||last->zb!=zb){ Clip*found=NULL; /* lines of one crack are contiguous per file */ if(NCL==cap){ cap*=2; CL_=realloc(CL_,sizeof(Clip)*cap); } found=&CL_[NCL++]; found->xb=xb; found->zb=zb; found->nq=0; last=found; }
    if(last->nq<128){ last->q[last->nq]=(short)q; last->k[last->nq]=(signed char)k; last->nq++; } }
  fclose(f); fprintf(stderr,"%d clip cracks (type %c)\n",NCL,want);
  /* distance to the nearest clip crack, exact per 0.25 cell (minus the cell's half diagonal) */
  DG=malloc(sizeof(float)*GW*GH); int near_=0; double *px=malloc(sizeof(double)*NCL),*pz=malloc(sizeof(double)*NCL);
  for(int ci=0;ci<NCL;ci++){ double x=bitsf(CL_[ci].xb), z=bitsf(CL_[ci].zb); if(x<GX0||z<GZ0||x>=GX0+GW/4.0||z>=GZ0+GH/4.0) continue; px[near_]=x; pz[near_]=z; near_++; }
  { int j;
  #pragma omp parallel for
  for(j=0;j<GH;j++) for(int i=0;i<GW;i++){ double cx=GX0+(i+0.5)/4.0, cz=GZ0+(j+0.5)/4.0, best=1e18; for(int k=0;k<near_;k++){ double dx=cx-px[k], dz=cz-pz[k], d=dx*dx+dz*dz; if(d<best) best=d; } DG[j*GW+i]=(float)(sqrt(best)-0.1768); } }
  C2MAX=0; C3MAX=0; for(int g=0;g<NF;g++) for(int m=0;m<12;m++) if(CVT[g][m].ok){ double a2=sqrt((double)CVT[g][m].dx[0]*CVT[g][m].dx[0]+(double)CVT[g][m].dz[0]*CVT[g][m].dz[0]), a3=sqrt((double)CVT[g][m].dx[1]*CVT[g][m].dx[1]+(double)CVT[g][m].dz[1]*CVT[g][m].dz[1]); if(a2>C2MAX) C2MAX=(f32)a2; if(a3>C3MAX) C3MAX=(f32)a3; }
  C2MAX=(f32)(C2MAX*1.00001); C3MAX=(f32)(C3MAX*1.00001);
  fprintf(stderr,"%d clip cracks inside the map; start is %.2f from the nearest; longest cancel %.4f, longest final claw %.4f; at least %d cancels before the final one\n",near_,dnear(SX,SZ)+0.1768,C2MAX,C3MAX,needof(SX,SZ));
  /* clip crack hash */
  { int cb=10; while((1<<cb)<NCL*4) cb++; CMASK=(1ULL<<cb)-1; CT=calloc((size_t)1<<cb,sizeof(CE)); for(int ci=0;ci<NCL;ci++){ uint64_t k=((uint64_t)CL_[ci].xb<<32)|CL_[ci].zb; uint64_t i=hmix(k)&CMASK; while(CT[i].key) i=(i+1)&CMASK; CT[i].key=k; CT[i].ci=ci; } }
  /* backward tables: every (position, facing) from which the clip can be finished with at most MM more moves */
  f32 RN[12][3]; int rnn=0; for(int s=0;s<2;s++) for(int k=0;k<RLN[s];k++){ const Tri*t=&T[RL[s][k]]; f32 n[3]; normalize(t->lineN,n); if(n[1]<0.5f) continue; int dup=0; for(int m=0;m<rnn;m++) if(!memcmp(RN[m],n,12)) dup=1; if(!dup&&rnn<12) memcpy(RN[rnn++],n,12); }
  int hb=getenv("ROUTE_HB")?atoi(getenv("ROUTE_HB")):22; HMASK=(1ULL<<hb)-1; HT=calloc((size_t)1<<hb,sizeof(HE)); if(!HT){ fprintf(stderr,"no memory\n"); return 1; }
  typedef struct { f32 x,z; short g; } ST; long long cap0=1<<22, nst[MM+2]; ST*lay[MM+2]; for(int c=0;c<=MM;c++){ lay[c]=malloc(sizeof(ST)*cap0); nst[c]=0; } long long caps[MM+2]; for(int c=0;c<=MM;c++) caps[c]=cap0;
#define PUSH(c,X,Z,G) { if(nst[c]==caps[c]){ caps[c]*=2; lay[c]=realloc(lay[c],sizeof(ST)*caps[c]); } lay[c][nst[c]].x=X; lay[c][nst[c]].z=Z; lay[c][nst[c]].g=(short)(G); nst[c]++; }
  for(int ci=0;ci<NCL;ci++){ f32 cx=bitsf(CL_[ci].xb), cz=bitsf(CL_[ci].zb); if(cx<GX0||cz<GZ0) continue;
    for(int g=0;g<NF;g++) for(int m=0;m<rnn;m++){ f32 dx,dz; clawcached(g,FYAW[g],RN[m],1,&dx,&dz); f32 x0=FS(cx,dx), z0=FS(cz,dz);
      for(int ux=-3;ux<=3;ux++){ f32 x=bitsf(fbits(x0)+ux); if(FA(x,dx)!=cx) continue; for(int uz=-3;uz<=3;uz++){ f32 z=bitsf(fbits(z0)+uz); if(FA(z,dz)!=cz) continue;
          f32 fy,fn[3]; if(!region_ok(x,z)||!floor_xz(x,z,&fy,fn)) continue; if(memcmp(fn,RN[m],12)) continue; if(final_ok(x,z,g,fn,fy,NULL,NULL)!=ci) continue;
          HE*e=hfind(hkey(x,z),1); if(!BIT(e->m[0],g)){ SET(e->m[0],g); PUSH(0,x,z,g); } } } } }
  fprintf(stderr,"final origins (position + facing): %lld\n",nst[0]);
  for(int c=1;c<=MM;c++){ /* from layer c-1: (a) a turn: the position gets 'any facing' cost c; (b) one cancel back with the same facing; any-facing states: one cancel back with every facing */
    for(long long i=0;i<nst[c-1];i++){ ST s=lay[c-1][i]; HE*e=hfind(hkey(s.x,s.z),0);
      if(s.g>=0){ if(!e->any){ e->any=(unsigned char)c; PUSH(c,s.x,s.z,-1); } }
      int g0=s.g>=0?s.g:0, g1=s.g>=0?s.g:NF-1;
      for(int g=g0;g<=g1;g++) for(int m=0;m<rnn;m++){ f32 dx,dz; clawcached(g,FYAW[g],RN[m],LAGC,&dx,&dz); f32 x0=FS(s.x,dx), z0=FS(s.z,dz);
        for(int ux=-3;ux<=3;ux++){ f32 x=bitsf(fbits(x0)+ux); if(FA(x,dx)!=s.x) continue; for(int uz=-3;uz<=3;uz++){ f32 z=bitsf(fbits(z0)+uz); if(FA(z,dz)!=s.z) continue;
            f32 fy,fn[3]; if(!region_ok(x,z)||!floor_xz(x,z,&fy,fn)) continue; if(memcmp(fn,RN[m],12)) continue;
            HE*q=hfind(hkey(x,z),1); int have=0; for(int L=0;L<=c;L++) if(BIT(q->m[L],g)) have=1; if(q->any&&q->any<=c) have=1; if(have) continue; SET(q->m[c],g); PUSH(c,x,z,g); } } } }
    fprintf(stderr,"states that finish in %d more moves: %lld (table positions %lld)\n",c,nst[c],HN); if(HN>(1LL<<hb)*0.7){ fprintf(stderr,"table full\n"); return 1; } }
  HAVE_DOOR=0; HITS=fopen(v[8],"w"); BEST=999;
  for(BUDGET=b0;BUDGET<=b1;BUDGET++){ double t0=omp_get_wtime(); long long tot=0; 
    /* root tasks: first run (g, n) */
    f32 fy,fn0[3]; floor_xz(SX,SZ,&fy,fn0); 
    int task;
    #pragma omp parallel for schedule(dynamic,1) reduction(+:tot)
    for(task=0;task<NF*4;task++){ int g=task/4, sub=task%4; Path p; p.r=1; p.g[0]=g; int tc=(g!=0); f32 cx=SX,cz=SZ,n3[3]; vcp(fn0,n3); NODES=0;
      for(int n=1; tc+n<=BUDGET-MM; n++){ f32 dx,dz; clawvec(FYAW[g],n3,LAGC,&dx,&dz); cx=FA(cx,dx); cz=FA(cz,dz); if(!region_ok(cx,cz)) break; f32 fy2; if(!floor_xz(cx,cz,&fy2,n3)) break; if(n%4!=sub) continue; p.n[0]=n; dfs(cx,cz,g,tc+n,&p); }
      tot+=NODES; }
    fprintf(stderr,"budget %d: %lld nodes, %.1f s, %lld routes written, best %d\n",BUDGET,tot,omp_get_wtime()-t0,NHITS,BEST); fflush(stderr); if(BEST<=BUDGET) break; }
  fclose(HITS); return 0; }


/* ---------------- search2: twirls + crouch turns + right-away cancels, forward only (any facing) ---------------- */
static const f32 ANGD_[8]={90.0f,45.0f,0.009f,315.0f,270.0f,225.0f,179.991f,135.0f}; static const char*DNM[8]={"U","UR","R","DR","D","DL","L","UL"};
static int CAMW=3, ALLOW_CT=1, CAMPM=0; static const f32 HOMEX=355.620117f, HOMEZ=-357.104492f;
static f32 cam_model(f32 x,f32 z){ f32 vx=FS(HOMEX,x), vz=FS(HOMEZ,z); f32 h=fsq(FA(FM(vz,vz),FM(vx,vx))); return FS(180.0f,ml_acosf(FD(vx,h))); }   /* valid in front of the door (camera looks from +x, -z) */

/* ---- exact camera (Claude 2026-11-25): the lair's 810 room uses dynamic camera state 0x11 (nc/dynamicCam11.c), target = the point on Banjo.
   Ported from bkuni/engine/bkcam.js (DynCam._upd state 0x11, _spring, _rotSmooth, hv_angles); only x, z and the yaw matter for crouch turns.
   The camera sits 1000 units from Banjo on the line toward the node point; its position spring and its yaw smoothing both stop on float
   rounding, so the settled yaw depends on where it came from: it has to be carried along the route, cancel by cancel. */
typedef struct { f32 rot,rv,px,pz,vx,vz; } Cm;
static const f32 CHX=355.62005615234375f, CHZ=-357.1037292480469f;
static f32 camnorm(f32 a){ if(a<0.0f){ a=camnorm(-a); a=(f32)(360.0-(double)a); } if(a>=360.0f) a=(f32)((double)a-360.0*trunc((double)a/360.0)); return a; }
static f32 camdiff(f32 a,f32 b){ f32 d=FS(a,b); while(d>180.0f) d=FS(d,360.0f); while(d<=-180.0f) d=FA(d,360.0f); return d; }
static void cam_upd(Cm*c,f32 tx,f32 tz,int frames){ f32 dt=frames==3?DTL:DTN; int it=frames*5;
  f32 n0=FS(CHX,tx), n2=FS(CHZ,tz); f32 m=fsq(FA(FA(FM(n0,n0),0.0f),FM(n2,n2))); f32 r=1000.0f; if(m<r) r=m; f32 k=m!=0?FD(r,m):1.0f; f32 g[2]={FA(FM(n0,k),tx),FA(FM(n2,k),tz)}; f32*p[2]={&c->px,&c->pz}, *v[2]={&c->vx,&c->vz};
  if(!(c->px==g[0]&&c->pz==g[1]&&c->vx==0&&c->vz==0)) for(int i=0;i<it;i++){ f32 d[2]; for(int q=0;q<2;q++){ d[q]=FS(g[q],*p[q]); f32 s48=(f32)(1.75*(0.003333*(double)d[q])); f32 s3c=FS(s48,*v[q]); *v[q]=(f32)((double)*v[q]+(double)s3c*0.003333*3.75); }
    for(int q=0;q<2;q++){ if(fabs((double)d[q])<fabs((double)*v[q])&&0.0<=(double)FM(*v[q],d[q])){ *v[q]=0; *p[q]=g[q]; } }
    for(int q=0;q<2;q++) *p[q]=FA(*p[q],*v[q]); }
  f32 dx=FS(c->px,tx), dz=FS(c->pz,tz); f32 hd=fsq(FA(FM(dx,dx),FM(dz,dz))); f32 o2=0; if((double)hd>0.01){ o2=ml_acosf(FD(dx,hd)); if(dz<0) o2=FS(180.0f,o2); if(dx<0) o2=FS(360.0f,o2); }
  f32 d1=camdiff(o2,c->rot); f32 s44=FM(FM(d1,dt),2.75f); f32 s38=FS(s44,c->rv); s38=(f32)(12.0*(0.0333*(double)s38)); c->rv=FA(c->rv,s38);
  if(fabs((double)d1)<fabs((double)c->rv)&&FM(c->rv,d1)>0){ c->rv=0; c->rot=o2; } c->rot=camnorm(FA(c->rot,c->rv)); }
static int cmsame(const Cm*a,const Cm*b){ return !memcmp(a,b,sizeof(Cm)); }
static long long CAMSLOW;
/* one lag punch cancel from (ox,oz) to (nx,nz), timed as routesim.js: 10 lag updates, B + 53 lag updates at the new spot, then normal updates until nothing changes */
static void cam_cancel(Cm*c,f32 ox,f32 oz,f32 nx,f32 nz){ for(int i=0;i<10;i++) cam_upd(c,ox,oz,3); for(int i=0;i<54;i++) cam_upd(c,nx,nz,3);
  int i; for(i=0;i<3000;i++){ Cm b=*c; cam_upd(c,nx,nz,2); if(cmsame(&b,c)) break; } if(i>100){
  #pragma omp atomic
  CAMSLOW++; } }
static f32 crouch_yaw(f32 cam,int d){ return nrmA((f32)((double)(f32)(cam+ANGD_[d])+90.0)); }
typedef struct { int t[24]; int n; int nc; int nt; } Seq;   /* nt = twirls so far */
static int MAXT=99;
#define ISTW(c) ((c)<200000||(c)>=400000)   /* twirls (normal or in lag) count toward MAXT; nc = punch cancels so far */
static int MAXC=99, NOSTOP=0;
#define TKX(n) (300000+(n))
#define TKT(t) (100000+(t)+100)
#define TKL(t) (400000+(t)+100)   /* 2026-11-30: first-person twirl made in lag (4.5 degrees an update), env TWL=1 */
static int TWLAG=0;
#define TKC(d,o) (200000+(d)*100+(o)+50)
static void tkname(int c,char*b){ if(c>=400000) sprintf(b,"tl%+d",c-400000-100); else if(c>=300000) sprintf(b,"x%d",c-300000); else if(c>=200000) sprintf(b,"cr%s(cam%+d)",DNM[(c-200000)/100],(c-200000)%100-50); else sprintf(b,"tw%+d",c-100000-100); }
static long long N2; static int B2;
#pragma omp threadprivate(N2)
static int final_yaw(f32 x,f32 z,f32 yaw,const f32*fn,f32 fy,f32*lx,f32*lz){ f32 dx,dz; clawvec(yaw,fn,1,&dx,&dz); f32 cx=FA(x,dx), cz=FA(z,dz); int ci=clip_at(cx,cz); if(ci<0) return -1; int q=(int)floor((double)fy/YQ+0.5); if(!clip_ok(ci,q)) return -1; *lx=cx; *lz=cz; return ci; }
static void rep2(const Seq*s,int cost,int last,f32 x,f32 z,f32 yaw,f32 fy,f32 lx,f32 lz,const char*pre){
  #pragma omp critical
  { fprintf(HITS,"total %d | %s | punch |",cost,pre); { char b[40]; for(int i=0;i<s->n;i++){ tkname(s->t[i],b); fprintf(HITS," %s",b); } if(last>=0){ tkname(last,b); fprintf(HITS," %s",b); } } fprintf(HITS," | final facing %.6f (%u) from (%.6f, %.6f) bits %u %u y %.6f -> lands (%.9g, %.9g) bits %u %u\n",yaw,fbits(yaw),x,z,fbits(x),fbits(z),fy,lx,lz,fbits(lx),fbits(lz)); fflush(HITS); NHITS++; if(cost<BEST) BEST=cost; } }
/* all 119 twirls of a facing, incrementally: out[t+59] for t = -59..60 (t = 0 unused) */
static void twirl_all(f32 yaw,f32*out){ f32 TWS=(f32)(90.0f*DTN); f32 e0=nrmA((f32)(yaw+180.0f)); f32 e=e0; for(int t=1;t<=60;t++){ e=nrmA((f32)(e+TWS)); out[t+59]=nrmA((f32)(e+180.0f)); } e=e0; for(int t=1;t<=59;t++){ e=nrmA((f32)(e-TWS)); out[59-t]=nrmA((f32)(e+180.0f)); } out[59]=yaw; }
static int dir_ok(f32 x,f32 z,f32 yaw,int R){ if(R<1) return 0; double a=(double)yaw*0.017453292519943295; double st_=LAGC?3.5315:1.5696; double nx=(double)x+st_*sin(a), nz=(double)z+st_*cos(a); return (double)dnear((f32)nx,(f32)nz)-0.30 <= (double)C3MAX+(double)(R-1)*(double)(LAGC?C3MAX:C2MAX); }   /* 2026-11-27 fix: with lag cancels every remaining move can cover 3.53, not 1.57 (the old bound cut off routes from far starts) */
static void twirl_lag(f32 yaw,f32*out){ f32 TWL=(f32)(90.0f*DTL); f32 e0=nrmA((f32)(yaw+180.0f)); f32 e=e0; for(int t=1;t<=40;t++){ e=nrmA((f32)(e+TWL)); out[t+40]=nrmA((f32)(e+180.0f)); } e=e0; for(int t=1;t<=40;t++){ e=nrmA((f32)(e-TWL)); out[40-t]=nrmA((f32)(e+180.0f)); } out[40]=yaw; }
static int turn_list(f32 x,f32 z,f32 yaw,f32*ys,int*nm,Cm cm){ int n=0; f32 tw[120]; twirl_all(yaw,tw); for(int t=-59;t<=60;t++){ if(!t) continue; ys[n]=tw[t+59]; nm[n]=TKT(t); n++; }
  if(TWLAG){ f32 tl[81]; twirl_lag(yaw,tl); for(int t=-40;t<=40;t++){ if(!t) continue; ys[n]=tl[t+40]; nm[n]=TKL(t); n++; } }
  { int o=0; f32 cam=cm.rot; for(int d=0;d<8;d++){ f32 y=crouch_yaw(cam,d); double df=fabs((double)y-(double)yaw); if(df>180) df=360-df; if(df<8.0) continue; ys[n]=y; nm[n]=TKC(d,o); n++; } } return n; }
static double E1x,E1z,E2x,E2z;   /* ends of the clip stretch */
static f32 BWx,BWz; static double BWlo,BWhi; static int BWset;
#pragma omp threadprivate(BWx,BWz,BWlo,BWhi,BWset)
static int bearing_ok(f32 x,f32 z,f32 yaw){ if(!BWset||x!=BWx||z!=BWz){ double b1=atan2(E1x-(double)x,E1z-(double)z)*57.29577951308232, b2=atan2(E2x-(double)x,E2z-(double)z)*57.29577951308232; double lo=b1<b2?b1:b2, hi=b1<b2?b2:b1; if(hi-lo>180){ double t=lo; lo=hi; hi=t+360; } BWlo=lo-2.0; BWhi=hi+2.0; BWx=x; BWz=z; BWset=1; }
  double y=(double)yaw; if(y<BWlo) y+=360; else if(y>BWlo+360) y-=360; return y<=BWhi; }
/* n cancels with this facing, then the final cancel: report every n <= left that clips */
static void chain(Seq*s,int cost,f32 x,f32 z,f32 yaw,int left,const f32*fn0,f32 fy0,const char*pre){ f32 cx=x,cz=z,n3[3],fy=fy0,lx,lz; vcp(fn0,n3); int sn=s->n;
  for(int n=0;n<=left;n++){ if(s->nc+n>MAXC) break; if(n>0){ f32 dx,dz; clawvec(yaw,n3,LAGC,&dx,&dz); cx=FA(cx,dx); cz=FA(cz,dz); if(!region_ok(cx,cz)||!floor_xz(cx,cz,&fy,n3)) break; }
    if(final_yaw(cx,cz,yaw,n3,fy,&lx,&lz)>=0){ if(n>0){ s->t[s->n]=TKX(n); s->n++; } rep2(s,cost+n,-1,cx,cz,yaw,fy,lx,lz,pre); s->n=sn; } } }
/* every way to finish from (x,z,yaw) with at most `left` (<= 3) more moves */
static void comp(Seq*s,int cost,f32 x,f32 z,f32 yaw,int left,const char*pre,int root,Cm cm){ f32 fy,fn[3]; if(!floor_xz(x,z,&fy,fn)) return; if(needof(x,z)>left) return; if(s->nc+needof(x,z)>MAXC) return; int nc0=s->nc;
  f32 cx=x,cz=z,n3[3],cfy=fy; vcp(fn,n3); int sn0=s->n; Cm ccam=cm;
  if(root||1) chain(s,cost,x,z,yaw,left,fn,fy,pre);
  for(int n=0;n<left;n++){ int l=left-n;   /* standing at p_n after n cancels with `yaw`; l moves left: turn here */
    if(n>0){ f32 dx,dz; clawvec(yaw,n3,LAGC,&dx,&dz); f32 ox=cx,oz=cz; cx=FA(cx,dx); cz=FA(cz,dz); if(!region_ok(cx,cz)||!floor_xz(cx,cz,&cfy,n3)) break; cam_cancel(&ccam,ox,oz,cx,cz); }
    if(nc0+n>MAXC) break; s->nc=nc0+n; int sn=s->n; if(n>0){ s->t[s->n]=TKX(n); s->n++; } int sn1=s->n;
    f32 ys[320]; int nm[320]; int nt=turn_list(cx,cz,yaw,ys,nm,ccam);
    int nt0c=s->nt; for(int i=0;i<nt;i++){ int it=ISTW(nm[i]); if(nt0c+it>MAXT) continue; if(bearing_ok(cx,cz,ys[i])){ s->t[s->n++]=nm[i]; chain(s,cost+n+1,cx,cz,ys[i],l-1,n3,cfy,pre); s->n=sn1; }
      if(l>=3&&s->nc+1<=MAXC&&dir_ok(cx,cz,ys[i],2)){ /* turn, one cancel, turn, final */ f32 dx,dz; clawvec(ys[i],n3,LAGC,&dx,&dz); f32 px=FA(cx,dx), pz=FA(cz,dz), pfy, pn[3]; if(region_ok(px,pz)&&floor_xz(px,pz,&pfy,pn)&&needof(px,pz)==0){ f32 y2[320]; int n2[320]; Cm pc=ccam; cam_cancel(&pc,cx,cz,px,pz); int k2=turn_list(px,pz,ys[i],y2,n2,pc); f32 lx,lz;
          for(int j=0;j<k2;j++) if(nt0c+it+ISTW(n2[j])<=MAXT&&bearing_ok(px,pz,y2[j])&&final_yaw(px,pz,y2[j],pn,pfy,&lx,&lz)>=0){ s->t[s->n++]=nm[i]; s->t[s->n++]=TKX(1); rep2(s,cost+n+3,n2[j],px,pz,y2[j],pfy,lx,lz,pre); s->n=sn1; } } } }
    if(ALLOW_CT&&l>=2&&s->nt<MAXT){ { int o=0; f32 cam=ccam.rot; f32 fam_[8][120]; int nfam=0; for(int d=0;d<8;d++){ f32 y0=crouch_yaw(cam,d); { int dupf=0; for(int q=0;q<nfam&&!dupf;q++) for(int j=0;j<120;j++) if(fam_[q][j]==y0){ dupf=1; break; } if(dupf) continue; /* same twirl family as an earlier direction */ twirl_all(y0,fam_[nfam]); nfam++; } double df=fabs((double)y0-(double)yaw); if(df>180) df=360-df; if(df<8.0) continue; const f32*tw=fam_[nfam-1];
          for(int t=-59;t<=60;t++){ if(!t||!bearing_ok(cx,cz,tw[t+59])) continue; s->t[s->n++]=TKC(d,o); s->t[s->n++]=TKT(t); chain(s,cost+n+2,cx,cz,tw[t+59],l-2,n3,cfy,pre); s->n=sn1; } } } }
    s->n=sn; }
  s->n=sn0; s->nc=nc0; }
static void dirmap(f32 x,f32 z,int R,unsigned char*m){ for(int i=0;i<=120;i++) m[i]=(unsigned char)dir_ok(x,z,(f32)(i*3),R); }
#define DIRM(m,y) (m[(int)((y)/3.0f)]||m[(int)((y)/3.0f)+1])
#define KC 3
typedef struct { f32 x,z,yaw; int cost; Seq s; const char*pre; Cm cm; } Job; static Job*JOBS; static int NJ,JCAP,COLLECT;
static void dfs2(f32 x,f32 z,f32 yaw,int cost,Seq*s,const char*pre,int root,Cm cm){ N2++;
  comp(s,cost,x,z,yaw,B2-cost<KC?B2-cost:KC,pre,1,cm);
  if(cost>=B2-KC) return;
  f32 fy,fn[3]; if(!floor_xz(x,z,&fy,fn)) return;
  int need=needof(x,z); if(cost+need>B2) return; if(s->nc+need>MAXC) return; int nc0=s->nc;
  f32 ys[320]; int nm[320]; int nt=turn_list(x,z,yaw,ys,nm,cm); unsigned char m1[122],m2[122]; dirmap(x,z,B2-cost-1,m1); dirmap(x,z,B2-cost-2,m2);
  int nt0=s->nt;
  for(int i=-1;i<nt;i++){ f32 y=i<0?yaw:ys[i]; int tc=i<0?0:1; if(i<0&&!root) continue; int it=(i>=0&&ISTW(nm[i])); if(nt0+it>MAXT) continue; s->nt=nt0+it;
    if(cost+tc+1>B2-KC) continue; if(tc?!DIRM(m1,y):!dir_ok(x,z,y,B2-cost)) continue; f32 cx=x,cz=z,n3[3]; vcp(fn,n3); Cm c2=cm; int sn=s->n; if(i>=0){ s->t[s->n++]=nm[i]; }
    for(int n=1;cost+tc+n<=B2-KC;n++){ f32 dx,dz; clawvec(y,n3,LAGC,&dx,&dz); f32 ox=cx,oz=cz; cx=FA(cx,dx); cz=FA(cz,dz); if(!region_ok(cx,cz)) break; if(cost+tc+n+needof(cx,cz)>B2) break; f32 fy2; if(!floor_xz(cx,cz,&fy2,n3)) break;
      if(nc0+n+needof(cx,cz)>MAXC) break; cam_cancel(&c2,ox,oz,cx,cz); s->nc=nc0+n; s->t[s->n]=TKX(n); s->n++;
      if(COLLECT){ if(NJ==JCAP){ JCAP=JCAP?JCAP*2:4096; JOBS=realloc(JOBS,sizeof(Job)*JCAP); } JOBS[NJ].x=cx; JOBS[NJ].z=cz; JOBS[NJ].yaw=y; JOBS[NJ].cost=cost+tc+n; JOBS[NJ].s=*s; JOBS[NJ].pre=pre; JOBS[NJ].cm=c2; NJ++; } else dfs2(cx,cz,y,cost+tc+n,s,pre,0,c2);
      s->n--; s->nc=nc0; }
    s->n=sn; }
  s->nt=nt0;
  if(ALLOW_CT&&cost+3<=B2-KC&&nt0<MAXT){ s->nt=nt0+1; { int o=0; f32 cam=cm.rot; f32 fam_[8][120]; int nfam=0; for(int d=0;d<8;d++){ f32 y0=crouch_yaw(cam,d); { int dupf=0; for(int q=0;q<nfam&&!dupf;q++) for(int j=0;j<120;j++) if(fam_[q][j]==y0){ dupf=1; break; } if(dupf) continue; /* same twirl family as an earlier direction */ twirl_all(y0,fam_[nfam]); nfam++; } double df=fabs((double)y0-(double)yaw); if(df>180) df=360-df; if(df<8.0) continue;
        const f32*tw=fam_[nfam-1];
        for(int t=-59;t<=60;t++){ if(!t) continue; f32 y=tw[t+59]; if(!DIRM(m2,y)) continue; int sn=s->n; s->t[s->n++]=TKC(d,o); s->t[s->n++]=TKT(t);
          f32 cx=x,cz=z,n3[3]; vcp(fn,n3); Cm c2=cm;
          for(int n=1;cost+2+n<=B2-KC;n++){ f32 dx,dz; clawvec(y,n3,LAGC,&dx,&dz); f32 ox=cx,oz=cz; cx=FA(cx,dx); cz=FA(cz,dz); if(!region_ok(cx,cz)) break; if(cost+2+n+needof(cx,cz)>B2) break; f32 fy2; if(!floor_xz(cx,cz,&fy2,n3)) break;
            if(nc0+n+needof(cx,cz)>MAXC) break; cam_cancel(&c2,ox,oz,cx,cz); s->nc=nc0+n; s->t[s->n]=TKX(n); s->n++;
            if(COLLECT){ if(NJ==JCAP){ JCAP=JCAP?JCAP*2:4096; JOBS=realloc(JOBS,sizeof(Job)*JCAP); } JOBS[NJ].x=cx; JOBS[NJ].z=cz; JOBS[NJ].yaw=y; JOBS[NJ].cost=cost+2+n; JOBS[NJ].s=*s; JOBS[NJ].pre=pre; JOBS[NJ].cm=c2; NJ++; } else dfs2(cx,cz,y,cost+2+n,s,pre,0,c2);
            s->n--; s->nc=nc0; }
          s->n=sn; } } } s->nt=nt0; } }
static int search2_main(int c,char**v){ if(getenv("LAGC")) LAGC=atoi(getenv("LAGC")); /* search2 clips.txt starts.txt bmin bmax out.txt [camw] [allow crouch+twirl 0/1] */ HAVE_DOOR=0;
  int b0=atoi(v[4]), b1=atoi(v[5]); if(c>7) CAMW=atoi(v[7]); if(c>8) ALLOW_CT=atoi(v[8]); if(getenv("CAMPM")) CAMPM=atoi(getenv("CAMPM")); if(getenv("MAXC")) MAXC=atoi(getenv("MAXC")); if(getenv("MAXT")) MAXT=atoi(getenv("MAXT")); if(getenv("NOSTOP")) NOSTOP=1; if(getenv("TWL")) TWLAG=atoi(getenv("TWL"));
  f32 dummy[NF]; for(int t=0;t<NF;t++) dummy[t]=(f32)(t*3); build_lists(); claw_prefill(dummy);
  FILE*f=fopen(v[2],"r"); char line[256]; int cap=1<<16; CL_=malloc(sizeof(Clip)*cap); Clip*last=NULL;
  while(fgets(line,sizeof line,f)){ if(line[0]!='C') continue; unsigned xb,zb; double xx,zz; int q,k,at,holds; char ty; if(sscanf(line,"C %u %u %lf %lf %d %d %c %d %d",&xb,&zb,&xx,&zz,&q,&k,&ty,&at,&holds)!=9) continue; if(ty!='L') continue;
    if(!last||last->xb!=xb||last->zb!=zb){ if(NCL==cap){ cap*=2; CL_=realloc(CL_,sizeof(Clip)*cap); } last=&CL_[NCL++]; last->xb=xb; last->zb=zb; last->nq=0; } if(last->nq<128){ last->q[last->nq]=(short)q; last->k[last->nq]=(signed char)k; last->nq++; } }
  fclose(f); DG=malloc(sizeof(float)*GW*GH); for(int j=0;j<GH;j++) for(int i=0;i<GW;i++){ double cx=GX0+(i+0.5)/4.0, cz=GZ0+(j+0.5)/4.0, best=1e18; for(int k=0;k<NCL;k++){ double dx=cx-bitsf(CL_[k].xb), dz=cz-bitsf(CL_[k].zb), d=dx*dx+dz*dz; if(d<best) best=d; } DG[j*GW+i]=(float)(sqrt(best)-0.1768); }
  { int cb=10; while((1<<cb)<NCL*4) cb++; CMASK=(1ULL<<cb)-1; CT=calloc((size_t)1<<cb,sizeof(CE)); for(int ci=0;ci<NCL;ci++){ uint64_t k=((uint64_t)CL_[ci].xb<<32)|CL_[ci].zb; uint64_t i=hmix(k)&CMASK; while(CT[i].key) i=(i+1)&CMASK; CT[i].key=k; CT[i].ci=ci; } }
  C2MAX=1.5696f; C3MAX=3.5315f; { double mnx=1e9,mxx=-1e9; for(int k=0;k<NCL;k++){ double x=bitsf(CL_[k].xb), z=bitsf(CL_[k].zb); if(x<mnx){ mnx=x; E1x=x; E1z=z; } if(x>mxx){ mxx=x; E2x=x; E2z=z; } } }
  typedef struct { f32 x,z,yaw; int pc; char name[200]; Cm cm; } St; int STCAP=1<<21; St*st=malloc(sizeof(St)*STCAP); int ns=0;   /* 2026-12-01: two-move openings give thousands of starts with long names */ f=fopen(v[3],"r"); unsigned xb,zb,yb,cb[6]; int pc; double dd; char nm[200]; while(fscanf(f,"%u %u %u %d %lf %199s %u %u %u %u %u %u",&xb,&zb,&yb,&pc,&dd,nm,&cb[0],&cb[1],&cb[2],&cb[3],&cb[4],&cb[5])==12&&ns<STCAP){ st[ns].cm.rot=bitsf(cb[0]); st[ns].cm.rv=bitsf(cb[1]); st[ns].cm.px=bitsf(cb[2]); st[ns].cm.pz=bitsf(cb[3]); st[ns].cm.vx=bitsf(cb[4]); st[ns].cm.vz=bitsf(cb[5]); st[ns].x=bitsf(xb); st[ns].z=bitsf(zb); st[ns].yaw=bitsf(yb); st[ns].pc=pc; strcpy(st[ns].name,nm); ns++; } fclose(f);
  fprintf(stderr,"%d clip spots, %d starts, EXACT camera carried along the route, crouch+twirl %d\n",NCL,ns,ALLOW_CT); HITS=fopen(v[6],"w"); BEST=999;
  for(int B=b0;B<=b1;B++){ double t0=omp_get_wtime(); long long tot=0; int i; B2=B;
    NJ=0; COLLECT=1; for(i=0;i<ns;i++){ int extra=st[i].pc+(strcmp(st[i].name,"start")?1:0); N2=0; Seq s; s.n=0; s.nc=0; s.nt=0; { const char*q=st[i].name; while((q=strstr(q,"twirl"))){ s.nt++; q+=5; } } if(s.nt>MAXT) continue; if(B-extra<0) continue; dfs2(st[i].x,st[i].z,st[i].yaw,extra,&s,st[i].name,1,st[i].cm); tot+=N2; } COLLECT=0;
    #pragma omp parallel for schedule(dynamic,1) reduction(+:tot)
    for(i=0;i<NJ;i++){ N2=0; Seq s=JOBS[i].s; dfs2(JOBS[i].x,JOBS[i].z,JOBS[i].yaw,JOBS[i].cost,&s,JOBS[i].pre,0,JOBS[i].cm); tot+=N2; }
    fprintf(stderr,"total moves %d: %lld nodes, %.1f s, %lld routes written, best %d, slow camera settles %lld\n",B,tot,omp_get_wtime()-t0,NHITS,BEST,CAMSLOW); fflush(stderr); if(BEST<=B&&!NOSTOP) break; }
  fclose(HITS); return 0; }
int main(int c,char**v){ init_math(); load("col93.txt"); rinit();
  if(!strcmp(v[1],"camtest")){ FILE*f=fopen(v[2],"r"); unsigned a[16]; int n=0,bad=0; while(fscanf(f,"%u %u %u %u %u %u %u %u %u %u %u %u %u %u %u %u",a,a+1,a+2,a+3,a+4,a+5,a+6,a+7,a+8,a+9,a+10,a+11,a+12,a+13,a+14,a+15)==16){ Cm c; memcpy(&c,a,24); cam_cancel(&c,bitsf(a[6]),bitsf(a[7]),bitsf(a[8]),bitsf(a[9])); n++; if(fbits(c.rot)!=a[10]){ bad++; if(bad<8) printf("case %d: yaw %u, engine %u (diff %d)\n",n,fbits(c.rot),a[10],(int)(fbits(c.rot)-a[10])); } } printf("%d cases, %d different yaw\n",n,bad); return 0; }
  if(!strcmp(v[1],"claw")){ FILE*f=fopen(v[2],"r"); unsigned xb,zb,yb; int three; while(fscanf(f,"%u %u %u %d",&xb,&zb,&yb,&three)==4){ f32 x=bitsf(xb),z=bitsf(zb),fy,fn[3]; if(!floor_xz(x,z,&fy,fn)){ printf("nofloor\n"); continue; } f32 dx,dz; clawvec(bitsf(yb),fn,three,&dx,&dz); printf("%u %u\n",fbits(FA(x,dx)),fbits(FA(z,dz))); } return 0; }
  if(!strcmp(v[1],"search")) return search_main(c,v);
  if(!strcmp(v[1],"search2")) return search2_main(c,v);
  if(!strcmp(v[1],"replay")){ /* replay xb zb yawb finalg g:n g:n ... */ HAVE_DOOR=0; f32 x=bitsf((unsigned)strtoul(v[2],0,10)), z=bitsf((unsigned)strtoul(v[3],0,10)), yaw0=bitsf((unsigned)strtoul(v[4],0,10)); int gf=atoi(v[5]);
    for(int i=6;i<c;i++){ int g,n; sscanf(v[i],"%d:%d",&g,&n); f32 yaw=twirl(yaw0,g<=60?g:g-120); for(int k=0;k<n;k++){ f32 fy,fn[3]; if(!floor_xz(x,z,&fy,fn)){ printf("no floor\n"); return 1; } f32 dx,dz; clawvec(yaw,fn,getenv("LAGC")?1:0,&dx,&dz); x=FA(x,dx); z=FA(z,dz); }
      f32 fy,fn[3]; int fl=floor_xz(x,z,&fy,fn); printf("run %d: twirl index %d (%+d steps from the start facing) facing %.6f bits %u, %d cancels -> (%.6f, %.6f) bits %u %u floor %s y %.6f\n",i-5,g,g<=60?g:g-120,yaw,fbits(yaw),n,x,z,fbits(x),fbits(z),fl?"ok":"CRACK",fy); }
    f32 yaw=twirl(yaw0,gf<=60?gf:gf-120); f32 fy,fn[3]; floor_xz(x,z,&fy,fn); f32 dx,dz; clawvec(yaw,fn,1,&dx,&dz); f32 lx=FA(x,dx), lz=FA(z,dz); f32 fy2,fn2[3]; int fl=floor_xz(lx,lz,&fy2,fn2);
    printf("final: twirl index %d (%+d) facing %.6f bits %u, origin height %.6f (q %d), 3-frame claw -> (%.9g, %.9g) bits %u %u %s\n",gf,gf<=60?gf:gf-120,yaw,fbits(yaw),fy,(int)floor((double)fy/YQ+0.5),lx,lz,fbits(lx),fbits(lz),fl?"FLOOR (not a crack)":"crack"); return 0; }
  return clip_main(c,v); }
