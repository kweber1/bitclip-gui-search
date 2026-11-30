// dialog_texts.js -- Claude 2026-11-30: the game's dialog texts (gcdialog) out of the user's ROMs, for engine/dialog.js.
//   node tools/dialog_texts.js <US 1.0 ROM> [<PAL ROM>]  -> data/dialog/US.json (and data/dialog/PAL.json)
// A text asset (dialogBin_get, code_94620.c): byte 0 = number of languages, then a 16-bit little-endian offset per language (English first);
// at that offset two lists (bottom box, top box): a count, then per entry a command / portrait byte (1..0x1F: command -n, else n & 0x7F) and a
// length-prefixed string. The PAL ROM keeps the texts under other asset numbers: they are matched to the US numbers (the decompilation's)
// by their English bytes. The output is ROM data: it stays in data/ (not in the repository).
'use strict';
const fs = require('fs'), path = require('path'); const BA = require('./bkasset.js');
function parse(b) { if (!b || b.length < 4) return null; const nl = b[0]; if (nl < 1 || nl > 4) return null; const off = b[1] | (b[2] << 8); if (off < 1 + 2 * nl || off >= b.length) return null;
  let p = off; const lists = [];
  for (let i = 0; i < 2; i++) { if (p >= b.length) return null; const n = b[p++]; const L = [];
    for (let j = 0; j < n; j++) { if (p + 2 > b.length) return null; const ch = b[p++]; const cmd = ch > 0 && ch < 0x20 ? -ch : ch >= 0x80 ? ch - 0x80 : ch; const len = b[p++]; if (p + len > b.length) return null;
      L.push([cmd, Array.from(b.subarray(p, p + len))]); p += len; }
    lists.push(L); }
  return { lists, end: p }; }
function scan(A, lo) { const out = {}; for (let id = lo; id < A.count - 1; id++) { const b = A.asset(id); const d = parse(b); if (d && (d.lists[0].length || d.lists[1].length)) out[id] = d.lists; } return out; }
const [us, pal] = process.argv.slice(2); if (!us) { console.log('usage: node tools/dialog_texts.js <US 1.0 ROM> [<PAL ROM>]'); process.exit(1); }
const D = path.join(__dirname, '..', 'data', 'dialog'); fs.mkdirSync(D, { recursive: true });
const U = scan(BA.open(us), 0x900); fs.writeFileSync(path.join(D, 'US.json'), JSON.stringify(U)); console.log('US texts: ' + Object.keys(U).length);
if (pal) { const P = scan(BA.open(pal), 0x500); const key = L => JSON.stringify(L); const byKey = new Map(); for (const [id, L] of Object.entries(P)) { const k = key(L); if (!byKey.has(k)) byKey.set(k, +id); }
  const out = {}, ids = {}; let n = 0; for (const [id, L] of Object.entries(U)) { const pid = byKey.get(key(L)); if (pid != null) { out[id] = P[pid]; ids[id] = pid; n++; } }
  fs.writeFileSync(path.join(D, 'PAL.json'), JSON.stringify(out)); fs.writeFileSync(path.join(D, 'PAL-ids.json'), JSON.stringify(ids)); console.log('PAL texts matched to US numbers: ' + n + ' of ' + Object.keys(P).length); }
