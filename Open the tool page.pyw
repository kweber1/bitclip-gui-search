# Double-click to open the tool page (starts its server if needed; no console window).
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); py = sys.executable.replace("pythonw.exe", "python.exe")
subprocess.Popen([py, os.path.join(H, "start_page.py")], cwd=H, creationflags=0x08000000 if os.name == "nt" else 0)
