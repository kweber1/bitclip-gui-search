// bkpc (Claude 2026-11-14): bkgpu2 with the punch-cancel test 2 (mode pcancel2, kernel k_pcancel2 in pcancel2.cl.inc), built under new
// names (bkpc.exe / bkpc_x360.exe) with its own kernel files (bkcl_pc.cl = bkcl.cl + pcancel2.cl.inc, bkcl_pc_x360.cl likewise), so
// the running census tools and their .cl files are untouched. CPU twin: pc3.c (identical S lines, checked with PC_KERNEL=1).
//   bkpc[_x360] <room> pcancel2 [ntsc] < spots      env BK_PATS = pattern file ("family name weight pattern", see pc3.c), BK_YAW (45)
//   line per spot that holds or clips at least once: "S x y z seam runs held clips nolag_clips | fam held clips runs bestK share ... | best K name claw"
// ---- the bkgpu2 header follows
// bkgpu2 (Claude 2026-11-12) -- v2 of the Kazooie GPU census tool, one source for both builds:
//   cl /DX360 -> bkgpu2_x360.exe: Xbox 360 (XBLA): bkcl_x360.cl, room from a .bkc (export.js) + k_prep on the device, the 360's
//                acos table (acos360.bin next to the exe), Xbox timing (= NTSC) always
//   cl        -> bkgpu2.exe: N64 PAL / NTSC ("ntsc" after the mode): bkcl.cl, room from a .bkp (pack_room.js: bkcol.js's own
//                normals and prop matrices, and the libultra acos table)
// v2 changes: the clip test's "under the map" check (bkcl*.cl under_map) is fixed; the drop list can be given in a file (BK_DROPS,
// lines "kind h vy"); holds mode prints every clipping (drop, lag) case with BK_HOLDS_ALL=1; lower mode takes BK_FOOTPRINT=1 (rim
// cracks: a fall counts only when it ends under the floor). Default drops: the census set (810-style h 128..140 step 0.5 vy +332;
// straight falls vy -600..-1000 from h 2..58; falls from rest h 20..200 step 1.5) plus, in holds mode, falls from rest h 202.5..600
// step 2.5 (NTSC / Xbox clips need faster landings than the 810-style drop).
// pcancel mode (k_pcancel): the punch-cancel test -- stand on the crack, B, the cancel jump with A held 1..24 updates (or the whole
// time), no lag, one lag update on any update 1..45, or two in a row; line per spot that holds: x y z seam held_cases cases clips
// nolag voids K lag endY (K 0 = A held the whole time; lag 0 none, u one lag update on update u, 100 + u two on u and u + 1)
// usage: bkgpu2[_x360] <room.bkc|room.bkp> hit5|fast|holds|lower|pcancel [ntsc] < spots   (spots "x y z seam [drop]"; FLUSH -> DONE) | --info
#include "bkroom_x360.h"
#include <math.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <math.h>
#ifdef _WIN32
#include <windows.h>
#define LOADLIB(n) (void *)LoadLibraryA(n)
#define GETSYM(h, n) (void *)GetProcAddress((HMODULE)(h), n)
#else
#include <dlfcn.h>
#define LOADLIB(n) dlopen(n, RTLD_NOW)
#define GETSYM(h, n) dlsym(h, n)
#endif
#define CL_TARGET_OPENCL_VERSION 120
#include <CL/cl.h>

