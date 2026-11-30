# Claude 2026-11-10 (routecands.py): from s35/s36 best/hits files, compute each route's final punch-cancel origin, facing and crack with the
# exact Python port of the search model (m810.py), drop routes that pass within RADC of the cauldron centre, and write a crackscreen list.
# python routecands.py out.txt radc file1 [file2 ...]    lines: "ox oz yawbits cx cz tag" ; also out.txt.routes (tag -> route text)
import sys, re, math
from m810 import *
out, radc, files = sys.argv[1], float(sys.argv[2]), sys.argv[3:]
x0,z0,y0,c0=F(fb(3280061187)),F(fb(1133356413)),F(fb(1134311932)),F(fb(1124607720))
seen=set(); rows=[]; rt=[]
def near(x,z): return math.hypot(float(x)+387,float(z)-406)<radc
for fn in files:
    for line in open(fn):
        m=re.search(r'PopB \| (.*?) -> crack', line)
        if not m: continue
        route=m.group(1).strip()
        if route in seen: continue
        seen.add(route)
        toks=[t for t in route.split() if t!='||']
        x,z,y,c=x0,z0,y0,c0; bad=False
        for i in range(0,len(toks)-2,2):
            turn,mv=toks[i],toks[i+1]
            if turn.startswith('cf'): y=cfyaw(c,DN.index(turn[2:]))
            elif turn.startswith('tw'): y=twyaw(y,int(turn[2:].split('+pause')[0]))
            DX,DZ=moveseq(y,MV[mv])
            for a,b in zip(DX,DZ):
                x=F(x+a); z=F(z+b)
                if near(x,z): bad=True
            c=camnext(c,x,z)
        turn=toks[-2]
        if turn.startswith('cf'): y=cfyaw(c,DN.index(turn[2:]))
        elif turn.startswith('tw'): y=twyaw(y,int(turn[2:].split('+pause')[0]))
        cx,cz=domove(x,z,y,1)
        tag='r%d_%dmv'%(len(rows),len(toks)//2)
        if bad: print('SKIP (cauldron)', route); continue
        rows.append('%d %d %d %d %d %s\n'%(bf(x),bf(z),bf(y),bf(cx),bf(cz),tag)); rt.append('%s | %s | crack %.7f %.7f\n'%(tag,route,cx,cz))
open(out,'w').write(''.join(rows)); open(out+'.routes','w').write(''.join(rt)); print(len(rows),'candidates')
