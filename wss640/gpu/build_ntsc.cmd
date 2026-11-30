@echo off
rem Builds swim76_ntsc.exe (edit the two paths below for your Visual Studio / CUDA install; -arch=sm_89 = RTX 40 series)
cd /d %~dp0
call "C:\Program Files\Microsoft Visual Studio\2022\Community\VC\Auxiliary\Build\vcvars64.bat" >nul
"C:\Program Files\NVIDIA GPU Computing Toolkit\CUDA\v11.8\bin\nvcc.exe" -O3 -arch=sm_89 -fmad=false -prec-div=true -prec-sqrt=true -ftz=false -allow-unsupported-compiler -D_ALLOW_COMPILER_AND_STL_VERSION_MISMATCH -maxrregcount=64 -Xptxas -v -DSW_NTSC -o swim76_ntsc.exe swim76.cu > build_ntsc.log 2>&1
echo exit %errorlevel% >> build_ntsc.log
