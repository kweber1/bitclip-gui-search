# Claude 2026-11-25: python c810final.py STATEFILE OUTDIR -> BizHawk (hidden, minimised) runs scripts\bk_c810_final.lua
import subprocess, os, sys
env = dict(os.environ, STATE=sys.argv[1].replace('\\', '/'), OUT=sys.argv[2].replace('\\', '/').rstrip('/') + '/'); os.makedirs(sys.argv[2], exist_ok=True)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7
p = subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', r'--lua=E:\banjo\scripts\bk_c810_final.lua', r'--movie=E:\banjo\research\ntsc\us10-carrier.bk2', r'E:\banjo\roms\Banjo-Kazooie (Us v1.0).z64'],
                     cwd=r'E:\banjo\tools\BizHawk-2.11.1', env=env, startupinfo=si, creationflags=0x08000000)
try: p.wait(timeout=1500)
except subprocess.TimeoutExpired: p.kill(); print('TIMEOUT')
print(open(os.path.join(sys.argv[2], 'final.txt')).read())
