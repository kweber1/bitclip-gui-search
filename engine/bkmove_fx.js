// bkmove_fx.js -- Claude 2026-11-30: the random numbers of Banjo's footsteps, landings and dust (engine/bkfx.js), hooked into bkmove.js.
// Requiring it is enough. Each event is queued on the player (P.fxQ) with what the game reads at that moment (position, floor flags,
// floor height) and run by engine/actors/mapactors.js after Banjo's joy_update number (the game updates Banjo after the actors).
//   footsteps  code_13A00.c func_8029AD28(t): at animation times of bs/walk.c (creep 0.47 / 0.97, slow, walk, fast, mud 0.4 / 0.9),
//              bs/bTrot.c walk (0.2781 / 0.7781), bs/claw.c (0.08, 0.34, 0.53), bs/carry.c walk, bs/bLongLeg.c walk, bs/bWhirl.c walk
//              (checked at the start of the state's update, before it can change state)
//   landing    code_14420.c func_8029C5E8 (bs/jump.c: the jump and the fall when Banjo becomes stable): code_6D490.c func_802F46F4
//              -> func_802F44AC, randf2 for the volume when the floor's sound type is 1..12
//   dust       bs/walk.c bswalk_fast_init (from idle or slow walk below 200: func_802927E0(0, 0)); bs/turn.c bsturn_update (the skid:
//              a counter 1..5, -1, 0, ...: dust at -1, 0 and 1 along the target yaw at the horizontal speed (x 0.88 to the sides))
//   water      splashes on floor types 4 / 0xB and landings in water, the dive-in splash (func_8028B59C -> func_8029C0D0), swimming:
//              bs/swim.c idle (every 8th update: 50 % a ripple, 50 % a bubble) and the strokes' splashes (func_8029C4E4 at 0.38 / 0.88)
// Not here yet: the crouch's turning steps, the wonderwing sparkles, the forms' steps.
(function (root) {
'use strict';
const M = root.BKMOVE || (typeof require !== 'undefined' ? require('./bkmove.js') : null);
const L = M.lib; const { F, S, INIT, UPDATE, P } = L;
const STEPS = { [S.WALK_CREEP]: [0.47, 0.97], [S.WALK_SLOW]: [0.4, 0.9], [S.WALK]: [0.4, 0.9], [S.WALK_FAST]: [0.4, 0.9], 0x7A: [0.4, 0.9],
  [S.TROT_WALK]: [0.2781, 0.7781], [S.CLAW]: [0.08, 0.34, 0.53], 0x3B: [0.4, 0.9], 0x27: [0.47, 0.97], [S.WW_WALK]: [0.47, 0.97] };
P.fxEvent = function (e) { if (!this.world || !this.world.actors) return; (this.fxQ || (this.fxQ = [])).push(Object.assign({ pos: this.pos.slice(), flags: this.floorFlags(), floorY: this.floorY(), map: this.map, hvel: this.hvel(), inWater: !!this.inWater, waterY: this.tracker ? this.tracker.posY : -10000 }, e)); };
const BPOSE = (() => { try { return require('./actors/banjopose.js'); } catch (e) { return null; } })();
const hand = (P, i) => BPOSE && BPOSE.drawnRef ? BPOSE.drawnRef(P, i) : P.pos.slice();   // ba/model.c baModel_80291A50: model points 7 / 8 as last drawn
P.fxPre = function () { const T = STEPS[this.state]; if (T) T.forEach((t, k) => { if (this.anim.isAt(t)) { const foot = this.state === S.CLAW ? (k === 1 ? 4 : 3) : (k === 0 ? 4 : 3); this.fxEvent({ k: 'step', at: hand(this, foot === 4 ? 7 : 8) }); } });   // func_8029AD28(t, 4 / 3): code_7060.c func_8028E9C4 (4: point 7, 3: point 8)
  if (this.state === S.SWIM_IDLE) this.fxEvent({ k: 'swimIdle', h7: hand(this, 7), h8: hand(this, 8), u59: !!(this.tracker && this.tracker.unk59) });   // bsswim_idle_update: ripple / bubble rolls every 8th update
  if (this.state === S.SWIM) for (const t of [0.38, 0.88]) if (this.anim.isAt(t)) this.fxEvent({ k: 'paddle', yaw: this.yaw, at: hand(this, t === 0.38 ? 7 : 8), u59: !!(this.tracker && this.tracker.unk59) });   // bsswim_swim_update: func_8029C4E4
  if (this.state === S.SKID) { let c = (this.v.skidN | 0) + 1; if (!(c < 6)) c = -1; this.v.skidN = c;   // bsturn_update: D_8037D594
    if (c >= -1 && c <= 1) { const h = this.hvel(); this.fxEvent({ k: 'dust', yaw: F(F(this.tyaw) + 10 * c), speed: c === 0 ? h : F(h * 0.88) }); } } };
const skid0 = INIT[S.SKID]; INIT[S.SKID] = function () { skid0.call(this); this.v.skidN = 0; };
const fast0 = INIT[S.WALK_FAST]; INIT[S.WALK_FAST] = function () { if ((this.prevState === S.IDLE || this.prevState === S.WALK_SLOW) && this.hvel() < 200.0) this.fxEvent({ k: 'dust', yaw: 0, speed: 0 }); fast0.call(this); };
const land0 = INIT[S.LANDING]; INIT[S.LANDING] = function () { if (this.prevState === S.JUMP || this.prevState === S.FALL) this.fxEvent({ k: 'land' }); land0.call(this); };
if (typeof module !== 'undefined' && module.exports) module.exports = { STEPS }; else root.BKMOVE_FX = { STEPS };
})(typeof globalThis !== 'undefined' ? globalThis : this);
