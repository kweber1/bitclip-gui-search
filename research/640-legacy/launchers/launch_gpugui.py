# Claude 2026-11-19: start the GPU search page server (gpugui\gpugui.py) in the background, no window.  python launch_gpugui.py [open]
import subprocess, sys, os, time, urllib.request, webbrowser
H = os.path.dirname(os.path.abspath(__file__)); U = 'http://127.0.0.1:8640/'
def up():
    try: return b'gpugui' in urllib.request.build_opener(urllib.request.ProxyHandler({})).open(U + 'api/ping', timeout=2).read()
    except Exception: return False
if up(): print('already running at ' + U)
else:
    py = sys.executable.replace('pythonw.exe', 'python.exe')
    p = subprocess.Popen([py, os.path.join(H, 'gpugui', 'gpugui.py')], cwd=H, creationflags=0x08000000 | 0x00000200)
    for _ in range(60):
        if up(): break
        time.sleep(0.25)
    print(('started pid %d at ' % p.pid) + U if up() else 'did not start: see E:\\banjo\\work\\gui\\server.log')
if len(sys.argv) > 1 and sys.argv[1] == 'open': webbrowser.open(U)
