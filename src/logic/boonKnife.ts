// 残光, the 刺客's own (BACKLOG 303, SPEC M10 残光（刺客）, docs/CLASS.md 残光): two for each branch.
// 影舞者: 错身 (gone past somebody in a 前滚翻 or a 影步, his shadow gets up at its back and stabs once; the same one once in `gap` s) and 借影 (back on an 影印, where he was bursts: not when he changes places with
// his shadow in 影缚). 毒牙: 回味 (whoever a 引爆 has struck has `coat` layers on again at once: his own 淬毒, counted there) and 脏招 (the third, fourth and fifth 异常 to go on somebody each burst; the same one each
// of them once in `gap` s). 猎人: 连环 (the 猎物 treads on a trap: the nearest other one flies at it: the trap's own blow) and 散箭 (the 猎物 falls: each arrow in it flies at somebody near by).
// 错身, 借影, 脏招 and 散箭 are 跟出来的, counted under the boon: no 背刺, no poison, no arrow left in anybody, none of them sets itself off. Numbers: data/well.json.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { clamp } from './util';
import { burst, dust, shake } from './fx';
import { boonOn, boonTally } from './boons';
import { boonHit } from './boonHits';
import { extraBig } from './extraHit';
import { isPrey } from './hunt';
import { arrowsIn, pinnedAt } from './knives';
import { statusOf } from './status';
import { armed, leapAt, trapsNow, type Trap } from './traps';
import { coat } from './venom';
import type { HitSpec } from './data';
import type { Hero, Mon } from './types';

const B = (id: string): Record<string, number> => W.D.well.boons[id] as unknown as Record<string, number>;
const spec = (b: Record<string, number>, mult = b.mult): HitSpec & { trails: true } => ({ mult, knock: b.knock, ...(b.lift ? { lift: b.lift } : {}), stun: b.stun, trails: true });
const STAR = '#fff6d8', WOOD = '#c89a62';

/** 错身's stab to come, or just landed (`hit`): on whom, which way it goes, when (game time). */
export interface Pass { m: Mon; face: number; at: number; hit: boolean; cast: number }
/** 借影's flower: where, how far, when. */
export interface Bloom { x: number; y: number; r: number; at: number }
/** 脏招's burst for the `n`th 异常 on `m`, due or gone off (`hit`). */
export interface Trick { m: Mon; n: number; at: number; hit: boolean; cast: number }
/** 散箭's arrow on its way to `m`, `t` s since it left (below 0: not yet). */
export interface Loose { m: Mon; x: number; y: number; z: number; t: number; fly: number; cast: number }
const S = { passes: [] as Pass[], blooms: [] as Bloom[], sips: [] as { m: Mon; at: number }[], tricks: [] as Trick[], loose: [] as Loose[], passed: new WeakMap<Mon, number>(), tricked: new WeakMap<Mon, number[]>() };
/** How long each is seen once it has gone off, s. */
export const PASS_SEEN = 0.34, BLOOM_SEEN = 0.45, SIP_SEEN = 0.6, TRICK_SEEN = 0.4;
/** Between the bursts of several that went on at once; between two arrows out of the same one, and the last of them at most so late; an arrow's shortest way, s. */
const BEAT = 0.07, ROW = 0.025, ROW_MOST = 0.3, SHORT = 0.12;
/** A new run, another room: nothing of it. */
export function resetBoonKnife(): void { S.passes = []; S.blooms = []; S.sips = []; S.tricks = []; S.loose = []; links = []; S.passed = new WeakMap(); S.tricked = new WeakMap(); }
export const passesNow = (): readonly Pass[] => S.passes;
export const bloomsNow = (): readonly Bloom[] => S.blooms;
export const sipsNow = (): readonly { m: Mon; at: number }[] => S.sips;
export const tricksNow = (): readonly Trick[] => S.tricks;
export const looseNow = (): readonly Loose[] => S.loose;
const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);

