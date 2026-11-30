const path = require('path'), fs = require('fs'); const B = process.env.HOME + '/mnt/banjo/bkuni'; const ST = require(path.join(B, 'bkstate.js')); const ROM = process.env.HOME + '/mnt/banjo/roms/banjo.eu.pal.z64';
const [mapHex, cx, cy, cz, yaw] = process.argv.slice(2); const r = ST.read(path.join(B, 'states', 'room-' + mapHex + '.State'), ROM); const ram = r.ram, A = ST.ADDR.PAL;
const u = (a) => ram.readUInt32BE(a & 0x7FFFFF), i16 = (a) => ram.readInt16BE(a & 0x7FFFFF), u16 = (a) => ram.readUInt16BE(a & 0x7FFFFF), i32 = (a) => ram.readInt32BE(a & 0x7FFFFF), f = (a) => ram.readFloatBE(a & 0x7FFFFF); const isP = (p) => p > 0x80000400 && p < 0x807FFF00;
const C = A.cubeList, cp = u(C), cnt = i32(C + 40); const arr = u(A.actorArr), mc = u(A.modelCache), pm = u(A.propModels), ps = u(A.propModels + 4);
const y = +yaw * Math.PI / 180, fwd = [-Math.sin(y), -Math.cos(y)]; const out = [];
const minfo = (mp) => { if (!isP(mp) || u(mp) !== 0xB) return 'model not loaded'; const vo = u(mp + 0x10); const v = mp + vo; return 'tris ' + u16(mp + 0x30) + ' size ' + i16(v + 0x16); };
const cube = (a) => { if (!isP(a)) return; const n2 = (u(a) >>> 5) & 0x3F, p2 = u(a + 8); if (!n2 || !isP(p2)) return;
  for (let k = 0; k < n2; k++) { const b = p2 + 12 * k, fl = u16(b + 10), w0 = u(b), pos = [i16(b + 4), i16(b + 6), i16(b + 8)]; const d = [pos[0] - cx, pos[2] - cz]; const dist = Math.hypot(d[0], d[1]), along = d[0] * fwd[0] + d[1] * fwd[1]; const ang = Math.acos(Math.max(-1, Math.min(1, along / (dist || 1)))) * 180 / Math.PI;
    let s; if (fl & 1) { const m = w0; if (!isP(m)) continue; const m14 = u(m + 0x14), m2c = u(m + 0x2C), h3e = u16(m + 0x3E); const act = arr + 8 + (m2c >>> 21) * 0x180; s = 'actor marker 0x' + ((m14 >>> 11) & 0x3FF).toString(16) + ' model 0x' + ((h3e >>> 2) & 0x1FFF).toString(16) + ' scale ' + f(act + 0x128).toFixed(2) + ' ' + minfo(u(mc + 20 * ((u(act + 0x44) >>> 14) & 0x3FF))); }
    else if (fl & 2) { const idx = w0 >>> 20; s = 'model prop 0x' + (idx + 0x2D1).toString(16) + ' scale ' + (fl >>> 8) + '% ' + minfo(u(pm + 12 * idx)); }
    else { const idx = w0 >>> 20; s = 'sprite prop 0x' + (idx + 0x572).toString(16) + ' scale ' + ((w0 >>> 2) & 0xFF); }
    out.push({ dist, ang, s, pos }); } };
for (let i = 0; i < cnt; i++) cube(cp + 12 * i); cube(u(C + 0x40));
out.sort((a, b) => a.dist - b.dist); for (const o of out.filter(o => o.dist < 2500).slice(0, 40)) console.log(o.dist.toFixed(0).padStart(5), ('off-axis ' + o.ang.toFixed(0)).padEnd(13), o.pos.join(' ').padEnd(20), o.s);
console.log('props in all:', out.length);
