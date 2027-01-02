// 圣骑士's own gear (BACKLOG 338, SPEC M11 三派专属, docs/CLASS.md 圣骑士 专属装备):
// - 晨祷 (审判之锤): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 祈祷 is quicker from stage to stage, not once they are all on (logic/held.ts); 5 件 祈祷 up to all the stages (or on, with all of them there) brings a 圣光护盾 by itself, as thick and as hard as his own with all the
//   stages, no cast of the skill's. In 行走圣坛 祈祷 pressed does too. One in `every` s, and only once he has landed a blow of his own since the last.
// - 烛台: 2 件 each stage of 圣能 stays longer (logic/holy.ts stageTime); 3 件 what 复苏 gives over a full bar is kept and bursts about him as he lets go, once for each time he has fought in between. A blow that takes him out of it: lost.
// - 曙光: each stage put on, by whatever, brings a column of light down on the nearest. Several at once come down one after another; after `most` of them he has to land a blow of his own before there are more.
// - 晨钟: a 完美举盾 is a beat of 祈祷 too, and a ring of its sound goes out.
// What they strike is 跟出来的伤害 (logic/extraHit.ts): it brings no ray, no beat, no stage, so none of them sets another off. Numbers: data/sets.json, data/epics.json.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { wardFree } from './aegis';
import { altarOwe } from './altar';
import { dbgPush, shake } from './fx';
import { extraBig, extraHit } from './extraHit';
import { holyBeat } from './holy';
import { epicName, setBonus } from './sets';
import { recordEpicFx, recordSetFx } from './stats';
import { statusOf } from './status';
import { clamp } from './util';
import { inEllipse } from './zones';
import type { Daybreak, HitSpec, MatinBell, Spill } from './data';
import type { Hero, Mon } from './types';

const matins = (): { prayEvery?: number; veil?: { every: number } } => setBonus('matins'), candles = (): { stay?: number; spill?: Spill } => setBonus('candlestick');
const dawn = (): Daybreak | null => (epicName('daybreak') ? (W.D.epics.daybreak as Daybreak) : null), bell = (): MatinBell | null => (epicName('matinBell') ? (W.D.epics.matinBell as MatinBell) : null);
/** s from one stage of 祈祷 to the next, `every` without the set; s a stage stays, `time` without. */
export const prayGap = (every: number): number => matins().prayEvery ?? every;
export const stageSpan = (time: number): number => candles().stay ?? time;
/** 烛台 3 件: how far what runs over reaches; 0 without (a bot). */
export const spillReach = (): number => (candles().spill?.r ?? 0) * extraBig();

/** Something come down or gone out, for the drawing: when (game time), where, how far it reaches. */
export interface Burst { at: number; x: number; y: number; r: number; ry: number }
const S = { veilAt: -Infinity, /** he has landed a blow of his own since the last free 圣光护盾; columns that may still fall till he lands the next */ fought: true, left: Infinity, /** … and since the last spill */ dry: true, /** HP over a full bar, of this 复苏 */ over: 0, /** when columns are to come down (game time) */ due: [] as number[], columns: [] as Burst[], rings: [] as Burst[], spills: [] as Burst[] };
/** How long each is seen, s. */
export const COLUMN_SEEN = 0.42, RING_SEEN = 0.5, SPILL_SEEN = 0.5;
/** Another room: what was on its way stays behind. */
export function paladinGearLeaves(): void { S.over = 0; S.due = []; S.columns = []; S.rings = []; S.spills = []; }
/** A new run, another branch, 一键复位. */
export function resetPaladinGear(): void { paladinGearLeaves(); Object.assign(S, { veilAt: -Infinity, fought: true, dry: true, left: Infinity }); }
export const columnsNow = (): readonly Burst[] => S.columns;
export const ringsNow = (): readonly Burst[] => S.rings;
export const spillsNow = (): readonly Burst[] => S.spills;
/** s since 晨钟 last rang (its clapper, render/epicShields.ts). */
export const bellAge = (): number => game.atime - (S.rings.at(-1)?.at ?? -Infinity);

