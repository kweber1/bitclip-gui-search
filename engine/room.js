// room.js -- Claude 2026-11-20: room files for the universal tool.
//   roomFile(map, ver)  -> path of data/map0xNN.gz.wasm (PAL) or map0xNN.ntsc.wasm, fetched once from the published Bit-Clip Lab data
//   loadRoom(file)      -> the room object the engine expects (the files are gzip; inside is JSON (older) or the compact "BKB1" format, bkb.js)
'use strict';
const fs = require('fs'), zlib = require('zlib'), path = require('path'), https = require('https'); const DATA = path.join(__dirname, '..', 'data');
const get = (url) => new Promise((res, rej) => https.get(url, (r) => { if (r.statusCode !== 200) { r.resume(); return res(null); } const b = []; r.on('data', d => b.push(d)); r.on('end', () => res(Buffer.concat(b))); }).on('error', rej));
async function roomFile(map, ver) { const h = map.toString(16).toUpperCase().padStart(2, '0'); const pal = ver !== 'NTSC'; const name = pal ? `map0x${h}.gz.wasm` : `map0x${h}.ntsc.wasm`; const f = path.join(DATA, name);
  if (fs.existsSync(f)) return f; fs.mkdirSync(DATA, { recursive: true }); const base = `https://kweber1.github.io/${pal ? 'bitclip-lab-bk-pal' : 'bitclip-lab-bk-us'}/data/`;
  let b = await get(base + name); if (!b && pal) { const parts = []; for (let i = 0; ; i++) { const p = await get(base + `map0x${h}.gz.${i}.wasm`); if (!p) break; parts.push(p); } if (parts.length) b = Buffer.concat(parts); }
  if (!b) throw new Error('no room data for map 0x' + h + ' (' + (ver || 'PAL') + ')'); fs.writeFileSync(f, b); return f; }
function loadRoom(file) { let b = fs.readFileSync(file); if (b[0] === 0x1f && b[1] === 0x8b) b = zlib.gunzipSync(b);
  if (b.toString('latin1', 0, 4) === 'BKB1') { const BKB = require(path.join(__dirname, 'bkb.js')); return BKB.decode(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); }
  return JSON.parse(b.toString('utf8')); }
module.exports = { roomFile, loadRoom, DATA };
