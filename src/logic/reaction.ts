// 元素师's 元素反应 (BACKLOG 252, SPEC M9 9., docs/CLASS.md 元素师): his spells leave marks on whom they strike (the ailments every hero
// knows: 灼烧 is fire's, 减速 and 冰冻 ice's, 感电 thunder's). One of his own 元素 skills striking somebody with another mark on uses both up:
// a reaction, 蒸汽, 冻裂 or 过载, which hands the mark that set it off on to those about, and so on from one to the next (连锁), each enemy once
// a cast. His 飞弹 carry the mark of his last 元素 skill; they only put it on. Another branch: nothing here does anything.
// The reactions of one cast run on a few a step, never all at once: fifty enemies in a heap are no jolt. Numbers: `react` in
// data/branches.json, `shock` in data/status.json.
import { game, save, sfx, W } from './state';
import { TXT } from './text';
import { addNum, shake } from './fx';
import { hitTarget } from './combat';
import { blast } from './blast';
import { mergedFrom, REACT_NUM } from './numMerge';
import { inEllipse } from './zones';
import { inert, STEP } from './consts';
import { statusOf } from './status';
import { afflict, delFx, has, settleBurn, slowLayers } from './afflict';
import { heroDot } from './damage';
import { fixedHit, pctHit } from './ways';
import { isSkillKey, skillSpec } from './branch';
import { rangeK } from './pace';
import { striking } from './machines';
import { branchTally } from './stats';
import { borrowed } from './orbs';
import { boonReact } from './boonMage';
import { allThree, chainK, pin, reactWide } from './elementGear';
import type { Ailment, ReactCore } from './data';
import type { Hero, Mon } from './types';

export const MARKS = ['fire', 'ice', 'thunder'] as const;
export type Mark = (typeof MARKS)[number];
export type React = 'steam' | 'shatter' | 'overload';
/** The ailment each mark is put on as. */
export const PUT: Record<Mark, Ailment> = { fire: 'burn', ice: 'slow', thunder: 'shock' };
const OF = (a: Mark, b: Mark): React => (a !== 'thunder' && b !== 'thunder' ? 'steam' : a !== 'fire' && b !== 'fire' ? 'shatter' : 'overload');

const HEARD = { steam: 'reactSteam', shatter: 'reactShatter', overload: 'reactOverload' } as const;

/** One that is to react: `trig` struck it, `other` was on it; struck dead by it (`dead`), it still goes off where it fell. */
interface Due { m: Mon; x: number; y: number; trig: Mark; other: Mark; frozen: boolean; dead: boolean; key: string; cast: number }
/** A mark on its way from one to the next, there at `T`. */
export interface Hop { m: Mon; x: number; y: number; z: number; mark: Mark; key: string; cast: number; t: number; T: number; /** the how manieth of its cast sent it (the drawing) */ n: number; /** 星火's (BACKLOG 269): it only goes on, setting nothing off; so many layers of 减速 */ calm?: number }
/** Hot steam on the floor, `t` s old, `n` of its ticks dealt. */
export interface Cloud { x: number; y: number; r: number; ry: number; t: number; n: number; time: number; /** 三色 3 件: so much harder */ k: number }
/** A reaction gone off (the drawing). */
export interface Pop { k: React; x: number; y: number; h: number; r: number; t: number; seed: number; /** the how manieth of its cast */ n: number }
/** One cast: who has reacted, to whom a mark was handed, how many reactions. */
interface Cast { id: number; done: Set<Mon>; sent: Set<Mon>; n: number }

const S = { dye: null as Mark | null, dyedAt: -Infinity, due: [] as Due[], hops: [] as Hop[], clouds: [] as Cloud[], pops: [] as Pop[], casts: [] as Cast[] };
/** How many casts are remembered: a slow 火球 lands after the ones that followed it. */
const KEPT = 12;
/** How long a reaction is drawn, s. */
export const POP = 0.5;
/** A new run, 一键复位, another branch or class: nothing on its way, no colour. */
export function resetReact(): void { Object.assign(S, { dye: null, dyedAt: -Infinity, due: [], hops: [], clouds: [], pops: [], casts: [] }); }
/** A new room: what was on the floor of the last one stays there. */
export function reactLeaves(): void { Object.assign(S, { due: [], hops: [], clouds: [], pops: [] }); }
export const cloudsNow = (): readonly Cloud[] => S.clouds;
export const hopsNow = (): readonly Hop[] => S.hops;
export const popsNow = (): readonly Pop[] => S.pops;

