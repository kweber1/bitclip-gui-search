# Claude 2026-11-12: start Xenia Canary (Xbox 360) on the user's Banjo-Tooie XBLA package and return at once. portable.txt next to the
# exe keeps config, logs and saves in E:\banjo\tools\xenia_canary_windows. Shown without taking focus.
import subprocess, os
X = r'E:\banjo\tools\xenia_canary_windows'; si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 4   # SW_SHOWNOACTIVATE
p = subprocess.Popen([os.path.join(X, 'xenia_canary.exe'), r'E:\banjo\roms\Banjo-tooie-xbox'], cwd=X, startupinfo=si, creationflags=0x00000200)
print('xenia started pid', p.pid)
