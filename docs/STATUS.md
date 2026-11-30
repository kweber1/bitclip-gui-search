# What is exact, and what is not (2026-11-20)

"Exact" means: the emulator and the simulator were given the same inputs from the same savestate and every game update had the same position, speed, facing and state, bit for bit.

## Exact (checked in BizHawk, PAL and NTSC US 1.0)
- Standing, walking, creeping, turning, jumping, flap, peck, backflip, roll, claw, barge, beak buster, talon trot and trot jump, sliding, falling, landing.
- Water: walking in, landing in water, treading, swimming on the surface, diving, underwater paddle (A) and stroke (B), surfacing.
- Cameras: follow camera, zoom-point and pivot-point room cameras, rail cameras, C-Left / C-Right turns, the R camera, C-Down zoom, the underwater camera, and the switching between them by the room's camera zones.
- Objects with a collision model, as they stand in the savestate (doors, furniture, podiums, posed animated models).
- Moving water: the bobbing water level and the Lair's waves, started from their values in the savestate (RBB Warehouse, Sandcastle, TTC ...).
- Parts of the room that have already moved (opened doors and gates, raised lids): their vertices are read from the savestate.
- Shock pads: the pad jump (charge, launch, steering, landing). The Pathing move "Shock jump" is offered while Banjo stands on a pad.
- Starting from a savestate: floor tracker, water flags, learned moves, camera, zones, rails, objects are all read from it.

## Not simulated yet
| What | Effect |
|---|---|
| The game taking control: talking, tutorials, first-visit scenes, collecting a jiggy | the route diverges from that update on |
| Enemies and damage | same |
| Things that move after the savestate (they are frozen where they were), characters that push Banjo | a route that touches them is wrong |
| Flight, climbing, poles, transformations, wading boots / turbo trainers | those moves are not offered (flight pads are detected, taking off is not offered) |
| Parts of the room that are moving at the moment of the savestate, or start moving later (a door opening) | they stay where the savestate has them |
| Pad edges | "on a pad" is decided by two points of Banjo's animated body, which is not simulated: within about 4 units of a pad's rim the answer can differ. Routes that press A there are dropped |
| Room changes (load zones) | routes stay in one room |
| Emulator / console lag | a route that makes the game lag (a splash, heavy rooms) can end a few units off even when every update matches |
| Xbox version | nothing yet |

## Known small differences
- Gobi's Valley: one update in the air against a steep slope reads the floor 2 units different.
- CCW Autumn / Winter: on one slope the game stands where the simulator slides.

## Lag (PAL)
`node lag\drawtime.js <savestate> <rom>` predicts how long the real PAL N64 needs to draw the savestate's view; 40 ms or more is a lag frame. Fitted to 248 console views: median error 1.3 ms. Not counted: snow and particles, animated characters' poses, underwater, CPU time. It is a separate tool for now; Pathing and the checker do not use it yet. Details: `lag\README.md`.

## Starting from a savestate: the first update
The first update after loading a savestate uses the pad the game had latched when the state was saved (normally nothing). What a route presses first is read one update later. Pathing plays that update before the route, and every route reports `endUpdate`, the update where its end position is compared.

## Pathing job fields (`jobs/<name>.json`)
`version` (PAL / NTSC), `map` (room number), `start` ({`state`, `rom`} or {`pos`, `yaw`, `cam`}), `target` ({x, y, z}), `goal` (`reach` / `clip`), `reachTol`, `reachFacing`, `reachFacingTol`, `moves` ({walk, turn, punch, jump, roll, trot, shock, camL, camR, camZ, camB, ...: true}), `maxUse` ({move: most times}), `dive` (true = diving allowed), `pads` (false = ignore the savestate's pads), `meshes` (false = ignore moving water and moved doors), `depth` (moves in a route), `beam`, `seconds`, `objective` (`moves` / `time`), `objects` (false = ignore the savestate's objects), `camera` (`fixed` = do not simulate the camera).

## Added 2026-11-24 / 25
- **Room changes (load zones).** `data/warps.json` holds every room-change trigger; `states/entry/` holds a savestate for every way into every room (`mkentries.py`). `node worldpath.js jobs/world/<name>.json` finds a route through several rooms. Checked in BizHawk on a two-room route.
- **Navigator** (`engine/bknav.js`, job field `"nav": true`): crosses a whole room on the exact engine, steered by a map of the room's floors. Walk, jump, swim, dive, underwater swimming, flight from flight pads, pole climbing.
- **Flight** (take-off from a flight pad, flying, flapping) and its camera: a 7,000-unit flight across Treasure Trove Cove matched BizHawk on all 586 updates, player and camera.
- **Pole climbing** and its camera: a route in Mumbo's Mountain matched on all 264 updates, player and camera. Poles are read from the savestate.
- **Solid objects the game has not loaded yet** (never drawn) are now solid, with the room file's collision.
- **Random numbers:** `engine/bkrand.js` is the game's generator, bit for bit. A start can be made with a chosen seed (`state/mkstate.py ... seed=N`).
- Still not simulated: beak bomb camera, things that move or break, enemies, scripted scenes, transformations, boots, carry-over between rooms, 11 rooms entered through a character or object.
- Checker: when the emulator lags, the pad the game read can be ambiguous; the checker now tries both and looks one update ahead. One hand-made flight test still pairs wrongly after several lag frames.
