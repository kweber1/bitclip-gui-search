// s39 (Claude 2026-11-25) = s38 + (1) a combined turn 'crouch-face then twirl' (digit kind 2; also before the final cancel and at the table meeting point),
//   (2) a STEP budget: every turn (crouch-face 1, twirl 1, crouch-face + twirl 2) and every move is one step; at forward depth D the forward
//   turn steps are capped at SBUD-1-D (env S39BUD), so one run finds every route of at most SBUD steps. Frontier levels are rebuilt per budget.
// s37 (Claude 2026-11-10) = s36 with a wider near-target grid (x -360..250) for all e24/e22 cracks; build with -DKWM=50 for long final twirls.
// s36 (Claude 2026-11-10) = s35 with MANY target cracks at once (file in env S36TGTS: 'xbits zbits' per line): the backward table holds
//   states that reach ANY target; the final punch cancel may land on any target. Near-target grid prefilters the final checks.
// s35 (Claude 2026-11-10) = s34 + first-person twirls past 360 deg: a twirl of t steps may add KWF (forward digits, at most WCAP such
//   twirls per route) or KWM (twirl at the meeting point / before the final cancel) extra full turns of 100 steps each; every full turn shifts
//   the facing by a fixed number of ulps, so the wraps give near-identical facings. Anchors print their camera offset (ulps) from the model.
// s34 = s33 with UNLIMITED twirls (+-50 steps = +-180 deg, before any move)
// (twirls at the meeting point and before the final cancel are always allowed).
// s32 = s31 + first-person TWIRLS (each followed by a pause buffer: Start, wait for pause, Start; measured: the pause
// buffer and the twirl leave camera and position unchanged; facing = exact twirl model, +-3.6 deg per step, up to TWM steps,
// twirls are combined with P or C1 only).
// s31: PAL 810 shortest-route search to ONE clip crack (CLIP152952881's crack), GPU, exhaustive, meet-in-the-middle.
//  forward : every move sequence from each anchor (PopB + native backflip anchors), depth D = 0,1,2,... (iterative deepening)
//  backward: exact table of every standing state (x,z bits, camera bits, facing) from which a turn + 1..R more moves
//            (P, C1, PZ, BT, BR, BH; runs of the same facing allowed) lands exactly on the crack (built once on the CPU by
//            inverting the float math update by update and re-checking every candidate forward).
//  A forward node that equals a table state (same position/camera bits, facing turnable) is a complete route.
//  Also checked at every forward node: final (turn or none) + C1 straight onto the crack.
// Exact PAL models = s27 (DT 0.04, punch 19 target updates / 60 total, barges, PZ, crouch-face turns, camera settle +-2 ulp).
// Build: nvcc -O3 -arch=sm_89 -fmad=false -prec-div=true -prec-sqrt=true -ftz=false -o s31.exe s31.cu   (-fmad=false REQUIRED)
// Host-only build for checks: g++ -O2 -x c++ -DNOCUDA s31.cu -o s31host
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#define _USE_MATH_DEFINES
#include <math.h>
#ifndef M_PI
#define M_PI 3.14159265358979323846
#endif
#include <stdint.h>
#include <time.h>
#include <vector>
#include <algorithm>
#include <string>
#ifdef __CUDACC__
#define HD __host__ __device__
#else
#define HD
#endif

struct Consts { float DT,SC,K29; double NP[5],NRPI,NPIHI,NPILO; float CAMX,CAMZ; float ANGD[8]; double RADC; int nAllc; uint64_t TGT; };
static Consts hC; static unsigned short hATAB[10001];
#ifdef __CUDACC__
__constant__ Consts dC; __constant__ unsigned short dATAB[10001];
#endif
#ifdef __CUDA_ARCH__
#define CC (dC)
#define ATAB dATAB
#else
#define CC (hC)
#define ATAB hATAB
#endif
static uint64_t *hAllc; static uint64_t *hTG; static int hNTG=0; static unsigned char *hNEAR;
#define NGX 1220
#define NGZ 760
#define NX0 (-360.0f)
#define NZ0 (290.0f)
#ifdef __CUDACC__
__device__ uint64_t *dTG; __device__ int dNTG; __device__ unsigned char *dNEAR;
#endif
#ifdef __CUDA_ARCH__
#define TGP dTG
#define NTGP dNTG
#define NEARP dNEAR
#else
#define TGP hTG
#define NTGP hNTG
#define NEARP hNEAR
#endif
#ifdef __CUDACC__
__device__ uint64_t *dAllc;
#endif
#ifdef __CUDA_ARCH__
#define ALLCP dAllc
#else
#define ALLCP hAllc
#endif

HD static inline unsigned fbit(float f){ unsigned u; memcpy(&u,&f,4); return u; }
HD static inline float bitf(unsigned u){ float f; memcpy(&f,&u,4); return f; }
HD static inline uint64_t key(float x,float z){ return ((uint64_t)fbit(x)<<32)|fbit(z); }
HD static int bfind(const uint64_t *a,int n,uint64_t k){ int lo=0,hi=n-1; while(lo<=hi){ int m=(lo+hi)>>1; if(a[m]==k) return m; if(a[m]<k) lo=m+1; else hi=m-1; } return -1; }
HD static inline int NROUND(double d){ return (int)((d>=0.0)?(d+0.5):(d-0.5)); }
HD static float n64sinf(float x){ int ix; memcpy(&ix,&x,4); int xpt=(ix>>22)&0x1ff; double dx,xsq,poly,r,dn; int n;
  if(xpt<0xff){ dx=x; if(xpt>=0xe6){ xsq=dx*dx; poly=((CC.NP[4]*xsq+CC.NP[3])*xsq+CC.NP[2])*xsq+CC.NP[1]; r=dx+(dx*xsq)*poly; return (float)r; } return x; }
  if(xpt<0x136){ dx=x; dn=dx*CC.NRPI; n=NROUND(dn); dn=n; dx=dx-dn*CC.NPIHI; dx=dx-dn*CC.NPILO; xsq=dx*dx; poly=((CC.NP[4]*xsq+CC.NP[3])*xsq+CC.NP[2])*xsq+CC.NP[1]; r=dx+(dx*xsq)*poly;
    return ((n&1)==0)?(float)r:-(float)r; } return 0.0f; }
HD static float n64cosf(float x){ int ix; memcpy(&ix,&x,4); int xpt=(ix>>22)&0x1ff; double dx,xsq,poly,r,dn; int n;
  if(xpt<0x136){ float ax=x<0?-x:x; dx=ax; dn=dx*CC.NRPI+0.5; n=NROUND(dn); dn=n; dn-=0.5; dx=dx-dn*CC.NPIHI; dx=dx-dn*CC.NPILO; xsq=dx*dx; poly=((CC.NP[4]*xsq+CC.NP[3])*xsq+CC.NP[2])*xsq+CC.NP[1]; r=dx+(dx*xsq)*poly;
    return ((n&1)==0)?(float)r:-(float)r; } return 0.0f; }
HD static inline float gdeg(float yaw){ return (float)((double)yaw*(3.141592654/180.0)); }
HD static inline float upd(float v,float t){ float d=(float)((float)(t*CC.K29)-(float)(v*CC.K29)); return (float)(v+(float)(d*CC.SC)); }
HD static inline double rad(float x,float z){ double dx=(double)x+387.0, dz=(double)z-406.0; return sqrt(dx*dx+dz*dz); }
HD static inline int floor_ok(float x,float z){ return x>-332.0f && x<194.0f && z>250.0f && z<649.0f && rad(x,z)>CC.RADC; }
HD static double adiff(double a,double b){ return fmod(b-a+540.0,360.0)-180.0; }
HD static float ml_acosf(float x){ int lo=0,up=10000,idx=10000; float xa=x>=0?x:-x; unsigned short t=(unsigned short)(int)(xa*65535.0);
  while(up-lo>=2 && t!=ATAB[idx]){ idx=(up+lo)/2; if(t<ATAB[idx]) up=idx; else lo=idx; } return (float)(idx*90.0/10000.0); }
