import os,subprocess,sys
os.environ["DOGLUA"]="bk_dog_sweep15.lua"
subprocess.run([sys.executable,"dogskip.py","scan15d","DOG_CANDS=E:/banjo/research/dog/roomscan-20261129/cands3.txt","DOG_I0=1","DOG_I1=2","DOG_NU=160","DOG_DHL=0 -5 5 -10 10 -15"],creationflags=0x08000000)
