# wss640: water switch skip search (640 note door room, map 0x76)

Finds setups for the "water switch skip": Banjo swims down the tunnel without the dive move, stops, floats back up, and a well-timed push and pull launches him out of the water fast enough to reach the door ledge. The search tries every stop, every wait and every pull, on the GPU, on an exact copy of the game's swimming and collision code.

Works for **PAL** and **NTSC (US 1.0)**. One script runs everything: `wss.py`.

## What you need
- Windows, an NVIDIA GPU (built for RTX 40 series, `-arch=sm_89`; change it in `gpu/build_*.cmd` for other cards)
- CUDA 11.8 and Visual Studio 2022 (edit the two paths in `gpu/build_pal.cmd` / `gpu/build_ntsc.cmd` if yours differ)
- Node.js 20+, Python 3.9+
- BizHawk only for the optional emulator check

## Run it
```
python wss.py fetch                 once: downloads the room file the simulator needs
python wss.py build pal             once per version: compiles gpu\swim76_pal.exe
python wss.py build ntsc
python wss.py run pal 134           search spot 134, all 34 camera sets, fast mode
python wss.py run ntsc 134 nl cr1   only the camera sets named
python wss.py run ntsc 134 --full   full mode
python wss.py rank ntsc ntsc134-nl  rank a finished search again
```

### Fast mode and full mode
| | `--fast` (default) | `--full` |
|---|---|---|
| Slide speeds searched | only the band that reaches the ledge (PAL 4030 to 4450, NTSC 4300 and up) | everything from 3000 up |
| Push waits tried | every 2nd | every one |
| Use it for | the first pass over all camera sets | checking one camera set completely; finding 1-wait push windows |

Fast mode can miss a setup whose push window is only 1 wait wide or whose speed is outside the band. Fast and full write to the same output folder, so use a different `WSS_WORK` folder for a full run of a set you already ran fast.

### Words used
- **Spot** `134` or `143`: where Banjo stands on the lip before the swim (the start traces are `sim/<ver>/start/s134.csv`, `s143.csv`).
- **Camera set**: which camera buttons are pressed before the swim (`nl` = none, `cr1` = C-Right once, `z1` = C-Down once, `d...` = diagonal dive variants, and so on; the full list is `SETS` in `wss.py`).
- **Twirl** `N0`, `L27`, `R41`: no twirl, or a twirl left / right started on that frame, which changes the facing going in.
- **Update**: one step of the game. PAL has 25 a second, NTSC 30. Windows are written as `2/25` or `2/30`: how many updates in a row work.

## From the page
`python start_page.py` (top folder) opens the page; its 640 tab runs this search for PAL with buttons: pick the lip spot and ledge moves, camera sets, twirl range, fast or full. It uses `sim/pal/start/*.csv` (one start file per tested ledge move), `moves/` (where each move ends) and writes to the top-level `work/` folder. NTSC is command line only.

## Reading the result
Results are in `work/<ver><spot>-<set>/rank-mp1.txt`, `rank-mp2.txt`, `rank-mp3.txt` (push window at least 1, 2, 3 waits). The `-flip` folder is the same search with the game's 2-step timer on the other phase. One line is one setup:

```
2/30 rel ntsc134-nl N0 R146-149 D UR k1 push [11, 6] W ['600-610', '558-563'] vy 4766-5006
```

| Part | Meaning |
|---|---|
| `2/30 rel` | the release (letting go of the swim-down) works on 2 updates in a row |
| `ntsc134-nl N0` | search name and twirl |
| `R146-149` | the swim-down rows (updates) covered |
| `D` | creep direction on the way back (stick Down) |
| `UR` | the pull: stick Up-Right |
| `k1` | the pull comes 1 update after the slide starts (a delay, not a window) |
| `push [11, 6]` | for each working release update, how many waits in a row work |
| `W [...]` | those waits, counted in updates after the stop |
| `vy 4766-5006` | launch speed range |
| `pull [2, 1]` | for each working release update, how many pull updates in a row work (the pull window), from the best wait in that push window |

## Environment values
`WSS_NODE` (path of node.exe), `WSS_WORK` (output folder, default `work/`), `WSS_FAST` (`1` / `0`, same as the options), `WSS_VMAX` (top slide speed searched), `WSS_TWIRLS` (for example `"N0 L27 R41"`; default is no twirl plus left and right on every odd frame 1 to 201), `WSS_PROCS` (simulator processes, default 16), `EXIT_MAX` (ranking: drop launches faster than this).

## How it works
1. **Stops** (`sim/<ver>/tools/port76/stops76.js`, CPU): plays the start trace and the swim down in the simulator for every twirl and camera set and writes every place Banjo can stop (`work/stops/...`).
2. **Search** (`gpu/swim76.cu`): for every stop, every wait (PAL 0 to 1000 updates, NTSC 0 to 1300), every creep and every pull, plays the float-up and the launch. `gpu/bkcol_port.h` is the game's collision code ported to the GPU; `gpu/room.bin` is the room.
3. **Rank** (`rank()` in `wss.py`): groups launches into setups and sorts by release window, then push window.

The NTSC build is the same source with `-DSW_NTSC` (30 updates a second, NTSC camera constant).

## Checking a result in the emulator (NTSC)
`emu/check_stop.py` puts Banjo at a stop state in BizHawk and plays the real inputs. It needs the top-level tool set up (`python bksetup.py`) and any NTSC savestate (`NC_STATE=...`). See the comment at the top of the script.

## What is confirmed and what is not (2026-11-30)
- **PAL**: this is a copy of the PAL search used for the 640 setups so far. The copy was run once here as a smoke test (one camera set, three twirls); it has not been compared line by line with the earlier PAL results.
- **NTSC, from the stop onward: confirmed.** Launches predicted by the GPU happened in the NTSC emulator on the predicted waits when Banjo was placed at the stop state (for example rows 146 to 148, waits 600 to 610 and 558 to 563). Two waits at the edge of a window missed.
- **NTSC, getting to the stop: not confirmed.** The start traces and the swim-down inputs are PAL recordings stretched to NTSC timing. Played from the lip in the NTSC emulator the swim does not match the simulator. So NTSC results are real launches from real stop states, but there is no checked input route to those stops yet. That needs an NTSC start trace recorded from the emulator.
- **Void-out (NTSC)**: Banjo is reset if he reaches height about 5025 to 5045. Fastest launch seen to survive: 5223. 5303 voids. Treat anything above about 5290 as a void-out.
- Starts with punches on the lip are not searched for NTSC.
