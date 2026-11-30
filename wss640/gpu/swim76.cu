// swim76.cu (v5, 2026-11-19: work-queue kernels over groups of setups, candidate lists for the collision walks, all pushes in one launch, optional prune + audit, exit lines from the GPU, cheaper rail) -- GPU search for the 640-room (MAP 0x76) No-Dive buoyancy launch (water switch skip), PAL.
// Surface swim (states 2D/2E) exactly as bkmove.js / the exact swim model (research/exact-swim-model-20261020/src/exact.h):
// stick -> swim speed, one-update yaw lag, BA_PHYSICS_NORMAL (accel 0.15), buoyancy +100/s (min 133.33), water clamp at
// surface - 70, collision + floor/water tracker from bkcol_port.h (d238 taken before the clamp), yaw (500 deg/s, 5/s), and the
// rail camera (dynamic camera 0x12, straight rail along z, look-ahead) that steers the stick.
// A real launch = feet above -98 with VY still > 2000 after the update (exact model, section 3).
//
// usage: swim76 room.bin arrivals.txt sticks.txt out.bin progress.txt [creep_sx creep_sy NK]
//   arrivals.txt: "x0 z0 parity vt" per line (start at rest at feet -445, VY 133.33; charge with stick neutral until VY >= vt,
//                 then creep with the creep stick until the slide (z grows > 1 per update past z -1340))
//   creep 999 999 = hold mode: no creep; state k = k neutral updates after the push, then the stick is held (SW_MAXS updates)
//   sticks.txt:   "sx sy" per line (the pull-back stick; 0 0 = neutral)
//   out:          GPU build: text summary (counts of launches per parity, k, stick over all slid arrivals); CPU build: per arrival: int32 slide flag, float slide VY, int32 parity at the slide, then NK x nsticks bytes (1 = launch),
//                 byte [k*nsticks + j] = switch to stick j k updates after the slide.
// CPU build (g++ -x c++): runs the first arrival list entries on the CPU (same output), for checks against the exact model.
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#include <vector>
#include <chrono>
#include <algorithm>
#include <string>
#include "bkcol_port.h"
#define CK(x) do { cudaError_t e_ = (x); if (e_ != cudaSuccess) { fprintf(stderr, "CUDA %s at %s:%d\n", cudaGetErrorString(e_), __FILE__, __LINE__); exit(1); } } while (0)
static FILE *fin;
static int rdi() { int v; if (fread(&v, 4, 1, fin) != 1) { fprintf(stderr, "short read\n"); exit(1); } return v; }
template <class T> static std::vector<T> rdv() { int n = rdi(); std::vector<T> v(n); if (n && fread(v.data(), sizeof(T), n, fin) != (size_t)n) { fprintf(stderr, "short read\n"); exit(1); } return v; }
struct HostRoom { std::vector<float> TF, CLF, PF, RF; std::vector<int> TI, CLI, CELLS, PI, PC, GR; };
static HostRoom read_room() { HostRoom r; r.TF = rdv<float>(); r.TI = rdv<int>(); r.CLI = rdv<int>(); r.CLF = rdv<float>(); r.CELLS = rdv<int>(); r.PF = rdv<float>(); r.PI = rdv<int>(); r.PC = rdv<int>(); r.GR = rdv<int>(); r.RF = rdv<float>(); return r; }
#ifdef __CUDACC__
template <class T> static T *up(const std::vector<T> &v) { T *p; size_t n = v.size() ? v.size() : 1; CK(cudaMalloc(&p, n * sizeof(T))); if (v.size()) CK(cudaMemcpy(p, v.data(), v.size() * sizeof(T), cudaMemcpyHostToDevice)); return p; }
#endif

#define BAD_DTOR_ (3.141592654 / 180.0)
#ifdef SW_NTSC
#define X_DT ((float)(2 * (1.0 / 60)))   // NTSC: 2 VI per update at 60 Hz, as bkmove dtOf(2)
#else
#define X_DT 0.04f
#endif
#define X_SDT ((float)(X_DT / 0.0333333))
#define X_ACCEL 0.15f
#define X_CAMX 0.0f
#define X_CAMY -500.0f
#ifdef SW_NTSC
#define X_CAMZ0 0xc445db9cu   // NTSC: settled rail camera z under the flat roof (native US 1.0 dump 2026-11-01)
#else
#define X_CAMZ0 0xc42d8d94u
#endif
typedef struct { float S[3], vel[3], yawI, tspeed, cam, camr, pyaw, B[3], camz, camu4, camt; int state, tick, grounded, hold; Tracker tr; World w; } SW;

static HD float x_normax(int in, int mn, int mx) { float unit = 1 / 80.f; if (in > 0) { in = in > mx ? mx : in < mn ? mn : in; in = ((in - mn) * 80) / (mx - mn); } else if (in < 0) { in = in < -mx ? -mx : in > -mn ? -mn : in; in = ((in + mn) * 80) / (mx - mn); } return unit * in; }
// Claude 2026-11-08 (fast): same arithmetic without the recursion (a recursive device function forces a dynamic stack)
static HD float x_norm(float a) { if (a < 0.0) { float b = -a; if (b >= 360.0) b -= 360.0 * (int)(b / 360.0); a = 360.0 - b; } if (a >= 360.0) a -= 360.0 * (int)(a / 360.0); return a; }
static HD float x_dd(float a, float b) { float d = a - b; while (d > 180) d -= 360; while (d <= -180) d += 360; return d; }
static HD float x_mapf(float val, float in_min, float in_max, float out_min, float out_max) { float r;
  if (in_max != in_min) { if (out_min < out_max) { r = (((val - in_min) / (in_max - in_min)) * (out_max - out_min)) + out_min; if (r > out_max) return out_max; if (r < out_min) return out_min; }
    else { r = (((val - in_min) / (in_max - in_min)) * (out_max - out_min)) + out_min; if (r < out_max) return out_max; if (r > out_min) return out_min; } return r; } return out_max; }
static HD void x_hv(const unsigned short *A, float x1, float y1, float z1, float x2, float y2, float z2, float *o1, float *o2) {
  float dx = x2 - x1, dy = y2 - y1, dz = z2 - z1; float ft2 = dx * dx + dz * dz; float h = sqrtf(ft2);
  if (h > 0.01) { *o2 = ml_acosf(A, dx / h); if (dz < 0) *o2 = 180 - *o2; if (dx < 0) *o2 = 360 - *o2; } else *o2 = 0;
  float dist = sqrtf(dy * dy + ft2); if (dist > 0.01) { *o1 = ml_acosf(A, dy / dist); if (h < 0) *o1 = 180 - *o1; if (dy < 0) *o1 = 360 - *o1; } else *o1 = 0; }

