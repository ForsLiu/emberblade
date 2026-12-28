// 残光, the 魔法师's own (BACKLOG 269, SPEC M9 残光（魔法师）, docs/CLASS.md 残光): two for each branch.
// 元素师: 星火 (whoever falls with marks on hands them on to those within `r`: they only go on, they set nothing off; logic/reaction.ts handOn) and 满堂彩 (each of the three
// reactions gone off once: a blast round the hero, then counted from none). 召唤师: 余颤 (for `time` s after a 替身 the lines are `wide` × as wide, their blows × 1 + `up`;
// logic/bond.ts) and 归巢 (the 精灵 that gives its place up does not just go: it throws itself at the nearest enemy and goes off). 奇术师: 早到 (the 旧我 of a skill a full
// 水晶 paid for comes after `after` s; logic/past.ts) and 旧账 (a settling fells somebody: what was over goes to the nearest within `r`, settled there `fly` s later).
// 满堂彩, 归巢 and 旧账 are 跟出来的, counted under the boon; the others are the marks, the lines and the 旧我 themselves. Numbers: data/well.json.
import { game, sfx, W } from './state';
import { inert, ROOM } from './consts';
import { clamp, rnd } from './util';
import { burst, dust, shake } from './fx';
import { hitTarget } from './combat';
import { boonDmg, boonOn, boonTally } from './boons';
import { boonFx, boonRing } from './boonHits';
import { extraBig } from './extraHit';
import { mergedFrom } from './numMerge';
import { recordDmg } from './stats';
import { statusOf } from './status';
import { foe } from './machines';
import { quickened } from './crystal';
import { handOn, type React } from './reaction';
import type { Spirit } from './spirits';
import type { HitSpec } from './data';
import type { Hero, Mon } from './types';

const B = (id: string): Record<string, number> => W.D.well.boons[id] as unknown as Record<string, number>;
const FIRE = '#ff8a2a', ICE = '#bcd7ff', THUNDER = '#e6d98a', LEAF = '#3fcf6e', LEAF_LT = '#a8f0b8', TIME = '#9b6bff', STAR = '#fff6d8';
const spec = (b: Record<string, number>): HitSpec => ({ mult: b.mult, lift: b.lift, stun: b.stun });

/** 归巢's 精灵 on its way: at `m`, or where that one last was; `trail`: where it has been (the drawing). */
export interface Home { q: Spirit; m: Mon | null; x: number; y: number; t: number; trail: { x: number; y: number }[] }
/** 旧账's slip on its way from where one fell to `m`: `v` still owed, in blows of `cap` at most. */
export interface Slip { m: Mon; v: number; cap: number; cast: number; x: number; y: number; z: number; t: number }
const S = { /** the reactions since the last 满堂彩 */ kinds: new Set<React>(), cheer: false, /** game time of the last 替身 */ traded: -Infinity, homes: [] as Home[], slips: [] as Slip[] };
/** A new run; a new room (`keep`): the count and the trembling come along, what was on its way stays behind. */
export function resetBoonMage(keep = false): void { S.homes = []; S.slips = []; S.cheer = false; if (!keep) { S.kinds.clear(); S.traded = -Infinity; } }
export const homesNow = (): readonly Home[] => S.homes;
export const slipsNow = (): readonly Slip[] => S.slips;

// ---- 元素师
/** 星火: `m` has just come to 0 HP, whatever by, its marks still on it (combat.ts, ways.ts). */
export function boonSpread(m: Mon): void { if (boonOn('starfire') && handOn(m, B('starfire').r * extraBig(), B('starfire').slow)) boonTally('starfire'); }
/** 满堂彩: a reaction went off (logic/reaction.ts). */
export function boonReact(k: React): void {
  if (!boonOn('applause')) return; S.kinds.add(k); if (S.kinds.size < 3) return; S.kinds.clear(); S.cheer = true;
}
/** Which of the three it has seen (its mark: a circle each). */
export const cheered = (k: React): boolean => S.kinds.has(k);
function cheer(h: Hero): void {
  const b = B('applause'), r = b.r * extraBig(); boonTally('applause'); boonRing('applause', h.x, h.y, spec(b), b.r);
  [FIRE, ICE, THUNDER].forEach((col, i) => { boonFx.rings.push({ x: h.x, y: h.y, r: r * (1 - i * 0.2), t: 0, max: 0.45, w: 4, col }); });
  for (let i = 0; i < 30; i++) W.parts.push({ t: 'spark', x: h.x + rnd(-10, 10), y: h.y, z: h.z + 26, vx: rnd(-r * 1.8, r * 1.8), vz: rnd(70, 210), life: 0.7, max: 0.7, size: rnd(2, 4), col: [FIRE, ICE, THUNDER, STAR][i % 4], g: 380 });
  shake(3); sfx('orbs');
}

