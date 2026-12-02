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
| Enemies and damage | ported from the game's code; the Mumbo's Mountain ones checked in BizHawk (see "Room actors" below) |
| Things that move after the savestate (they are frozen where they were), characters that push Banjo | a route that touches them is wrong |
| Pole climbing in the move chain | Route search does not offer it (it is in the navigator, `"nav": true`); flight from a pad, transformations, wading boots, turbo trainers: see "Moves added 2026-11-30" |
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
Added 2026-12-01/02: `nav` (true = the long-distance navigator), `rail` ({pts, width}: a drawn guide path, searched leg by leg), `autoRail` (false = do not work a guide path out of the floors when none is drawn), `enemies` (`around` / `kill` / `both`: what to do about an enemy that hurts Banjo on a leg; default `both`), `actorCheck` (false = do not play the legs with the moving actors), `then` ([{`target`, `goal` (`reach` / `clip` / `pass`), `reachTol`, `seconds`}, ...]: further goals, each searched from where the route to the one before it ends; `pass` = the first update within `reachTol` of the spot in any state).

## Added 2026-11-24 / 25
- **Room changes (load zones).** `data/warps.json` holds every room-change trigger; `states/entry/` holds a savestate for every way into every room (`mkentries.py`). `node worldpath.js jobs/world/<name>.json` finds a route through several rooms. Checked in BizHawk on a two-room route.
- **Navigator** (`engine/bknav.js`, job field `"nav": true`): crosses a whole room on the exact engine, steered by a map of the room's floors. Walk, jump, swim, dive, underwater swimming, flight from flight pads, pole climbing.
- **Flight** (take-off from a flight pad, flying, flapping) and its camera: a 7,000-unit flight across Treasure Trove Cove matched BizHawk on all 586 updates, player and camera.
- **Pole climbing** and its camera: a route in Mumbo's Mountain matched on all 264 updates, player and camera. Poles are read from the savestate.
- **Solid objects the game has not loaded yet** (never drawn) are now solid, with the room file's collision.
- **Random numbers:** `engine/bkrand.js` is the game's generator, bit for bit. A start can be made with a chosen seed (`state/mkstate.py ... seed=N`).
- Still not simulated: beak bomb camera, most things that move or break, the enemies not listed under "Room actors", scripted scenes, transformations, boots, carry-over between rooms, 11 rooms entered through a character or object.
- Checker: when the emulator lags, the pad the game read can be ambiguous; the checker now tries both and looks one update ahead. One hand-made flight test still pairs wrongly after several lag frames.

