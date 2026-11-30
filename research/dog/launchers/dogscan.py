# Claude 2026-11-29: whole-room wedge scan, N emulators in parallel. python dogscan.py TAG CANDS NCAND NPROC
import os,subprocess,sys
NW=0x08000000; tag,cands,n,k=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4])
os.environ["DOGLUA"]="bk_dog_sweep15.lua"; ps=[]
per=(n+k-1)//k
for i in range(k):
    a,b=i*per+1,min(n,(i+1)*per)
    if a>b: break
    ps.append(subprocess.Popen([sys.executable,"dogskip.py","%s-%02d"%(tag,i),"DOG_CANDS="+cands,"DOG_I0=%d"%a,"DOG_I1=%d"%b]+sys.argv[5:],creationflags=NW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL))
for p in ps: p.wait()
print("DONE")