HD static int yaw_towards(float vx,float vz,float *y){ float h=sqrtf((float)((float)(vz*vz)+(float)(vx*vx))); if(h<0.01) return 0;
  float a=ml_acosf((float)(vx/h)); if(vz<0) a=(float)(180.0f-a); if(vx<0) a=(float)(360.0f-a); *y=a; return 1; }
HD static float nrmA(float a){ if(a>=360.0f) a=(float)(a-360.0f); if(a<0.0f) a=(float)(a+360.0f); return a; }
HD static float camyaw(float x,float z){ float y; if(!yaw_towards((float)(CC.CAMX-x),(float)(CC.CAMZ-z),&y)) return 0; return y; }
HD static float camnext(float prev,float x,float z){ float t=camyaw(x,z); int d=(int)fbit(t)-(int)fbit(prev); if(d>=-2&&d<=2) return prev; unsigned u=fbit(t); u=(t>prev)?u-2:u+2; return bitf(u); }
HD static float cfyaw(float cam,int d){ float a=(float)((double)(float)(cam+CC.ANGD[d])+90.0); return nrmA(a); }

// ---- moves: 0 P, 1 C1, 2 PZ, 3 BT, 4 BR, 5 BH.  Per-update displacement only depends on the facing (no collision on the floor),
// so every move = x += dx[i] (float, in order) - used both forward and for exact inversion.
#define NMV 6
#define MAXU 160
HD static int moveseq(float yaw,int mv,float *DX,float *DZ){
  int n=0; float vx=0,vz=0;
  float a=gdeg(yaw); float sn=n64sinf(a), cs=n64cosf(a); float tx=(float)(160.0f*sn), tz=(float)(160.0f*cs);
#define STP(TX,TZ) { vx=upd(vx,(TX)); vz=upd(vz,(TZ)); DX[n]=(float)(vx*CC.DT); DZ[n]=(float)(vz*CC.DT); n++; if(fabsf(vx)<1e-4f) vx=0.0f; if(fabsf(vz)<1e-4f) vz=0.0f; }
  if(mv==0||mv==1){ int N=mv==1?1:60; for(int i=1;i<=N;i++){ if(i<=19) STP(tx,tz) else STP(0.0f,0.0f) } return n; }
  int crouch=1;
  if(mv==2){ for(int i=0;i<19;i++) STP(tx,tz) for(int i=0;i<14;i++) STP(0.0f,0.0f) }
  else { const short BT[]={500,500,500,500,500,500,420,340,260,180,180,180,180,0,0,0,0,0,0,0,0};
    const short BH[]={850,850,850,850,850,850,850,850,770,690,610,530,450,370,290,210,130,130,130,130,0,0,0,0,0,0,0,0};
    const short *S; int ns,set0,tail=0; if(mv==5){ S=BH; ns=28; set0=850; } else { S=BT; ns=21; set0=500; } if(mv==4){ crouch=0; tail=60; }
    vx=(float)((float)set0*sn); vz=(float)((float)set0*cs);
    for(int i=0;i<ns;i++){ float T=(float)S[i]; STP((float)(T*sn),(float)(T*cs)) }
    for(int i=0;i<tail;i++) STP(0.0f,0.0f) }
  if(crouch){ STP(0.0f,0.0f) float V0=sqrtf((float)((float)(vx*vx)+(float)(vz*vz))), ty; int ok=yaw_towards(vx,vz,&ty);
    STP(0.0f,0.0f) float s2=0,c2=0; if(ok){ float b=gdeg(ty); s2=n64sinf(b); c2=n64cosf(b); }
    float tm=0.7f; for(int k=0;k<80;k++){ tm=(float)(tm-CC.DT); if(tm<0) tm=0; float T=ok?(float)((float)(tm/0.3f)*V0):0.0f; if(T>V0) T=V0; STP((float)(T*s2),(float)(T*c2)) } }
#undef STP
  return n; }
// forward move with floor check after every update; returns 0 if Banjo would leave the modelled floor
HD static int domove(float *px,float *pz,float yaw,int mv){ float DX[MAXU],DZ[MAXU]; int n=moveseq(yaw,mv,DX,DZ); float x=*px,z=*pz;
  for(int i=0;i<n;i++){ x=(float)(x+DX[i]); z=(float)(z+DZ[i]); if(!floor_ok(x,z)) return 0; } *px=x; *pz=z; return 1; }
HD static inline int oncrack(float x,float z){ return bfind(ALLCP,CC.nAllc,key(x,z))>=0; }
HD static inline int istgt(float x,float z){ return bfind(TGP,NTGP,key(x,z))>=0; }
HD static inline int neartgt(float x,float z){ int i=(int)((x-NX0)*2.0f), j=(int)((z-NZ0)*2.0f); if(i<0||j<0||i>=NGX||j>=NGZ) return 0; return NEARP[i*NGZ+j]; }

// ---------------- backward table
struct BE { uint64_t key; unsigned cam; float y; int parent; unsigned char d,rem,k,m0,m1,pad[3]; };
// entry: standing at key with camera cam, turn d (-> facing y = cfyaw(cam,d)), then moves m0 [,m1] (k of them, same facing),
// then continue with entry `parent` (-1 = landed on the crack). rem = moves left to the crack incl. these.
static std::vector<BE> TB;
#ifdef __CUDACC__
__device__ BE *dTB; __device__ int dNTB;
#endif
static int invadd(float y,float d,float *out,int cap){ int n=0; float b=(float)(y-d); float c=b; for(int i=0;i<6;i++) c=nextafterf(c,-INFINITY);
  for(int i=0;i<13 && n<cap;i++){ if((float)(c+d)==y){ int dup=0; for(int j=0;j<n;j++) if(fbit(out[j])==fbit(c)) dup=1; if(!dup) out[n++]=c; } c=nextafterf(c,INFINITY); } return n; }
static int invchain(float y,const float *d,int N,float *out,int cap){ float cur[16],nx[16]; int nc=1; cur[0]=y;
  for(int k=N-1;k>=0;k--){ int nn=0; for(int i=0;i<nc;i++){ float t[8]; int m=invadd(cur[i],d[k],t,8); for(int j=0;j<m && nn<16;j++) nx[nn++]=t[j]; } if(!nn) return 0; nc=nn; for(int i=0;i<nc;i++) cur[i]=nx[i]; }
  int n=0; for(int i=0;i<nc && n<cap;i++) out[n++]=cur[i]; return n; }
static int invmove(float Nx,float Nz,float yaw,int mv,float *Mx,float *Mz,int cap){ float dx[MAXU],dz[MAXU]; int N=moveseq(yaw,mv,dx,dz);
  float xs[16],zs[16]; int nx=invchain(Nx,dx,N,xs,16), nz=invchain(Nz,dz,N,zs,16); int n=0; for(int i=0;i<nx;i++) for(int j=0;j<nz && n<cap;j++){ Mx[n]=xs[i]; Mz[n]=zs[j]; n++; } return n; }