// ---- exact rail camera (ncDynamicCam12, PAL MAP 0x76 tunnel rail: struct56s with 4 points, RDRAM 0x128D30, dumped 2026-11-02).
// x->camt = D_8037DBE0.unk8 (spline parameter, RAM 0x37E5B8), x->camu4 = unk4 (0x37E5B4). camt < 0 = old straight-rail model.
#ifdef __CUDACC__
__constant__ float RAILP[4][3] = { {0.0f, -500.0f, 655.0f}, {0.0f, -500.0f, -698.0f}, {0.0f, -500.0f, -1417.0f}, {0.0f, -500.0f, -2185.0f} };
#endif
static HD const float (*railp())[3] {
#ifdef __CUDA_ARCH__
  return RAILP;
#else
  static const float P[4][3] = { {0.0f, -500.0f, 655.0f}, {0.0f, -500.0f, -698.0f}, {0.0f, -500.0f, -1417.0f}, {0.0f, -500.0f, -2185.0f} }; return P;
#endif
}
// func_80340BE4(x, 4, 3, 3, pts, dst): Catmull-Rom, double coefficients stored to float, single-precision Horner, double final add
static HD float r_z_ref(float x) {
  const float (*P)[3] = railp(); const int length = 4; int a3; float f3, f1, f2;
  float cx = x < 0.0f ? 0.0f : (1.0f < x ? 1.0f : x); float temp = cx * (float)(length - 1); a3 = (int)temp; if (a3 > length - 1) a3 = length - 1; x = temp - (float)a3;
  if (a3 == 0) { { const int i = 2; const float *p0 = P[0], *p1 = P[1], *p2 = P[2];
      f3 = (float)(-0.5 * p0[i] + 1.5 * p0[i] + -1.5 * p1[i] + 0.5 * p2[i]); f1 = (float)(1.0 * p0[i] + -2.5 * p0[i] + 2.0 * p1[i] + -0.5 * p2[i]); f2 = (float)(-0.5 * p0[i] + 0.0 * p0[i] + 0.5 * p1[i] + 0.0 * p2[i]);
      float h = f3 * x; h = h + f1; h = h * x; h = h + f2; h = h * x; return (float)(1.0 * p0[i] + (double)h); } }
  a3--;
  if (a3 == length - 2) { return P[length - 1][2]; }
  if (a3 == length - 3) { { const int i = 2; const float *p0 = P[a3], *p1 = P[a3 + 1], *t0 = P[a3 + 2];
      f3 = (float)(-0.5 * p0[i] + 1.5 * p1[i] + -1.5 * t0[i] + 0.5 * t0[i]); f1 = (float)(1.0 * p0[i] + -2.5 * p1[i] + 2.0 * t0[i] + -0.5 * t0[i]); f2 = (float)(-0.5 * p0[i] + 0.0 * p1[i] + 0.5 * t0[i] + 0.0 * t0[i]);
      float h = f3 * x; h = h + f1; h = h * x; h = h + f2; h = h * x; return (float)(1.0 * p1[i] + (double)h); } }
  { const int i = 2; const float *p0 = P[a3], *p1 = P[a3 + 1], *t0 = P[a3 + 2], *p3 = P[a3 + 3];
    f3 = (float)(-0.5 * p0[i] + 1.5 * p1[i] + -1.5 * t0[i] + 0.5 * p3[i]); f1 = (float)(1.0 * p0[i] + -2.5 * p1[i] + 2.0 * t0[i] + -0.5 * p3[i]); f2 = (float)(-0.5 * p0[i] + 0.0 * p1[i] + 0.5 * t0[i] + 0.0 * p3[i]);
    float h = f3 * x; h = h + f1; h = h * x; h = h + f2; h = h * x; return (float)(1.0 * p1[i] + (double)h); }
}
// Claude 2026-11-19 (v3): r_z with the three per-segment coefficient sets (f3, f1, f2, base point) taken from a table filled once at
// start-up with the very same double expressions as r_z_ref, so each call is only the float Horner steps and the final double add.
// main() checks r_z == r_z_ref bit for bit over 0..1 before anything runs.
#ifdef __CUDACC__
__constant__ float RZC[3][4];
#endif
static float hRZC[3][4];
static void rz_table_init() {
  const float (*P)[3] = railp(); const int i = 2;
  { const float *p0 = P[0], *p1 = P[1], *p2 = P[2];
    hRZC[0][0] = (float)(-0.5 * p0[i] + 1.5 * p0[i] + -1.5 * p1[i] + 0.5 * p2[i]); hRZC[0][1] = (float)(1.0 * p0[i] + -2.5 * p0[i] + 2.0 * p1[i] + -0.5 * p2[i]); hRZC[0][2] = (float)(-0.5 * p0[i] + 0.0 * p0[i] + 0.5 * p1[i] + 0.0 * p2[i]); hRZC[0][3] = p0[i]; }
  { const float *p0 = P[0], *p1 = P[1], *t0 = P[2], *p3 = P[3];
    hRZC[1][0] = (float)(-0.5 * p0[i] + 1.5 * p1[i] + -1.5 * t0[i] + 0.5 * p3[i]); hRZC[1][1] = (float)(1.0 * p0[i] + -2.5 * p1[i] + 2.0 * t0[i] + -0.5 * p3[i]); hRZC[1][2] = (float)(-0.5 * p0[i] + 0.0 * p1[i] + 0.5 * t0[i] + 0.0 * p3[i]); hRZC[1][3] = p1[i]; }
  { const float *p0 = P[1], *p1 = P[2], *t0 = P[3];
    hRZC[2][0] = (float)(-0.5 * p0[i] + 1.5 * p1[i] + -1.5 * t0[i] + 0.5 * t0[i]); hRZC[2][1] = (float)(1.0 * p0[i] + -2.5 * p1[i] + 2.0 * t0[i] + -0.5 * t0[i]); hRZC[2][2] = (float)(-0.5 * p0[i] + 0.0 * p1[i] + 0.5 * t0[i] + 0.0 * t0[i]); hRZC[2][3] = p1[i]; }
#ifdef __CUDACC__
  cudaMemcpyToSymbol(RZC, hRZC, sizeof hRZC);
#endif
}
static HD float r_z(float x) {
#ifdef __CUDA_ARCH__
  const float (*C)[4] = RZC;
#else
  const float (*C)[4] = hRZC;
#endif
  const int length = 4; float cx = x < 0.0f ? 0.0f : (1.0f < x ? 1.0f : x); float temp = cx * (float)(length - 1); int a3 = (int)temp; if (a3 > length - 1) a3 = length - 1; if (a3 < 0) a3 = 0; x = temp - (float)a3;
  if (a3 == length - 1) return -2185.0f;
  const float *c = C[a3]; float h = c[0] * x; h = h + c[1]; h = h * x; h = h + c[2]; h = h * x; return (float)(1.0 * c[3] + (double)h);
}
// Claude 2026-11-08 (fast): r_eval = (0, -500, r_z) exactly (all four rail points have x 0, y -500)
static HD void r_eval(float x, float d[3]) { d[0] = 0.0f; d[1] = -500.0f; d[2] = r_z(x); }
static HD void r_eval_generic(float x, float d[3]) {
  const float (*P)[3] = railp(); const int length = 4; int a3; float f3, f1, f2;
  float cx = x < 0.0f ? 0.0f : (1.0f < x ? 1.0f : x); float temp = cx * (float)(length - 1); a3 = (int)temp; if (a3 > length - 1) a3 = length - 1; x = temp - (float)a3;
  if (a3 == 0) { for (int i = 0; i < 3; i++) { const float *p0 = P[0], *p1 = P[1], *p2 = P[2];
      f3 = (float)(-0.5 * p0[i] + 1.5 * p0[i] + -1.5 * p1[i] + 0.5 * p2[i]); f1 = (float)(1.0 * p0[i] + -2.5 * p0[i] + 2.0 * p1[i] + -0.5 * p2[i]); f2 = (float)(-0.5 * p0[i] + 0.0 * p0[i] + 0.5 * p1[i] + 0.0 * p2[i]);
      float h = f3 * x; h = h + f1; h = h * x; h = h + f2; h = h * x; d[i] = (float)(1.0 * p0[i] + (double)h); } return; }
  a3--;
  if (a3 == length - 2) { for (int i = 0; i < 3; i++) d[i] = P[length - 1][i]; return; }
  if (a3 == length - 3) { for (int i = 0; i < 3; i++) { const float *p0 = P[a3], *p1 = P[a3 + 1], *t0 = P[a3 + 2];
      f3 = (float)(-0.5 * p0[i] + 1.5 * p1[i] + -1.5 * t0[i] + 0.5 * t0[i]); f1 = (float)(1.0 * p0[i] + -2.5 * p1[i] + 2.0 * t0[i] + -0.5 * t0[i]); f2 = (float)(-0.5 * p0[i] + 0.0 * p1[i] + 0.5 * t0[i] + 0.0 * t0[i]);
      float h = f3 * x; h = h + f1; h = h * x; h = h + f2; h = h * x; d[i] = (float)(1.0 * p1[i] + (double)h); } return; }
  for (int i = 0; i < 3; i++) { const float *p0 = P[a3], *p1 = P[a3 + 1], *t0 = P[a3 + 2], *p3 = P[a3 + 3];
    f3 = (float)(-0.5 * p0[i] + 1.5 * p1[i] + -1.5 * t0[i] + 0.5 * p3[i]); f1 = (float)(1.0 * p0[i] + -2.5 * p1[i] + 2.0 * t0[i] + -0.5 * p3[i]); f2 = (float)(-0.5 * p0[i] + 0.0 * p1[i] + 0.5 * t0[i] + 0.0 * p3[i]);
    float h = f3 * x; h = h + f1; h = h * x; h = h + f2; h = h * x; d[i] = (float)(1.0 * p1[i] + (double)h); }
}
static HD float r_len(const float a[3], const float b[3]) { float v = a[0] - b[0], dy = a[1] - b[1], dz = a[2] - b[2]; v = v * v + dy * dy + dz * dz; return v != 0 ? sqrtf(v) : 0.0f; } // ml_vec3f_length
static HD float r_dist(const float a[3], const float b[3]) { float d0 = a[0] - b[0], d1 = a[1] - b[1], d2 = a[2] - b[2]; return sqrtf(d0 * d0 + d1 * d1 + d2 * d2); } // ml_vec3f_distance
// func_80323A48 (arg4 = 1.0: no loop point): move from t by arc length arg3
static HD float r_move(float arg2, float arg3) {
  float spF4[3], spDC[3]; double spB8, var_f22, var_f24, var_f26 = 0.0, var_f28 = 0.01; int sp94;
  if (arg3 == 0.0f) return arg2;
  if (arg3 < 0.0f) { arg3 = -arg3; var_f28 = -var_f28; }
  spB8 = (double)arg2; r_eval((float)spB8, spF4);
  do {
    var_f24 = spB8 + var_f28;
    if (var_f28 > 0.0) { if (var_f24 >= 1.0) { var_f24 = 1.0; r_eval(1.0f, spDC); var_f22 = var_f26 + r_len(spF4, spDC); } else { r_eval((float)var_f24, spDC); var_f22 = var_f26 + r_len(spF4, spDC); } }
    else { if (var_f24 < 0.0) { var_f24 = 0; r_eval((float)var_f24, spDC); var_f22 = var_f26 + r_len(spF4, spDC); } else { r_eval((float)var_f24, spDC); var_f22 = var_f26 + r_len(spF4, spDC); } }
    float ad = (float)(arg3 - var_f22); if (ad < 0) ad = -ad; sp94 = ad < 0.1;
    if ((var_f22 < arg3) || sp94) { var_f26 = var_f22; spB8 = var_f24; spF4[0] = spDC[0]; spF4[1] = spDC[1]; spF4[2] = spDC[2];
      if (var_f28 > 0.0) { if (spB8 == 1.0) break; } else if (spB8 == 0.0) break; }
    else var_f28 *= 0.5;
    float aq = (float)var_f28; if (aq < 0) aq = -aq; if (!(!sp94 && (1e-7 < aq))) break;
  } while (1);
  return (float)spB8;
}
// func_8032429C (fast: |p - rail(t)|^2 = (px^2 + (py+500)^2) + (pz - z(t))^2 in the same float order; the first 0..1 / 0.01 scan
// reads its 101 rail z values from a table filled once with r_z)
#ifdef __CUDACC__
__constant__ float SCT[128], SCZ[128]; __constant__ int SCN, SCMONO;
#endif
static float hSCT[128], hSCZ[128]; static int hSCN = 0, hSCMONO = 0;
static void scan_table_init() { float f20 = 0.0f; int n = 0; for (;;) { hSCT[n] = f20; hSCZ[n] = r_z(f20); n++; if (f20 == 1.0f) break; f20 += 0.01f; if (f20 > 1.0f) f20 = 1.0f; } hSCN = n;
  hSCMONO = getenv("SW_NOMONO") ? 0 : 1; for (int j = 1; j < n; j++) if (!(hSCZ[j] < hSCZ[j - 1])) hSCMONO = 0;
#ifdef __CUDACC__
  cudaMemcpyToSymbol(SCT, hSCT, sizeof hSCT); cudaMemcpyToSymbol(SCZ, hSCZ, sizeof hSCZ); cudaMemcpyToSymbol(SCN, &hSCN, sizeof hSCN); cudaMemcpyToSymbol(SCMONO, &hSCMONO, sizeof hSCMONO);
#endif
}
static HD float r_scan(const float p[3], float mn, float mx, float step) {
  mn = 0.0f > mn ? 0.0f : mn; mx = 1.0f < mx ? 1.0f : mx; float f24 = 1e+8f, f28 = mn, f20 = mn;
  float a = p[0] - 0.0f, b = p[1] - -500.0f; float ab = a * a + b * b;
  if (mn == 0.0f && mx == 1.0f && step == 0.01f) {
#ifdef __CUDA_ARCH__
    const float *T = SCT, *Z = SCZ; const int N = SCN, MONO = SCMONO;
#else
    const float *T = hSCT, *Z = hSCZ; const int N = hSCN, MONO = hSCMONO;
#endif
    // Claude 2026-11-19 (v3): the table z values fall strictly with j (checked at start-up, else MONO = 0 and the full scan runs), so
    // c = p.z - Z[j] rises with j and ab + c*c (float, rounding is monotone) falls up to the sign change of c and rises after it. The
    // full scan's answer (first j with the smallest value) is therefore the first of the two entries around the sign change, or an
    // entry further left only when it ties exactly: start at the leftmost tied entry and run the same strict-< loop over that range.
    int j0 = 0, j1 = N - 1;
    if (MONO) { int lo = 0, hi = N; while (lo < hi) { int m = (lo + hi) >> 1; if (Z[m] > p[2]) lo = m + 1; else hi = m; }   // lo = number of entries with Z > p.z
      j1 = lo < N ? lo : N - 1; j0 = lo > 0 ? lo - 1 : 0;
      { float c0 = p[2] - Z[j0]; float g0 = ab + c0 * c0; while (j0 > 0) { float c = p[2] - Z[j0 - 1]; float g = ab + c * c; if (g == g0) j0--; else break; } } }
    for (int j = j0; j <= j1; j++) { float c = p[2] - Z[j]; float f2 = ab + c * c; if (f2 < f24) { f24 = f2; f28 = T[j]; } }
    return f28; }
  for (;;) { float c = p[2] - r_z(f20); float f2 = ab + c * c; if (f2 < f24) { f24 = f2; f28 = f20; }
    if (f20 == mx) break; f20 += step; if (f20 > mx) f20 = mx; }
  return f28; }
static float r_scan_ref(const float p[3], float mn, float mx, float step) {
  mn = 0.0f > mn ? 0.0f : mn; mx = 1.0f < mx ? 1.0f : mx; float f24 = 1e+8f, f28 = mn, f20 = mn;
  float a = p[0] - 0.0f, b = p[1] - -500.0f; float ab = a * a + b * b;
  if (mn == 0.0f && mx == 1.0f && step == 0.01f) {
const float *T = hSCT, *Z = hSCZ; const int N = hSCN;
    for (int j = 0; j < N; j++) { float c = p[2] - Z[j]; float f2 = ab + c * c; if (f2 < f24) { f24 = f2; f28 = T[j]; } }
    return f28; }
  for (;;) { float c = p[2] - r_z(f20); float f2 = ab + c * c; if (f2 < f24) { f24 = f2; f28 = f20; }
    if (f20 == mx) break; f20 += step; if (f20 > mx) f20 = mx; }
  return f28; }
// func_803243D0 (no exact control-point match in practice)
static HD float r_closest(const float p[3]) {
  float s = 0.01f; float t = r_scan(p, 0.0f, 1.0f, s);
  for (int i = 0; i < 5; i++) { float lo = t - s, hi = t + s; s = (float)((s / 10.0) * 2); t = r_scan(p, lo, hi, s); }
  float a[3], b[3]; r_eval(t, a); r_eval(1.0f, b);
  float da = (p[0]-a[0])*(p[0]-a[0]) + (p[1]-a[1])*(p[1]-a[1]) + (p[2]-a[2])*(p[2]-a[2]); float db = (p[0]-b[0])*(p[0]-b[0]) + (p[1]-b[1])*(p[1]-b[1]) + (p[2]-b[2])*(p[2]-b[2]);
  return da < db ? t : 1.0f; }
