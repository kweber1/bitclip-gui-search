# research: the rest of the work, as it was used

Everything here is kept for reference and for anyone continuing the work. Unlike the top-level tool, `wss640/` and `ntsc810/`, most launchers in this folder still contain the original author's paths (`E:\banjo\...` for BizHawk, ROMs, savestates, the SC64 console tools). Scripts were checked for syntax only unless a line below says otherwise. Read a script's top comment before running it.

| Folder | What it is | State of the result |
|---|---|---|
| `pal810/s35/` | PAL 810 note door: GPU route search to a clip crack (`s37.cu`, meet in the middle; `s38.cu`, `s39.cu` later versions). This is what the page's **810 tab** runs. Build once with `build-s37wm.cmd` | Routes are simulator routes; each one must be screened in BizHawk, most crack arrivals do not clip |
| `pal810/s39_run.py`, `s39rank.py` | batch runs and ranking for `s39` | paths point at `s35/` |
| `pal810/console/` | `sc64_pal810.py`: the agent that tests routes on a real PAL N64 through an SC64 cart, its case list and every result file | Real console: the 9-move crack (-73.8013992, 630.580994) facing 185 with A held 7 updates clipped 10 of 24 times. Holds of 8 to 22 never clipped. 1 back egg: 3 of 4. 6 eggs: 0 of 12 |
| `dog/` | Door of Grunty skip (map 0x93): BizHawk sweep scripts, room and whole-game scans, the door's collision model (`gamescan/asset550-door-model.json`), map pictures | Mechanism explained on the engine. Nothing found that removes the frame-perfect jump on NTSC; lag is the only lever |
| `fallthrough/` | Whole-game scan for floor fall-through spots (fast move pinned on a step edge). `scan3.js` is the corrected scan | `twoways-first-pass/` contains false positives (it counted sliding off the side of stairs). `corrected-9-maps/` is the fixed scan, finished for 9 of 14 maps (0x1B, 0x31, 0x43, 0x44, 0x45 not done: each needs more than 10 minutes) |
| `450/dbl450/` | 450 note door double-floor clip search, including the wall-slide jump that gains extra height | Simulator only. `examples/wallslide450.js` at the top level reproduces the jump on this engine (+13.86 over a plain jump) |
| `450/lip/` | 640 room lip spot 134 / 143 study: why the swim lands on one of two spots, the even/odd HUD | BizHawk (PAL). A buffered swim always gives two exact spots chosen by the game timer's parity |
| `640-legacy/` | The 640 water switch skip scripts as they ran on the author's PC, PAL and NTSC, before they were packaged into `wss640/` | Superseded by `wss640/`; kept because the emulator dump and confirm steps (`cupconfirm.py`, `bk_cup_twdump*.lua`) are not ported yet |
| `census/` | `bkpc.c` + `bkcl*.cl`: the OpenCL punch-cancel census (every punch-cancel clip spot of a room) and its build scripts | Source only |
| `console/` | SC64 console helpers: lag monitor bridge, lag map capture | Need an SC64 cart and the author's console tooling, which is not here |
| `results/ntsc640-spot134/` | NTSC water switch skip, spot 134, rankings so far (push window 2+ and 3+) for the camera sets finished by 2026-11-30 | From the stop state onward only (see `wss640/README.md`). Nothing found yet with release, push and pull all 2 wide |
| `results/ntsc640-emulator-checks/` | NTSC BizHawk checks of predicted launches, and the void-out speed tests | Emulator. Launches above about 5290 void out |

## Running the DoG, lip and console scripts
They were started through a job queue on the author's PC with no windows. Each is a plain `python X.py args` and expects its Lua file under `scripts/`; change the paths at the top. Never start several BizHawk instances on one Lua file: copy the Lua per instance.
