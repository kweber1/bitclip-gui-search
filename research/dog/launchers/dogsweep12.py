import os,subprocess,sys
os.environ["DOGLUA"]="bk_dog_sweep12.lua"
subprocess.run([sys.executable,"dogskip.py"]+sys.argv[1:],creationflags=0x08000000)