static int cmpbe(const BE &a,const BE &b){ return a.key<b.key; }
struct SK { uint64_t key; unsigned cam; unsigned y; bool operator<(const SK &o) const { if(key!=o.key) return key<o.key; if(cam!=o.cam) return cam<o.cam; return y<o.y; } bool operator==(const SK &o) const { return key==o.key&&cam==o.cam&&y==o.y; } };
// all exact start states (S, camera c, turn d) such that turn d + the chain ms[0..k-1] (same facing) ends exactly at (tx,tz)
// with camera tcam (tcam_req) and, if ynext given, the facing differs from ynext by >= 8 deg (a turn at the target is real).
static long tried=0; // (not thread-safe counter, info only)
static void expand(float tx,float tz,int tcam_req,unsigned tcam,int has_ynext,float ynext,const int *ms,int k,int parent,int rem,std::vector<BE> &out){
  for(int d=0;d<8;d++){
    unsigned cands[64]; int nc=0; float c=camyaw(tx,tz);
    double ax=tx,az=tz;
    for(int it=0;it<8;it++){ float y=cfyaw(c,d); double x=tx,z=tz;
      for(int j=k-1;j>=0;j--){ float DX[MAXU],DZ[MAXU]; int n=moveseq(y,ms[j],DX,DZ); for(int i=0;i<n;i++){ x-=DX[i]; z-=DZ[i]; } }
      ax=x; az=z; float T=camyaw((float)x,(float)z); if(fbit(T)==fbit(c)) break; c=T; }
    if(!(ax>-340&&ax<200&&az>240&&az<660)) continue;
    for(int sx=-1;sx<=1;sx++) for(int sz=-1;sz<=1;sz++){ float T2=camyaw((float)(ax+0.05*sx),(float)(az+0.05*sz));
      for(int q=-2;q<=2;q++){ unsigned u=fbit(T2)+q; int dup=0; for(int i=0;i<nc;i++) if(cands[i]==u) dup=1; if(!dup && nc<64) cands[nc++]=u; } }
    float ys[64]; int ny=0; for(int ci=0;ci<nc;ci++){ float y=cfyaw(bitf(cands[ci]),d); int dup=0; for(int i=0;i<ny;i++) if(fbit(ys[i])==fbit(y)) dup=1; if(!dup) ys[ny++]=y; }
    for(int yi=0;yi<ny;yi++){ float y=ys[yi];
      if(has_ynext && fabs(adiff(y,ynext))<8.0) continue;
      // chained inversion: all start candidates
      float SX[64],SZ[64]; int ns=1; SX[0]=tx; SZ[0]=tz;
      for(int j=k-1;j>=0;j--){ float NX[64],NZ[64]; int nn=0; for(int i=0;i<ns;i++){ float Mx[16],Mz[16]; int nm=invmove(SX[i],SZ[i],y,ms[j],Mx,Mz,16); for(int q=0;q<nm && nn<64;q++){ NX[nn]=Mx[q]; NZ[nn]=Mz[q]; nn++; } }
        ns=nn; for(int i=0;i<ns;i++){ SX[i]=NX[i]; SZ[i]=NZ[i]; } if(!ns) break; }
     for(int ci=0;ci<nc;ci++){ float cam=bitf(cands[ci]); if(fbit(cfyaw(cam,d))!=fbit(y)) continue;
      for(int i=0;i<ns;i++){ float x=SX[i],z=SZ[i];
        int dd=(int)cands[ci]-(int)fbit(camyaw(x,z)); if(dd<-2||dd>2) continue;          // camera invariant at the start
        if(!floor_ok(x,z) || oncrack(x,z)) continue;
        float cx=x,cz=z,cc=cam; int ok=1;
        for(int j=0;j<k && ok;j++){ if(!domove(&cx,&cz,y,ms[j])){ ok=0; break; } cc=camnext(cc,cx,cz); if(j<k-1 && oncrack(cx,cz)) ok=0; }
        if(!ok || fbit(cx)!=fbit(tx) || fbit(cz)!=fbit(tz)) continue;
        if(tcam_req && fbit(cc)!=tcam) continue;
        BE e; memset(&e,0,sizeof e); e.key=key(x,z); e.cam=fbit(cam); e.y=y; e.parent=parent; e.d=(unsigned char)d; e.rem=(unsigned char)rem; e.k=(unsigned char)k; e.m0=(unsigned char)ms[0]; e.m1=(unsigned char)(k>1?ms[1]:0);
        out.push_back(e); } } } } }
static void buildTable(int RMAX,size_t CAP){
  std::vector<BE> lv; std::vector<SK> seen;
  clock_t c0=clock();
  // roots for every target: (turn) + C1 onto the crack;  (turn) + m + C1
#pragma omp parallel
  { std::vector<BE> loc;
#pragma omp for schedule(dynamic,8)
    for(int ti=0;ti<hNTG;ti++){ float tx=bitf((unsigned)(hTG[ti]>>32)), tz=bitf((unsigned)hTG[ti]); int ms[2]; ms[0]=1; expand(tx,tz,0,0,0,0,ms,1,-1,1,loc); for(int m=0;m<NMV;m++){ ms[0]=m; ms[1]=1; expand(tx,tz,0,0,0,0,ms,2,-1,2,loc); } }
#pragma omp critical
    lv.insert(lv.end(),loc.begin(),loc.end()); }
  size_t lo=0; TB.clear();
  auto addlv=[&](std::vector<BE> &v){ for(auto &e:v){ SK s={e.key,e.cam,fbit(e.y)}; seen.push_back(s); TB.push_back(e); } v.clear(); };
  addlv(lv); printf("  table: %zu entries with 1-2 moves to the crack (%.1fs)\n",TB.size(),(double)(clock()-c0)/CLOCKS_PER_SEC); fflush(stdout);
  for(int pass=0;pass<RMAX && TB.size()<CAP;pass++){ size_t hi=TB.size(); int added=0;
    std::sort(seen.begin(),seen.end()); seen.erase(std::unique(seen.begin(),seen.end()),seen.end());
    { long done=0;
#pragma omp parallel
      { std::vector<BE> loc;
#pragma omp for schedule(dynamic,16)
        for(long i=(long)lo;i<(long)hi;i++){ BE e=TB[i]; for(int m=0;m<NMV;m++){ int ms[2]; ms[0]=m;
            if(e.rem+1<=RMAX) expand(bitf((unsigned)(e.key>>32)),bitf((unsigned)e.key),1,e.cam,1,e.y,ms,1,(int)i,e.rem+1,loc);
            if(e.rem+2<=RMAX) for(int m2=0;m2<NMV;m2++){ ms[1]=m2; expand(bitf((unsigned)(e.key>>32)),bitf((unsigned)e.key),1,e.cam,1,e.y,ms,2,(int)i,e.rem+2,loc); } }
          long dn;
#pragma omp critical(cnt)
          { dn=++done; }
          if((dn&4095)==0){
#pragma omp critical
            { printf("    pass %d: %ld/%zu expanded\n",pass+1,dn,hi-lo); fflush(stdout); } } }
#pragma omp critical
        { lv.insert(lv.end(),loc.begin(),loc.end()); } } }
    // drop states already in the table with fewer moves left
    std::vector<BE> keep; for(auto &e:lv){ SK s={e.key,e.cam,fbit(e.y)}; if(!std::binary_search(seen.begin(),seen.end(),s)){ keep.push_back(e); } }
    added=(int)keep.size(); lo=hi; addlv(keep); lv.clear();
    printf("  table pass %d: +%d entries -> %zu (%.1fs)\n",pass+1,added,TB.size(),(double)(clock()-c0)/CLOCKS_PER_SEC); fflush(stdout); if(!added) break; }
}
// sorted index for lookup (entries keep their indices for parent links)
static std::vector<uint64_t> TKEY; static std::vector<int> TIDX;
static void indexTable(){ std::vector<std::pair<uint64_t,int>> v; for(size_t i=0;i<TB.size();i++) v.push_back({TB[i].key,(int)i}); std::sort(v.begin(),v.end());
  TKEY.resize(v.size()); TIDX.resize(v.size()); for(size_t i=0;i<v.size();i++){ TKEY[i]=v[i].first; TIDX[i]=v[i].second; } }
