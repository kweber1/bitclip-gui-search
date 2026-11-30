#define main clip_main
#include "clip810.c"
#undef main
int main(){ init_math(); const f32 CX=355.620117f, CZ=-357.104492f; struct { unsigned xb,zb,cam; } S[]={{3260629091u,1143364984u,1126049248u},{3260449373u,1143315806u,1126047485u},{3260891361u,1143350485u,1126045715u},{3260125854u,1143334322u,1126053383u},{3259976891u,1143311032u,1126053383u},{3260675767u,1143317439u,1126045715u},{3260376317u,1143270897u,1126045715u}};
  for(int i=0;i<7;i++){ f32 x=bitsf(S[i].xb), z=bitsf(S[i].zb); f32 vx=FS(CX,x), vz=FS(CZ,z); f32 h=fsq(FA(FM(vz,vz),FM(vx,vx))); f32 t=FS(180.0f,ml_acosf(FD(vx,h))); printf("pos (%.4f, %.4f): BizHawk cam %.6f, model %.6f, BizHawk - model = %d float steps\n",x,z,bitsf(S[i].cam),t,(int)(S[i].cam-fbits(t))); } return 0; }
