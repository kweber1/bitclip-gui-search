# Claude 2026-11-07: give each parallel BizHawk its own N64 Save RAM folder. With 16 emulators sharing .\N64\SaveRAM, two of them
# flushing the same file on exit collide and BizHawk shows a modal "Failed to write file" dialog that blocks the exit (and the pipeline).
import json, os
def unique_saveram(cfg_path):
    c = json.load(open(cfg_path, encoding='utf-8-sig'))
    d = os.path.join(os.path.dirname(os.path.abspath(cfg_path)), 'saveram_' + os.path.splitext(os.path.basename(cfg_path))[0]); os.makedirs(d, exist_ok=True)
    for p in c.get('PathEntries', {}).get('Paths', []):
        if p.get('System') == 'N64' and p.get('Type') == 'Save RAM': p['Path'] = d
    c['BackupSaveram'] = False
    json.dump(c, open(cfg_path, 'w', encoding='utf-8'), indent=2)
