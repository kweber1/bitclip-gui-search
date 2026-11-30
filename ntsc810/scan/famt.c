#define main m0
#include "route810.c"
#undef main
int main(){ init_math(); rinit(); f32 cam=bitsf(1126384861u); f32 a[120],b[120]; twirl_all(crouch_yaw(cam,0),a); int same=0; for(int d=1;d<8;d++){ twirl_all(crouch_yaw(cam,d),b); int c=0; for(int i=0;i<120;i++) for(int j=0;j<120;j++) if(fbits(a[i])==fbits(b[j])){ c++; break; } printf("dir %d: %d of 120 facings also in the U family\n",d,c); } return 0; }