/** The numbers of 元素反应; null for anybody but an 元素师. */
export const reactCore = (): ReactCore | null => (save.branch ? W.D.branches[save.branch]?.core?.react ?? null : null);
/** The mark skill `k` leaves. */
export const markOf = (k: string): Mark | null => (isSkillKey(k) ? skillSpec(k)?.mark ?? null : null);
/** What his 飞弹 carry now (null: nothing yet), and since when; null for any other branch. */
export const dyeNow = (): { mark: Mark | null; since: number } | null => (reactCore() ? { mark: S.dye, since: game.atime - S.dyedAt } : null);
/** An 元素 skill `k` of his goes out: the 飞弹 take its colour. */
export function dye(k: string): void { const m = reactCore() && markOf(k); if (m) { S.dye = m; S.dyedAt = game.atime; } }

/** Has `e` mark `k` on, whoever put it there? */
export const marked = (e: Mon, k: Mark): boolean => (k === 'ice' ? has(e, 'slow') || has(e, 'freeze') : has(e, PUT[k]));
export const marksOn = (e: Mon): Mark[] => MARKS.filter((k) => marked(e, k));
/** The other mark `trig` uses up: the one with the least time left. */
function pairOf(e: Mon, trig: Mark): Mark | null {
  const left = (k: Mark): number => Math.max(...(k === 'ice' ? ['slow', 'freeze'] as const : [PUT[k]]).map((a) => { const f = e.fx?.[a]; return f ? f.time - f.age : -1; }));
  return marksOn(e).filter((k) => k !== trig).sort((a, b) => left(a) - left(b))[0] ?? null;
}
function castOf(id: number): Cast {
  let c = S.casts.find((q) => q.id === id); if (!c) { c = { id, done: new Set(), sent: new Set(), n: 0 }; S.casts.push(c); if (S.casts.length > KEPT) S.casts.shift(); } return c;
}
function queue(m: Mon, trig: Mark, key: string, cast: number, dead: boolean, other = pairOf(m, trig)): void {
  const c = castOf(cast); if (!other || c.done.has(m)) return;
  c.done.add(m); S.due.push({ m, x: m.x, y: m.y, trig, other, frozen: has(m, 'freeze'), dead, key, cast });
}
/** Mark `mark` goes on `e`; a 飞弹 (`one`) never adds a second layer of 减速, it only keeps the last one on. */
function put(e: Mon, mark: Mark, key: string, one: boolean): void {
  if (!marked(e, mark)) branchTally.primes++;
  if (mark === 'ice' && has(e, 'freeze')) return;
  if (mark === 'ice' && one && slowLayers(e) > 0) { const f = e.fx!.slow!; f.layers!.pop(); f.time = Math.max(0, ...f.layers!); }
  afflict(e, PUT[mark], key);
}
/** 三相 (BACKLOG 266): the blow brings the other two marks as well: one of them reacts with its own (with what was on `m` first), the one left over stays on. */
function threeMarks(m: Mon, trig: Mark, key: string, cast: number, dead: boolean): void {
  if (castOf(cast).done.has(m) || inert(m.kind)) return; const rest = MARKS.filter((k) => k !== trig), other = pairOf(m, trig) ?? rest[0];
  if (!dead) for (const k of rest) if (!marked(m, k)) put(m, k, key, false);
  queue(m, trig, key, cast, dead, other);
}
/** The mark a blow brings itself (BACKLOG 262), and the cast its reactions count under. */
export interface OwnMark { k: Mark; id: number }
/** The hero's blow `key` of cast `cast` landed on `m` (combat.hitTarget; its own ailment is on already, unless it `dead`): one of his 元素 skills sets off what is on it. */
export function markHit(m: Mon, key: string, cast: number, dead: boolean, own?: OwnMark): void {
  if (!reactCore()) return; if (own) { queue(m, own.k, key, own.id, dead); return; } // 元素轮转 (BACKLOG 262): an orb, a wave of 元素天灾, a 大飞弹
  const trig = markOf(key); if (trig) { if (skillSpec(key)?.school === save.branch) (allThree(cast) ? threeMarks : queue)(m, trig, key, cast, dead); return; }
}
/**
 * 元素轮转 (BACKLOG 262): a blow of a skill that is no 元素 skill, in the colour of his 飞弹: it sets off what was on `m` before it (so this runs before the blow's own ailment goes on) and
 * leaves that colour. Each strike of a 精灵 is a cast of its own, or it would set each enemy off once in all its stay.
 */
