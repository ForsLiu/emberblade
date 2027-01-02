// 修炼场 sequence bot (BACKLOG 42, SPEC M3 修炼场·出招序列机器人): the hero hits a training post in a fixed order of
// moves, round and round, for a set number of seconds, with real inputs only (axes, run, presses; never teleports).
// Each step: wait until the last move is free or in its cancel window; a skill cooling down, short of MP or not learned
// is skipped (counted); with the hero free and more than `near` px from the nearest post, walk up first; then press.
// A press the hero cannot take yet (say a back-step during a skill that does not allow it) is pressed again until it is
// taken. The numbers are the 修炼场 damage stats, with the timer started at once for the run's length.
import { guardKey } from './forms'; import { mounted } from './mount';
import { flies, nextCut, winged } from './wings';
import { rideBot } from './mageBot';
import { shellReady } from './cannonGear';
import { dancePick } from './pistolGear';
import { game, W } from './state';
import { beltNow } from './knives';
import { mpCost } from './blood';
import { inp, press, type Action } from './input';
import { knows } from './absorb';
import { isSkillKey, skillSpec } from './branch';
import { inBar, slotSkill } from './skillbar';
import { addPost, clearPosts, postBreakable, posts, resetDojo } from './dojo';
import { armTimer, dojoSkip, dojoStats, timerDone, type DojoStats } from './dojoStats';
import { newestCast } from './exosuit';
import type { DojoSize, SkillKey } from './data';
import type { Hero, Mon } from './types';
import { STEP } from './consts';
import { heroSpeeds, topRate } from './pace';
import { backPick, chargeNow, isCharge } from './draw'; import { heldNow, isHeld } from './held';
import { aimHoard, hoardOf } from './mageSets';
import { endsInFinish, stompPick } from './setMoves'; import { midCharge } from './shieldSets';
import { chainWay } from './boonMoves';
import { heroMoves } from './heroClass';
import { castable } from './possess';
import { aimSwap, pickNow, type PickId } from './swap';
import { AMMO, SHAPES, WEAPONS } from './data';
import { booked } from './ledger';
import { aimLob, lobOf } from './grenade';
import { aimHold, botHolds, isHold } from './gatling';
import { awakeNow, awakeOn } from './awake';
import { giftNow } from './gift';
import { hitTarget } from './combat';

/** `draw:0.5` (BACKLOG 87): a skill held to charge (拔刀术) for that many seconds before it is let go. */
/** `swap:tachi` (BACKLOG 92): 换剑, picking that weapon on the panel; `ammo:glue` (BACKLOG 209): 换弹, that kind. */
/** `wind` (BACKLOG 138, `seqBreak`): wait until the nearest post is in a wind-up that can be interrupted, then go on. */
/** `kite` (BACKLOG 288, `seqKite`): a 刺客 stays `bot.kite` px off, throws whatever is on the belt and never goes in. */
/** `shoot` (BACKLOG 289): one arrow (or 飞刀) from there, and on to the next step. */
export type SeqStep = 'atk' | 'kite' | 'shoot' | 'dash' | 'air' | 'back' | 'roll' | 'wind' | SkillKey | `wait:${number}` | `${SkillKey}:${number}` | `${SkillKey}:${PickId}`;
/** `posts`: how many posts of that size side by side (default 1; `seqCrowd`, BACKLOG 138), `gap` px apart (default the row's); `hitBack`: the posts swing back (`seqBreak`: wind-ups to interrupt). */
export interface RunOpts { seq: string[]; seconds: number; post?: DojoSize; posts?: number; gap?: number; hitBack?: boolean; /** a 骑士 is not fed (below) */ unfed?: boolean }
/** 骑士 (BACKLOG 316): a post that does not strike gives him nothing to give back, so every `feed.every` s one blow of `feed.mult` comes at his raised shield, `feed.at` s after it went up: in time and too late by turns. */

const FREE = ['idle', 'walk', 'run'];
/** Walk-up distances and the re-press delay (data/dojo.json `bot`). */
const B = () => W.D.dojo.bot;

type Phase = 'feed' | 'ready' | 'walk' | 'dash' | 'air' | 'press' | 'wait';
interface Runner { seq: SeqStep[]; i: number; phase: Phase; pt: number; cast: number; act: Action; dir: number; hold: number; want: PickId | null; gap: [number, number] | null; any?: boolean; /** s until the next blow for the shield, and how many there have been */ feed: number; fed: number; done?: (s: DojoStats) => void }
let run: Runner | null = null;

