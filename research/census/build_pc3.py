# Claude 2026-11-14 (build_pc3.py): build the CPU punch-cancel test pc3.c (the bkpc GPU kernel's twin) with MSVC: pc3_pal.exe, pc3_ntsc.exe,
# pc3_x360.exe (C11 for cl2c.h's <tgmath.h>; /fp:strict, no contraction, like gcc -ffp-contract=off). Log: build_pc3.log. No windows.
import os, subprocess
D = os.path.dirname(os.path.abspath(__file__)); L = os.path.join(D, 'build_pc3.log'); cmd = os.path.join(D, 'build_pc3.cmd')
cl = 'cl /nologo /std:c11 /O2 /fp:strict /W1'
open(cmd, 'w').write('@echo off\ncd /d %s\ncall "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\n'
  '%s pc3.c /Fo:pc3_pal.obj /Fe:pc3_pal.exe > "%s" 2>&1\necho exit pal %%errorlevel%% >> "%s"\n'
  '%s /DNTSC pc3.c /Fo:pc3_ntsc.obj /Fe:pc3_ntsc.exe >> "%s" 2>&1\necho exit ntsc %%errorlevel%% >> "%s"\n'
  '%s /DX360 pc3.c /Fo:pc3_x360.obj /Fe:pc3_x360.exe >> "%s" 2>&1\necho exit x360 %%errorlevel%% >> "%s"\n' % (D, cl, L, L, cl, L, L, cl, L, L))
subprocess.run(['cmd', '/c', cmd], creationflags=0x08000000)
print(open(L, errors='replace').read()[-4000:])