export function lentHit(m: Mon, key: string, cast: number, dead: boolean): void {
  const lent = reactCore() && !inert(m.kind) ? borrowed(key) : null; if (!lent) return;
  queue(m, lent, key, isSkillKey(key) && skillSpec(key)?.spirit ? -2e9 - Math.round(game.atime / STEP) : cast, dead); if (!dead) put(m, lent, key, true);
}
/** A 飞弹 carrying `mark` struck `m`: it only marks. */
export function boltMark(m: Mon, mark: Mark | null | undefined, key: string): void { if (mark && reactCore() && !m.dead && !inert(m.kind)) put(m, mark, key, true); }

/** 感电: the hero's own blow `key` takes a share of what `m` has left as well, each `gap` s at most. */
export function shockHit(m: Mon, key: string): void {
  const f = m.fx?.shock, C = W.D.status.shock; if (!f || game.atime - (f.last ?? -Infinity) < C.gap - 1e-9) return;
  f.last = game.atime; pctHit(m, C.pct * f.pow, key); sfx('zap');
}

/** Those within `r` px of (x, y) on the floor (their bodies' width counts), who can be struck. */
function about(x: number, y: number, r: number, ry: number, skip?: Mon): Mon[] {
  const z = { x, y, rx: r, ry };
  return W.ents.filter((m) => m !== skip && !m.dead && !m.remove && m.state !== 'spawn' && statusOf(m) !== 'inv' && inEllipse(z, x + Math.sign(m.x - x) * Math.max(0, Math.abs(m.x - x) - m.w / 2), m.y));
}
/** One goes off. */
function goOff(h: Hero, C: ReactCore, d: Due): void {
  const m = d.m, k = OF(d.trig, d.other), c = castOf(d.cast); if (!d.dead && !m.dead && !marked(m, d.other)) { c.done.delete(m); return; } // another cast has used it up while this one waited its turn
  const n = ++c.n, big = rangeK(d.key) * reactWide(), ck = chainK(n), name = TXT.react[k]; branchTally.reacts[k]++; boonReact(k); if (n === 2) branchTally.chains++;
  if (!m.dead) { // both marks are used up; what the fire had left is paid at once
    for (const q of d.trig === 'fire' ? [d.other, d.trig] : [d.trig, d.other]) /* fire last: whoever falls to it has nothing left to hand on (星火) */ { if (q === 'fire') settleBurn(m); else if (q === 'ice') { delFx(m, 'slow'); delFx(m, 'freeze'); } else delFx(m, 'shock'); }
  }
  const x = m.dead ? d.x : m.x, y = m.dead ? d.y : m.y, still = n > 1 ? { stop: 0 } : {}; // one hit-stop a cast, not one for each of the row
  const hit = (e: Mon, s: Parameters<typeof hitTarget>[2]): void => { mergedFrom(REACT_NUM, () => striking(() => hitTarget(h, e, s, x, name, d.cast))); };
  let r: number;
  if (k === 'steam') { r = C.steam.r * big; S.clouds.push({ x, y, r, ry: r * C.yScale, t: 0, n: 0, time: C.steam.time, k: ck }); }
  else if (k === 'shatter') {
    const T = C.shatter; r = T.r * big;
    if (!m.dead) hit(m, { ...T.own, mult: T.own.mult! * (d.frozen ? T.frozen : 1) * ck, ...still });
    for (const e of about(x, y, r, r * C.yScale, m)) hit(e, { ...T.near, mult: T.near.mult! * ck, stop: 0 });
  } else { r = C.overload.r * big; mergedFrom(REACT_NUM, () => striking(() => blast({ x, y }, { ...C.overload, mult: C.overload.mult! * ck, ...still }, { big, src: name, cast: d.cast, own: false }))); shake(n > 1 ? 2 : 5); }
  if (!m.dead) pin(m); // 避雷针 (BACKLOG 266)
  S.pops.push({ k, x, y, h: m.h, r, t: 0, seed: (Math.round(x * 7 + y * 13) + n) % 97, n });
  const heard = HEARD[k]; sfx(heard, { step: Math.min(n, W.D.sfx.sounds[heard].scale!.length) - 1 }); if (n > 1) addNum({ x: x + 14, y, z: 14, h: m.h }, '×' + n, 'chain');
  // on to those about: each is handed one a cast
  const reach = C.throw * big, w = C.hop;
  for (const e of about(x, y, reach, reach * C.yScale, m)) if (!c.sent.has(e) && !inert(e.kind)) { c.sent.add(e); S.hops.push({ m: e, x, y, z: m.h * 0.5, mark: d.trig, key: d.key, cast: d.cast, n, t: 0, T: w * (0.6 + 0.8 * Math.min(1, Math.abs(e.x - x) / reach)) }); }
}

