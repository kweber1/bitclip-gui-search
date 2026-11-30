# Claude 2026-11-17: capture every VI of Lobby450-DoubleFloor-PAL.bk2 in BizHawk (minimised, no console). Encoding runs separately (video/encode.py).
import subprocess, os, sys, json, zipfile, glob
T = r'E:\banjo\Claude outputs\450-double-floor-tas-20261117'; V = os.path.join(T, 'video'); os.makedirs(os.path.join(V, 'frames'), exist_ok=True)
old = os.path.join(V, 'frames-old'); os.makedirs(old, exist_ok=True)
for p in glob.glob(os.path.join(V, 'frames', '*.png')): os.replace(p, os.path.join(old, os.path.basename(p)))
bk2 = os.path.join(T, 'Lobby450-DoubleFloor-PAL.bk2')
c = json.load(open(r'E:\banjo\tools\BizHawk-2.11.1\config.ini', encoding='utf-8-sig'))
c['CoreSyncSettings']['BizHawk.Emulation.Cores.Nintendo.N64.N64'] = json.loads(zipfile.ZipFile(bk2).read('SyncSettings.json'))['o']
c['CoreSettings']['BizHawk.Emulation.Cores.Nintendo.N64.N64']['UseMupenStyleLag'] = False
c['StartPaused'] = False; c['SoundEnabled'] = False; c['ClockThrottle'] = False; c['FrameSkip'] = 0; c['RunInBackground'] = True
sv = os.path.join(T, 'save-ram'); os.makedirs(sv, exist_ok=True)
for e in c['PathEntries']['Paths']:
    if e.get('System') == 'N64' and e.get('Type') == 'Save RAM': e['Path'] = sv
cfg = os.path.join(T, 'capture.config.json'); json.dump(c, open(cfg, 'w'), indent=1)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7
p = subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--config=' + cfg, '--movie=' + bk2, '--lua=' + os.path.join(V, 'capture.lua'), '--gdi', r'E:\banjo\roms\banjo.eu.pal.z64'],
                     env=dict(os.environ, VID_DIR=V.replace('\\', '/') + '/'), startupinfo=si, creationflags=0x08000000)
try: p.wait(timeout=900)
except subprocess.TimeoutExpired: p.kill(); print('TIMEOUT')
print(open(os.path.join(V, 'status.txt')).read() if os.path.exists(os.path.join(V, 'status.txt')) else 'no status', len(glob.glob(os.path.join(V, 'frames', '*.png'))), 'frames')
