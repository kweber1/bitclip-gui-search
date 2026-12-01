# Banjo-Kazooie universal search tool

A tool you run on your own computer to find and check routes in Banjo-Kazooie on an exact copy of the game's movement, collision and camera code. You bring your own ROM and emulator. No ROM, savestate or game code is stored here; the only game-derived files are small collision extracts for two rooms (listed under "What is in this repository").

**Status (2026-11-30):** PAL and NTSC (US 1.0) work. Xbox is not done. `docs/STATUS.md` says what is exact and what is not.

**New here, or an AI agent picking this up?** Read `AGENTS.md` first: it says what each part is, how to run it, how results are confirmed, and what is known not to work.

## What is in this repository

| Folder | What it is | Needs | Guide |
|---|---|---|---|
| (top level), `engine/`, `page/`, `check/`, `state/` | The universal tool: simulator, Pathing, Clips, checker, the page | Node, Python, BizHawk for checks | this file, `docs/STATUS.md` |
| `wss640/` | GPU search for the water switch skip in the 640 note door room (map 0x76), PAL and NTSC, with a fast and a full mode | NVIDIA GPU, CUDA 11.8, Visual Studio 2022 | `wss640/README.md` |
| `ntsc810/` | The 810 note door clip work for NTSC (map 0x93): crack finder, GPU clip scan, route search, emulator checks | same, plus a C compiler for the route search | `ntsc810/README.md` |
| `lag/` | PAL console lag model (how long a frame takes to draw) | Node, Python | `lag/README.md` |
| `research/` | Everything else: PAL 810 (GPU route search, real-console tests), Door of Grunty skip, floor fall-through scans, the 450 door work, punch-cancel census source, results | varies | `research/README.md` |
| `clipdata/` | The 810 note door clip lists for PAL and NTSC, and how to download the clip data of every room (`python tools/get_clipdata.py`) | Python | `clipdata/README.md` |
| `examples/` | Example Pathing jobs (single room and across rooms) and `wallslide450.js`, a self-check of the extra-height wall-slide jump | Node | comments in the files |

Game-derived files kept here so the searches run without extra steps: `wss640/gpu/room.bin` (collision of map 0x76 packed for the GPU), `ntsc810/scan/col93.txt`, `door.txt`, `doorcl.txt` (collision of map 0x93 and its note door), and `engine/meshes.json`. They hold the same geometry as the room files already published by the Bit-Clip Lab.

## What it does

| Part | What you give it | What you get |
|---|---|---|
| **Start from your emulator** | a BizHawk savestate (`.State`, or a `.bk2` movie that starts from one) and your ROM | everything the simulator needs from that moment: Banjo, the camera, the room's camera zones and rails, the objects in the room, learned moves |
| **Start anywhere** (`state/mkstate.py`) | any savestate, a room, optionally a position and facing | a new savestate with Banjo standing there |
| **Pathing** | a start, a target (position, and facing if you want), the moves allowed and how many of each | routes made of whole moves. The goal is "be at the target" or "end with a clip move there". Land, water surface, diving, shock pads, camera buttons |
| **Clips** | a room | the published clip data for that room (hold / clip spots, punch-cancel spots, totals) |
| **Checker** | a savestate and an input list (or a route from Pathing) | the emulator plays it; every game update is compared with the simulator bit for bit (Banjo, camera, floor height) |

The page puts this behind buttons at `http://127.0.0.1:8640`. A PAL / NTSC switch sets the version for every tab. Tabs: **Route search** and **Clip spots** for any room, **My starts and targets** (your own saved places), and two built-in searches: the **640 water launch** (PAL; built-in spots or your own spot from a savestate) and the **810 door clip routes** (PAL and NTSC). The two search tabs need the GPU programs built once: `python wss640/wss.py fetch`, `python wss640/wss.py build pal`, and `research/pal810/s35/build-s37wm.cmd`.

Moving the **3D viewer**'s camera:
- **Turn:** drag, or J / L to turn and I / K to tilt.
- **Move:** right, middle or Shift + drag (the floor follows the pointer), or W A S D, with Q / E for down / up.
- **Zoom:** the wheel or a pinch zooms toward what is under the pointer; + / − zoom too.
- **Look at a spot:** double-click it.
- **Views:** Top view (T), Whole room (H), and a Banjo button that goes back to him.

