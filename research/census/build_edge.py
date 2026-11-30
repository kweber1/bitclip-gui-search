# Claude 2026-11-12 (build_edge.py): build census-v2\x360\census_edge_x360.exe (rim-crack census with the Xbox 360 floor-ray maths) with MSVC. No windows.
import os, subprocess
D = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'x360'); L = os.path.join(D, 'build_edge.log'); cmd = os.path.join(D, 'build_edge.cmd')
open(cmd, 'w').write('@echo off\ncd /d %s\ncall "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\n'
  'cl /nologo /O2 /fp:strict /W1 census_edge_x360.c /Fe:census_edge_x360.exe > "%s" 2>&1\necho exit %%errorlevel%% >> "%s"\n' % (D, L, L))
subprocess.run(['cmd', '/c', cmd], creationflags=0x08000000)
print(open(L, errors='replace').read()[-2000:])
