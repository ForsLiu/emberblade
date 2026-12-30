// 毒牙's own gear (BACKLOG 301, SPEC M10 刺客的套装和史诗, docs/CLASS.md 毒牙 专属装备):
// - 蛇医 (烟雾弹): 2 件 its cooldown (logic/sets.ts skillCd); 3 件 every layer of poison stays longer (logic/venom.ts coatTicks); 5 件 where it goes off a bog lies: layer after layer on whoever stands in it, and a
//   引爆 blows up every one there is, once for each enemy however many of them it stands in.
// - 五味 (引爆): 2 件 more of what was still to come is dealt; 3 件 whoever had all five gets all five anew, the same one every `gap` s at most.
// - 蝎尾: every `every`th blow of the 普攻 that lands, whoever it lands on, puts on one of the five that one has not got, in 毒巢's order.
// - 药罐子: off everybody a 引爆 strikes a pearl for each 异常 of its own, each to somebody else near by, or to the floor. 跟出来的伤害; what a pearl puts on is `handed` (as in 毒巢): never handed on, never made a pearl of again.
// Nothing here ever sets off a 引爆, so none of it can go round in a circle. Numbers: data/sets.json, data/epics.json.
import { game, sfx, W } from './state';
import { inert } from './consts';
import { dbgPush, shake } from './fx';
import { afflict } from './afflict';
import { hitTarget } from './combat';
import { extraHit } from './extraHit';
import { isAttack } from './pace';
import { epicName, setBonus } from './sets';
import { recordEpicFx, recordSetFx } from './stats';
import { statusOf } from './status';
import { coat, layer, SORTS, sortsOn, type Sort } from './venom';
import { inEllipse } from './zones';
import type { Bog, MedicineJar, Relapse, Scorpion } from './data';
import type { Hero, Mon } from './types';

const doctor = (): { layer?: number; bog?: Bog } => setBonus('snakeDoctor'), flavors = (): { settle?: number; relapse?: Relapse } => setBonus('fiveFlavors');
/** How long a layer of poison stays, `time` s without the set. */
export const layerTime = (time: number): number => doctor().layer ?? time;
/** 蛇医 3 件 (the drawing). */
export const lingers = (): boolean => doctor().layer !== undefined;
/** How much of what was still to come a 引爆 deals, `more` without the set. */
export const settleMore = (more: number): number => flavors().settle ?? more;
/** 五味 2 件 (the drawing). */
export const flavored = (): boolean => flavors().settle !== undefined;
const tail = (): Scorpion | null => (epicName('scorpion') ? (W.D.epics.scorpion as Scorpion) : null), jar = (): MedicineJar | null => (epicName('medicineJar') ? (W.D.epics.medicineJar as MedicineJar) : null);

/** A bog on the floor, `t` s old, `n` times it has left its layers. */
export interface Mire { K: Bog; x: number; y: number; r: number; ry: number; top: number; t: number; n: number }
/** A pearl on its way to `m`, or to nobody: down on the floor at (`x1`, `y1`); `t` s since it set off. */
export interface Pearl { m: Mon | null; s: Sort; x: number; y: number; z: number; x1: number; y1: number; t: number; fly: number; cast: number }
/** The last blow of 蝎尾's that hung something on `m` (the drawing): which one, which way it went, when. */
export interface Sting { m: Mon; s: Sort; face: number; at: number }
/** How long a bog is seen as it blows up, a sting after it, the petals coming back one by one (s). */
export const HEAVE = 0.4, STING_SEEN = 0.25, PETAL = 0.09;
const S = {
  bogs: [] as Mire[], burst: [] as { x: number; y: number; r: number; ry: number; at: number }[], pearls: [] as Pearl[], stings: [] as Sting[], /** 五味 3 件: when it last did on whom */ again: new WeakMap<Mon, number>(),
  /** 蝎尾: which blow the last was, of `every`; that blow: whose cast, when, on whom */ blow: { n: 0, cast: -1, at: -1, met: new Set<Mon>() },
};
/** A new run, another room, another class or branch: none of it. */
export function resetVenomGear(): void { S.bogs = []; S.burst = []; S.pearls = []; S.stings = []; S.again = new WeakMap(); S.blow = { n: 0, cast: -1, at: -1, met: new Set() }; }
export const bogsNow = (): readonly Mire[] => S.bogs;
export const heaves = (): readonly { x: number; y: number; r: number; ry: number; at: number }[] => S.burst;
export const pearlsNow = (): readonly Pearl[] => S.pearls;
export const stingsNow = (): readonly Sting[] => S.stings;

