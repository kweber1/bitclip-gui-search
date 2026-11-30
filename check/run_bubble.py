# run_bubble.py -- Claude 2026-11-20: python run_bubble.py <name> <savestate>  -> check\out\<name>.bubble.csv + screenshots in check\out\bubble-<name>
import os, sys, collections, csv
H = os.path.dirname(os.path.abspath(__file__)); B = os.path.dirname(H); sys.path.insert(0, B); import bksetup as conf
name, state = sys.argv[1:3]; O = os.path.join(H, 'out'); X = os.path.join(O, 'bubble-' + name); os.makedirs(X, exist_ok=True); out = os.path.join(O, name + '.bubble.csv'); fw = lambda p: p.replace('\\', '/')
conf.emu(os.path.join(H, 'bk_bubble.lua'), 'PAL', dict(CK_STATE=fw(state), CK_OUT=fw(out), CK_SHOT=fw(X), CK_FRAMES=sys.argv[3] if len(sys.argv) > 3 else '1500'), timeout=900, cfg_at=os.path.join(O, 'emu-bubble-' + name))
print(open(out + '.done').read().strip() if os.path.exists(out + '.done') else 'no done file')
R = list(csv.DictReader(open(out))); c = collections.Counter((r['event'], r['gt_mod8']) for r in R); st = collections.Counter(r['state'] for r in R)
print('events by (kind, timer mod 8):', dict(c)); print('Banjo state at the events:', dict(st)); print('first rows:', R[:6]); print('screenshots:', os.listdir(X))
