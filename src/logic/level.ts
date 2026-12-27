// Levels and EXP (BACKLOG 61, SPEC M3.5 1., docs/GROWTH.md): the hero's level and EXP bar, EXP for kills and first
// clears, levelling up, monster levels, and what a level gates (dungeons, skills).
import { mpCap } from './bond';
import { game, W, save, sfx } from './state';
import { addNum, burst, msg } from './fx';
import { gearLv, newlyWearable, syncHero, wornGear } from './heroStats';
import { fill, TXT } from './text';
import { isElite } from './status';
import { inert } from './consts';
import { recordExp, recordLvUp } from './stats';
import { wellKill } from './wellEnd';
import { lastRoom, dungeon } from './rooms';
import { readyDungeons } from './chapter';
import { skillSpec } from './branch';
import { learnAtLevel } from './learn';
import type { SkillKey } from './data';
import type { Mon } from './types';

/** The level cap (growth.json `maxLv`). */
export const maxLv = (): number => W.D.growth.maxLv;
/** The hero's level (1 to the cap). */
export const heroLv = (): number => Math.min(maxLv(), Math.max(1, Math.floor(save.lv) || 1));
/** EXP to go from level `L` to `L` + 1: need[0] + need[1] × L + need[2] × L². */
export function need(L: number): number {
  const { late } = W.D.growth.exp;
  return Math.round(curve(L) * (L >= late.from ? late.mul * (1 + late.per * (L - late.from)) : 1)); // BACKLOG 151: × `late.mul` from Lv `late.from`, `late.per` more of it a level (170: each level slower than the last)
}
/** The EXP curve itself, without `late` (a monster's EXP is measured on it, BACKLOG 158: else `late` would cancel out). */
function curve(L: number): number { const [a, b, c] = W.D.growth.exp.need; return a + b * L + c * L * L; }

/** Share of a monster's EXP the hero gets when it is `d` levels below: 1, then (zero − d) ÷ (zero − from + 1), 0 from `zero` on. */
export function lowShare(d: number): number {
  const { from, zero } = W.D.growth.exp.low;
  return d < from ? 1 : d >= zero ? 0 : (zero - d) / (zero - from + 1);
}
export type Rank = 'mob' | 'elite' | 'boss';
/** EXP for killing a `rank` monster of level `lv`, for a hero of level `hero`. */
export function killExp(lv: number, rank: Rank, hero = heroLv()): number {
  const X = W.D.growth.exp, k = rank === 'boss' ? X.boss : rank === 'elite' ? X.elite : 1;
  return Math.round(Math.round(Math.round(curve(lv)) / X.mobDiv) * k * lowShare(hero - lv));
}

/**
 * Adds `n` EXP (`src` for stats: a kill or a first clear); every full bar is a level up, the rest carries over. At the
 * cap EXP stops (the bar shows full). Returns the levels gained.
 */
export function gainExp(n: number, src: 'kill' | 'first'): number {
  if (!(n > 0)) return 0;
  save.lv = heroLv();
  if (save.lv >= maxLv()) { save.exp = 0; return 0; }
  const before = save.lv;
  recordExp(src, Math.round(n));
  save.exp = Math.max(0, Math.floor(save.exp) || 0) + Math.round(n);
  let ups = 0;
  while (save.lv < maxLv() && save.exp >= need(save.lv)) { save.exp -= need(save.lv); save.lv++; ups++; levelUp(); learnAtLevel(save.lv); }
  if (save.lv >= maxLv()) save.exp = 0;
  // a worn 神器 or 史诗 counts a step higher from now on (BACKLOG 183b, docs/STORY.md 装备信息), said first
  // gear in the bag that fits now and did not before (BACKLOG 63, SPEC M3.5 1.)
  const grew = ups ? grownTo(before) : 0; if (grew) msg(fill(TXT.gear.grew, { 等级: grew }));
  if (ups && newlyWearable(before).length) msg(TXT.level.gear);
  return ups;
}
/** The highest level a worn piece counts as now and did not at level `before` (heroStats.gearLv); 0: none grew. */
const grownTo = (before: number): number => Math.max(0, ...wornGear().map((b) => { const q = W.D.equipment[b.id], at = gearLv(q); return at > gearLv(q, before) ? at : 0; }));

/** Star white-gold: the hero's colour (docs/ART.md 升级). */
const STAR = '#fff6d8', GOLD = '#ffd36b';
/**
 * One level up (docs/ART.md 特效“升级”): HP and MP fill up, a white-gold ring rises at the hero's feet, a glint of starlight
 * and 升级 over the head; the hero is not stopped and not locked.
 */