// func_80323540 -> func_803232AC (arc length a..b in 15 steps)
static HD float r_arc(float a, float b) {
  float st = (b - a) / 15.0f; float sp6C[3], sp60[3]; float f22 = 0.0f;
  if ((b - a) < 1e-6) return 0.0f;
  float f20 = a; r_eval(f20, sp6C);
  while (f20 + st < b) { f20 += st; r_eval(f20, sp60); f22 += r_len(sp6C, sp60); sp6C[0] = sp60[0]; sp6C[1] = sp60[1]; sp6C[2] = sp60[2]; }
  r_eval(b, sp60); f22 += r_len(sp6C, sp60); return f22; }
// func_802C11C8 + position: one rail update; target = (Px+B0, Py+60, Pz+B2)
static HD void r_update(SW *x) {
  float tg[3] = { x->S[0] + x->B[0], x->S[1] + 60.0f, x->S[2] + x->B[2] };
  float cp[3]; r_eval(x->camt, cp);
  float t = r_closest(tg), sp30;
  if (t == 0.0f || t == 1.0f) { sp30 = 0.0f; /* end-of-rail branch not needed inside the tunnel */ }
  else sp30 = (t < x->camt) ? r_arc(t, x->camt) : r_arc(x->camt, t);
  float t40 = r_move(x->camt, X_DT * 1000.0f), t3c = r_move(x->camt, X_DT * -1000.0f);
  float p64[3], p58[3]; r_eval(t40, p64); r_eval(t3c, p58);
  float sp48 = r_dist(tg, p64), sp44 = r_dist(tg, p58); float dd = sp48 - sp44; if (dd < 0) dd = -dd;
  if (dd > 3.0f) {
    float sp34 = (sp48 < sp44) ? 1.0f : -1.0f, sp38 = 0.0f;
    if (550.0f < sp30) sp38 = x_mapf(sp30, 550.0f, 650.0f, 0.0f, 1500.0f) * sp34; else if (sp30 < 500.0f) sp38 = x_mapf(sp30, 400.0f, 500.0f, 1500.0f, 0.0f) * -sp34;
    float a28 = x->camu4 < 0 ? -x->camu4 : x->camu4, a38 = sp38 < 0 ? -sp38 : sp38;
    if (a28 < a38) x->camu4 = (float)(x->camu4 + (sp38 - x->camu4) * 0.08); else x->camu4 = sp38;
    x->camt = r_move(x->camt, X_DT * x->camu4);
  }
  r_eval(x->camt, cp); x->camz = cp[2];
}
static HD void x_camupdate(const unsigned short *A, SW *x) {
  float dxp = x->S[0] - X_CAMX, dzp = x->S[2] - x->camz;
  float sp48 = x_mapf(absf((float)(x_norm(x->cam - x->pyaw) - 180.0)), 0.0f, 180.0f, 80.0f, 200.0f);
  float m = x_mapf(sqrtf(dxp * dxp + dzp * dzp), 300.0f, 450.0f, 0.0f, sp48);
  float yr = (float)(x->pyaw * BAD_DTOR_); float tmp = 0 * lib_sinf(0) + lib_cosf(0) * m; float A0 = tmp * lib_sinf(yr) + lib_cosf(yr) * 0, A2 = tmp * lib_cosf(yr) - lib_sinf(yr) * 0;
  float d0 = A0 - x->B[0], d2 = A2 - x->B[2]; d0 *= 0.08f; d2 *= 0.08f; x->B[0] += d0; x->B[2] += d2;
  if (x->camt >= 0.0f) { r_update(x); } else {
  float tz = x->S[2] + x->B[2];
  float sp30 = absf(tz - x->camz); float sp34 = (tz < x->camz) ? 1.0f : -1.0f; float sp38 = 0.0f;
  if (550.0f < sp30) sp38 = x_mapf(sp30, 550.0f, 650.0f, 0.0f, 1500.0f) * sp34; else if (sp30 < 500.0f) sp38 = x_mapf(sp30, 400.0f, 500.0f, 1500.0f, 0.0f) * -sp34;
  if (absf(x->camu4) < absf(sp38)) x->camu4 = (float)(x->camu4 + (sp38 - x->camu4) * 0.08); else x->camu4 = sp38;
  x->camz -= X_DT * x->camu4;
  }
  float t0, t1; x_hv(A, x->S[0], x->S[1] + 60.0f, x->S[2], X_CAMX, X_CAMY, x->camz, &t0, &t1);
  float d1 = x_dd(t1, x->cam); float s1 = d1 * X_DT * 5.0f; float q1 = s1 - x->camr; q1 = (float)(10.0f * (0.0333 * q1)); float R1 = x->camr + q1; float c1 = x->cam;
  if (absf(d1) < absf(R1) && R1 * d1 > 0.0f) { R1 = 0; c1 = t1; }
  x->camr = R1; x->cam = x_norm(c1 + R1);
}
static HD void x_yawupdate(SW *x) {
  float mx = 500.0f * X_DT; float dy = x->yawI - x->pyaw; if (180.0f < absf(dy)) dy += (dy < 0.0f) ? 360.0 : -360.0;
  float v = dy * 5.0f * X_DT; if (v < 0) { if (v < -mx) v = -mx; if (v > -0.1f) v = -0.1f; } else { if (v < 0.1f) v = 0.1f; if (v > mx) v = mx; }
  x->pyaw = (absf(v) <= absf(dy)) ? x->pyaw + v : x->yawI;
  if (x->pyaw < 360.0) { if (x->pyaw < 0.0) x->pyaw += 360.0; } else x->pyaw -= 360.0;
}
static HD void x_start(SW *x, float px, float py, float pz, float vy, int par) {
  memset(x, 0, sizeof *x); x->S[0] = px; x->S[1] = py; x->S[2] = pz; x->vel[1] = vy; union { unsigned u; float f; } c; c.u = X_CAMZ0; x->camz = c.f; x->camt = -1.0f;
  // tracker as the exact model's tracker_init_water: water -50, floor -700, deep-water mode 4
  tracker_init(&x->tr, x->S); x->tr.norm[1] = 1; x->tr.posX = -700.0f; x->tr.posY = -50.0f; x->tr.posZ = 56; x->tr.mode = 4; x->tr.unk59 = 1; x->tr.unk58 = 1; x->tr.unk5C = 1;
  VCP(x->tr.unk1C, x->S); VCP(x->tr.unk28, x->S); x->tr.has28 = 1; x->tick = par; x->w.has_stored = 0;
}
// one game update; returns 1 when the feet end above -98
static HD int x_step(RA, const unsigned short *A, SW *x, int sx, int sy) {
  float fx = x_normax(sx, 7, 59), fy = x_normax(sy, 7, 61); float sd = sqrtf(fx * fx + fy * fy), sang = 0;
  if (sd != 0.0f) { sang = ml_acosf(A, fy / sd); if (fx < 0.0f) sang = (float)(180.0f - sang); if (fy < 0.0f) sang = (float)(360.0f - sang); } if (sd > 1.0) sd = 1.0f;
  int zone; float zpos; if (sd <= 0.03f) { zone = 0; zpos = 0; } else { zone = 1; zpos = (sd - 0.03f) / (1.0f - 0.03f); }
  if (x->state == 0) { if (zone == 1) x->state = 1; } else { x->tspeed = zone == 0 ? 0.0f : zpos * (300.0f - 30.0f) + 30.0f; if (zone == 0) x->state = 2; }
  float tmp = 0 * lib_sinf(0) + lib_cosf(0) * x->tspeed; float v2 = (float)(x->yawI * BAD_DTOR_);
  float sp60[3] = { tmp * lib_sinf(v2) + lib_cosf(v2) * 0, 0, tmp * lib_cosf(v2) - lib_sinf(v2) * 0 };
  if (x->grounded) { float *n = x->tr.norm, u[3]; float l2 = sp60[0] * sp60[0] + sp60[1] * sp60[1] + sp60[2] * sp60[2];
    if (l2 != 0) { float inv = (float)(1.0 / sqrtf(l2)); u[0] = sp60[0] * inv; u[1] = sp60[1] * inv; u[2] = sp60[2] * inv; } else { u[0] = sp60[0]; u[1] = sp60[1]; u[2] = sp60[2]; }
    float dot = u[0] * n[0] + u[1] * n[1] + u[2] * n[2];
    if (dot != 0.0f) { float sc; if (dot < 0) { float sp40 = (float)(dot * 0.5); sc = (float)(1.0 + sp40); } else { float sp40 = (float)(dot * 0.2); sc = (float)(sp40 + 1.0); } sp60[0] *= sc; sp60[1] *= sc; sp60[2] *= sc; } }
  float a[3], b[3]; for (int i = 0; i < 3; i++) { a[i] = sp60[i] * X_ACCEL; b[i] = (i == 1 ? 0.0f : x->vel[i]) * X_ACCEL; a[i] = a[i] - b[i]; a[i] = a[i] * X_SDT; }
  x->vel[0] += a[0]; x->vel[1] += a[1]; x->vel[2] += a[2];
  float d[3] = { x->vel[0], 0.0f, x->vel[2] };
  if (absf(x->vel[0]) < 0.0001) x->vel[0] = 0; if (absf(x->vel[2]) < 0.0001) x->vel[2] = 0;
  x->vel[1] = x->vel[1] + X_DT * 100.0f; if (x->vel[1] < 133.33f) x->vel[1] = 133.33f;
  d[1] = d[1] + x->vel[1]; float E[3]; for (int i = 0; i < 3; i++) { d[i] = d[i] * X_DT; E[i] = x->S[i] + d[i]; }
  if (x->state == 1 && sd != 0.0f) x->yawI = x_norm((float)((x->cam + sang) + 90.0));
  x_yawupdate(x);
  float d238[3]; vsub(d238, E, x->S);
  if (x->tr.unk59 && E[1] > x->tr.posY - 70.0f) { E[1] = x->tr.posY - 70.0f; x->vel[1] = 1.0f; }
  x->tr.timer_odd = x->tick & 1; x->tick++;
  Pred r; predict_hrd(RP, A, &x->w, x->S, E, x->grounded, x->hold, &x->tr, &r, 80.0f, 35.0f, d238);
  x->S[0] = r.result[0]; x->S[1] = r.result[1]; x->S[2] = r.result[2]; x->grounded = r.grounded; x->hold = r.hold_counter_after;
  if (x->state == 2) x->state = 0;
  x_camupdate(A, x);
  return x->S[1] > -98.0f;
}
static HD int launched(RA, const unsigned short *A, SW *x, int sx, int sy, int maxs) {
  for (int s = 0; s < maxs; s++) { if (x_step(RP, A, x, sx, sy)) return x->vel[1] > 2000; if (x->vel[1] < 2.0f) return 0; } return 0; }
