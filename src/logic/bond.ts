// 召唤师 (BACKLOG 253, SPEC M9 9., docs/CLASS.md 召唤师). 立约: the 精灵 he calls stay, each holding a share of his MP; no room for another, the first come
// gives its place up. 共鸣: those of one kind hang on a line that begins in his hand; whoever is on it keeps taking small blows, twice as hard where it
// sweeps over them. 替身: he and one of them change places, the line between them drawn tight. The 精灵 themselves: logic/spirits.ts. 共鸣爆发 (BACKLOG 260): all the lines go off at once and are gone for a moment. Another
// branch: they stay a while, hold nothing, no line. Numbers: `bond` in data/branches.json, `hold` and `trade` in data/skills.json.
import { game, save, sfx, W } from './state';
import { STEP } from './consts';
import { clamp } from './util';
import { burst, dbgPush, shake } from './fx';
import { breakable, hitTarget, lastHit } from './combat';
import { mergedFrom } from './numMerge';
import { strikeSpots } from './choice';
import { strikable } from './props';
import { bigOf } from './pace';
import { roomX } from './physics';
import { foe, lastStruck, striking } from './machines';
import { spiritFalls, spiritsAgain, spiritsOut, type Spirit } from './spirits';
import { branchTally, fighting } from './stats';
import type { BondCore, HitSpec, MoveSpec } from './data';
import type { Hero, Mon } from './types';

const LEAF = '#3fcf6e', GOLD = '#ffd36b';
type Pt = { x: number; y: number };

/** The numbers of 共鸣; null for anybody but a 召唤师. */
export const bondCore = (): BondCore | null => (save.branch ? W.D.branches[save.branch]?.core?.bond ?? null : null);
/** What the line's damage is counted under. */
export const bondName = (): string => W.D.branches.summon.passives[1];
/** A blow of a 精灵 or of a line, by its key: on a boss it is no more than its number, or a pack of them would never let it begin a move. */
export const bySpirit = (key: string): boolean => !!W.D.skills[key]?.spirit || (key === bondName() && !!bondCore());
/** Those who have a bond with him, the first come first; those of skill `k`. */
export const bonded = (): Spirit[] => spiritsOut().filter((q) => q.bound);
export const bondOf = (k: string): Spirit[] => spiritsOut().filter((q) => q.bound && q.src === k);
/** The share of his MP they hold. */
export const heldShare = (): number => Math.min(1, spiritsOut().reduce((n, q) => n + (q.bound ? q.M.hold : 0), 0));
/** The most MP the hero can have now: all of it but what the 精灵 hold. */
export const mpCap = (h: Hero): number => { const s = heldShare(); return s ? Math.round(h.maxMp * (1 - s)) : h.maxMp; };
/** Whether another that holds `hold` finds no room. */
export const crowded = (hold: number): boolean => heldShare() + hold > 1 + 1e-9;
/** Who gives its place up when the next one is called; null: there is room. */
export const nextOut = (): Spirit | null => (crowded(W.D.skills.salamander.spirit!.hold) ? bonded().find((q) => q.M.hold > 0) ?? null : null);

/** `next`: when each may be struck again by the line of a kind; `was`: where those on the lines were a step ago; `n`: how many are on the line striking now. */
const S = { next: new Map<string, WeakMap<Mon, number>>(), was: new WeakMap<object, Pt>(), n: 0, trade: { cast: -1, q: null as Spirit | null, x0: 0, y0: 0, x1: 0, y1: 0, at: -Infinity, done: true }, /** 共鸣爆发: when they went off, until when they are gone, where they were (the drawing) */ snap: { at: -Infinity, until: -Infinity, ways: [] as Pt[][] } };
/** A new run, 一键复位, another branch or class. */
export function resetBond(): void { S.next.clear(); S.was = new WeakMap(); S.n = 0; Object.assign(S.trade, { cast: -1, q: null, at: -Infinity, done: true }); Object.assign(S.snap, { at: -Infinity, until: -Infinity, ways: [] }); }
/** Everybody stands somewhere else at once (a new room): that is no sweep. */
export function bondMoved(): void { S.was = new WeakMap(); S.trade.at = -Infinity; S.snap.ways = []; }

