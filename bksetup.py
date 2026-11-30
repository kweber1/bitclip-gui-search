# bksetup.py -- where things are on this computer (config.json next to this file).
#   python bksetup.py            ask for the paths (press Enter to keep the value shown) and write config.json
#   python bksetup.py show       print the current settings
# Used by the tool's python scripts: emulator (BizHawk), node, and per game version: your ROM, a base savestate for the start maker
# (any savestate of that version where Banjo can move), and, only if that savestate was made under a movie, that movie.
import json, os, subprocess, shutil, sys
B = os.path.dirname(os.path.abspath(__file__)); F = os.path.join(B, 'config.json'); NOWIN = 0x08000000 if os.name == 'nt' else 0
BLANK = {'bizhawk': '', 'node': '', 'bizhawk_config': '', 'PAL': {'rom': '', 'base_state': '', 'movie': ''}, 'NTSC': {'rom': '', 'base_state': '', 'movie': ''}}
def _find_node():
    for c in (shutil.which('node'), r'C:\Program Files\nodejs\node.exe'):
        if c and os.path.isfile(c): return c
    return ''
def load():
    c = json.loads(json.dumps(BLANK))
    if os.path.exists(F):
        d = json.load(open(F, encoding='utf-8'))
        for k, v in d.items():
            if isinstance(v, dict) and isinstance(c.get(k), dict): c[k].update(v)
            else: c[k] = v
    if not c.get('node'): c['node'] = _find_node() or 'node'
    return c
def need(c, *keys):
    """Stop with a plain message when a setting the caller needs is missing."""
    for k in keys:
        v = c
        for part in k.split('.'): v = (v or {}).get(part) if isinstance(v, dict) else None
        if not v: raise SystemExit('Setting "%s" is missing. Run:  python bksetup.py   (in %s)' % (k, B))
    return c
def unique_saveram(cfg_path):
    # each emulator run gets its own N64 Save RAM folder: several emulators flushing the same save file on exit collide and
    # BizHawk then shows a "Failed to write file" box that blocks the exit
    c = json.load(open(cfg_path, encoding='utf-8-sig'))
    d = os.path.join(os.path.dirname(os.path.abspath(cfg_path)), 'saveram_' + os.path.splitext(os.path.basename(cfg_path))[0]); os.makedirs(d, exist_ok=True)
    for p in c.get('PathEntries', {}).get('Paths', []):
        if p.get('System') == 'N64' and p.get('Type') == 'Save RAM': p['Path'] = d
    c['BackupSaveram'] = False
    json.dump(c, open(cfg_path, 'w', encoding='utf-8'), indent=2)
def emu(lua, ver, env, timeout=900, cfg_at=None):
    """Run one Lua script in BizHawk for a version (minimised, no windows); returns when the emulator closes."""
    c = need(load(), 'bizhawk', ver + '.rom'); v = c[ver]; cfg = (cfg_at or lua) + '.cfg.json'
    src = c.get('bizhawk_config') or os.path.join(os.path.dirname(c['bizhawk']), 'config.ini')   # BizHawk's own settings file unless another is given
    if os.path.isfile(src):
        shutil.copy(src, cfg)
        try: unique_saveram(cfg)
        except Exception: pass
    a = [c['bizhawk'], '--lua=' + lua] + (['--config=' + cfg] if os.path.isfile(cfg) else []) + ['--audiosync=false'] + (['--movie=' + v['movie']] if v.get('movie') else []) + [v['rom']]
    kw = {}
    if os.name == 'nt': si = subprocess.STARTUPINFO(); si.dwFlags |= subprocess.STARTF_USESHOWWINDOW; si.wShowWindow = 7; kw = dict(startupinfo=si, creationflags=NOWIN)   # minimised, does not take the keyboard
    p = subprocess.Popen(a, env=dict(os.environ, **env), **kw)
    try: p.wait(timeout=timeout)
    except subprocess.TimeoutExpired: p.kill()
if __name__ == '__main__':
    c = load()
    if len(sys.argv) > 1 and sys.argv[1] == 'show': print(json.dumps(c, indent=1)); sys.exit()
    def ask(label, cur, must_exist=True):
        while True:
            v = input('%s\n  [%s]: ' % (label, cur or 'not set')).strip().strip('"') or cur
            if not v or not must_exist or os.path.exists(v): return v
            print('  not found: ' + v)
    print('Settings are kept in ' + F + '\nPress Enter to keep the value in [brackets]. Leave a version empty if you do not have that ROM.\n')
    c['bizhawk'] = ask('BizHawk: full path of EmuHawk.exe (needed for checks and for making starts)', c['bizhawk'])
    c['node'] = ask('Node.js: full path of node.exe (or just "node" if it is on the PATH)', c['node'], must_exist=False)
    c['bizhawk_config'] = ask('BizHawk settings file to use for runs (empty = config.ini next to EmuHawk.exe)', c['bizhawk_config'])
    for ver, name in (('PAL', 'PAL (Europe)'), ('NTSC', 'NTSC (US 1.0)')):
        c[ver]['rom'] = ask('%s ROM, .z64 format' % name, c[ver]['rom'])
        if c[ver]['rom']:
            c[ver]['base_state'] = ask('%s: a savestate of it where Banjo can move (used to make starts in other rooms; optional)' % name, c[ver]['base_state'])
            c[ver]['movie'] = ask('%s: the movie that savestate was made under (empty if none)' % name, c[ver]['movie'])
    json.dump(c, open(F, 'w', encoding='utf-8'), indent=1); print('\nSaved. Start the page with:  python start_page.py')
