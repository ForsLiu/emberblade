// 神器 and 史诗 (SPEC M5 3., docs/CLASS.md 套装和专属特效的规则): how many pieces of each set the hero wears, which piece
// counts work, the worn 史诗's effect, a branch's own pieces, and the one cooldown function sets change. The fight, the
// skill info, the equipment info and the 修炼场 all read these.
import { W, save } from './state';
import { ofClass } from './heroClass';
import { lvFits, wornGear } from './heroStats';
import { cdOf } from './pace';
import { oncePerStep } from './stepMemo';
import { trialCd } from './train';
import { suitCd } from './exosuit';
import { chamberCd } from './chamber';
import { cycleCd } from './orbs';
import { resonateCd } from './resonate';
import { corridorCd } from './corridor';
import { glassCd } from './chronoGear';
import { twinCd } from './twinShade';
import { nestCd } from './nest';
import { chaseCd } from './chase'; import { altarCd } from './altar'; import { sentenceCd } from './sentence'; import { bodyCd } from './oneBody';
import { musterCd } from './muster';
import { SET_TIERS, type BranchId, type EpicData, type Equip, type SetData } from './data';

/**
 * Whether piece `q` is for branch `b` of class `cls` (default: the hero's): not a branch's own or that branch's, and not
 * another class's weapon (BACKLOG 201). Wearing, set counts, 史诗 and every drop ask this.
 */
export const ownPiece = (q: Equip, b: string | null = save.branch, cls: string = save.cls): boolean => (q.branch === undefined || q.branch === b) && ofClass(q, cls);
/** The skill set `id` changes and what each piece count gives, for the hero's class (sets.json `byCls`, else its own). */
export const setSpec = (id: string): { skill?: string; move?: string; bonus: SetData['bonus'] } | undefined => { const s = W.D.sets[id]; return s?.byCls?.[save.cls] ?? s; };
/**
 * Pieces of each set among `gear` (default: what the hero wears) that count: of the hero's level (`lv`) and their branch
 * (`b`). A piece of another branch, worn since a test-stage 转职, still gives its stats (heroStats) but no set count.
 */
export const setCounts = (gear?: readonly { id: number }[], lv?: number, b: BranchId | null = save.branch): Record<string, number> =>
  (gear || lv !== undefined || b !== save.branch ? count(gear ?? wornGear(), lv, b) : mine());
/** What the hero wears now: once a fixed step, frozen (BACKLOG 187). */
const mine = oncePerStep(() => count(wornGear(), undefined, save.branch));
function count(gear: readonly { id: number }[], lv: number | undefined, b: BranchId | null): Record<string, number> {
  const out: Record<string, number> = {};
  for (const g of gear) { const q = W.D.equipment[g.id]; if (q?.set && lvFits(q, lv) && ownPiece(q, b)) out[q.set] = (out[q.set] ?? 0) + 1; }
  return out;
}
/** The piece count set `id` works at with `n` pieces: the highest of 2, 3, 5 (首饰套 2, 3) not above `n`; 0 below 2. */
export function tierOf(id: string, n: number): number {
  const s = W.D.sets[id]; let t = 0; if (!s) return 0;
  for (const c of SET_TIERS[s.kind]) if (n >= c) t = c;
  return t;
}
/** The working count of set `id` now (0: none). */
export const setOn = (id: string, counts: Record<string, number> = setCounts()): number => tierOf(id, counts[id] ?? 0);
/** What set `id` gives now: every working count's bonus up to the highest, merged (a higher count's field wins). */
export function setBonus(id: string, counts?: Record<string, number>): Record<string, unknown> {
  const s = W.D.sets[id], on = setOn(id, counts), out: Record<string, unknown> = {}; if (!s || !on) return out;
  const B = setSpec(id)!.bonus;
  for (const c of SET_TIERS[s.kind]) if (c <= on) Object.assign(out, B[String(c) as '2']);
  return out;
}
/** What set `id` changes for the hero's class: a skill, or 冲锋 (`move`, BACKLOG 327). */
export const changes = (id: string): string => { const s = setSpec(id)!; return s.skill ?? s.move!; };
/** What the sets that change skill `k` give now (the sets whose `skill` is `k`, merged): BACKLOG 131–137 read their fields here. */
export function skillBonus(k: string, counts?: Record<string, number>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const id of Object.keys(W.D.sets)) if (changes(id) === k) Object.assign(out, setBonus(id, counts));
  return out;
}
/** state().sets: every set the hero wears a piece of, with the pieces that count (`n`) and the count it works at (`on`). */
export function setsNow(): Record<string, { n: number; on: number }> {
  const c = setCounts(), out: Record<string, { n: number; on: number }> = {};
  for (const [id, n] of Object.entries(c)) out[id] = { n, on: tierOf(id, n) };
  return out;
}

