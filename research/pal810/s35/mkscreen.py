# Claude 2026-11-10: crackscreen list for every target crack: origin one claw update (C1) before the crack at a fixed facing (bits), exact float inverse.
import sys
from m810 import *
yb=int(sys.argv[1]); out=sys.argv[2]; y=F(fb(yb)); DX,DZ=moveseq(y,1); dx,dz=DX[0],DZ[0]
def inv(c,d):
    o=F(c-d)
    for k in range(-8,9):
        cand=F(fb(bf(o)+k)) if True else o
        if F(cand+d)==c: return cand
    return None
rows=[]; miss=0
for i,l in enumerate(open('targets_all.txt')):
    a,b=map(int,l.split()[:2]); cx,cz=F(fb(a)),F(fb(b)); ox=inv(cx,dx); oz=inv(cz,dz)
    if ox is None or oz is None: miss+=1; continue
    rows.append('%d %d %d %d %d c%d\n'%(bf(ox),bf(oz),yb,a,b,i))
open(out,'w').write(''.join(rows)); print(len(rows),'cracks,',miss,'without an exact origin at this facing')
