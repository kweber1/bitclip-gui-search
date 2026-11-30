# Guide for people and AI agents working on this repository

Read this before changing or running anything. It is short on purpose; each folder has its own README with the details.

## What this is
Tools for finding and checking Banjo-Kazooie glitches on an exact copy of the game's movement, collision and camera code, so that searches can run on a PC or a GPU instead of by hand in the game.

| Part | Folder | One-line use |
|---|---|---|
| Universal tool (simulator, Pathing, Clips, checker, page) | top level, `engine/`, `page/`, `check/`, `state/` | `python bksetup.py`, then `python start_page.py` |
| 640 water switch skip GPU search (PAL + NTSC) | `wss640/` | `python wss640/wss.py run ntsc 134` (`--fast` default, `--full`) |
| NTSC 810 note door clip tools | `ntsc810/` | `cd ntsc810/run && python c810gpu.py verify` |
| PAL console lag model | `lag/` | `node lag/drawtime.js <savestate> <rom>` |
| Everything else, as used (PAL 810, DoG skip, fall-through scans, 450 door, census, results) | `research/` | see `research/README.md` |
| Example jobs and a self-check | `examples/` | `node examples/wallslide450.js` |

## Words you will meet
- **Update**: one step of the game's logic. PAL 25 per second, NTSC 30. A **frame** (VI) is 1/50 s on PAL, 1/60 s on NTSC. A normal update is 2 frames; a **lag** update is 3 or more.
- **Window `N/25`, `N/30`**: N updates in a row on which an input works. `1/30` is frame perfect.
- **Bits**: positions are 32-bit floats. Many tools print them as the raw integer (`3258195403`) because clips depend on the exact value; the decimal next to it is only for reading.
- **Crack**: a gap between floor triangles that Banjo's floor check can fall through. **Clip spot**: a position from which a move ends in a crack.
- **Punch cancel**: claw swipe cancelled by a jump; the usual last move of a floor clip.
- **Twirl `L27`**: a turn started on a given frame; **crouch turn `crUR`**: a turn made while crouching with the stick in that direction.
- **Map `0xNN`**: the game's room number. 0x76 = 640 note door room, 0x93 = 810 note door room.
- **Stop** (wss640): a place Banjo comes to rest under water after the swim down. **W**: updates waited at the stop. **Creep**, **push**, **pull**: the stick inputs of the float-up and launch.

## The one rule: a result is not real until it is confirmed
Results come in levels. Always say which level a result has reached.

1. **Fast model** (GPU scan): quick, covers everything, can be wrong at the edges.
2. **Full simulator replay** (`engine/`, on the CPU): the exact code, update by update.
3. **Emulator with real inputs** (BizHawk through `check/run_check.py`, `wss640/emu/`, `ntsc810/run/*check.py`).
4. **Real console.** The emulator's lag is not the console's lag. Anything that depends on lag is only proven on a console.

Things that went wrong before, so you do not repeat them:
- A GPU and a CPU build of the same scan can differ. Run the verify step (`0 DIFFERENT`) after every rebuild.
- A window's edge values are the first to fail in the emulator. Report the window that was actually confirmed.
- A value described as "k15" or "W 600" is a delay or a wait, not a window. Check the README table before describing a result to someone.
- NTSC results in `wss640` are confirmed only from the stop state onward (see its README). Do not present them as full setups.
- A scan that looks only at the end position of a move can count "slid off the side" as "fell through the floor". Check that there is floor directly above.

## Setting up
1. Node.js 20+, Python 3.9+. For checks: BizHawk 2.11 and your own ROM (`.z64`, PAL or US 1.0). For the GPU searches: Windows, an NVIDIA GPU, CUDA 11.8, Visual Studio 2022.
2. `python bksetup.py` writes `config.json` (your paths). It is not in the repository; never commit it.
3. Room files download themselves the first time a room is used (`node getroom.js 0x93`), into `data/`. `python wss640/wss.py fetch` gets the one `wss640` needs.