#ifdef __CUDACC__
__device__ uint64_t *dTKEY; __device__ int *dTIDX;
#endif
#ifdef __CUDA_ARCH__
#define TKEYP dTKEY
#define TIDXP dTIDX
#define TBP dTB
#define NTB dNTB
#else
#define TKEYP (TKEY.data())
#define TIDXP (TIDX.data())
#define TBP (TB.data())
#define NTB ((int)TB.size())
#endif

// ---------------- forward search
#define MAXD 12
struct Hit { int anchor; int D; unsigned short dig[MAXD]; int entry; int fin; };   // entry>=0: table match (fin = 0 turn / 1 already facing); entry<0: final C1 with turn fin (0 none, 1..8)
#define MAXHITS 65536
#ifdef __CUDACC__
__device__ Hit dHits[MAXHITS]; __device__ unsigned int dNH; __device__ unsigned long long dNodes;
__device__ float *dAX,*dAZ,*dAY,*dAC; __device__ int dNA;
#endif
static Hit hHits[MAXHITS]; static unsigned int hNH; static unsigned long long hNodes;
static float hAX[8192],hAZ[8192],hAY[8192],hAC[8192]; static int hNA; static char hAN[8192][48]; static int hACOST[8192]; static char hAPRE[8192][200];
#ifdef __CUDA_ARCH__
#define AXP dAX
#define AZP dAZ
#define AYP dAY
#define ACP dAC
#else
#define AXP hAX
#define AZP hAZ
#define AYP hAY
#define ACP hAC
#endif
HD static void pushhit(int a,int D,const unsigned short *dig,int entry,int fin){
#ifdef __CUDA_ARCH__
  unsigned int i=atomicAdd(&dNH,1u); Hit *H=dHits;
#else
  unsigned int i;
#pragma omp critical(hitlock)
  { i=hNH++; }
  Hit *H=hHits;
#endif
  if(i<MAXHITS){ Hit *h=&H[i]; h->anchor=a; h->D=D; for(int k=0;k<D;k++) h->dig[k]=dig[k]; h->entry=entry; h->fin=fin; } }
#define TWM 50
#ifndef KWF
#define KWF 0
#endif
#ifndef KWM
#define KWM 5
#endif
#ifndef WCAP
#define WCAP 1
#endif
#ifndef TWCAP
#define TWCAP 12
#endif
#define NGCF (9*NMV)
HD static float twyaw(float y,int t){ float e=nrmA((float)(y+180.0f)); float d=t>0?3.6f:-3.6f; int n=t>0?t:-t; for(int i=0;i<n;i++) e=nrmA((float)(e+d)); return nrmA((float)(e+180.0f)); }
#define NGOLD (NGCF+2*TWM*(KWF+1)*NMV)
HD static inline void ddec(int g,int *kind,int *r,int *t,int *mv){ if(g>=NGOLD){ int i=g-NGOLD; *kind=2; *mv=i%NMV; int j=i/NMV; *r=j/(2*TWM)+1; int tj=j%(2*TWM); *t=(tj<TWM)?tj+1:-(tj-TWM+1); return; } if(g<NGCF){ *kind=0; *r=g/NMV; *mv=g%NMV; *t=0; } else { int i=g-NGCF; *kind=1; *r=0; *mv=i%NMV; int ti=i/NMV; int w=ti/(2*TWM); int tj=ti%(2*TWM); int t0=(tj<TWM)?tj+1:-(tj-TWM+1); *t=t0+(t0>0?100*w:-100*w); } }
HD static inline int istw(int g){ return g>=NGCF; }
HD static inline int iswrap(int g){ return g>=NGCF+2*TWM*NMV && g<NGOLD; }
// s38 (Claude 2026-11-25): FTURN = most turns (twirls + crouch-face turns) in the forward digits, so deep routes with few turns can be searched: every turn and every move counts as one step
#ifndef FTURN
#define FTURN 99
#endif
HD static inline int isturn(int g){ return g>=NGOLD ? 2 : (g>=NGCF || g/NMV!=0); }   // turn STEPS of a digit
HD static void checknode(int a,int D,const unsigned short *dig,float x,float z,float y,float cam){
  // table
  uint64_t k=key(x,z); int lo=0,hi=NTB; while(lo<hi){ int m=(lo+hi)>>1; if(TKEYP[m]<k) lo=m+1; else hi=m; }
  for(int i=lo;i<NTB && TKEYP[i]==k;i++){ const BE *e=&TBP[TIDXP[i]]; if(e->cam!=fbit(cam)) continue;
    if(fbit(y)==fbit(e->y)) pushhit(a,D,dig,TIDXP[i],1); else if(fabs(adiff(y,e->y))>=8.0) pushhit(a,D,dig,TIDXP[i],0);
    if(TWCAP>0) for(int sg=-1;sg<=1;sg+=2){ float ee=nrmA((float)(y+180.0f)); float dd=sg>0?3.6f:-3.6f; for(int n=1;n<=TWM+100*KWM;n++){ ee=nrmA((float)(ee+dd)); int tm=n%100; if(tm==0||tm>TWM) continue; if(fbit(nrmA((float)(ee+180.0f)))==fbit(e->y)) pushhit(a,D,dig,TIDXP[i],100000+sg*n); } }
    for(int r=1;r<=8;r++){ float yb=cfyaw(cam,r-1); if(fabs(adiff(y,yb))<8.0) continue; for(int sg=-1;sg<=1;sg+=2){ float ee=nrmA((float)(yb+180.0f)); float dd=sg>0?3.6f:-3.6f; for(int n=1;n<=TWM;n++){ ee=nrmA((float)(ee+dd)); if(fbit(nrmA((float)(ee+180.0f)))==fbit(e->y)) pushhit(a,D,dig,TIDXP[i],200000+(r-1)*1000+500+sg*n); } } } }
  // final C1 (with or without a turn): only possible if the node is one claw step (PAL 2.227) from the crack
  if(!neartgt(x,z)) return;
  for(int r=0;r<=8;r++){ float y3=y; if(r){ y3=cfyaw(cam,r-1); if(fabs(adiff(y,y3))<8.0) continue; }
    float qx=x,qz=z; float DX[2],DZ[2]; moveseq(y3,1,DX,DZ); qx=(float)(qx+DX[0]); qz=(float)(qz+DZ[0]);
    if(istgt(qx,qz)) pushhit(a,D,dig,-1,r); }
  if(TWCAP>0) for(int sg=-1;sg<=1;sg+=2){ float ee=nrmA((float)(y+180.0f)); float dd=sg>0?3.6f:-3.6f; for(int n=1;n<=TWM+100*KWM;n++){ ee=nrmA((float)(ee+dd)); int tm=n%100; if(tm==0||tm>TWM) continue; float y3=nrmA((float)(ee+180.0f)); float DX[2],DZ[2]; moveseq(y3,1,DX,DZ); float qx=(float)(x+DX[0]), qz=(float)(z+DZ[0]);
    if(istgt(qx,qz)) pushhit(a,D,dig,-1,100000+sg*n); } }
  for(int r=1;r<=8;r++){ float yb=cfyaw(cam,r-1); if(fabs(adiff(y,yb))<8.0) continue; for(int sg=-1;sg<=1;sg+=2){ float ee=nrmA((float)(yb+180.0f)); float dd=sg>0?3.6f:-3.6f; for(int n=1;n<=TWM;n++){ ee=nrmA((float)(ee+dd)); float y3=nrmA((float)(ee+180.0f)); float DX[2],DZ[2]; moveseq(y3,1,DX,DZ); float qx=(float)(x+DX[0]), qz=(float)(z+DZ[0]);
    if(istgt(qx,qz)) pushhit(a,D,dig,-1,200000+(r-1)*1000+500+sg*n); } } } }