/** 共鸣, "deal more" (logic/damage.ts): for the 精灵 of skill `key`, and for the line striking now, by how many of the kind there are after the first. */
export function bondUp(key: string | null | undefined): number {
  const C = key ? bondCore() : null; if (!C) return 0; const n = key === bondName() ? S.n : bondOf(key!).length; return n > 1 ? (n - 1) * C.up : 0;
}

/** One line: the hero, then the 精灵 of the kind, the nearest first. `half`: px it reaches to either side; `len`: px in all. */
export interface Line { kind: string; on: (Hero | Spirit)[]; n: number; half: number; len: number; slack: boolean; lit: boolean; /** gone for now (共鸣爆发) */ cut: boolean }
export function linesNow(): Line[] {
  const C = bondCore(), h = W.hero; if (!C || !h || h.dead) return []; const all = bonded(); if (!all.length) return [];
  const lit = game.atime - lastStruck().at <= W.D.moves.mage.spirits.active, far = (q: Pt): number => Math.hypot(q.x - h.x, q.y - h.y);
  return [...new Set(all.map((q) => q.src))].map((kind) => {
    const on = [h, ...all.filter((q) => q.src === kind).sort((a, b) => far(a) - far(b))], n = on.length - 1; let len = 0; for (let i = 1; i <= n; i++) len += Math.hypot(on[i].x - on[i - 1].x, on[i].y - on[i - 1].y);
    return { kind, on, n, half: C.half + (n - 1) * C.more, len, slack: len > C.far, lit, cut: game.atime < S.snap.until - 1e-9 };
  });
}
/** How far (x, y) is from the way from `a` to `b`, and how far along it the nearest point is (0 to 1); the depth of the room counts × 1 / `ys`. */
function off(a: Pt, b: Pt, m: Pt, ys: number): { d: number; u: number } {
  const dx = b.x - a.x, dy = (b.y - a.y) / ys, mx = m.x - a.x, my = (m.y - a.y) / ys, l = dx * dx + dy * dy, u = l ? clamp((mx * dx + my * dy) / l, 0, 1) : 0; return { d: Math.hypot(mx - dx * u, my - dy * u), u };
}
/** How fast the line goes sideways at `u` between `a` and `b`, px/s, who were at `a0` and `b0` a step ago. */
function sideways(a: Pt, b: Pt, a0: Pt, b0: Pt, u: number, ys: number, dt: number): number {
  const dx = b.x - a.x, dy = (b.y - a.y) / ys, l = Math.hypot(dx, dy); if (l < 1) return 0;
  const vx = (a.x - a0.x) * (1 - u) + (b.x - b0.x) * u, vy = ((a.y - a0.y) * (1 - u) + (b.y - b0.y) * u) / ys; return Math.abs(vx * dy - vy * dx) / l / dt;
}
/** The furthest an end goes between two looks at who is on the line, px: a 闪现 passes nobody by. */
const LOOK = 12;

