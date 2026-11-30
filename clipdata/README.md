# Clip data

## In this folder (810 note door room, map 0x93)
| File | Version | What | Count |
|---|---|---|---|
| `810-ntsc/ntsc810-clip-spots.csv.gz` | NTSC 1.0 | Positions where a lag punch-cancel claw lands in a crack and falls through, with the start-floor height, the pause update and how long A is held | 5,930 lines, 187 different spots (177 with A held 9 or 10 and the pause on update 20; 10 with A held 4, not practical) |
| `810-pal/pal810-clip-A-held-through-jump.csv.gz` | PAL | Cracks that clip with A held through the jump and one lag update on update 22 after B | 97,626 (every crack tested) |
| `810-pal/pal810-clip-A-held-7-updates.csv.gz` | PAL | Cracks that clip with A held 7 updates (14 frames) and one lag update on update 22 | 13,766 |

Columns are in each file's first two lines. `x_bits` / `z_bits` are the exact 32-bit float values; use those when a position has to be exact.

How sure: the NTSC list comes from the GPU scan, checked against the CPU version and replayed on the full simulator; lag is assumed. The PAL lists are simulator results; on a real console the route's crack (-73.8013992, 630.580994) clipped 10 of 24 times with A held 7 updates. No PAL crack clips without a lag update.

Other 810 files: `research/pal810/s35/targets*.txt` and `crack-bits-e24-e22.txt` (the cracks the PAL route search aims for), `ntsc810/scan/clips-near.txt` (the list the NTSC route search aims for).

## Every room, PAL and NTSC: the Bit-Clip Lab data
The clip data for all rooms (floor cracks, hold and clip spots, punch-cancel spots, slope clips, with the room's collision) is published by the Bit-Clip Lab and is too big for this repository (about 2 to 12 MB a room). Get it with:

```
python tools/get_clipdata.py            both versions, every room
python tools/get_clipdata.py PAL        one version
python tools/get_clipdata.py NTSC 0x93  one room
```

Files go to `data/` (`map0xNN.gz.wasm` for PAL, `map0xNN.ntsc.wasm` for NTSC) and are skipped if already there. The page's Clip spots tab and the map read them; a room that is not downloaded yet is fetched the first time it is opened. In code: `require('./engine/room.js').loadRoom(file)` returns the room with `opa` / `xlu` (collision), `props` (objects), `holds`, `cracks`, `hit5`, `slopeclips`, `doors` and the totals.
