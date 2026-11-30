# lag: when does a real PAL N64 take a longer frame?

Two parts, both checked on the console (SC64, v14 frame log):

1. **How long the frame takes to draw** (`framedl.js` + `frametime.js`). Not modelled: the game's own display list for the frame is read
   out of memory and drawn (matrices, every model list, every RDP mode, particles, sprites, HUD), and its pixels are counted per RDP mode.
   The cost of each kind of work is fitted on console frames (`fit2.py`).
2. **What the game does with that time** (`pacer.js`). The game's frame pacer, from its code:
   `exit(n) = max(exit(n-1) + cpu(n), U + draw(n-1), U + 20 (T - 1))`, `U` = first VI after `exit(n-1)`; the next update's frame length
   is the number of VI in between. `T` = the room's frame length (2 VI; rooms with a FRAMERATE_20 object use 3, e.g. map 0x6E).
   So with T = 2 a frame whose drawing takes 40 ms or more makes the update two later run with a 3 VI step.
   Fed the measured cpu / draw times this rule gives the console's frame lengths on 99-100 % of frames (217 of 217 in a sweep with 43 lag frames).

## Accuracy against the console (287 frames, 26 rooms, 2026-11-20)
Drawing time per frame, `pipe.js` with `pipe.json`: rms 1.1 ms, median 0.6 ms, 90 % within 1.6 ms (steady views: 90 % within 1.4 ms). The pacer rule on measured times: 99-100 % of frame lengths.
`pipe.js` is the cost model in use: the RSP feeds a 57,344-byte fifo, the RDP draws, the RDP starts `head` ms after the RSP, and both run slower while the game code is busy
(RDP x 0.73, RSP x 0.66). `node lag/pipe.js build g0 g1` then `node lag/pipe.js fit 120 --from lag/pipe.json --write` refits it. `frametime.js` + `fit2.py` are the older plain-sum fit (rms 2.2 ms).

## State of the fit (2026-11-20, evening)
395 console frames (g0-g3: 26 rooms at the way in, 21 spots along the moving-test paths). `pipe.json` is fitted on the 297 reliable ones (steady views, plus views with lag frames taken per head-start bin):
rms 0.89 ms, median 0.56 ms, 90 % within 1.3 ms, worst 4.9 ms.
Known misses: room 0x80 third-person views (console 1.3-2.2 ms slower than the model with the same frame), snow in 0x27, and anything that differs between the two sides
(the console showed HUD items the emulator state did not: about 0.3-0.5 ms). On a picture that sits on the 40 ms line 0.5 ms decides the lag pattern: Rusty Bucket Bay gave 33-34 lag steps
with the earlier fit and 21 with this one (console 34), so near the line the count is not yet stable.

## Room corrections
`node lag/pipe.js bias` writes `bias.json`: the mean of (model - console) per room and camera kind over the console frames. `lagserver.js` takes it off (set `LAG_NOBIAS=1` to switch it off).
Third-person views: the room mean runs from -1.1 to +0.8 ms, and what is left after it is 0.03-0.5 ms in most rooms. To calibrate a room: a plan line per spot
(`MAP WAYIN X Y Z YAW label`), `python sc64_pal_lagmap2.py plan.txt TAG def,fp0,fp50,fp100,fp150` on the console, then `node lag/pipe.js build g0 g1 g2 g3 TAG` and `node lag/pipe.js bias`.
With the corrections the seven moving checks give 94 of 94 frame lengths in six rooms and 31 lag steps against the console's 34 in Rusty Bucket Bay.

## From the game code (2026-11-20, late)
- The heap tidy thread (`defragmanager.c`, `game_defrag` PAL 0x802E4AC8) works while the game waits in the pacer. `bk_lag.lua` times it with execute hooks; `lagserver.js` keeps the chips slowed for the time above one idle pass (0.6 ms). `cpu_tail_ms` in `pipe.json` is the idle pass itself (fitted 1.4 ms).
- CPU time: `coefcpu.json` has a room offset (console minus emulator estimate, from matched runs).
- A picture within about 0.5 ms of the 40 ms line cannot be called frame by frame: Rusty Bucket Bay gave 34, 31, 24 and 21 lag steps with four fits that differ by a few tenths of a millisecond (console 34). `run_lag.py` lists such updates as close calls.