/** 星火 (BACKLOG 269): each mark on `m`, who falls, goes on to everybody within `r` px, 减速 in `slow` layers. False: none on it, or nobody there. */
export function handOn(m: Mon, r: number, slow: number): boolean {
  const C = reactCore(); if (!C || inert(m.kind)) return false; let any = false;
  for (const mark of marksOn(m)) {
    const f = m.fx!, key = (mark === 'ice' ? f.slow ?? f.freeze : f[PUT[mark]])!.src;
    for (const e of about(m.x, m.y, r, r * C.yScale, m)) if (!inert(e.kind) && !S.hops.some((q) => q.calm && q.m === e && q.mark === mark)) { any = true; S.hops.push({ m: e, x: m.x, y: m.y, z: m.z + m.h * 0.5, mark, key, cast: -1, n: 1, t: 0, T: C.hop, calm: slow }); }
  }
  return any;
}

const keep = (m: typeof game.focus): void => { if (m && !m.dead) game.focus = m; };
/** Each step (game time; logic/hero.ts): marks arrive, a few reactions go off, the steam burns. */
export function reactTick(h: Hero, dt: number): void {
  const C = reactCore(); if (!C) return;
  for (const p of S.pops) p.t += dt; if (S.pops.length) S.pops = S.pops.filter((p) => p.t < POP);
  for (const q of S.hops) { q.t += dt; if (q.t < q.T || q.m.dead || q.m.remove) continue; if (statusOf(q.m) === 'inv') continue; put(q.m, q.mark, q.key, false); if (q.calm) { if (q.mark === 'ice') for (let i = 1; i < q.calm; i++) put(q.m, 'ice', q.key, false); } else queue(q.m, q.mark, q.key, q.cast, false); }
  if (S.hops.length) S.hops = S.hops.filter((q) => q.t < q.T && !q.m.dead && !q.m.remove);
  const seen = game.focus; // the HP bar stays with whom the hero fights
  for (const d of S.due.splice(0, C.each)) if (!d.m.remove || d.dead) goOff(h, C, d);
  if (!S.clouds.length) { keep(seen); return; }
  const due = new Map<Mon, number>(); // several clouds on one: one number
  for (const c of S.clouds) { c.t += dt; if (c.t < (c.n + 1) * C.steam.every - 1e-9) continue; c.n++; for (const e of about(c.x, c.y, c.r, c.ry)) if (!inert(e.kind) && e.z < C.steam.top) due.set(e, (due.get(e) ?? 0) + c.k); }
  for (const [e, n] of due) fixedHit(e, Math.round(heroDot(e, C.steam.mult, TXT.react.steam) * n) /* n: 三色 3 件 makes it no whole number */, 'dot', TXT.react.steam, 'burn');
  S.clouds = S.clouds.filter((c) => c.t < c.time - 1e-9); keep(seen);
}
