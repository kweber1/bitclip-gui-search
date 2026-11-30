/* crackscan.c -- Claude 2026-11-25: every float (x,z) near the 810 door where the game's floor ray misses on a floor seam.
   The line/triangle test is a port of bkuni/engine/bkcol.js _cl_line (the engine checked against BizHawk).
   cc -O2 -ffp-contract=off -o crackscan crackscan.c -lm ;  ./crackscan tris.txt R > cracks.txt */
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <stdint.h>
#include <math.h>
typedef struct { int vi[3][3]; float v[3][3], ab[3], ac[3], n[3]; unsigned flags; int idx; int mnx,mxx,mnz,mxz; float uny; } T;
static T tr[4096]; static int NT; static int MODN=1,MODK=0;
static void cross(const float*a,const float*b,float*o){ o[0]=(float)((float)(a[1]*b[2])-(float)(a[2]*b[1])); o[1]=(float)((float)(a[2]*b[0])-(float)(a[0]*b[2])); o[2]=(float)((float)(a[0]*b[1])-(float)(a[1]*b[0])); }
static float dot(const float*a,const float*b){ return (float)((float)((float)(a[0]*b[0])+(float)(a[1]*b[1]))+(float)(a[2]*b[2])); }
static int hit1(const T*t,float x,float z){ /* vertical ray from y 56 to -1300 at (x,z) */
  float st[3]={x,56.0f,z}, en[3]={x,-1300.0f,z}, d[3]={0.0f,(float)(en[1]-st[1]),0.0f};
  float ls[3],le[3]; for(int i=0;i<3;i++){ ls[i]=(float)(st[i]-t->v[0][i]); le[i]=(float)(en[i]-t->v[0][i]); }
  float n[3]={t->n[0],t->n[1],t->n[2]}; float a=dot(ls,n), b=dot(le,n);
  if((a>=0&&b>=0)||(a<=0&&b<=0)) return 0;
  if((t->flags&0x10000)&&a<0){ n[0]=-n[0]; n[1]=-n[1]; n[2]=-n[2]; }
  float nd=dot(n,d), p=dot(t->v[0],n); if(nd==0) return 0;
  float tt=(float)(-(float)(dot(n,st)-p)/nd); if(tt<=0||tt>=1) return 0;
  float cur[3]={(float)(st[0]+(float)(tt*d[0])),(float)(st[1]+(float)(tt*d[1])),(float)(st[2]+(float)(tt*d[2]))};
  int pa=fabsf(n[0])>fabsf(n[1])?0:1; pa=fabsf(n[2])>fabsf(n[pa])?2:pa; int i1=(pa+1)%3,i2=(pa+2)%3;
  float f0=(float)(cur[i1]-t->v[0][i1]), f1=t->ab[i1], f2=t->ac[i1], e0=(float)(cur[i2]-t->v[0][i2]), e1=t->ab[i2], e2=t->ac[i2];
  float den=(float)((float)(f1*e2)-(float)(e1*f2));
  float u=(float)((float)((float)(f0*e2)-(float)(e0*f2))/den); if(u<0||1<u) return 0;   /* NaN (den 0) passes like the game */
  float w=(float)((float)((float)(f1*e0)-(float)(e1*f0))/den); if(w<0||w>1) return 0;
  if((float)(u+w)>1) return 0; return 1; }
