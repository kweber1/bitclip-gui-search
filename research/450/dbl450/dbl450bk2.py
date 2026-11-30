# Claude 2026-11-17: record the double-floor solution in BizHawk, build the bk2, then play it back (plain movie + companion lag Lua) and report.
import subprocess, os, sys, shutil, json
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, H); import cfgfix
T = r'E:\banjo\Claude outputs\450-double-floor-tas-20261117'; os.makedirs(T, exist_ok=True)
REC = r'E:\banjo\research\450\dbl450-20261117\rec1'
VERIFY_ONLY = len(sys.argv) > 1 and sys.argv[1] == 'verify'
if not VERIFY_ONLY: r = subprocess.run([sys.executable, os.path.join(H, 'dbltrace.py'), 'rec1', r'E:/banjo/work/dbl450/prog-sol1w.txt', 'rec'], capture_output=True, text=True, creationflags=0x08000000); print(r.stdout.strip()) if not VERIFY_ONLY else None
bk2 = os.path.join(T, 'Lobby450-DoubleFloor-PAL.bk2')
if not VERIFY_ONLY:
    r = subprocess.run([sys.executable, os.path.join(T, 'build_dbl450_bk2.py'), REC, bk2], capture_output=True, text=True, creationflags=0x08000000); print(r.stdout.strip(), r.stderr.strip()[-500:])
# playback config: the user's config with the movie's sync settings, own save-RAM folder
cfg = os.path.join(T, 'verify.config.json'); c = json.load(open(r'E:\banjo\tools\BizHawk-2.11.1\config.ini', encoding='utf-8-sig'))
import zipfile; sync = json.loads(zipfile.ZipFile(bk2).read('SyncSettings.json'))['o']
c['CoreSyncSettings']['BizHawk.Emulation.Cores.Nintendo.N64.N64'] = sync
c['CoreSettings']['BizHawk.Emulation.Cores.Nintendo.N64.N64']['UseMupenStyleLag'] = False
c['StartPaused'] = False; c['SoundEnabled'] = False
sv = os.path.join(T, 'save-ram'); os.makedirs(sv, exist_ok=True)
for e in c['PathEntries']['Paths']:
    if e.get('System') == 'N64' and e.get('Type') == 'Save RAM': e['Path'] = sv
json.dump(c, open(cfg, 'w'), indent=1)
si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7
outf = os.path.join(T, 'movie-check.txt')
if os.path.exists(outf): os.replace(outf, outf + '.old')
p = subprocess.Popen([r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', '--config=' + cfg, '--movie=' + bk2, '--lua=' + os.path.join(T, 'Lobby450-DoubleFloor-lag.lua'), '--audiosync=false', r'E:\banjo\roms\banjo.eu.pal.z64'],
                     env=dict(os.environ, OUTF=outf), startupinfo=si, creationflags=0x08000000)
try: p.wait(timeout=600)
except subprocess.TimeoutExpired: p.kill(); print('playback TIMEOUT')
print(open(outf).read() if os.path.exists(outf) else 'no movie-check.txt')