static cl_int (*pGetPlatformIDs)(cl_uint, cl_platform_id *, cl_uint *);
static cl_int (*pGetDeviceIDs)(cl_platform_id, cl_device_type, cl_uint, cl_device_id *, cl_uint *);
static cl_int (*pGetDeviceInfo)(cl_device_id, cl_device_info, size_t, void *, size_t *);
static cl_context (*pCreateContext)(const cl_context_properties *, cl_uint, const cl_device_id *, void *, void *, cl_int *);
static cl_command_queue (*pCreateCommandQueue)(cl_context, cl_device_id, cl_command_queue_properties, cl_int *);
static cl_program (*pCreateProgramWithSource)(cl_context, cl_uint, const char **, const size_t *, cl_int *);
static cl_int (*pBuildProgram)(cl_program, cl_uint, const cl_device_id *, const char *, void *, void *);
static cl_int (*pGetProgramBuildInfo)(cl_program, cl_device_id, cl_program_build_info, size_t, void *, size_t *);
static cl_kernel (*pCreateKernel)(cl_program, const char *, cl_int *);
static cl_mem (*pCreateBuffer)(cl_context, cl_mem_flags, size_t, void *, cl_int *);
static cl_int (*pSetKernelArg)(cl_kernel, cl_uint, size_t, const void *);
static cl_int (*pEnqueueNDRangeKernel)(cl_command_queue, cl_kernel, cl_uint, const size_t *, const size_t *, const size_t *, cl_uint, const cl_event *, cl_event *);
static cl_int (*pEnqueueReadBuffer)(cl_command_queue, cl_mem, cl_bool, size_t, size_t, void *, cl_uint, const cl_event *, cl_event *);
static cl_int (*pFinish)(cl_command_queue);
static cl_int (*pReleaseMemObject)(cl_mem);
static void die(const char *m, int e) { fprintf(stderr, "bkgpu: %s (%d)\n", m, e); exit(2); }
static void load_cl(void) {
#ifdef _WIN32
  void *h = LOADLIB("OpenCL.dll");
#else
  void *h = LOADLIB("libOpenCL.so.1"); if (!h) h = LOADLIB("libOpenCL.so");
#endif
  if (!h) die("OpenCL runtime not found (install or update the graphics driver)", 0);
#define L(v, n) do { *(void **)&v = GETSYM(h, n); if (!v) die("missing OpenCL function " n, 0); } while (0)
  L(pGetPlatformIDs, "clGetPlatformIDs"); L(pGetDeviceIDs, "clGetDeviceIDs"); L(pGetDeviceInfo, "clGetDeviceInfo"); L(pCreateContext, "clCreateContext");
  L(pCreateCommandQueue, "clCreateCommandQueue"); L(pCreateProgramWithSource, "clCreateProgramWithSource"); L(pBuildProgram, "clBuildProgram");
  L(pGetProgramBuildInfo, "clGetProgramBuildInfo"); L(pCreateKernel, "clCreateKernel"); L(pCreateBuffer, "clCreateBuffer"); L(pSetKernelArg, "clSetKernelArg");
  L(pEnqueueNDRangeKernel, "clEnqueueNDRangeKernel"); L(pEnqueueReadBuffer, "clEnqueueReadBuffer"); L(pFinish, "clFinish"); L(pReleaseMemObject, "clReleaseMemObject");
}
static cl_device_id DEV; static cl_context CTX; static cl_command_queue Q; static cl_program PROG;
static int list_devices(int pick, cl_device_id *out) {
  cl_platform_id pl[8]; cl_uint np = 0; pGetPlatformIDs(8, pl, &np); int k = 0, found = 0, firstgpu = -1; cl_device_id all[32];
  for (cl_uint i = 0; i < np; i++) { cl_device_id d[16]; cl_uint nd = 0; if (pGetDeviceIDs(pl[i], CL_DEVICE_TYPE_ALL, 16, d, &nd) != CL_SUCCESS) continue;
    for (cl_uint j = 0; j < nd && k < 32; j++) { char name[256] = ""; cl_device_type ty; cl_device_fp_config fc = 0; pGetDeviceInfo(d[j], CL_DEVICE_NAME, 256, name, NULL); pGetDeviceInfo(d[j], CL_DEVICE_TYPE, sizeof ty, &ty, NULL);
      pGetDeviceInfo(d[j], CL_DEVICE_SINGLE_FP_CONFIG, sizeof fc, &fc, NULL); cl_device_fp_config dc = 0; pGetDeviceInfo(d[j], CL_DEVICE_DOUBLE_FP_CONFIG, sizeof dc, &dc, NULL);
      if (pick < 0) fprintf(stderr, "  device %d: %s [%s] correctly-rounded div/sqrt: %s, double: %s, denormals: %s\n", k, name, (ty & CL_DEVICE_TYPE_GPU) ? "GPU" : "CPU/other",
        (fc & CL_FP_CORRECTLY_ROUNDED_DIVIDE_SQRT) ? "yes" : "NO", dc ? "yes" : "NO", (fc & CL_FP_DENORM) ? "yes" : "no");
      if ((ty & CL_DEVICE_TYPE_GPU) && firstgpu < 0) firstgpu = k; all[k++] = d[j]; } }
  if (pick < 0) return k; int idx = pick >= 0 && pick < 1000 ? pick : firstgpu; if (idx < 0) idx = 0; if (idx >= k) die("no OpenCL device", 0); *out = all[idx]; found = 1; return found;
}
static char *read_file(const char *p, size_t *n) { FILE *f = fopen(p, "rb"); if (!f) return NULL; fseek(f, 0, SEEK_END); long L = ftell(f); fseek(f, 0, SEEK_SET); char *b = malloc(L + 1); if (fread(b, 1, L, f) != (size_t)L) { fclose(f); free(b); return NULL; } b[L] = 0; fclose(f); if (n) *n = L; return b; }
static int NTSC = 0;  // argv[3] == "ntsc": NTSC timing (see bkcl.cl); always on in the Xbox build
#ifdef X360
#define CLFILE "bkcl_pc_x360.cl"
#define XNAME "Xbox 360"
#else
#define CLFILE "bkcl_pc.cl"
#define XNAME "N64"
#endif
static void init_cl(const char *exe) {
  load_cl(); const char *ev = getenv("BKCL_DEVICE"); int pick = ev ? atoi(ev) : 1000; list_devices(pick, &DEV);
  char name[256] = ""; pGetDeviceInfo(DEV, CL_DEVICE_NAME, 256, name, NULL); fprintf(stderr, "bkgpu2 (%s, %s): using %s\n", XNAME, NTSC ? "NTSC timing" : "PAL timing", name);
  cl_int e; CTX = pCreateContext(NULL, 1, &DEV, NULL, NULL, &e); if (e) die("context", e); Q = pCreateCommandQueue(CTX, DEV, 0, &e); if (e) die("queue", e);
  char path[1024]; strncpy(path, exe, 1000); path[1000] = 0; char *sl = strrchr(path, '/'); char *bs = strrchr(path, '\\'); if (bs > sl) sl = bs; if (sl) strcpy(sl + 1, CLFILE); else strcpy(path, CLFILE);
  size_t n; char *src = read_file(path, &n); if (!src) src = read_file(CLFILE, &n); if (!src) die("cannot read the .cl file next to the exe", 0);
  PROG = pCreateProgramWithSource(CTX, 1, (const char **)&src, &n, &e); if (e) die("program", e);
  e = pBuildProgram(PROG, 1, &DEV, NTSC ? "-cl-fp32-correctly-rounded-divide-sqrt -cl-std=CL1.2 -DNTSC" : "-cl-fp32-correctly-rounded-divide-sqrt -cl-std=CL1.2", NULL, NULL);
  if (e) { size_t L = 0; pGetProgramBuildInfo(PROG, DEV, CL_PROGRAM_BUILD_LOG, 0, NULL, &L); char *log = malloc(L + 1); pGetProgramBuildInfo(PROG, DEV, CL_PROGRAM_BUILD_LOG, L, log, NULL); log[L] = 0; fprintf(stderr, "%s\n", log); die("build", e); }
}
static cl_mem buf(size_t bytes, void *data) { cl_int e; cl_mem m = pCreateBuffer(CTX, CL_MEM_READ_WRITE | (data ? CL_MEM_COPY_HOST_PTR : 0), bytes ? bytes : 4, data, &e); if (e) die("buffer", e); return m; }

