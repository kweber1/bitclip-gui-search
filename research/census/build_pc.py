# Claude 2026-11-14 (build_pc.py): build the punch-cancel census tools in this folder with MSVC (plain C; OpenCL headers from the CUDA
# toolkit; OpenCL.dll is loaded at run time): bkpc.exe (N64 PAL / NTSC) and bkpc_x360.exe (Xbox 360) from bkpc.c. New names and their
# own kernel files (bkcl_pc.cl, bkcl_pc_x360.cl), so the running census tools are untouched. Log: build_pc.log. No windows.
import os, subprocess
D = os.path.dirname(os.path.abspath(__file__)); L = os.path.join(D, 'build_pc.log'); cmd = os.path.join(D, 'build_pc.cmd')
cl = 'cl /nologo /O2 /fp:strict /W1 /I"C:\\Program Files\\NVIDIA GPU Computing Toolkit\\CUDA\\v11.8\\include"'
open(cmd, 'w').write('@echo off\ncd /d %s\ncall "C:\\Program Files\\Microsoft Visual Studio\\2022\\Community\\VC\\Auxiliary\\Build\\vcvars64.bat" >nul\n'
  '%s bkpc.c /Fo:bkpc.obj /Fe:bkpc.exe > "%s" 2>&1\necho exit n64 %%errorlevel%% >> "%s"\n'
  '%s /DX360 bkpc.c /Fo:bkpc_x360.obj /Fe:bkpc_x360.exe >> "%s" 2>&1\necho exit x360 %%errorlevel%% >> "%s"\n' % (D, cl, L, L, cl, L, L))
subprocess.run(['cmd', '/c', cmd], creationflags=0x08000000)
print(open(L, errors='replace').read()[-3000:])
