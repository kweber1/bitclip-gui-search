# Python port of the s34/s35 PAL 810 move model (float32 exact via numpy)
import numpy as np, struct, math
F=np.float32
def fb(u): return struct.unpack('<f',struct.pack('<I',u))[0]
def bf(x): return struct.unpack('<I',struct.pack('<f',float(x)))[0]
def d64(h,l): return struct.unpack('<d',struct.pack('<Q',(h<<32)|l))[0]
NP=[d64(0x3ff00000,0),d64(0xbfc55554,0xbc83656d),d64(0x3f8110ed,0x3804c2a0),d64(0xbf29f6ff,0xeea56814),d64(0x3ec5dbdf,0x0e314bfe)]
NRPI=d64(0x3fd45f30,0x6dc9c883); NPIHI=d64(0x400921fb,0x50000000); NPILO=d64(0x3e6110b4,0x611a6263)
DT=F(0.04); SC=F(F(0.04)/F(0.0333333)); K29=F(0.29); CAMX=F(355.620117); CAMZ=F(-357.104492)
ANGD=[F(90.0),F(45.0),F(0.009),F(315.0),F(270.0),F(225.0),F(179.991),F(135.0)]
ATAB=[int(F(math.sin(float(F(i*90.0/10000*math.pi/180))))*F(65535.0)) for i in range(10001)]
def NROUND(d): return int(d+0.5) if d>=0 else int(d-0.5)
def n64sinf(x):
    x=F(x); ix=bf(x); xpt=(ix>>22)&0x1ff
    if xpt<0xff:
        dx=float(x)
        if xpt>=0xe6:
            xsq=dx*dx; poly=((NP[4]*xsq+NP[3])*xsq+NP[2])*xsq+NP[1]; r=dx+(dx*xsq)*poly; return F(r)
        return x
    if xpt<0x136:
        dx=float(x); dn=dx*NRPI; n=NROUND(dn); dn=n; dx=dx-dn*NPIHI; dx=dx-dn*NPILO; xsq=dx*dx; poly=((NP[4]*xsq+NP[3])*xsq+NP[2])*xsq+NP[1]; r=dx+(dx*xsq)*poly
        return F(r) if (n&1)==0 else -F(r)
    return F(0)
def n64cosf(x):
    x=F(x); ix=bf(x); xpt=(ix>>22)&0x1ff
    if xpt<0x136:
        ax=-x if x<0 else x; dx=float(ax); dn=dx*NRPI+0.5; n=NROUND(dn); dn=n; dn-=0.5; dx=dx-dn*NPIHI; dx=dx-dn*NPILO; xsq=dx*dx; poly=((NP[4]*xsq+NP[3])*xsq+NP[2])*xsq+NP[1]; r=dx+(dx*xsq)*poly
        return F(r) if (n&1)==0 else -F(r)
    return F(0)
def gdeg(y): return F(float(y)*(3.141592654/180.0))
def upd(v,t): d=F(F(t*K29)-F(v*K29)); return F(v+F(d*SC))
def ml_acosf(x):
    lo,up,idx=0,10000,10000; xa=x if x>=0 else -x; t=int(F(xa)*F(65535.0)) & 0xffff
    while up-lo>=2 and t!=ATAB[idx]:
        idx=(up+lo)//2
        if t<ATAB[idx]: up=idx
        else: lo=idx
    return F(idx*90.0/10000.0)
def yaw_towards(vx,vz):
    h=F(math.sqrt(float(F(F(vz*vz)+F(vx*vx))))) 
    if h<0.01: return None
    a=ml_acosf(F(vx/h))
    if vz<0: a=F(F(180.0)-a)
    if vx<0: a=F(F(360.0)-a)
    return a
def nrmA(a):
    if a>=F(360): a=F(a-F(360))
    if a<F(0): a=F(a+F(360))
    return a
def camyaw(x,z):
    y=yaw_towards(F(CAMX-x),F(CAMZ-z)); return F(0) if y is None else y
def camnext(prev,x,z):
    t=camyaw(x,z); d=bf(t)-bf(prev)
    if -2<=d<=2: return prev
    u=bf(t); u= u-2 if t>prev else u+2; return F(fb(u))