## Where things are
```
engine/      bkcol.js (collision), bkmove.js (movement, all moves), bkcam.js (cameras), bkchain.js / bksearch.js (route search),
             bknav.js (crossing a room), bkrand.js (random numbers), room.js (room files), bkb.js (room file format)
             actors/: the room's enemies and moving actors (mapactors.js attaches them; collide.js = touching; one file per actor kind;
             docs/STATUS.md "Room actors" lists them and what is exact)
pathjob.js   one Pathing job (fields: docs/STATUS.md)        worldpath.js   routes through several rooms
bkstate.js   read a BizHawk savestate                         clips.js       clip data of one room
check/       bk_check.lua + check.js + run_check.py: play inputs in BizHawk and compare every update with the simulator
state/       mkstate.py: make a savestate at a chosen place
page/        the page (gui.html) and its server (gpugui.py); guicat.py holds shared names
tools/       lua.py (run one Lua script in BizHawk, no windows), address finders for US 1.0
wss640/      wss.py (everything), gpu/ (CUDA source), sim/pal, sim/ntsc (stop simulator), emu/ (NTSC emulator check)
ntsc810/     scan/ (programs + data), run/ (launchers), lua/ (BizHawk scripts)
research/    the rest of the work as used; examples/  example jobs and a self-check
lag/         PAL draw-time and frame-pacer model
docs/        STATUS.md: what the simulator gets exactly right and what it does not
```

## What the simulator can do (and how it was checked)
Walking, jumps, rolls, claw, barge, trot, backflip, beak buster; swimming on the surface, diving and underwater swimming; flight from flight pads; pole climbing; shock pads; the cameras for all of these; room changes through the game's triggers (`data/warps.json`, `worldpath.js`); wall contact that changes a jump (the wall-slide jump in `examples/wallslide450.js`). `docs/STATUS.md` has the list with what was matched against BizHawk update by update, and what is not simulated (enemies, scripted scenes, transformations, doors that open later).
- Flight pads and poles are read from a savestate, so routes that fly or climb need a start made from a savestate, not a typed position.
- Routes across rooms need the way-in savestates: `python tools/mkentries.py PAL` makes them with BizHawk (they cannot be shipped).
- Quick self-checks that need no emulator: `node examples/wallslide450.js`, and a Pathing job with `"nav": true` (see `examples/jobs/`). Example jobs have `<your rom>.z64` and `<your savestate>.State` where your own files go.

