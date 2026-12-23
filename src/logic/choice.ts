// 最后一下 (BACKLOG 166b, SPEC M6 8., docs/STORY.md 天洞): 你的影子 with no HP left does not fall. It turns to the wider side of
// the room, kneels and draws the dark into its chest (`still` s); then, only once the hero has let go for `quiet` s (no move
// under way, no attack or skill key held), three spots light up: its hand on the floor, the starlight hanging in the air, the
// hollow in its chest. The one struck decides the ending. No hint, no time limit, no lock. What counts is a blow of the
// hero's own hand begun after they lit up: the moves call strikeSpots() themselves (combat.ts meleeHits, projectiles.ts,
// draw.ts, rune.ts, frenzy.ts, drain.ts); the spots are not in W.ents, so nothing that fights by itself ever finds them.
// Then the show (render/endingShow.ts), the only part that locks. Numbers in data/endings.json `choice` and `show`.
import { markTimeEnd } from './playTime';
import { ROOM } from './consts';
import { game, save, sfx, W, writeSave, type EndingId, type HeldName } from './state';
import { ENDINGS } from './endings';
import { bossOf } from './rooms';
import { hushLow, say, sayOnce } from './bubbles';
import { shake, stop } from './fx';
import { fxRnd } from './util';
import { inp, press } from './input';
import { sheathFlying } from './draw';
import { isExtra } from './sets';
import { endPity } from './pity';
import type { Actor, Hero, Mon } from './types';

export type SpotId = 'hand' | 'hollow' | 'star';
export type LastEnding = Exclude<EndingId, 'sign'>;
/** One place to strike: a body the hit checks measure like a boss's (combat.boxHit). */
export type Spot = Actor & { id: SpotId };
/**
 * `phase`: 'still' (kneeling down), 'wait' (for the hero to let go, `quiet` s so far), 'lit' (`cast`: the hero's last move
 * begun before), 'show', 'done'; `fresh`: this character had not seen the ending struck; `skip`: its show was cut short (the pause key, one seen before); `t` s into it, `age` s since it knelt; `open` its hand (enough 影子碎片); `hits` on it, by the moves `casts`;
 * `look` the camera showing all three: 'wait' until the hero stands (`stood` s so far; still walking or fighting as they lit up, for `look` s), 'on', 'off' once seen (`seen`: it got there, logic/camera.ts) and moved off, or 'wait' again when moved off before; `flash`, `clench` seconds since a light blow on the hollow, one on the fist, `sway` since the chain swung under the star.
 */
export interface ChoiceRun {
  e: Mon; phase: 'still' | 'wait' | 'lit' | 'show' | 'done'; t: number; age: number; quiet: number; cast: number; open: boolean;
  spots: Spot[]; hits: number; casts: number[]; end: LastEnding | null; fresh: boolean; /** this character's very first ending */ first: boolean; skip: boolean; counted: boolean; look: 'wait' | 'on' | 'off'; stood: number; seen: boolean; flash: number; clench: number; sway: number; from: { x: number; y: number; z: number };
}

const C = ENDINGS.choice;
/** The chain on the ground never reaches the starlight, however long skill range or a set makes it (SPEC: 站在地上的普攻打不到). */
const CHAIN = new Set(['atk1', 'atk2', 'atk3', 'dash']);
/** The hero's light blows: 巨剑 makes every one of them heavy (branches.json), but on the hollow only the move's own weight counts, the same for all three branches (playtest 166b). */
const LIGHT = new Set(['atk1', 'atk2', 'dash', 'air']);
const INK = ['#0b0d18', '#141a3a', '#2b3050'], STAR = '#fff6d8';

