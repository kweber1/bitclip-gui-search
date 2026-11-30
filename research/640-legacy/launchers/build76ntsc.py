# Claude 2026-11-29: build the NTSC variant of the 640 water-switch-skip GPU search (swim76 v5 with -DSW_NTSC)
import subprocess
r = subprocess.run(['cmd', '/c', r'E:\banjo\work\swim76v5ntsc\build.cmd'], capture_output=True, text=True, creationflags=0x08000000)
print(open(r'E:\banjo\work\swim76v5ntsc\build.log').read()[-600:])