// ---- 影舞者
/** 错身: he has gone past `m` (logic/back.ts). */
export function boonPast(h: Hero, m: Mon): void {
  if (!boonOn('slipPast') || (h.mkey !== 'roll' && h.mkey !== 'slipBehind') || game.atime - (S.passed.get(m) ?? -Infinity) < B('slipPast').gap - 1e-9) return;
  S.passed.set(m, game.atime); S.passes.push({ m, face: m.face, at: game.atime + B('slipPast').after, hit: false, cast: h.cast });
}
/** 借影: he has jumped back to an 影印 from (`x`, `y`) (logic/shade.ts). */
export function boonLeft(x: number, y: number, cast: number): void {
  if (!boonOn('leftShade')) return; const b = B('leftShade'), r = b.r * extraBig(); boonTally('leftShade'); S.blooms.push({ x, y, r, at: game.atime });
  for (const m of [...W.ents]) if (there(m) && within(m, x, y, r)) boonHit('leftShade', m, spec(b), x, cast); shake(2); sfx('shadeKill');
}
/** On the ring of a 残光 about (`x`, `y`). */
const within = (m: Mon, x: number, y: number, r: number): boolean => Math.abs(m.x - x) <= r && Math.abs(m.y - y) <= r * W.D.well.boonDepth;

// ---- 毒牙
/** 回味: a 引爆 (`key`) has struck `m`, and all it took is off (logic/venom.ts). */
export function boonSip(m: Mon, key: string): void { if (!boonOn('aftertaste') || !there(m) || !coat(m, B('aftertaste').coat, key)) return; boonTally('aftertaste'); S.sips.push({ m, at: game.atime }); }
/** 脏招: `m` had `was` of the five 异常 on and has `now` (logic/afflict.ts, logic/venom.ts layer). They go off in the steps to come, outside of the blow that put them on. */
export function boonSorts(m: Mon, was: number, now: number): void {
  const b = B('dirtyTrick'), h = W.hero; if (now < b.from || now <= was || !h || !boonOn('dirtyTrick') || !there(m)) return; const l = S.tricked.get(m) ?? []; S.tricked.set(m, l);
  for (let n = Math.max(b.from, was + 1); n <= now; n++) if (game.atime - (l[n] ?? -Infinity) >= b.gap - 1e-9) { l[n] = game.atime; const last = S.tricks.filter((q) => q.m === m).at(-1); S.tricks.push({ m, n, at: last ? Math.max(game.atime, last.at + BEAT) : game.atime, hit: false, cast: h.cast }); }
}
/** What the burst for the `n`th deals. */
const trickMult = (n: number): number => { const b = B('dirtyTrick'); return n >= 5 ? b.five : n === 4 ? b.four : b.mult; };
/** Those due, a sort at a time: of several that go off in the same moment for the same number, each enemy takes one, the nearest. */
function trick(): void {
  const due = S.tricks.filter((q) => !q.hit && game.atime >= q.at - 1e-9); if (!due.length) return; const b = B('dirtyTrick'), r = b.r * extraBig();
  for (const q of due) { q.hit = true; q.at = game.atime; boonTally('dirtyTrick'); }
  for (const n of new Set(due.map((q) => q.n))) {
    const l = due.filter((q) => q.n === n), on: [Mon, Trick][] = []; for (const m of W.ents) { if (!there(m)) continue; const q = l.filter((o) => within(m, o.m.x, o.m.y, r)).sort((a, c) => Math.hypot(a.m.x - m.x, a.m.y - m.y) - Math.hypot(c.m.x - m.x, c.m.y - m.y))[0]; if (q) on.push([m, q]); }
    for (const [m, q] of on) boonHit('dirtyTrick', m, spec(b, trickMult(n)), q.m.x, q.cast);
  }
  shake(Math.max(...due.map((q) => q.n)) - 1); sfx('vials');
}

