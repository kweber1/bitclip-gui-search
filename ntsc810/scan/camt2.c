#define main clip_main
#include "clip810.c"
#undef main
int main(){ init_math(); const f32 CX=355.620117f, CZ=-357.104492f; struct { unsigned xb,zb,cam; } S[]={{3260517934u,1143340503u,1126048662u},{3260125854u,1143334322u,1126053383u},{3258977519u,1143268566u,1126062231u}};
  for(int i=0;i<3;i++){ f32 x=bitsf(S[i].xb), z=bitsf(S[i].zb); f32 vx=FS(CX,x), vz=FS(CZ,z); f32 h=fsq(FA(FM(vz,vz),FM(vx,vx))); f32 t=FS(180.0f,ml_acosf(FD(vx,h))); printf("pos (%.4f, %.4f): BizHawk cam %.6f, model %.6f, BizHawk - model = %d float steps\n",x,z,bitsf(S[i].cam),t,(int)(S[i].cam-fbits(t))); } return 0; }