#ifndef X360
// N64: the room as packed by pack_room.js (bkcol.js's World layout, as tools/gpu-pc/pack.js): magic 'BKP2', acos table, then
// TF TI CLI CLF CELLS PF PI PC GR RF, each an int32 count + data
static cl_mem bTF, bTI, bCLI, bCLF, bCELLS, bPF, bPI, bPC, bGR, bRF, bACOS;
static FILE *PK; static int rdi(void) { int v; if (fread(&v, 4, 1, PK) != 1) die("short .bkp", 0); return v; }
static void *rdv(size_t el, int *cnt) { int n = rdi(); void *p = malloc((size_t)(n ? n : 1) * el); if (n && fread(p, el, n, PK) != (size_t)n) die("short .bkp", 0); if (cnt) *cnt = n; return p; }
static void upload_packed(const char *path) {
  PK = fopen(path, "rb"); if (!PK) die("cannot open the .bkp room", 0); if (rdi() != 0x32504B42) die("not a .bkp v2 room", 0);
  int na; uint16_t *ac = rdv(2, &na); if (na != 10001) die("acos table size", na);
  int n; void *TF = rdv(4, &n); bTF = buf((size_t)n * 4, TF); void *TI = rdv(4, &n); bTI = buf((size_t)n * 4, TI); void *CLI = rdv(4, &n); bCLI = buf((size_t)n * 4, CLI);
  void *CLF = rdv(4, &n); bCLF = buf((size_t)n * 4, CLF); void *CE = rdv(4, &n); bCELLS = buf((size_t)n * 4 + 8, n ? CE : NULL); void *PF = rdv(4, &n); bPF = buf((size_t)n * 4 + 4, n ? PF : NULL);
  void *PI = rdv(4, &n); bPI = buf((size_t)n * 4 + 4, n ? PI : NULL); void *PC = rdv(4, &n); bPC = buf((size_t)n * 4 + 4, n ? PC : NULL); void *GR = rdv(4, &n); bGR = buf((size_t)n * 4 + 4, GR);
  void *RF = rdv(4, &n); bRF = buf((size_t)n * 4, RF); bACOS = buf(10001 * 2, ac); fclose(PK);
}
#else
// ---- room -> flat buffers (layout described in bkcl.cl)
static cl_mem bTF, bTI, bCLI, bCLF, bCELLS, bPF, bPI, bPC, bGR, bRF, bACOS; static const uint16_t *ACOS360;
static void upload_room(const BkRoom *R) {
  const BkCL *cls[512]; int ncl = 0; cls[ncl++] = R->opa; int xlu = -1; if (R->xlu) { xlu = ncl; cls[ncl++] = R->xlu; }
  int propcl[512]; for (int i = 0; i < R->nprops && ncl < 512; i++) { propcl[i] = ncl; cls[ncl++] = R->props[i].cl; }
  int ntri = 0, ncell = 0; for (int i = 0; i < ncl; i++) { ntri += cls[i]->ntris; ncell += cls[i]->ncells; }
  float *TF = calloc((size_t)ntri * 27 + 1, 4); int *TI = calloc((size_t)ntri * 11 + 1, 4); int *CLI = calloc((size_t)ncl * 16, 4); float *CLF = calloc(ncl, 4); int *CELLS = calloc((size_t)ncell * 2 + 2, 4);
  int tb = 0, cb = 0;
  for (int i = 0; i < ncl; i++) { const BkCL *c = cls[i];
    CLI[i * 16] = tb; CLI[i * 16 + 1] = c->ntris; CLI[i * 16 + 2] = cb; CLI[i * 16 + 3] = c->ncells; for (int k = 0; k < 3; k++) { CLI[i * 16 + 4 + k] = c->min[k]; CLI[i * 16 + 7 + k] = c->max[k]; }
    CLI[i * 16 + 10] = c->y_stride; CLI[i * 16 + 11] = c->z_stride; CLI[i * 16 + 12] = c->scale; CLF[i] = c->global_norm;
    for (int j = 0; j < c->ncells; j++) { CELLS[(cb + j) * 2] = c->cells[j][0]; CELLS[(cb + j) * 2 + 1] = c->cells[j][1]; }
    for (int t = 0; t < c->ntris; t++) { const BkTri *T = &c->tris[t]; float *f = TF + (size_t)(tb + t) * 27; int *q = TI + (size_t)(tb + t) * 11;
      for (int k = 0; k < 3; k++) for (int j = 0; j < 3; j++) { f[k * 3 + j] = T->v[k][j]; q[k * 3 + j] = T->vi[k][j]; }
      for (int j = 0; j < 3; j++) { f[9 + j] = T->ab[j]; f[12 + j] = T->ac[j]; f[15 + j] = T->lineN[j]; f[18 + j] = T->unitN[j]; f[21 + j] = T->tmin[j]; f[24 + j] = T->tmax[j]; }
      q[9] = T->unk6; q[10] = (int)T->flags; }
    tb += c->ntris; cb += c->ncells; }
  int np = R->nprops; float *PF = calloc((size_t)np * 53 + 1, 4); int *PI = calloc((size_t)np * 4 + 1, 4); int *PC = calloc((size_t)np * 3 + 1, 4);
  for (int i = 0; i < np; i++) { const BkProp *p = &R->props[i]; float *f = PF + i * 53; for (int k = 0; k < 3; k++) f[k] = p->pos[k]; f[3] = p->sc; f[4] = p->gn; PI[i * 4] = propcl[i]; PI[i * 4 + 1] = p->has_cube; PI[i * 4 + 2] = p->order; for (int k = 0; k < 3; k++) PC[i * 3 + k] = p->cube[k]; }
  int ng = R->ngroups; int ngi = 0; for (int g = 0; g < ng; g++) ngi += R->gcount[g];
  int GRn = 9 + ng * 5 + ngi + R->nglobal; int *GR = calloc(GRn + 1, 4);
  GR[0] = R->map; GR[1] = 0; GR[2] = xlu; GR[3] = np; GR[4] = ng; GR[5] = R->nglobal; GR[6] = 9; GR[7] = 9 + ng * 5; GR[8] = 9 + ng * 5 + ngi;
  for (int g = 0; g < ng; g++) { GR[9 + g * 5] = R->gkey[g][0]; GR[9 + g * 5 + 1] = R->gkey[g][1]; GR[9 + g * 5 + 2] = R->gkey[g][2]; GR[9 + g * 5 + 3] = R->gstart[g]; GR[9 + g * 5 + 4] = R->gcount[g]; }
  for (int i = 0; i < ngi; i++) GR[GR[7] + i] = R->gidx[i]; for (int i = 0; i < R->nglobal; i++) GR[GR[8] + i] = R->global[i];
  float RF[1] = { R->margin };
  bTF = buf((size_t)ntri * 27 * 4, TF); bTI = buf((size_t)ntri * 11 * 4, TI); bCLI = buf((size_t)ncl * 16 * 4, CLI); bCLF = buf(ncl * 4, CLF); bCELLS = buf((size_t)ncell * 8 + 8, CELLS);
  bPF = buf((size_t)np * 53 * 4 + 4, PF); bPI = buf((size_t)np * 16 + 4, PI); bPC = buf((size_t)np * 12 + 4, PC); bGR = buf((size_t)(GRn + 1) * 4, GR); bRF = buf(4, RF);
  bACOS = buf(10001 * 2, (void *)ACOS360);
  // k_prep: the 360's line / unit normals per triangle and the props' matrices (bkcl_x360.cl)
  float *PROT = calloc((size_t)np * 4 + 1, 4); for (int i = 0; i < np; i++) { for (int k = 0; k < 3; k++) PROT[i * 4 + k] = R->props[i].rot[k]; PROT[i * 4 + 3] = R->props[i].gn; }
  cl_mem bPROT = buf((size_t)np * 16 + 16, PROT); cl_int e; cl_kernel kp = pCreateKernel(PROG, "k_prep", &e); if (e) die("kernel k_prep", e);
  pSetKernelArg(kp, 0, sizeof(cl_mem), &bTF); pSetKernelArg(kp, 1, sizeof(int), &ntri); pSetKernelArg(kp, 2, sizeof(cl_mem), &bPF); pSetKernelArg(kp, 3, sizeof(cl_mem), &bPROT); pSetKernelArg(kp, 4, sizeof(int), &np);
  size_t N = (size_t)ntri + np, off = 0; e = pEnqueueNDRangeKernel(Q, kp, 1, &off, &N, NULL, 0, NULL, NULL); if (e) die("enqueue k_prep", e); e = pFinish(Q); if (e) die("k_prep", e);
  if (getenv("BKX_DUMP")) { float *t = malloc((size_t)ntri * 27 * 4), *p = malloc((size_t)np * 53 * 4 + 4); pEnqueueReadBuffer(Q, bTF, CL_TRUE, 0, (size_t)ntri * 27 * 4, t, 0, NULL, NULL); pEnqueueReadBuffer(Q, bPF, CL_TRUE, 0, (size_t)np * 53 * 4 + 4, p, 0, NULL, NULL);
    FILE *df = fopen(getenv("BKX_DUMP"), "wb"); fwrite(t, 4, (size_t)ntri * 27, df); fwrite(p, 4, (size_t)np * 53, df); fclose(df); }
}
#endif
static int setroom(cl_kernel k) { cl_mem a[11] = { bTF, bTI, bCLI, bCLF, bCELLS, bPF, bPI, bPC, bGR, bRF, bACOS }; for (int i = 0; i < 11; i++) pSetKernelArg(k, i, sizeof(cl_mem), &a[i]); return 11; }
// launch in slices of about 150 ms so Windows never resets the GPU (2 s limit per launch); slice size adapts
#include <time.h>
#ifdef _WIN32
static double now_s(void) { return GetTickCount64() / 1000.0; }
#else
static double now_s(void) { struct timespec t; clock_gettime(CLOCK_MONOTONIC, &t); return t.tv_sec + t.tv_nsec * 1e-9; }
#endif
static size_t SLICE[8] = { 4096, 4096, 4096, 4096, 4096, 4096, 4096, 4096 };
static void run_k(cl_kernel k, size_t n, int kind) {
  size_t off = 0;
  while (off < n) { size_t g = SLICE[kind]; if (g > n - off) g = n - off; double t0 = now_s();
    cl_int e = pEnqueueNDRangeKernel(Q, k, 1, &off, &g, NULL, 0, NULL, NULL); if (e) die("enqueue", e); e = pFinish(Q); if (e) die("finish (kernel failed)", e);
    double dt = now_s() - t0; off += g;
    if (g == SLICE[kind]) { if (dt < 0.05) SLICE[kind] *= 2; else if (dt > 0.3 && SLICE[kind] > 64) SLICE[kind] /= 2; } }
}
static void run(cl_kernel k, size_t n) { run_k(k, n, 0); }

