// 修炼场 sequence bot (BACKLOG 42, SPEC M3 修炼场·出招序列机器人): the hero hits a training post in a fixed order of
// moves, round and round, for a set number of seconds, with real inputs only (axes, run, presses; never teleports).
// Each step: wait until the last move is free or in its cancel window; a skill cooling down, short of MP or not learned
// is skipped (counted); with the hero free and more than `near` px from the nearest post, walk up first; then press.
// A press the hero cannot take yet (say a back-step during a skill that does not allow it) is pressed again until it is
// taken. The numbers are the 修炼场 damage stats, with the timer started at once for the run's length.
import { game, W } from './state';
import { inp, press, type Action } from './input';
import { knows } from './absorb';
import { addPost, clearPosts, posts, resetDojo } from './dojo';
import { armTimer, dojoSkip, dojoStats, timerDone, type DojoStats } from './dojoStats';
import type { DojoSize, SkillKey } from './data';
import type { Hero, Mon } from './types';

export type SeqStep = 'atk' | 'dash' | 'air' | 'back' | SkillKey | `wait:${number}`;
export interface RunOpts { seq: string[]; seconds: number; post?: DojoSize }

/** Walk up until this close to the nearest post along the room (px), standing `stand` px off it, within `depth` px of its row. */
const NEAR = 30, STAND = 24, DEPTH = 3;
/** A press not taken within this long (s) is pressed again (the input buffer keeps a press 0.3 s). */
const REPRESS = 0.25;
const FREE = ['idle', 'walk', 'run'];

type Phase = 'ready' | 'walk' | 'dash' | 'air' | 'press' | 'wait';
interface Runner { seq: SeqStep[]; i: number; phase: Phase; pt: number; cast: number; act: Action; done?: (s: DojoStats) => void }
let run: Runner | null = null;

/** Checks one sequence entry: a move name, a skill key of the data, or `wait:seconds`. */
export function parseStep(s: string): SeqStep {
  const w = /^wait:(\d+(?:\.\d+)?)$/.exec(s);
  if (w) return `wait:${Number(w[1])}`;
  if (s === 'atk' || s === 'dash' || s === 'air' || s === 'back' || s in W.D.skills) return s as SeqStep;
  throw new Error('unknown sequence step: ' + s);
}

/**
 * Starts the bot in the 修炼场: one post of size `post` (default small) with unlimited HP, 一键复位, the timer armed to
 * start now for `seconds` (the run ends with it). `done` gets the stats when the time is up.
 */
export function startRun(o: RunOpts, done?: (s: DojoStats) => void): void {
  if (!game.dojo) throw new Error('not in the 修炼场');
  const seq = o.seq.map(parseStep); if (!seq.length || !(o.seconds > 0)) throw new Error('empty sequence or no time');
  clearPosts(); addPost({ size: o.post ?? 'mob' }); resetDojo();
  armTimer(o.seconds, true);
  run = { seq, i: 0, phase: 'ready', pt: 0, cast: 0, act: 'atk', done };
}
/** Stops the bot (leaving the 修炼场 does too); the inputs it held are let go. */
export function stopRun(): void { if (!run) return; run = null; inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null; }
export const running = (): boolean => !!run;

const nearest = (h: Hero): Mon | undefined => posts().reduce<Mon | undefined>((a, e) => (!a || Math.abs(e.x - h.x) < Math.abs(a.x - h.x) ? e : a), undefined);
/** Free, or inside the current move's cancel window on the ground. */
const ready = (h: Hero): boolean => FREE.includes(h.state) || (h.state === 'move' && !!h.move && h.mt >= h.move.cancel && h.z <= 0);
const sign = (v: number): number => (v > 0 ? 1 : v < 0 ? -1 : 0);

function next(r: Runner): void { r.i++; r.phase = 'ready'; }
function pressNow(r: Runner, h: Hero, a: Action, dir: number): void { r.act = a; r.cast = h.cast; r.pt = 0; r.phase = 'press'; inp.ax = dir; press(a); }

/** One step of the bot (updateDojo calls it before the hero moves). */
export function runStep(dt: number): void {
  const r = run, h = W.hero; if (!r || !h) return;
  // the timer runs on the 修炼场 clock (advanced just before this), so the run covers exactly `seconds`
  if (timerDone() || !game.dojo) { const done = r.done; stopRun(); done?.(dojoStats()); return; }
  inp.ax = 0; inp.ay = 0; inp.run = false;
  const p = nearest(h); if (!p) return;
  const dir = p.x >= h.x ? 1 : -1, s = r.seq[r.i % r.seq.length];
  switch (r.phase) {
    case 'wait': r.pt -= dt; if (r.pt <= 0) next(r); return;
    case 'press':
      // taken: a new move started (a jump for 'air' is followed up in its own phase)
      if (h.cast !== r.cast) { next(r); return; }
      r.pt += dt; if (r.pt > REPRESS && ready(h)) { r.pt = 0; press(r.act); }
      return;
    case 'walk': {
      if (!FREE.includes(h.state)) return;
      const dx = p.x - dir * STAND - h.x, dy = p.y - h.y;
      if (Math.abs(p.x - h.x) <= NEAR && Math.abs(dy) <= DEPTH) { r.phase = 'ready'; break; }
      inp.ax = Math.abs(dx) > 2 ? sign(dx) : 0; inp.ay = Math.abs(dy) > DEPTH / 2 ? sign(dy) : 0;
      return;
    }
    case 'dash': // run at the post, then attack while running
      inp.ax = dir; inp.run = true;
      if (h.state === 'run') { pressNow(r, h, 'atk', dir); inp.run = true; }
      return;
    case 'air': // in the air: the air slash
      if (h.state === 'jump' && h.z > 8) pressNow(r, h, 'atk', dir);
      else if (FREE.includes(h.state)) { r.pt += dt; if (r.pt > REPRESS) { r.pt = 0; press('jump'); } }
      return;
    case 'ready': break;
  }
  if (!ready(h)) return;
  if (s.startsWith('wait:')) { r.phase = 'wait'; r.pt = Number(s.slice(5)); return; }
  if (s in W.D.skills) {
    const k = s as SkillKey, sk = W.D.skills[k];
    if (!knows(k) || h.cds[k] > 0 || h.mp < sk.mp) { dojoSkip(); next(r); return; }
  }
  if (Math.abs(p.x - h.x) > NEAR || Math.abs(p.y - h.y) > DEPTH) { if (FREE.includes(h.state)) r.phase = 'walk'; return; }
  if (s === 'dash') { if (FREE.includes(h.state)) r.phase = 'dash'; return; }
  if (s === 'air') { r.phase = 'air'; r.pt = 0; inp.ax = dir; press('jump'); return; }
  pressNow(r, h, s as Action, s === 'back' ? 0 : dir);
}
