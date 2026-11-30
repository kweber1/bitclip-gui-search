# Claude 2026-11-25: rank s37/s38/s39 hits by STEPS (every turn and every move = 1): python s39rank.py TAG [TAG...]
import os, re, sys, collections
W = os.path.join(os.path.dirname(os.path.abspath(__file__)), 's35'); R = {}
for tag in sys.argv[1:]:
    T = re.sub(r'\|\s*\n\s*PopB', '| PopB', open(W + '/%s-hits.txt' % tag).read().replace('\r', ''))
    for l in T.split('\n'):
        m = re.match(r'(\d+) steps \| PopB \| (.*?) \|\| (.*?) -> crack (\S+) (\S+) facing (\S+)', l)
        if not m: continue
        mv = (m.group(2) + ' ' + m.group(3)).replace('(final)', '').split(); mv = [t for t in mv if t != '-']
        tw = sum(t.startswith('tw') for t in mv); cf = sum(t.startswith('cf') for t in mv); bg = sum(t in ('BT', 'BR', 'BH') for t in mv)
        R[' '.join(mv)] = (len(mv), tw, bg, cf, float(m.group(4)), float(m.group(5)), m.group(6))
S = sorted(R.items(), key=lambda kv: (kv[1][0], kv[1][1] + kv[1][2], kv[1][1]))
print(len(S), 'routes; by steps:', sorted(collections.Counter(v[0] for v in R.values()).items()))
for name, f in (('all', lambda v: True), ('no barge', lambda v: v[2] == 0), ('at most 1 barge', lambda v: v[2] <= 1)):
    print(name)
    for k, v in [kv for kv in S if f(kv[1])][:10]: print('  %d steps (%d twirls, %d crouch turns, %d barges): %s -> (%.6f, %.6f) facing %s' % (v[0], v[1], v[3], v[2], k.replace('+pause', ''), v[4], v[5], v[6]))