static float fb(unsigned u) { float f; memcpy(&f, &u, 4); return f; }
static void do_cases(const char *path) {
  FILE *f = fopen(path, "r"); if (!f) die("cases file", 0); float *in = malloc(sizeof(float) * 60 * 200000); int *off = malloc(sizeof(int) * 200000); int nc = 0, p = 0; char kind[4];
  while (fscanf(f, "%3s", kind) == 1) { off[nc] = p;
    if (kind[0] == 'P') { int g, hc; unsigned b[6]; if (fscanf(f, "%d %d %x %x %x %x %x %x", &g, &hc, &b[0], &b[1], &b[2], &b[3], &b[4], &b[5]) != 8) break;
      in[p++] = 0; in[p++] = g; in[p++] = hc; for (int i = 0; i < 6; i++) in[p++] = fb(b[i]); }
    else { int n; unsigned b[6]; if (fscanf(f, "%d %x %x %x %x %x %x", &n, &b[0], &b[1], &b[2], &b[3], &b[4], &b[5]) != 7) break; float dts[40];
      for (int i = 0; i < n; i++) { unsigned d, gg, tt; if (fscanf(f, "%x %x %x", &d, &gg, &tt) != 3) die("cases", 0); dts[i] = fb(d); } int sae; if (fscanf(f, "%d", &sae) != 1) die("cases", 0);
      in[p++] = 1; in[p++] = n; for (int i = 0; i < 6; i++) in[p++] = fb(b[i]); in[p++] = sae; for (int i = 0; i < n; i++) in[p++] = dts[i]; }
    nc++; }
  cl_int e; cl_kernel k = pCreateKernel(PROG, "k_cases", &e); if (e) die("kernel k_cases", e);
  cl_mem bin = buf(sizeof(float) * p, in), boff = buf(sizeof(int) * nc, off), bout = buf(sizeof(float) * 200 * nc, NULL);
  int a = setroom(k); pSetKernelArg(k, a++, sizeof(cl_mem), &bin); pSetKernelArg(k, a++, sizeof(cl_mem), &boff); pSetKernelArg(k, a++, sizeof(cl_mem), &bout); pSetKernelArg(k, a++, sizeof(int), &nc);
  run(k, nc); float *o = malloc(sizeof(float) * 200 * nc); pEnqueueReadBuffer(Q, bout, CL_TRUE, 0, sizeof(float) * 200 * nc, o, 0, NULL, NULL);
  for (int c = 0; c < nc; c++) { float *r = o + c * 200; const float *q = in + off[c];
    if (q[0] == 0) printf("P %d %d %d %d %08x %08x %08x\n", (int)r[0], (int)r[1], (int)r[2], (int)r[3], bk_bits(r[4]), bk_bits(r[5]), bk_bits(r[6]));
    else { int nr = (int)r[0]; printf("S %d %d %d %d", nr, (int)r[1], (int)r[2], (int)r[3]); for (int i = 0; i < nr; i++) printf(" %d:%d:%08x:%08x:%08x", (int)r[4 + i * 5], (int)r[5 + i * 5], bk_bits(r[6 + i * 5]), bk_bits(r[7 + i * 5]), bk_bits(r[8 + i * 5])); printf("\n"); } }
}

