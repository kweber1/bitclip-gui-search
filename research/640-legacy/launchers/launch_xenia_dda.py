# Claude 2026-11-13: start the TEST COPY of Xenia Canary (E:\banjo\tools\xenia_dda, a copy of xenia_canary_windows with its own
# portable config and saves) on Banjo-Tooie XBLA, for the cutscene-storage tests. The original folder and its saves stay untouched.
# Shown without taking focus; returns at once.   usage: python launch_xenia_dda.py
import subprocess, os
X = r'E:\banjo\tools\xenia_dda'
pkg = r'E:\banjo\roms\Banjo-tooie-xbox'
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 4   # SW_SHOWNOACTIVATE
p = subprocess.Popen([os.path.join(X, 'xenia_canary.exe'), pkg], cwd=X, startupinfo=si, creationflags=0x00000200)
print('xenia (test copy) started pid', p.pid)
