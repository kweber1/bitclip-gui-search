// moves810.js -- Claude 2026-11-30: the NTSC 810 first moves (punch, punch + Z, barges), each at normal speed (2-frame updates) or
// all in lag (3-frame updates), as button lists per update. Shared by firstmove.js (search starts) and routesim.js (exact-camera replay)
// so both play the same inputs. Timings in VI follow the PAL move models (claude/810-move-models.md), turned into updates.
//   name (firstmove / starts files)   token (routesim)   what is pressed
//   punch_lag / punch_nolag            fp / fpn           B for one update, then nothing                       (full punch)
//   punchz_lag / punchz_nolag          pz / pzn           B, nothing for 30 VI, then Z held 400 VI             (punch, Z held early: crouch slide)
//   barge_lag / barge_nolag            bg / bgn           Z, Z, Z + B, then nothing                            (short barge, Z let go at once)
//   bargerel_lag / bargerel_nolag      br / brn           Z, Z, Z + B, Z held 10 VI more, then let go          (barge-release)
//   bargehold_lag / bargehold_nolag    bh / bhn           Z, Z, Z + B, then B held 70 updates, Z let go        (barge, B held: the long barge, as
//                                                         console-tested on NTSC: routesim token lb, claude/810-ntsc-frozen-barges...)
// Every list is followed by enough empty updates for Banjo to stop (the callers wait).
'use strict';
const VI = (vi, fr) => Math.max(1, Math.round(vi / fr));
const MOVES = {
  punch: { tok: 'fp', label: 'full punch', seq: fr => [{ B: true }] },
  punchz: { tok: 'pz', label: 'punch + Z', seq: fr => [{ B: true }].concat(Array(VI(30, fr)).fill({}), Array(VI(400, fr)).fill({ Z: true })) },
  barge: { tok: 'bg', label: 'short beak barge', seq: fr => [{ Z: true }, { Z: true }, { Z: true, B: true }] },
  bargerel: { tok: 'br', label: 'barge-release', seq: fr => [{ Z: true }, { Z: true }, { Z: true, B: true }].concat(Array(VI(10, fr)).fill({ Z: true })) },
  bargehold: { tok: 'bh', label: 'long beak barge (B held, Z let go)', seq: fr => [{ Z: true }, { Z: true }, { Z: true, B: true }].concat(Array(70).fill({ B: true })) },
};
const BYTOK = {}; for (const [k, m] of Object.entries(MOVES)) BYTOK[m.tok] = k;
// a starts-file name ("twirl_left_3_+_crouch_turn_UR_+_bargehold_lag") -> routesim tokens ("tw+3 crUR bh")
function pretok(p) { if (p.startsWith('TOK:')) return p.slice(4).replace(/,/g, ' ');
  return p.split('_+_').map(s => { const w = s.split('_'); if (w[0] === 'twirl') return (w[3] === 'lag' ? 'tl' : 'tw') + (w[1] === 'left' ? '+' : '-') + w[2]; if (w[0] === 'crouch') return 'cr' + w[2];
    const m = MOVES[w[0]]; return m ? m.tok + (w[1] === 'lag' ? '' : 'n') : ''; }).filter(Boolean).join(' '); }
module.exports = { MOVES, BYTOK, pretok, VI };