// arrival: charge neutral to vt, creep to the slide; saves NK states (slide + k)
// SW_FULL mode (FS != 0): arrival line = "state_index W 0 0"; start from full state FS[17*idx] (as SW_TAS: x y z vx vy vz yawI cam tspeed
// pyaw B0 B2 camz camu4 camr state par), then exactly W neutral updates of charge (instead of charging to vt).
static HD int arrive(RA, const unsigned short *A, const float *AR, const float *FS, int i, int cx, int cy, int NK, SW *ks, float *slvy, int *slpar) {
  SW x;
  if (FS) { const float *v = FS + 17 * (int)AR[4 * i]; x_start(&x, v[0], v[1], v[2], v[4], (int)v[16]); x.vel[0] = v[3]; x.vel[2] = v[5]; x.yawI = v[6]; x.cam = v[7]; x.tspeed = v[8];
    x.pyaw = v[9]; x.B[0] = v[10]; x.B[2] = v[11]; if (v[12] >= 0.0f && v[12] <= 1.0f) { x.camt = v[12]; float cp[3]; r_eval(x.camt, cp); x.camz = cp[2]; } else x.camz = v[12]; x.camu4 = v[13]; x.camr = v[14]; x.state = (int)v[15];
    int W = (int)AR[4 * i + 1]; for (int n = 0; n < W; n++) if (x_step(RP, A, &x, 0, 0)) return 0; }
  else { x_start(&x, AR[4 * i], -445.0f, AR[4 * i + 1], 133.33f, (int)AR[4 * i + 2]); float vt = AR[4 * i + 3];
  for (int n = 0; x.vel[1] < vt && n < 6000; n++) if (x_step(RP, A, &x, 0, 0)) return 0; }
  if (x.S[2] > -1300) return 0;
  if (cx == 999) { *slvy = x.vel[1]; *slpar = x.tick & 1; for (int k = 0; k < NK; k++) { ks[k] = x; x_step(RP, A, &x, 0, 0); } return 1; } // hold mode: states at the push (+k neutral updates)
  int sl = 0; for (int s = 0; s < 3000; s++) { float zp = x.S[2]; if (x_step(RP, A, &x, cx, cy)) return 0; if (x.S[2] - zp > 1.0f && x.S[2] > -1340) { sl = 1; break; } }
  if (!sl) return 0; *slvy = x.vel[1]; *slpar = x.tick & 1;
  for (int k = 0; k < NK; k++) { ks[k] = x; x_step(RP, A, &x, cx, cy); }
  return 1;
}
// creep/slide part of arrive() for an already-charged state (same code as arrive()).
// Claude 2026-11-06 (opt): vmin/vmax = slide-VY window. VY only grows by +4 per update, so a creep whose VY passes vmax before the
// slide can never slide inside the window: stop it there. A slide below vmin gets no pull branches.
// Claude 2026-11-19 (v3): rs / ze report why a creep ended without a usable slide (2 = VY passed vmax before any slide, with the z it had
// reached; 1 = left the water; 3 = slid outside the VY window, ze = that slide VY; 5 = step limit; 7 = not under the roof). Same steps as before.
static HD int creep_from(RA, const unsigned short *A, SW x, int cx, int cy, int NK, SW *ks, float *slvy, int *slpar, float vmin = 0.0f, float vmax = 1e9f, int *rs = 0, float *ze = 0) {
  if (x.S[2] > -1300) { if (rs) *rs = 7; return 0; }
  if (cx == 999) { *slvy = x.vel[1]; *slpar = x.tick & 1; for (int k = 0; k < NK; k++) { ks[k] = x; x_step(RP, A, &x, 0, 0); } return 1; }
  int sl = 0; for (int s = 0; s < 3000; s++) { float zp = x.S[2]; if (x_step(RP, A, &x, cx, cy)) { if (rs) *rs = 1; return 0; } if (x.S[2] - zp > 1.0f && x.S[2] > -1340) { sl = 1; break; } if (x.vel[1] > vmax) { if (rs) { *rs = 2; *ze = x.S[2]; } return 0; } }
  if (!sl) { if (rs) *rs = 5; return 0; } if (x.vel[1] < vmin || x.vel[1] > vmax) { if (rs) { *rs = 3; *ze = x.vel[1]; } return 0; } *slvy = x.vel[1]; *slpar = x.tick & 1;
  for (int k = 0; k < NK; k++) { ks[k] = x; x_step(RP, A, &x, cx, cy); }
  return 1;
}
static HD void full_start(SW *x, const float *v) {
  x_start(x, v[0], v[1], v[2], v[4], (int)v[16]); x->vel[0] = v[3]; x->vel[2] = v[5]; x->yawI = v[6]; x->cam = v[7]; x->tspeed = v[8];
  x->pyaw = v[9]; x->B[0] = v[10]; x->B[2] = v[11]; if (v[12] >= 0.0f && v[12] <= 1.0f) { x->camt = v[12]; float cp[3]; r_eval(x->camt, cp); x->camz = cp[2]; } else x->camz = v[12]; x->camu4 = v[13]; x->camr = v[14]; x->state = (int)v[15];
}

// ================= Claude 2026-11-19 (v4): work-queue search over a group of setups =================
// One work item = (push index, arrival). Arrivals and stops of every setup (folder) of a group are numbered in one list.
//   one_charge: a stop's W = 0..WMAX neutral charge states (as before)
//   q_creep:    each thread takes items from a shared counter: creep from the charged state with the item's push stick; NK slide
//               states, slide VY / parity, end reason. Exactly creep_from(), one x_step per loop turn so the lanes of a warp stay together.
//   q_pull:     each thread takes (slid item, k, pull stick) branches from a shared counter: exactly launched(); a launch is appended to
//               the hit list with its exit position and exit VY
typedef struct { int t; float x, y, z, vy; } HitD;
static HD void one_charge(RA, const unsigned short *A, const float *FS, int n, int WMAX, SW *CS, unsigned char *DEAD) {
  SW x; full_start(&x, FS + 17 * n); int dead = 0;
  for (int w = 0; w <= WMAX; w++) { size_t o = (size_t)n * (WMAX + 1) + w; CS[o] = x; DEAD[o] = (unsigned char)dead; if (!dead && x_step(R_, A, &x, 0, 0)) dead = 1; }
}
static HD int q_fetch(int *NEXT, int n = 1) {
#ifdef __CUDA_ARCH__
  return atomicAdd(NEXT, n);
#else
  int v;
  #pragma omp atomic capture
  { v = *NEXT; *NEXT += n; }
  return v;
#endif
}
// WS = 1: warp-synchronous blocks. The 32 lanes of a warp take 32 consecutive items together and only take the next 32 when all of them
// are done, so a warp always works on neighbouring items (same push and stop, W one apart: nearly the same path through the code).
// WS = 0: every lane takes its next item on its own as soon as it is free.
#ifdef __CUDA_ARCH__
#define Q_LANE() ((int)(threadIdx.x & 31))
#define Q_ALL(p) __all_sync(0xffffffffu, (p))
#define Q_BCAST(v) __shfl_sync(0xffffffffu, (v), 0)
#define Q_BLOCK 32
#else
#define Q_LANE() 0
#define Q_ALL(p) (p)
#define Q_BCAST(v) (v)
#define Q_BLOCK 1
#endif
static HD void q_creep(RA, const unsigned short *A, const float *AR, const SW *CS, const unsigned char *DEAD, int WMAX, const int *IT, const int *CRD, int total, int NK,
                       SW *KS, int *FL, float *VY, int *PAR, int *RS, float *ZE, float vmin, float vmax, int wmin, int *NEXT, int WS) {
  SW x; int i = -1, phase = 0, s = 0, k = 0, sx = 0, sy = 0; const int lane = Q_LANE();
  for (;;) {
    int take = 0;
    if (WS) { if (Q_ALL(phase == 0)) { int base = 0; if (lane == 0) base = q_fetch(NEXT, Q_BLOCK); base = Q_BCAST(base); if (base >= total) break; i = base + lane; take = i < total; } }
    else if (phase == 0) { i = q_fetch(NEXT); if (i >= total) break; take = 1; }
    if (take) {
      int ci = IT[2 * i], a = IT[2 * i + 1]; RS[i] = 0; ZE[i] = 0.0f; VY[i] = 0.0f; PAR[i] = 0; FL[i] = 0;
      int W = (int)AR[4 * a + 1]; size_t o = (size_t)(int)AR[4 * a] * (WMAX + 1) + W;
      if (W < wmin) RS[i] = 6;
      else if (DEAD[o]) RS[i] = 4;
      else { x = CS[o];
        if (x.S[2] > -1300) RS[i] = 7;
        else { int cx = CRD[2 * ci], cy = CRD[2 * ci + 1];
          if (cx == 999) { VY[i] = x.vel[1]; PAR[i] = x.tick & 1; phase = 2; k = 0; sx = 0; sy = 0; }   // hold mode: states at the push (+k neutral updates)
          else { phase = 1; s = 0; sx = cx; sy = cy; } } }
    }
    if (phase == 0) continue;
    if (phase == 2) KS[(size_t)i * NK + k] = x;
    float zp = x.S[2]; int r = x_step(R_, A, &x, sx, sy);
    if (phase == 1) {
      if (r) { RS[i] = 1; phase = 0; }
      else if (x.S[2] - zp > 1.0f && x.S[2] > -1340) {
        if (x.vel[1] < vmin || x.vel[1] > vmax) { RS[i] = 3; ZE[i] = x.vel[1]; phase = 0; }
        else { VY[i] = x.vel[1]; PAR[i] = x.tick & 1; phase = 2; k = 0; } }
      else if (x.vel[1] > vmax) { RS[i] = 2; ZE[i] = x.S[2]; phase = 0; }
      else if (++s >= 3000) { RS[i] = 5; phase = 0; }
    } else if (++k >= NK) { FL[i] = 1; phase = 0; }
  }
}
// branch b of the queue -> (slid item q, slide state k, pull stick j). PO = order: 0 item, k, stick; 1 item, stick, k; 2 stick, item, k; 3 stick, k, item
static HD void q_pull(RA, const unsigned short *A, const SW *KS, const int *SL, int nsl, int NK, const int *ST, int ns, int maxs, HitD *HL, int *CNT, int *NEXT, int WS, int PO, int GAP) {
  SW x; int active = 0, s = 0, sx = 0, sy = 0, t = 0, b = 0; const int per = NK * ns, total = nsl * per; const int lane = Q_LANE();
  for (;;) {
    int take = 0;
    if (WS) { if (Q_ALL(!active)) { int base = 0; if (lane == 0) base = q_fetch(NEXT, Q_BLOCK); base = Q_BCAST(base); if (base >= total) break; b = base + lane; take = b < total; } }
    else if (!active) { b = q_fetch(NEXT); if (b >= total) break; take = 1; }
    if (take && maxs > 0) { int q, k, j;
      if (PO == 0) { q = b / per; k = (b % per) / ns; j = b % ns; }
      else if (PO == 1) { q = b / per; j = (b % per) / NK; k = b % NK; }
      else if (PO == 2) { j = b / (nsl * NK); q = (b % (nsl * NK)) / NK; k = b % NK; }
      else { j = b / (nsl * NK); k = (b % (nsl * NK)) / nsl; q = b % nsl; }
      int slot = SL[q]; x = KS[(size_t)slot * NK + k]; sx = ST[2 * j]; sy = ST[2 * j + 1]; t = slot * per + k * ns + j; s = 0; active = 1; }
    if (!active) continue;
    int r = s < GAP ? x_step(R_, A, &x, 0, 0) : x_step(R_, A, &x, sx, sy);   // SW_GAP: stick let go for the first GAP updates of the pull
    if (r) { if (x.vel[1] > 2000) { int idx = q_fetch(CNT); HitD h; h.t = t; h.x = x.S[0]; h.y = x.S[1]; h.z = x.S[2]; h.vy = x.vel[1]; HL[idx] = h; } active = 0; }
    else if (x.vel[1] < 2.0f) active = 0;
    else if (++s >= maxs) active = 0;
  }
}
#ifdef __CUDACC__
__global__ void k_charge(Room R_, const unsigned short *A, const float *FS, int nst, int WMAX, SW *CS, unsigned char *DEAD) {
  int n = blockIdx.x * blockDim.x + threadIdx.x; if (n >= nst) return; one_charge(R_, A, FS, n, WMAX, CS, DEAD); }
__global__ void k_creep_q(Room R_, const unsigned short *A, const float *AR, const SW *CS, const unsigned char *DEAD, int WMAX, const int *IT, const int *CRD, int total, int NK,
                          SW *KS, int *FL, float *VY, int *PAR, int *RS, float *ZE, float vmin, float vmax, int wmin, int *NEXT, int WS) {
  q_creep(R_, A, AR, CS, DEAD, WMAX, IT, CRD, total, NK, KS, FL, VY, PAR, RS, ZE, vmin, vmax, wmin, NEXT, WS); }
__global__ void k_pull_q(Room R_, const unsigned short *A, const SW *KS, const int *SL, int nsl, int NK, const int *ST, int ns, int maxs, HitD *HL, int *CNT, int *NEXT, int WS, int PO, int GAP) {
  q_pull(R_, A, KS, SL, nsl, NK, ST, ns, maxs, HL, CNT, NEXT, WS, PO, GAP); }
