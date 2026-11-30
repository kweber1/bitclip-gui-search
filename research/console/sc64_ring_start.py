# Claude 2026-11-24: start the N64 live lag watcher in the background (so the job runner stays free).
# Finds out which agent is on the cart: NTSC CrackBrute v25 -> sc64_ring_watch.py, PAL Practice v14 -> sc64_pal_ring_watch.py.
# Force one with an argument: python sc64_ring_start.py ntsc|pal.  Stop it by creating E:\banjo\research\ntsc\lagwatch\ring-stop
import os, subprocess, sys
LW = r'E:\banjo\research\ntsc\lagwatch'
here = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, here)
stop = os.path.join(LW, 'ring-stop')
if os.path.exists(stop): os.replace(stop, stop + '.used')
kind = sys.argv[1].lower() if len(sys.argv) > 1 and sys.argv[1].lower() in ('ntsc', 'pal') else None
if kind is None:
    from sc64_crack_brute import SC64, Agent, SC64Error
    link = SC64()
    try: link.reset()
    except SC64Error: pass
    import sc64_pal765b as P                     # PAL magic first: the NTSC agent answers it with 'bad job' (status 4)
    r2 = P.PalAgent(link).run([P.JOB_MAGIC, P.K_PING], timeout=3)
    if r2 and r2.get('status') == 1 and 1 <= r2.get('version', 0) < 100: kind = 'pal'
    else:
        r = Agent(link, log=lambda *a: None).ping(timeout=3)
        kind = 'ntsc'
    link.s.close()
script = 'sc64_pal_ring_watch.py' if kind == 'pal' else 'sc64_ring_watch.py'
log = open(os.path.join(LW, 'ring-watch.log'), 'a')
p = subprocess.Popen([sys.executable, os.path.join(here, script)], cwd=here, stdout=log, stderr=subprocess.STDOUT, creationflags=0x08000000)
print('%s ring watcher (%s) pid %d' % (kind.upper(), script, p.pid))
