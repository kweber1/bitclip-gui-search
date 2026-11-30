# Claude 2026-11-12 (build3.py): build the v2 Kazooie census tools in this folder with MSVC (plain C; OpenCL headers from the CUDA
# toolkit; OpenCL.dll is loaded at run time): bkgpu2b.exe (N64 PAL / NTSC) and bkgpu2b_x360.exe (Xbox 360), the build with the punch-cancel mode (new names: the census may be running bkgpu2.exe). Log: build3.log. No windows.
import os, subprocess
D = os.path.dirname(os.path.abspath(__file__)); L = os.path.join(D, 'build3.log'); cmd = os.path.join(D, 'build3.cmd')
cl = 'cl /nologo /O2 /fp:strict /W1 /I"C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA\\v11.8\\include"'
open(cmd, 'w').write('@echo off\ncd /d %s\ncall "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\n'
  '%s bkgpu2.c /Fo:bkgpu2b.obj /Fe:bkgpu2b.exe > "%s" 2>&1\necho exit n64 %%errorlevel%% >> "%s"\n'
  '%s /DX360 bkgpu2.c /Fo:bkgpu2b_x360.obj /Fe:bkgpu2b_x360.exe >> "%s" 2>&1\necho exit x360 %%errorlevel%% >> "%s"\n' % (D, cl, L, L, cl, L, L))
subprocess.run(['cmd', '/c', cmd], creationflags=0x08000000)
print(open(L, errors='replace').read()[-3000:])