## Hardware counters (2026-11-20, night)
`sc64_pal_lagmap2.py` now also reads the RDP's own counters per view (0xA4100010: CLOCK, BUF_BUSY, PIPE_BUSY, TMEM_BUSY; 24 bits, 62.5 MHz; successive reads are exactly one frame apart).
- TMEM_BUSY = texture loading time. On 143 views: 16 ns per texel alone (one RDP clock), or 12 ns per texel + 2.1 us per load, palettes 2.8 us + entries (rms 0.32 ms). These are now fixed in `pipe.json` (`FIX=rdp_texel_ns,rdp_load_us,rdp_palette_us` when refitting).
- BUF_BUSY and PIPE_BUSY run from the first command to the full sync, frozen time included (they equal 20 + drawing time when the head start is 20), so they do not split drawing from waiting.
- Fit with the texture costs fixed, 406 reliable frames of 538 (g0-g3, h0, h1): rms 1.01 ms, median 0.53, 90 % within 1.46. Fixed test regB: as regA, drawing-time medians a little closer in four rooms, 0x80 a little worse (+1.4).

## Fixed test and lag range
- `python check\run_lagregress.py TAG`: the seven console sweeps against BizHawk with the model, one table (`check\out\TAG.regress.txt`). Run it after every change of the model; `pipe.frozen-20261120.json` is the fit the first table (regA) was made with.
  regA: rooms 0x71, 0x0D, 0x75, 0x80, 0x12: 94 of 94 frame lengths; 0x1B 93 of 94 (one update where the game's own work is 2 ms short of a lag frame on the console and 0.3 ms over in the model); 0x31 on the line.
- `python check\run_lagrange.py NAME STATE INPUTS [margin]`: the route three times: as predicted, every frame 0.7 ms faster, 0.7 ms slower. Rusty Bucket Bay: 14 / 25 / 39 lag steps (console 34). Away from the line the three runs are the same.

## Moving check on the console (2026-11-20)
Rusty Bucket Bay way in (map 0x31), run forward 150 VI: the picture sits on the 40 ms line (drawing 34-41 ms), the hardest case.
Frame lengths per update, first 78 updates after Banjo starts moving (`sc64_pal_lagsweep.py 31 1 TAG run` against `check\run_lag.py` from `states\room-31.State` with `check\inputs\lagrun.txt`):

    console run 1   322322232223222322232232232232323232323232323232323232323232323232323232323232   33 lag steps, 189 VI
    console run 2   322322223223222322232232232232323232323232323232323232323232323232323232323232   33 lag steps, 189 VI
    BizHawk + model 322322322223223222232323232323232323232323232333232323232323232323232232232232   34 lag steps, 190 VI

The console differs from itself by one slipped frame; the emulator run ends 1 VI (20 ms) off after 3.8 s. The model also follows the head-start effect:
the same picture takes 40.4 ms right after a normal frame and 34.8 ms after a lag frame on the console, 40.5 and 35.0 in the model.
An emulator savestate only predicts the console when both are on the same game file (objects that depend on progress, e.g. an active warp cauldron, change the frame).

## Tools
| File | What it does |
|---|---|
| `framedl.js <image>` | Draw the real frame of a BizHawk savestate, a memory copy (.bin) or a console frame copy (.ramz). Prints pixels per RDP mode and the drawing time. `--groups` per model, `--png f.ppm` picture coloured by model. |
| `frametime.js` | Columns the costs multiply, `predict(features)` (coef2.json), `cpu(features)` (coefcpu.json). |
| `pacer.js [frames.csv]` | The pacer rule; with a console frame log it replays the log through the rule. |
| `framefeat.js TAG` / `fit2.py` | Pixel counts of every console frame of a run, and the cost fit. |
| `pipe.js` | The two-chip cost model and its fit. |
| `lagserver.js` + `..\check\bk_lag.lua` + `..\check\run_lag.py` | Play a route in BizHawk with the console's lag: every frame the game builds is costed and the game's own frame-length target is set for that update, so the emulator waits and steps as the console does. |
| `dlscene.js`, `drawtime.js` | The older scene model (draws what the game *would* draw from any camera, for searches without an emulator). Now follows the game's rules: room part selectors per map, the game's own (wider) side planes, sky near plane 5, cube / distance / flag rules for objects. Still approximate for objects with their own draw code. |

Console side (`mods\sc64-crack-brute`): `sc64_pal_framegrab.py` (copy the frame the console is drawing: follows the display list, ~40 pages),
`sc64_pal_lagmap2.py` (still views per room with drawing time and the frame), `sc64_pal_lagsweep.py` (moving views, per update).

## PAL addresses used
Display-list buffers 0x80081F40 / 0x800892F0 (pointers at 0x802762D0), matrix buffers 0x800906A0 / 0x8009B5B0, vertex buffers 0x800A64C0 / 0x800A7FB0,
buffer being built 0x80282E20, pacer VI count 0x80280700, frame length target 0x80280704, last frame length 0x80280574 (game copy 0x80384E64).

## Limits
- A still view repeats to about 0.2 ms on the console, so a frame within about 1 ms of the line can go either way on real hardware.
- CPU time only matters when an update needs more than about 60 ms (pause entry, loads).
- PAL only so far.


## Model 2 (v15 timing taps, 2026-11-20)
The console now also logs when the RSP finishes, when the RDP finishes, when the sound task interrupts and the heap tidy passes
(`mods\sc64-crack-brute\sc64_pal_hot15.py install` adds the taps to the running v14 practice ROM; `sc64_pal_lagmap3.py PLAN TAG` measures with them).
- `build2.js TAG...` -> `sc64-pal-lagmap\frames2.json` (every still frame with its own head start, CPU time, RSP end, RDP end)
- `model2.js report | fit SECS | bias` (env PRED=1: sound task from the VI rule, RING=0: old fifo) -> `pipe2.json`, `bias2.json`
- `lagserver.js` uses model 2 when `pipe2.json` exists (LAG_MODEL=1 = the older model).
What changed: the fifo is a ring (the RSP stays ~52-57 KB ahead), the sound task comes 6.3 ms after every second VI (audiotimer_trigger, PAL 0x80275804),
and RSP and RDP costs are fitted separately. All 324 views: RDP-done rms 1.36 ms (old 1.40), RSP-done rms 2.6 ms (old 7.1).
Fixed test regD: six rooms as before (0x80 drawing time +2.4 ms off); Rusty Bucket Bay 25 lag steps, 32 at +0.3 ms, 36 at +0.6 ms (console 34, 34, 37).

### Model 2, later the same day: sound
- The sound task runs on every second VI; which of the two a console run gets is not fixed, so a route has two console outcomes. `check\run_lag.py NAME STATE INPUTS flip` plays the other one (LAG_FLIP=1).
- Sound task length = -0.95 + 0.92 ms per KB of its command list (read from PAL 0x80275770+0x34). The sound thread also holds the CPU ~2.3-3 ms when its timer fires
  (`audio_cpu_ms`); bk_lag.lua measures the emulator's share (PAL 0x80240BE4) and the server puts the console's back. Room CPU offsets for this: coefcpu.json `room2`.
- Fixed test regG: five rooms 94/94, 0x1B 93/94; Rusty Bucket Bay 35 lag steps (31 flipped) against the console's 33, 34, 34, 37. 0x80 drawing time still 0.9-1.4 ms low while moving.
- `dump.flag` in a run's exchange folder (check\out\lag-NAME) keeps every frame's command list (ev-N.json) for offline comparison.

### All-room moving test (2026-11-20, late)
`check\run_lagregress2.py TAG ROOM,ROOM,... [flip]` + console sweeps `fx<room>` (`sc64_pal_lagsweep3.py ROOM EXIT fx<room> run`, start = the way in, as the room states).
`lag\cpucal2.py TAG NAME ROOM ... --write` sets coefcpu.json room2 from a matched pair. movecmp.py now stops at a room change.
Result (regJ): frame lengths all right in 0x69 6A 6B 6D 6E 6F 72 93 02 40 0B 22, 39/40 in 0x01. Wrong: 0x77 (console 16 lag steps, model 0, drawing 15 ms low), 0x27 (43 vs 20),
0x79 (4 vs 10), 0x35 (drawing 8 ms high), 0x07 (console CPU 24 ms above the estimate). 0x6E drawing 8 ms low (frame length 3, so no wrong lengths).

### Action test queue (2026-11-21)
Console `sc64_pal_lagsweep4.py ROOM EXIT q<style>-<room> STYLE`; emulator `check\run_qbatch.py [WORKERS] [PREFIX] [SUFFIX]` (items/moves set to the console's with CK_SET);
compare `lag\qcmp.py [PREFIX] [SUFFIX]` -> qcmp_summary.csv / qcmp_rows.csv; training frames `lag\qpack.py K` -> sc64-pal-lagmap\qpack3.
Comparison fix: BizHawk rows show position / move state / frame length one update ahead of their CPU and drawing time; all compare scripts now pair them accordingly.
First results (18 rooms with matching scenes, 23,180 updates, 13 styles): 97.1 % frame lengths right, lag steps console 544 / model 601. spike_scale 0.4.
Rooms 0x77 79 35 07 6E 27 76 02: the emulator states show a different scene from the console's (other game file) - not comparable until the files match.

### Model edits, 2026-11-21 (checked on 180 matched console runs, 10 rooms, 18 actions)
- Replaying the pacer rule with the console's own CPU and drawing times gives 99.96 % of its frame lengths (the trace shows a frame length two updates after the CPU/drawing that caused it). With the model's CPU and the console's drawing: 99.7 %. With the console's CPU and the model's drawing: 97.7 %. So drawing near the 40 ms line is what is left, almost all in Rusty Bucket Bay, where two console runs of the same inputs agree on only 23 % of frame lengths when their sound phase differs (lag steps 33-36 per run).
- pipe2.json rdp_end_ms +0.1 ms: Rusty Bucket Bay lag steps 563 -> 582 (console 588); other rooms unchanged.
- coefcpu.json spike_scale 0.4; room2 offsets removed for 0x77 79 35 07 6E 27 76 02 (they compensated for a different scene on the two sides).
- model2.js: optional rdp_speed_while_audio / rdp_speed_while_sound_cpu (sound task and sound thread effect on drawing). A refit with them (pipe2_v6.json) was better on moving frames offline but not on the console runs (lag steps 655 vs 673 console, RBB 533): not adopted; both are off in pipe2.json.
- Tools: run_qbatch.py PRE may be 're:<regex>', SUFFIX, and KEY=VALUE env (LAG_PIPE2, LAG_BIAS2, SHIFT); lagserver.js reads LAG_PIPE2 / LAG_BIAS2.

### Refit on the whole console queue (2026-11-21, early morning)
- Data: every matched console / emulator update of the lq + lr queues (`qcmp.py` 1,280 comparisons; `cpufit3.py pairs` -> `lag\cpufit3_pairs\`), 53,018 updates in 516 runs, 21 rooms with the console's game file (0x77 79 35 07 6E 27 76 02 left out).
- `cpufit3.py fit FILES [--write]` (env FIXG=1: room offsets only) and `cpufit4.py PAIRDIR` (two spike slopes): fits on 2/3 of the runs, checks on the other 1/3 with the frame pacer.
- Held-out check (17,566 updates): drawing |error| median 0.84 -> 0.69 ms; CPU 1.85 -> 1.86 (room offsets only; a full refit of scale / spike / offset gave 1.83 but fewer lag steps); frame lengths right 94.48 -> 94.53 % (all rooms 99-100 % except 0x31 RBB 59 % and 0x12 97.6 %).
- Written: `coefcpu.json` room2 (room offsets, small-sample rooms shrunk) and `bias2.json` (0.7 x the moving-frame median per room and view kind); old copies `*.bak-20261121e`.
- Still wrong: 0x12 egg repeats (console 22 / 11 lag steps, model 3: console CPU 10-15 ms above the model on egg frames in the repeated runs), 0x1B (36 vs 22-25), and the 260 corridor: console max CPU in B+26..60 is +8.2 ms above the model on egg tries (111 matched poop + shoot tries; slack -1.4 ms). The spike scale (0.4) fits one-off loads but not frames with eggs in play.

### Drawing refit with every console frame (2026-11-21h)
- `qpack.py` with `QPACK_DIR=qpack4`: 545 console runs packed (24 frames each: the emulator's command list + the console's head start, CPU, sound, RSP / RDP done). `build2.js` v0-v3 still views.
- `fitq.js fit` on 720 still views + 6,904 moving frames from 308 runs (rooms with the console's game file). Held out: 154 runs (3,414 frames) + the 33 new v3 still views.
- Held-out, model given the console's head start and CPU: RDP-done |err| 90 % 1.58 -> 1.46 ms; lag / no-lag decision 97.36 -> **98.51 %**; frames within 3 ms of the line 75.1 -> **85.9 %**; Rusty Bucket Bay 84.0 -> **91.3 %**; 0x01 93.5 -> 95.1 %; every other room 99.7-100 %.
- Room corrections made it worse with the new costs (98.13-98.33 %), so `bias2.json` is 0 for the rooms with the console's game file; the refit still-view values are kept for the other rooms. Old files `pipe2.json.bak-20261121h`, `bias2.json.bak-20261121h`.

## 2026-11-21 (j): learned drawing correction (gbm_draw.json, gbmcorr.js)
- `lagserver.js` now adds a learned correction to model 2's RDP-done time: `gbmcorr.js` + `gbm_draw.json` (400 small trees). Off with `LAG_GBM=0`. The frame log has a new `gbm` field (ms added). Old copies: `lagserver.js.bak-20261121i`, `gbm_draw.json.bak-20261121j-joint2` (first version).
- Inputs: the frame's command list (pixels and span rows by render mode, triangles, texture loads, vertices, bytes), model 2's own RSP / RDP times, the CPU estimate, and the emulator's counts (busy, base, sound share, heap tidy, triangles drawn / sent, passes, sound task length).
- Trained on 10,225 matched console / emulator moving frames (qpack4, 21 rooms with the console's game file), in the same mode lagserver runs: model CPU (with the run's own sound phase), predicted sound task.
- Held out by room + style (a whole style of moves in a room never seen in training), lag / no-lag per frame: 97.56 % -> **98.30 %**; Rusty Bucket Bay 87.2 -> 91.8 %; frames within 3 ms of the line 80.9 -> 87.1 %. RDP-done |err| 90 %: 1.63 -> 1.15 ms.
- Holding out a whole room it does not help (96 %): use it for the rooms it was trained on. It cannot fix the 8 rooms whose emulator states show a different scene.
- What is left (deployment mode): 1.7 % of frames wrong; 73 % of those are within 0.5 ms of the line on the console. Given the console's own CPU time the same setup reaches 99.23 % (RBB 95.7 %): the CPU estimate is now the bigger error.
- CPU findings (no change made): emulator busy -> console CPU per update |err| median 1.1 ms, 90 % 3.6-4.0 ms. On the console the same inputs repeat to ~0.4 ms per update once the sound phase is split out, and run averages of repeated inputs agree to 0.4 ms, so the error is the emulator's count, not console noise. Not explained by room, Banjo's state, position, RDP load during the update, scene size, or a sound-thread scale (all tried, held out by style). The sound share in 32 % of the packed frames used the other phase than the console run; scoring with the console's phase: raw 96.82 -> 97.56 %.

## 2026-11-21 (k): emulator runs that follow the console procedure; correction extended to 8 more rooms
- `bkuni\ares\ag_lag.lua` + `mods\sc64-crack-brute\ag_lagsweep.py BATCH MAP:EXIT:CONSOLETAG:STYLE ...`: the practice ROM v14 in BizHawk (mupen), the console's file progress / items / moves (statue71 RAM dump), the agent's own warp, placement and inputs (sc64_pal_lagsweep4.py through the RDRAM mailbox), every action update through lagserver like bk_lag.lua. Outputs `check\out\f<run>.lag.csv`, `lag-f<run>\`, plus `f<run>.lag.csv.loads.csv` per update: live actors / markers, asset-cache misses (ids), PI DMA calls / bytes / Count, inflate calls / Count.
- All 640 console test-queue runs redone this way (12 at a time, ~45 s each). Packed: `sc64-pal-lagmap\qpack5f` (`qpack_f.py`, QPACK_EPREFIX=f).
- Scene match: much better in 0x07 0x6E 0x76 0x77; 0x02 0x35 0x79 still draw 5-9 ms off. In the other 21 rooms the old states match the console better (some rooms, e.g. 0x6D 0x72 0x93, have extra objects / CPU in the fresh-boot runs), and the first ~5 frames of every new run carry fresh-boot asset loads.
- `gbm_draw.json` retrained on old runs (21 rooms) + new runs (8 rooms, first 5 frames left out): held out by room + style, lag frames caught 72 -> 84 %, lag calls right 86 %, all frames 97.67 %. Old copy `gbm_draw.json.bak-20261121k`.
- Objects: each object made during a run (eggs, shards) costs the console ~0.04-0.13 ms per update more than the emulator count; as a CPU term it moved CPU-lag calls only a little (caught 129 -> 143 of 452, false alarms 111 -> 123), so it is not in lagserver (`/tmp` script `patch_lagserver_obj.py` kept in fit20261121). Most missed CPU lags (116 of 173) have the emulator's own spike within 2 updates: the load lands on a different update.
- Ares64 (BizHawk 2.11.1) runs the practice ROM once its hash is in gamedb_n64.txt, but its per-update CPU was no closer to the console than the current estimate.