/** Checks one sequence entry: a move name, a skill id of the data, a skill bar key name (BACKLOG 83: the skill in that slot when the step comes), `wait:seconds`, a charged skill held for seconds (`draw:0.5`) or 加特林 (`gatling:2`, BACKLOG 214), or 换剑 to a weapon (`swap:tachi`), 换形 to a shape (`shape:ward`, BACKLOG 324). */
export function parseStep(s: string): SeqStep {
  const w = /^wait:(\d+(?:\.\d+)?)$/.exec(s);
  if (w) return `wait:${Number(w[1])}`;
  const c = /^([A-Za-z]+):(\d+(?:\.\d+)?)$/.exec(s);
  if (c && (isCharge(c[1]) || isHeld(c[1]) || isHold(c[1]) || W.D.skills[c[1]]?.star || W.D.skills[c[1]]?.forms?.ward?.held)) return `${c[1]}:${Number(c[2])}`;
  const sw = /^([A-Za-z]+):([a-z]+)$/.exec(s);
  if (sw && skillSpec(sw[1])?.panel && ([...WEAPONS, ...AMMO, ...SHAPES] as readonly string[]).includes(sw[2])) return s as SeqStep;
  if (s === 'atk' || s === 'kite' || s === 'shoot' || s === 'wind' || s === 'dash' || s === 'air' || s === 'back' || s === 'roll' || isSkillKey(s) || W.D.skillbar.labels.includes(s)) return s as SeqStep;
  throw new Error('unknown sequence step: ' + s);
}

/**
 * Starts the bot in the 修炼场: one post of size `post` (default small) with unlimited HP, 一键复位, the timer armed to
 * start now for `seconds` (the run ends with it). `done` gets the stats when the time is up.
 */
export function startRun(o: RunOpts, done?: (s: DojoStats) => void): void {
  if (!game.dojo) throw new Error('not in the 修炼场');
  const seq = o.seq.map(parseStep); if (!seq.length || !(o.seconds > 0)) throw new Error('empty sequence or no time');
  clearPosts(); for (let n = 0; n < Math.max(1, o.posts ?? 1); n++) addPost({ size: o.post ?? 'mob', hitBack: !!o.hitBack }, o.gap); resetDojo();
  armTimer(o.seconds, true);
  run = { seq, i: 0, phase: 'ready', pt: 0, cast: 0, act: 'atk', dir: 0, hold: 0, want: null, gap: null, feed: o.unfed || !giftNow() ? Infinity : W.D.dojo.feed.every / 2, fed: 0, done };
}
/** Stops the bot (leaving the 修炼场 does too); the inputs it held are let go. */
export function stopRun(): void { if (!run) return; inp.held[run.act] = false; if (run.phase === 'feed') inp.held.guard = false; run = null; inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null; }
export const running = (): boolean => !!run;

const nearest = (h: Hero): Mon | undefined => posts().reduce<Mon | undefined>((a, e) => (!a || Math.abs(e.x - h.x) < Math.abs(a.x - h.x) ? e : a), undefined);
/** Free, or inside the current move's cancel window on the ground. */
// sped up (BACKLOG 67): a whole cancel window can pass inside one frame, so press when the next frame reaches it
const ready = (h: Hero): boolean => {
  if (FREE.includes(h.state) || (h.state === 'jump' && winged())) return true;
  if (h.state !== 'move' || !h.move || botHolds(h) || (h.z > 0 && !winged()) || endsInFinish(h) || midCharge(h)) return false;
  const r = topRate(h.mkey, h.move, heroSpeeds(h.mkey));
  return h.mt >= h.move.cancel || (r > 1 && h.mt + STEP * r >= h.move.cancel);
};
const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);
/** The hero is at the distance the step wants: within `near` of the post, or inside the skill's own window (`gap`). */
const fits = (r: Runner, h: Hero, p: Mon): boolean => { if (r.any) return true; const d = Math.abs(p.x - h.x); return r.gap ? d >= r.gap[0] && d <= r.gap[1] : d <= B().near; };

/** s he walks to and fro for a skill's distance before he casts it from where he is. */
const STUCK = 1.5;
function next(r: Runner): void { r.i++; r.phase = 'ready'; r.gap = null; r.any = false; }
function pressNow(r: Runner, h: Hero, a: Action, dir: number, hold = 0): void { r.act = a; r.cast = newestCast(h); r.pt = 0; r.phase = 'press'; r.dir = dir; r.hold = hold; inp.ax = dir; inp.held[a] = hold > 0; aimed(a, hold); press(a); }
/** 引星 for so long (巡夜者 5 件 on a 魔法师, BACKLOG 256); without the set it is a tap whatever is asked. */
function aimed(a: Action, hold: number): void { const H = hold > 0 ? hoardOf(a) : null; if (H) aimHoard(Math.min(1, hold / H.full)); }

