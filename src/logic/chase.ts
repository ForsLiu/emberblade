// 围猎 (BACKLOG 299, SPEC M10 三个觉醒, docs/CLASS.md 猎人的觉醒技): 猎人's 觉醒技 on the shared frame (logic/awake.ts). While it is on, every skill he uses but a trap laid (it lies there till another calls it: playtest 299) and every `arrows` arrows into the 猎物 send the trap nearest to it
// flying at it, there and then (logic/traps.ts leapAt), one in `gap` s, the others waiting their turn. 捕兽夹 and 爆炸陷阱 are laid two at a time and are back in `cd` × their time; a 前滚翻 leaves a 捕兽夹; 箭雨 over, one lies
// under everybody with an arrow in them; a 蓄力射击 into the 猎物 brings all of them at once; one that leaves a 营火's side leaves another in its place; a 标记箭 into somebody else drives in what sticks in the last one;
// a 完美格挡: one shuts on whoever struck. With no 猎物 the first an arrow strikes is it. Pressed again: 终猎, one arrow through the whole picture, so much heavier for every trap on the floor; all that sticks in anybody goes in
// deep, every trap goes off where it lies. Numbers: data/skills.json `hunt`.
import { game, sfx, W } from './state';
import { inert, VW } from './consts';
import { dust, shake } from './fx';
import { awakeNow, recordReact } from './awake';
import { skillSpec } from './branch';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { isPrey, mark, preyNow } from './hunt';
import { arrowsIn, pinDeep } from './knives';
import { statusOf } from './status';
import { allOff, armed, biteAt, layTrap, leapAt, trapsNow, type Trap } from './traps';
import type { SkillKey, SkillSpec } from './data';
import type { Attacker, Hero, Mon } from './types';

export type ChaseSpec = NonNullable<NonNullable<SkillSpec['awaken']>['hunt']>;
type Last = NonNullable<NonNullable<SkillSpec['unleash']>['last']>;
/** 终猎 let go, for the drawing: when (game time), from where, which way, with how many traps. */
export interface LastShot { at: number; x: number; y: number; face: number; n: number }
const S = { /** traps still to be sent: of each, how long it has waited with none to send or nobody to send it at, s */ owed: [] as number[], /** s till the next may go */ wait: 0, /** arrows into the 猎物 since the last one sent for them */ arrows: 0, /** when a 前滚翻 last left one */ rolled: -Infinity, run: null as { R: Last; k: SkillKey; cast: number } | null, shot: null as LastShot | null };
/** A new run, another room, another class: none of it under way. */
export function resetChase(): void { Object.assign(S, { owed: [], wait: 0, arrows: 0, rolled: -Infinity, run: null, shot: null }); }

/** The state's data while it is on, else null. */
export const chaseSpec = (): ChaseSpec | null => { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.hunt ?? null : null; };
/** Skill `k`'s cooldown is multiplied by this now (sets.ts skillCd). */
export const chaseCd = (k: string): number => chaseSpec()?.cd[k] ?? 1;
export const lastShot = (): LastShot | null => S.shot;
const there = (m: Mon): boolean => !m.dead && !m.remove && m.state !== 'spawn' && !inert(m.kind);
/** Of those that lie open the one nearest to `m`. */
const nearest = (m: Mon): Trap | null => trapsNow().filter(armed).reduce<Trap | null>((a, q) => (!a || Math.hypot(q.x - m.x, q.y - m.y) < Math.hypot(a.x - m.x, a.y - m.y) ? q : a), null);
/** The trap that would go next, and at whom (the red string: render/chase.ts). */
export function chaseNext(): { m: Mon; q: Trap } | null { const p = chaseSpec() && preyNow(), q = p && nearest(p.m); return p && q ? { m: p.m, q } : null; }