// ---- 召唤师
/** 余颤: he and a 精灵 have just changed places (logic/bond.ts). */
export function boonTraded(): void { if (boonOn('tremor')) { S.traded = game.atime; boonTally('tremor'); } }
/** How much of the trembling is left, 1 to 0; 0: it is over. */
export const tremor = (): number => (boonOn('tremor') ? clamp(1 - (game.atime - S.traded) / B('tremor').time, 0, 1) : 0);
/** The lines are so many times as wide, and strike so many times as hard. */
export const tremorWide = (): number => (tremor() > 0 ? B('tremor').wide : 1);
export const tremorHard = (): number => (tremor() > 0 ? 1 + B('tremor').up : 1);
/** 归巢: `q` gives its place up to a new one (logic/spirits.ts). False: nobody to throw itself at, it goes as ever. */
export function boonHome(q: Spirit): boolean {
  if (!boonOn('homing')) return false; const m = nearest(q, B('homing').far); if (!m) return false;
  S.homes.push({ q: { ...q, act: null, fall: null, again: null, met: undefined, prints: [], rest: false, left: Infinity }, m, x: m.x, y: m.y, t: 0, trail: [] }); boonTally('homing'); sfx('partWays'); burst(q.x, q.y, q.z + 8, 6, LEAF, 60, 0.3, 2); return true;
}
/** `m` is still up. */
const up = (m: Mon): boolean => !m.dead && !m.remove && W.ents.includes(m);
/** The nearest who can be struck within `r` px (× 技能范围) of `p`. */
function nearest(p: { x: number; y: number }, r: number, not?: Mon): Mon | null {
  const d = (m: Mon): number => Math.hypot(m.x - p.x, m.y - p.y); return W.ents.filter((m) => m !== not && !inert(m.kind) && foe(m) && d(m) <= r * extraBig()).sort((a, b) => d(a) - d(b))[0] ?? null;
}
/** One step of it; true: it has gone off. */
function flies(o: Home, dt: number): boolean {
  const b = B('homing'), q = o.q; o.t += dt; q.t += dt; if (o.m && !up(o.m)) o.m = null; if (o.m) { o.x = o.m.x; o.y = o.m.y; }
  const dx = o.x - q.x, dy = o.y - q.y, d = Math.hypot(dx, dy); if (Math.abs(dx) > 1) q.face = Math.sign(dx); if (o.t < b.wind) return false; // its head goes down
  const go = Math.min(d, b.speed * dt); o.trail.push({ x: q.x, y: q.y - q.z }); if (o.trail.length > 8) o.trail.shift();
  if (d > 0) { q.x += (dx / d) * go; q.y += (dy / d) * go; q.z += ((o.m?.z ?? 0) + 6 + Math.min(34, d * 0.6) - q.z) * Math.min(1, dt * 16); /* over the heads of the others, down at the end */ q.ran += go; } if (d - go > 2) return false;
  boonRing('homing', q.x, q.y, spec(b), b.r); boonFx.rings.push({ x: q.x, y: q.y, r: b.r * extraBig(), t: 0, max: 0.35, w: 3, col: LEAF }); burst(q.x, q.y, q.z + 10, 18, LEAF, 150, 0.45, 4); burst(q.x, q.y, q.z + 10, 10, LEAF_LT, 90, 0.4, 3); dust(q.x, q.y, 4); shake(2); sfx('boom'); return true;
}

// ---- 奇术师
/** 早到: a full 水晶 paid for cast `cast`. */
export const early = (cast: number): boolean => boonOn('early') && quickened(cast);
/** The 旧我 of cast `cast` come so much sooner, ×; `after`: how long he waits as a rule. */
export const earlyK = (cast: number, after: number): number => (early(cast) ? Math.min(1, B('early').after / after) : 1);
/** 旧账: a settling felled `m` with `v` over (logic/ledger.ts). */
export function boonOver(m: Mon, v: number, cap: number, cast: number): void {
  if (v < 1 || !boonOn('oldDebt')) return; const to = nearest(m, B('oldDebt').r, m); if (!to) return;
  S.slips.push({ m: to, v: Math.round(v), cap, cast, x: m.x, y: m.y, z: m.z + m.h + 6, t: 0 }); boonTally('oldDebt'); sfx('tick');
}
/** The slip is there: all of it at once, no crit (more than `cap`: in as many as it takes). It is no settling: whom it fells hands nothing on. */
function due(h: Hero, q: Slip): void {
  const b = B('oldDebt'), m = q.m, name = W.D.well.boons.oldDebt.name, endless = m.kind === 'post' && m.post?.hp === null;
  while (q.v > 0 && !m.dead) {
    const v = Math.min(q.cap, q.v), hp = Math.max(0, m.hp); q.v -= v; if (!mergedFrom(name, () => hitTarget(h, m, { mult: 1, fix: v, knock: b.knock, stun: b.stun, stop: 0 }, q.x, name, q.cast))) break;
    const took = endless ? v : hp - Math.max(0, m.hp); recordDmg(name, took, 'direct'); boonDmg('oldDebt', took);
  }
  burst(m.x, m.y, m.z + m.h * 0.8, 12, TIME, 130, 0.35, 3); burst(m.x, m.y, m.z + m.h * 0.8, 6, STAR, 90, 0.3, 2); shake(2); sfx('settle');
}

/** Each step (game time; logic/flow.ts). */
export function boonMageTick(dt: number): void {
  const h = W.hero; if (!h || h.dead) { if (S.homes.length || S.slips.length || S.cheer) resetBoonMage(true); return; }
  if (S.cheer) { S.cheer = false; cheer(h); }
  if (S.homes.length) S.homes = S.homes.filter((o) => !flies(o, dt));
  if (!S.slips.length) return; const fly = B('oldDebt').fly;
  for (const q of S.slips) {
    q.t += dt; if (!up(q.m)) { const to = nearest(q.m, B('oldDebt').r, q.m); if (to) q.m = to; else q.v = 0; } // down before it came: the next one, or it is void
    if (q.v > 0 && q.t >= fly - 1e-9 && statusOf(q.m) !== 'inv') { due(h, q); q.v = 0; }
  }
  S.slips = S.slips.filter((q) => q.v > 0);
}
/** Kept inside the room (the drawing of a slip). */
export const slipAt = (q: Slip): { x: number; y: number } => { const u = clamp(q.t / B('oldDebt').fly, 0, 1), up = Math.sin(Math.PI * Math.min(1, u * 1.15)) * 18, e = u * u * (3 - 2 * u); return { x: clamp(q.x + (q.m.x - q.x) * e, 0, ROOM.w), y: (q.y - q.z) + (q.m.y - q.m.z - q.m.h - (q.y - q.z)) * e - up }; };
