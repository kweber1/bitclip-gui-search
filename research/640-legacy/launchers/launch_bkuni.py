# Claude 2026-11-20: start a universal-tool python script in the background (no window) and return at once.
# python launch_bkuni.py <script under bkuni> <args...>     log: E:\banjo\bkuni\logs\<script name>.log
import subprocess, sys, os
B = r'E:\banjo\bkuni'; s = sys.argv[1].replace('/', '\\'); os.makedirs(os.path.join(B, 'logs'), exist_ok=True); lo = open(os.path.join(B, 'logs', os.path.basename(s) + '.log'), 'a')
p = subprocess.Popen([sys.executable, '-u', os.path.join(B, s)] + sys.argv[2:], cwd=B, stdout=lo, stderr=subprocess.STDOUT, stdin=subprocess.DEVNULL, creationflags=0x08000000 | 0x00000200); print('started pid', p.pid)