const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);

// ---- 毒沼
/** A 烟雾弹 has gone off at `at`, `big` × its size (logic/smoke.ts). */
export function layBog(at: { x: number; y: number }, big: number): void { const K = doctor().bog; if (!K) return; const r = K.r * big; S.bogs.push({ K, x: at.x, y: at.y, r, ry: r * K.yScale, top: K.top * big, t: 0, n: 0 }); recordSetFx('snakeDoctor', 5); }
const over = (q: Mire, m: Mon): boolean => inEllipse({ x: q.x, y: q.y, rx: q.r + m.w / 2, ry: q.ry }, m.x, m.y);
/** The bogs a 引爆 takes off the floor as it goes off: how hard they strike `m`, 0 where it stands in none. */
export interface Off { hit: Bog['hit']; under(m: Mon): number; at(m: Mon): number }
export function bogsOff(): Off | null {
  const l = S.bogs; if (!l.length) return null; S.bogs = []; for (const q of l) { S.burst.push({ x: q.x, y: q.y, r: q.r, ry: q.ry, at: game.atime }); dbgPush(q.x - q.r, q.x + q.r, q.y, q.ry, 0, q.top, 0, 0.25); }
  const on = (m: Mon): Mire | undefined => l.find((q) => m.z < q.top && over(q, m)), hit = l[0].K.hit; return { hit, under: (m) => (on(m) ? hit.mult : 0), at: (m) => on(m)?.x ?? m.x };
}
/** … on everybody in one of them whom the 引爆 itself has not struck (`met`). */
export function bogsStrike(o: Off | null, met: ReadonlySet<Mon>, key: string, cast: number, more: number): void {
  const h = W.hero; if (!o || !h) return; shake(4); sfx('acid');
  for (const m of [...W.ents]) if (there(m) && !met.has(m) && o.under(m)) hitTarget(h, m, { ...o.hit, mult: o.hit.mult * more }, o.at(m), key, cast);
}
/** Worth a 烟雾弹 to a bot: somebody near him and no bog there that lasts a while yet. */
export function bogBid(h: Hero, foes: readonly Mon[]): boolean {
  const K = doctor().bog; return !!K && foes.some((m) => Math.abs(m.x - h.x) - m.w / 2 <= K.bot.near && Math.abs(m.y - h.y) <= K.r * K.yScale && !S.bogs.some((q) => q.K.time - q.t > K.bot.left && over(q, m)));
}

// ---- 五味 3 件
/** A 引爆 (`key`) has struck `m`, who had all five on: all of them anew. */
export function relapses(m: Mon, key: string): void {
  const R = flavors().relapse; if (!R || !there(m) || game.atime - (S.again.get(m) ?? -Infinity) < R.gap - 1e-9) return; S.again.set(m, game.atime);
  for (const s of SORTS) if (s === 'poison') coat(m, R.coat, key); else afflict(m, s, key); recordSetFx('fiveFlavors', 3);
}
/** Of the sorts on `m`, those its flower shows now: they come back one after another. */
export function petals(m: Mon, on: Sort[]): Sort[] { const at = S.again.get(m), t = at === undefined ? Infinity : game.atime - at; return t < PETAL * SORTS.length ? on.filter((s) => SORTS.indexOf(s) < Math.floor(t / PETAL)) : on; }

