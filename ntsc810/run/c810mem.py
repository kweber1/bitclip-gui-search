import subprocess
print(subprocess.run('wmic ComputerSystem get TotalPhysicalMemory', capture_output=True, text=True, shell=True, creationflags=0x08000000).stdout)
print(subprocess.run('wmic OS get FreePhysicalMemory', capture_output=True, text=True, shell=True, creationflags=0x08000000).stdout)