// one forward step from (x,z,y,cam) by digit g (turn r = g/6 : 0 none, 1..8 crouch-face; move = g%6). 0 = not possible.
HD static int fstep(float *x,float *z,float *y,float *cam,int g){ int kind,r,t,mv; ddec(g,&kind,&r,&t,&mv); float y2=*y;
  if(kind==2){ y2=cfyaw(*cam,r-1); if(fabs(adiff(*y,y2))<8.0) return 0; y2=twyaw(y2,t); }
  else if(kind==1) y2=twyaw(*y,t);
  else if(r){ y2=cfyaw(*cam,r-1); if(fabs(adiff(*y,y2))<8.0) return 0; }
  float nx=*x,nz=*z; if(!domove(&nx,&nz,y2,mv)) return 0; if(oncrack(nx,nz)) return 0;
  *x=nx; *z=nz; *y=y2; *cam=camnext(*cam,nx,nz); return 1; }
#define NG (NGOLD+8*2*TWM*NMV)
// frontier (host-built, deduplicated) : states at prefix depth Pf with their digits
struct FS { int a; float x,z,y,c; unsigned short dig[MAXD]; };
#ifdef __CUDACC__
__device__ FS *dF;
#endif
static std::vector<FS> hF;
#ifdef __CUDA_ARCH__
#define FP dF
#else
#define FP (hF.data())
#endif
// work item i: frontier state f = i / 54^E, E extra digits from i, then all L-move tails (L<=3); nodes checked at depth exactly D=Pf+E+L
HD static void item(unsigned long long idx,int Pf,int E,int L,unsigned long long *nodes,int FT){
  unsigned short dig[MAXD]; unsigned long long t=idx; for(int k=E-1;k>=0;k--){ dig[Pf+k]=(unsigned short)(t%NG); t/=NG; }
  const FS *f=&FP[t]; for(int k=0;k<Pf;k++) dig[k]=f->dig[k]; int a=f->a; float x=f->x,z=f->z,y=f->y,cam=f->c;
  for(int k=0;k<E;k++) if(!fstep(&x,&z,&y,&cam,dig[Pf+k])) return;
  int ntw=0, nwr=0, ntu=0; for(int k=0;k<Pf+E;k++){ ntw+=istw(dig[k]); nwr+=iswrap(dig[k]); ntu+=isturn(dig[k]); } if(ntw>TWCAP || nwr>WCAP || ntu>FT) return;
  int P=Pf+E, D=P+L;
  if(L==0){ (*nodes)++; checknode(a,D,dig,x,z,y,cam); return; }
  for(int g1=0;g1<NG;g1++){ int n1=ntw+istw(g1); if(n1>TWCAP) break; int w1=nwr+iswrap(g1); if(w1>WCAP) break; int u1=ntu+isturn(g1); if(u1>FT) continue; float x1=x,z1=z,y1=y,c1=cam; if(!fstep(&x1,&z1,&y1,&c1,g1)) continue; dig[P]=(unsigned short)g1;
    if(L==1){ (*nodes)++; checknode(a,D,dig,x1,z1,y1,c1); continue; }
    for(int g2=0;g2<NG;g2++){ if(n1+istw(g2)>TWCAP) break; if(w1+iswrap(g2)>WCAP) break; if(u1+isturn(g2)>FT) continue; float x2=x1,z2=z1,y2=y1,c2=c1; if(!fstep(&x2,&z2,&y2,&c2,g2)) continue; dig[P+1]=(unsigned short)g2;
      if(L==2){ (*nodes)++; checknode(a,D,dig,x2,z2,y2,c2); continue; }
      for(int g3=0;g3<NG;g3++){ if(n1+istw(dig[P+1])+istw(g3)>TWCAP) break; if(w1+iswrap(dig[P+1])+iswrap(g3)>WCAP) break; if(u1+isturn(dig[P+1])+isturn(g3)>FT) continue; float x3=x2,z3=z2,y3=y2,c3=c2; if(!fstep(&x3,&z3,&y3,&c3,g3)) continue; dig[P+2]=(unsigned short)g3; (*nodes)++; checknode(a,D,dig,x3,z3,y3,c3); } } } }
#ifdef __CUDACC__
__global__ void kitems(unsigned long long base,unsigned long long n,int Pf,int E,int L,int FT){ unsigned long long i=base+(unsigned long long)blockIdx.x*blockDim.x+threadIdx.x; if(i>=base+n) return;
  unsigned long long nodes=0; item(i,Pf,E,L,&nodes,FT); atomicAdd(&dNodes,nodes); }
#endif
struct SKey { unsigned x,z,y,c; bool operator<(const SKey &o) const { if(x!=o.x) return x<o.x; if(z!=o.z) return z<o.z; if(y!=o.y) return y<o.y; return c<o.c; } bool operator==(const SKey &o) const { return x==o.x&&z==o.z&&y==o.y&&c==o.c; } };
static std::vector<std::vector<FS>> LEV; static std::vector<SKey> SEEN; static int hFT=99;
static void buildLevels(int upto,size_t cap){
  if(LEV.empty()){ std::vector<FS> l0; for(int a=0;a<hNA;a++){ FS f; memset(&f,0,sizeof f); f.a=a; f.x=hAX[a]; f.z=hAZ[a]; f.y=hAY[a]; f.c=hAC[a]; l0.push_back(f); SEEN.push_back({fbit(f.x),fbit(f.z),fbit(f.y),fbit(f.c)}); }
    std::sort(SEEN.begin(),SEEN.end()); LEV.push_back(l0); }
  while((int)LEV.size()<=upto){ int p=(int)LEV.size()-1; const std::vector<FS> &cur=LEV[p]; if(cur.size()*25>cap){ printf("  frontier cap reached at depth %d\n",p); break; }
    std::vector<FS> nx;
#pragma omp parallel
    { std::vector<FS> loc;
#pragma omp for schedule(dynamic,64)
      for(long i=0;i<(long)cur.size();i++){ int ntw=0,nwr=0,ntu=0; for(int k=0;k<p;k++){ ntw+=istw(cur[i].dig[k]); nwr+=iswrap(cur[i].dig[k]); ntu+=isturn(cur[i].dig[k]); } for(int g=0;g<NG;g++){ if(ntw+istw(g)>TWCAP) break; if(nwr+iswrap(g)>WCAP) break; if(ntu+isturn(g)>hFT) continue; FS f=cur[i]; if(!fstep(&f.x,&f.z,&f.y,&f.c,g)) continue; f.dig[p]=(unsigned short)g;
          SKey k={fbit(f.x),fbit(f.z),fbit(f.y),fbit(f.c)}; if(std::binary_search(SEEN.begin(),SEEN.end(),k)) continue; loc.push_back(f); } }
#pragma omp critical
      nx.insert(nx.end(),loc.begin(),loc.end()); }
    // dedupe within the level (keep the first by (state, anchor order))
    std::vector<std::pair<SKey,size_t>> ks; ks.reserve(nx.size()); for(size_t i=0;i<nx.size();i++) ks.push_back({{fbit(nx[i].x),fbit(nx[i].z),fbit(nx[i].y),fbit(nx[i].c)},i});
    std::sort(ks.begin(),ks.end(),[&](const std::pair<SKey,size_t>&A,const std::pair<SKey,size_t>&B){ if(!(A.first==B.first)) return A.first<B.first; if(hACOST[nx[A.second].a]!=hACOST[nx[B.second].a]) return hACOST[nx[A.second].a]<hACOST[nx[B.second].a]; return A.second<B.second; });
    std::vector<FS> uq; for(size_t i=0;i<ks.size();i++) if(i==0 || !(ks[i].first==ks[i-1].first)){ uq.push_back(nx[ks[i].second]); SEEN.push_back(ks[i].first); }
    std::sort(SEEN.begin(),SEEN.end());
    printf("  frontier depth %d: %zu new states (%zu before dedupe)\n",p+1,uq.size(),nx.size()); fflush(stdout); LEV.push_back(uq); } }