template <class T> static T *dalloc(size_t n) { T *p; CK(cudaMalloc(&p, (n ? n : 1) * sizeof(T))); return p; }
template <class T> static void dput(T *d, const T *h, size_t n) { if (n) CK(cudaMemcpy(d, h, n * sizeof(T), cudaMemcpyHostToDevice)); }
template <class T> static void dget(T *h, const T *d, size_t n) { if (n) CK(cudaMemcpy(h, d, n * sizeof(T), cudaMemcpyDeviceToHost)); }
static void dfree(void *p) { cudaFree(p); }
#else
template <class T> static T *dalloc(size_t n) { return (T *)malloc((n ? n : 1) * sizeof(T)); }
template <class T> static void dput(T *d, const T *h, size_t n) { if (n) memcpy(d, h, n * sizeof(T)); }
template <class T> static void dget(T *h, const T *d, size_t n) { if (n) memcpy(h, d, n * sizeof(T)); }
static void dfree(void *p) { free(p); }
#endif
#ifdef _WIN32
#include <direct.h>
#define sw_chdir _chdir
#else
#include <unistd.h>
#define sw_chdir chdir
#endif
static int envi(const char *n, int d) { return getenv(n) ? atoi(getenv(n)) : d; }
#define envi_ envi
static double now_s() { return std::chrono::duration<double>(std::chrono::steady_clock::now().time_since_epoch()).count(); }
struct HostHit { int a, c, par; float x, y, z, vy, svy; };
struct Acc { std::vector<long long> agg[2]; long long nsl, nany, npar[2]; std::vector<HostHit> hits; };
struct Gpu { Room R; const unsigned short *A; int ready; double t_init; };
static Gpu G;
static std::vector<unsigned short> g_acos; static HostRoom g_hr;
// Claude 2026-11-19 (v5): candidate lists of the main collision list (see struct Room). Built on the host from the room data.
static std::vector<int> g_loff, g_soff; static std::vector<unsigned short> g_lent, g_sent;
static void build_acc(Room &R, const HostRoom &hr) {
  R.acc = 0; R.LOFF = R.SOFF = 0; R.LENT = R.SENT = 0; if (getenv("SW_NOACC")) return;
  int cl = hr.GR[1]; const int *L = &hr.CLI[cl * 16]; int scale = L[12], K = envi_("SW_ACK", 20), RW = 2; if (scale <= 0 || scale % K) return;
  int tb = L[0], cb = L[2], nc = L[3], ys = L[10], zs = L[11]; int ncx = L[7] - L[4] + 1, ncy = L[8] - L[5] + 1, ncz = L[9] - L[6] + 1; if (ncx != ys || ncx * ncy != zs || ncx * ncy * ncz != nc) return;
  int C = scale / K, NR = K + 2 * RW, X0 = L[4] * scale, Z0 = L[6] * scale, EL = envi_("SW_ACEL", 20), ES = envi_("SW_ACES", 50); if (ES > RW * C - 1 || EL > RW * C - 1) return;
  g_loff.assign((size_t)nc * NR * NR + 1, 0); g_soff.assign((size_t)nc * NR * NR + 1, 0); g_lent.clear(); g_sent.clear();
  for (int z = 0; z < ncz; z++) for (int y = 0; y < ncy; y++) for (int x = 0; x < ncx; x++) { int c = zs * z + x + y * ys; int st = hr.CELLS[(cb + c) * 2], n = hr.CELLS[(cb + c) * 2 + 1]; if (n > 65535) { g_loff.clear(); return; }
    for (int rz = 0; rz < NR; rz++) for (int rx = 0; rx < NR; rx++) { size_t o = ((size_t)c * NR + rz) * NR + rx; int gx = x * K - RW + rx, gz = z * K - RW + rz;
      int lx0 = X0 + gx * C - EL, lx1 = X0 + (gx + 1) * C - 1 + EL, lz0 = Z0 + gz * C - EL, lz1 = Z0 + (gz + 1) * C - 1 + EL;
      float fx0 = (float)(X0 + gx * C - ES), fx1 = (float)(X0 + (gx + 1) * C + ES), fz0 = (float)(Z0 + gz * C - ES), fz1 = (float)(Z0 + (gz + 1) * C + ES);
      g_loff[o] = (int)g_lent.size(); g_soff[o] = (int)g_sent.size();
      for (int k = 0; k < n; k++) { int t = tb + st + k; const int *vi = &hr.TI[(size_t)t * 11]; const float *tf = &hr.TF[(size_t)t * 27];
        int ax0 = vi[0] < vi[3] ? vi[0] : vi[3]; if (vi[6] < ax0) ax0 = vi[6]; int ax1 = vi[0] > vi[3] ? vi[0] : vi[3]; if (vi[6] > ax1) ax1 = vi[6];
        int az0 = vi[2] < vi[5] ? vi[2] : vi[5]; if (vi[8] < az0) az0 = vi[8]; int az1 = vi[2] > vi[5] ? vi[2] : vi[5]; if (vi[8] > az1) az1 = vi[8];
        if (ax1 >= lx0 && ax0 <= lx1 && az1 >= lz0 && az0 <= lz1) g_lent.push_back((unsigned short)k);
        // float extents: keep unless tmax < lo or tmin > hi (NaN extents are kept)
        if (!(tf[24] < fx0) && !(tf[21] > fx1) && !(tf[26] < fz0) && !(tf[23] > fz1)) g_sent.push_back((unsigned short)k); } } }
  g_loff[(size_t)nc * NR * NR] = (int)g_lent.size(); g_soff[(size_t)nc * NR * NR] = (int)g_sent.size();
  R.acl = cl; R.ack = K; R.acrw = RW; R.acnr = NR; R.acc_c = C; R.acx0 = X0; R.acz0 = Z0; R.acel = EL; R.aces = ES;
#ifdef __CUDACC__
  R.LOFF = up(g_loff); R.SOFF = up(g_soff); R.LENT = up(g_lent); R.SENT = up(g_sent);
#else
  R.LOFF = g_loff.data(); R.SOFF = g_soff.data(); R.LENT = g_lent.data(); R.SENT = g_sent.data();
#endif
  R.acc = 1;
}
static int load_room(const char *path) {
  fin = fopen(path, "rb"); if (!fin || rdi() != 0x42504331) { fprintf(stderr, "bad room.bin\n"); return 1; }
  g_acos = rdv<unsigned short>(); g_hr = read_room(); fclose(fin); HostRoom &hr = g_hr;
#ifdef __CUDACC__
  CK(cudaDeviceSetLimit(cudaLimitStackSize, 32768));
  G.R.TF = up(hr.TF); G.R.TI = up(hr.TI); G.R.CLI = up(hr.CLI); G.R.CLF = up(hr.CLF); G.R.CELLS = up(hr.CELLS); G.R.PF = up(hr.PF); G.R.PI = up(hr.PI); G.R.PC = up(hr.PC); G.R.GR = up(hr.GR); G.R.RF = up(hr.RF); G.A = up(g_acos);
#else
  G.R.TF = hr.TF.data(); G.R.TI = hr.TI.data(); G.R.CLI = hr.CLI.data(); G.R.CLF = hr.CLF.data(); G.R.CELLS = hr.CELLS.data(); G.R.PF = hr.PF.data(); G.R.PI = hr.PI.data(); G.R.PC = hr.PC.data(); G.R.GR = hr.GR.data(); G.R.RF = hr.RF.data(); G.A = g_acos.data();
#endif
  build_acc(G.R, hr); G.ready = 1; return 0;
}
// one group of setups: the folders in dirs ("" = the current folder), each with the files named by argv. SW_FULL is required.
static int group_job(int argc, char **argv, const std::vector<std::string> &dirs) {
  double T0 = now_s(); int ND = (int)dirs.size();
  int maxs = envi("SW_MAXS", 150); int cx = argc > 6 ? atoi(argv[6]) : -70, cy = argc > 7 ? atoi(argv[7]) : -70, NK = argc > 8 ? atoi(argv[8]) : 20;
  if (!getenv("SW_FULL")) { fprintf(stderr, "SW_FULL is not set (this build only runs full-state searches)\n"); return 1; }
  std::vector<float> AR, FSv; std::vector<int> ST; std::vector<int> aoff(ND + 1, 0), soff(ND + 1, 0); std::vector<int> adir;
  for (int d = 0; d < ND; d++) { if (!dirs[d].empty() && sw_chdir(dirs[d].c_str())) { fprintf(stderr, "cannot enter %s\n", dirs[d].c_str()); return 3; }
    std::vector<float> fs; { FILE *f = fopen(getenv("SW_FULL"), "r"); float v; while (f && fscanf(f, "%f", &v) == 1) fs.push_back(v); if (f) fclose(f); }
    if (fs.empty() || fs.size() % 17) { fprintf(stderr, "%s: SW_FULL has %zu floats (need a multiple of 17)\n", dirs[d].c_str(), fs.size()); return 1; }
    int nst = (int)fs.size() / 17, so = soff[d]; FSv.insert(FSv.end(), fs.begin(), fs.end()); soff[d + 1] = so + nst;
    if (getenv("SW_WALL")) { int wall = atoi(getenv("SW_WALL")); for (int n = 0; n < nst; n++) for (int W = 0; W <= wall; W++) { AR.push_back((float)(n + so)); AR.push_back((float)W); AR.push_back(0.0f); AR.push_back(0.0f); adir.push_back(d); } }   // SW_WALL=1000: every stop x W 0..1000 (arrival = stop * 1001 + W), no arrivals file needed
    else { FILE *f = fopen(argv[2], "r"); if (f) { static char buf[1 << 16]; setvbuf(f, buf, _IOFBF, sizeof buf); char line[256];
        while (fgets(line, sizeof line, f)) { char *e; long n = strtol(line, &e, 10); if (e == line) continue; char *e2; long W = strtol(e, &e2, 10); if (e2 == e) continue;
          if (*e2 == '.' || *e == '.') { fprintf(stderr, "%s: arrival lines must be 'stop W 0 0' with whole numbers\n", dirs[d].c_str()); fclose(f); return 1; }
          if (n < 0 || n >= nst || W < 0 || W > 100000) { fprintf(stderr, "%s: stop %ld / W %ld out of range\n", dirs[d].c_str(), n, W); fclose(f); return 1; }
          AR.push_back((float)(n + so)); AR.push_back((float)W); AR.push_back(0.0f); AR.push_back(0.0f); adir.push_back(d); } fclose(f); } }
    aoff[d + 1] = (int)AR.size() / 4;
    std::vector<int> st1; { FILE *f = fopen(argv[3], "r"); int a, b; while (f && fscanf(f, "%d %d", &a, &b) == 2) { st1.push_back(a); st1.push_back(b); } if (f) fclose(f); }
    if (d == 0) ST = st1; else if (st1 != ST) { fprintf(stderr, "%s: sticks differ from the first folder of the group\n", dirs[d].c_str()); return 1; } }
  int na = (int)AR.size() / 4, ns = (int)ST.size() / 2, nst = (int)FSv.size() / 17; if (!ns || !na) { fprintf(stderr, "no arrivals or no sticks\n"); return 1; }
  float vmin = getenv("SW_VMIN") ? (float)atof(getenv("SW_VMIN")) : 0.0f, vmax = getenv("SW_VMAX") ? (float)atof(getenv("SW_VMAX")) : 1e9f; int wmin = envi("SW_WMIN", 0);
  std::vector<int> CR; int multi = getenv("SW_CREEPS") != nullptr;
  if (multi) { const char *p = getenv("SW_CREEPS"); int a, b, nn; while (sscanf(p, "%d,%d%n", &a, &b, &nn) == 2) { CR.push_back(a); CR.push_back(b); p += nn; if (*p == ';') p++; else break; } }
  if (CR.empty()) { CR.push_back(cx); CR.push_back(cy); }
  int nci = (int)CR.size() / 2; int hold = 0; for (int ci = 0; ci < nci; ci++) if (CR[2 * ci] == 999) hold = 1;
  int CH = envi("SW_CH", 524288); if (CH < 1024) CH = 1024; if (CH > 1000000) CH = 1000000;
  int QT = envi("SW_QT", 131072), QTP = envi("SW_QTP", 131072), QB = envi("SW_QB", 64), QBP = envi("SW_QBP", 128), ORDER = envi("SW_ORDER", 0), WSC = envi("SW_WSC", 1), WSP = envi("SW_WSP", 1), PO = envi("SW_PO", 3), GAP = envi("SW_GAP", 0); QB = (QB + 31) / 32 * 32; QBP = (QBP + 31) / 32 * 32; if (QB < 32) QB = 32; if (QBP < 32) QBP = 32; if (QB > 1024) QB = 1024; if (QBP > 1024) QBP = 1024;
  // prune (SW_PRUNE = probe spacings, e.g. "64,8"; unset or 0 = off): see the pass plan below
  std::vector<int> PSL; if (getenv("SW_PRUNE")) { const char *p = getenv("SW_PRUNE"); int v, nn; while (sscanf(p, "%d%n", &v, &nn) == 1) { if (v > 0) PSL.push_back(v); p += nn; if (*p == ',') p++; else break; } }
  if (hold) PSL.clear(); int PS = PSL.empty() ? 0 : PSL[0]; int AUD = envi("SW_AUDIT", 64); if (AUD < 1) AUD = 1;
  float margin = getenv("SW_PMARGIN") ? (float)atof(getenv("SW_PMARGIN")) : 10.0f, lowmargin = getenv("SW_PLOWMARGIN") ? (float)atof(getenv("SW_PLOWMARGIN")) : 200.0f;
  int WMAX = 0; for (int i = 0; i < na; i++) { int W = (int)AR[4 * i + 1]; if (W > WMAX) WMAX = W; }
  std::string log; char lb[1024];
#define LOG(...) do { snprintf(lb, sizeof lb, __VA_ARGS__); log += lb; } while (0)
  LOG("group of %d setups: arrivals %d stops %d sticks %d NK %d pushes %d vy window %.0f..%.0f wmin %d | prune %s audit 1/%d margins %.0f / %.0f | chunk %d threads %d/%d order %d warp blocks %d/%d pull order %d | SW %zu bytes\n", ND, na, nst, ns, NK, nci, vmin, vmax, wmin,
      getenv("SW_PRUNE") && PS ? getenv("SW_PRUNE") : "off", AUD, margin, lowmargin, CH, QT, QTP, ORDER, WSC, WSP, PO, sizeof(SW));
  // ---- device data + precharge
  double t1 = now_s();
  float *dAR = dalloc<float>(AR.size()); dput(dAR, AR.data(), AR.size()); float *dFS = dalloc<float>(FSv.size()); dput(dFS, FSv.data(), FSv.size());
  int *dST = dalloc<int>(ST.size()); dput(dST, ST.data(), ST.size()); int *dCR = dalloc<int>(CR.size()); dput(dCR, CR.data(), CR.size());
  size_t ncs = (size_t)nst * (WMAX + 1); SW *dCS = dalloc<SW>(ncs); unsigned char *dDEAD = dalloc<unsigned char>(ncs);
#ifdef __CUDACC__
  k_charge<<<(nst + 31) / 32, 32>>>(G.R, G.A, dFS, nst, WMAX, dCS, dDEAD); CK(cudaGetLastError()); CK(cudaDeviceSynchronize());
#else
  #pragma omp parallel for schedule(dynamic, 1)
  for (int n = 0; n < nst; n++) one_charge(G.R, G.A, dFS, n, WMAX, dCS, dDEAD);
#endif
  double t_charge = now_s() - t1;
  // ---- SW_TWIN=1: a stop that is exactly the stop before it one neutral update later (the second frame of a release update) is not searched;
  // its launches are those of the first stop with W one lower, and are written out from them. (Its W = WMAX is then not covered.)
  // SW_WSTEP=2: in the band only every 2nd W is run, then both neighbours of every launch (finds every push window of 2 or more).
  int TWIN = envi("SW_TWIN", 0), WSTEP = envi("SW_WSTEP", 1); if (WSTEP < 1) WSTEP = 1; std::vector<int> alias(nst, -1), aoffW(nst, 0); long long n_twin = 0, n_skipw = 0;
  std::vector<int> arrOf((size_t)nst * (WMAX + 1), -1); for (int i = 0; i < na; i++) { int W = (int)AR[4 * i + 1]; if (W >= 0 && W <= WMAX) arrOf[(size_t)(int)AR[4 * i] * (WMAX + 1) + W] = i; }
  if (TWIN && WMAX >= 1) { SW ta, tb; unsigned char da, db;
    for (int d = 0; d < ND; d++) for (int n = soff[d]; n + 1 < soff[d + 1]; n++) {
      int TK = envi("SW_TWINK", 8); if (TK + 1 > WMAX) TK = WMAX - 1;   // compared after TK updates of the second stop: by then the fields the stop file does not carry have settled; equal whole states stay equal
      if (getenv("SW_TWINDBG")) { for (int k = 0; k <= 12 && k + 1 <= WMAX; k++) { dget(&ta, dCS + (size_t)n * (WMAX + 1) + k + 1, 1); dget(&tb, dCS + (size_t)(n + 1) * (WMAX + 1) + k, 1); int nd = 0; for (size_t b = 0; b < sizeof(SW); b++) nd += ((const unsigned char *)&ta)[b] != ((const unsigned char *)&tb)[b]; fprintf(stderr, "%d ", nd); if (k == 6 && nd && nd < 8) for (size_t b = 0; b < sizeof(SW); b++) if (((const unsigned char *)&ta)[b] != ((const unsigned char *)&tb)[b]) fprintf(stderr, "[byte %zu: %d vs %d; offsets state %zu tick %zu grounded %zu hold %zu tr %zu w %zu size %zu] ", b, ((const unsigned char *)&ta)[b], ((const unsigned char *)&tb)[b], offsetof(SW, state), offsetof(SW, tick), offsetof(SW, grounded), offsetof(SW, hold), offsetof(SW, tr), offsetof(SW, w), sizeof(SW)); } fprintf(stderr, " <- stop %d vs %d (bytes different after k = 0..12 updates)\n", n, n + 1); }
      dget(&ta, dCS + (size_t)n * (WMAX + 1) + TK + 1, 1); dget(&tb, dCS + (size_t)(n + 1) * (WMAX + 1) + TK, 1); dget(&da, dDEAD + (size_t)n * (WMAX + 1) + TK + 1, 1); dget(&db, dDEAD + (size_t)(n + 1) * (WMAX + 1) + TK, 1);
      if (((ta.tick ^ tb.tick) & 1) == 0) ta.tick = tb.tick;   // only the parity of the update counter is used
      if (!da && !db && !memcmp(&ta, &tb, sizeof(SW))) { alias[n + 1] = alias[n] >= 0 ? alias[n] : n; aoffW[n + 1] = (alias[n] >= 0 ? aoffW[n] : 0) + 1; n_twin++; } }
    LOG("twins: %lld of %d stops are the stop before them one update later (not searched again)\n", n_twin, nst); }
  size_t per = (size_t)NK * ns; int cap = CH;
  int *dIT = dalloc<int>(2 * (size_t)cap); SW *dKS = dalloc<SW>((size_t)cap * NK); int *dFL = dalloc<int>(cap), *dPAR = dalloc<int>(cap), *dRS = dalloc<int>(cap), *dSL = dalloc<int>(cap); float *dVY = dalloc<float>(cap), *dZE = dalloc<float>(cap);
  HitD *dHL = dalloc<HitD>((size_t)cap * per); int *dCNT = dalloc<int>(1), *dNEXT = dalloc<int>(1);
  std::vector<Acc> acc((size_t)ND * nci); for (size_t u = 0; u < acc.size(); u++) { acc[u].agg[0].assign(per, 0); acc[u].agg[1].assign(per, 0); acc[u].nsl = acc[u].nany = 0; acc[u].npar[0] = acc[u].npar[1] = 0; }
  // per (push, arrival): 0 = not run, 1 = run without a usable slide, 2 = slid in the window; hard = VY passed vmax at least `margin` short of the ramp;
  // low = slid with VY at least `lowmargin` below vmin
  std::vector<std::vector<unsigned char> > st(nci, std::vector<unsigned char>(na, 0)), hard(nci, std::vector<unsigned char>(na, 0)), low(nci, std::vector<unsigned char>(na, 0));
  int DUMP = envi("SW_DUMP", 0); std::vector<std::vector<signed char> > drs(DUMP ? nci : 0, std::vector<signed char>(na, 0)); std::vector<std::vector<float> > dval(DUMP ? nci : 0, std::vector<float>(na, 0.0f));
  double t_arr = 0, t_br = 0, t_host = 0; long long n_items = 0; int npass = 0;
  auto run_pass = [&](std::vector<int> &items, const char *name) {   // items: ci, arrival pairs
    size_t ni = items.size() / 2; if (!ni) return; npass++; n_items += (long long)ni; double pa = 0, pb = 0; long long sl = 0, hi = 0;
    { // queue order. 0: push, stop, W (neighbours in the queue are neighbours in W: what the warp blocks want); 1: lowest W first
      std::vector<long long> key(ni); for (size_t i = 0; i < ni; i++) { int ci = items[2 * i], a = items[2 * i + 1]; int n = (int)AR[4 * a], W = (int)AR[4 * a + 1];
        key[i] = ORDER == 1 ? ((long long)W << 40) | ((long long)n << 8) | ci : ((long long)ci << 56) | ((long long)n << 24) | W; }
      std::vector<int> ix(ni); for (size_t i = 0; i < ni; i++) ix[i] = (int)i; std::sort(ix.begin(), ix.end(), [&](int p, int q) { return key[p] != key[q] ? key[p] < key[q] : p < q; });
      std::vector<int> it2(2 * ni); for (size_t i = 0; i < ni; i++) { it2[2 * i] = items[2 * ix[i]]; it2[2 * i + 1] = items[2 * ix[i] + 1]; } items.swap(it2); }
    std::vector<int> fl(cap), par(cap), rs(cap), slv; std::vector<float> vy(cap), ze(cap); std::vector<HitD> hl; std::vector<unsigned char> any(cap);
    for (size_t i0 = 0; i0 < ni; i0 += cap) { int n = (int)(ni - i0 < (size_t)cap ? ni - i0 : cap); double ta = now_s();
      dput(dIT, items.data() + 2 * i0, 2 * (size_t)n); int zero = 0; dput(dCNT, &zero, 1); dput(dNEXT, &zero, 1);
#ifdef __CUDACC__
      { int th = n < QT ? n : QT; k_creep_q<<<(th + QB - 1) / QB, QB>>>(G.R, G.A, dAR, dCS, dDEAD, WMAX, dIT, dCR, n, NK, dKS, dFL, dVY, dPAR, dRS, dZE, vmin, vmax, wmin, dNEXT, WSC); CK(cudaGetLastError()); CK(cudaDeviceSynchronize()); }
#else
      #pragma omp parallel
      q_creep(G.R, G.A, dAR, dCS, dDEAD, WMAX, dIT, dCR, n, NK, dKS, dFL, dVY, dPAR, dRS, dZE, vmin, vmax, wmin, dNEXT, WSC);
#endif
      double tb = now_s(); pa += tb - ta;
      dget(fl.data(), dFL, n); dget(par.data(), dPAR, n); dget(rs.data(), dRS, n); dget(vy.data(), dVY, n); dget(ze.data(), dZE, n);
      slv.clear(); for (int i = 0; i < n; i++) if (fl[i]) slv.push_back(i); int nsl = (int)slv.size(); long long nt = (long long)nsl * (long long)per; int cnt = 0;
      if (nsl) { dput(dSL, slv.data(), nsl); dput(dNEXT, &zero, 1);
#ifdef __CUDACC__
        { long long th = nt < QTP ? nt : QTP; k_pull_q<<<(unsigned)((th + QBP - 1) / QBP), QBP>>>(G.R, G.A, dKS, dSL, nsl, NK, dST, ns, maxs, dHL, dCNT, dNEXT, WSP, PO, GAP); CK(cudaGetLastError()); CK(cudaDeviceSynchronize()); }
#else
        #pragma omp parallel
        q_pull(G.R, G.A, dKS, dSL, nsl, NK, dST, ns, maxs, dHL, dCNT, dNEXT, WSP, PO, GAP);
#endif
        dget(&cnt, dCNT, 1); }
      double tc = now_s(); pb += tc - tb; hl.resize(cnt); dget(hl.data(), dHL, cnt);
      std::fill(any.begin(), any.begin() + n, 0);
      for (int i = 0; i < n; i++) { int ci = items[2 * (i0 + i)], a = items[2 * (i0 + i) + 1]; Acc &c = acc[(size_t)adir[a] * nci + ci]; st[ci][a] = fl[i] ? 2 : 1; hard[ci][a] = (rs[i] == 2 && (-1340.0f - ze[i]) >= margin) ? 1 : 0; low[ci][a] = (rs[i] == 3 && ze[i] < vmin - lowmargin) ? 1 : 0;
        if (DUMP) { drs[ci][a] = (signed char)rs[i]; dval[ci][a] = fl[i] ? vy[i] : ze[i]; }
        if (fl[i]) { c.nsl++; c.npar[par[i] & 1]++; sl++; } }
      for (int h = 0; h < cnt; h++) { int i = (int)(hl[h].t / (long long)per), cc = (int)(hl[h].t % (long long)per); int ci = items[2 * (i0 + i)], a = items[2 * (i0 + i) + 1]; Acc &c = acc[(size_t)adir[a] * nci + ci];
        c.agg[par[i] & 1][cc]++; if (!any[i]) { any[i] = 1; c.nany++; } HostHit hh; hh.a = a; hh.c = cc; hh.par = par[i]; hh.x = hl[h].x; hh.y = hl[h].y; hh.z = hl[h].z; hh.vy = hl[h].vy; hh.svy = vy[i]; c.hits.push_back(hh); hi++; }
      t_host += now_s() - tc; }
    t_arr += pa; t_br += pb; LOG("pass %s: %zu items | slides %lld | launches %lld | creep %.3f s, pulls %.3f s\n", name, ni, sl, hi, pa, pb); };
  // ---- pass plan. Per (push, stop) the arrivals with W >= wmin, sorted by W.
  std::vector<std::vector<int> > byst(nst); for (int i = 0; i < na; i++) if ((int)AR[4 * i + 1] >= wmin) byst[(int)AR[4 * i]].push_back(i);
  for (int n = 0; n < nst; n++) if (alias[n] >= 0) byst[n].clear();
  for (int n = 0; n < nst; n++) std::sort(byst[n].begin(), byst[n].end(), [&](int p, int q) { int wp = (int)AR[4 * p + 1], wq = (int)AR[4 * q + 1]; return wp != wq ? wp < wq : p < q; });
  long long n_pruned = 0, n_aud = 0, n_viol_probe = 0, n_viol_aud = 0, n_prstops = 0, n_prlow = 0; int LOWP = envi("SW_PRUNELOW", 1);
  if (!PS) { std::vector<int> items; for (int ci = 0; ci < nci; ci++) for (int n = 0; n < nst; n++) for (int a : byst[n]) { if (WSTEP > 1 && ((int)AR[4 * a + 1] % WSTEP)) { n_skipw++; continue; } items.push_back(ci); items.push_back(a); } run_pass(items, "all"); }
  else {
    // Prune. For one stop every push shares the same VY at the same update, and a push that starts later is behind an earlier one at every
    // moment. So the slide VY rises with W: below some W the slide comes with VY still under vmin (no pulls), above some W the creep runs
    // out of VY (passes vmax) before the ramp, and only the band in between can launch. Plan:
    //  A  probes: every S1-th W of each stop (and the last one); then, for each further step in SW_PRUNE ("64,8"), probes at that spacing
    //     inside the two brackets: [last "low" probe (slid at least `lowmargin` under vmin), next probe] and [probe before the first "hard" one, first hard
    //     probe] (hard = VY passed vmax at least `margin` short of the ramp)
    //  B  everything from the last low probe to the first hard probe, plus 1 in AUD of the skipped arrivals as an audit. A side of a stop
    //     whose probes contradict the ordering (a slide in the window before a low probe or after a hard one) is not pruned.
    //  C  every skipped arrival of a stop whose audit found a slide in the window (a broken assumption costs time, not results)
    std::vector<int> itB, itC; std::vector<std::vector<int> > cut(nci, std::vector<int>(nst, -1)), lcut(nci, std::vector<int>(nst, 0));   // arrivals with byst index in [lcut, cut] always run
    struct An { int fh, prev, ll, nxt, badh, badl; };
    auto analyze = [&](int ci, int n) { int m = (int)byst[n].size(); An r; r.fh = -1; r.prev = -1; r.ll = -1; r.nxt = -1; r.badh = 0; r.badl = 0; int fs = -1;
      for (int q = 0; q < m; q++) { int a = byst[n][q]; if (!st[ci][a]) continue;
        if (r.fh < 0) { if (hard[ci][a]) r.fh = q; else r.prev = q; } else if (st[ci][a] == 2) r.badh = 1;
        if (st[ci][a] == 2 && fs < 0) fs = q;
        if (low[ci][a]) { if (fs < 0) { r.ll = q; r.nxt = -1; } else r.badl = 1; } else if (r.ll >= 0 && r.nxt < 0) r.nxt = q; }
      if (r.fh >= 0 && r.ll >= r.fh) { r.badh = r.badl = 1; }
      return r; };
    for (size_t r = 0; r < PSL.size(); r++) { std::vector<int> itA; int S = PSL[r];
      for (int ci = 0; ci < nci; ci++) for (int n = 0; n < nst; n++) { int m = (int)byst[n].size(); if (!m) continue;
        if (r == 0) { for (int q = 0; q < m; q++) if (q % S == 0 || q == m - 1) { itA.push_back(ci); itA.push_back(byst[n][q]); } }
        else { An an = analyze(ci, n);
          if (!an.badh && an.fh >= 0) for (int q = an.prev + S; q < an.fh; q += S) if (!st[ci][byst[n][q]]) { itA.push_back(ci); itA.push_back(byst[n][q]); st[ci][byst[n][q]] = 3; }
          if (LOWP && !an.badl && an.ll >= 0 && an.nxt >= 0) for (int q = an.ll + S; q < an.nxt; q += S) if (!st[ci][byst[n][q]]) { itA.push_back(ci); itA.push_back(byst[n][q]); st[ci][byst[n][q]] = 3; } } }
      char nm[64]; snprintf(nm, sizeof nm, "A%zu (probes, every %d)", r + 1, S); run_pass(itA, nm); }
    for (int ci = 0; ci < nci; ci++) for (int n = 0; n < nst; n++) { int m = (int)byst[n].size(); if (!m) continue; An an = analyze(ci, n);
      if (an.badh) n_viol_probe++; if (an.badl) n_viol_probe++;
      cut[ci][n] = (!an.badh && an.fh >= 0) ? an.fh : m - 1; lcut[ci][n] = (LOWP && !an.badl && an.ll >= 0) ? an.ll : 0; if (cut[ci][n] < m - 1) n_prstops++; if (lcut[ci][n] > 0) n_prlow++;
      for (int q = 0; q < m; q++) { int a = byst[n][q]; if (st[ci][a]) continue;
        if (q >= lcut[ci][n] && q <= cut[ci][n]) { if (WSTEP > 1 && ((int)AR[4 * a + 1] % WSTEP)) { n_skipw++; continue; } itB.push_back(ci); itB.push_back(a); }
        else { unsigned h = (unsigned)a * 2654435761u + (unsigned)ci * 40503u; h ^= h >> 15; h *= 2246822519u; h ^= h >> 13; if (h % (unsigned)AUD == 0) { itB.push_back(ci); itB.push_back(a); n_aud++; } else n_pruned++; } } }
    run_pass(itB, "B (band + audit)");
    for (int ci = 0; ci < nci; ci++) for (int n = 0; n < nst; n++) { int m = (int)byst[n].size(); int bad = 0; for (int q = 0; q < m; q++) if ((q < lcut[ci][n] || q > cut[ci][n]) && st[ci][byst[n][q]] == 2) bad = 1;
      if (bad) { n_viol_aud++; for (int q = 0; q < m; q++) { int a = byst[n][q]; if (!st[ci][a]) { itC.push_back(ci); itC.push_back(a); n_pruned--; } } } }
    run_pass(itC, "C (audit failures re-run)");
    LOG("prune: of %d (push, stop) pairs %lld cut at the top, %lld at the bottom | skipped %lld arrival runs | audited %lld | ordering broken: %lld sides by probes (not pruned), %lld stops by audit (re-run in full)\n", nci * nst, n_prstops, n_prlow, n_pruned, n_aud, n_viol_probe, n_viol_aud);
  }
  if (WSTEP > 1) { std::vector<int> itD;
    for (int d = 0; d < ND; d++) for (int ci = 0; ci < nci; ci++) { Acc &c = acc[(size_t)d * nci + ci];
      for (size_t h = 0; h < c.hits.size(); h++) { int a = c.hits[h].a, n = (int)AR[4 * a], W = (int)AR[4 * a + 1];
        for (int dw = -(WSTEP - 1); dw <= WSTEP - 1; dw++) { int W2 = W + dw; if (!dw || W2 < wmin || W2 > WMAX) continue; int a2 = arrOf[(size_t)n * (WMAX + 1) + W2]; if (a2 < 0 || st[ci][a2]) continue; st[ci][a2] = 3; itD.push_back(ci); itD.push_back(a2); n_skipw--; } } }
    run_pass(itD, "D (neighbours of launches)"); LOG("W step %d: %lld band arrivals not run\n", WSTEP, n_skipw); }
  dfree(dAR); dfree(dFS); dfree(dST); dfree(dCR); dfree(dCS); dfree(dDEAD); dfree(dIT); dfree(dKS); dfree(dFL); dfree(dPAR); dfree(dRS); dfree(dSL); dfree(dVY); dfree(dZE); dfree(dHL); dfree(dCNT); dfree(dNEXT);
  // ---- output files per setup, same formats as before (.hits lines in arrival order), plus <res>.ex = the exit line of every launch
  double tw = now_s(); int wantex = envi("SW_EX", 1); double t_all = now_s() - T0;
  for (int d = 0; d < ND; d++) { if (!dirs[d].empty() && sw_chdir(dirs[d].c_str())) { fprintf(stderr, "cannot enter %s\n", dirs[d].c_str()); return 3; }
    int na1 = aoff[d + 1] - aoff[d], ao = aoff[d], so = soff[d];
    for (int ci = 0; ci < nci; ci++) { Acc &c = acc[(size_t)d * nci + ci]; char fon[512], fpn[512], hn[600];
      if (multi) { snprintf(fon, sizeof fon, argv[4], ci); snprintf(fpn, sizeof fpn, argv[5], ci); } else { snprintf(fon, sizeof fon, "%s", argv[4]); snprintf(fpn, sizeof fpn, "%s", argv[5]); }
      if (n_twin) { size_t nh0 = c.hits.size(); for (size_t h = 0; h < nh0; h++) { HostHit hh = c.hits[h]; int n = (int)AR[4 * hh.a], W = (int)AR[4 * hh.a + 1];
          for (int m = n + 1; m < soff[d + 1] && alias[m] == n; m++) { int W2 = W - aoffW[m]; if (W2 < wmin || W2 < 0) continue; int a2 = arrOf[(size_t)m * (WMAX + 1) + W2]; if (a2 < 0) continue;
            HostHit h2 = hh; h2.a = a2; c.hits.push_back(h2); c.agg[hh.par & 1][hh.c]++; } } }
      std::sort(c.hits.begin(), c.hits.end(), [](const HostHit &p, const HostHit &q) { return p.a != q.a ? p.a < q.a : p.c < q.c; });
      snprintf(hn, sizeof hn, "%s.hits", fon); FILE *fh = fopen(hn, "w"); size_t nw = c.hits.size() < 2000000 ? c.hits.size() : 2000000;
      if (fh) { for (size_t h = 0; h < nw; h++) fprintf(fh, "%d %d %d %d\n", c.hits[h].a - ao, c.hits[h].c / ns, c.hits[h].c % ns, c.hits[h].par); fclose(fh); }
      if (wantex) { snprintf(hn, sizeof hn, "%s.ex", fon); FILE *fe = fopen(hn, "wb"); if (fe) { for (size_t h = 0; h < nw; h++) fprintf(fe, "%d %d %d %d %.4f %.4f %.4f %.2f %.2f\n", c.hits[h].a - ao, c.hits[h].c / ns, c.hits[h].c % ns, 1, c.hits[h].x, c.hits[h].y, c.hits[h].z, c.hits[h].vy, c.hits[h].svy); fclose(fe); } }
      FILE *fo = fopen(fon, "wb"); if (fo) { fprintf(fo, "%d %lld %lld %lld %lld %d %d\n", na1, c.nsl, c.nany, c.npar[0], c.npar[1], NK, ns);
        for (int p = 0; p < 2; p++) for (int k = 0; k < NK; k++) { for (int j = 0; j < ns; j++) fprintf(fo, "%lld ", c.agg[p][(size_t)k * ns + j]); fprintf(fo, "\n"); } fclose(fo); }
      if (DUMP) { snprintf(hn, sizeof hn, "%s.dump", fon); FILE *fd = fopen(hn, "wb"); if (fd) { for (int a = ao; a < ao + na1; a++) if (st[ci][a]) fprintf(fd, "%d %d %d %d %d %.2f\n", a - ao, (int)AR[4 * a] - so, (int)AR[4 * a + 1], st[ci][a], drs[ci][a], dval[ci][a]); fclose(fd); } }   // arrival stop W result(1 no slide, 2 slid) reason value(slide VY, or end z / low slide VY)
      FILE *fp = fopen(fpn, "w"); if (fp) { fprintf(fp, "%s", log.c_str()); fprintf(fp, "this setup: arrivals %d stops %d | push %d (%d,%d): slides %lld | with a win %lld | launches %zu\n", na1, soff[d + 1] - so, ci, CR[2 * ci], CR[2 * ci + 1], c.nsl, c.nany, c.hits.size());
        fprintf(fp, "time for the group of %d: start-up %.3f s (once per process) | read %.3f | precharge %.3f | creep %.3f | pulls %.3f | host %.3f | total %.3f s = %.3f s per setup | %lld item runs in %d passes\n", ND, G.t_init, t1 - T0, t_charge, t_arr, t_br, t_host, t_all, t_all / ND, n_items, npass);
        fprintf(fp, "DONE\n"); fclose(fp); } }
    { FILE *g = fopen("gpu-done.txt", "w"); if (g) { fprintf(g, "ok\n"); fclose(g); } } }
  (void)tw; return 0;
}
static int legacy_cpu_main(int argc, char **argv);
int main(int argc, char **argv) {
  double t00 = now_s(); rz_table_init(); scan_table_init();
  { int bad = 0; for (int i = -5; i <= 1000005; i += (i > 100 && i < 999900 ? 7 : 1)) { float x = i / 1000000.0f, a[3], b[3]; r_eval(x, a); r_eval_generic(x, b); if (memcmp(a, b, sizeof a) || fbits(r_z(x)) != fbits(r_z_ref(x))) bad++; }   // fast rail == generic, bit for bit
    for (int j = 0; j < 20000; j++) { float p[3] = { (j % 7) * 0.37f - 1.0f, -360.0f - (j % 5), 700.0f - j * 0.1453f }; if (fbits(r_scan(p, 0.0f, 1.0f, 0.01f)) != fbits(r_scan_ref(p, 0.0f, 1.0f, 0.01f))) bad++; }
    if (bad) { fprintf(stderr, "rail fast path mismatch %d\n", bad); return 2; } }
  if (argc < 6) { fprintf(stderr, "usage: swim76 room.bin arrivals.txt sticks.txt res-c%%d.txt prog-c%%d.txt 0 0 NK   (env SW_FULL, SW_CREEPS, SW_PRUNE, SW_BATCH, SW_GROUP ...)\n"); return 1; }
#ifndef __CUDACC__
  if (!getenv("SW_NEWCPU")) return legacy_cpu_main(argc, argv);
#endif
  if (load_room(argv[1])) return 1;
#ifdef __CUDACC__
  { int *w = dalloc<int>(1); dfree(w); CK(cudaDeviceSynchronize()); }
#endif
  G.t_init = now_s() - t00;
  // SW_BATCH=<file>: one folder (full path) per line; the same command line runs for each folder. SW_GROUP folders at a time share the
  // kernels (one precharge, one set of passes), which is what keeps the GPU full; the room and CUDA start-up are loaded once.
  std::vector<std::string> dirs;
  if (getenv("SW_BATCH")) { FILE *f = fopen(getenv("SW_BATCH"), "r"); if (!f) { fprintf(stderr, "SW_BATCH: cannot open %s\n", getenv("SW_BATCH")); return 1; } char line[2048];
    while (fgets(line, sizeof line, f)) { size_t l = strlen(line); while (l && (line[l - 1] == '\n' || line[l - 1] == '\r' || line[l - 1] == ' ')) line[--l] = 0; if (l) dirs.push_back(line); } fclose(f); }
  else dirs.push_back("");
  int GS = envi("SW_GROUP", 32); if (GS < 1) GS = 1; int rc = 0;
  for (size_t i = 0; i < dirs.size(); i += GS) { std::vector<std::string> g(dirs.begin() + i, dirs.begin() + (i + GS < dirs.size() ? i + GS : dirs.size())); int r = group_job(argc, argv, g);
    if (r && g.size() > 1) { fprintf(stderr, "group failed (%d); running its folders one by one\n", r); for (size_t j = 0; j < g.size(); j++) { std::vector<std::string> one(1, g[j]); int r1 = group_job(argc, argv, one); if (r1) { fprintf(stderr, "failed: %s\n", g[j].c_str()); rc = r1; } } }
    else if (r) rc = r; }
  return rc;
}
// ---- the old CPU modes (checks against the exact model, SW_EXITPOS, SW_TAS, SW_RAILINV), unchanged
static int legacy_cpu_main(int argc, char **argv) {
  int maxs = getenv("SW_MAXS") ? atoi(getenv("SW_MAXS")) : 150;
  int cx = argc > 6 ? atoi(argv[6]) : -70, cy = argc > 7 ? atoi(argv[7]) : -70, NK = argc > 8 ? atoi(argv[8]) : 20;
  fin = fopen(argv[1], "rb"); if (!fin || rdi() != 0x42504331) { fprintf(stderr, "bad room.bin\n"); return 1; }
  std::vector<unsigned short> acos = rdv<unsigned short>(); HostRoom hr = read_room(); fclose(fin);
  std::vector<float> AR; { FILE *f = fopen(argv[2], "r"); float a, b, c, d; while (f && fscanf(f, "%f %f %f %f", &a, &b, &c, &d) == 4) { AR.push_back(a); AR.push_back(b); AR.push_back(c); AR.push_back(d); } if (f) fclose(f); }
  std::vector<float> FSv; if (getenv("SW_FULL")) { FILE *f = fopen(getenv("SW_FULL"), "r"); float v; while (f && fscanf(f, "%f", &v) == 1) FSv.push_back(v); if (f) fclose(f);
    if (FSv.size() % 17) { fprintf(stderr, "SW_FULL: %zu floats, not a multiple of 17\n", FSv.size()); return 1; } }
  std::vector<int> ST; { FILE *f = fopen(argv[3], "r"); int a, b; while (f && fscanf(f, "%d %d", &a, &b) == 2) { ST.push_back(a); ST.push_back(b); } if (f) fclose(f); }
  int na = (int)AR.size() / 4, ns = (int)ST.size() / 2;
  FILE *fo = fopen(argv[4], "wb"), *fp = fopen(argv[5], "w");
  fprintf(fp, "arrivals %d sticks %d NK %d creep %d,%d\n", na, ns, NK, cx, cy); fflush(fp);
  Room R; memset(&R, 0, sizeof R); R.TF = hr.TF.data(); R.TI = hr.TI.data(); R.CLI = hr.CLI.data(); R.CLF = hr.CLF.data(); R.CELLS = hr.CELLS.data(); R.PF = hr.PF.data(); R.PI = hr.PI.data(); R.PC = hr.PC.data(); R.GR = hr.GR.data(); R.RF = hr.RF.data();
  int N = argc > 9 ? atoi(argv[9]) : na; if (N > na) N = na; std::vector<SW> ks(NK);
  if (getenv("SW_EXITPOS")) { // CPU: for each hit line "arrival k stick parity" print the launch update's position (exit spot)
    FILE *f = fopen(getenv("SW_EXITPOS"), "r"); int ai, k, j, p; while (f && fscanf(f, "%d %d %d %d", &ai, &k, &j, &p) == 4) {
      float vy = 0; int par = 0; if (!arrive(R, acos.data(), AR.data(), FSv.size() ? FSv.data() : nullptr, ai, cx, cy, NK, ks.data(), &vy, &par)) { fprintf(fo, "%d %d %d noarrive\n", ai, k, j); continue; }
      SW x = ks[k]; int got = 0; for (int s = 0; s < maxs; s++) { if (x_step(R, acos.data(), &x, ST[2 * j], ST[2 * j + 1])) { got = x.vel[1] > 2000; break; } if (x.vel[1] < 2.0f) break; }
      fprintf(fo, "%d %d %d %d %.4f %.4f %.4f %.2f %.2f\n", ai, k, j, got, x.S[0], x.S[1], x.S[2], x.vel[1], vy); }
    if (f) fclose(f); fclose(fo); fclose(fp); return 0; }
  if (getenv("SW_RAILINV")) { unsigned zb = (unsigned)strtoul(getenv("SW_RAILINV"), 0, 16); float lo = 0.0f, hi = 1.0f;
    for (int it = 0; it < 60; it++) { float m = 0.5f * (lo + hi); float cp[3]; r_eval(m, cp); union { float f; unsigned u; } a; a.f = cp[2]; union { unsigned u; float f; } b; b.u = zb; if (cp[2] > b.f) lo = m; else hi = m; }
    union { float f; unsigned u; } t; t.f = lo; for (int d = -40; d <= 40; d++) { union { unsigned u; float f; } q; q.u = t.u + d; float cp[3]; r_eval(q.f, cp); union { float f; unsigned u; } z; z.f = cp[2]; if (z.u == zb) printf("t %.9g %08x\n", q.f, q.u); } return 0; }
  if (getenv("SW_TAS")) { // replay mode: argv[2] holds "x y z vx vy vz yawI cam tspeed pyaw B0 B2 camz camu4 camr state par" then "sx sy" per update
    FILE *f = fopen(getenv("SW_TAS"), "r"); SW x; float v[15]; int st, par; for (int i = 0; i < 15; i++) fscanf(f, "%f", &v[i]); fscanf(f, "%d %d", &st, &par);
    x_start(&x, v[0], v[1], v[2], v[4], par); x.vel[0] = v[3]; x.vel[2] = v[5]; x.yawI = v[6]; x.cam = v[7]; x.tspeed = v[8]; x.pyaw = v[9]; x.B[0] = v[10]; x.B[2] = v[11]; if (v[12] >= 0.0f && v[12] <= 1.0f) { x.camt = v[12]; float cp[3]; r_eval(x.camt, cp); x.camz = cp[2]; } else x.camz = v[12]; x.camu4 = v[13]; x.camr = v[14]; x.state = st;
    int sx, sy, u = 0; while (fscanf(f, "%d %d", &sx, &sy) == 2) { int r = x_step(R, acos.data(), &x, sx, sy); u++; fprintf(fo, "%d %08x %08x %08x %.9g %.9g %08x %08x %08x %08x %08x %08x %08x %08x %08x %08x %08x\n", u, fbits(x.S[0]), fbits(x.S[1]), fbits(x.S[2]), x.vel[1], x.cam, fbits(x.cam), fbits(x.camz), fbits(x.camu4), fbits(x.camr), fbits(x.B[0]), fbits(x.B[2]), fbits(x.pyaw), fbits(x.yawI), fbits(x.vel[0]), fbits(x.vel[2]), fbits(x.tspeed)); if (r) break; }
    fclose(fo); fclose(fp); return 0; }
  for (int i = 0; i < N; i++) { float vy = 0; int par = 0; int fl = arrive(R, acos.data(), AR.data(), FSv.size() ? FSv.data() : nullptr, i, cx, cy, NK, ks.data(), &vy, &par);
    fwrite(&fl, 4, 1, fo); fwrite(&vy, 4, 1, fo); fwrite(&par, 4, 1, fo);
    for (int k = 0; k < NK; k++) for (int j = 0; j < ns; j++) { unsigned char c = 0; if (fl) { SW x = ks[k]; c = (unsigned char)launched(R, acos.data(), &x, ST[2 * j], ST[2 * j + 1], maxs); } fwrite(&c, 1, 1, fo); } }
  fprintf(fp, "DONE\n"); fclose(fp); fclose(fo); return 0;
}