export const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind) && statusOf(m) !== 'inv';
/** `hit`, under `name`, on all within the ellipse about (`x`, `y`); what it was, for the drawing. `on`: those it struck are put in. What comes of itself (`trails`: the column, the bell, 判词's ring) is on a boss its number and no more: one who has stopped to speak has not been struck by him. */
export function strike(h: Hero, x: number, y: number, E: { r: number; yScale: number; top: number }, hit: HitSpec, name: string, on?: Mon[]): Burst {
  const big = extraBig(), r = E.r * big, ry = r * E.yScale, z = { x, y, rx: r, ry }; dbgPush(x - r, x + r, y, ry, 0, E.top * big, 0, 0.25);
  let n = 0; for (const m of [...W.ents]) if (there(m) && m.z < E.top * big && inEllipse(z, clamp(x, m.x - m.w / 2, m.x + m.w / 2), m.y) && extraHit(m, m.kind === 'boss' && (hit as { trails?: true }).trails ? { ...hit, light: true } : hit, x, name, h.cast)) { n++; on?.push(m); } if (!n) recordEpicFx(name); // (it went off all the same)
  return { at: game.atime, x, y, r, ry };
}

/** What goes off by itself is no blow of his hand. */
const BY_ITSELF = ['sanctum', 'aegis'];
/** A blow of his own, move `key`, has landed (logic/combat.ts): what prayer brings (曙光's columns, 晨祷's 圣光护盾, 烛台's wax) may come again. Without this he could stay on his knees and win: struck, all the stages go out, and each put on again is a column. */
export function handStrikes(key: string): void { if (!BY_ITSELF.includes(key)) { S.fought = true; S.dry = true; S.left = Infinity; } }

// ---- 晨祷 5 件
/** A beat of 祈祷 with all the stages on after it: the last just put on, or all of them made fresh. */
export function veil(h: Hero): void { const V = matins().veil; if (!V || !S.fought || game.atime - S.veilAt < V.every - 1e-9) return; S.veilAt = game.atime; S.fought = false; wardFree(h); recordSetFx('matins', 5); }

// ---- 烛台 3 件
/** A 复苏 begins, or a blow has ended it: nothing is kept. */
export function spillNone(): void { S.over = 0; }
/** A beat of it gave `hp` more than there was room for. */
export function spillMore(hp: number): void { if (hp > 0 && candles().spill) S.over += hp; }
/** How hard `over` HP of `max` bursts, × his attack. */
export const spillMult = (K: Spill, over: number, max: number): number => (over / max) * 100 * K.per;
/** He lets go of it. */
export function spillOut(h: Hero): void {
  const K = candles().spill, over = S.over; S.over = 0; if (!K || over < 1 || !S.dry) return; S.dry = false;
  S.spills.push(strike(h, h.x, h.y, K, { ...K.hit, mult: spillMult(K, over, h.maxHp) }, W.D.sets.candlestick.name)); shake(3); sfx('wardBreak');
}

// ---- 曙光
/** `n` stages more are on. */
export function stagesRise(n: number): void { const E = dawn(); if (!E) return; n = Math.min(n, S.left, E.most); S.left = Math.min(S.left, E.most) - n; const from = Math.max(game.atime, (S.due.at(-1) ?? -Infinity) + E.gap); for (let i = 0; i < n; i++) S.due.push(from + i * E.gap); }
function columnDown(h: Hero, E: Daybreak, name: string): void {
  let on: Mon | null = null, d0 = E.near; for (const m of W.ents) { const d = Math.hypot(m.x - h.x, m.y - h.y); if (there(m) && d <= d0) { d0 = d; on = m; } }
  S.columns.push(strike(h, on ? on.x : h.x + h.face * E.side, on ? on.y : h.y, E, { ...E.hit, quick: true, trails: true } as HitSpec, name)); sfx('ting');
}

// ---- 晨钟
/** A 完美举盾 (logic/guard.ts). */
export function bellRings(h: Hero): void {
  const E = bell(), name = epicName('matinBell'); if (!E || !name) return; if (!altarOwe(1)) holyBeat(h);
  S.rings.push(strike(h, h.x, h.y, E, { ...E.hit, quick: true, trails: true } as HitSpec, name)); sfx('bell');
}

/** Each step (game time), whatever he is at (logic/hero.ts). */
export function paladinGearTick(h: Hero): void {
  const now = game.atime; if (S.columns.length) S.columns = S.columns.filter((q) => now - q.at < COLUMN_SEEN); if (S.rings.length) S.rings = S.rings.filter((q) => now - q.at < RING_SEEN); if (S.spills.length) S.spills = S.spills.filter((q) => now - q.at < SPILL_SEEN);
  if (!S.due.length) return; const E = dawn(), name = epicName('daybreak'); if (!E || !name || h.dead) { S.due = []; return; }
  while (S.due.length && S.due[0] <= now + 1e-9) { S.due.shift(); columnDown(h, E, name); }
}