// ---------------- route text + exact host re-check
static const char *MNm[NMV]={"P","C1","PZ","BT","BR","BH"}; static const char *DN[8]={"U","UR","R","DR","D","DL","L","UL"};
static int routeText(const Hit *h,char *out,size_t cap,int *steps){ int a=h->anchor; float x=hAX[a],z=hAZ[a],y=hAY[a],cam=hAC[a]; size_t o=0; int st=hACOST[a];
  o+=snprintf(out+o,cap-o,"%s |",hAN[a]);
  for(int k=0;k<h->D;k++){ int g=h->dig[k],kind,r,t,mv; ddec(g,&kind,&r,&t,&mv); if(!fstep(&x,&z,&y,&cam,g)) return 0; st++;
    if(kind==2) o+=snprintf(out+o,cap-o," cf%s tw%+d+pause %s",DN[r-1],t,MNm[mv]); else if(kind==1) o+=snprintf(out+o,cap-o," tw%+d+pause %s",t,MNm[mv]); else o+=snprintf(out+o,cap-o," %s%s %s",r?"cf":"-",r?DN[r-1]:"",MNm[mv]); }
  o+=snprintf(out+o,cap-o," ||");
  if(h->entry<0){ int r=h->fin; float y3; if(r>=150000){ int rr=(r-200000)/1000, tt=(r-200000)%1000-500; y3=twyaw(cfyaw(cam,rr),tt); o+=snprintf(out+o,cap-o," cf%s tw%+d+pause C1(final)",DN[rr],tt); } else if(r>=50000){ y3=twyaw(y,r-100000); o+=snprintf(out+o,cap-o," tw%+d+pause C1(final)",r-100000); } else { y3=r?cfyaw(cam,r-1):y; o+=snprintf(out+o,cap-o," %s%s C1(final)",r?"cf":"-",r?DN[r-1]:""); }
    y=y3; float DX[2],DZ[2]; moveseq(y3,1,DX,DZ); x=(float)(x+DX[0]); z=(float)(z+DZ[0]); st++; }
  else { int e=h->entry; int firstE=1;     while(e>=0){ const BE &b=TB[e]; if(key(x,z)!=b.key || fbit(cam)!=b.cam) return 0; float y2=b.y;
      int ct=(firstE && h->fin>=150000); int crr=ct?(h->fin-200000)/1000:0; int tw=ct?(h->fin-200000)%1000-500:((firstE && h->fin>=50000)?h->fin-100000:0); int turn=(!tw) && (fbit(y)!=fbit(y2));
      if(ct){ if(fbit(twyaw(cfyaw(cam,crr),tw))!=fbit(y2)) return 0; }
      else if(tw){ if(fbit(twyaw(y,tw))!=fbit(y2)) return 0; }
      else { if(turn && fabs(adiff(y,y2))<8.0) return 0; if(turn && fbit(cfyaw(cam,b.d))!=fbit(y2)) return 0; }
      int ms[2]={b.m0,b.m1};
      for(int j=0;j<b.k;j++){ if(j==0){ if(ct) o+=snprintf(out+o,cap-o," cf%s tw%+d+pause %s",DN[crr],tw,MNm[ms[j]]); else if(tw) o+=snprintf(out+o,cap-o," tw%+d+pause %s",tw,MNm[ms[j]]); else o+=snprintf(out+o,cap-o," %s%s %s",turn?"cf":"-",turn?DN[b.d]:"",MNm[ms[j]]); } else o+=snprintf(out+o,cap-o," - %s",MNm[ms[j]]);
        y=y2; if(!domove(&x,&z,y,ms[j])) return 0; cam=camnext(cam,x,z); st++; }
      firstE=0; e=b.parent; } }
  if(bfind(hTG,hNTG,key(x,z))<0) return 0; *steps=st; o+=snprintf(out+o,cap-o," -> crack %.9g %.9g facing %.9g",x,z,y); return 1; }

static double n64d(unsigned h,unsigned l){ uint64_t u=((uint64_t)h<<32)|l; double d; memcpy(&d,&u,8); return d; }
static int cmpu64(const void *a,const void *b){ uint64_t x=*(const uint64_t*)a,y=*(const uint64_t*)b; return x<y?-1:x>y; }
static void initC(void){
  hC.DT=0.04f; hC.SC=(float)(0.04f/0.0333333f); hC.K29=0.29f;
  hC.NP[0]=n64d(0x3ff00000,0); hC.NP[1]=n64d(0xbfc55554,0xbc83656d); hC.NP[2]=n64d(0x3f8110ed,0x3804c2a0); hC.NP[3]=n64d(0xbf29f6ff,0xeea56814); hC.NP[4]=n64d(0x3ec5dbdf,0x0e314bfe);
  hC.NRPI=n64d(0x3fd45f30,0x6dc9c883); hC.NPIHI=n64d(0x400921fb,0x50000000); hC.NPILO=n64d(0x3e6110b4,0x611a6263);
  hC.CAMX=355.620117f; hC.CAMZ=-357.104492f; float A[8]={90.0f,45.0f,0.009f,315.0f,270.0f,225.0f,179.991f,135.0f}; for(int i=0;i<8;i++) hC.ANGD[i]=A[i];
  hC.RADC=160.0; hC.TGT=((uint64_t)3264239378u<<32)|1142824411u;
  { const char *tg=getenv("S34TGT"); unsigned long a,b; if(tg && sscanf(tg,"%lu %lu",&a,&b)==2){ hC.TGT=((uint64_t)a<<32)|(uint32_t)b; printf("TARGET crack bits %lu %lu\n",a,b); } }
  for(int i=0;i<=10000;i++){ float a=(float)(i*90.0/10000*M_PI/180); hATAB[i]=(unsigned short)(int)((float)sin((double)a)*65535.0f); } }
static uint64_t *loadkeys(const char *fn,int *n){ FILE *f=fopen(fn,"r"); if(!f){ fprintf(stderr,"cannot open %s\n",fn); exit(1); }
  int cap=1<<16; uint64_t *k=(uint64_t*)malloc(cap*8); *n=0; char line[512];
  while(fgets(line,sizeof line,f)){ unsigned long a,b; if(sscanf(line,"%lu %lu",&a,&b)!=2) continue; if(*n>=cap){ cap*=2; k=(uint64_t*)realloc(k,cap*8); } k[(*n)++]=((uint64_t)a<<32)|(uint32_t)b; }
  fclose(f); qsort(k,*n,8,cmpu64); return k; }
