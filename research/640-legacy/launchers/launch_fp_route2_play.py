import subprocess
subprocess.Popen(['cmd', '/c', 'start', '', r'E:\banjo\tools\BizHawk-2.11.1\EmuHawk.exe', r'--lua=E:\banjo\mods\route-rec\fp-pad-route2-play.lua', r'E:\banjo\roms\banjo.eu.pal.z64'], cwd=r'E:\banjo\tools\BizHawk-2.11.1', creationflags=0x00000008)
print('launched fp-pad-route2-play')
