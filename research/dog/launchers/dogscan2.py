# Claude 2026-11-29: whole-room wedge scan, N emulators in parallel, each with its OWN copy of the Lua file so BizHawk config / SaveRAM folders are not shared
# (shared folders gave "Failed to write file ... SaveRAM" dialogs). python dogscan2.py TAG CANDS NCAND NPROC [KEY=VALUE ...]
import os,subprocess,sys,shutil
NW=0x08000000; tag,cands,n,k=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]); ps=[]
per=(n+k-1)//k; S=r'E:\banjo\scripts'
for i in range(k):
    a,b=i*per+1,min(n,(i+1)*per)
    if a>b: break
    name='bk_dog_sweep15_p%02d.lua'%i; shutil.copyfile(os.path.join(S,'bk_dog_sweep15.lua'),os.path.join(S,name))
    e=dict(os.environ); e["DOGLUA"]=name
    ps.append(subprocess.Popen([sys.executable,"dogskip.py","%s-%02d"%(tag,i),"DOG_CANDS="+cands,"DOG_I0=%d"%a,"DOG_I1=%d"%b]+sys.argv[5:],creationflags=NW,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL,env=e))
for p in ps: p.wait()
print("DONE")