def cfyaw(cam,d): return nrmA(F(float(F(cam+ANGD[d]))+90.0))
def twyaw(y,t):
    e=nrmA(F(y+F(180))); dd=F(3.6) if t>0 else F(-3.6)
    for i in range(abs(t)): e=nrmA(F(e+dd))
    return nrmA(F(e+F(180)))
BT=[500,500,500,500,500,500,420,340,260,180,180,180,180,0,0,0,0,0,0,0,0]
BH=[850,850,850,850,850,850,850,850,770,690,610,530,450,370,290,210,130,130,130,130,0,0,0,0,0,0,0,0]
MV={'P':0,'C1':1,'PZ':2,'BT':3,'BR':4,'BH':5}
def moveseq(yaw,mv):
    DX=[];DZ=[]; vx=F(0); vz=F(0); a=gdeg(yaw); sn=n64sinf(a); cs=n64cosf(a); tx=F(F(160)*sn); tz=F(F(160)*cs)
    def STP(TX,TZ):
        nonlocal vx,vz
        vx=upd(vx,TX); vz=upd(vz,TZ); DX.append(F(vx*DT)); DZ.append(F(vz*DT))
        if abs(vx)<1e-4: vx=F(0)
        if abs(vz)<1e-4: vz=F(0)
    if mv in (0,1):
        N=1 if mv==1 else 60
        for i in range(1,N+1):
            if i<=19: STP(tx,tz)
            else: STP(F(0),F(0))
        return DX,DZ
    crouch=True
    if mv==2:
        for i in range(19): STP(tx,tz)
        for i in range(14): STP(F(0),F(0))
    else:
        if mv==5: S=BH; set0=850
        else: S=BT; set0=500
        tail=0
        if mv==4: crouch=False; tail=60
        vx=F(F(set0)*sn); vz=F(F(set0)*cs)
        for T in S: STP(F(F(T)*sn),F(F(T)*cs))
        for i in range(tail): STP(F(0),F(0))
    if crouch:
        STP(F(0),F(0)); V0=F(math.sqrt(float(F(F(vx*vx)+F(vz*vz))))); ty=yaw_towards(vx,vz)
        STP(F(0),F(0)); s2=c2=F(0)
        if ty is not None: b=gdeg(ty); s2=n64sinf(b); c2=n64cosf(b)
        tm=F(0.7)
        for k in range(80):
            tm=F(tm-DT)
            if tm<0: tm=F(0)
            T=F(F(tm/F(0.3))*V0) if ty is not None else F(0)
            if T>V0: T=V0
            STP(F(T*s2),F(T*c2))
    return DX,DZ
def domove(x,z,yaw,mv):
    DX,DZ=moveseq(yaw,mv)
    for a,b in zip(DX,DZ): x=F(x+a); z=F(z+b)
    return x,z
DN=['U','UR','R','DR','D','DL','L','UL']
def run(x,z,y,cam,route,verbose=True):
    toks=[t for t in route.split() if t!='||']; out=[]
    for i in range(0,len(toks),2):
        turn,mv=toks[i],toks[i+1]
        if turn.startswith('cf'): y=cfyaw(cam,DN.index(turn[2:]))
        elif turn.startswith('tw'): y=twyaw(y,int(turn[2:].split('+pause')[0]))
        x,z=domove(x,z,y,MV[mv]); cam=camnext(cam,x,z)
        out.append((turn,mv,x,z,y,cam))
        if verbose: print('%-12s %-3s (%.7f, %.7f) bits %d %d yaw %.6f (%d) cam %.6f (%d)'%(turn,mv,x,z,bf(x),bf(z),y,bf(y),cam,bf(cam)))
    return out
if __name__=='__main__':
    import sys
    x,z,y,c=F(fb(3280061187)),F(fb(1133356413)),F(fb(1134311932)),F(fb(1124607720))
    print('route t9 (verified):'); run(x,z,y,c,'cfL BT tw-301+pause BT tw+50+pause P || cfDR C1 cfU PZ cfUR C1 cfD C1 cfUR C1')
    print('route t2 6-step:'); run(x,z,y,c,'tw+15+pause PZ tw+123+pause PZ || cfUL C1 - BT cfD C1 cfUR C1')