/** Each step (game time; logic/hero.ts): every line that is lit strikes whoever is on it. */
export function bondTick(h: Hero, dt: number): void {
  const C = bondCore(); if (!C || dt <= 0) return; const all = bonded(); if (!all.length) return;
  if (fighting()) { branchTally.spiritT += all.length * dt; branchTally.heldT += heldShare() * dt; }
  if (S.snap.until > -Infinity && game.atime >= S.snap.until - 1e-9) { S.snap.until = -Infinity; sfx('chordBack'); }
  const at = (q: Pt): Pt => S.was.get(q) ?? q, runs = Math.hypot(h.x - at(h).x, (h.y - at(h).y) / C.yScale) / dt > C.fast /* he is on the move: standing still, the line only lies there, however the 精灵 leap about */, seen = game.focus, name = bondName(); let swept = 0;
  if (!trading(h)) for (const L of linesNow()) {
    if (!L.lit || L.slack || L.cut) continue; const next = S.next.get(L.kind) ?? new WeakMap<Mon, number>(); S.next.set(L.kind, next); S.n = L.n;
    const go = Math.max(...L.on.map((q) => Math.hypot(q.x - at(q).x, q.y - at(q).y))), looks = Math.max(1, Math.ceil(go / LOOK));
    for (const m of W.ents) {
      if (!foe(m) || m.z >= C.top || (next.get(m) ?? -Infinity) > game.atime + 1e-9) continue;
      let on = false, by: Spirit | null = null; // on it at all; the 精灵 at the end of the piece that sweeps
      for (let i = 1; i < L.on.length && !by; i++) {
        const a = L.on[i - 1], b = L.on[i], a0 = at(a), b0 = at(b);
        for (let k = 1; k <= looks; k++) {
          const q = k / looks, o = off({ x: a0.x + (a.x - a0.x) * q, y: a0.y + (a.y - a0.y) * q }, { x: b0.x + (b.x - b0.x) * q, y: b0.y + (b.y - b0.y) * q }, m, C.yScale); if (o.d > L.half + m.w / 2) continue;
          on = true; if (runs && sideways(a, b, a0, b0, o.u, C.yScale, dt) > C.fast) by = b as Spirit; break;
        }
      }
      if (!on) continue; next.set(m, game.atime + C.every); const kb = m.kb;
      striking(() => mergedFrom(name, () => hitTarget(h, m, by ? { ...C.hit, mult: C.hit.mult! * C.sweep } : { ...C.hit, light: true }, h.x, name, h.cast))); m.kb = kb;
      branchTally.lineHits++; branchTally.lineDmg += lastHit.dmg; if (by) { for (const q of L.on.slice(1, L.on.indexOf(by) + 1) as Spirit[]) q.swept = game.atime; /* seen from his hand on */ branchTally.sweepHits++; swept++; burst(m.x, m.y, m.z + 16, 3, LEAF, 90, 0.25, 2); } else burst(m.x, m.y, m.z + 14, 3, LEAF, 60, 0.28, 2); // where it touches: a few sparks, no blade
    }
  }
  S.n = 0; if (swept) sfx('pluck', { step: Math.min(4, swept - 1) }); if (seen && !seen.dead) game.focus = seen; // the HP bar stays with whom he fights
  for (const q of [h, ...all]) S.was.set(q, { x: q.x, y: q.y });
}

