# start_page.py -- start the tool's page server (page\gpugui.py) in the background, no window, and open it in the browser.
#   python start_page.py          start (if not running) and open http://127.0.0.1:8640/
#   python start_page.py stop     stop it
import subprocess, sys, os, time, urllib.request, webbrowser, json
H = os.path.dirname(os.path.abspath(__file__)); PORT = int(os.environ.get('GPUGUI_PORT', '8640')); U = 'http://127.0.0.1:%d/' % PORT
PIDF = os.path.join(H, 'work', 'gui', 'server.pid')
def up():
    try: return b'gpugui' in urllib.request.build_opener(urllib.request.ProxyHandler({})).open(U + 'api/ping', timeout=2).read()
    except Exception: return False
if len(sys.argv) > 1 and sys.argv[1] == 'stop':
    try:
        pid = int(open(PIDF).read()); subprocess.run(['taskkill', '/PID', str(pid), '/F'] if os.name == 'nt' else ['kill', str(pid)], capture_output=True, creationflags=0x08000000 if os.name == 'nt' else 0); print('stopped', pid)
    except Exception as e: print('not running (%s)' % e)
    sys.exit()
if up(): print('already running at ' + U)
else:
    py = sys.executable.replace('pythonw.exe', 'python.exe'); os.makedirs(os.path.dirname(PIDF), exist_ok=True)
    p = subprocess.Popen([py, os.path.join(H, 'page', 'gpugui.py')], cwd=H, stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, creationflags=(0x08000000 | 0x00000200) if os.name == 'nt' else 0)
    open(PIDF, 'w').write(str(p.pid))
    for _ in range(60):
        if up(): break
        time.sleep(0.25)
    print(('started pid %d at ' % p.pid) + U if up() else 'did not start: see work\\gui\\server.log')
if 'noopen' not in sys.argv: webbrowser.open(U)
