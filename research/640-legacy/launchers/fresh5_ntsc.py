# NTSC copy (Claude 2026-11-29): push waits 0..1300, release shown in 1/30 s
# Claude 2026-11-08: fresh.py for the x5/x8 runs, read straight from work\<dir> and work\exits\<dir>. python fresh5.py <dirs...>  (env MP)
import os,sys,collections
B=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','..','work')
CR=['D','DR','DL','L','R']; NM={'0 80':'U','80 80':'UR','80 0':'R','80 -80':'DR','0 -80':'D','-80 -80':'DL','-80 0':'L','-80 80':'UL'}
VTOP=float(os.environ.get('EXIT_MAX','99999'));   # NTSC: launches leaving the water faster than ~5290 reach the reset height (~5045) and void out; user cap 5225 (2026-11-30)
VMIN=4273; MP=int(os.environ.get('MP','3')); out=[]
def wide(d):
    L=sorted(d); b=(0,0,0,0,0); s=0
    for i in range(1,len(L)+1):
        if i==len(L) or L[i]!=L[i-1]+1:
            seg=L[s:i]; c=(len(seg),seg[0],seg[-1],min(d[w] for w in seg),max(d[w] for w in seg)); s=i
            if c[0]>b[0]: b=c
    return b
for z in sys.argv[1:]:
    for v in sorted(os.listdir(os.path.join(B,'exits',z))):
        keep={int(a):int(b) for a,b in (l.split() for l in open(os.path.join(B,z,v,'keep.txt')) if l.strip())}
        SN=[NM[l.strip()] for l in open(os.path.join(B,z,v,'sticks.txt')) if l.strip()]
        S=collections.defaultdict(dict)
        for c in range(5):
            f=os.path.join(B,'exits',z,v,'ex-c%d.txt'%c)
            if not os.path.exists(f): continue
            for l in open(f):
                t=l.split()
                if len(t)<9 or t[3]!='1': continue
                a,k,j=map(int,t[:3]); n,W=divmod(a,1301); vy=float(t[7])
                if vy>=VMIN and vy<=VTOP: S[(c,j,k)].setdefault(keep[n],{})[W]=vy
        for key,byR in S.items():
            good={R:wide(d) for R,d in byR.items()}; good={R:b for R,b in good.items() if b[0]>=MP}
            Rs=sorted(good); s=0
            for i in range(1,len(Rs)+1):
                if i==len(Rs) or Rs[i]!=Rs[i-1]+1:
                    run=Rs[s:i]; s=i
                    if len(run)>=3:
                        ws=[good[r] for r in run]
                        out.append(((len(run)+1)//2,len(run),sum(w[0] for w in ws[::2]),z,v,CR[key[0]],SN[key[1]],key[2],run,ws))
out.sort(key=lambda r:(r[0],r[2]),reverse=True)
for u,n,t,z,v,c,p,k,run,ws in out:
    print('%d/30 rel'%u,z,v,'R%d-%d'%(run[0],run[-1]),c,p,'k%d'%k,'push',[w[0] for w in ws[::2]],'W',['%d-%d'%(w[1],w[2]) for w in ws[::2]],'vy %d-%d'%(min(w[3] for w in ws),max(w[4] for w in ws)))
print(len(out),'found')