/** The hero used skill `k` (logic/hero.ts; one that is held: as it is let go). */
export function chaseReact(k: string): void { if (!chaseSpec() || skillSpec(k)?.awaken) return; recordReact(k); if (!skillSpec(k)?.trap) S.owed.push(0); }
/** An arrow of his has struck `m` (combat.hitTarget). */
export function chaseArrow(m: Mon): void {
  const C = chaseSpec(); if (!C || !there(m)) return; if (!preyNow()) mark(m); if (!isPrey(m)) return;
  if (++S.arrows >= C.arrows) { S.arrows = 0; S.owed.push(0); recordReact('arrows'); }
}
/** A 标记箭 has struck somebody else: what sticks in `was`, the 猎物 till now, goes in deep (logic/hunt.ts). */
export function chaseLeft(was: Mon): void { const h = W.hero; if (h && chaseSpec() && there(was) && pinDeep(h, was, h.cast)) recordReact('swap'); }
/** A 蓄力射击 has struck the 猎物 `m` (logic/hunterArts.ts): all of them at once. */
export function chaseAll(m: Mon): void { const C = chaseSpec(); if (C && there(m)) for (const q of trapsNow().filter(armed)) leapAt(q, m, C.fly); }
/** 前滚翻: one where he was. */
export function chaseRoll(h: Hero, k: string): void { const C = chaseSpec(); if (!C || k !== 'roll' || h.z > 0 || game.atime - S.rolled < C.roll - 1e-9) return; S.rolled = game.atime; layTrap(h, h.x, h.y); recordReact('roll'); }
/** 箭雨 is over: one under everybody who has an arrow in them. */
export function chaseRain(h: Hero): void { if (chaseSpec()) for (const m of W.ents) if (there(m) && arrowsIn(m).some(Boolean)) layTrap(h, m.x, m.y); }
/** A 完美格挡 stopped a blow from `by` (combat.hitTarget). Nobody known (a bullet's): nothing. */
export function chaseGuard(by: Attacker): void { const m = by as Mon, h = W.hero; if (!h || !chaseSpec() || !W.ents.includes(m) || !there(m)) return; biteAt(h, m); recordReact('guard'); }

/** How many traps 终猎 would take along now, and what it deals with them. */
export const lastTraps = (): number => trapsNow().filter((q) => !q.bit && !q.gone).length;
export const lastMult = (R: Last): number => R.hit.mult! + R.per * lastTraps();
/** The 解放 is pressed, its move has begun (logic/hero.ts). */
export function lastCall(h: Hero, k: SkillKey): void { const R = skillSpec(k)?.unleash?.last; if (R) S.run = { R, k, cast: h.cast }; }
/** Let go: everybody in the picture, the nearest first; then the arrows, then the traps. */
function letGo(h: Hero, R: Last, k: SkillKey, cast: number): void {
  const mult = lastMult(R), n = lastTraps(), on = W.ents.filter((m) => there(m) && statusOf(m) !== 'inv' && m.x >= game.camX && m.x <= game.camX + VW).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x)); let held = false;
  S.shot = { at: game.atime, x: h.x, y: h.y, face: h.face, n }; if (game.choice) strikeSpots((s) => Math.abs(s.x - h.x) - s.w / 2 <= ENDINGS.choice.near /* from close by, as 影葬 */, { heavy: true, cast, key: k });
  for (const m of on) if (hitTarget(h, m, { ...R.hit, mult, heavy: true, arrow: true, stop: held ? 0 : R.stop }, h.x, k, cast)) held = true;
  for (const m of [...W.ents]) if (there(m) && statusOf(m) !== 'inv') pinDeep(h, m, cast, R.pin);
  allOff(h.x, R.run); shake(9); sfx('lastShot');
}
/** Each step (game time), whatever he is at (logic/hero.ts). */
export function chaseTick(h: Hero, dt: number): void {
  if (h.dead) { S.owed = []; S.run = null; return; }
  const q = S.run; if (q) { if (h.cast !== q.cast || h.state !== 'move') S.run = null; else if (h.mt >= q.R.t) { S.run = null; letGo(h, q.R, q.k, q.cast); } }
  const C = chaseSpec(); if (!C) { S.owed = []; S.arrows = 0; return; } S.wait = Math.max(0, S.wait - dt); if (!S.owed.length || S.wait > 1e-9) return;
  const p = preyNow(), t = p && there(p.m) && statusOf(p.m) !== 'inv' ? nearest(p.m) : null; if (!t) { S.owed = S.owed.map((q) => q + dt).filter((q) => q <= C.keep); return; }
  S.owed.shift(); S.wait = C.gap; leapAt(t, p!.m, C.fly);
}
/** The state has just been opened: a whistle, and all of them prick up their ears. */
export function chaseOpen(h: Hero): void { if (chaseSpec()) { dust(h.x, h.y, 3); sfx('huntCall'); } }
