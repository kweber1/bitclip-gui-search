// bkcl.cl -- OpenCL port of bkcol.c (Banjo-Kazooie player collision resolver), for the GPU.
// Same operations in the same order as bkcol.c / bkcol.js: float steps are float, double steps are double, no fused
// multiply-add (FP_CONTRACT OFF), built with -cl-fp32-correctly-rounded-divide-sqrt. Triangles and collision lists are
// referred to by index into global arrays (-1 = none).
#pragma OPENCL EXTENSION cl_khr_fp64 : enable
#pragma OPENCL FP_CONTRACT OFF

// ---- room data layout (filled by the host)
// TF: 27 floats per triangle: v[3][3], ab[3], ac[3], lineN[3], unitN[3], tmin[3], tmax[3]
// TI: 11 ints per triangle: vi[3][3], unk6, flags
// CLI: 16 ints per collision list: tri_base, ntris, cell_base, ncells, min[3], max[3], y_stride, z_stride, scale, pad...
// CLF: 1 float per collision list: global_norm
// CELLS: 2 ints per cell: start (relative to tri_base), count
// PF: 53 floats per prop: pos[3], sc, gn, W[16], M[16], R[16]
// PI: 4 ints per prop: cl, has_cube, order, pad ; PC: 3 ints per prop: cube
// GR: room header ints: [0]=map [1]=opa cl [2]=xlu cl (-1) [3]=nprops [4]=ngroups [5]=nglobal [6]=groups offset [7]=gidx offset [8]=global offset
//     groups at GR[6]: 5 ints each: key x,y,z, start, count; gidx at GR[7]; global list at GR[8]
// RF: room floats: [0]=margin
#define RA __global const float *TF, __global const int *TI, __global const int *CLI, __global const float *CLF, __global const int *CELLS, __global const float *PF, __global const int *PI, __global const int *PC, __global const int *GR, __global const float *RF
#define RP TF, TI, CLI, CLF, CELLS, PF, PI, PC, GR, RF

typedef struct { int has_stored; float stored[3][3]; } World;

#define TV(t, k, j) TF[(t) * 27 + (k) * 3 + (j)]
#define TAB(t, j) TF[(t) * 27 + 9 + (j)]
#define TAC(t, j) TF[(t) * 27 + 12 + (j)]
#define TLN(t, j) TF[(t) * 27 + 15 + (j)]
#define TUN(t, j) TF[(t) * 27 + 18 + (j)]
#define TMIN(t, j) TF[(t) * 27 + 21 + (j)]
#define TMAX(t, j) TF[(t) * 27 + 24 + (j)]
#define TVI(t, k, j) TI[(t) * 11 + (k) * 3 + (j)]
#define TU6(t) TI[(t) * 11 + 9]
#define TFL(t) ((uint)TI[(t) * 11 + 10])

#define VCP(d, s) do { (d)[0] = (s)[0]; (d)[1] = (s)[1]; (d)[2] = (s)[2]; } while (0)
static inline float absf(float x) { return x > 0 ? x : -x; }
static inline void vsub(float *o, const float *a, const float *b) { o[0] = a[0] - b[0]; o[1] = a[1] - b[1]; o[2] = a[2] - b[2]; }
static inline void vadd(float *o, const float *a, const float *b) { o[0] = a[0] + b[0]; o[1] = a[1] + b[1]; o[2] = a[2] + b[2]; }
static inline void vscale(float *o, const float *a, float s) { o[0] = a[0] * s; o[1] = a[1] * s; o[2] = a[2] * s; }
static inline float dot(const float *a, const float *b) { float x = a[0] * b[0]; float y = a[1] * b[1]; float z = a[2] * b[2]; float t = x + y; return t + z; }
static inline float lensq(const float *a) { return dot(a, a); }
static inline void cross(float *o, const float *a, const float *b) { float x = a[1] * b[2] - a[2] * b[1], y = a[2] * b[0] - a[0] * b[2], z = a[0] * b[1] - a[1] * b[0]; o[0] = x; o[1] = y; o[2] = z; }
static inline void normalize(float *o, const float *v) { float l2 = lensq(v); if (l2 != 0) { float inv = (float)(1.0 / (double)sqrt(l2)); vscale(o, v, inv); } else VCP(o, v); }
static inline void set_length(float *o, const float *v, float length) { float mag = sqrt(lensq(v)); if (mag != 0) vscale(o, v, length / mag); else VCP(o, v); }
static inline float dist2(const float *a, const float *b) { float d[3]; vsub(d, a, b); return lensq(d); }
static inline float vdist(const float *a, const float *b) { return sqrt(dist2(a, b)); }
static inline int is_nonzero(const float *v) { return v[0] != 0 || v[1] != 0 || v[2] != 0; }
static inline int c_div(int a, int b) { int q = abs(a) / abs(b); return ((a >= 0) == (b > 0)) ? q : -q; }
static inline uint fbits(float x) { return as_uint(x); }

// ---- libultra sinf / cosf, acos
#define P0 as_double(0x3ff0000000000000UL)
#define P1 as_double(0xbfc55554bc83656dUL)
#define P2 as_double(0x3f8110ed3804c2a0UL)
#define P3 as_double(0xbf29f6ffeea56814UL)
#define P4 as_double(0x3ec5dbdf0e314bfeUL)
#define RPI as_double(0x3fd45f306dc9c883UL)
#define PIHI as_double(0x400921fb50000000UL)
#define PILO as_double(0x3e6110b4611a6263UL)
static inline double rnd_(double d) { return d >= 0 ? trunc(d + 0.5) : trunc(d - 0.5); }
static inline double poly_(double dx) { double xsq = dx * dx; double poly = ((P4 * xsq + P3) * xsq + P2) * xsq + P1; return dx + (dx * xsq) * poly; }
static float lib_sinf(float x) {
  uint xpt = (fbits(x) >> 22) & 0x1ff;
  if (xpt < 0xff) { if (xpt >= 0xe6) return (float)poly_(x); return x; }
  if (xpt < 0x136) { double dx = x; double n = rnd_(dx * RPI); double dn = n; dx = dx - dn * PIHI; dx = dx - dn * PILO; float r = (float)poly_(dx); return (((long)n) & 1) == 0 ? r : -r; }
  return 0;
}
static float lib_cosf(float x) {
  uint xpt = (fbits(x) >> 22) & 0x1ff;
  if (xpt < 0x136) { double dx = absf(x); double n = rnd_(dx * RPI + 0.5); double dn = n - 0.5; dx = dx - dn * PIHI; dx = dx - dn * PILO; float r = (float)poly_(dx); return (((long)n) & 1) == 0 ? r : -r; }
  return 0;
}
static float ml_acosf(__global const ushort *ACOS, float x) {
  float xa = x >= 0 ? x : -x; int target = (int)(((long)trunc((double)xa * 65535.0)) & 0xFFFF);
  int lo = 0, hi = 10000, idx = 10000;
  while ((hi - lo >= 2) && target != ACOS[idx]) { idx = (hi + lo) / 2; if (target < ACOS[idx]) hi = idx; else lo = idx; }
  return (float)(idx * 90.0 / 10000.0);
}
#define BAD_DTOR (3.141592654 / 180.0)
static inline float ml_cos_deg(float a) { return lib_cosf((float)(a * BAD_DTOR)); }
static float sin_between(const float *v1, const float *v2) { float a = sqrt(lensq(v1)), b = sqrt(lensq(v2)); float c[3]; cross(c, v1, v2); return sqrt(lensq(c)) / (a * b); }
static void func_80259554(__global const ushort *ACOS, float *o, const float *vec1, const float *vec2, const float *vec3) {
  float tmp1[3], tmp2[3]; vsub(tmp1, vec2, vec1); vsub(tmp2, vec3, vec1); float mag = sqrt(lensq(tmp2));
  if (mag == 0) { VCP(o, vec1); return; }
  float tmp3 = ml_acosf(ACOS, (sin_between(tmp1, tmp2) * mag) / mag);
  float t[3]; set_length(t, tmp1, ml_cos_deg(tmp3) * mag);
  if (dot(t, tmp2) > 0) vadd(o, vec1, t); else vsub(o, vec1, t);
}
static void func_802596AC(__global const ushort *ACOS, float *o, const float *a1, const float *a2, const float *a3) {
  float a0[3]; func_80259554(ACOS, a0, a1, a2, a3); float a = dist2(a1, a2), b = dist2(a1, a0), c = dist2(a2, a0);
  if (a < b || a < c) { if (b < c) VCP(a0, a1); else VCP(a0, a2); }
  VCP(o, a0);
}
static void nearest_on_edges(__global const ushort *ACOS, float *o, const float *p, float tri[3][3]) {
  float s40[3], s34[3], s28[3]; func_802596AC(ACOS, s40, tri[0], tri[1], p); func_802596AC(ACOS, s34, tri[1], tri[2], p); func_802596AC(ACOS, s28, tri[2], tri[0], p);
  float d54 = dist2(s40, p), d50 = dist2(s34, p), d4c = dist2(s28, p);
  if (d54 < d50) { if (d4c < d54) VCP(o, s28); else VCP(o, s40); return; }
  if (d4c < d50) VCP(o, s28); else VCP(o, s34);
}
static void project_on_plane(float *o, const float *p, float tri[3][3]) {
  float a[3], b[3], c[3], n[3]; vsub(a, tri[1], tri[0]); vsub(b, tri[2], tri[0]); cross(c, a, b); normalize(n, c);
  float s = dot(n, p) - dot(n, tri[0]); float t[3]; vscale(t, n, s); vsub(o, p, t);
}
static inline void gtri(RA, int t, float v[3][3]) { for (int k = 0; k < 3; k++) for (int j = 0; j < 3; j++) v[k][j] = TV(t, k, j); }

