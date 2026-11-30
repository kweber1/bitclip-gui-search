# Claude 2026-11-28: confirm the hits found so far (door start -61.754154) with the full route sim. python c810camfnow.py
import os, subprocess, sys
env = dict(os.environ, LAGC='1', NOSTOP='1', C810_START='-61.754154 672.270751 280.847991', C810_NOFP='1', C810_CAMSET='157.922988')
subprocess.run([sys.executable, 'c810camf.py', 'hits2-d61t3now.txt', 'd61t3now'], env=env, creationflags=0x08000000)
print(open(r'E:\banjo\work\c810\camf-d61t3now.txt').read()); print('DONE')