## Moves added 2026-11-30
- **810 searches, every move in the move table.** NTSC (`ntsc810`): first moves punch + Z, barge-release and the long barge (B held,
  Z let go; the console-tested `lb`), each at normal speed or all in lag (`scan/moves810.js`); twirls in lag (90 x dt = 4.5 degrees a
  step, `TWL=1`, tokens `tl+N`). Checked: the rebuilt search still finds the known 13-move route from the 168 start (and with lag
  twirls finds 8 routes, all confirmed by the exact-camera replay, e.g. `tl-36` in place of `tw-54`; that search took 1054 s against
  167 s without lag twirls). PAL (`research/pal810/s35/s37.cu`): every move also all in lag (DT 0.06; the
  move tables were read from the exact engine with `paltables.js` and the model's displacement matches the engine to the last digit for
  all 12 moves), twirls in lag (5.4 degrees a step). A default build (no lag moves) is unchanged (same nodes and table on a test run).
  Not yet checked in BizHawk with real lag: lag is assumed for every update of a lag move (see AGENTS.md: emulator lag is not the console's).
- **Fixed:** `ntsc810/scan/routesim.js` had lost its `wait` function in a comment since the 3D-viewer change (eeb572a), so NTSC 810
  searches and their Watch button failed. `firstmove.js` now starts from the given height (a start on the ledge) and keeps routes that
  drop off a ledge (only wall contact or a ledge hold is rejected).
- **Route search:** new moves jump + feathery flap, jump + rat-a-tat rap, jump + beak buster, run + crouch slide, wonderwing (needs
  gold feathers: new "Items" field), firing eggs (eggs count field), putting on wading boots and turbo trainers (only offered within
  60 of a pickup of the room's setup: the touch distance is not exact; the time is the pickup's setup yaw, as in the game). Turbo
  trainers are new in the engine (`bkmove_misc.js`: trot target speed 80-1000 instead of 30-700 while state timer 3 runs, Z does not
  end the trot, B with no stick ends the turbo; from bs/bTrot.c). Touching a pickup now plays like the game: after the update the
  interrupt drops Banjo into his fall state (code_EF50.c BS_INTR_1A / 1B), BA_FLAG_F stops him dead in the fall, then the trot / boots
  start from the landing. Checked in BizHawk: Gobi's Valley, walk into the trainers, turbo-trot away and back, 318 of 318 updates exact
  (`check/check.js` with `CK_TRAINERS=20`; `CK_BOOTS` does the same for boots). All of them run on engine states that were checked in BizHawk before
  (`check/inputs/q-flap`, `q-ratatat`, `q-bbust`, `q-wonder`, `q-eggsF/B`, the boots states). A savestate start standing as a
  transformation (termite, pumpkin, crocodile, walrus, bee), in wading boots or in wonderwing now keeps that state, and every move
  waits for that form's own idle (before, such starts were turned into Banjo standing, and no move ever "stood still" in a form).
- **Route search: fly** (only standing on a flight pad): A with the stick toward a facing (the take-off faces it), then the stick steers
  toward that facing (filled in while the move plays: stick X turns 3 degrees an update), n updates (20 / 60 / 120, `flyN`) with a flap
  (A held 2 updates) every 20, then nose down (stick up) until he lands. The inputs the route lists are the ones played. Checked in
  BizHawk (TTC, flight pad savestate): take-off, steering, dive and landing without flaps 356 of 356 updates exact (player, camera,
  floor). With flaps the trace differs from the first flap after an emulator lag update: the checker gives the simulator the A press on
  two updates where the game read it as one (the known pad-pairing limit of the checker under emulator lag, see the 2026-11-25 flight
  test), so flaps next to a lag update are not vouched for.

## Room actors (2026-11-30, ported from the decompilation; Mumbo's Mountain checked in BizHawk)
Route searches (`pathjob.js`, any room) run the room's actors every update from `data/actors/0xNN.json` (made from the ROM by
`tools/room_actors.js` on first use). Random numbers come from the start's seed (`engine/bkrand.js`), drawn in the game's order.
| Actor | File | What it does |
|---|---|---|
| Grublin, Gruntlings, Seaman Grublin, Grublin Hood | `engine/actors/humanoid.js` | wander, notice Banjo within 900, alert, chase, turn away after touching him; die when clawed etc. |
| Snippets (red, black, Mutie) | `crab.js` | chase within 1500, flip over when hit (then the claw kills them), turn upright after 3 s |
| Termites | `termite.js` | wander and dash; ow / die |
| Grille Chompa | `grillechompa.js` | wake, wait, bite (collidable only while biting) |
| Bigbutt, small bull | `bigbutt.js` | eat, wander, notice within 1200, snort, charge, slide, attack; ow on the first hit, knocked down on the second |
| Beehive | `beehive.js` | breaks when hit |
| Clanker | `clanker.js` | rises / sinks, bites, his back and tail are solid and move |
| Clanker's sawblades (rooms 0x21, 0x23) | `sawblade.js` | spin at their exact rates; their collision turns with them |
| Whipcracks, Clanker's whipcracks | `whipcrack.js` | lash out within 700, stop beyond 800; hitboxes follow the arm |
| Teehees (and the purple one) | `teehee.js` | bob, notice, chase, drift back |
| Portrait Chompas | `portraitchompa.js` | hidden in the painting; wake, wait, bite |
| Caterpillars | `caterpillar.js` | crawl to random points in their territory; picked up within 50 |
| Bee swarms | `beeswarm.js` | wait in the hive until it breaks; chase, sting (rebound 0xD) every 0.5 s; Wonderwing kills bees; each bee drawn |
| Snarebears | `snarebear.js` | snap within 680; the head turns toward Banjo (and its hitboxes with it) |
| Chump fish | `chumpfish.js` | swim (yaw and pitch) under the surface inside the room's water volume; dash and bite a swimming Banjo |
| Limbos, Mum-mums | `humanoid.js` | humanoid baddies that fall apart / curl up for 3-6 s when hit |
| Shrapnel | `shrapnel.js` | bob on the water, chase within 600, blow up on contact |
| Cluckers | `clucker.js` | snap from the ground (two short, one long) |
| Croctus | `croctus.js` | the shown one opens and closes its mouth on its cycle |
| Flibbits (red) | `flibbit.js` | hop at Banjo inside their territory, sit after touching him, fly off when killed |
| Slappas | `slappa.js` | rise from the sand, chase, slap, lie flat, sink |
| Scarab beetles, Buzzbombs | `scarab.js` | eased hops in their territory, dives at Banjo, knock him back |
| Bats | `bat.js` | drop from the roost, chase with roll and climb, roam home |
| Grimlets | `grimlet.js` | head follows Banjo, the neck stretches to bite (bone overrides) |
| Boom boxes | `boombox.js` | hop at Banjo (shared hop reservations), fuse, blow up |
| Flotsam | `flotsam.js` | bounce at Banjo inside their territory |
| Clams | `clam.js` | hop at Banjo or the room's eggs and feathers |
| Lockups | `lockup.js` | open and shut on their cycle |
| Ice cubes | `icecube.js` | fade in, slide spinning at Banjo, slide home |
| Sir Slush and his snowballs | `snowman.js` | throws from his hand point at where Banjo will be; snowballs burst on the ground, sink in water |
| Snacker | `snacker.js` | spawned while Banjo swims (TTC, RBB): fades in, charges, bites, eats, leaves |
| Napper | `napper.js` | asleep until a creaking board; looks for Banjo in front of him |
| Conga and his oranges | `conga.js` | throws oranges at the ground near Banjo; at Banjo up the tree after egg hits |
| Jinjos | `jinjo.js` | wave at random, hop round to face Banjo; collected on touch |
| Loggo, Motzhand, fire, drips | `mmmprops.js`, `fx.js` | idle animations and their random draws; fire hurts on touch |
| Nipper | `nipper.js` | attacks Banjo in front of him, vulnerable between attacks (120 / 80 / 40 updates), three hits |
| Grabba | `grabba.js` | rises when Banjo is 1380-1560 away, hides after Banjo is near for a while |
| Chimpy | `chimpy.js` | idle, 2 % jump roll, noise rolls within 700 of Banjo (the orange hand-in is not simulated) |
| Honeycombs (empty and full) | `honeycomb.js` | turn 200 degrees a second, 4 sparkle rolls every update (exact in BizHawk) |
| Yellow Flibbits' fight + its controller | `yellowflibbit.js` | frogs hide; Banjo in the fight's territory (below y 500) starts it (dialog closes at once), two frogs out at a time hop at him (210 a hop), the rest wait; simulator only |
| Boss Boom Box + its controller (RBB, map 0x3A) | `bossboombox.js` | waits until Banjo is within 1200, appears (2.4 s; the dialog closes at once), hops at him (300 / speed, room bounds, shared hop reservations with 10 random retries, 90-degree turns), pushed back by a touch or roll (50 x (2 + the game's last hit value, `env.d564`)), Banjo's attacks add 5 toward 20/15/10/5, breaks into two of the next size; the eighth small box brings the jiggy back. Drawn on the page with its model and animations (the controller's spawned boxes). Simulator only: smoke/plank particles (which use random numbers) not modelled, Banjo is not held still during the cutscene |
| Zubbas' fight (CCW summer hive, map 0x5A): honey lump + Zubbas | `zubba.js` | Banjo within 300 of the lump starts it (dialog closes at once); up to 3 Zubbas out, 10 to beat; each rises through the floor at a random spot (the game's spot tries, with its camera view test on the simulated camera of the previous update), turns to Banjo, then flies at where he was (1000 + 100 per Zubba beaten); touching hurts Banjo, a peck / barge / buster / bomb / wonderwing kills (claw and roll do not, as in the game's table). Spawned Zubbas drawn on the page. Simulator only. The docile Zubbas (0x29C, other seasons' hives) fly from random point to random point and never touch Banjo |
| Gnawty's boulder (CCW, 0x2AC) | `gnawtyboulder.js` | solid (its model's collision; since 2026-11-30 any unmoving actor that a savestate holds with its model not loaded yet gets its collision from the room's actor list, where before it was left out where the setup puts it, or the savestate's prop when that has it loaded); a beak barge, beak buster, wonderwing or 5 eggs break it and its collision goes (switched back on when the search goes back to an earlier state). The 4-second cutscene after it is not modelled |
| Breakable doors, hatches, windows, grates (`breakables.js`) and Gnawty's den furniture | `breakables.js` | the wooden doors and hatches (MMM, RBB, TTC, CCW whipcrack room and Nabnut), windows (MMM, RBB ship, CCW Nabnut), RBB engine room door, Lair grates, Rareware box, ice ball, glass eye: the attacks the game's collision table gives "die" break them and their collision goes (MMM mansion door: a barge breaks it in the simulator). Gate locks, the iron gate, brick walls, cobwebs, the coffin lid and the picture eyes (which do more when hit) are not included. Gnawty's den, bed and shelves are solid and moved to (325.8, 600, 0) as the game does |
| Characters that start a conversation or minigame (`npcs.js`): Tiptup, Mr. Vile and his game, Bottles | `npcs.js` | Tiptup turns to Banjo and taps (random waits), Banjo within 300 starts his dialog; Mr. Vile wanders his hut (random points, speed up to 200, the game's floor rule), Banjo coming within 300 starts the dialog; Bottles waits in his molehill turning to Banjo and, while Banjo stands within 250, takes his B (bakey state 2: no claw) and B brings him out. The update a conversation starts marks Banjo (`P.cutscene`) and the route search drops that move (cutscenes are not simulated). Tiptup's six choir turtles idle (random speed and start) and squish when hit (their "ow"), drawn in their colours. The minigames themselves (the turtles singing Tiptup's tune, Mr. Vile's yumblies) are not simulated |
| The final fight, phases 0-2 (tower top, map 0x90): Gruntilda (0x38B), her fireballs (0x389) and green spell (0x38A) | `finalboss.js` | intro 2 s (dialog closes at once), then phase 1: flies to the waypoint (setup nodes 0x38C-0x39E) nearest her, turns to Banjo and swoops along the game's parabola aimed 0.8 s ahead of him (marker 0x260 while swooping: touching hurts); after 1, then hits + 1 swoops her broom breaks and she sits on the floor 4 s (marker 0x25E: a rat-a-tat rap or an egg is an "ow" by the collision table); a hit throws a fireball, the fourth ends the phase (dialog, green spell). Phase 2: flies to waypoint 8 + hits (1000-1300 / s), throws fireballs (aimed at where Banjo will be, gravity -1000) with waits of 1.4 / 1.1 / 0.8 / 0.5 s; after reaching the waypoint her marker is 0x281: three egg hits make one "weeegh", four of those end the phase. The end-of-phase dialogs mark Banjo (`P.cutscene`). Fireballs explode on the floor, after 8 s or on touching Banjo (knock back). Sound pitches and dialog choices use the random numbers in the game's order; the particles' own random numbers are not modelled. Phases 3-5 (flight, Jinjo statues, Jinjonator) are not ported: she stays where phase 2 ended. Banjo is not held during the intro. Simulator only (no BizHawk check yet); `work/fighttest.js` plays the whole of phases 0-2 with eggs in about 2000 updates |
| Banjo's eggs in flight | `eggs.js` | forward eggs (C-Up: 70 ahead, 80 up, 800 / s at his yaw + 4 degrees, level, stopped by the room, 2 s) and backward eggs (C-Down: 200 / s back +-3 degrees random, 700-720 up, gravity -2200, bounce off the room, 3 s); a radius-30 sphere 30 above where the egg was before its move (its marker) against actors' hitboxes uses the collision table's egg column (health, ow / die, knock-back). Trail sparkles use 7 random numbers each. Actors with no table row (Croctus, Leaky, egg pots, ...) ignore eggs here. Drawn on the page with the egg sprite. BizHawk: the egg count and the hits on Gruntilda match the game (see below) |
| Knock-back of hit enemies (bundles) | `subaddie.js`, `collide.js` | a hit whose collision-table entry has a knock-back value turns the enemy itself into a bundle (code_41FB0.c, func_8032B5C0: bundle 0x18 + value, or 0x21 + value with actor flag 21): after each of its updates it flies off at the row's speed away from what hit it (gravity 1500, the game's landing rules), touching nothing until it lands or 1.2 s pass. BizHawk: Gruntilda's hops when eggs hit her, exact |
| Paths (the game's glspline: `engine/spline.js`) and the actors that spawn on one | `pathmover.js`, `pathactors.js` | the room's paths are built from its setup nodes (`tools/room_actors.js` writes them); an actor spawned on a path follows it like the game (Catmull-Rom curve, speed, waits, turns, animations, reversing, jumps to other key nodes, hide / show fades). Gloop (CC), the magic carpets (GV, solid while shown, blink out and back), the leaf boat (BGS, bobbing, solid), Rubee's egg pot. Checked in BizHawk from savestates: GV carpets 300 / 300 and 300 / 300 updates exact (one hides and comes back in that time), BGS leaf boat 300 / 300. Banjo standing on a carrying actor (ACTOR_FLAG_UNKNOWN_14: carpets, leaf boat) is carried like the game (code_A5BC0.c func_80330FF4: the hit point kept as two numbers on its triangle, moved with it, 10 lower, added after his next physics); in the simulator he rides a carpet and the leaf boat for 400 updates (not yet checked in BizHawk). Not modelled: the leaf boat's dip under him, music / sound / dialog keys. Gobi, the GV doors, Boggy, Snorkel, Chimpy's walk away and the cutscene actors only move on their path after story events and stay where they spawn |
| Gnawty (swimming) | `gnawty.js` | treads water and turns to Banjo (30 x side angle an update), bubble rolls at 10 random loop points |
| Leaky | `leaky.js` | 2.5 s idle, a random pitch roll at each of his six lid claps |
| Blubber | `blubber.js` | walks at 4 after his first cry, turns away when blocked, 0.7 % cry roll, 78 % walk-again roll (no gold bullions) |
Setup props (2026-11-30): the 3D viewer draws every prop in the room's setup file, from your ROM. Model props (trees, fences, signs) are
drawn like `propModelList_drawModel` (yaw, roll, scale). Sprite props (notes, eggs, feathers, grass, flowers) are decoded from the game's
BKSprite format (CI4, CI8, I8, IA8, RGBA16, RGBA32; `tools/bkasset.js` `sprite()`) and drawn like `propModelList_drawSprite`: a quad facing
the camera, the frame origin at the prop, the sprite's world size times its scale, tinted by its colour bits. Notes and eggs turn through
their frames by `func_8032CD60`. Notes, blue eggs and feathers are picked up when one of Banjo's two touch spheres reaches the prop's
sphere (radius = half the larger side of the sprite's frame-0 box, centred that far above the prop; `func_803322F0`), and vanish from
the replay from that update.
Actors whose asset is a sprite (Mumbo tokens, extra lives, blue eggs, red and gold feathers) are drawn the same way. Jiggies,
honeycombs, oranges and gold bullion turn at the game's rates when the simulator does not run them.

Random numbers (BizHawk, `work/mm-bull2.State`, 200 updates, `check/actors_check.js` with the new rng1/rng2 log words): the game
draws about 35 numbers an update in Mumbo's Mountain, the simulator 3 to 4. The rest: about 135 an update for the first ~29 updates
after the savestate, then 11 to 16 (honeycomb sparkles 4 each every update, jiggy sparkles 4 each when the jiggy was drawn the frame
before, the orange's 10 sparkle rolls, and the particles those spawn). So after the first random decision an enemy's choices drift
from the game's. `RNG_SYNC=1` starts each update from the game's own words: Jinjo index 26 then matches 173 of 200 updates (123
without), Bigbutt still turns differently at update 74 (other draws come before its own inside the update).
Now simulated for their random numbers: Chimpy (`chimpy.js`, his 2 % jump roll and his noise rolls within 700 of Banjo) and the
honeycombs (`honeycomb.js`, 4 sparkle rolls every update; both empty honeycombs match all 200 updates, turning included). With them the
gap is 3 to 8 numbers an update: jiggy sparkles (4 rolls per jiggy, only when it was drawn the frame before) and sparkle particles.


Fixed 2026-11-30: `research/actors/make_table.py` dropped `{NULL, NULL}` rows of animation lists, so Clam, Nipper, the Lockups,
Blubber, Leaky and the Salad vegetables had their animations one state off; the table is rebuilt.

Not ported yet: the final fight's phases 3-5 (flight, Jinjo statues, Jinjonator); the minigames themselves (Tiptup's tune, yumblies / grumblies); eggs hitting actors that have their own egg code.
Touching (`engine/actors/collide.js`): Banjo's two touch spheres against each model's hitboxes (boxes, cylinders, spheres, following the
bones for animated actors) or its centre sphere; the game's collision table picks what happens for Banjo's active move (claw, roll,
barge, beak buster, peck, fast fall, wonderwing, plain contact): knockback or bounce (real recoil) and damage for Banjo, health and the
actor's touch / ow / die script. Territories, the three-pass wall slide (func_8032BD88), bumping into one of its own kind, Banjo's two model touch points, the room
model's volumes (water), the skeletal animation player and the draw code's bone overrides (head turns, neck stretch) are in.
Thrown things (snowballs, oranges) and Snacker are children of the actor that makes them. Approximations: random numbers drawn by
particles and by actors that are not simulated (and by things only drawn on screen) are not counted, so random decisions do not
follow the game's draws (see below); actors that need the camera or "on screen" take it as true; texts and cutscenes do not run.

### Seventh round (2026-11-30): the final fight one for one through phases 1 and 2
The final fight (`e90-1`, eggs fired at Gruntilda, 1381 updates logged) now follows the game's generator for its first 593 updates: all
of phase 1 and phase 2, until she takes off for phase 3 (not ported). What it took:
- The time step. The room's meshes (lightning), the common particles, the emitters, the eggs, the eggshell pieces and the text boxes use
  this update's `time_getDelta`; the actors' own timers (and bundles) keep the previous update's (BizHawk: after a 3-frame update).
- Eggs as the game runs them (`engine/actors/eggs.js`, `engine/bkfx.js`): common particles 1 / 4 with their trail sparkles (0xB); only the
  first prop the egg's marker touches counts (`func_803531C8`: the 27 cubes around it, z / y / x order, each cube's props in order, then
  the global cube; hitbox lists or the marker sphere) -- a honeycomb in front of Gruntilda takes the egg; a stopped forward egg breaks on
  its next update; backward eggs break after 2.8 s once bounced, can be caught again; eggshell pieces (`eggshatter.c`, one 20-particle
  emitter updated in Banjo's update).
- Text boxes (`engine/dialog.js`): the portrait's first voice, each line's mouth pattern, and in the draw the mouth, blinks and voice
  sounds (portrait table and sprite frame counts from the savestate / ROM, `bkstate.js portraits`); the dialog runs after the camera.
- Banjo: no marker cube change while his collision is off (ow, recoil ...), `baMarker_update` before the particles, the crouch / slide
  sounds and the crouch's dust, model points from every animation `bs/*.c` plays (`tools/banjo_model.js`: rerun it).
- Spawned actors (`mapactors.js spawnActor`, the spawn queue after the draw): whole-unit position, marker cube, draw record, model points,
  actor-array index (the shadows' every-8th-update floor test), shadows that go with their actor. Gruntilda's honeycomb drop (bundle 0x14,
  with the honeycomb's push off the floor), fireballs and green spells through the queue with their sparkles, smoke and explosions
  (`fight_createSpriteParticles` & co.), phase 2's glow and its spawn text.
- Tools: `check/bk_bossmtx.lua` (an actor's anim matrices and the projectiles from BizHawk), `bk_actors.lua` logs pitch and roll,
  `EGG_TRACE`, `CUBE_TRACE`, `HC_TRACE`, `DIALOG_TRACE`, `LIGHT_TRACE`; `tools/room_actors.js` keeps the actors that can be spawned.
The other nine rooms are unchanged (same table as the sixth round). Next: phase 3 (flight), the Jinjo statues and the Jinjonator.

### Sixth round (2026-11-30): particles, weather and more rooms, still one for one
Everything else that draws the game's random numbers in these rooms is now simulated, so the enemies' random decisions follow the game:
- Particle emitters (`engine/bkpart.js`, from particle.c / particleemittermanager.c): each particle's 16 or 17 randf2 (17 when its final size
  range is not 0..0), the emitters' own spawn-timer randf2 when they are made, their particles' moves, lives, view culling (by this
  update's camera), floor / ceiling / map bounces and the callbacks on the last bounce, continuous spawns, the shared emitters (made on
  first use, freed after a second idle) and the manager's order. Bubbles (rising to the water and making a ripple), ripples (only on water),
  Banjo's splash drops, the dust emitter, the one-particle sparkles.
- Banjo in water (`engine/bkfx.js`, `engine/bkmove_fx.js`): footstep splashes on floor types 4 / 0xB (the water surface the tracker found is
  the "floor": `floor_getCurrentFloorYPosition`), landing splashes, the dive-in splash, swimming idle ripples and bubbles, the strokes'
  drops from his hands (model points 7 / 8 as last drawn, `engine/actors/banjopose.js drawnRef`), the dust puff when an actor flagged 24 / 25
  hurts him. His walk animation on ice runs faster with his speed (bs/walk.c func_802B6E44).
- Actor shadows (actor 0x108, ActorInfo shadow_scale, `research/actors/actor_table.json`): asked for through the spawn queue when an actor
  was drawn the update before within 3500 of the camera (its marker's number), refreshed every update, gone when not refreshed.
- The room model's animated meshes (`tools/room_actors.js meshFx`, `bkstate.js meshes`): flickering lights (ids 200-299, one randf2 each
  update) and lightning (ids 900-999: dark 4-6 s, 1-4 flashes, randf2 / randi2 each).
- Freezeezy Peak's snow (`engine/bkweather.js`, the flakes from the savestate): a randf per flake each update, new flakes, removals.
- New actors: Snorkel and the bell buoy (RBB), summer Gnawty (CCW), FP's tree decorations and the 0x1E6 sparkles; Blubber's footsteps;
  the bee swarms' own bees (from RAM; their draw sets the flag that moves them); the Snippet's activity distance (1900).
- The draw: draw functions that never set marker unk14_21 (the bee swarm's) are not "drawn" for the code that reads it.
- Tools: `check/actors_check.js SEG_SHOW=a-b` (game against simulator numbers per update), `DRAW_WHY=x,z`; `check/bk_drawprof.lua CK_PROBE`
  (who called a function; the runner's `drawprobe.py`), `TAG_POS=1`, `PART_TRACE=1`, `SHADOW_TRACE=1`, `FX_TRACE=1`.
BizHawk, PAL, 300 updates each, never resetting the simulator's generator:
| Room | Banjo | Numbers (game / simulator) | Generator equal after |
|---|---|---|---|
| Gobi's Valley, Bubblegloop Swamp | walking, camera turned | 2474 / 2474, 3184 / 3184 | 300 of 300 |
| Clanker's Cavern, Mumbo's Mountain | idle | 5084 / 5084, 6215 / 6215 | 300 of 300 |
| Mad Monster Mansion (lights) | walking, camera turned | 3813 / 3813 | 300 of 300 |
| Rusty Bucket Bay (Snorkel, buoy) | walking, camera turned | 2976 / 2976 | 299 of 299 |
| Click Clock Wood (bee swarms) | walking, camera turned | 2373 / 2373 | 299 of 299 |
| Treasure Trove Cove (splashes, swimming) | walking into the sea | 6080 / 6080 | 297 of 297 |
| Freezeezy Peak (snow, sparkles) | walking, camera turned | 34303 / 34303 | 297 of 298 (one cube change an update late) |
Not yet: the final fight's eggs and Gruntilda's effects, enemy death effects, the wonderwing sparkles, the forms.

### Fifth round (2026-11-30): the game's random numbers one for one
Every update the game draws random numbers for more than the enemies' decisions; the simulator now draws the same ones in the same order,
so the enemies' random choices follow the game's own numbers. Added:
- `game_update`'s `rand_shuffle` (3 to 5 numbers) at the start of every update, `joy_update` (one, in Banjo's update after the actors).
- `engine/bkview.js`: what gets drawn. The camera's frustum planes (`viewport_update`), the 1000-unit cubes in the game's draw order
  (`func_80302C94`), each cube's actors farthest first, `__marker_draw` (draw distance 3700, or 30000 for global / flag-9 actors,
  `ActorInfo.draw_distance`), `modelRender_draw`'s distance and frustum-sphere tests, the actors' own draw functions that skip a state.
  Every drawn actor spawned with ACTOR_FLAG_UNKNOWN_8 blinks (`func_803255FC`: one random number in state 0). The camera comes from
  `world.actors.view = { pos, rot }` (the check takes the game's; the page's camera simulation can give its own).
- Actors in cubes (`engine/actors/mapactors.js`): each actor's cube and place in its cube's list (from the savestate); moving to another
  cube after its update draws one number (`func_8032F21C`). The savestate's actors that blink but are not simulated stand still and blink.
- Banjo's own (`engine/bkmove_fx.js`, `engine/bkfx.js`): footstep sounds at the walk / trot / claw animation times (a random volume
  when the floor has a sound type), landing sounds, the dust puffs (walk start from standing, the skid) as common particles with
  their marker, their colour and turn numbers, their rise and their cube changes; queued and drawn after `joy_update` as in the game.
- Gobi at his rock (`gobi.js`: random 2-10 s waits), the magic carpets' shadows (placed on the floor under the carpet by its update,
  with `mapModel_getFloorY`'s random retries; their own cube changes).
Also: the drawn flag of every actor (marker unk14_21, cleared after each update and set by the draw; sprites drawn 0..20000 in front
of the camera), which Mumbo tokens, honeycombs and jiggies read for their sparkles (common particles 0x11 and 8, with their own numbers
and cube changes); Clanker's timers from the savestate; the marker 150 in front of the camera that the far / near clip code moves;
Banjo's marker and Banjo's shadow (two more markers that change cube); actors whose prop is switched off are not updated (the waiting
Croctuses); Bigbutt's dust puffs from its draw; f32 limits where the game compares with an f32 (Buzzbomb buzz, the
`subaddie_maybe_*` chances).
BizHawk (`check/bk_drawprof.lua` logs every number's caller, which actor's update it is in, the camera of each draw, each blink and each
new prop; `check/rngprof_names.js` names the callers; `DRAW_PROF=` / `RNG_PROF=` / `PROF_ACT=` / `DRAW_TRACE=` in
`check/actors_check.js`; the game's numbers are cut at each update's first `rand_shuffle` call, so an update that starts or ends a
frame early or late is still compared as a whole). Without ever resetting the simulator's generator to the game's, 300 updates each:
| Room | Banjo | Numbers (game / simulator) | Generator equal after |
|---|---|---|---|
| Gobi's Valley | walking, camera turned (`check/inputs/walkcam.txt`) | 2474 / 2474 | 300 of 300 updates |
| Bubblegloop Swamp | walking, camera turned | 3184 / 3184 | 300 of 300 |
| Clanker's Cavern | idle | 5084 / 5084 | 300 of 300 |
| Mumbo's Mountain | idle | 6215 / 6215 | 300 of 300 |
Every simulated enemy matched the game on every update (position, facing, state) in all four, except Bottles' facing in Bubblegloop
Swamp (one degree, from update 65). Not yet: splash particles, particle emitters (death smoke, egg shells, ...), the wonderwing sparkles,
eggs' spawn numbers, rooms not tried yet.

### Fourth round (2026-11-30): the final fight against BizHawk
Logs from `e90-1.State` (tower top, PAL): Banjo idle for 3000 frames (`work/act-e90L.txt`), and Banjo firing eggs at Gruntilda
(`check/inputs/fight-eggs.txt`: Z held, C-Up every 10 frames, 3000 frames). `check/bk_actors.lua` now also logs the egg count and Banjo's
facing; `check/bk_actdump.lua` dumps one actor's whole struct per frame and `check/bk_ramdump.lua` RAM ranges, both with inputs.
- Idle: Gruntilda exact on all 808 updates (intro, swoops at Banjo, broom breaking, knocking him back until he dies); Banjo exact until he dies.
- Eggs: Banjo exact for 241 updates (each egg fired on the game's update), Gruntilda exact for 197 updates: the egg hits, her hops after
  each hit, the fireball state, rising, and being hit again in the air. Found and fixed on the way:
  * hit enemies are knocked back as bundles (above); Gruntilda keeps her facing (the US source sets the row's facing, PAL does not);
  * the egg's place for the hit and for the knock-back direction is where it was before this update's move;
  * enemies see Banjo (func_8028E924) at his model point as drawn after his last update plus that update's move (not this one's);
  * Banjo's walk animations: the right assets (creep 2, slow walk 3, walk and fast walk 0xC), carrying on from the walk before, and their
    speed following his horizontal speed (BAANIM_UPDATE_2 / 3 with the game's map and duration ranges; also mud, trot, long legs,
    wonderwing, carrying, swimming, climbing). His model point now matches the game to 0.001 after a knock-back;
  * Bottles turns to Banjo's model point (he used Banjo's feet): exact in every log;
  * `check/actors_check.js`: compares on the update's first frame or a later frame of it, plays the pad of the update's own first frame
    when the usual one does not give the game's Banjo (emulator lag), and checks Banjo too (`BJ_TRACE=1`, `PT_TRACE=1`).
- Text boxes (`engine/dialog.js`, new): gcdialog + gczoombox ported for their timing (opening slide 7 updates, box animation 0.4 s,
  characters at 15 a second (30 at the final fight), +0.1 s after punctuation, 24-character lines, waits and scrolls, closing, queued texts
  with flags 4 / 0x20, the caller's callback when the box has closed). Texts come from the user's ROM (`tools/dialog_texts.js`, US numbers;
  PAL texts are matched to them by their English bytes) into `data/dialog/`. Gruntilda's texts now go through it (first hit, touching
  Banjo, spell hits, end of phases 1 and 2). Simulator only so far: the portrait's mouth animation and voice (random numbers) are left out.
- Where it stops: at update 152 two of Banjo's eggs reach Gruntilda in the same update in the simulator (the one fired at update 140,
  11 units inside her broom's hit sphere, and the one fired at 146); the game counts one hit (the knock-back direction is the second
  egg's), so the simulator ends phase 1 one hit early. Not found yet why the game skips the first egg (its pose, or the order the game
  updates its eggs in).
- Other rooms re-checked (Mumbo's Mountain, Bubblegloop, Clanker's Cavern, Gobi's Valley, idle and Bigbutt charging): every actor exact
  apart from random decisions (Jinjo waves, Croctus, Buzzbombs, Chimpy, Bigbutt's random turn), whose random numbers drift because
  particles are not simulated.

### First BizHawk check of the actors (2026-11-30, `check/bk_actors.lua` + `check/actors_check.js`)
From a PAL savestate in Mumbo's Mountain (Banjo idle, 150 updates), every actor started as the savestate has it (`bkstate.js` now reads the
actor array: position, state, facing, speed, counters, timers, health, animation): 10 of 11 matched on every update; the one grublin that was
running matched exactly (position, facing, state) for 17 updates, up to its first random decision. The game draws about 20 random numbers
every update for things not simulated (particles, sounds, other actors), so random decisions cannot follow the game's own draws: within the
tool they are repeatable from the chosen seed, but they are not the game's. Everything between random decisions (movement, turning,
falling, timers, animation) follows the game's code.

### Second round (2026-11-30): territories, Banjo's model points, enemies waiting while Banjo is hurt
- Territories (where each enemy may walk and where it watches for Banjo) are now read from the setup like the game builds them
  (`tools/room_actors.js`); every actor's territory and circle number matched the savestate's own values in Mumbo's Mountain.
- Enemies see Banjo at his model's reference point (`engine/actors/banjopose.js`), and his two touch spheres sit at his model's
  points too; a savestate start now also takes Banjo's own animation phase (`bkstate.js` anim, PAL 0x37C8F0).
- While Banjo is hurt (and while talking, dying, dancing for a jiggy or note door) the enemies' AI waits and only their animation runs,
  as in the game (func_8028F098).
- BizHawk check, Bigbutt charging Banjo from 1000 units (`work/mm-bull2.State`): position exact for 9 updates, then the bull's facing
  is 1 degree off on some updates (where Banjo's model point lands differs by under half a unit, so the whole-degree facing rounds
  the other way); it still reaches Banjo on the same update, 2 units from the game's place, hits him, and waits in its attack while
  he is knocked back, like the game. Banjo's knockback matched to 0.2 units.

### Third round (2026-11-30): the other enemies, and what BizHawk says
- `check/actors_check.js` with the same Mumbo's Mountain savestate (`work/mm-bull2.State`, 200 updates): grublins, termites, beehives and
  Conga match on every update; Bigbutt is exact for 73 updates (notice, snort, charge, slide, hit Banjo, wait while he is hurt) up to its
  first random turn; the four Jinjos match until their first random wave (updates 6-40). Both stops are random decisions, as expected.
- The newer ports (all rooms above) are checked in the simulator only (`/tmp/smoke`-style runs: each enemy with Banjo nearby goes through
  its states, moves and hits him); no BizHawk savestates near them yet.
