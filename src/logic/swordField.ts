// 剑域 (BACKLOG 116, SPEC M4 13., docs/CLASS.md 剑圣的觉醒技): 剑圣's 觉醒技 on the shared frame (logic/awake.ts). In its
// state every hit the hero lands (the attack chain, each hit of every skill, the other branches' basic four too; a 百分比掉血
// goes with its hit; damage over time and 转嫁 never come through combat.hitTarget, so they send none) sends a flying sword
// at the one struck, `delay` s later; the sword is the weapon of that hit (the one in hand; 轮斩's turn's own), with that
// weapon's mark: 巨剑 heavy (it interrupts a wind-up by the interrupt rules), 太刀 a crit bleeds, 光剑 百分比掉血 (capped on
// an elite or boss). The swords' own hits (and the 万剑齐发's) send none: that is the rule, not a cap (DECISIONS
// 2026-12-12). 换剑 in the state sends `swapVolley` swords of the new weapon at the nearest enemies; a 完美格挡 sends
// `guardVolley` at the one that struck. `store` counts every sword the state sent. The 解放 万剑齐发 sends `store` more
// over `time` s, each at the enemy on screen struck least by it so far (a tie: the nearest), as the weapon in hand at
// that moment; more than `bundle` in one frame fly as bundles with one number each (the damage of every sword counts).
// The store is not emptied (one 解放 a state). Swords are no skill: they add no 连斩心得 stack. All their damage is the
// hero's under the 觉醒技's key. Every number comes from data/skills.json (`awaken.field`, `unleash.volley`).
import { fxRandom } from './rng';
import { inert, VW } from './consts';
import { game, W, sfx } from './state';
import { hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { extraHit } from './extraHit';
import { awakeNow, awakeTally, recordReact } from './awake';
import { skillSpec } from './branch';
import { heroWeapon } from './saint';
import { wheelWeapon } from './wheel';
import { statusOf } from './status';
import { crownFast } from './saintGear';
import type { HitSpec, SkillKey, SkillSpec, WeaponId } from './data';
import type { Attacker, Hero, Mon } from './types';

export type Field = NonNullable<NonNullable<SkillSpec['awaken']>['field']>;
export type Volley = NonNullable<NonNullable<SkillSpec['unleash']>['volley']>;

/** The swords' white-gold (the hero's, docs/ART.md 剑域). */
export const SWORD_COL = '#fff6d8';
/** Looks only: the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** 剑域's data while its state is on (null in no state, or in another branch's). */
export function fieldNow(): Field | null { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.field ?? null : null; }

/**
 * A sword (or a bundle of `n`) in flight: `left` of `time` s before it strikes `m`; from where (`fx`, `fz`: the hero's
 * ring, or the top of the screen for 万剑齐发), the weapon, the 觉醒技's key and the cast its damage counts under.
 */
/** `f`: the sword table it strikes by when `k` is no 觉醒技 (剑匣's swords, BACKLOG 137). */
export interface Fly { m: Mon; w: WeaponId; n: number; left: number; time: number; fx: number; fy: number; fz: number; k: string; cast: number; volley: boolean; long?: boolean; f?: Field }
const Q: Fly[] = [];
/** 万剑齐发 under way: the hero move it came from, how many, sent so far, seconds in, how often each enemy was aimed at. */
const V = { cast: -1, on: false, k: '' as SkillKey, n: 0, sent: 0, t: 0, aimed: new Map<Mon, number>() };
/** What render/swordField.ts draws: where swords struck (game time), when 万剑齐发 began. */
const look = { stabs: [] as { x: number; y: number; z: number; w: WeaponId; n: number; at: number }[], volleyAt: -Infinity, swapAt: -Infinity };

/** A new run, the 修炼场's 一键复位, a branch change: nothing in flight, no 万剑齐发. */
export function resetField(): void {
  Q.length = 0; Object.assign(V, { cast: -1, on: false, n: 0, sent: 0, t: 0, aimed: new Map() });
  look.stabs.length = 0; look.volleyAt = -Infinity; look.swapAt = -Infinity;
}

/** Enemies a sword can strike: living, fighting, not a prop, not invincible (the trial post too). */
const struckable = (m: Mon): boolean => W.ents.includes(m) && !m.dead && !m.remove && !(inert(m.kind) && m.kind !== 'dummy') && m.state !== 'spawn' && statusOf(m) !== 'inv';
/** On screen now (万剑齐发's "画面里"). */
const onScreen = (m: Mon): boolean => m.x >= game.camX && m.x <= game.camX + VW;

/** The last time each enemy flashed white from a sword (looks only). */
const lastFlash = new WeakMap<Mon, number>(), FLASH_GAP = 0.15;
/** The swords' numbers merge under this source (BACKLOG 126, docs/ART.md 合并的数字). */
export const SRC = 'field';
/** A sword of weapon `w` as a hit: the shared knock, stun and hit-stop, then that weapon's multiplier and mark. */
export function swordHit(f: Field, w: WeaponId): HitSpec { return { ...f.hit, ...f.swords[w] }; }
/** The weapon of the hit from hero move `key` now: 轮斩's turn under way, else the one in hand. */
function weaponOf(h: Hero, key: string): WeaponId {
  const turn = h.mkey === key && skillSpec(key)?.turns ? wheelWeapon(h) : null;
  return turn ?? heroWeapon() ?? 'great';
}

/** Sends one sword of weapon `w` at `m` from the hero's ring: counted in the store and stats().awake.swords (`own`: 剑匣's, under its name). */
function send(h: Hero, m: Mon, w: WeaponId, f: Field, k: string, long = false, own = false): void {
  const a = awakeNow(); if (a && fieldNow()) { a.store++; awakeTally().swords++; }
  const ang = rnd(0, Math.PI * 2);
  Q.push({ m, w, n: 1, left: f.delay, time: f.delay, fx: h.x + Math.cos(ang) * 25, fy: h.y + Math.sin(ang) * 8, fz: h.z + rnd(18, 40), k, cast: h.cast, volley: false, ...(long ? { long } : {}), ...(own ? { f } : {}) });
}
/** 剑域's sword table (in its state or not: 剑匣's swords strike by it). */
const anyField = (): Field | null => fieldNow() ?? Object.values(W.D.skills).find((s) => s.awaken?.field)?.awaken?.field ?? null;
/**
 * 剑匣 (BACKLOG 137): `n` swords of weapon `w` at `m`, their damage under `key` (跟出来的: no swords follow them); in 剑域
 * they count in its store (万剑齐发 sends them again).
 */
export function caseSwords(h: Hero, m: Mon, w: WeaponId, n: number, key: string): void {
  const f = anyField(); if (!f || !struckable(m)) return;
  for (let i = 0; i < n; i++) send(h, m, w, f, key, false, true);
}

/**
 * A hit from hero move `key` landed on `t` (combat.hitTarget, before a kill ends it): in 剑域 a sword follows, unless the
 * hit was a sword's own. Counted under `key` in stats().awake.reacts.
 */
export function fieldHit(t: Mon, key: string): void {
  const f = fieldNow(), a = awakeNow(), h = W.hero; if (!f || !a || !h || h.dead || key === a.key || !struckable(t)) return;
  send(h, t, weaponOf(h, key), f, a.key); recordReact(key);
}

/** The enemies nearest the hero (struckable, on screen), nearest first. */
const nearestAll = (h: Hero): Mon[] => W.ents.filter((m) => struckable(m) && onScreen(m)).sort((a, b) => Math.hypot(a.x - h.x, a.y - h.y) - Math.hypot(b.x - h.x, b.y - h.y));

/** 换剑 picked weapon `w` (logic/swap.ts): in 剑域, `swapVolley` swords of it at the nearest enemies (taking turns when fewer). */
export function fieldSwap(h: Hero, w: WeaponId): void {
  const f = fieldNow(), a = awakeNow(); if (!f || !a) return;
  const ms = nearestAll(h); if (!ms.length) return;
  // with 白冠 2 件 (换剑 free of cooldown) at most once every `swapGap` s (BACKLOG 137; DECISIONS 2026-12-17)
  if (crownFast() && game.atime - look.swapAt < f.swapGap - 1e-9) return;
  look.swapAt = game.atime;
  for (let i = 0; i < f.swapVolley; i++) send(h, ms[i % ms.length], w, f, a.key);
  recordReact('swap');
}
/** A 完美格挡 stopped a hit from `a` (combat.hitTarget): in 剑域, `guardVolley` swords of the weapon in hand at it. */
export function fieldGuard(by: Attacker): void {
  const f = fieldNow(), a = awakeNow(), h = W.hero, m = by as Mon;
  if (!f || !a || !h || !W.ents.includes(m) || !struckable(m)) return; // a projectile's owner is not known: no swords
  for (let i = 0; i < f.guardVolley; i++) send(h, m, heroWeapon() ?? 'great', f, a.key, true); // twice the trail (SPEC M5 1a)
  recordReact('guard');
}

/**
 * `n` swords of weapon `w` reach `m`: each one a hit (its own crit roll and mark); a bundle shows one number, the sum, over
 * the target (docs/ART.md 万剑齐发). Returns how many struck.
 */
function strike(h: Hero, q: Fly, f: Field): number {
  const spec = swordHit(f, q.w), before = q.n > 1 ? new Set(W.nums) : null;
  let hit = 0;
  // the white flash at most once every `FLASH_GAP` s per enemy from swords, or it stays a white cut-out (playtest 116)
  const f0 = q.m.flash, again = game.atime - (lastFlash.get(q.m) ?? -Infinity) < FLASH_GAP;
  // 合并的数字 (BACKLOG 126): the swords' direct damage on one enemy shows as one number with "×{次数}"
  // 剑匣's (BACKLOG 137) are 跟出来的: counted and merged under its name
  if (q.f) { if (struckable(q.m) && extraHit(q.m, spec, h.x, q.k)) hit++; }
  else mergedFrom(SRC, () => { for (let i = 0; i < q.n; i++) if (struckable(q.m) && hitTarget(h, q.m, spec, h.x, q.k, q.cast)) hit++; });
  if (hit) { if (again) q.m.flash = f0; else lastFlash.set(q.m, game.atime); }
  // a bundle's 百分比掉血 numbers become one too
  if (before) {
    const mine = W.nums.filter((x) => !before.has(x) && x.ref === q.m && x.kind === 'pct');
    if (mine.length > 1) {
      const sum = mine.reduce((s, x) => s + Number(x.v), 0);
      for (const x of mine.slice(1)) W.nums.splice(W.nums.indexOf(x), 1);
      mine[0].v = String(sum);
    }
  }
  if (hit) {
    look.stabs.push({ x: q.m.x, y: q.m.y, z: q.m.z + q.m.h * 0.6, w: q.w, n: q.n, at: game.atime });
    for (let i = 0; i < 5; i++) W.parts.push({ t: 'spark', x: q.m.x, y: q.m.y, z: q.m.z + q.m.h * 0.6, vx: rnd(-50, 50), vy: 0, vz: rnd(10, 60), life: 0.3, max: 0.3, size: 2, col: SWORD_COL, g: 120 });
  }
  return hit;
}

/** The 解放 move has started (logic/hero.ts moveStep → fieldMove): 万剑齐发 sends the store's count over `time` s. */
export function fieldMove(h: Hero, _t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, v = s?.unleash?.volley;
  if (!k || !s || !v || h.move?.name !== s.unleash!.name || V.cast === h.cast) return;
  Object.assign(V, { cast: h.cast, on: true, k, n: awakeNow()?.key === k ? awakeNow()!.store : 0, sent: 0, t: 0, aimed: new Map() });
  look.volleyAt = game.atime; sfx('skill');
}

/** The enemy on screen 万剑齐发 aimed at least so far (a tie: the nearest), or null. */
function volleyTarget(h: Hero): Mon | null {
  const ms = nearestAll(h); if (!ms.length) return null;
  let best = ms[0]; for (const m of ms) if ((V.aimed.get(m) ?? 0) < (V.aimed.get(best) ?? 0)) best = m;
  return best;
}
/** This step's swords of 万剑齐发: the i-th goes at i × time ÷ n s; over `bundle` in one frame, one bundle per target. */
function volleyStep(h: Hero, dt: number): void {
  if (!V.on) return;
  const sk = skillSpec(V.k), v = sk?.unleash?.volley, f = sk?.awaken?.field; if (!v || !f || h.dead) { V.on = false; return; }
  V.t += dt;
  const due = V.n ? Math.min(V.n, Math.floor((V.t * V.n) / v.time + 1e-9) + 1) : 0, w = heroWeapon() ?? 'great';
  const now: Mon[] = [];
  for (; V.sent < due; V.sent++) { const m = volleyTarget(h); if (!m) continue; V.aimed.set(m, (V.aimed.get(m) ?? 0) + 1); now.push(m); }
  const groups = new Map<Mon, number>();
  if (now.length > v.bundle) for (const m of now) groups.set(m, (groups.get(m) ?? 0) + 1);
  const T = awakeTally();
  const fly = (m: Mon, n: number): void => { T.volley += n; Q.push({ m, w, n, left: f.delay, time: f.delay, fx: m.x + rnd(-30, 30), fy: m.y, fz: 230, k: V.k, cast: V.cast, volley: true }); };
  if (groups.size) for (const [m, n] of groups) fly(m, n); else for (const m of now) fly(m, 1);
  if (V.sent >= V.n) V.on = false;
}

/** Each step: swords strike when they arrive; 万剑齐发 sends its swords; old stabs fade. */
export function fieldTick(dt: number): void {
  const h = W.hero; if (!h) return;
  volleyStep(h, dt);
  for (const q of Q.slice()) {
    q.left -= dt; if (q.left > 1e-9) continue;
    Q.splice(Q.indexOf(q), 1);
    const f = q.f ?? skillSpec(q.k)?.awaken?.field;
    if (f && !h.dead && strike(h, q, f)) sfx('hit');
  }
  while (look.stabs.length && game.atime - look.stabs[0].at > 0.35) look.stabs.shift();
}

/** For render/swordField.ts and the tests: swords in flight, the stabs, the volley (on, sent of n, when it began). */
export function fieldLook(): { flying: readonly Fly[]; stabs: typeof look.stabs; volley: { on: boolean; sent: number; n: number; at: number } } {
  return { flying: Q, stabs: look.stabs, volley: { on: V.on, sent: V.sent, n: V.n, at: look.volleyAt } };
}