// ---- scans: same output as bkscan
typedef struct { char xs[40], ys[40], zs[40], seam[64], drop[24]; } Spot;
static int NDROPS; static float *DH, *DVY; static int *DKIND; static int HOLDS_ALL = 0, FOOTPRINT = 0;
#define PNU 46
static unsigned char *PATS; static char (*PNAME)[48]; static int *PFAM; static double *PW; static int NPAT = 0; static double YAW = 45;
static const char *FAMS[] = { "none", "one", "alt", "slip", "fp45", "other" }; enum { NFAM = 6 };
static int famid(const char *s) { for (int i = 0; i < NFAM - 1; i++) if (!strcmp(s, FAMS[i])) return i; return NFAM - 1; }
static void load_pats(const char *fn) { FILE *f = fopen(fn, "r"); if (!f) die("cannot read BK_PATS", 0); char fam[32], nm[48], ps[256]; double wt; int cap = 0;
  while (fscanf(f, "%31s %47s %lf %255s", fam, nm, &wt, ps) == 4) { if (NPAT == cap) { cap = cap ? cap * 2 : 512; PATS = realloc(PATS, (size_t)cap * PNU); PNAME = realloc(PNAME, (size_t)cap * 48); PFAM = realloc(PFAM, 4 * cap); PW = realloc(PW, 8 * cap); }
    int L = (int)strlen(ps); unsigned char *p = PATS + (size_t)NPAT * PNU; for (int k = 0; k < PNU; k++) { int v; if (k < L) v = ps[k] - '0'; else v = (p[k - 1] == 3) ? 2 : 3; p[k] = v >= 3 ? 3 : (v == 1 ? 1 : 2); }   /* Claude 2026-11-21: '1' = a 1-VI update */
    strcpy(PNAME[NPAT], nm); PFAM[NPAT] = famid(fam); PW[NPAT] = wt; NPAT++; }
  fclose(f); if (!NPAT) die("no patterns in BK_PATS", 0); }