/** 你的影子 of 天洞 has no HP left (logic/bossEnd.ts bossFell). */
export function startChoice(e: Mon): void {
  const f = e.x < ROOM.w / 2 ? 1 : -1, at = (id: SpotId, dx: number, w: number, z: number, h: number): Spot => ({ kind: 'boss', bid: e.bid, id, state: 'idle', x: e.x + f * dx, y: e.y, z, w, h } as unknown as Spot);
  Object.assign(e, { end: 'choice', st: 0, face: f, vx: 0, vy: 0, kb: 0, mv: '', phase: 1 });
  W.projs = W.projs.filter((p) => p.k === 'wave' || p.k === 'gwave'); // nothing of its own is left to hurt the hero
  game.talk = game.talk.filter((b) => b.ent !== e); hushLow();
  endPity(); writeSave(); // the loot's 史诗保底 and the EXP are counted now, whatever comes of the rest
  game.banner = null; game.msgs = []; // (狂暴了！, felled at once; the lines of what it dropped)
  game.cleared = true; // the clock stops; the door stays shut (bossEnd.ts afterScene)
  game.choice = {
    e, phase: 'still', t: 0, age: 0, quiet: 0, cast: Infinity, open: save.flags.shards.length >= C.hand.shards, hits: 0, casts: [], end: null, fresh: false, first: false, skip: false, counted: false, look: 'wait', stood: 0, seen: false, flash: 9, clench: 9, sway: 9, from: { x: 0, y: 0, z: 0 },
    spots: [at('hand', C.hand.dx, C.hand.w, 0, C.hand.h), at('hollow', 0, C.hollow.w, 0, C.hollow.h), at('star', C.star.dx, C.star.w, C.star.z[0], C.star.z[1] - C.star.z[0])],
  };
}

/** The star as if it hung down to the floor. */
const starLow = (r: ChoiceRun): Spot => { const s = spotOf(r, 'star'); return { ...s, z: 0, h: s.z + s.h }; };
export const spotOf = (r: ChoiceRun, id: SpotId): Spot => r.spots.find((s) => s.id === id)!;
/** The long note while the three are lit (docs/ART.md 声音): it goes on until one is struck. */
export const heldNow = (): HeldName | null => (game.mode === 'play' && game.choice?.phase === 'lit' ? 'lit' : null);
/** The three wait to be struck. */
export const choiceLit = (): boolean => game.choice?.phase === 'lit';
/** The show is playing: the hero cannot act (absorb.ts heroLocked). */
export const choiceShow = (): boolean => game.choice?.phase === 'show';
/** While the three are lit the chain swings on the spot: its small steps would carry a hero knocking slowly on the hollow from behind through the shadow and on to its hand (playtest 171). */
export const chainStays = (k: string | null): boolean => game.choice?.phase === 'lit' && (k === 'atk1' || k === 'atk2' || k === 'atk3');
/** The hero is doing, or holding a key for, anything but walking, running, jumping and evading. */
function busy(h: Hero): boolean {
  if ((h.state === 'move' && h.mkey !== 'back' && h.mkey !== 'roll') || h.state === 'charge' || h.state === 'guard' || sheathFlying()) return true;
  return Object.entries(inp.held).some(([k, on]) => on && !['jump', 'back', 'roll'].includes(k));
}

