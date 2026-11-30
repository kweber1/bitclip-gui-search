@echo off
cd /d E:\banjo\research\bitclip-lab\census-v2
call "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" >nul
cl /nologo /O2 /fp:strict /W1 /I"C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v11.8\include" bkgpu2.c /Fo:bkgpu2b.obj /Fe:bkgpu2b.exe > "E:\banjo\research\bitclip-lab\census-v2\build3.log" 2>&1
echo exit n64 %errorlevel% >> "E:\banjo\research\bitclip-lab\census-v2\build3.log"
cl /nologo /O2 /fp:strict /W1 /I"C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v11.8\include" /DX360 bkgpu2.c /Fo:bkgpu2b_x360.obj /Fe:bkgpu2b_x360.exe >> "E:\banjo\research\bitclip-lab\census-v2\build3.log" 2>&1
echo exit x360 %errorlevel% >> "E:\banjo\research\bitclip-lab\census-v2\build3.log"