static void scan_batch(int mode, Spot *S, int n) {
  if (!n) return; float *xs = malloc(4 * n), *zs = malloc(4 * n); double *ys = malloc(8 * n);
  for (int i = 0; i < n; i++) { xs[i] = strtof(S[i].xs, NULL); zs[i] = strtof(S[i].zs, NULL); ys[i] = strtod(S[i].ys, NULL); }
  cl_mem bx = buf(4 * n, xs), by = buf(8 * n, ys), bz = buf(4 * n, zs); cl_int e;
  if (mode == 0) { cl_kernel k = pCreateKernel(PROG, "k_hit5", &e); size_t N = (size_t)n * 52; cl_mem bo = buf(N, NULL); int a = setroom(k);
    pSetKernelArg(k, a++, sizeof(cl_mem), &bx); pSetKernelArg(k, a++, sizeof(cl_mem), &by); pSetKernelArg(k, a++, sizeof(cl_mem), &bz); pSetKernelArg(k, a++, sizeof(cl_mem), &bo); pSetKernelArg(k, a++, sizeof(int), &n);
    run_k(k, N, 1); unsigned char *o = malloc(N); pEnqueueReadBuffer(Q, bo, CL_TRUE, 0, N, o, 0, NULL, NULL);
    for (int i = 0; i < n; i++) for (int c = 0; c < 52; c++) if (o[(size_t)i * 52 + c]) { printf("%s %s %s %s %d\n", S[i].xs, S[i].ys, S[i].zs, S[i].seam, c); break; }
    free(o); pReleaseMemObject(bo); }
  else if (mode == 1) { cl_kernel k = pCreateKernel(PROG, "k_fast", &e); size_t N = (size_t)n * 70; cl_mem bo = buf(N, NULL); int a = setroom(k);
    pSetKernelArg(k, a++, sizeof(cl_mem), &bx); pSetKernelArg(k, a++, sizeof(cl_mem), &by); pSetKernelArg(k, a++, sizeof(cl_mem), &bz); pSetKernelArg(k, a++, sizeof(cl_mem), &bo); pSetKernelArg(k, a++, sizeof(int), &n);
    run_k(k, N, 2); unsigned char *o = malloc(N); pEnqueueReadBuffer(Q, bo, CL_TRUE, 0, N, o, 0, NULL, NULL);
    for (int i = 0; i < n; i++) { uint32_t m[3] = { 0, 0, 0 }; int cnt = 0; for (int c = 0; c < 70; c++) if (o[(size_t)i * 70 + c]) { cnt++; m[c / 32] |= 1u << (c % 32); }
      if (cnt) printf("%s %s %s %s %d %x%08x%08x\n", S[i].xs, S[i].ys, S[i].zs, S[i].seam, cnt, m[2], m[1], m[0]); }
    free(o); pReleaseMemObject(bo); }
  else if (mode == 3) { // lower-floor cracks: every drop, buster dive and the standing case of every spot
    int nc = NDROPS + 71; size_t N = (size_t)n * nc; cl_mem bdh = buf(4 * NDROPS, DH), bdv = buf(4 * NDROPS, DVY), bo = buf(N * 5 * 4, NULL);
    cl_kernel k = pCreateKernel(PROG, "k_lower", &e); if (e) die("kernel k_lower", e); int b = setroom(k);
    pSetKernelArg(k, b++, sizeof(cl_mem), &bx); pSetKernelArg(k, b++, sizeof(cl_mem), &by); pSetKernelArg(k, b++, sizeof(cl_mem), &bz); pSetKernelArg(k, b++, sizeof(cl_mem), &bdh); pSetKernelArg(k, b++, sizeof(cl_mem), &bdv);
    pSetKernelArg(k, b++, sizeof(int), &NDROPS); pSetKernelArg(k, b++, sizeof(cl_mem), &bo); pSetKernelArg(k, b++, sizeof(int), &n); pSetKernelArg(k, b++, sizeof(int), &FOOTPRINT);
    run_k(k, N, 5); float *o = malloc(N * 5 * 4); pEnqueueReadBuffer(Q, bo, CL_TRUE, 0, N * 5 * 4, o, 0, NULL, NULL);
    for (int i = 0; i < n; i++) { const float *r = o + (size_t)i * nc * 5; int held = 0, maxh = 0, fv = 0, fd = -1, fl = -1; float fe = 0; int bu = 0, bo2 = 0;
      for (int d = 0; d < NDROPS; d++) { const float *q = r + d * 5; if (q[0]) { held++; if ((int)q[1] > maxh) maxh = (int)q[1]; }
        int v = (int)q[2]; if (v > fv || (v && v == fv && fl != -1 && (int)q[3] == -1)) { fv = v; fd = d; fl = (int)q[3]; fe = q[4]; } }
      for (int c = 0; c < 70; c++) { int v = (int)r[(NDROPS + c) * 5 + 2]; if (v == 2) bu++; else if (v == 1) bo2++; }
      const float *sq = r + (NDROPS + 70) * 5; int sv = (int)sq[2];
      if (!(held || fv || bu || bo2 || sv)) continue; const Spot *s = &S[i];
      printf("%s %s %s %s %s %d %.2f %d %d %d %d %g %g %d %.2f %d %d\n", s->xs, s->ys, s->zs, s->seam, s->drop, sv, (double)sq[4], held, maxh, fv, fd >= 0 ? DKIND[fd] : 0, fd >= 0 ? (double)DH[fd] : 0.0, fd >= 0 ? (double)DVY[fd] : 0.0, fl, (double)fe, bu, bo2); }
    free(o); pReleaseMemObject(bo); pReleaseMemObject(bdh); pReleaseMemObject(bdv); }
  else if (mode == 5) { // punch cancel 2 (k_pcancel2): quick check, then every (A hold, lag pattern) case of the passing spots, in slices of spots
    cl_kernel kq = pCreateKernel(PROG, "k_quick", &e); cl_mem bq = buf(n, NULL); int a = setroom(kq);
    pSetKernelArg(kq, a++, sizeof(cl_mem), &bx); pSetKernelArg(kq, a++, sizeof(cl_mem), &by); pSetKernelArg(kq, a++, sizeof(cl_mem), &bz); pSetKernelArg(kq, a++, sizeof(cl_mem), &bq); pSetKernelArg(kq, a++, sizeof(int), &n);
    run_k(kq, n, 3); unsigned char *q = malloc(n); pEnqueueReadBuffer(Q, bq, CL_TRUE, 0, n, q, 0, NULL, NULL); pReleaseMemObject(bq);
    int m = 0; int *idx = malloc(4 * n); for (int i = 0; i < n; i++) if (q[i]) idx[m++] = i;
    const int KN = 25; const size_t NC = (size_t)KN * NPAT; cl_mem bp = buf((size_t)NPAT * PNU, PATS); cl_kernel k = pCreateKernel(PROG, "k_pcancel2", &e); if (e) die("kernel k_pcancel2", e);
    double ys_ = sin(YAW * 3.14159265358979323846 / 180.0), yc_ = cos(YAW * 3.14159265358979323846 / 180.0);
    const int SL = 1000; unsigned char *o = malloc((size_t)SL * NC);
    for (int s0 = 0; s0 < m; s0 += SL) { int mm = m - s0 < SL ? m - s0 : SL;
      float *x2 = malloc(4 * mm), *z2 = malloc(4 * mm); double *y2 = malloc(8 * mm); for (int i = 0; i < mm; i++) { x2[i] = xs[idx[s0 + i]]; y2[i] = ys[idx[s0 + i]]; z2[i] = zs[idx[s0 + i]]; }
      cl_mem bx2 = buf(4 * mm, x2), by2 = buf(8 * mm, y2), bz2 = buf(4 * mm, z2); size_t N = (size_t)mm * NC; cl_mem bo = buf(N, NULL); int b = setroom(k);
      pSetKernelArg(k, b++, sizeof(cl_mem), &bx2); pSetKernelArg(k, b++, sizeof(cl_mem), &by2); pSetKernelArg(k, b++, sizeof(cl_mem), &bz2); pSetKernelArg(k, b++, sizeof(cl_mem), &bp); pSetKernelArg(k, b++, sizeof(int), &NPAT);
      pSetKernelArg(k, b++, sizeof(double), &ys_); pSetKernelArg(k, b++, sizeof(double), &yc_); pSetKernelArg(k, b++, sizeof(cl_mem), &bo); pSetKernelArg(k, b++, sizeof(int), &mm);
      run_k(k, N, 7); pEnqueueReadBuffer(Q, bo, CL_TRUE, 0, N, o, 0, NULL, NULL);
      for (int i = 0; i < mm; i++) { const Spot *s = &S[idx[s0 + i]]; const unsigned char *r = o + (size_t)i * NC; int nh = 0, ncl = 0, fh[NFAM] = { 0 }, fc[NFAM] = { 0 }, fr[NFAM] = { 0 }; double cw[NFAM][25], tw[NFAM];
        memset(cw, 0, sizeof cw); memset(tw, 0, sizeof tw); for (int p = 0; p < NPAT; p++) tw[PFAM[p]] += PW[p]; int bK = -1, bP = -1;
        for (int K = 1; K <= KN; K++) for (int p = 0; p < NPAT; p++) { unsigned char fl = r[(size_t)(K - 1) * NPAT + p]; int f = PFAM[p]; fr[f]++;
          if (fl & 1) { nh++; fh[f]++; } if (fl & 2) { ncl++; fc[f]++; cw[f][K - 1] += PW[p]; if (bP < 0 || f < PFAM[bP]) { bK = K; bP = p; } } }
        if (!nh && !ncl) continue;
        printf("S %s %s %s %s %d %d %d %d |", s->xs, s->ys, s->zs, s->seam, (int)NC, nh, ncl, fc[0]);
        for (int f = 0; f < NFAM; f++) if (fr[f]) { int bk = 0; for (int K = 1; K < KN; K++) if (cw[f][K] > cw[f][bk]) bk = K;
          printf(" %s %d %d %d %d %.4f", FAMS[f], fh[f], fc[f], fr[f], cw[f][bk] > 0 ? (bk + 1 <= 24 ? bk + 1 : 0) : -1, tw[f] > 0 ? cw[f][bk] / tw[f] : 0.0); }
        if (bP >= 0) printf(" | best %d %s %d\n", bK <= 24 ? bK : 0, PNAME[bP], PATS[(size_t)bP * PNU]); else printf(" | best -\n"); }
      pReleaseMemObject(bo); pReleaseMemObject(bx2); pReleaseMemObject(by2); pReleaseMemObject(bz2); free(x2); free(y2); free(z2); }
    free(o); pReleaseMemObject(bp); free(q); free(idx);
  }
  else if (mode == 4) { // punch cancel (k_pcancel): quick check, then every (A length, lag update) case of the passing spots
    const int NC = 25 * 90;   // PC_NC in the .cl: (PC_KMAX + 1) * PC_NP; lag code: 0 none, u = one lag update on update u, 100 + u = two on u, u + 1
    cl_kernel kq = pCreateKernel(PROG, "k_quick", &e); cl_mem bq = buf(n, NULL); int a = setroom(kq);
    pSetKernelArg(kq, a++, sizeof(cl_mem), &bx); pSetKernelArg(kq, a++, sizeof(cl_mem), &by); pSetKernelArg(kq, a++, sizeof(cl_mem), &bz); pSetKernelArg(kq, a++, sizeof(cl_mem), &bq); pSetKernelArg(kq, a++, sizeof(int), &n);
    run_k(kq, n, 3); unsigned char *q = malloc(n); pEnqueueReadBuffer(Q, bq, CL_TRUE, 0, n, q, 0, NULL, NULL); pReleaseMemObject(bq);
    int m = 0; int *idx = malloc(4 * n); for (int i = 0; i < n; i++) if (q[i]) idx[m++] = i;
    if (m) {
      float *x2 = malloc(4 * m), *z2 = malloc(4 * m); double *y2 = malloc(8 * m); for (int i = 0; i < m; i++) { x2[i] = xs[idx[i]]; y2[i] = ys[idx[i]]; z2[i] = zs[idx[i]]; }
      cl_mem bx2 = buf(4 * m, x2), by2 = buf(8 * m, y2), bz2 = buf(4 * m, z2); size_t N = (size_t)m * NC; cl_mem bo = buf(N * 3 * 4, NULL);
      cl_kernel k = pCreateKernel(PROG, "k_pcancel", &e); if (e) die("kernel k_pcancel", e); int b = setroom(k);
      pSetKernelArg(k, b++, sizeof(cl_mem), &bx2); pSetKernelArg(k, b++, sizeof(cl_mem), &by2); pSetKernelArg(k, b++, sizeof(cl_mem), &bz2); pSetKernelArg(k, b++, sizeof(cl_mem), &bo); pSetKernelArg(k, b++, sizeof(int), &m);
      run_k(k, N, 6); float *o = malloc(N * 3 * 4); pEnqueueReadBuffer(Q, bo, CL_TRUE, 0, N * 3 * 4, o, 0, NULL, NULL);
      for (int i = 0; i < m; i++) { int held = 0, clips = 0, nolag = 0, voids = 0, bK = -1, bU = -1; float bE = 0; const Spot *s = &S[idx[i]];
        for (int c = 0; c < NC; c++) { const float *r = o + ((size_t)i * NC + c) * 3; if (r[0] > 0) held++; if (isnan(r[1])) continue; int K = c / 90 + 1, p = c % 90; int u = p <= 45 ? p : 100 + p - 45; clips++; if (u == 0) nolag++; if (r[2] > 0) voids++;
          if (HOLDS_ALL) printf("P %s %s %s %d %d %.3f %d\n", s->xs, s->zs, s->seam, K <= 24 ? K : -1, u, (double)r[1], r[2] > 0);
          if (bK < 0 || (bU != 0 && u == 0)) { bK = K <= 24 ? K : 0; bU = u; bE = r[1]; } }
        if (!held) continue;
        printf("%s %s %s %s %d %d %d %d %d %d %d %.3f\n", s->xs, s->ys, s->zs, s->seam, held, NC, clips, nolag, voids, bK, bU, (double)bE); }
      free(o); pReleaseMemObject(bo); pReleaseMemObject(bx2); pReleaseMemObject(by2); pReleaseMemObject(bz2); free(x2); free(y2); free(z2);
    }
    free(q); free(idx);
  }
  else { // holds: quick check on the GPU, then every drop of the passing spots
    cl_kernel kq = pCreateKernel(PROG, "k_quick", &e); cl_mem bq = buf(n, NULL); int a = setroom(kq);
    pSetKernelArg(kq, a++, sizeof(cl_mem), &bx); pSetKernelArg(kq, a++, sizeof(cl_mem), &by); pSetKernelArg(kq, a++, sizeof(cl_mem), &bz); pSetKernelArg(kq, a++, sizeof(cl_mem), &bq); pSetKernelArg(kq, a++, sizeof(int), &n);
    run_k(kq, n, 3); unsigned char *q = malloc(n); pEnqueueReadBuffer(Q, bq, CL_TRUE, 0, n, q, 0, NULL, NULL); pReleaseMemObject(bq);
    int m = 0; int *idx = malloc(4 * n); for (int i = 0; i < n; i++) if (q[i]) idx[m++] = i;
    if (m) {
      float *x2 = malloc(4 * m), *z2 = malloc(4 * m); double *y2 = malloc(8 * m); for (int i = 0; i < m; i++) { x2[i] = xs[idx[i]]; y2[i] = ys[idx[i]]; z2[i] = zs[idx[i]]; }
      cl_mem bx2 = buf(4 * m, x2), by2 = buf(8 * m, y2), bz2 = buf(4 * m, z2), bdh = buf(4 * NDROPS, DH), bdv = buf(4 * NDROPS, DVY);
      size_t N = (size_t)m * NDROPS; cl_mem bo = buf(N * 12 * 4, NULL); cl_kernel k = pCreateKernel(PROG, "k_holds", &e); int b = setroom(k);
      pSetKernelArg(k, b++, sizeof(cl_mem), &bx2); pSetKernelArg(k, b++, sizeof(cl_mem), &by2); pSetKernelArg(k, b++, sizeof(cl_mem), &bz2); pSetKernelArg(k, b++, sizeof(cl_mem), &bdh); pSetKernelArg(k, b++, sizeof(cl_mem), &bdv);
      pSetKernelArg(k, b++, sizeof(int), &NDROPS); pSetKernelArg(k, b++, sizeof(cl_mem), &bo); pSetKernelArg(k, b++, sizeof(int), &m);
      run_k(k, N, 4); float *o = malloc(N * 12 * 4); pEnqueueReadBuffer(Q, bo, CL_TRUE, 0, N * 12 * 4, o, 0, NULL, NULL);
      for (int i = 0; i < m; i++) { int held = 0, maxh = 0, bk = -1, blag = -2; double bh = 0, bend = 0; float bvy = 0; double y = y2[i]; int runs = 0, clips = 0, nolag = 0, voids = 0;
        for (int d = 0; d < NDROPS; d++) { float *r = o + ((size_t)i * NDROPS + d) * 12; if (r[0] == 0) continue; held++; if ((int)r[1] > maxh) maxh = (int)r[1];
          for (int c = 0; c < 5; c++) { int lag = (int)r[2 + c * 2]; float ey_ = r[3 + c * 2]; if (lag == -2) break; int vo = lag >= 900; if (vo) lag -= 1000; runs++; if (isnan(ey_)) continue; (void)y;
            clips++; if (lag == -1) nolag++; if (vo) voids++;
            double ey = round((double)ey_ * 1000) / 1000;
            if (HOLDS_ALL) printf("C %s %s %s %d %g %g %d %.3f %d\n", S[idx[i]].xs, S[idx[i]].zs, S[idx[i]].seam, DKIND[d], (double)DH[d], (double)DVY[d], lag, ey, vo);
            if (bk < 0 || (blag != -1 && lag == -1) || (lag == blag && ey < bend)) { bk = DKIND[d]; blag = lag; bh = DH[d]; bvy = DVY[d]; bend = ey; } } }
        if (!held) continue; const Spot *s = &S[idx[i]];
        if (bk >= 0) printf("%s %s %s %s %d %d %d %d %g %g %d %.3f %d %d %d %d\n", s->xs, s->ys, s->zs, s->seam, held, NDROPS, maxh, bk, bh, (double)bvy, blag, bend, runs, clips, nolag, voids);
        else printf("%s %s %s %s %d %d %d -1 0 0 0 0 %d 0 0 0\n", s->xs, s->ys, s->zs, s->seam, held, NDROPS, maxh, runs); }
      free(o); pReleaseMemObject(bo); pReleaseMemObject(bx2); pReleaseMemObject(by2); pReleaseMemObject(bz2); pReleaseMemObject(bdh); pReleaseMemObject(bdv); free(x2); free(y2); free(z2);
    }
    free(q); free(idx);
  }
  pReleaseMemObject(bx); pReleaseMemObject(by); pReleaseMemObject(bz); free(xs); free(ys); free(zs);
}
static void add_drop(int k, float h, float vy) { static int cap = 0; if (NDROPS == cap) { cap = cap ? cap * 2 : 512; DH = realloc(DH, 4 * cap); DVY = realloc(DVY, 4 * cap); DKIND = realloc(DKIND, 4 * cap); }
  DKIND[NDROPS] = k; DH[NDROPS] = h; DVY[NDROPS++] = vy; }