/** One step (logic/bossEnd.ts updateFallen). */
export function choiceStep(dt: number): void {
  const r = game.choice, h = W.hero; if (!r || !h) return;
  r.t += dt; r.age += dt; r.flash += dt; r.clench += dt; r.sway += dt;
  const to = (p: ChoiceRun['phase']): void => { r.phase = p; r.t = 0; if (p === 'lit') r.stood = C.look; };
  if (r.phase === 'still') { if (r.t >= C.still) { to('wait'); const line = bossOf(r.e).stillLine; if (line && !save.over) sayOnce(line, r.e); } } // once it kneels: the last blow's numbers are gone (BACKLOG 171)
  else if (r.phase === 'wait') {
    r.quiet = busy(h) || h.dead ? 0 : r.quiet + dt;
    if (r.quiet >= C.quiet - 1e-9) { to('lit'); r.cast = h.cast; inp.buf = null; }
  } else if (r.phase === 'lit') {
    if (r.t < C.come) r.cast = h.cast; // still coming down: nothing begun before they are there counts
    const moves = !!inp.ax || !!inp.ay || !['idle', 'hurt', 'down', 'getup'].includes(h.state);
    // standing as they light up: at once; moved off before the camera got there: once the hero has stood `look` s (BACKLOG 183b)
    r.stood = moves ? 0 : r.stood + dt;
    if (r.look === 'wait' && r.stood >= C.look) r.look = 'on'; else if (r.look === 'on' && moves) r.look = r.seen ? 'off' : 'wait';
  } else if (r.phase === 'show' && r.t >= ENDINGS.show[r.end!]) to('done');
}
/** The stretch of the room the camera shows as they light up, until the hero moves (logic/camera.ts); null otherwise. */
export function choiceSpan(): [number, number] | null {
  const r = game.choice; if (!r || r.phase !== 'lit' || r.look !== 'on') return null;
  const a = r.e.x, b = spotOf(r, 'star').x; return [Math.min(a, b), Math.max(a, b)];
}

/** A blow: `heavy`, the move's number, the skill it counts as; `own` false: it only follows the hero's (a set, a 史诗, a 残光, the 统领). */
export interface Blow { heavy?: boolean; cast: number; key?: string; own?: boolean }
/**
 * A blow of the hero reaches the spots `test` is true for: the one nearest the hero takes it (`tie` when as near). Before
 * they light up only the kneeling shadow is there, and any blow on it just knocks off ink; so does one that does not
 * count. True when it touched any.
 */
export function strikeSpots(test: (s: Spot) => boolean, b: Blow): boolean {
  const r = game.choice, h = W.hero; if (!r || !h || r.phase === 'show' || r.phase === 'done') return false;
  const lit = r.phase === 'lit', low = h.z <= 0 && !!b.key && CHAIN.has(b.key);
  if (lit && low && r.t >= C.come && test(starLow(r))) { if (r.sway > 0.3) sfx('ding'); r.sway = 0; } // too low: it only sways (playtest 166b)
  const got = r.spots.filter((s) => (lit || s.id === 'hollow') && !(low && s.id === 'star') && test(s)); if (!got.length) return false;
  const far = (s: Spot): number => Math.abs(s.x - h.x);
  const s = got.reduce((p, q) => (Math.abs(far(p) - far(q)) < 1e-6 ? (C.tie.indexOf(p.id) < C.tie.indexOf(q.id) ? p : q) : far(p) < far(q) ? p : q));
  // `cast` of the last knock on its hand is spent there: the rest of that move decides nothing else
  const counts = lit && b.own !== false && b.cast > r.cast && !isExtra(b.key) && !(s.id !== 'hand' && r.casts.includes(b.cast));
  motes(s, s.id === 'star' && counts ? STAR : null); sfx('hit');
  if (!counts) return true;
  if (s.id === 'star') finish(r, h, 'star');
  else if (s.id === 'hollow') { if ((b.heavy && !(b.key && LIGHT.has(b.key))) || !C.hollow.heavy) finish(r, h, 'cut'); else r.flash = 0; }
  else if (!r.open) r.clench = 0;
  else if (!r.casts.includes(b.cast)) { r.casts.push(b.cast); r.hits++; stop(0.04); if (r.hits >= C.hand.hits) finish(r, h, 'moon'); }
  return true;
}
/** What comes off where it was struck: drops of ink, or the light of the star. */
function motes(s: Spot, col: string | null): void {
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x: s.x + fxRnd(-s.w / 2, s.w / 2), y: s.y, z: s.z + fxRnd(s.h * 0.3, s.h * 0.9), vx: fxRnd(-60, 60), vz: fxRnd(20, 110), life: 0.5, max: 0.5, size: 3, col: col ?? INK[i % 3], g: 420 });
}

