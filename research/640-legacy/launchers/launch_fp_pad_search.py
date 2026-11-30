# runner wrapper: start BizHawk with the FP pad search (returns at once; BizHawk keeps running on its own)
import subprocess
subprocess.Popen(['cmd', '/c', 'start', '', r'E:\banjo\run-fp-pad-search.cmd'], creationflags=0x00000008)
print('launched E:\\banjo\\run-fp-pad-search.cmd')
