# ntsc810: the 810 note door clip, NTSC (US 1.0), map 0x93

Tools from the work on clipping through the floor in front of the 810 note door on NTSC with a lag punch cancel. They answer three questions:

1. **Where are the floor cracks?** (`scan/crackscan.c`)
2. **From which exact positions does a punch-cancel claw land in a crack and fall through?** (`scan/clipgpu.cu`, on the GPU)
3. **Which moves get Banjo from a start position onto one of those positions?** (`scan/route810d.c`, `route810e.c`)

This is research code, published as it was used. Read "Before you run anything" below.

## Folders
| Folder | What is in it |
|---|---|
| `scan/` | the programs: crack finder, clip scan (CPU `clip810e.c`, GPU `clipgpu.cu`), route search, the small simulator wrappers (`sim810.js`, `routesim.js`, `camsim.js`, `holdscan.js`), and small data files |
| `run/` | Python launchers (`c810*.py`): build, run in parallel, emulator checks. The core ones are listed below; the rest are one-off experiments kept for reference |
| `lua/` | BizHawk scripts used by the emulator checks |

Data in `scan/`: `col93.txt` (room collision), `door.txt`, `doorcl.txt` (the note door), `near3.txt`, `mix.txt` (small crack lists for the GPU-vs-CPU check), `clips-near.txt` (the clip spots the route search aims for), `gpu-all-u.txt` (every clip found by the full scan), `camcases.txt`, `starts81.txt`, `starts168.txt` (start lists), `pat.txt` (button patterns).

Not included because they are large and can be rebuilt: `cr400.txt` (4.1 million cracks, 197 MB; rebuild with step "Find cracks again") and `free4.txt` (jump table, 11 MB; rebuild with `node export4.js <part> <parts>` and join the parts).

## Before you run anything
- The launchers find `scan/` on their own (or set `C810_DIR`). The simulator wrappers find the engine in `../../engine`.
- The room file is needed once: from the top folder run `node getroom.js 0x93` (it saves `data/map0x93.gz.wasm`, which these tools use for NTSC as well; the collision is the same).
- **The emulator-check launchers still contain the author's paths** (`E:\banjo\...` for BizHawk, the ROM, a carrier movie and the Lua scripts). Change them to yours before using `c810s81check.py`, `c810s168check.py`, `c810auto*.py`, `c810video*.py` and similar. The scan and route-search launchers do not need this.
- On the author's PC these ran through a job queue with no windows. Here you run them directly: `cd run`, then `python c810gpu.py verify`.
- Building needs Visual Studio 2022 and CUDA 11.8 (paths are looked up in `c810.py` and `c810gpu.py`).

## What the clip scan tests
For every crack position, at every floor height Banjo could start the final cancel from:
- A held for 1 to 10 updates (10 = the whole jump)
- one normal-speed frame (the pause) on update 1 to 30, or none; every other frame is lag

One crack at one height with all combinations is one item. An RTX 4090 does about 530,000 items a second; the room within 400 units of the door (173 million items) took about 18 minutes.

## Steps (from `run/`)
1. **Build**: `python c810gpu.py build`
2. **Check the GPU against the CPU**: `python c810gpu.py verify`. It must print `0 DIFFERENT`. Do not trust a scan otherwise.
3. **Scan**: `python c810gpu.py run TAG cracksfile YSTEP COUPLED` (`YSTEP` 2 = start heights every 0.008; `COUPLED` 0 = A length and pause update independent). Output `scan/gpu-TAG.txt`. The whole room in 24 parts: `python c810gpuall.py`.
4. **Read a result line**:
   ```
   C 3258195403 1143243887 -45.0290947 658.069275 -66 20 L 0 0 K9
   ```
   x and z as float bits, the same in decimal (where the claw lands), start-floor height step (x 0.004), the update of the pause frame (`-1` = none), `L` = lands under the floor / `F` = free fall, `K9` = A held 9 updates.
5. **Route search** (CPU). In `scan/`:
   ```
   set C810_START=168.247192 627.661560 331.776
   set C810_NOFP=1
   node startdoor.js tmp.txt          prints the camera value the game settles to
   set C810_CAMBITS=<that value>
   node firstmove.js starts.txt 30
   node startscam.js starts.txt startscam.txt
   ```
   then in `run/`: `python c810startx.py TAG startscam.txt "168.247192 627.661560 331.776" BMIN BMAX`. A search with budget B is complete only up to B-1 moves. Lines starting `CLIP` in `camf-TAG-bBMAX.txt` are routes confirmed by the full simulator.
   Route words: `tw+N` / `tw-N` twirl left / right N steps of 3 degrees, `tl+N` / `tl-N` the same twirl made in lag (4.5 degrees a step; search with `TWL=1`), `crU` (also `UR R DR D DL L UL`) crouch turn, `xN` N lag punch cancels, first moves (an `n` at the end = no lag, e.g. `bgn`): `fp` full punch, `pz` punch + Z, `bg` short barge, `br` barge-release (Z let go 10 VI after B), `bh` long barge (B held 70 updates, Z let go). The first moves' inputs are in `scan/moves810.js`; `firstmove.js` tries the ones in `C810_FIRST` (default: all).
6. **Confirm in BizHawk** with real inputs: `python c810s81check.py camf-file` or `c810s168check.py` (edit the paths first).

Rebuilding: find cracks again with `python c810.py build crackscan.c`, `python c810.py scan 400 N`, `python c810merge.py`. `scan/mkgpu.py` turns the checked CPU code `clip810e.c` into `clipgpu.cu`. Other button patterns: `node pat5.js ...` then `python c810gpu2.py TAG`. Always run the verify step after a rebuild.

## What was found
| A held | Pause on update | Clip spots |
|---|---|---|
| 9 or 10 | 20 | 177 (one stretch of floor) |
| 4 | 1 to 4 | 10, from one thin line of floor height: not practical |
| anything else | any | 0 |

## Limits
- Built for this room and this jump. Another room needs its own collision export, object collision and jump table.
- Lag is assumed, not measured: every frame lags except the pause frame. On a console that only holds where the room lags fully (right by the door). The emulator's own lag is not the console's.
- Crouch turns depend on the camera; the route search uses the camera the simulator settles to. If your camera reads differently at the start, search again.
- After moving the files into this repository, the scripts were checked only for syntax and for loading the engine. The scans themselves were not re-run from this layout.
