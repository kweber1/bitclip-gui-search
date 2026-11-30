# killproc.py -- Claude 2026-11-21: stop processes by exe name and command-line text (no windows).
#   python killproc.py EXE INCLUDE [--not EXCLUDE] [EXE INCLUDE [--not EXCLUDE] ...]
#   e.g. python killproc.py python.exe run_h260.py --not "--tag h260ps" EmuHawk.exe emu-lag-h260- --not h260-ps_
import subprocess, sys
a = sys.argv[1:]; rules = []
while a:
    exe, inc = a[0], a[1]; a = a[2:]; exc = None
    if a and a[0] == '--not': exc = a[1]; a = a[2:]
    rules.append((exe, inc, exc))
for exe, inc, exc in rules:
    cond = "$_.CommandLine -like '*%s*'" % inc.replace("'", "''")
    if exc: cond += " -and $_.CommandLine -notlike '*%s*'" % exc.replace("'", "''")
    ps = ("Get-CimInstance Win32_Process -Filter \"Name='%s'\" | Where-Object { %s -and $_.CommandLine -notlike '*killproc.py*' } | "
          "ForEach-Object { Write-Output ('stop ' + $_.ProcessId + ' ' + $_.CommandLine.Substring(0, [Math]::Min(160, $_.CommandLine.Length))); Stop-Process -Id $_.ProcessId -Force }") % (exe, cond)
    r = subprocess.run(['powershell', '-NoProfile', '-NonInteractive', '-Command', ps], capture_output=True, text=True, creationflags=0x08000000)
    out = r.stdout.strip().split('\n') if r.stdout.strip() else []
    print('%s "%s"%s: %d stopped' % (exe, inc, (' not "%s"' % exc) if exc else '', len(out)))
    for l in out[:40]: print('  ', l)
    if r.stderr.strip(): print('  ', r.stderr.strip()[-300:])
