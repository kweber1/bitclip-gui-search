# Claude 2026-11-19: several cupsim.py runs one after the other.  python cupsim_all.py <start:tag> [<start:tag> ...]   log runner\out\cupsim.log
import subprocess, sys, os
H = os.path.dirname(os.path.abspath(__file__)); lo = open(os.path.join(H, 'runner', 'out', 'cupsim.log'), 'a')
for a in sys.argv[1:]:
    st, tag = a.split(':'); subprocess.run([sys.executable, '-u', os.path.join(H, 'cupsim.py'), st, tag, 'all', '16', '1'], cwd=H, stdout=lo, stderr=subprocess.STDOUT, creationflags=0x08000000)
lo.write('CUPSIM ALL DONE\n'); lo.flush()
