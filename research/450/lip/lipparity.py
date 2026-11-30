# Claude 2026-11-23: bk_lip_parity.lua on the spot-134 movie (plain BizHawk timing).
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipparity'; os.makedirs(O, exist_ok=True)
cfg = O + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7
p = subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_lip_parity.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                     env=dict(os.environ, OUTD=O.replace('\\', '/'), NPAUSE='2204'), startupinfo=si, creationflags=0x08000000)
try: p.wait(timeout=1800)
except subprocess.TimeoutExpired: p.kill()
print(open(O + r'\parity.csv').read() if os.path.exists(O + r'\parity.csv') else 'no output', flush=True)
print('LIPPARITY DONE', flush=True)