function levelUp(): void {
  recordLvUp();
  const h = W.hero, quiet = !!game.choice?.end; // 天洞's first clear is counted as the ending's show begins (BACKLOG 167): nothing over it
  if (!quiet) sfx('lvup');
  if (!h) return;
  syncHero(); // the new level's HP and MP (BACKLOG 63)
  if (!h.dead) { h.hp = h.maxHp; h.mp = mpCap(h); }
  if (quiet) return;
  W.parts.push({ t: 'ringfx', x: h.x, y: h.y, z: 0, r: 4, vr: 27, life: 0.6, max: 0.6, col: STAR });
  burst(h.x, h.y, h.z + h.h * 0.6, 8, GOLD, 70, 0.4, 2);
  // several levels in one frame (a boss kill, a first clear) show one 升级, not a pile of them (playtest 61)
  if (!W.nums.some((n) => n.kind === 'lvup' && n.t < 0.3)) addNum(h, TXT.level.up, 'lvup');
}

/** EXP for a monster that died: none in the 修炼场, for posts, props and the training post. */
export function killed(e: Mon): void {
  if (game.dojo || inert(e.kind)) return;
  const rank: Rank = e.kind === 'boss' ? 'boss' : isElite(e) ? 'elite' : 'mob';
  gainExp(Math.round(killExp(e.lv, rank) * (game.well ? game.well.floor.level.exp : 1)), 'kill'); // 百星井: the floor's EXP multiplier (BACKLOG 148)
  if (game.well) wellKill(); // stats().well's kills (BACKLOG 149)
}
/** The first clear of the current dungeon: its `firstExp`, at the result (only once: the caller checks it is a first clear). */
export function firstClear(): void { gainExp(dungeon().firstExp, 'first'); }

/** Level of a small monster spawned now: the dungeon's entry level, +1 from the second room, +2 in the boss room; the hero's in the 修炼场. */
export function mobLv(): number {
  if (game.dojo) return heroLv();
  return dungeon().lv + (lastRoom() ? 2 : Math.min(game.room, 1));
}

/** A small monster's or elite's HP and attack at level `lv` from its monsters.json numbers (BACKLOG 64, SPEC M3.5 8.). */
export function monCurve(base: { hp: number; atk: number }, lv: number): { hp: number; atk: number } {
  const c = curveAt(W.D.growth.mon, lv);
  return { hp: Math.round(base.hp * c.hp), atk: Math.round(base.atk * c.atk) };
}
/** The monster growth curve's HP and attack factors at level `lv` (growth.json `mon`); 百星井 scales bosses with it too (logic/wellGen.ts). */
export function curveAt(M: { hp: number[]; atk: number[] }, lv: number): { hp: number; atk: number } {
  const L = Math.max(1, lv) - 1;
  return { hp: M.hp[0] + M.hp[1] * L, atk: M.atk[0] + M.atk[1] * L };
}
/** Physical and magic defense of a monster (or boss, or 修炼场 post) of level `lv`. */
export const monDef = (lv: number): number => W.D.growth.mon.def * Math.max(1, lv);
/** Hit of a monster of level `lv` (BACKLOG 69 uses it). */
export const monHit = (lv: number): number => { const [a, b] = W.D.growth.mon.hit; return a + b * Math.max(1, lv); };

/** The level needed to enter dungeon `i`. */
export const dungeonLv = (i: number): number => W.D.dungeons[i]?.lv ?? 1;
/** The level a skill needs (0 when it has none). */
export function skillLv(k: SkillKey): number {
  const s = skillSpec(k);
  return s?.lv ?? 0;
}
/** The hero is high enough for skill `k`. */
export const lvOk = (k: SkillKey): boolean => heroLv() >= skillLv(k);

/** Level for an old save (no `lv`): from the first clears in order — the next dungeon's entry level, or the last boss's level once all are cleared. */
export function lvFromCleared(c: number): number {
  const D = readyDungeons(W.D), last = D[D.length - 1];
  return c < D.length ? D[Math.max(0, c)].lv : W.D.bosses[last.boss]?.lv ?? D[D.length - 1].lv;
}
/** Repairs `lv` and `exp` of a loaded save: a save without a level gets one from its first clears, EXP 0. */
export function fixLevel(s: { lv?: unknown; exp?: unknown; cleared: number }): void {
  const lv = Number(s.lv);
  if (!Number.isFinite(lv) || lv < 1) { s.lv = lvFromCleared(s.cleared); s.exp = 0; return; }
  const L = Math.min(maxLv(), Math.floor(lv)), x = Number(s.exp);
  s.lv = L; s.exp = Number.isFinite(x) && x > 0 && L < maxLv() ? Math.min(Math.floor(x), need(L) - 1) : 0;
}
/** The level of a stored save as it will load (an old save without one: from its first clears). */
export function savedLv(s: { lv?: unknown; cleared: number }): number { const c = { lv: s.lv, exp: 0, cleared: s.cleared | 0 }; fixLevel(c); return c.lv as number; }
/** Debug: sets the level, EXP 0. */
export function setLevel(n: number): number { save.lv = Math.min(maxLv(), Math.max(1, Math.floor(n) || 1)); save.exp = 0; return save.lv; }
