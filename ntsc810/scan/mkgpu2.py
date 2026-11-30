# mkgpu.py -- Claude 2026-11-25: build clipgpu.cu (CUDA + host) from clip810e.c by mechanical edits: every global becomes a field of a
# per-thread context (ctx) or of the read-only tables (ctx->g), so the same code runs on the GPU and, unchanged, on the CPU for checking.
import re
L=open('clip810e.c').read().split('\n')
body='\n'.join(L[17:181])            # lines 18..181: maths, collision, predict
fastl=[l for l in L if l.startswith('static RR fast(')][0]
end=L.index(fastl); j=end
while L[j].strip()!='return o; }': j+=1
fast='\n'.join(L[end:j+1])
body=body+'\ntypedef struct { int clip,at,holds; char type; } RR;\n#define QLO (-650)\n#define QHI 275\n'+fast
# remove host-only pieces
body=re.sub(r'static double hexd\(.*?\n','',body); body=re.sub(r'static double NP\[5\].*?\n','',body)
a=body.index('static void init_math(void)'); b=body.index('static f32 ml_acosf'); body=body[:a]+body[b:]
body=body.replace('static unsigned fbits(f32 f){ unsigned u; memcpy(&u,&f,4); return u; }','static unsigned fbits(f32 f){ union { f32 f; unsigned u; } v; v.f=f; return v.u; }')
body=body.replace('static f32 bitsf(unsigned u){ f32 f; memcpy(&f,&u,4); return f; }','static f32 bitsf(unsigned u){ union { f32 f; unsigned u; } v; v.u=u; return v.f; }')
body=body.replace('use_cl(&DOORCL);','ctx->cur=&ctx->g->door;').replace('use_cl(&MAPCL);','ctx->cur=&ctx->g->map;')
body=body.replace('CELL[cells[c]][0]','ctx->cur->CELL[2*cells[c]]').replace('CELL[cells[c]][1]','ctx->cur->CELL[2*cells[c]+1]')
assert 'CELL[' not in body.replace('ctx->cur->CELL[','')
body=body.replace('int cells[512]','int cells[64]')
for pat,rep in [(r'\bT\[','ctx->cur->T['),(r'\bNC\b','ctx->cur->NC'),(r'\bCMIN\[','ctx->cur->CMIN['),(r'\bCMAX\[','ctx->cur->CMAX['),(r'\bYS\b','ctx->cur->YS'),(r'\bZS\b','ctx->cur->ZS'),(r'\bSCALE\b','ctx->cur->SCALE'),(r'\bGN\b','ctx->cur->GN'),
                (r'\bHAS_STORED\b','ctx->HASST'),(r'\bSTORED\b','ctx->STORED'),(r'\bHAVE_DOOR\b','ctx->g->HAVE_DOOR'),(r'\bDPOS\b','ctx->g->DPOS'),(r'\bDGN\b','ctx->g->DGN'),(r'\bDSC\b','ctx->g->DSC'),(r'\bDW\b','ctx->g->DW'),(r'\bDM\b','ctx->g->DM'),(r'\bDR\b','ctx->g->DR'),
                (r'\bNP\[','ctx->g->NP['),(r'\bRPI\b','ctx->g->RPI'),(r'\bPIHI\b','ctx->g->PIHI'),(r'\bPILO\b','ctx->g->PILO'),(r'\bACOS\[','ctx->g->ACOS[')]:
    body=re.sub(pat,rep,body)
body=body.replace('FREE_[q-QLO][k+1]','ctx->g->FREE[(q-QLO)*512+(k+1)]'); assert 'FREE_' not in body
m=re.search(r'int kk4=.*?DT2:DT3;',body); assert m; body=body.replace(m.group(0),'int kk4=((k+1)%40)-1; f32 dt=(i==kk4)?DT2:DT3;')
F=['poly','lib_sinf','lib_cosf','ml_acosf','ml_cos_deg','f_80259554','f_802596AC','nearest_on_edges','cells_for','store','cl_sphere','fast_check','moving_sphere','cl_line','store_back','w_line','w_sphere','w_moving_sphere','ray','ray500','floor_at','floor_snap','predict','fast']
for n in F: body=re.sub(r'\b'+n+r'\(',n+'(ctx,',body)
body=body.replace('store_back(ctx,void)','store_back(ctx,int unused_)').replace('store_back(ctx,)','store_back(ctx,0)')
out=[]
for l in body.split('\n'):
    if l.startswith('static ') and '){' in l.split('{')[0]+'{' and '(' in l.split('{')[0]:
        m=re.match(r'static (.*?)\b(\w+)\(ctx,',l)
        if m and m.group(2) in F: l='DEV static '+m.group(1)+m.group(2)+'(Ctx*ctx,'+l[m.end():]
        else: l='DEV '+l
    out.append(l)
body='\n'.join(out)
body=body.replace('mapply(f32 m[4][4],','mapply(const f32 m[4][4],')
head=open('gpu_head.inc').read(); tail=open('gpu_tail2.inc').read()
open('clipgpu2.cu','w').write(head+'\n'+body+'\n'+tail)
print('ok',len(body))