static int anyhit(float x,float z,const int*L,int nl){ int ix=(int)x, iz=(int)z; for(int k=0;k<nl;k++){ const T*t=&tr[L[k]]; if(t->mxx<ix-1||t->mnx>ix+1||t->mxz<iz-1||t->mnz>iz+1) continue; if(hit1(t,x,z)) return 1; } return 0; }
static unsigned fb(float f){ unsigned u; memcpy(&u,&f,4); return u; }
int main(int c,char**v){ FILE*f=fopen(v[1],"r"); double R=atof(v[2]); double DX=87,DZ=776; if(c>4){ DX=atof(v[3]); DZ=atof(v[4]); } if(c>6){ MODN=atoi(v[5]); MODK=atoi(v[6]); }
  int li,id; unsigned fl; int a[9];
  while(fscanf(f,"%d %d %u %d %d %d %d %d %d %d %d %d",&li,&id,&fl,a,a+1,a+2,a+3,a+4,a+5,a+6,a+7,a+8)==12){ if(fl&0x400000) continue; T*t=&tr[NT]; t->idx=id; t->flags=fl;
    for(int i=0;i<3;i++) for(int j=0;j<3;j++){ t->vi[i][j]=a[i*3+j]; t->v[i][j]=(float)a[i*3+j]; }
    for(int j=0;j<3;j++){ t->ab[j]=(float)(t->v[1][j]-t->v[0][j]); t->ac[j]=(float)(t->v[2][j]-t->v[0][j]); }
    float cr[3]; cross(t->ab,t->ac,cr); float L=100000.0f; if(L<cr[0]||L<cr[1]||L<cr[2]||cr[0]<-L||cr[1]<-L||cr[2]<-L){ cr[0]=(float)(cr[0]/L); cr[1]=(float)(cr[1]/L); cr[2]=(float)(cr[2]/L); }
    memcpy(t->n,cr,12); double l=sqrt((double)cr[0]*cr[0]+(double)cr[1]*cr[1]+(double)cr[2]*cr[2]); t->uny=l>0?(float)(cr[1]/l):0;
    t->mnx=t->mxx=a[0]; t->mnz=t->mxz=a[2]; for(int i=1;i<3;i++){ if(a[i*3]<t->mnx)t->mnx=a[i*3]; if(a[i*3]>t->mxx)t->mxx=a[i*3]; if(a[i*3+2]<t->mnz)t->mnz=a[i*3+2]; if(a[i*3+2]>t->mxz)t->mxz=a[i*3+2]; }
    NT++; }
  fprintf(stderr,"%d tris\n",NT); long long npt=0,ncr=0;
  for(int ti=0;ti<NT;ti++){ T*t=&tr[ti]; if(fabsf(t->uny)<0.3f) continue;
    for(int e=0;e<3;e++){ int*P=t->vi[e],*Q=t->vi[(e+1)%3]; /* each undirected edge once: skip if a lower-index floor tri has the same edge */
      int dup=0; for(int tj=0;tj<ti&&!dup;tj++){ T*s=&tr[tj]; if(fabsf(s->uny)<0.3f) continue; for(int g=0;g<3;g++){ int*A=s->vi[g],*B=s->vi[(g+1)%3]; if((A[0]==P[0]&&A[2]==P[2]&&B[0]==Q[0]&&B[2]==Q[2])||(A[0]==Q[0]&&A[2]==Q[2]&&B[0]==P[0]&&B[2]==P[2])){ dup=1; break; } } }
      if(dup) continue;
      int L[512],nl=0; int ex0=P[0]<Q[0]?P[0]:Q[0], ex1=P[0]<Q[0]?Q[0]:P[0], ez0=P[2]<Q[2]?P[2]:Q[2], ez1=P[2]<Q[2]?Q[2]:P[2];
      for(int k=0;k<NT;k++){ T*s=&tr[k]; if(s->mxx<ex0-3||s->mnx>ex1+3||s->mxz<ez0-3||s->mnz>ez1+3) continue; if(nl<512) L[nl++]=k; }
      double dx=Q[0]-P[0], dz=Q[2]-P[2]; double len=sqrt(dx*dx+dz*dz); if(len==0) continue; double px=-dz/len, pz=dx/len; int domx=fabs(dx)>=fabs(dz);
      double c0=domx?ex0:ez0, c1=domx?ex1:ez1; const double BAND=1.5e-4;
      { /* clip the walk to the part of the edge inside the search circle */ double ux=dx/len, uz=dz/len; double wx=DX-P[0], wz=DZ-P[2]; double tm=wx*ux+wz*uz; double dd=wx*wx+wz*wz-tm*tm; if(dd>R*R) continue; double h=sqrt(R*R-dd); double t0=tm-h, t1=tm+h; if(t0<0)t0=0; if(t1>len)t1=len; if(t0>=t1) continue;
        double a0=domx?P[0]+t0*ux:P[2]+t0*uz, a1=domx?P[0]+t1*ux:P[2]+t1*uz; if(a0>a1){ double q=a0;a0=a1;a1=q; } c0=a0; c1=a1; }
      if(MODN>1 && (ti*3+e)%MODN!=MODK) continue;
      for(float cc=(float)c0; cc<=(float)c1; cc=(fabsf(cc)<8.0f?(float)(cc+9.5367431640625e-7f):nextafterf(cc,1e30f))){
        double tpar=domx?((double)cc-P[0])/dx:((double)cc-P[2])/dz; double ox=P[0]+tpar*dx, oz=P[2]+tpar*dz; /* point on the edge */
        double oc=domx?oz:ox; float lo=(float)(oc-BAND), hi=(float)(oc+BAND);
        for(float ff=lo; ff<=hi; ff=(fabsf(ff)<8.0f?(float)(ff+9.5367431640625e-7f):nextafterf(ff,1e30f))){ float x=domx?cc:ff, z=domx?ff:cc; npt++;
          if(anyhit(x,z,L,nl)) continue;
          /* a seam, not the edge of the floor: floor on both sides */
          if(!anyhit((float)(x+px*0.01),(float)(z+pz*0.01),L,nl)||!anyhit((float)(x-px*0.01),(float)(z-pz*0.01),L,nl)) continue;
          printf("%u %u %.9g %.9g %d\n",fb(x),fb(z),x,z,t->idx); ncr++; } } }
    fprintf(stderr,"tri %d/%d pts %lld cracks %lld\r",ti,NT,npt,ncr); }
  fprintf(stderr,"\npoints %lld cracks %lld\n",npt,ncr); return 0; }