// anchors: "name xb zb yawb camb [cost] [prefix text...]"
static void loadAnchors(const char *fn){ FILE *g=fopen(fn,"r"); if(!g){ fprintf(stderr,"no anchor file %s\n",fn); exit(1); } char line[1024]; hNA=0;
  while(hNA<8192 && fgets(line,sizeof line,g)){ char nm[64]; unsigned long xb,zb,yb,cb; int cost=0,off=0; int n=sscanf(line,"%63s %lu %lu %lu %lu %d %n",nm,&xb,&zb,&yb,&cb,&cost,&off); if(n<5) continue; if(n<6) cost=0;
    float x=bitf(xb),z=bitf(zb); if(!floor_ok(x,z) || oncrack(x,z)) continue;
    strncpy(hAN[hNA],nm,47); hAX[hNA]=x; hAZ[hNA]=z; hAY[hNA]=bitf(yb); hAC[hNA]=bitf(cb); hACOST[hNA]=cost; hAPRE[hNA][0]=0; if(n>=6 && off>0){ strncpy(hAPRE[hNA],line+off,199); char *p=strchr(hAPRE[hNA],'\n'); if(p) *p=0; } hNA++; }
  fclose(g);
  for(int a=0;a<hNA;a++) printf("  anchor %s (%.6f, %.6f) yaw %.6f cam %.6f model offset %+d ulp\n",hAN[a],hAX[a],hAZ[a],hAY[a],hAC[a],(int)fbit(hAC[a])-(int)fbit(camyaw(hAX[a],hAZ[a]))); }