// ---- 猎人
/** 连环, for the drawing (BACKLOG 305c): from the one trodden on to the one it sent, when (game time); how long it is seen, s. */
let links: { x0: number; y0: number; x1: number; y1: number; at: number }[] = [];
export const LINK_SEEN = 0.45;
export const linksNow = (): typeof links => (links = links.filter((q) => game.atime - q.at >= 0 && game.atime - q.at < LINK_SEEN));
/** 连环: `m` has trodden on `q` (logic/traps.ts). One another sent sends none on. */
export function boonLink(q: Trap, m: Mon): void {
  if (!boonOn('linkedTraps') || !isPrey(m) || !there(m)) return; const d = (o: Trap): number => Math.hypot(o.x - q.x, o.y - q.y), o = trapsNow().filter((a) => a !== q && armed(a)).sort((a, c) => d(a) - d(c))[0]; if (!o) return;
  boonTally('linkedTraps'); links.push({ x0: q.x, y0: q.y, x1: o.x, y1: o.y, at: game.atime }); leapAt(o, m, B('linkedTraps').fly);
}
/** The nearest within 散箭's reach of (`x`, `y`), nearest first. */
function round(x: number, y: number, not: Mon): Mon[] { const d = (m: Mon): number => Math.hypot(m.x - x, m.y - y); return W.ents.filter((m) => m !== not && there(m) && d(m) <= B('looseArrows').r * extraBig()).sort((a, c) => d(a) - d(c)); }
/** 散箭: `m` has just come to 0 HP by `key` (combat.ts, ways.ts): its arrows, and those a trap has this moment driven in it (扎深), one to each near by, over again from the nearest if there are more. */
export function boonFell(m: Mon, key: string): void {
  if (!boonOn('looseArrows') || !isPrey(m) || key === W.D.well.boons.looseArrows.name) return; const P = pinnedAt(m), n = arrowsIn(m).filter(Boolean).length + (P?.at === game.atime ? P.shot.filter(Boolean).length : 0), to = n ? round(m.x, m.y, m) : [], z = m.z + m.h * 0.55; if (!to.length) return;
  for (let i = 0; i < n; i++) { const o = to[i % to.length]; S.loose.push({ m: o, x: m.x, y: m.y, z, t: -Math.min(i * ROW, ROW_MOST), fly: Math.max(SHORT, Math.hypot(o.x - m.x, o.y - m.y) / B('looseArrows').speed), cast: W.hero?.cast ?? 0 }); }
  boonTally('looseArrows'); burst(m.x, m.y, z, 8, WOOD, 120, 0.35, 2); sfx('bow');
}
/** One step of an arrow; true: it is over. Whom it was for is down before it came: the next nearest to that one, or nobody. */
function flies(q: Loose, dt: number): boolean {
  if (!there(q.m)) { const o = round(q.m.x, q.m.y, q.m)[0]; if (!o) return true; q.m = o; } if ((q.t += dt) < q.fly - 1e-9) return false;
  if (statusOf(q.m) !== 'inv' && boonHit('looseArrows', q.m, spec(B('looseArrows')), q.x, q.cast)) { burst(q.m.x, q.m.y, q.m.z + q.m.h * 0.5, 3, STAR, 60, 0.18, 2); sfx('stick'); } return true;
}
/** Where it is now (the drawing). */
export function looseAt(q: Loose): { x: number; y: number } { const u = clamp(q.t / q.fly, 0, 1), y1 = q.m.y - q.m.z - q.m.h * 0.5, y0 = q.y - q.z; return { x: q.x + (q.m.x - q.x) * u, y: y0 + (y1 - y0) * u - Math.sin(Math.PI * u) * 10 }; }

/** Each step (game time; logic/flow.ts). */
export function boonKnifeTick(dt: number): void {
  const h = W.hero, now = game.atime; if (!h || h.dead) { resetBoonKnife(); return; }
  if (S.blooms.length) S.blooms = S.blooms.filter((q) => now - q.at < BLOOM_SEEN); if (S.sips.length) S.sips = S.sips.filter((q) => now - q.at < SIP_SEEN);
  if (S.passes.length) {
    for (const q of S.passes) { if (q.hit || now < q.at - 1e-9) continue; q.hit = true; q.at = there(q.m) ? now : -Infinity; if (there(q.m) && boonHit('slipPast', q.m, spec(B('slipPast')), q.m.x - q.face * 20, q.cast)) { boonTally('slipPast'); dust(q.m.x - q.face * (q.m.w / 2 + 10), q.m.y, 3); sfx('slip'); } }
    S.passes = S.passes.filter((q) => !q.hit || now - q.at < PASS_SEEN);
  }
  if (S.tricks.length) { trick(); S.tricks = S.tricks.filter((q) => !q.hit || now - q.at < TRICK_SEEN); }
  if (S.loose.length) S.loose = S.loose.filter((q) => !flies(q, dt));
}