// ---- cells
static void cells_range(RA, int cl, const double *mn, const double *mx, int is_float, int *ms, int *xs) {
  int scale = CLI[cl * 16 + 12];
  for (int i = 0; i < 3; i++) {
    int a, b; int cmin = CLI[cl * 16 + 4 + i], cmax = CLI[cl * 16 + 7 + i];
    if (is_float) { int ia = (int)trunc(mn[i]), ib = (int)trunc(mx[i]); a = mn[i] >= 0 ? c_div(ia, scale) : c_div(ia, scale) - 1; b = mx[i] >= 0 ? c_div(ib, scale) : c_div(ib, scale) - 1; }
    else { int ia = (int)mn[i], ib = (int)mx[i]; a = ia >= 0 ? c_div(ia, scale) : c_div(ia, scale) - 1; b = ib >= 0 ? c_div(ib, scale) : c_div(ib, scale) - 1; }
    if (a < cmin) a = cmin; if (cmax < a) a = cmax;
    if (b < cmin) b = cmin; if (cmax < b) b = cmax;
    ms[i] = a - cmin; xs[i] = b - cmin;
  }
}
#define FOR_TRIS(cl, mn, mx, isf, T) \
  int ms_[3], xs_[3]; int one_ = CLI[(cl) * 16 + 12] == 0; if (!one_) cells_range(RP, cl, mn, mx, isf, ms_, xs_); else { ms_[0]=ms_[1]=ms_[2]=0; xs_[0]=xs_[1]=xs_[2]=0; } \
  int tb_ = CLI[(cl) * 16 + 0], cb_ = CLI[(cl) * 16 + 2], nc_ = CLI[(cl) * 16 + 3], ys_ = CLI[(cl) * 16 + 10], zs_ = CLI[(cl) * 16 + 11]; \
  for (int z_ = ms_[2]; z_ <= xs_[2]; z_++) for (int y_ = ms_[1]; y_ <= xs_[1]; y_++) for (int x_ = ms_[0]; x_ <= xs_[0]; x_++) { \
    int c_ = one_ ? 0 : zs_ * z_ + x_ + y_ * ys_; if (c_ < 0 || c_ >= nc_) continue; \
    int st_ = CELLS[(cb_ + c_) * 2], n_ = CELLS[(cb_ + c_) * 2 + 1]; \
    for (int k_ = st_; k_ < st_ + n_; k_++) { int T = tb_ + k_;
#define END_TRIS } }

static void store(RA, World *w, int t) { if (t < 0) return; w->has_stored = 1; for (int k = 0; k < 3; k++) for (int j = 0; j < 3; j++) w->stored[k][j] = (float)TVI(t, k, j); }

static int cl_line(RA, World *w, int cl, const float *start, float *end, float *normal_out, uint filt) {
  int res = -1; float vr = CLF[cl];
  int mn[3], mx[3]; float d[3];
#define BOUNDS() do { for (int i = 0; i < 3; i++) { if (start[i] < end[i]) { mn[i] = (int)trunc(start[i]); mx[i] = (int)trunc(end[i]); } else { mn[i] = (int)trunc(end[i]); mx[i] = (int)trunc(start[i]); } mn[i] -= 1; mx[i] += 1; } vsub(d, end, start); } while (0)
  BOUNDS();
  for (int i = 0; i < 3; i++) if ((float)mx[i] <= -vr || vr <= (float)mn[i]) return -1;
  double dmn[3] = { mn[0], mn[1], mn[2] }, dmx[3] = { mx[0], mx[1], mx[2] };
  FOR_TRIS(cl, dmn, dmx, 0, t)
    if (TFL(t) & filt) continue;
    if (TVI(t,0,0) < mn[0] && TVI(t,1,0) < mn[0] && TVI(t,2,0) < mn[0]) continue;
    if (TVI(t,0,0) > mx[0] && TVI(t,1,0) > mx[0] && TVI(t,2,0) > mx[0]) continue;
    if (TVI(t,0,2) < mn[2] && TVI(t,1,2) < mn[2] && TVI(t,2,2) < mn[2]) continue;
    if (TVI(t,0,2) > mx[2] && TVI(t,1,2) > mx[2] && TVI(t,2,2) > mx[2]) continue;
    if (TVI(t,0,1) < mn[1] && TVI(t,1,1) < mn[1] && TVI(t,2,1) < mn[1]) continue;
    if (TVI(t,0,1) > mx[1] && TVI(t,1,1) > mx[1] && TVI(t,2,1) > mx[1]) continue;
    float t0[3] = { TV(t,0,0), TV(t,0,1), TV(t,0,2) };
    float n[3] = { TLN(t,0), TLN(t,1), TLN(t,2) };
    float ls[3], le[3]; vsub(ls, start, t0); vsub(le, end, t0); float a = dot(ls, n), b = dot(le, n);
    if (!(a >= 0 && b >= 0) && !(a <= 0 && b <= 0)) {
      if ((TFL(t) & 0x10000) && a < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; }
      float nd = dot(n, d); float p = dot(t0, n);
      if (nd == 0) continue;
      float tt = (-(dot(n, start) - p)) / nd;
      if (tt <= 0 || tt >= 1) continue;
      float cur[3] = { start[0] + tt * d[0], start[1] + tt * d[1], start[2] + tt * d[2] };
      int pa = absf(n[0]) > absf(n[1]) ? 0 : 1; pa = absf(n[2]) > absf(n[pa]) ? 2 : pa;
      int i1 = (pa + 1) % 3, i2 = (pa + 2) % 3;
      float f0 = cur[i1] - t0[i1], f1 = TAB(t,i1), f2 = TAC(t,i1);
      float e0 = cur[i2] - t0[i2], e1 = TAB(t,i2), e2 = TAC(t,i2);
      float den = f1 * e2 - e1 * f2;
      float u = (f0 * e2 - e0 * f2) / den;
      if (u < 0 || 1 < u) continue;
      float ww = (f1 * e0 - e1 * f0) / den;
      if (ww < 0 || ww > 1) continue;
      if (u + ww > 1) continue;
      res = t; VCP(end, cur);
      float nn[3]; normalize(nn, n); VCP(normal_out, nn);
      BOUNDS();
    }
  END_TRIS
#undef BOUNDS
  store(RP, w, res);
  return res;
}

#define MAXACT 101
typedef struct { int t; float n[3]; } Act;
static int fast_check(RA, int cl, const float *p1, const float *p2, const float *vel, float margin, uint filt, Act *act) {
  float mn[3], mx[3];
  for (int i = 0; i < 3; i++) { if (p1[i] < p2[i]) { mn[i] = p1[i]; mx[i] = p2[i]; } else { mn[i] = p2[i]; mx[i] = p1[i]; } mn[i] = mn[i] - margin; mx[i] = mx[i] + margin; }
  float vr = CLF[cl];
  for (int i = 0; i < 3; i++) if (mx[i] <= -vr || mn[i] >= vr) return -1;
  double dmn[3] = { mn[0], mn[1], mn[2] }, dmx[3] = { mx[0], mx[1], mx[2] }; int na = 0;
  FOR_TRIS(cl, dmn, dmx, 1, t)
    if (TFL(t) & filt) continue;
    if (TMIN(t,0) > mx[0] || TMAX(t,0) < mn[0]) continue; if (TMIN(t,1) > mx[1] || TMAX(t,1) < mn[1]) continue; if (TMIN(t,2) > mx[2] || TMAX(t,2) < mn[2]) continue;
    float n[3] = { TUN(t,0), TUN(t,1), TUN(t,2) };
    if (TFL(t) & 0x10000) { float t0[3] = { TV(t,0,0), TV(t,0,1), TV(t,0,2) }; float s[3]; vsub(s, p1, t0); if (dot(s, n) < 0) { n[0] = -n[0]; n[1] = -n[1]; n[2] = -n[2]; } }
    else if (dot(n, vel) > 0) continue;
    act[na].t = t; VCP(act[na].n, n); na++;
    if (na > 100) return na;
  END_TRIS
  return na;
}
static int iteration(RA, const Act *act, int na, const float *pos, float radius, float *nsum) {
  int coll = -1; nsum[0] = nsum[1] = nsum[2] = 0; double rd = (double)radius - 0.5; float r2 = radius * radius;
  for (int k = 0; k < na; k++) {
    int t = act[k].t; float tc[3][3]; gtri(RP, t, tc); const float *n = act[k].n;
    float s0[3]; vsub(s0, pos, tc[0]); float theta = dot(s0, n);
    if (-rd >= theta || theta >= rd) continue;
    float nl = lensq(n); if (nl == 0) continue; nl = (-theta) / nl;
    float pp[3] = { pos[0] + nl * n[0], pos[1] + nl * n[1], pos[2] + nl * n[2] };
    int pa = absf(n[0]) > absf(n[1]) ? 0 : 1; pa = absf(n[2]) > absf(n[pa]) ? 2 : pa; int i1 = (pa + 1) % 3, i2 = (pa + 2) % 3;
    float a0 = pp[i1] - tc[0][i1], a1 = TAB(t,i1), a2 = TAC(t,i1), b0 = pp[i2] - tc[0][i2], b1 = TAB(t,i2), b2 = TAC(t,i2);
    float den = a1 * b2 - b1 * a2; float u = (a0 * b2 - b0 * a2) / den; float ww = (a1 * b0 - b1 * a0) / den;
    if (0 <= u && u <= 1 && 0 <= ww && ww <= 1 && 0 <= (1.0f - (u + ww))) { coll = k; vadd(nsum, nsum, n); continue; }
    int hit = 0; float s[3][3];
    for (int i = 0; i < 3; i++) { vsub(s[i], pos, tc[i]); if (lensq(s[i]) < r2) { coll = k; vadd(nsum, nsum, n); hit = 1; break; } }
    if (hit) continue;
    for (int i = 0; i < 3; i++) { float e[3]; vsub(e, tc[(i + 1) % 3], tc[i]); float el = lensq(e); normalize(e, e); float d0 = dot(e, s[i]);
      if (0 <= d0 && d0 * d0 <= el) { float q[3] = { s[i][0] - d0 * e[0], s[i][1] - d0 * e[1], s[i][2] - d0 * e[2] };
        if (lensq(q) < r2) { coll = k; vadd(nsum, nsum, n); break; } } }
  }
  return coll;
}
static int cl_moving_sphere(RA, World *w, int cl, const float *p1, float *p2, float radius, float *normal_out, int steps, uint filt) {
  float vel[3]; vsub(vel, p2, p1); Act act[MAXACT + 1];
  int na = fast_check(RP, cl, p1, p2, vel, (float)((double)radius + 0.5), filt, act);
  if (na <= 0) return -1;
  float tn[3]; int coll = iteration(RP, act, na, p2, radius, tn); if (coll < 0) return -1;
  float normal[3]; VCP(normal, tn); float dist_[3]; vsub(dist_, p2, p1); VCP(p2, p1);
  double start = 0, end = 1;
  for (int s = 0; s < steps; s++) {
    float cur = (float)((start + end) * 0.5); float cp[3] = { p1[0] + cur * dist_[0], p1[1] + cur * dist_[1], p1[2] + cur * dist_[2] };
    float tn2[3]; int c2 = iteration(RP, act, na, cp, radius, tn2);
    if (c2 >= 0) { VCP(normal, tn2); end = cur; coll = c2; } else { VCP(p2, cp); start = cur; }
  }
  normalize(normal, normal); VCP(normal_out, normal);
  store(RP, w, act[coll].t); return act[coll].t;
}
static int cl_sphere(RA, World *w, int cl, const float *pos, float radius, float *normal_out, uint filt) {
  double rp = (double)radius + 0.5; float mn[3], mx[3]; for (int i = 0; i < 3; i++) { mn[i] = (float)(pos[i] - rp); mx[i] = (float)(pos[i] + rp); }
  float vr = CLF[cl];
  for (int i = 0; i < 3; i++) if (mx[i] <= -vr || mn[i] >= vr) return -1;
  int matched = -1; float acc[3] = { 0, 0, 0 }; double rd = (double)radius - 0.5; float r2 = radius * radius;
  double dmn[3] = { mn[0], mn[1], mn[2] }, dmx[3] = { mx[0], mx[1], mx[2] };
  FOR_TRIS(cl, dmn, dmx, 1, t)
    if (TFL(t) & filt) continue;
    if (mx[0] < TMIN(t,0) || TMAX(t,0) < mn[0]) continue; if (mx[1] < TMIN(t,1) || TMAX(t,1) < mn[1]) continue; if (mx[2] < TMIN(t,2) || TMAX(t,2) < mn[2]) continue;
    float n[3] = { TUN(t,0), TUN(t,1), TUN(t,2) };
    if (n[0] == 0 && n[1] == 0 && n[2] == 0) continue;
    float tc[3][3]; gtri(RP, t, tc);
    float s0[3]; vsub(s0, pos, tc[0]); float th = dot(s0, n);
    if (th <= -rd || rd <= th) continue;
    float l2 = lensq(n); if (l2 == 0) continue; float k = (-th) / l2;
    float pp[3] = { pos[0] + k * n[0], pos[1] + k * n[1], pos[2] + k * n[2] };
    int pa = absf(n[0]) > absf(n[1]) ? 0 : 1; pa = absf(n[2]) > absf(n[pa]) ? 2 : pa; int i1 = (pa + 1) % 3, i2 = (pa + 2) % 3;
    float a0 = pp[i1] - tc[0][i1], a1 = TAB(t,i1), a2 = TAC(t,i1), b0 = pp[i2] - tc[0][i2], b1 = TAB(t,i2), b2 = TAC(t,i2);
    float den = a1 * b2 - b1 * a2; float u = (a0 * b2 - b0 * a2) / den;
    if (0 <= u && u <= 1) { float ww = (a1 * b0 - b1 * a0) / den; if (0 <= ww && ww <= 1 && u + ww <= 1) { matched = t; vadd(acc, acc, n); continue; } }
    int hit = 0; float s[3][3];
    for (int i = 0; i < 3; i++) { vsub(s[i], pos, tc[i]); if (lensq(s[i]) < r2) { matched = t; vadd(acc, acc, n); hit = 1; break; } }
    if (hit) continue;
    for (int i = 0; i < 3; i++) { float e[3]; vsub(e, tc[(i + 1) % 3], tc[i]); float el = lensq(e); normalize(e, e); float d0 = dot(e, s[i]);
      if (d0 >= 0 && d0 * d0 <= el) { float q[3] = { s[i][0] - d0 * e[0], s[i][1] - d0 * e[1], s[i][2] - d0 * e[2] };
        if (lensq(q) < r2) { matched = t; vadd(acc, acc, n); break; } } }
  END_TRIS
  if (matched >= 0) { float nn[3]; normalize(nn, acc); VCP(normal_out, nn); }
  store(RP, w, matched); return matched;
}

// ---- props
#define PMAT(p, which, i, j) PF[(p) * 53 + 5 + (which) * 16 + (i) * 4 + (j)]
static void mtx_apply(RA, float *o, int p, int which, const float *v) { float r[3]; for (int i = 0; i < 3; i++) { float a = v[0] * PMAT(p,which,0,i), b = v[1] * PMAT(p,which,1,i), c = v[2] * PMAT(p,which,2,i); float s = a + b; s = s + c; r[i] = s + PMAT(p,which,3,i); } VCP(o, r); }
static float dist_to_line(const float *s, const float *e, const float *p) {
  float dir[3]; vsub(dir, e, s); float L = sqrt(lensq(dir)); if (L < 0.01) return vdist(s, p);
  float off[3]; vsub(off, p, s); float pd = sqrt(lensq(off)); if (pd < 0.01) return pd;
  float pf = dot(dir, off) / (L * pd); float pr = (pf * pd) / L;
  float q[3] = { s[0] + dir[0] * pr, s[1] + dir[1] * pr, s[2] + dir[2] * pr }; return vdist(q, p);
}
static int point_on_line(const float *pt, float margin, const float *s, const float *e) {
  if (margin <= dist_to_line(s, e, pt)) return 0;
  float mid[3] = { (s[0] + e[0]) / 2.0f, (s[1] + e[1]) / 2.0f, (s[2] + e[2]) / 2.0f };
  if (vdist(mid, s) + margin <= vdist(mid, pt)) return 0; return 1;
}
static void cube_range(const float *p1, const float *p2, float margin, int *mn, int *mx) {
  for (int i = 0; i < 3; i++) {
    float a = p1[i] <= p2[i] ? p1[i] : p2[i]; float t = a - margin; mn[i] = (int)trunc(0 <= t ? t / 1000.0f : t / 1000.0f + -1.0f);
    a = p2[i] <= p1[i] ? p1[i] : p2[i]; t = a + margin; mx[i] = (int)trunc(t >= 0 ? t / 1000.0f : t / 1000.0f + -1.0f);
  }
}
#define MAXPV 64
static int props_for(RA, const float *p1, const float *p2, float margin, int zyx, int *out) {
  int n = 0; if (!GR[3]) return 0; int mn[3], mx[3]; cube_range(p1, p2, margin, mn, mx);
  int ng = GR[4], go = GR[6], gi = GR[7], gl = GR[8];
#define ADDC(X, Y, Z) do { for (int g = 0; g < ng; g++) if (GR[go + g * 5] == (X) && GR[go + g * 5 + 1] == (Y) && GR[go + g * 5 + 2] == (Z)) { for (int q = 0; q < GR[go + g * 5 + 4] && n < MAXPV; q++) out[n++] = GR[gi + GR[go + g * 5 + 3] + q]; break; } } while (0)
  if (zyx) { for (int z = mn[2]; z <= mx[2]; z++) for (int y = mn[1]; y <= mx[1]; y++) for (int x = mn[0]; x <= mx[0]; x++) ADDC(x, y, z); }
  else { for (int x = mn[0]; x <= mx[0]; x++) for (int y = mn[1]; y <= mx[1]; y++) for (int z = mn[2]; z <= mx[2]; z++) ADDC(x, y, z); }
#undef ADDC
  for (int q = 0; q < GR[5] && n < MAXPV; q++) out[n++] = GR[gl + q];
  return n;
}
static void store_back(RA, World *w, int p) { if (w->has_stored) for (int k = 0; k < 3; k++) mtx_apply(RP, w->stored[k], p, 1, w->stored[k]); }
static int bk_line(RA, World *w, const float *start, float *end, float *n, uint filt) {
  int res; int opa = GR[1], xlu = GR[2];
  if (xlu >= 0) { int o = -1; if ((filt & 0x80001F00u) != 0x80001F00u) o = cl_line(RP, w, opa, start, end, n, filt); int x = cl_line(RP, w, xlu, start, end, n, filt); res = x >= 0 ? x : o; }
  else res = cl_line(RP, w, opa, start, end, n, filt);
  if (GR[3]) { int idx[MAXPV]; int np = props_for(RP, start, end, RF[0], 1, idx);
    for (int q = 0; q < np; q++) { int p = idx[q]; float pos[3] = { PF[p * 53], PF[p * 53 + 1], PF[p * 53 + 2] };
      if (!point_on_line(pos, PF[p * 53 + 4], start, end)) continue;
      float os[3], oe[3]; mtx_apply(RP, os, p, 0, start); mtx_apply(RP, oe, p, 0, end); int t = cl_line(RP, w, PI[p * 4], os, oe, n, filt); if (t < 0) continue;
      mtx_apply(RP, end, p, 1, oe); mtx_apply(RP, n, p, 2, n); store_back(RP, w, p); res = t; } }
  return res;
}
static int bk_moving_sphere(RA, World *w, const float *p1, float *p2, float radius, float *n, int steps, uint filt) {
  int opa = GR[1], xlu = GR[2];
  int o = cl_moving_sphere(RP, w, opa, p1, p2, radius, n, steps, filt); int res = o;
  if (xlu >= 0) { int x = cl_moving_sphere(RP, w, xlu, p1, p2, radius, n, steps, filt); res = x >= 0 ? x : o; }
  if (GR[3]) { int idx[MAXPV]; int np = props_for(RP, p1, p2, radius + RF[0], 0, idx);
    for (int q = 0; q < np; q++) { int p = idx[q]; float pos[3] = { PF[p * 53], PF[p * 53 + 1], PF[p * 53 + 2] }; float sc = PF[p * 53 + 3];
      if (PF[p * 53 + 4] <= vdist(p2, pos) - radius) continue;
      float o1[3], o2[3]; mtx_apply(RP, o1, p, 0, p1); mtx_apply(RP, o2, p, 0, p2); int t = cl_moving_sphere(RP, w, PI[p * 4], o1, o2, radius / sc, n, steps, filt); if (t < 0) continue;
      mtx_apply(RP, p2, p, 1, o2); mtx_apply(RP, n, p, 2, n); store_back(RP, w, p); res = t; } }
  return res;
}
static int bk_sphere(RA, World *w, float *pos, float radius, float *n, uint filt) {
  int opa = GR[1], xlu = GR[2];
  int o = cl_sphere(RP, w, opa, pos, radius, n, filt); int res = o;
  if (xlu >= 0) { int x = cl_sphere(RP, w, xlu, pos, radius, n, filt); res = x >= 0 ? x : o; }
  if (GR[3]) { int idx[MAXPV]; int np = props_for(RP, pos, pos, radius + RF[0], 0, idx);
    for (int q = 0; q < np; q++) { int p = idx[q]; float pp[3] = { PF[p * 53], PF[p * 53 + 1], PF[p * 53 + 2] }; float sc = PF[p * 53 + 3];
      if (PF[p * 53 + 4] <= vdist(pos, pp) - radius) continue;
      float oc[3]; mtx_apply(RP, oc, p, 0, pos); int t = cl_sphere(RP, w, PI[p * 4], oc, radius / sc, n, filt); if (t < 0) continue;
      mtx_apply(RP, pos, p, 1, oc); mtx_apply(RP, n, p, 2, n); store_back(RP, w, p); res = t; } }
  return res;
}

// ---- tracker
typedef struct { int mode; float posZ; float unk1C[3]; int has28; float unk28[3]; float posX, posY; float norm[3];
  uint unk4C; int unk50; uint unk54; int unk58, unk59, unk5A, unk5B, unk5C, unk5D, timer_odd; } Tracker;
static void tracker_init(Tracker *t, const float *unk28) {
  t->mode = 2; t->posZ = 56.0f; t->unk1C[0] = t->unk1C[1] = t->unk1C[2] = 0; t->has28 = 0; t->posX = -9000.0f; t->posY = -10000.0f; t->norm[0] = 0; t->norm[1] = 1; t->norm[2] = 0;
  t->unk4C = 0; t->unk50 = 0; t->unk54 = 0x400000; t->unk58 = t->unk59 = t->unk5A = t->unk5B = t->unk5C = t->unk5D = t->timer_odd = 0;
  if (unk28) { t->has28 = 1; VCP(t->unk28, unk28); } else { t->unk28[0] = t->unk28[1] = t->unk28[2] = 0; }
}
static void tr_set_mode(Tracker *t, int m) { if (m == 1) t->unk5D = 5; if (m == 4) t->unk5C = 1; t->mode = m; }
static void tr_set_floor(Tracker *t, float y, uint flags, int unk14, const float *n) { t->unk58 = 1; t->unk4C = flags; t->unk50 = unk14; t->posX = y; VCP(t->norm, n); }
static void tr_no_floor(Tracker *t) { float n[3] = { 0, 1, 0 }; tr_set_floor(t, -9000.0f, 0, 0, n); }
static void tr_set_water(Tracker *t, float y) { t->unk59 = 1; t->posY = y; }
static void tr_no_water(Tracker *t) { tr_set_water(t, -10000.0f); }
typedef struct { float n[3]; float y; uint flags; int unk14; } Ray;
static int tr_ray(RA, World *w, const float *pos, float a1, float a2, uint filt, Ray *r) {
  float s[3], e[3]; VCP(s, pos); s[1] = s[1] + a1; VCP(e, pos); e[1] = e[1] + a2; r->n[0] = r->n[1] = r->n[2] = 0;
  int t = bk_line(RP, w, s, e, r->n, filt); r->y = e[1]; r->flags = t >= 0 ? TFL(t) : 0; r->unk14 = t >= 0 ? TU6(t) : 0; return t;
}
static int tr_ray500(RA, World *w, const float *pos, float a1, float a2, uint filt, Ray *r) {
  if (absf(a2 - a1) > 500) {
    int t;
    if (a1 < a2) { t = tr_ray(RP, w, pos, a1, a1 + 500.0f, filt, r); if (t < 0) t = tr_ray(RP, w, pos, (a1 + 500.0f) - 1.0f, a2, filt, r); }
    else { t = tr_ray(RP, w, pos, a1, a1 - 500.0f, filt, r); if (t < 0) t = tr_ray(RP, w, pos, (a1 - 500.0f) + 1.0f, a2, filt, r); }
    return t;
  }
  return tr_ray(RP, w, pos, a1, a2, filt, r);
}
static int tr_classify(Tracker *t) {
  if (t->unk59 == 0) return 2; if (t->unk59 != 0 && t->unk58 == 0) return 4; if (t->posY < t->unk1C[1]) return 2;
  float d = t->posY - t->posX; if (d < -20) return 2; if (d > 100) return 4; return 3;
}
#define WATERF 0xF800FF0Fu
static void tr_mode2(RA, Tracker *T, World *w) {
  float p[3]; VCP(p, T->unk1C); float sp64 = T->posZ; int sp30 = 0; Ray r;
  float dd = T->unk28[1] - T->unk1C[1]; float top = dd > 150 ? dd : 150.0f;
  int t = tr_ray500(RP, w, p, top + 10.0f, -5.0f, WATERF, &r);
  if (t >= 0) { tr_set_water(T, r.y); sp30 = 1; }
  t = tr_ray500(RP, w, p, sp64, -1300.0f, T->unk54, &r);
  if (t < 0) { tr_no_floor(T); if (!sp30) tr_no_water(T); else if (T->unk1C[1] < T->posY) tr_set_mode(T, 3); return; }
  if (TFL(t) & 0x1E0000) {
    tr_set_water(T, r.y); if (T->posX < T->posY && T->unk1C[1] < T->posY) tr_set_mode(T, 3);
    t = tr_ray500(RP, w, p, sp64, -450.0f, 0x1E0000 | T->unk54, &r);
    if (t < 0) tr_no_floor(T); else if (r.n[1] >= 0) tr_set_floor(T, r.y, r.flags, r.unk14, r.n);
  } else {
    if (r.n[1] < 0 && !(TFL(t) & 0x10000)) {
      sp64 = r.y - p[1]; t = tr_ray500(RP, w, p, sp64 - 1.0f, sp64 - 1300.0f, T->unk54 | 0x1E0000, &r);
      if (t >= 0) tr_set_floor(T, r.y, r.flags, r.unk14, r.n); else tr_no_floor(T);
    } else { tr_set_floor(T, r.y, r.flags, r.unk14, r.n); if (sp30) tr_set_mode(T, 3); else tr_no_water(T); }
  }
}
static void tr_mode3(RA, Tracker *T, World *w) {
  float p[3]; VCP(p, T->unk1C); Ray r; int t = tr_ray500(RP, w, p, 100.0f, -1300.0f, T->unk54 | 0x1E0000, &r);
  if (t >= 0 && r.n[1] >= 0) tr_set_floor(T, r.y, r.flags, r.unk14, r.n);
  float d = T->posY - p[1]; t = tr_ray500(RP, w, p, d + 50.0f, d - 50.0f, WATERF, &r);
  if (t >= 0) tr_set_water(T, r.y); int m = tr_classify(T); if (m != 3) tr_set_mode(T, m);
}
static void tr_mode4(RA, Tracker *T, World *w) {
  float p[3]; VCP(p, T->unk1C); int high = (T->unk1C[1] - T->posX) > 120.0f ? 1 : 0; int odd = T->timer_odd; Ray r;
  if (high == 0 || odd != 0) { T->unk59 = T->unk5B; int t = tr_ray500(RP, w, p, 60.0f, -390.0f, T->unk54 | 0x1E0000, &r);
    if (t >= 0) { if (r.n[1] >= 0) tr_set_floor(T, r.y, r.flags, r.unk14, r.n); } else tr_no_floor(T); }
  if (high == 0 || odd == 0) { T->unk58 = T->unk5A; float d = T->posY - p[1]; int t = tr_ray500(RP, w, p, d + 70.0f, d - 70.0f, WATERF, &r);
    if (t >= 0) { tr_set_water(T, r.y); T->unk5C = 1; } else if (T->unk5C != 0) { T->unk5C = 0; T->unk59 = 1; } }
  int m = tr_classify(T); if (m != 4) tr_set_mode(T, m);
}
static void tr_update(RA, Tracker *T, World *w) {
  if (!T->has28) { T->has28 = 1; VCP(T->unk28, T->unk1C); }
  T->unk5A = T->unk58; T->unk5B = T->unk59; T->unk58 = T->unk59 = 0;
  if (T->mode == 1 || T->unk5D != 0) { T->unk5D = (T->unk5D - 1) & 0xFF; Ray r; int t = tr_ray(RP, w, T->unk1C, -100.0f, 7000.0f, WATERF, &r); if (t >= 0) tr_set_water(T, r.y); tr_set_mode(T, t >= 0 ? 3 : 2); }
  if (T->mode == 2) tr_mode2(RP, T, w); else if (T->mode == 3) tr_mode3(RP, T, w); else if (T->mode == 4) tr_mode4(RP, T, w);
  VCP(T->unk28, T->unk1C);
}

// ---- predict
typedef struct { float u0[3], uC[3], u34[3], u28[3], u1C[3]; int u18; int u8C; } Iter;
typedef struct { int hits, held; float result[3]; int grounded, grounded_from_floor, hold_counter_after; } Pred;
static void predict(RA, __global const ushort *ACOS, World *w, const float *old_in, const float *target, int grounded, int hold_counter, Tracker *tr, Pred *out) {
  float h = 80.0f, r = 35.0f; uint marker_filter = 0x400000; uint filt = marker_filter | 0x1E0000;
  float old[3], tgt[3], d238[3]; VCP(old, old_in); VCP(tgt, target); vsub(d238, tgt, old);
  tr->unk54 = marker_filter;
  int stg = grounded ? 1 : 0;
#define FLOOR_SNAP(pos) do { VCP(tr->unk1C, pos); tr->unk54 = marker_filter; tr_update(RP, tr, w); \
    float fy = tr->posX; float ny_ = tr->norm[1]; int prev_ = stg; stg = 0; \
    if (!(ny_ < 0.432)) { \
      if ((pos)[1] <= fy) { (pos)[1] = fy; stg = 1; } \
      else if (prev_ != 0 && d238[1] < 0) { \
        if (ny_ < 0.9) { if ((pos)[1] < fy + 30.0f) { (pos)[1] = fy; stg = 1; } } \
        else if ((pos)[1] < fy + 5.0f) { (pos)[1] = fy; stg = 1; } } } } while (0)
  float sp390[3]; VCP(sp390, old); float c[3] = { old[0], old[1] + h, old[2] }; float nrm[3] = { 0, 0, 0 };
  if (bk_sphere(RP, w, c, r, nrm, filt) >= 0) {
    sp390[0] = old[0] + nrm[0] * r; sp390[1] = old[1] + nrm[1] * r; sp390[2] = old[2] + nrm[2] * r; VCP(old, sp390);
    float a[3], b[3]; VCP(a, old); VCP(b, old); a[1] = a[1] + 100.0f; b[1] = b[1] - 500.0f; float n2[3] = { 0, 0, 0 };
    int t2 = bk_line(RP, w, a, b, n2, filt);
    if (t2 >= 0 && (!(n2[1] < 0) || (TFL(t2) & 0x10000)) && old[1] < b[1]) old[1] = b[1];
  }
  Iter P[6]; int last204 = -1; int count = 0; int i = 0;
  while (i < 5) {
    Iter *cur = &P[i]; Iter *prev = i ? &P[i - 1] : 0;
    if (i) { VCP(cur->u0, prev->u0); VCP(cur->uC, prev->uC); } else { VCP(cur->u0, tgt); VCP(cur->uC, old); }
    cur->u18 = -1; cur->u8C = 0;
    float *u0 = cur->u0, *uC = cur->uC; float sp364[3]; VCP(sp364, u0); float sp380[3]; vsub(sp380, u0, uC);
    float tf = r * 2.0f - 4.0f; int line_hit = -1;
    if (lensq(sp380) > tf * tf) {
      float sp38c = u0[1]; float s34[3], s28[3]; VCP(s34, uC); VCP(s28, u0); s34[1] = s34[1] + h; s28[1] = s28[1] + h;
      float s20[3]; VCP(s20, s28); float dv[3]; vsub(dv, s20, s34); float s2c[3]; set_length(s2c, dv, r - 1.0f); vadd(s20, s20, s2c); float n44[3] = { 0, 0, 0 };
      line_hit = bk_line(RP, w, s34, s20, n44, filt);
      if (line_hit >= 0) { vsub(s20, s20, s2c); VCP(s28, s20); s28[1] = s28[1] - h; VCP(u0, s28);
        float spn[3]; normalize(spn, sp380); if (dot(spn, n44) > 0) { line_hit = -1; VCP(u0, sp364); } }
      if (line_hit >= 0) { if (n44[1] >= 0 && n44[1] < 0.02) u0[1] = sp38c; }
    }
    FLOOR_SNAP(u0); cur->u8C = stg;
    cur->u34[0] = uC[0]; cur->u34[1] = h + uC[1]; cur->u34[2] = uC[2]; cur->u28[0] = u0[0]; cur->u28[1] = h + u0[1]; cur->u28[2] = u0[2];
    float n1c[3] = { 0, 0, 0 }; int hit = bk_moving_sphere(RP, w, cur->u34, cur->u28, r, n1c, 3, filt);
    cur->u18 = hit; VCP(cur->u1C, n1c);
    if (hit < 0) break;
    count++; last204 = hit;
    if (i == 2) {
      if (hit == P[0].u18 && hit != prev->u18) { float s[3]; vadd(s, cur->u1C, prev->u1C); normalize(cur->u1C, s); }
      if (cur->u18 == P[0].u18) {
        if (cur->u18 == prev->u18 && w->has_stored) {
          float u68[3][3]; for (int k = 0; k < 3; k++) VCP(u68[k], w->stored[k]); float s380[3]; project_on_plane(s380, u0, u68); float dd[3]; vsub(dd, u0, s380); float s3a0[3]; set_length(s3a0, dd, r + 1.0f); vadd(s380, s380, s3a0);
          if (!(TFL(cur->u18) & 0x10000)) { float a[3] = { s380[0], s380[1] + h, s380[2] }, b[3] = { u0[0], u0[1] + h, u0[2] };
            int hh = bk_moving_sphere(RP, w, a, b, r, cur->u1C, 3, filt); if (hh >= 0) { u0[0] = b[0]; u0[1] = b[1] - h; u0[2] = b[2]; } cur->u18 = hh; }
          else { VCP(u0, s380); }
        }
      }
    }
    if (cur->u8C == 0 && cur->u18 >= 0 && d238[1] < 0) {
      if (absf(cur->u1C[1]) < 0.01 && w->has_stored) {
        float u68[3][3]; for (int k = 0; k < 3; k++) VCP(u68[k], w->stored[k]); float s380[3]; project_on_plane(s380, u0, u68); float sc[3]; vscale(sc, cur->u1C, r + 1.0f); float s374[3]; vadd(s374, s380, sc);
        float a[3] = { s374[0], s374[1] + h, s374[2] }, b[3] = { s380[0], s380[1] + h, s380[2] };
        int hh = bk_moving_sphere(RP, w, a, b, r, cur->u1C, 3, filt); if (hh >= 0) { s380[0] = b[0]; s380[1] = b[1] - h; s380[2] = b[2]; }
        cur->u18 = hh; u0[0] = s380[0]; u0[2] = s380[2];
      }
    }
    if (cur->u1C[1] > 0.999 && cur->u18 >= 0) {
      float u68[3][3]; for (int k = 0; k < 3; k++) VCP(u68[k], w->stored[k]); float nearp[3]; nearest_on_edges(ACOS, nearp, u0, u68);
      float s[3] = { u0[0] - nearp[0], 0, u0[2] - nearp[2] }; set_length(s, s, 1.0f + r); vadd(s, s, nearp);
      u0[0] = s[0]; u0[2] = s[2];
    } else if (is_nonzero(cur->u1C)) {
      float a[3], b[3], dd[3]; vsub(a, u0, uC); vsub(b, cur->u28, cur->u34); vsub(dd, a, b); float ph = -dot(cur->u1C, dd); ph = (5 > ph) ? 5.0f : ph;
      u0[0] = u0[0] + ph * cur->u1C[0]; u0[1] = u0[1] + ph * cur->u1C[1]; u0[2] = u0[2] + ph * cur->u1C[2];
    }
    i++;
  }
#undef FLOOR_SNAP
  int held = (i == 5); int falling_hold = held && stg == 0 && last204 >= 0 && tgt[1] < old[1];
  if (held) VCP(out->result, sp390); else VCP(out->result, P[i].u0);
  int grounded_out = stg; if (hold_counter == 3) grounded_out = 1;
  out->hits = count; out->held = held; out->grounded = grounded_out; out->grounded_from_floor = stg;
  out->hold_counter_after = falling_hold ? (hold_counter + 1 < 3 ? hold_counter + 1 : 3) : 0;
}

// ---- simulate: rows -> tags (0 FREE 1 POP 2 LAND 3 HOLD), returns nrows; also holds/first_hold/kind via out params
typedef struct { float dt, gravity, terminal; } Step;
static int simulate(RA, __global const ushort *ACOS, const float *pos_in, const float *vel_in, const Step *steps, int nsteps, int stop_after_exit,
                    int *tags, int *hitsv, float *res, int *nholds, int *first_hold, int *kind, float *lastres) {
  World w; w.has_stored = 0; Tracker tr; tracker_init(&tr, pos_in); float pos[3], vel[3]; VCP(pos, pos_in); VCP(vel, vel_in);
  int grounded = 0, hold_counter = 0, nrows = 0, have_held = 0; float held_y = 0; int fh = -1, ex = -1, holds = 0; float exy = 0; int extag = 0;
  for (int k = 0; k < nsteps; k++) {
    float vx = vel[0], vy = vel[1], vz = vel[2]; float dt = steps[k].dt;
    if (absf(vx) < 0.0001) vx = 0; if (absf(vz) < 0.0001) vz = 0;
    vy = vy + dt * steps[k].gravity; if (vy < steps[k].terminal) vy = steps[k].terminal;
    float d0 = vx * dt, d1 = vy * dt, d2 = vz * dt; float tgt[3] = { pos[0] + d0, pos[1] + d1, pos[2] + d2 }; vel[0] = vx; vel[1] = vy; vel[2] = vz;
    Pred r; predict(RP, ACOS, &w, pos, tgt, grounded, hold_counter, &tr, &r);
    int tag;
    if (r.held) { tag = 3; held_y = r.result[1]; have_held = 1; } else if (r.hits > 0) tag = 1; else if (r.grounded_from_floor) tag = have_held ? 1 : 2; else tag = 0;
    grounded = r.grounded; hold_counter = r.hold_counter_after;
    if (grounded && vel[1] < 0) vel[1] = -1.0f;
    if (tags) { tags[nrows] = tag; hitsv[nrows] = r.hits; res[nrows * 3] = r.result[0]; res[nrows * 3 + 1] = r.result[1]; res[nrows * 3 + 2] = r.result[2]; }
    if (tag == 3) { holds++; if (fh < 0) fh = nrows; } else if (fh >= 0 && ex < 0) { ex = nrows; extag = tag; exy = r.result[1]; }
    nrows++; VCP(pos, r.result);
    if (have_held && tag != 3) { stop_after_exit--; if (stop_after_exit <= 0) break; }
  }
  *nholds = holds; *first_hold = fh < 0 ? 0 : fh + 1;
  *kind = fh < 0 ? 0 : ex < 0 ? 1 : extag == 1 ? 2 : (exy < held_y ? 3 : 4);
  VCP(lastres, pos);
  return nrows;
}

// ---- kernels
// test cases: one per work item. P: in[0..] = kind(0), grounded, hc, old3, tgt3 ; S: kind(1), n, pos3, vel3, sae, dts[n] (gravity -2700, terminal -4000)
__kernel void k_cases(RA, __global const ushort *ACOS, __global const float *in, __global const int *inoff, __global float *out, int ncases) {
  int id = get_global_id(0); if (id >= ncases) return; __global const float *q = in + inoff[id]; __global float *o = out + id * 200;
  if (q[0] == 0) { float old[3] = { q[3], q[4], q[5] }, tgt[3] = { q[6], q[7], q[8] }; World w; w.has_stored = 0; Tracker tr; tracker_init(&tr, old); Pred r;
    predict(RP, ACOS, &w, old, tgt, (int)q[1], (int)q[2], &tr, &r); o[0] = r.hits; o[1] = r.held; o[2] = r.grounded; o[3] = r.hold_counter_after; o[4] = r.result[0]; o[5] = r.result[1]; o[6] = r.result[2]; }
  else { int n = (int)q[1]; float pos[3] = { q[2], q[3], q[4] }, vel[3] = { q[5], q[6], q[7] }; int sae = (int)q[8]; Step st[40]; for (int k = 0; k < n && k < 40; k++) { st[k].dt = q[9 + k]; st[k].gravity = -2700.0f; st[k].terminal = -4000.0f; }
    int tags[40], hv[40]; float res[120]; int nh, fh, kind; float last[3]; int nr = simulate(RP, ACOS, pos, vel, st, n, sae, tags, hv, res, &nh, &fh, &kind, last);
    o[0] = nr; o[1] = nh; o[2] = fh; o[3] = kind; for (int k = 0; k < nr; k++) { o[4 + k * 5] = tags[k]; o[5 + k * 5] = hv[k]; o[6 + k * 5] = res[k * 3]; o[7 + k * 5] = res[k * 3 + 1]; o[8 + k * 5] = res[k * 3 + 2]; } }
}
// 5-collision check: one work item per (spot, start, step) case; out = 1 if that single update holds
__constant int H5S[13] = { 20, 10, 5, 0, -5, -10, -15, -20, -25, -30, -35, -40, -45 }; __constant int H5T[4] = { 20, 30, 40, 55 };
__kernel void k_hit5(RA, __global const ushort *ACOS, __global const float *xs, __global const double *ys, __global const float *zs, __global uchar *out, int n) {
  int id = get_global_id(0); if (id >= n * 52) return; int sp = id / 52, c = id % 52; int i = c / 4, j = c % 4;
  float x = xs[sp], z = zs[sp]; double y = ys[sp];
  float a[3] = { x, (float)(y + H5S[i]), z }, t[3] = { x, (float)((y + H5S[i]) - H5T[j]), z };
  World w; w.has_stored = 0; Tracker tr; tracker_init(&tr, a); Pred r; predict(RP, ACOS, &w, a, t, 0, 0, &tr, &r); out[id] = r.held ? 1 : 0;
}
// beak-buster fast fall: one work item per (spot, case of 70); out = 1 if the case falls out of the map
// version timing (build with -DNTSC for NTSC): DT2 = a normal 2-frame update, DT3 = a 3-frame (lag) update, NUPD = updates per
// hold drop (about 1.2 s). PAL: 2/50 s and 3/50 s; NTSC: (float)(2.0/60) and (float)0.05 (the cap), as dt = min(frames/rate, cap).
#ifdef NTSC
#define DT2 0.03333333507180214f
#define DT3 0.05000000074505806f
#define DT1 0.01666666753590107f
#define NUPD 36
#else
#define DT2 0.04f
#define DT3 0.06f
#define DT1 0.02f
#define NUPD 30
#endif
__constant float FVY[7] = { -900, -1700, -2500, -3300, -4100, -4900, -5000 }; __constant float FDT[2] = { DT2, DT3 }; __constant double FFR[5] = { 0.1, 0.3, 0.5, 0.7, 0.9 };
// under the map (v2, 2026-11-12): a floor above the end point. A ray from 2 above the spot's floor down to 1 above the end point
// must hit an upward-facing triangle, at the end point or on all four sides of it 1 unit away. (v1 cast the ray from 3000 above
// the end point: indoors its first hit is the ceiling, and a straight fall ends right under its crack, where a vertical ray misses
// the floor, so most real clips were thrown away.)
static int floor_above(RA, float x, float z, double y, float ey) { World w; w.has_stored = 0; float s[3] = { x, (float)(y + 2), z }, t[3] = { x, (float)((double)ey + 1), z }, n[3] = { 0, 0, 0 };
  int h = bk_line(RP, &w, s, t, n, 0x400000 | 0x1E0000); return h >= 0 && n[1] > 0; }
static int under_map(RA, const float *e, double y) { if (floor_above(RP, e[0], e[2], y, e[1])) return 1;
  return floor_above(RP, e[0] + 1.0f, e[2], y, e[1]) && floor_above(RP, e[0] - 1.0f, e[2], y, e[1]) && floor_above(RP, e[0], e[2] + 1.0f, y, e[1]) && floor_above(RP, e[0], e[2] - 1.0f, y, e[1]); }
static int void_below(RA, const float *e) { World w; w.has_stored = 0; float s[3] = { e[0], (float)((double)e[1] + 10), e[2] }, t[3] = { e[0], (float)((double)e[1] - 20000), e[2] }, n[3] = { 0, 0, 0 };
  return bk_line(RP, &w, s, t, n, 0x400000 | 0x1E0000) < 0; }
__kernel void k_fast(RA, __global const ushort *ACOS, __global const float *xs, __global const double *ys, __global const float *zs, __global uchar *out, int n) {
  int id = get_global_id(0); if (id >= n * 70) return; int sp = id / 70, ci = id % 70; int vi = ci / 10, di = (ci / 5) % 2, fi = ci % 5;
  float x = xs[sp], z = zs[sp]; double y = ys[sp];
  float dt0 = FDT[di]; float vy0 = FVY[vi]; float vv = vy0 + dt0 * -20000.0f; if (vv < -5000.0f) vv = -5000.0f; float step = -(0.0f + vv * dt0);
  float pos[3] = { x, (float)(y + (double)step * FFR[fi]), z }, vel[3] = { 0, vy0, 0 };
  Step st[7]; st[0].dt = dt0; for (int k = 1; k < 7; k++) st[k].dt = DT2; for (int k = 0; k < 7; k++) { st[k].gravity = -20000.0f; st[k].terminal = -5000.0f; }
  int nh, fh, kind; float last[3]; simulate(RP, ACOS, pos, vel, st, 7, 99, 0, 0, 0, &nh, &fh, &kind, last);
  out[id] = (last[1] < y - 115 && under_map(RP, last, y) && void_below(RP, last)) ? 1 : 0;
}
// hold drops: one work item per (spot, drop). Outputs per item 12 floats: held, holds, then 5 candidates (lag, endY) for no lag
// and lag on updates first_hold..first_hold+3 (lag = -2 when skipped, endY = NaN when not a clip; lag + 1000 when the clip has no
// floor anywhere below it, i.e. falls out of the map)
__kernel void k_holds(RA, __global const ushort *ACOS, __global const float *xs, __global const double *ys, __global const float *zs,
                      __global const float *dh, __global const float *dvy, int ndrops, __global float *out, int n) {
  int id = get_global_id(0); if (id >= n * ndrops) return; int sp = id / ndrops, di = id % ndrops; __global float *o = out + (long)id * 12;
  float x = xs[sp], z = zs[sp]; double y = ys[sp];
  float pos[3] = { x, (float)(y + (double)dh[di]), z }, vel[3] = { 0, dvy[di], 0 };
  Step st[NUPD]; for (int k = 0; k < NUPD; k++) { st[k].dt = DT2; st[k].gravity = -2700.0f; st[k].terminal = -4000.0f; }
  int nh, fh, kind; float last[3]; simulate(RP, ACOS, pos, vel, st, NUPD, 99, 0, 0, 0, &nh, &fh, &kind, last);
  o[0] = nh ? 1 : 0; o[1] = nh; for (int k = 2; k < 12; k++) o[k] = 0;
  if (!nh) return;
  for (int k = -1; k < 4; k++) {
    float e[3]; int lag = -1;
    if (k < 0) { VCP(e, last); }
    else { int u = fh + k; if (u > NUPD) { o[2 + (k + 1) * 2] = -2; continue; } lag = u; for (int q = 0; q < NUPD; q++) st[q].dt = (q == u - 1) ? DT3 : DT2;
      int nh2, fh2, kind2; simulate(RP, ACOS, pos, vel, st, NUPD, 99, 0, 0, 0, &nh2, &fh2, &kind2, e); for (int q = 0; q < NUPD; q++) st[q].dt = DT2; }
    int clip = e[1] < y - 115 && under_map(RP, e, y);
    o[2 + (k + 1) * 2] = lag + (clip && void_below(RP, e) ? 1000 : 0); o[3 + (k + 1) * 2] = clip ? e[1] : NAN;
  }
}
// quick check for holds: one work item per spot; out = 1 if it may hold
__kernel void k_quick(RA, __global const ushort *ACOS, __global const float *xs, __global const double *ys, __global const float *zs, __global uchar *out, int n) {
  int id = get_global_id(0); if (id >= n) return; float x = xs[id], z = zs[id]; double y = ys[id]; out[id] = 0;
  { float a[3] = { x, (float)(y + 5), z }, t[3] = { x, (float)(y - 43), z }; World w; w.has_stored = 0; Tracker tr; tracker_init(&tr, a); Pred r; predict(RP, ACOS, &w, a, t, 0, 0, &tr, &r); if (r.hits >= 3) { out[id] = 1; return; } }
  for (int d = 5; d <= 45; d += 5) { float b[3] = { x, (float)(y - d), z }, e[3] = { x, (float)(y - d - 36), z }; World w; w.has_stored = 0; Tracker tr; tracker_init(&tr, b); Pred r;
    predict(RP, ACOS, &w, b, e, 0, 0, &tr, &r); if (r.held || r.hits >= 3) { out[id] = 1; return; } }
}

// ---- lower-floor cracks (the floor ray misses the seam but hits something below): does Banjo fall through?
// verdict of a fall: the first update that ends with the feet 5+ below the crack floor must be within 3 units (x / z) of the
// crack (he went down through it, not off an edge beside it); then 2 = the feet end more than 115 below the floor, 1 = 30..115
// below (dropped onto / into what is below the crack), 0 = did not go through. He can slide off what he lands on afterwards.
static int lower_v(const float *res, int nr, const float *last, float x, float z, double y) {
  int k = 0; for (; k < nr; k++) if (res[k * 3 + 1] < y - 5) break; if (k == nr) return 0;
  float dx = res[k * 3] - x, dz = res[k * 3 + 2] - z; if (dx * dx + dz * dz > 9.0f) return 0;
  return last[1] < y - 115 ? 2 : last[1] < y - 30 ? 1 : 0;
}
// rim cracks (fp = 1, v2): footprint rule as lowertest.js -- a fall counts only when it ends under the floor, i.e. there is floor at
// the crack's height (within 5, a triangle facing up more than 0.3) on all four sides of the end point 1 unit away; a fall at a
// ledge or platform lip that ends in front of its side wall is walking off the edge, not a clip
static int floor_at(RA, float x, float z, double y) { World w; w.has_stored = 0; float s[3] = { x, (float)(y + 5), z }, t[3] = { x, (float)(y - 5), z }, n[3] = { 0, 0, 0 };
  int h = bk_line(RP, &w, s, t, n, 0); return h >= 0 && n[1] > 0.3f; }
static int lower_vf(RA, const float *res, int nr, const float *last, float x, float z, double y, int fp) { int v = lower_v(res, nr, last, x, z, y);
  if (v && fp && !(floor_at(RP, last[0] + 1.0f, last[2], y) && floor_at(RP, last[0] - 1.0f, last[2], y) && floor_at(RP, last[0], last[2] + 1.0f, y) && floor_at(RP, last[0], last[2] - 1.0f, y))) v = 0;
  return v; }
// one work item per (spot, case). cases 0..ndrops-1: hold-census drops (no lag; if it holds, also one 3-frame update on each of the
// 4 updates from the first hold); ndrops..ndrops+69: beak-buster dives (as k_fast); ndrops+70: standing (feet on the spot, vy -1,
// gravity -2700, NUPD 2-frame updates). out per item 5 floats: held, holds, best verdict, its lag update (-1 none), its end y.
__kernel void k_lower(RA, __global const ushort *ACOS, __global const float *xs, __global const double *ys, __global const float *zs,
                      __global const float *dh, __global const float *dvy, int ndrops, __global float *out, int n, int fp) {
  int nc = ndrops + 71; int id = get_global_id(0); if (id >= n * nc) return; int sp = id / nc, ci = id % nc; __global float *o = out + (long)id * 5;
  float x = xs[sp], z = zs[sp]; double y = ys[sp]; o[0] = 0; o[1] = 0; o[2] = 0; o[3] = -1; o[4] = 0;
  if (ci < ndrops) {
    float pos[3] = { x, (float)(y + (double)dh[ci]), z }, vel[3] = { 0, dvy[ci], 0 };
    Step st[NUPD]; for (int k = 0; k < NUPD; k++) { st[k].dt = DT2; st[k].gravity = -2700.0f; st[k].terminal = -4000.0f; }
    int tg[NUPD], hv[NUPD]; float rs[NUPD * 3]; int nh, fh, kind; float last[3]; int nr = simulate(RP, ACOS, pos, vel, st, NUPD, 99, tg, hv, rs, &nh, &fh, &kind, last);
    int bv = lower_vf(RP, rs, nr, last, x, z, y, fp); int bl = -1; float be = last[1];
    o[0] = nh ? 1 : 0; o[1] = nh;
    if (nh) for (int k = 0; k < 4; k++) { int u = fh + k; if (u > NUPD) break; for (int q = 0; q < NUPD; q++) st[q].dt = (q == u - 1) ? DT3 : DT2;
      int nh2, fh2, kind2; float e[3]; int nr2 = simulate(RP, ACOS, pos, vel, st, NUPD, 99, tg, hv, rs, &nh2, &fh2, &kind2, e); int v = lower_vf(RP, rs, nr2, e, x, z, y, fp);
      if (v > bv) { bv = v; bl = u; be = e[1]; } }
    o[2] = bv; o[3] = bl; o[4] = be; return; }
  if (ci < ndrops + 70) { int c = ci - ndrops; int vi = c / 10, di = (c / 5) % 2, fi = c % 5;
    float dt0 = FDT[di]; float vy0 = FVY[vi]; float vv = vy0 + dt0 * -20000.0f; if (vv < -5000.0f) vv = -5000.0f; float step = -(0.0f + vv * dt0);
    float pos[3] = { x, (float)(y + (double)step * FFR[fi]), z }, vel[3] = { 0, vy0, 0 };
    Step st[7]; st[0].dt = dt0; for (int k = 1; k < 7; k++) st[k].dt = DT2; for (int k = 0; k < 7; k++) { st[k].gravity = -20000.0f; st[k].terminal = -5000.0f; }
    int tg[7], hv[7]; float rs[21]; int nh, fh, kind; float last[3]; int nr = simulate(RP, ACOS, pos, vel, st, 7, 99, tg, hv, rs, &nh, &fh, &kind, last);
    o[2] = lower_vf(RP, rs, nr, last, x, z, y, fp); o[4] = last[1]; return; }
  { float pos[3] = { x, (float)y, z }, vel[3] = { 0, -1.0f, 0 }; Step st[NUPD]; for (int k = 0; k < NUPD; k++) { st[k].dt = DT2; st[k].gravity = -2700.0f; st[k].terminal = -4000.0f; }
    int tg[NUPD], hv[NUPD]; float rs[NUPD * 3]; int nh, fh, kind; float last[3]; int nr = simulate(RP, ACOS, pos, vel, st, NUPD, 99, tg, hv, rs, &nh, &fh, &kind, last);
    o[0] = nh ? 1 : 0; o[1] = nh; o[2] = lower_vf(RP, rs, nr, last, x, z, y, fp); o[4] = last[1]; }
}

#define PC_VY(dt, g, vy) ((vy) + (dt) * (g))
// ---- punch-cancel test (v2, 2026-11-12): Banjo stands on the crack at the claw update (B); the cancel jump starts on the next update
// (bs/bJump.c: vy 710, gravity -1350 while A is held); A is let go after K updates of the jump (from that update on gravity -2700 if
// he is still rising; held past the apex, -1350 stays until he lands); one 3-frame (lag) update on update u (0 = none). No stick:
// he comes straight down on the crack. Lag patterns p: 0 none; 1..45 one 3-frame update on update p; 46..89 two in a row on updates
// p - 45 and p - 44. One work item per (spot, case): case = (K - 1) * PC_NP + p, K = 1..PC_KMAX, K = PC_KMAX + 1 = A held the whole
// time. out per item 3 floats: holds (5-hit holds during the run), end y if it clips (NaN if not), 1 if the clip falls out of the
// map. Clip = ends 115+ below the crack and under the map (as k_holds).
#define PC_NU 45
#define PC_KMAX 24
#define PC_NP 90
#define PC_NC ((PC_KMAX + 1) * PC_NP)
__kernel void k_pcancel(RA, __global const ushort *ACOS, __global const float *xs, __global const double *ys, __global const float *zs, __global float *out, int n) {
  int id = get_global_id(0); if (id >= n * PC_NC) return; int sp = id / PC_NC, c = id % PC_NC; int K = c / PC_NP + 1, p = c % PC_NP; int u = p <= PC_NU ? p : p - PC_NU, u2 = p <= PC_NU ? -1 : p - PC_NU + 1;
  float x = xs[sp], z = zs[sp]; double y = ys[sp]; __global float *o = out + (long)id * 3;
  float pos[3] = { x, (float)y, z }, vel[3] = { 0, 710.0f, 0 }; float g = -1350.0f;
  World w; w.has_stored = 0; Tracker tr; tracker_init(&tr, pos); int grounded = 0, hc = 0, holds = 0;
  for (int k = 1; k <= PC_NU; k++) { float dt = (k == u || k == u2) ? DT3 : DT2;
    if (k == K + 1 && K <= PC_KMAX && vel[1] > 0) g = -2700.0f;
    float vy = PC_VY(dt, g, vel[1]); if (vy < -4000.0f) vy = -4000.0f; vel[1] = vy;
    float tgt[3] = { pos[0], pos[1] + vy * dt, pos[2] };
    Pred r; predict(RP, ACOS, &w, pos, tgt, grounded, hc, &tr, &r);
    if (r.held) holds++; grounded = r.grounded; hc = r.hold_counter_after; if (grounded && vel[1] < 0) vel[1] = -1.0f; if (grounded) g = -2700.0f;
    VCP(pos, r.result); }
  int clip = pos[1] < y - 115 && under_map(RP, pos, y);
  o[0] = holds; o[1] = clip ? pos[1] : NAN; o[2] = clip && void_below(RP, pos) ? 1 : 0;
}


// ---- punch-cancel test 2 (Claude 2026-11-14; pc3.c's GPU twin). The move: Banjo stands one claw lunge from the crack (facing given
// by its sine / cosine; facing makes no difference), B: the claw update moves him onto the crack (lunge 160 u/s eased by the floor
// friction; on a crack the floor ray misses, so he drops a little), A on the next update: the cancel jump (bs/bJump.c: vy 710,
// gravity -1350 while A is held, -2700 once A is let go while rising); no stick, so he comes straight down on the crack.
// Lag patterns from a buffer: pat[p * 46 + k] = VI (2 or 3) of update k (0 = the claw update, 1..45 the jump updates).
// One work item per (spot, case): case = (K - 1) * np + p; K = 1..24 = A held K jump updates, K = 25 = A held the whole time.
// out per item one byte: bit 0 = held (a 5-hit hold during the run), bit 1 = clip (ends 115+ below the crack and under the map, the
// v2 rule), bit 2 = the clip falls out of the map.
#define PC2_NU 45
#define PC2_KMAX 24
__kernel void k_pcancel2(RA, __global const ushort *ACOS, __global const float *xs, __global const double *ys, __global const float *zs,
    __global const uchar *pat, int np, double ysin, double ycos, __global uchar *out, int n) {
  size_t id = get_global_id(0); size_t nc = (size_t)(PC2_KMAX + 1) * np; if (id >= (size_t)n * nc) return;
  int sp = (int)(id / nc); int c = (int)(id % nc); int K = c / np + 1, p = c % np; __global const uchar *pt = pat + (size_t)p * (PC2_NU + 1);
  float x = xs[sp], z = zs[sp]; double y = ys[sp];
  float pos[3], vel[3] = { 0, 710.0f, 0 }; float g = -1350.0f; World w; w.has_stored = 0; Tracker tr; int grounded = 0, hc = 0, holds = 0;
  { float dt = pt[0] == 3 ? DT3 : (pt[0] == 1 ? DT1 : DT2); float v = 160.0f * 0.29f * (dt / 0.0333333f); float d = v * dt;
    float old[3] = { x - (float)(ysin * (double)d), (float)y, z - (float)(ycos * (double)d) }; tracker_init(&tr, old);
    float vy = PC_VY(dt, -2700.0f, -1.0f); float tgt[3] = { x, old[1] + vy * dt, z };
    Pred r; predict(RP, ACOS, &w, old, tgt, 1, 0, &tr, &r); VCP(pos, r.result); }
  for (int k = 1; k <= PC2_NU; k++) { float dt = pt[k] == 3 ? DT3 : (pt[k] == 1 ? DT1 : DT2);   /* Claude 2026-11-21: 1 = a 1-VI update */
    if (k == K + 1 && K <= PC2_KMAX && vel[1] > 0) g = -2700.0f;
    float vy = PC_VY(dt, g, vel[1]); if (vy < -4000.0f) vy = -4000.0f; vel[1] = vy;
    float tgt[3] = { pos[0], pos[1] + vy * dt, pos[2] };
    Pred r; predict(RP, ACOS, &w, pos, tgt, grounded, hc, &tr, &r);
    if (r.held) holds++; grounded = r.grounded; hc = r.hold_counter_after; if (grounded && vel[1] < 0) vel[1] = -1.0f; if (grounded) g = -2700.0f;
    VCP(pos, r.result); }
  int clip = pos[1] < y - 115 && under_map(RP, pos, y);
  out[id] = (uchar)((holds ? 1 : 0) | (clip ? 2 : 0) | (clip && void_below(RP, pos) ? 4 : 0));
}