/** The last blow: kept in the save at once (closing the page during the show loses nothing), the hero's line, the show. */
function finish(r: ChoiceRun, h: Hero, end: LastEnding): void {
  Object.assign(r, { phase: 'show', t: 0, end, look: 'off', from: { x: h.x, y: h.y, z: h.z } });
  r.fresh = !save.endings.includes(end); if (r.fresh) save.endings.push(end);
  r.first = !save.over; if (r.first) markTimeEnd(); // (BACKLOG 190)
  save.over = true; save.well.open = true; // 捞星 and 探底 open with the first ending (BACKLOG 167)
  writeSave();
  if (h.state === 'move' || h.state === 'charge') { h.move = null; h.mkey = null; h.state = h.z > 0 ? 'jump' : 'idle'; h.st = 0; }
  Object.assign(h, { vx: 0, vy: 0, jvx: 0, jvy: 0 }); inp.buf = null;
  game.talk = []; game.banner = null; say('end.' + end, h);
  stop(0.14); shake(5); game.flashT = 0.25; sfx(end === 'cut' ? 'brk' : 'clear');
}

/** The pause key during the show of an ending this character has seen: straight to the result (docs/STORY.md 三个结局). False when there is nothing to skip. */
export function skipShow(): boolean {
  const r = game.choice; if (!r || r.phase !== 'show' || r.fresh) return false;
  r.skip = true; r.phase = 'done'; r.t = 0; return true;
}

/** `state().choice`: the phase, how long quiet, where the three are, whether its hand is open, knocks on it, the ending struck. */
export function choiceInfo(): { phase: ChoiceRun['phase']; t: number; quiet: number; spots: Record<SpotId, { x: number; y: number; z: number }>; open: boolean; hits: number; end: LastEnding | null } | null {
  const r = game.choice; if (!r) return null;
  const p = (id: SpotId): { x: number; y: number; z: number } => { const s = spotOf(r, id); return { x: s.x, y: s.y, z: s.z }; };
  return { phase: r.phase, t: r.t, quiet: r.quiet, spots: { hand: p('hand'), hollow: p('hollow'), star: p('star') }, open: r.open, hits: r.hits, end: r.end };
}

/** The bots: hands off until they light up, then the ending asked for (`auto` `ending`), or nothing more. `quick` steps there at once, else it walks. True while the choice is on. */
export function choiceBot(h: Hero, want: LastEnding | null, quick: boolean): boolean {
  const r = game.choice; if (!r) return false;
  inp.held.atk = false; inp.held.guard = false; inp.ax = 0; inp.ay = 0; inp.run = false; // 格挡 too: held as it fell, nothing would ever light up (BACKLOG 170)
  if (r.phase !== 'lit' || !want || (want === 'moon' && !r.open)) return true;
  const s = spotOf(r, want === 'cut' ? 'hollow' : want === 'star' ? 'star' : 'hand'), away = want === 'cut' ? 34 : want === 'star' ? 16 : 30;
  if (h.state === 'jump') { if (want === 'star' && h.z > 12) press('atk'); return true; }
  if (want === 'cut' && h.state === 'move') { inp.held.atk = true; return true; }
  if (!['idle', 'walk', 'run'].includes(h.state)) return true;
  // on the side between the shadow and the star, facing it
  const side = want === 'cut' ? r.e.face : -r.e.face, x = s.x + side * away, dx = x - h.x, dy = s.y - h.y;
  if (quick) { h.x = x; h.y = s.y; h.face = -side; }
  // there: near enough facing it, else nearer first, then turned round (one step back does not undo it)
  else if (Math.abs(dy) > 4 || Math.abs(dx) > (h.face === -side ? 16 : 8)) { if (Math.abs(dx) > 8) inp.ax = Math.sign(dx); if (Math.abs(dy) > 4) inp.ay = Math.sign(dy); return true; }
  else if (h.face !== -side) { inp.ax = -side; return true; }
  if (want === 'star') press('jump'); else if (want === 'cut') inp.held.atk = true; else press('atk');
  return true;
}
