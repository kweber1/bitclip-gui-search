import os,subprocess;print(os.cpu_count());print(subprocess.run('wmic cpu get name',capture_output=True,text=True,shell=True,creationflags=0x08000000).stdout)
