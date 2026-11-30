# Claude 2026-11-14 (build_zl.py): build the census v2 zero-line supplement's CPU tools with MSVC (C11, /fp:strict: no contraction, as
# gcc -ffp-contract=off): zl_cracks_n64.exe / zl_cracks_x360.exe (zl_cracks.c + n64\ or x360\bkcensus.cl) and zl_tests_pal.exe /
# zl_tests_ntsc.exe / zl_tests_x360.exe (zl_tests.c + bkcl.cl / bkcl_x360.cl). Log: build_zl.log. No windows.
import os, subprocess
D = os.path.dirname(os.path.abspath(__file__)); L = os.path.join(D, 'build_zl.log'); cmd = os.path.join(D, 'build_zl.cmd')
cl = 'cl /nologo /std:c11 /O2 /fp:strict /W1'
jobs = [('zl_cracks.c', '', 'zl_cracks_n64'), ('zl_cracks.c', '/DX360', 'zl_cracks_x360'), ('zl_tests.c', '', 'zl_tests_pal'), ('zl_tests.c', '/DNTSC', 'zl_tests_ntsc'), ('zl_tests.c', '/DX360', 'zl_tests_x360')]
s = '@echo off\ncd /d %s\ncall "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\ntype nul > "%s"\n' % (D, L)
for src, df, out in jobs: s += '%s %s %s /Fo:%s.obj /Fe:%s.exe >> "%s" 2>&1\necho exit %s %%errorlevel%% >> "%s"\n' % (cl, df, src, out, out, L, out, L)
open(cmd, 'w').write(s); subprocess.run(['cmd', '/c', cmd], creationflags=0x08000000)
print(open(L, errors='replace').read()[-4000:])
