// rngprof_names.js -- Claude 2026-11-30: names the callers in a check/bk_rngprof.lua log with the US 1.0 symbol map (from building the
// decompilation: data/bksyms_us10.json, [address, name, segment, file]). Level overlays share addresses: give the loaded one.
//   node check/rngprof_names.js <log> <overlay: GV, MM, fight, ...> [first frame] [last frame]      (SYMS=bksyms_pal.json for a PAL log)
//   (check/bk_drawprof.lua logs: the V: / B: entries are left out)
//   FRAMES=<out> also writes one line per frame with the callers' names (for check/actors_check.js RNG_PROF=<out>)
const fs = require('fs'), path = require('path');
const [logf, ov, f0, f1] = process.argv.slice(2); const S = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'data', process.env.SYMS || 'bksyms_usv10.json'), 'utf8'));
const L = S.filter(s => s[2] === 'core1' || s[2] === 'core2' || s[2] === ov || s[2] === 'boot').sort((a, b) => a[0] - b[0]);
function name(a) { let lo = 0, hi = L.length - 1, r = null; while (lo <= hi) { const m = (lo + hi) >> 1; if (L[m][0] <= a) { r = L[m]; lo = m + 1; } else hi = m - 1; } return r ? r[1] + '+' + (a - r[0]).toString(16) : a.toString(16); }
const tot = new Map(); let n = 0; const per = [], PR = [];
const FR = []; for (const ln of fs.readFileSync(logf, 'utf8').split(/\r?\n/)) { if (!ln.includes('|')) continue; const [h, t] = ln.split('|'); const fr = +h.trim().split(/\s+/)[0]; if (f0 && fr < +f0) continue; if (f1 && fr > +f1) continue;
  const toks = t.trim().split(/\s+/).filter(Boolean); const calls = toks.filter(c => !/^[VBCAP]:/.test(c)).map(c => { const [c0, up] = c.split('<'); const m = c0.split('>'); return (m.length > 1 ? m[0] + '>' + name(parseInt(m[1], 16)) : name(parseInt(m[0], 16))) + (up ? '<' + name(parseInt(up, 16)).replace(/\+[0-9a-f]+$/, '') : ''); });
  { let i = 0; FR.push(fr + ' | ' + toks.filter(c => !/^[VBCP]:/.test(c)).map(c => /^A:/.test(c) ? c : calls[i++].replace(/\+[0-9a-f]+/g, '')).join(' ')); }   // (A: actor markers kept, for check/actors_check.js)
  for (const c of toks) { const m = c.match(/^P:([0-9a-f]+)>([0-9a-f]+)$/); if (m) PR.push(fr + ': ' + name(parseInt(m[1], 16)).replace(/\+0$/, '') + ' < ' + name(parseInt(m[2], 16))); }
  for (const c of calls) { const k = c.replace(/\+[0-9a-f]+/g, ''); tot.set(k, (tot.get(k) || 0) + 1); } n++; if (calls.length && per.length < 30) per.push(fr + ': ' + calls.join(' ')); }
if (process.env.FRAMES) fs.writeFileSync(process.env.FRAMES, FR.join('\n') + '\n'); console.log('frames ' + n); for (const [k, v] of [...tot].sort((a, b) => b[1] - a[1])) console.log(String(v).padStart(7) + '  ' + k);
if (PR.length) { console.log('\nprobes (CK_PROBE):'); for (const p of PR.slice(0, 200)) console.log('  ' + p); }
console.log('\nfirst frames:'); for (const p of per) console.log('  ' + p);
