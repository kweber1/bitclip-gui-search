# Claude 2026-11-12: start Xenia Canary (Xbox 360) on one of the user's XBLA packages and return at once. portable.txt next to the
# exe keeps config, logs and saves in E:\banjo\tools\xenia_canary_windows. Shown without taking focus.
# usage: python launch_xenia.py [tooie|kazooie]   (default tooie)
import subprocess, os, sys
X = r'E:\banjo\tools\xenia_canary_windows'
PK = {'tooie': r'E:\banjo\roms\Banjo-tooie-xbox', 'kazooie': r'E:\banjo\roms\Banjo-kazooie-xbox'}
pkg = PK[sys.argv[1] if len(sys.argv) > 1 else 'tooie']
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 4   # SW_SHOWNOACTIVATE
p = subprocess.Popen([os.path.join(X, 'xenia_canary.exe'), pkg], cwd=X, startupinfo=si, creationflags=0x00000200)
print('xenia started pid', p.pid, pkg)
