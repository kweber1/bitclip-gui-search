# Claude 2026-11-25: drop my scan / search processes to the lowest priority so the PC stays usable
import subprocess
ps = "Get-Process clip810b,clip810,route810,route810b -ErrorAction SilentlyContinue | ForEach-Object { $_.PriorityClass='Idle'; $_.Name + ' ' + $_.Id }"
r = subprocess.run(['powershell', '-NoProfile', '-Command', ps], capture_output=True, text=True, creationflags=0x08000000); print(r.stdout[-1500:], r.stderr[-300:])