In the **3D viewer**, the bar under the picture chooses what a click does:
- **Place Banjo (start)**: click the floor where Banjo stands. Hold the button and drag to point him; an arrow shows his facing. Clicks on walls drop to the floor below.
- **Place the target**: click the floor or a clip spot.
- **Draw a guide path**: click floor points along the way Banjo should go. The route search then keeps every update within the chosen distance of that line (the start and the target are joined on at its ends) and measures what is left along it.
- **Watch it live** (next to Find a route): while the search runs, blue dots show where it has been and an orange line its best route so far.
Route search has a **Place Banjo on the map** button that opens its room this way. On the 810 tab (NTSC), **Place Banjo on the map** opens the 810 room. The savestate list there shows every NTSC savestate on this PC that stands in the 810 room, and the search remembers the one you used. The 177 NTSC 810 bitclip spots are drawn in purple in that room.

More on the page (2026-12-01):
- **Get there** searches run in rounds. First a quick, greedy pass with 8 directions and with the room's moving enemies left out (many times faster). Then two passes with finer moves and the enemies, inside a band around the way found (150, then 70 units wide). The route with the fewest updates is kept. Moves include a full-height jump and a steered backflip, each to the landing. Shock and flight pads are taken from the room file when the start is typed in rather than read from a savestate.
- **Spot filter and list** (button next to Clip spots): choose which spots are drawn (cracks that clip, cracks that only hold, punch-cancel spots, the 810 NTSC bitclips) by kind, height range or text in the seam / description. "List the spots in view" lists up to 300, nearest the middle of the picture first, and "Aim at it" makes one the target. In the picture the pointer shows the spot it is over; spots hidden behind a floor or wall are skipped.
- The 3D viewer draws the static objects' collision (CCW's leaves, platforms), so you can click on them. Rooms without a door hold list show their clipping cracks from the Bit-Clip Lab census (up to 12,000 clips and 3,000 holds per room).
- 810 tab (NTSC):
  - **Pot A / Pot B / Pot C / Window ledge** fill in a start. B and C are console readouts to 3 decimals.
  - **No savestate** uses the 810 room's built-in camera; you can type the camera's x, y, z and pitch.
  - **Allow two moves** adds openings of twirl + punch or barge, twice, before the punch cancels, for starts far from the door.

## Needs
- Node.js 20 or newer (the engine and the searches).
- Python 3.9 or newer (the page server and the emulator runs).
- BizHawk 2.11 with the N64 core (only for making starts and for checks).
- Your own Banjo-Kazooie ROM in `.z64` format (PAL or US 1.0).

## Set up
1. Download this folder.
2. `python bksetup.py` and answer the questions (where BizHawk, Node and your ROM are). Settings go to `config.json`.
3. `python start_page.py` (or double-click `Open the tool page.pyw`). The page opens in your browser. `python start_page.py stop` stops it.

Room files are fetched the first time a room is used (from the published Bit-Clip Lab data) and kept in `data/`.

## Using it without the page
```
node bkstate.js <savestate> <rom.z64>                      what the savestate holds
node pathjob.js jobs/<job>.json                            run a Pathing job (see docs/STATUS.md for the job fields)
python check/run_check.py <name> <savestate> <inputs.txt> data/map0xNN.gz.wasm [PAL|NTSC] [end x,y,z]
python state/mkstate.py <out.State> - <room> <way in> [x,y,z] [facing] [1 = all moves] [PAL|NTSC]
```
Input lists are text: one line per stretch, `<frames> <buttons joined by + or -> <stick x> <stick y>`, for example `4 Z+B 0 0`.

## How exact is it
The simulator is checked against the emulator update by update. In a walk / jump / roll / trot / swim test through 82 rooms, 30 rooms matched on every update, and in 26 of those the camera matched on every update too. Where it differs, the cause is almost always something the simulator does not have yet: the game taking control (talking, first-visit scenes), enemies, and things that move. Emulator lag is not simulated. Details in `docs/STATUS.md`.

## Folders
- `engine/` movement, collision, camera and the chain search (from the Bit-Clip Lab, extended).
- `check/` the checker: `bk_check.lua` (trace), `check.js` (compare), `run_check.py`, `survey.py`, `inputs/`.
- `page/` the page (`gui.html`), its web server (`gpugui.py`), the job runner (`guijob.py`) and shared names (`guicat.py`). `state/` the start maker. `tools/` helpers. `vendor/` fzstd (MIT), for zstd savestates on older Node.
- `data/` room list, ways into each room, room-change triggers (`warps.json`), fetched room files.
- `tools/` also has `mkentries.py` (a savestate for every way into every room, needed for routes across rooms), `worldcheck.py` (play a cross-room route in BizHawk), `worldsurvey.py`, `ramprobe.py`.
- `wss640/` the 640 water switch skip GPU search. `ntsc810/` the NTSC 810 note door tools. `lag/` the PAL lag model.
- `jobs/`, `states/`, `logs/`, `work/` are created as you use it.

## Credits
Game code knowledge comes from the banjo-kazooie decompilation project (n64decomp/banjo-kazooie). Room and clip data come from the Bit-Clip Lab.