/** The worn weapon's 史诗 effect (epics.json id) when it works: its own branch, of the hero's level; else null. */
export function epicNow(): string | null {
  const b = save.bag[save.worn.weapon], q = b && W.D.equipment[b.id];
  return q?.fx && q.slot === 'weapon' && lvFits(q) && ownPiece(q) ? q.fx : null;
}

/** 史诗 `fx` as the hero's class has it: the skills it works through (epics.json `byCls`, BACKLOG 212), the rest the same. */
export const epicSpec = (fx: string): EpicData | undefined => { const e = W.D.epics[fx] as EpicData | undefined; return e && { ...e, ...e.byCls?.[save.cls] }; };
/** The worn 史诗's name if its effect `fx` works (what its hits are counted under: two classes' weapons share one effect), else null. */
export function epicName(fx: string): string | null { const b = save.bag[save.worn.weapon]; return b && epicNow() === fx ? W.D.equipment[b.id].name : null; }

/**
 * Skill `k`'s cooldown `cd` after the sets that change it (a working count's `cd`, on the set whose `skill` is `k`): up
 * to 1 a multiplier (巡夜者 2 件 ×0.75), above 1 the cooldown in seconds (血誓部 2 件 16). Before the cooldown cut
 * (pace.cdOf): the fight and the skill info both go through skillCd.
 */
export function setCd(k: string, cd: number): number {
  for (const id of Object.keys(W.D.sets)) {
    const b = setBonus(id), other = (b.cds as Record<string, number> | undefined)?.[k]; // a set that changes another skill's cooldown (剑冢 2 件: 镇魂斩, BACKLOG 136)
    if (typeof other === 'number') cd *= other;
    if (setSpec(id)!.skill !== k) continue;
    const v = b.cd; if (typeof v === 'number') cd = v <= 1 ? cd * v : v;
  }
  return cd;
}
/** The cooldown skill `k` (base `cd` s) goes on when cast: sets, then the 训练场 trial's, 天降重装's arms' (BACKLOG 217), 总动员's orders (BACKLOG 242), 双弹舱's after a 换弹 (BACKLOG 220), 元素轮转's of another colour (BACKLOG 262), 共鸣核心's (BACKLOG 263), 时空回廊's (BACKLOG 265), 倒悬沙漏's (BACKLOG 268), then the cooldown cut. */
export const skillCd = (k: string, cd: number): number => cdOf(setCd(k, cd) * trialCd(k) * suitCd(k) * musterCd(k) * chamberCd(k) * cycleCd(k) * resonateCd(k) * corridorCd(k) * glassCd(k) * twinCd(k) * nestCd(k) * chaseCd(k) * altarCd(k) * sentenceCd(k) * bodyCd(k));

/** 糖摊's first line (docs/STORY.md 落星镇里会提到装备的两句): the hero wears a whole armor set, all five pieces counting. */
export function fullArmorSet(): boolean {
  return Object.entries(setCounts()).some(([id, n]) => W.D.sets[id]?.kind === 'armor' && n >= SET_TIERS.armor[SET_TIERS.armor.length - 1]);
}
/** The forge's 强化 line: the worn weapon is a 史诗 (any 史诗, its effect working or not). */
export const epicWorn = (): boolean => { const b = save.bag[save.worn.weapon]; return !!b && W.D.equipment[b.id]?.tier === 4; };
/** The worn 史诗 weapon's `fx` (its look; BACKLOG 130: drawn in the hero's hand whether its effect works or not), else null. */
export const epicHeld = (): string | null => { const b = save.bag[save.worn.weapon], q = b && W.D.equipment[b.id]; return q && q.tier === 4 && q.slot === 'weapon' ? q.fx ?? null : null; };

let names: { src: object; set: Set<string> } | null = null;
/** Whether `key` (a hit's stats key) is a set's, a 史诗's or a 残光's name: that hit is 跟出来的伤害 (logic/extraHit.ts). */
export function isExtra(key: string | null | undefined): boolean {
  if (!key) return false;
  if (names?.src !== W.D) names = { src: W.D, set: new Set([...Object.values(W.D.sets).map((s) => s.name), ...W.D.equipment.filter((q) => q.fx).map((q) => q.name), ...Object.values(W.D.well.boons).map((b) => b.name)]) }; // 残光 (BACKLOG 152)
  return names.set.has(key);
}
