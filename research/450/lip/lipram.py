# Claude 2026-11-23: RDRAM of both 450ws movies at the paused state before the last swim (134: frame 2204, 143: 2206), and at the room entry.
import subprocess, os, sys, shutil
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__))); import cfgfix
V = r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v100ws450'; O = r'E:\banjo\research\cupstrat\lipram'; os.makedirs(O, exist_ok=True)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; P = []
for b, tag, frames in (('450ws-134p539-1160p535', 'a', (2204, 300, 1000, 1360, 1830)), ('450ws-143p500-1159p945', 'b', (2206, 302, 1002, 1362, 1832))):
    for i, n in enumerate(frames):
        cfg = O + r'\cfg-%s%d.json' % (tag, i); shutil.copy(r'E:\banjo\research\rbb-lobby\claude-76-humanroute-20261022\restroute\v72bk2spot\cfg.json', cfg); cfgfix.unique_saveram(cfg)
        P.append(subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--movie=' + V + '\\' + b + '.bk2', r'--lua=E:\banjo\scripts\bk_ramdump_at.lua', '--config=' + cfg, '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                                  env=dict(os.environ, NPAUSE=str(n), OUTF=(O + r'\ram-%s-%d.bin' % (tag, i)).replace('\\', '/')), startupinfo=si, creationflags=0x08000000))
for p in P:
    try: p.wait(timeout=900)
    except subprocess.TimeoutExpired: p.kill()
print(os.listdir(O)); print('LIPRAM DONE', flush=True)