int main(int argc, char **argv) {
  if (argc >= 2 && !strcmp(argv[1], "--info")) { load_cl(); fprintf(stderr, "OpenCL devices:\n"); list_devices(-1, NULL); return 0; }
  if (argc < 3) { fprintf(stderr, "usage: bkgpu2 <room> hit5|fast|holds|lower [ntsc] < spots | --info\n"); return 1; }
#ifndef X360
  if (!strcmp(argv[2], "cases")) { NTSC = 0; init_cl(argv[0]); upload_packed(argv[1]); do_cases(argv[3]); return 0; }
#endif
  int mode = !strcmp(argv[2], "fast") ? 1 : !strcmp(argv[2], "holds") ? 2 : !strcmp(argv[2], "lower") ? 3 : !strcmp(argv[2], "hit5") ? 0 : !strcmp(argv[2], "pcancel") ? 4 : !strcmp(argv[2], "pcancel2") ? 5 : -1; if (mode < 0) die("unknown mode", 0);
#ifdef X360
  BkRoom *R = bk_load_room(argv[1]); if (!R) die("cannot load room", 0);
  { char ap[1024]; strncpy(ap, argv[0], 1000); ap[1000] = 0; char *sl = strrchr(ap, '/'); char *bs = strrchr(ap, '\\'); if (bs > sl) sl = bs; if (sl) strcpy(sl + 1, "acos360.bin"); else strcpy(ap, "acos360.bin");
    FILE *t = fopen(ap, "rb"); if (t) fclose(t); else strcpy(ap, "acos360.bin"); ACOS360 = bk_acos_table_from(ap); }
  NTSC = 1; init_cl(argv[0]); upload_room(R);
#else
  NTSC = argc >= 4 && !strcmp(argv[3], "ntsc"); init_cl(argv[0]); upload_packed(argv[1]);
#endif
  HOLDS_ALL = getenv("BK_HOLDS_ALL") && atoi(getenv("BK_HOLDS_ALL")); FOOTPRINT = getenv("BK_FOOTPRINT") && atoi(getenv("BK_FOOTPRINT"));
  if (mode == 5) { const char *pf = getenv("BK_PATS"); if (!pf || !*pf) die("pcancel2 needs BK_PATS", 0); load_pats(pf); if (getenv("BK_YAW")) YAW = atof(getenv("BK_YAW")); }
  const char *df = getenv("BK_DROPS");
  if (df && *df) { FILE *f = fopen(df, "r"); if (!f) die("cannot read BK_DROPS", 0); int k; float h, v; while (fscanf(f, "%d %f %f", &k, &h, &v) == 3) add_drop(k, h, v); fclose(f); if (!NDROPS) die("no drops in BK_DROPS", 0); }
  else { for (int i = 0; i <= 24; i++) add_drop(1, 128 + 0.5f * i, 332);
    for (int v = 0; v < 5; v++) for (int h = 2; h <= 58; h += 4) add_drop(2, (float)h, (float)(-600 - 100 * v));
    for (int i = 0; 20 + 1.5 * i <= 200 + 1e-9; i++) add_drop(3, 20 + 1.5f * i, 0);
    if (mode == 2) for (int i = 1; 200 + 2.5 * i <= 600 + 1e-9; i++) add_drop(3, 200 + 2.5f * i, 0); }
  fprintf(stderr, "bkgpu2: %d drops%s%s\n", NDROPS, HOLDS_ALL ? ", every clip case printed" : "", FOOTPRINT ? ", footprint rule" : "");
  static char obuf[1 << 16]; setvbuf(stdout, obuf, _IOFBF, sizeof obuf);
  int cap = 1 << 16, n = 0; Spot *S = malloc(sizeof(Spot) * cap); char line[256];
  while (fgets(line, sizeof line, stdin)) {
    if (!strncmp(line, "FLUSH", 5)) { scan_batch(mode, S, n); n = 0; printf("DONE\n"); fflush(stdout); continue; }
    if (n == cap) { cap *= 2; S = realloc(S, sizeof(Spot) * cap); }
    S[n].drop[0] = 0; if (sscanf(line, "%39s %39s %39s %63s %23s", S[n].xs, S[n].ys, S[n].zs, S[n].seam, S[n].drop) >= 4) { if (!S[n].drop[0]) strcpy(S[n].drop, "0"); n++; }
  }
  scan_batch(mode, S, n); fflush(stdout); return 0;
}