/** Off to its distance and into its row, then a 飞刀 whenever there is one. */
function kite(r: Runner, h: Hero, p: Mon, dir: number): void {
  const d = Math.abs(p.x - h.x), off = B().kite, dy = p.y - h.y; if (Math.abs(d - off) > B().kiteOff[h.face === dir ? 1 : 0] /* (turning round takes him a step back) */ || Math.abs(dy) > B().depth) { inp.ax = Math.abs(d - off) > B().depth ? (d < off ? -dir : dir) : 0; inp.ay = sign(dy); return; }
  if (h.face !== dir) inp.ax = dir; else if (beltNow()?.left) pressNow(r, h, 'atk', 0); else if (r.seq[r.i % r.seq.length] === 'shoot') next(r); // (none left: in)
}
/** One step of the bot (updateDojo calls it before the hero moves). */
export function runStep(dt: number): void {
  const r = run, h = W.hero; if (!r || !h) return;
  // the timer runs on the 修炼场 clock (advanced just before this), so the run covers exactly `seconds`
  if (timerDone() || !game.dojo) { const done = r.done; stopRun(); done?.(dojoStats()); return; }
  inp.ax = 0; inp.ay = 0; inp.run = false; r.feed -= dt;
  const p = nearest(h); if (!p) return;
  if (rideBot(h, p)) { inp.held[r.act] = r.act === 'atk'; return; } // 星灵 (BACKLOG 264): to and fro over them
  const dir = p.x >= h.x ? 1 : -1; let s = r.seq[r.i % r.seq.length];
  const cw = chainWay(h); if (cw) { inp.ax = cw; press('atk'); return; } // 连冲 ticked on (BACKLOG 161b): every dash it can add, back through the post
  switch (r.phase) {
    case 'wait': r.pt -= dt; if (r.pt <= 0) next(r); return;
    case 'press':
      // taken: a new move started (a jump for 'air' is followed up in its own phase)
      if (newestCast(h) !== r.cast || (r.want && pickNow() === r.want)) { inp.held[r.act] = false; next(r); return; } // 换剑 starts no move: done once the weapon is in hand
      // charging (拔刀术): let go once it was held long enough; the release is the new move
      // (BACKLOG 145) it turns to the post while charging, as a player holding the arrow would: a charge begun in the cancel
      // window of a move that carried the hero past the post (血刃's 饮血突进, 灵阵师's 镇魂斩) faced away and cut the air
      if (h.state === 'charge') { inp.ax = dir; const c = chargeNow() ?? heldNow(); if (!c || c.t >= r.hold - 1e-9) inp.held[r.act] = false; return; }
      // sped up, the press came a frame early (see ready): keep holding the way so the move still turns to the post
      if (h.move && topRate(h.mkey, h.move, heroSpeeds(h.mkey)) > 1) inp.ax = r.dir;
      // 换剑's pick is asked again every step, as the branch bots do: a pick not taken by the end of a frame goes stale
      // (swap.swapReal), and a press that came a frame early (sped up) opens the panel a frame later
      if (r.want) aimSwap(r.want);
      r.pt += dt; if (r.pt > B().repress && ready(h)) { r.pt = 0; aimed(r.act, r.hold); press(r.act); }
      return;
    case 'walk': {
      if (!FREE.includes(h.state)) return;
      // a skill cast from a distance (its `bot.near`–`bot.reach`, 断头台's leap; BACKLOG 98) stands in the middle of that window
      const { depth } = B(), [lo, hi] = r.gap ?? [0, B().near], stand = r.gap ? (lo + hi) / 2 : B().stand, dx = p.x - dir * stand - h.x, dy = p.y - h.y;
      if (fits(r, h, p) && Math.abs(dy) <= depth) { r.phase = 'ready'; break; }
      if (r.gap && (r.pt += dt) > STUCK) { r.any = true; r.phase = 'ready'; break; } // (among several posts, one or another is always too near: from here then, BACKLOG 340)
      inp.ax = Math.abs(dx) > 2 ? sign(dx) : 0; inp.ay = Math.abs(dy) > depth / 2 ? sign(dy) : 0;
      return;
    }
    case 'dash': // run at the post, then attack while running
      inp.ax = dir; inp.run = true;
      if (h.state === 'run') { pressNow(r, h, 'atk', dir); inp.run = true; }
      return;
    case 'air': // in the air: the air slash
      if (h.state === 'jump' && h.z > 8 && !(heroMoves().air.plunge && h.vz > 0) /* 坠地 comes down at once: from the top, as a person would (BACKLOG 274) */) pressNow(r, h, 'atk', dir);
      else if (FREE.includes(h.state)) { r.pt += dt; if (r.pt > B().repress) { r.pt = 0; press('jump'); } }
      return;
    case 'feed': { // up with it; the blow; down again
      const F = W.D.dojo.feed, at = F.at[r.fed % F.at.length]; inp.held.guard = true; inp.ax = h.face === dir ? 0 : dir; inp.run = inp.ax !== 0; r.pt += dt;
      if (h.state !== 'guard') { if (r.pt > B().repress && ready(h)) { r.pt = 0; press('guard'); } return; }
      if (h.st < at) return; hitTarget({ team: 1, atk: p.atk, lv: p.lv, hit: 1e9 }, h, { mult: F.mult, knock: 0 }, p.x); r.fed++; r.phase = 'ready'; inp.held.guard = false; return;
    }
    case 'ready': break;
  }
  // the sets' follow-ups (SPEC M5 11., their `bot.presses`): 巡夜者 5 件's stomps after the landing, 剑术院 5 件's cut back
  const sp = stompPick(h) ?? backPick(h) ?? (shellReady('bigShot') && h.z <= 0 && (h.state !== 'move' || h.mt >= h.move!.cancel) ? 'bigShot' : null); if (sp) { press(sp as Action); return; }
  const on = dancePick(h); if (on) { aimSwap(on); press('ammo'); return; } // 荒野 5 件 (BACKLOG 223)
  if (!ready(h) || (h.z > 0 && winged() && !(s === 'atk' ? nextCut() : flies(s.split(':')[0])))) return; // (with wings three cuts and two skills go on off the floor, BACKLOG 332)
  if (r.feed <= 0 && guardKey() === 'nightOpen') { if ((h.cds.guard ?? 0) <= 0) { r.feed += W.D.dojo.feed.every; r.i--; pressNow(r, h, 'guard', dir); return; } } else if (r.feed <= 0 && !guardKey() && knows('guard') && inBar('guard') && (h.cds.guard ?? 0) <= 0) { r.feed += W.D.dojo.feed.every; r.phase = 'feed'; r.pt = 0; inp.ax = dir; inp.held.guard = true; press('guard'); return; }
  if (s.startsWith('wait:')) { r.phase = 'wait'; r.pt = Number(s.slice(5)); return; }
  if (s === 'roll' && mounted()) { dojoSkip(); next(r); return; } // (nothing at all on her back, BACKLOG 333)
  let hold = 0; const hs = /^(.+):([\d.]+)$/.exec(s); if (hs) { s = hs[1] as SeqStep; hold = Number(hs[2]); }
  if (s === 'kite' || s === 'shoot') { kite(r, h, p, dir); return; }
  r.want = null; const ws = /^(.+):([a-z]+)$/.exec(s); if (ws) { s = ws[1] as SeqStep; r.want = ws[2] as PickId; }
  if (r.want && r.want === pickNow()) { next(r); return; } // already in hand
  const slot = W.D.skillbar.labels.indexOf(s), sid = slot >= 0 ? slotSkill(slot) : s;
  if (slot >= 0 || isSkillKey(s)) {
    // a skill not learned, below its level, off the bar (BACKLOG 83), cooling down or short of MP is skipped
    const k: SkillKey = sid ?? '', sk = skillSpec(k);
    // a 觉醒技 in its state (BACKLOG 117): the 解放 once (no cost or cooldown), skipped after it (awake.awakePress)
    if (sk?.halt && booked()) { press(k as Action); next(r); return; } // 时停 again: the book is settled, no move starts (BACKLOG 254)
    const inState = awakeOn(k), cool = inState ? !!awakeNow()?.released : (h.cds[k] ?? 0) > 0 || h.mp < mpCost(k);
    if (!sk || !knows(k) || !inBar(k) || cool || !castable(k)) { dojoSkip(); next(r); return; } // 降灵 with no circle (BACKLOG 91)
    s = k; r.gap = sk.bot?.near !== undefined && sk.bot.reach !== undefined ? [sk.bot.near, sk.bot.reach] : null;
  }
  if (!fits(r, h, p) || Math.abs(p.y - h.y) > B().depth) { if (FREE.includes(h.state)) { r.phase = 'walk'; r.pt = 0; } return; }
  if (s === 'wind') { if (postBreakable(p)) next(r); return; } // close enough to make it swing: wait for the wind-up
  if (s === 'dash') { if (FREE.includes(h.state)) r.phase = 'dash'; return; }
  if (s === 'air') { r.phase = 'air'; r.pt = 0; inp.ax = dir; press('jump'); return; }
  if (r.want) aimSwap(r.want);
  if (isHold(s)) { aimHold(hold); hold = 0; } // 加特林 (BACKLOG 214): it is told how long, no key held
  if (lobOf(s)) aimLob(-1); // 手雷 (BACKLOG 204): the near throw, at a post this close
  pressNow(r, h, s as Action, s === 'back' ? 0 : dir, hold);
}