int main(int argc,char **argv){
  initC();
  if(argc<2){ fprintf(stderr,"usage: s31 search <anchors> <crackfile> <max forward steps incl. anchor cost> <Rmax> <seconds> <outprefix> [tablecap] [frontier depth]\n       s31 check <anchors> <crackfile> <Rmax> <route digits...>\n"); return 1; }
  const char *mode=argv[1];
  const char *anf=argv[2]; hAllc=loadkeys(argv[3],&hC.nAllc);
  loadAnchors(anf); printf("anchors on the modelled floor: %d\n",hNA);
  { const char *tf=getenv("S36TGTS"); if(!tf){ fprintf(stderr,"S36TGTS not set\n"); return 1; } hTG=loadkeys(tf,&hNTG); printf("targets: %d cracks\n",hNTG);
    hNEAR=(unsigned char*)calloc((size_t)NGX*NGZ,1); for(int t=0;t<hNTG;t++){ float tx=bitf((unsigned)(hTG[t]>>32)), tz=bitf((unsigned)hTG[t]);
      for(int i=(int)((tx-2.6f-NX0)*2.0f);i<=(int)((tx+2.6f-NX0)*2.0f);i++) for(int j=(int)((tz-2.6f-NZ0)*2.0f);j<=(int)((tz+2.6f-NZ0)*2.0f);j++) if(i>=0&&j>=0&&i<NGX&&j<NGZ) hNEAR[i*NGZ+j]=1; } }
  int Dmax=atoi(argv[4]), Rmax=atoi(argv[5]); int secs=argc>6?atoi(argv[6]):3600; const char *pre=argc>7?argv[7]:"s31"; size_t cap=argc>8?(size_t)atol(argv[8]):40000000;
  if(!strcmp(mode,"tableonly")){ buildTable(Rmax,cap); return 0; }
  if(!strcmp(mode,"check")){ // check <anch> <crack> 0 Rmax secs pre cap  then digits via env S31ROUTE (anchor 0)
    buildTable(Rmax,cap); indexTable(); const char *rt=getenv("S31ROUTE"); float x=hAX[0],z=hAZ[0],y=hAY[0],cam=hAC[0]; int D=0; unsigned short dig[MAXD];
    printf("start %s cam T diff %d\n",hAN[0],(int)fbit(cam)-(int)fbit(camyaw(x,z)));
    while(rt && *rt){ int g=atoi(rt); while(*rt && *rt!=' ') rt++; while(*rt==' ') rt++;
      hNH=0; checknode(0,D,dig,x,z,y,cam); printf("node %d (%.6f, %.6f) yaw %.6f cam %u T%+d: %u table/final matches",D,x,z,y,fbit(cam),(int)fbit(cam)-(int)fbit(camyaw(x,z)),hNH); for(unsigned i=0;i<hNH && i<4;i++) printf(" [e%d rem %d fin %d]",hHits[i].entry,hHits[i].entry>=0?TB[hHits[i].entry].rem:1,hHits[i].fin); printf("\n");
      if(!fstep(&x,&z,&y,&cam,g)){ printf("step %d (digit %d) NOT POSSIBLE\n",D,g); return 1; } dig[D++]=(unsigned short)g; }
    hNH=0; checknode(0,D,dig,x,z,y,cam); printf("node %d (%.6f, %.6f) yaw %.6f cam %u: %u matches",D,x,z,y,fbit(cam),hNH); for(unsigned i=0;i<hNH && i<6;i++) printf(" [e%d fin %d]",hHits[i].entry,hHits[i].fin); printf("\n");
    { uint64_t k=key(x,z); int c=0; for(auto &e:TB) if(e.key==k){ c++; printf("  table entry at node: cam %u d %d y %.6f rem %d k %d\n",e.cam,e.d,e.y,e.rem,e.k); } printf("  %d table entries at this position\n",c); }
    return 0; }
  clock_t c0=clock(); buildTable(Rmax,cap); indexTable();
  int hist[16]={0}; for(auto &e:TB) if(e.rem<16) hist[e.rem]++;
  printf("backward table: %zu exact states (",TB.size()); for(int i=1;i<16;i++) if(hist[i]) printf(" %d moves left: %d",i,hist[i]); printf(" ) built in %.1fs\n",(double)(clock()-c0)/CLOCKS_PER_SEC); fflush(stdout);
  char fn[256]; sprintf(fn,"%s-hits.txt",pre); FILE *HF=fopen(fn,"w"); sprintf(fn,"%s-best.txt",pre);
#ifdef __CUDACC__
  cudaMemcpyToSymbol(dATAB,hATAB,sizeof hATAB); cudaMemcpyToSymbol(dC,&hC,sizeof hC);
  { uint64_t *p; cudaMalloc(&p,hC.nAllc*8); cudaMemcpy(p,hAllc,hC.nAllc*8,cudaMemcpyHostToDevice); cudaMemcpyToSymbol(dAllc,&p,sizeof p); }
  { uint64_t *p; cudaMalloc(&p,hNTG*8+8); cudaMemcpy(p,hTG,hNTG*8,cudaMemcpyHostToDevice); cudaMemcpyToSymbol(dTG,&p,sizeof p); cudaMemcpyToSymbol(dNTG,&hNTG,sizeof hNTG);
    unsigned char *q; cudaMalloc(&q,(size_t)NGX*NGZ); cudaMemcpy(q,hNEAR,(size_t)NGX*NGZ,cudaMemcpyHostToDevice); cudaMemcpyToSymbol(dNEAR,&q,sizeof q); }
  { BE *p; cudaMalloc(&p,TB.size()*sizeof(BE)+16); cudaMemcpy(p,TB.data(),TB.size()*sizeof(BE),cudaMemcpyHostToDevice); cudaMemcpyToSymbol(dTB,&p,sizeof p); int n=(int)TB.size(); cudaMemcpyToSymbol(dNTB,&n,sizeof n);
    uint64_t *k; cudaMalloc(&k,TKEY.size()*8+8); cudaMemcpy(k,TKEY.data(),TKEY.size()*8,cudaMemcpyHostToDevice); cudaMemcpyToSymbol(dTKEY,&k,sizeof k);
    int *ix; cudaMalloc(&ix,TIDX.size()*4+4); cudaMemcpy(ix,TIDX.data(),TIDX.size()*4,cudaMemcpyHostToDevice); cudaMemcpyToSymbol(dTIDX,&ix,sizeof ix); }
  { float *p[4]; float *src[4]={hAX,hAZ,hAY,hAC}; for(int i=0;i<4;i++){ cudaMalloc(&p[i],hNA*4); cudaMemcpy(p[i],src[i],hNA*4,cudaMemcpyHostToDevice); }
    cudaMemcpyToSymbol(dAX,&p[0],sizeof(float*)); cudaMemcpyToSymbol(dAZ,&p[1],sizeof(float*)); cudaMemcpyToSymbol(dAY,&p[2],sizeof(float*)); cudaMemcpyToSymbol(dAC,&p[3],sizeof(float*)); cudaMemcpyToSymbol(dNA,&hNA,sizeof hNA); }
  cudaDeviceSetLimit(cudaLimitStackSize,16384);
#endif
  time_t T0=time(NULL); unsigned int reported=0; int best=999; unsigned long long totnodes=0;
  std::vector<std::pair<int,std::string>> found; std::vector<std::string> seenR;
  int PFMAX=argc>9?atoi(argv[9]):5;
  int maxcost=0; for(int i=0;i<hNA;i++) if(hACOST[i]>maxcost) maxcost=hACOST[i];
  // shortest first: budget B = anchor cost + forward moves; every anchor group (cost c) is searched at depth D = B - c
  for(int B=0;B<=Dmax && time(NULL)-T0<secs;B++) for(int cg=0;cg<=maxcost && time(NULL)-T0<secs;cg++){ int D=B-cg; if(D<0) continue; { int any=0; for(int i=0;i<hNA;i++) if(hACOST[i]==cg) any=1; if(!any) continue; }
    int LL=getenv("S35L")?atoi(getenv("S35L")):2; int L=D<LL?D:LL; int Pd=D-L; int Pf=Pd<PFMAX?Pd:PFMAX; int SBUD=getenv("S39BUD")?atoi(getenv("S39BUD")):99; hFT=SBUD-1-D; if(hFT<0) continue; if(SBUD<99){ LEV.clear(); SEEN.clear(); } printf("step budget %d: forward turn steps capped at %d for %d forward moves\n",SBUD,hFT,D); buildLevels(Pf,getenv("S38CAP")?(size_t)atof(getenv("S38CAP")):(size_t)60000000); if(Pf>(int)LEV.size()-1) Pf=(int)LEV.size()-1; int E=Pd-Pf;
    hF.clear(); for(auto &f:LEV[Pf]) if(hACOST[f.a]==cg) hF.push_back(f); if(hF.empty()) continue;
    unsigned long long n=hF.size(); for(int k=0;k<E;k++) n*=NG;
    printf("budget %d (anchor cost %d + %d forward moves): %zu states at depth %d x 54^%d, each with all %d-move tails = %llu work items\n",B,cg,D,hF.size(),Pf,E,L,n); fflush(stdout);
#ifdef __CUDACC__
    { static FS *dp=NULL; if(dp) cudaFree(dp); cudaMalloc(&dp,hF.size()*sizeof(FS)+16); cudaMemcpy(dp,hF.data(),hF.size()*sizeof(FS),cudaMemcpyHostToDevice); cudaMemcpyToSymbol(dF,&dp,sizeof dp); }
#endif
    unsigned long long chunk=(L>=2)?(1ULL<<13):(1ULL<<16); time_t tl=time(NULL);
    for(unsigned long long b=0;b<n && time(NULL)-T0<secs;b+=chunk){ unsigned long long m=(n-b<chunk)?n-b:chunk;
#ifdef __CUDACC__
      int bs=64; kitems<<<(unsigned)((m+bs-1)/bs),bs>>>(b,m,Pf,E,L,hFT); cudaError_t e=cudaDeviceSynchronize(); if(e){ printf("CUDA error %s\n",cudaGetErrorString(e)); return 1; }
      unsigned int nh; cudaMemcpyFromSymbol(&nh,dNH,sizeof nh); if(nh>MAXHITS) nh=MAXHITS; static Hit H[MAXHITS]; if(nh>reported) cudaMemcpyFromSymbol(H,dHits,sizeof(Hit)*nh);
      Hit *HH=H;
#else
      unsigned long long nodes=0;
#pragma omp parallel for reduction(+:nodes) schedule(dynamic,1)
      for(long long i=(long long)b;i<(long long)(b+m);i++){ unsigned long long nd=0; item((unsigned long long)i,Pf,E,L,&nd,hFT); nodes+=nd; }
      hNodes+=nodes; unsigned int nh=hNH>MAXHITS?MAXHITS:hNH; Hit *HH=hHits;
#endif
      for(unsigned int i=reported;i<nh;i++){ char txt[2048]; int st=0; int ok=routeText(&HH[i],txt,sizeof txt,&st);
        if(!ok){ fprintf(HF,"HOSTMISMATCH anchor %d D %d entry %d\n",HH[i].anchor,HH[i].D,HH[i].entry); continue; }
        std::string s(txt); if(std::find(seenR.begin(),seenR.end(),s)!=seenR.end()) continue; seenR.push_back(s);
        int a=HH[i].anchor; fprintf(HF,"%d steps | %s%s%s\n",st,hAPRE[a][0]?"[":"",hAPRE[a],hAPRE[a][0]?"] ":""); fprintf(HF,"   %s\n",txt); fflush(HF);
        if(st<best){ best=st; printf("*** NEW SHORTEST: %d steps  %s\n",st,txt); fflush(stdout); }
        found.push_back({st,s}); }
      reported=nh;
      if(time(NULL)-tl>=30){ tl=time(NULL);
#ifdef __CUDACC__
        cudaMemcpyFromSymbol(&totnodes,dNodes,sizeof totnodes);
#else
        totnodes=hNodes;
#endif
        printf("   budget %d cost %d: %.1f%% done, nodes %llu, routes %zu, shortest %d (%lds)\n",B,cg,100.0*(double)(b+m)/(double)n,totnodes,found.size(),best<999?best:-1,(long)(time(NULL)-T0)); fflush(stdout); } }
#ifdef __CUDACC__
    cudaMemcpyFromSymbol(&totnodes,dNodes,sizeof totnodes);
#else
    totnodes=hNodes;
#endif
    printf("budget %d / cost %d finished: nodes %llu, routes so far %zu, shortest %d steps (%lds)\n",B,cg,totnodes,found.size(),best<999?best:-1,(long)(time(NULL)-T0)); fflush(stdout); }
  std::sort(found.begin(),found.end(),[](const std::pair<int,std::string>&a,const std::pair<int,std::string>&b){ return a.first<b.first; });
  FILE *BF=fopen(fn,"w"); for(auto &p:found) fprintf(BF,"%d steps | %s\n",p.first,p.second.c_str()); fclose(BF); fclose(HF);
  printf("FINISHED: %zu routes, shortest %d steps. Sorted list: %s\n",found.size(),best<999?best:-1,fn); return 0; }
