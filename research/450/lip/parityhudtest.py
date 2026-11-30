# Claude 2026-11-24: open BizHawk (visible, sound on) with the even/odd HUD at the 640 float spot before the eyes swim.
import subprocess, os, sys, shutil, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\parityhudtest'; os.makedirs(O, exist_ok=True)
cfg = O + r'\cfg.json'; shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
c = json.load(open(cfg, encoding='utf-8-sig'))
for k in ('SoundEnabled', 'SoundEnabledNormal'): c[k] = False
c['StartPaused'] = False
json.dump(c, open(cfg, 'w', encoding='utf-8'), indent=2)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7
st = O + r'\status.txt'
open(st, 'w').write('launch\n')
env = dict(os.environ, HUD_START='2150', HUD_STATUS=st.replace('\\', '/'), HUD_SHOT='E:/banjo/research/parityhudtest/shot')
p = subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + r'\450ws-134p539-1160p535.bk2', r'--lua=E:\banjo\scripts\bk_parity_hud_test.lua', '--config=' + cfg, r'E:\banjo\roms\banjo.eu.pal.z64'],
                     env=env, startupinfo=si, creationflags=0x08000000)
p.wait(timeout=300)
print('PARITYHUD launched pid', p.pid, flush=True)
