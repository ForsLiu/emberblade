// 水晶 (BACKLOG 247, SPEC M9 5., docs/CLASS.md 水晶): the crystal on the 魔法师's 法杖. A blow of 普攻 that lands lights one of its lights;
// full, the next skill costs no MP and comes out quicker, or it takes half of the next blow. A blow gone through in the
// 无敌 of a 后跳, a 前滚翻 or a 闪现 (擦过去) fills it at once. Numbers: `moves.mage.crystal`. Any other class: nothing here does anything.
import { mpCap } from './bond';
import { game, save, sfx, W } from './state';
import { burst } from './fx';
import { isAttack } from './pace';
import { isSkillKey, skillSpec } from './branch';
import { branchTally } from './stats';
import { STEP } from './consts';
import type { GameData } from './data';
import type { Attacker, Hero } from './types';

const STAR = '#fff6d8', GOLD = '#ffd36b', BLUE = '#8fb4ff';
/** How many of the last blows it remembers. */
const KEPT = 12;
/** `lit`: lights on; `casts`: the last blows (their casts) that have lit one, `KEPT` of them: a slow 飞弹 may land after the blows that followed it; `quick`: the cast the full crystal quickened; `slipAt`: game time an evade's 无敌 last held the hero; `by`: whom this evade (its cast) already went through; `fullAt`, `broke`: when it last filled by a graze and last took half a blow (the drawing). */
const S = { lit: 0, casts: [] as number[], quick: -1, slipAt: -Infinity, by: { cast: -1, of: new Set<object>() }, fullAt: -Infinity, broke: -Infinity };

/** The 魔法师's moves; null for any other class. */
export const mage = (): GameData['moves']['mage'] | null => (save.cls === 'mage' ? W.D.moves.mage : null);
/** A new run, 一键复位, another branch or class: dark. (Not a new room.) */
export function resetCrystal(): void { Object.assign(S, { lit: 0, casts: [], quick: -1, slipAt: -Infinity, by: { cast: -1, of: new Set() }, fullAt: -Infinity, broke: -Infinity }); }
/** Lights on, of how many (the HUD, the staff, the bots, the tests); null for any other class. */
export const crystalNow = (): { lit: number; n: number; full: boolean; sinceGraze: number; sinceBroke: number } | null => {
  const C = mage()?.crystal; return C ? { lit: S.lit, n: C.n, full: S.lit >= C.n, sinceGraze: game.atime - S.fullAt, sinceBroke: game.atime - S.broke } : null;
};
const isFull = (): boolean => { const C = mage()?.crystal; return !!C && S.lit >= C.n; };
/** Sets the lights (the tests, the debug interface). */
export function setCrystal(n: number): void { const C = mage()?.crystal; if (C) S.lit = Math.max(0, Math.min(C.n, n)); }

function fill(): void { branchTally.crystals++; }
/** The hero's own blow `key` of cast `cast` landed: 普攻's gives MP back and lights one, however many it struck. */
export function crystalHit(h: Hero, key: string, cast: number): void {
  const C = mage()?.crystal; if (!C || !isAttack(key) || S.casts.includes(cast)) return;
  S.casts.push(cast); if (S.casts.length > KEPT) S.casts.shift(); h.mp = Math.min(mpCap(h), h.mp + C.mp); if (S.lit >= C.n) return;
  S.lit++; if (S.lit < C.n) { sfx('crystal', { step: S.lit - 1 }); return; }
  fill(); sfx('crystalFull'); burst(h.x + h.face * 14, h.y, h.z + 36, 5, GOLD, 60, 0.35, 2);
}

/** The full crystal pays for skill `k` and quickens it: any but a 觉醒技 and 格挡. */
const pays = (k: string): boolean => { const s = isSkillKey(k) ? skillSpec(k) : undefined; return !!s && !s.awaken && !s.guard; };
export const crystalFree = (k: string): boolean => isFull() && pays(k);
/** Skill `k` goes out now, as cast `cast`: a full crystal goes dark for it. */
export function crystalSpend(k: string, cast: number): void { if (!crystalFree(k)) return; S.lit = 0; S.quick = cast; branchTally.freeCasts++; }
/** A full crystal paid for cast `cast` (回音, BACKLOG 268). */
export const quickened = (cast: number): boolean => !!mage() && S.quick === cast;
/** How long what comes before `key` strikes takes, × this: under way, as it set out; else as it would now. */
export function crystalCast(key: string | null | undefined): number {
  const C = mage()?.crystal, h = W.hero; if (!C || !key || !h) return 1;
  return (h.state === 'move' && h.mkey === key ? S.quick === h.cast : crystalFree(key)) ? C.cast : 1;
}

/** Each step of move `h.mkey` its own 无敌 holds the hero: 后跳, 前滚翻 and whatever `blink`s. */
export function slipTick(h: Hero): void { if (mage() && (h.mkey === 'back' || h.mkey === 'roll' || h.move?.blink)) S.slipAt = game.atime; }
/** The 无敌 a move gives lasts this long past its last step (logic/hero.ts moveStep), s. */
const TAIL = 0.03;
/** `a`'s blow went through the hero, invincible (combat.hitTarget). By an evade: the crystal is full at once. One enemy's counts once an evade, however often it strikes. */
export function graze(h: Hero, a: Attacker): void {
  const C = mage()?.crystal; if (!C || game.atime - S.slipAt > TAIL + STEP / 2) return;
  if (S.by.cast !== h.cast) S.by = { cast: h.cast, of: new Set() }; if (S.by.of.has(a)) return; S.by.of.add(a);
  branchTally.grazes++; S.fullAt = game.atime; if (S.lit < C.n) fill(); S.lit = C.n;
  sfx('graze'); burst(h.x + h.face * 10, h.y, h.z + 24, 9, STAR, 110, 0.4, 2);
}
/** A blow that would take `dmg` off the hero lands: a full crystal takes its share and goes dark. */
export function crystalGuard(h: Hero, dmg: number): number {
  const C = mage()?.crystal; if (!C || S.lit < C.n || dmg <= 0) return dmg;
  S.lit = 0; S.broke = game.atime; branchTally.shields++; sfx('glass'); burst(h.x + h.face * 12, h.y, h.z + 22, 12, BLUE, 120, 0.4, 2);
  return Math.max(1, Math.round(dmg * C.guard));
}
