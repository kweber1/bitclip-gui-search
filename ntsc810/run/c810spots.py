# Claude 2026-11-27: finish search (twirls, crouch turns, lag cancels) from extra frozen short-barge spots, facing 275.492920. python c810spots.py BMAX
import subprocess, sys
for l in open(r'E:\banjo\work\c810\spots5.txt'):
    i, x, z = l.split()
    subprocess.run([sys.executable, 'c810startx.py', 'sp' + i, 'startsSp%s.txt' % i, '%s %s 275.492920' % (x, z), '4', sys.argv[1]], creationflags=0x08000000)
