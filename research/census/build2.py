# Claude 2026-11-12 (build2.py): build the v2 Kazooie census tools in this folder with MSVC (plain C; OpenCL headers from the CUDA
# toolkit; OpenCL.dll is loaded at run time): bkgpu2.exe (N64 PAL / NTSC) and bkgpu2_x360.exe (Xbox 360). Log: build2.log. No windows.
import os, subprocess
D = os.path.dirname(os.path.abspath(__file__)); L = os.path.join(D, 'build2.log'); cmd = os.path.join(D, 'build2.cmd')
cl = 'cl /nologo /O2 /fp:strict /W1 /I"C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA\\v11.8\\include"'
open(cmd, 'w').write('@echo off\ncd /d %s\ncall "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\n'
  '%s bkgpu2.c /Fo:bkgpu2.obj /Fe:bkgpu2.exe > "%s" 2>&1\necho exit n64 %%errorlevel%% >> "%s"\n'
  '%s /DX360 bkgpu2.c /Fo:bkgpu2_x360.obj /Fe:bkgpu2_x360.exe >> "%s" 2>&1\necho exit x360 %%errorlevel%% >> "%s"\n' % (D, cl, L, L, cl, L, L))
subprocess.run(['cmd', '/c', cmd], creationflags=0x08000000)
print(open(L, errors='replace').read()[-3000:])
