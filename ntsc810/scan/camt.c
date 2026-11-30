#define main clip_main
#include "clip810.c"
#undef main
int main(){ init_math(); const f32 CX=355.620117f, CZ=-357.104492f; struct { f32 x,z; unsigned cam; const char*n; } S[]={{63.720825f,613.663025f,1126384861u,"18"},{-49.089127f,674.326111f,1126076971u,"use-2"},{-256.174438f,271.534424f,1124582946u,"PopA"},{-259.108124f,274.218384f,1124582356u,"PopB"}};
  for(int i=0;i<4;i++){ f32 vx=FS(CX,S[i].x), vz=FS(CZ,S[i].z); f32 h=fsq(FA(FM(vz,vz),FM(vx,vx))); f32 a1=ml_acosf(FD(vz,h)), a2=ml_acosf(FD(vx,h)); f32 t1=FA(90.0f,a1), t2=FS(180.0f,a2);
    printf("%s cam %.6f bits %u | 180-acos(vz/h) %.6f bits %u (diff %d) | 90+acos(vx/h) %.6f bits %u (diff %d)\n",S[i].n,bitsf(S[i].cam),S[i].cam,t1,fbits(t1),(int)(S[i].cam-fbits(t1)),t2,fbits(t2),(int)(S[i].cam-fbits(t2))); } return 0; }