// ---- 蝎尾
/** A blow of the hero's hand, move `key`, has landed on `m` (combat.hitTarget). One blow is one, however many it strikes; the count is his, not theirs: it goes on whoever the next one lands on. */
export function tailCounts(m: Mon, key: string, cast: number): void {
  const T = tail(), B = S.blow; if (!T || !isAttack(key) || inert(m.kind)) return;
  if (B.cast !== cast || B.at !== game.atime || B.met.has(m)) { Object.assign(B, { n: (B.n % T.every) + 1, cast, at: game.atime }); B.met.clear(); } B.met.add(m);
}
/** … and left its own on it: the `every`th hangs what is still lacking. */
export function tailHangs(m: Mon, key: string): void {
  const T = tail(); if (!T || !isAttack(key) || S.blow.n < T.every || !S.blow.met.has(m) || !there(m)) return; const on = sortsOn(m), s = W.D.skills.nest.awaken!.nest!.order.find((q) => !on.includes(q)); if (!s) return;
  if (s === 'poison') layer(m, 1); else if (!afflict(m, s, key)) return; recordEpicFx(epicName('scorpion')!); sfx('drip'); S.stings.push({ m, s, face: W.hero?.face ?? 1, at: game.atime });
}
/** The next one hangs something (the drop on its point). */
export const tailReady = (): boolean => { const T = tail(); return !!T && S.blow.n === T.every - 1; };

// ---- 药罐子
/** A 引爆 has struck `m`, which had `own` of its own on: a pearl for each. To whoever near by has not got that one, else to anybody; whom the fewest are on their way to first, the nearest of those. */
export function spills(m: Mon, own: readonly Sort[], cast: number): void {
  const J = jar(); if (!J || !own.length) return; const z = { x: m.x, y: m.y, rx: J.reach, ry: J.reach * J.yScale }, near = W.ents.filter((o) => o !== m && there(o) && inEllipse(z, o.x, o.y)), sent = new Map<Mon, number>();
  own.forEach((s, i) => {
    const far = (o: Mon): number => Math.hypot(o.x - m.x, o.y - m.y), lack = near.filter((o) => !sortsOn(o).includes(s) && !S.pearls.some((p) => p.m === o && p.s === s)), to = [...(lack.length ? lack : near)].sort((a, b) => (sent.get(a) ?? 0) - (sent.get(b) ?? 0) || far(a) - far(b))[0] ?? null;
    if (to) sent.set(to, (sent.get(to) ?? 0) + 1); const side = i % 2 ? -1 : 1; S.pearls.push({ m: to, s, x: m.x, y: m.y, z: m.z + m.h * 0.6, x1: m.x + side * (36 + 16 * i), y1: m.y + ((i * 7) % 11) - 5, t: 0, fly: J.fly, cast });
  }); sfx('vials');
}
/** There: it strikes, and what it is made of is on, unless that is on already. */
function lands(p: Pearl): void {
  const J = jar(), name = epicName('medicineJar'), m = p.m; if (!J || !name || !m || !there(m)) return; if (!extraHit(m, { ...J.hit, quick: true, trails: true }, p.x, name, p.cast) || !there(m) || sortsOn(m).includes(p.s)) return;
  if (p.s === 'poison') layer(m, 1, true); else if (afflict(m, p.s, name)) m.fx![p.s]!.handed = true; sfx('drip');
}
/** What a 引爆 deals besides with these on: the skill info's parts. */
export function snapBlows(): ['bog' | 'pearl', number, number][] { const K = doctor().bog, J = jar(); return [...(K ? [['bog', K.hit.mult, 1] as ['bog', number, number]] : []), ...(J ? [['pearl', J.hit.mult, 1] as ['pearl', number, number]] : [])]; }

/** Each step (game time), whatever he is at (logic/hero.ts). */
export function venomGearTick(h: Hero, dt: number): void {
  const now = game.atime; if (S.burst.length) S.burst = S.burst.filter((q) => now - q.at < HEAVE); if (S.stings.length) S.stings = S.stings.filter((q) => now - q.at < STING_SEEN);
  if (h.dead) { S.pearls = []; return; }
  for (const q of S.bogs) { q.t += dt; if (q.t < (q.n + 1) * q.K.every - 1e-9) continue; q.n++; for (const m of W.ents) if (there(m) && m.z <= 0 && statusOf(m) !== 'inv' && over(q, m)) coat(m, q.K.coat, 'smoke'); }
  if (S.bogs.length) S.bogs = S.bogs.filter((q) => q.t < q.K.time - 1e-9);
  if (S.pearls.length) { const l = S.pearls, due = l.filter((p) => (p.t += dt) >= p.fly - 1e-9); S.pearls = l.filter((p) => !due.includes(p)); for (const p of due) lands(p); }
}