/** The hero is on his way along the line. */
export const trading = (h: Hero): boolean => h.state === 'move' && !!h.move?.trade && S.trade.cast === h.cast && !S.trade.done;
/** `q` waits for him to come: it goes nowhere meanwhile. */
export const tradedWith = (q: Spirit): boolean => S.trade.q === q && !!W.hero && trading(W.hero);
/** The way he went last, where he is on it and when the line was drawn tight (the drawing); null: none. */
export const tradeNow = (): Readonly<typeof S.trade> | null => (S.trade.cast < 0 ? null : S.trade);
/** Whom 替身 changes places with: the farthest on the side he faces; nobody there, the nearest. */
export function partner(h: Hero): Spirit | null {
  const far = (q: Spirit): number => Math.hypot(q.x - h.x, q.y - h.y), all = [...spiritsOut()].sort((a, b) => far(a) - far(b)); return all.filter((q) => (q.x - h.x) * h.face > 0).at(-1) ?? all[0] ?? null;
}
/** Each step of 替身: he is pulled along the line, there at `t`; the 精灵 stands where he was, and whoever is on the way between takes the blow. */
export function tradeMove(e: Hero, d: MoveSpec, t: number): void {
  const K = d.trade; if (!K) return; const T = S.trade;
  if (T.cast !== e.cast) { const q = partner(e); if (!q) return; Object.assign(T, { cast: e.cast, q, x0: e.x, y0: e.y, x1: roomX(q.x), y1: q.y, at: -Infinity, done: false }); q.act = null; q.z = 0; }
  if (T.done || !T.q) return; e.vx = 0; e.vy = 0;
  const u = clamp((t - K.from) / (K.t - K.from), 0, 1); e.x = T.x0 + (T.x1 - T.x0) * u; e.y = T.y0 + (T.y1 - T.y0) * u; if (t < K.t) return;
  const q = T.q, a = { x: T.x0, y: T.y0 }, b = { x: T.x1, y: T.y1 }, half = K.half * bigOf(e), ys = W.D.branches.summon.core!.bond!.yScale, key = e.mkey ?? 'other', on = (m: Pt & { w: number }): boolean => off(a, b, m, ys).d <= half + m.w / 2;
  Object.assign(q, { ...a, rest: false, prints: [] }); spiritFalls(q, e.cast); T.done = true; T.at = game.atime; branchTally.trades++; S.was = new WeakMap();
  dbgPush(Math.min(a.x, b.x) - half, Math.max(a.x, b.x) + half, (a.y + b.y) / 2, Math.abs(a.y - b.y) / 2 + half * ys, 0, K.top, 0, 0.12);
  const met = W.ents.filter((o) => !o.dead && !o.remove && o.state !== 'spawn' && strikable(o) && o.z < K.top && on(o)); if (met.some((o) => (o.x - a.x) * (o.x - b.x) < 0)) e.face = a.x > b.x ? 1 : -1; // he comes out facing whom he went through (BACKLOG 258)
  // whoever can be broken off first: the one stop and the 重击 are the same for all
  let n = 0; for (const m of met.sort((o, p) => Number(breakable(p)) - Number(breakable(o)))) { hitTarget(e, m, n++ ? { ...K, stop: 0 } : K, a.x, key, e.cast); burst(m.x, m.y, m.z + m.h * 0.5, 8, LEAF, 130, 0.35, 3); }
  strikeSpots((s) => on(s), { heavy: K.heavy, cast: e.cast, key }); burst(b.x, b.y, 16, 6, LEAF, 70, 0.4, 2); burst(a.x, a.y, 10, 6, GOLD, 60, 0.4, 2); shake(n ? 4 : 2); sfx('trade');
}
// ---- 共鸣爆发
/** How they went off last, for the drawing. */
export const snapNow = (): Readonly<typeof S.snap> => S.snap;
/** The lines `m` is on where all stand now (the slack ones strike nobody); × `big` as wide. */
export const linesOver = (m: Pt & { w: number }, big = 1): number => {
  const ys = bondCore()?.yScale ?? 1; return linesNow().filter((L) => !L.slack && !L.cut && L.on.some((q, i) => i > 0 && off(L.on[i - 1], q, m, ys).d <= L.half * big + m.w / 2)).length;
};
/** Each step of 共鸣爆发: at `t` every line goes off, dark or not; each enemy once, harder for each further line over it; every 精灵 strikes again; then the lines are gone for `off` s. */
export function chordMove(e: Hero, d: MoveSpec, t: number): void {
  const K = d.chord; if (!K || t < K.t || e.hitDone.has(-1)) return; e.hitDone.add(-1); const big = bigOf(e), key = e.mkey ?? 'other', all = linesNow(), { more, again, wait, off: gone, t: _t, top, ...hit } = K;
  const met = W.ents.filter((o) => !o.dead && !o.remove && o.state !== 'spawn' && strikable(o) && o.z < top).map((m) => ({ m, n: linesOver(m, big) })).filter((q) => q.n > 0).sort((a, b) => Number(breakable(b.m)) - Number(breakable(a.m)));
  met.forEach(({ m, n }, i) => { const h: HitSpec = { ...hit, mult: hit.mult! + more * (n - 1), ...(i ? { stop: 0 } : {}) }; hitTarget(e, m, h, e.x, key, e.cast); burst(m.x, m.y, m.z + m.h * 0.5, 8 + n * 2, LEAF, 140, 0.35, 3); });
  strikeSpots((s) => linesOver(s, big) > 0, { heavy: K.heavy, cast: e.cast, key }); for (const L of all) if (!L.slack) for (let i = 1; i < L.on.length; i++) { const a = L.on[i - 1], b = L.on[i]; dbgPush(Math.min(a.x, b.x), Math.max(a.x, b.x), (a.y + b.y) / 2, Math.abs(a.y - b.y) / 2 + L.half * big * bondCore()!.yScale, 0, top, 0, 0.12); }
  Object.assign(S.snap, { at: game.atime, until: game.atime + gone, ways: all.filter((L) => !L.slack).map((L) => L.on.map((q) => ({ x: q.x, y: q.y }))) }); spiritsAgain(again, wait); shake(met.length ? 5 : 3); sfx('chord');
}
/** How long the line is seen drawn tight, s (the drawing). */
export const TIGHT = 0.12 + STEP;