## The page
`python start_page.py` serves `page/gui.html`. Jobs are queued and run one at a time by `page/guijob.py`. Outputs go to `work/`. The switch at the top left (PAL / NTSC 1.0) sets the game version for every tab.
- **Route search** (any room): start from a savestate or a typed position, target, allowed moves; goal "stand on it" or "end with a clip move there".
- **Clip spots** (any room): the published clip data; a spot can be sent to Route search as the target.
- **My starts and targets**: the user's own saved starts and targets (`work/gui/library.json`), usable in Route search.
- **Water launch, 640 room** (built-in, same screen for PAL and NTSC): the two red-eye spots ship with start files; **"Add your own spot"** takes typed values (x, y, z, facing, camera angle of Banjo standing in Talon Trot on the ledge; `wss640/sim/mkstart.js` writes the start file from a template, no emulator) or a PAL savestate (played once in BizHawk; needed for ledge moves). Spots are in `work/gui/spots.json` (ids `u1`, `u2`, ...). PAL results live in `work/`, NTSC in `work/ntsc/`. NTSC is confirmed from the stop onward only. A typed spot is Banjo standing on the ledge (not in Talon Trot). `wss640/sim/ledge.js` plays ledge moves from it in the simulator (same button timings as the emulator script) and writes the start file; from spot 134's values it reproduces the emulator-made starts for punch, double punch, barge and the crouch-faces to the last digits shown (position, facing, camera yaw and camera position), and the stops made from them agree to 7 digits. A typed spot's starting camera is the template camera moved and turned to the typed angle (an approximation); NTSC ledge moves are not checked against an emulator; only one of the two update phases of the dive is searched.
- **810 door clip routes** (built-in): PAL runs `research/pal810/s35/s37wm.exe` (PopA, PopB or a custom start). NTSC runs the `ntsc810` route search from any start near the door (job type `clip810n`: `startdoor.js`, `firstmove.js`, `startscam.js`, then `c810startx.py`).
- **Lag as a move option**: in Route search every move has an "in lag" box (job fields `lagMoves` / `lagOnly`; `engine/bkchain.js` plays the move with 3-frame updates). Works for PAL and NTSC. The 810 tab shows one move table for both versions; since 2026-11-30 every cell can be ticked: NTSC has punch + Z, barge-release and the long barge (B held, Z let go) as first moves, normal or in lag, and twirls in lag (4.5° a step, env `TWL=1` for `route810d`); PAL has every move in lag too (`s37.cu` moves 6-11, mask bits 64-2048, tables read from the engine) and twirls in lag (5.4° a step, mask bit 4096). A crouch turn in lag gives the same facing as at normal speed.
- **Lag prediction** (PAL): draw time of the view a savestate shows (`lag/drawtime.js`); 40 ms or more is a lag frame.
- **PDF sheets**: every route table has "Make a PDF sheet". The user can add pre-moves (one per line) and the exact place they must end (x, y, z, facing, camera); the sheet is printed by the browser.
- Both 810 searches let the user tick the moves to use. PAL: the search is rebuilt with `-DMVMASK=n` for the choice. NTSC: turns, first moves (lag / no lag) and whether the approach punch cancels are in lag (`LAGC`). The NTSC search needs the user's NTSC ROM (`config.json`) and any NTSC savestate standing in the 810 room.
- **Map** (Route search tab): top view of the room (`roommap.js` -> `data/mapview-0xNN.json`), clip spots, start, target and the selected route's path (`path` in the route results). Click sets the target, Shift + click the start.
- **Clip data**: `clipdata/` has the 810 clip lists for PAL and NTSC. Every room's data is downloaded on demand, or all at once with `python tools/get_clipdata.py` (button on the Clip spots tab).
- **NTSC water launch**: under the NTSC switch the Water launch tabs run `wss640/wss.py run ntsc` and list the NTSC rankings (shipped ones from `research/results/` plus new ones in `work/`).
- To add another built-in search: a job type in `check_spec` and `title` (`gpugui.py`), a function in `guijob.py`, a section and a nav button in `gui.html`.

## Version differences that matter
- Most NTSC RAM addresses used here are the PAL ones minus `0x9D0` (for example player position PAL `0x37CF70`, NTSC `0x37C5A0`); a few differ. `addr.lua` has the table, `tools/` the finders.
- NTSC runs 30 updates a second, so every per-update amount (speeds, timers, waits) differs from PAL. A PAL input list cannot be reused on NTSC by stretching it; record a new one.
- In `engine/`, pass `version: 'PAL'` or `'NTSC'` when making a `Player`.

## Rules for running things
- Scripts that start BizHawk run it minimised with no console windows. Keep it that way (`creationflags=0x08000000`).
- Do not run several BizHawk instances on the same Lua file at once: they share a config and SaveRAM folder and raise "Failed to write file" dialogs. Copy the Lua file per instance.
- GPU searches write `done.txt` per folder and skip finished folders, so a stopped run can be started again.
- Output folders (`work/`, `jobs/`, `states/`, `logs/`, `check/out/`) are not in the repository.
- Some launchers in `ntsc810/run/` still hold the original author's paths (`E:\banjo\...`). Fix the paths in the script you use; do not assume they exist.

## When you add something
- Put a comment at the top of every script: what it does, the command line, what it writes.
- Write down how the result was confirmed and what was not checked, in the folder's README.
- No ROMs, savestates, emulator configs or `config.json` in commits.
