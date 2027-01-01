// How a number over a head looks (BACKLOG 68, docs/ART.md 伤害数字的四种样子): the one function that picks its colour,
// size and mark from what kind of number it is, so the four ways of taking HP off read apart at a glance. None of these
// is a status-outline colour (docs/PILLARS.md 状态提示).
import { chainNow } from '../logic/chain';
import { W } from '../logic/state';
import { PULL } from '../logic/knives';
import { SNAP_NUM } from '../logic/numMerge';
import type { Num, NumKind } from '../logic/types';
import type { Ailment, Flaw } from '../logic/data';

/** docs/ART.md 异常状态 colours: the icons and particles (render/ailments.ts) and the damage-over-time numbers. */
export const AIL_COL: Record<Ailment, string> = { slow: '#bcd7ff', freeze: '#bcd7ff', bind: '#bcd7ff', bleed: '#b3202a', burn: '#ff8a2a', poison: '#b6e04a', break: '#b08d57', shock: '#e6d98a', feeble: '#a8a49a', fear: '#a48fb8', blind: '#c8b28a', numb: '#c08ae0' };

/**
 * `size` in logical px before the pop; `mark` 'diamond' puts a 5×5 starlight-gold diamond left of the number (百分比掉血), 'links' two links of a chain;
 * `edge` the text's outline colour (default the near-black one); `life` s before it has faded out (default 0.95);
 * `shade` a colour drawn 1 px right and down under the text (a shadow, not an outline); `dx` logical px it is moved sideways.
 */
/** `gash`: the length in logical px of the slanted white-gold gash on the number's left (破绽's 重创). */
export interface NumLook { col: string; size: number; mark?: 'diamond' | 'links'; edge?: string; life?: number; shade?: string; dx?: number; gash?: number }

/** Direct damage's size; a damage-over-time tick is one size smaller, a crit one larger (docs/ART.md). */
const DIRECT = 9, SMALL = 7;
const LOOK: Record<NumKind, NumLook> = {
  // direct damage: the hero's yellow, a crit orange and larger, a monster's hit on the hero red
  dmg: { col: '#ffd23f', size: DIRECT }, crit: { col: '#ff7a2a', size: 12 }, hurt: { col: '#ff4d4d', size: 10 },
  // damage over time: the ailment's own colour, one size smaller (流血 a step brighter over a deep-indigo shadow like
  // 代价, BACKLOG 183d, another in 308: its #b3202a was lost on the dark rooms; the icon and the drops keep it)
  bleed: { col: '#f2686c', size: SMALL, shade: '#232a4a' }, burn: { col: AIL_COL.burn, size: SMALL }, poison: { col: AIL_COL.poison, size: SMALL },
  // 百分比掉血: ivory, as large as direct damage, a starlight-gold diamond on its left
  pct: { col: '#efe3c8', size: DIRECT, mark: 'diamond' },
  // 代价 (the hero's own HP, small "-N" over the hero) and 转嫁 (on the enemy, as large as direct damage): the brighter
  // blood red over a 1 px deep-indigo shadow (BACKLOG 99: the old #b3202a was lost on the dark rooms)
  cost: { col: '#e04a52', size: SMALL, shade: '#232a4a' }, transfer: { col: '#e04a52', size: DIRECT, shade: '#232a4a' },
  // 闪避 (BACKLOG 69, 99): not a number; ivory words outlined in deep indigo, as large as direct damage and 10 px left of
  // the head so a number popping at the same time does not cover it, floating up for 0.5 s
  dodge: { col: '#efe3c8', size: DIRECT, edge: '#232a4a', life: 0.5, dx: -10 },
  lvup: { col: '#ffd36b', size: 11 }, heal: { col: '#6dff9a', size: DIRECT }, mp: { col: '#7ab8ff', size: DIRECT },
  gold: { col: '#ffe066', size: DIRECT }, note: { col: '#efe6d8', size: SMALL }, brk: { col: '#fff6d8', size: 13 },
  // 格挡 (BACKLOG 112, docs/ART.md 格挡): "格挡！" in star gold, as large as 打断！
  guard: { col: '#e8c872', size: 13, edge: '#232a4a' },
  // 你的影子 about to do a skill of the hero's (BACKLOG 165, docs/ART.md 影子学招): its name, cold cyan edged in night ink
  copy: { col: '#5fd0e0', size: 12, edge: '#0b0d18', life: 1.2 },
  // 连锁 (BACKLOG 252): which reaction of the cast it is, right of and above the damage
  chain: { col: '#fff6d8', size: 9, dx: 12 },
  // 缚链 (BACKLOG 305): what came down the chain from somebody else, iron grey, two links before it
  link: { col: '#cfd6e2', size: 8, mark: 'links' },
  // 结账 (BACKLOG 254): the whole book in one, a direct hit's edged in deep violet, larger and held (data/view.json `settle`)
  settle: { col: '#ffd23f', size: DIRECT, edge: '#3a2470' },
};
export const numLook = (k: NumKind): NumLook => LOOK[k];
/**
 * The numbers that step back while a 史诗's slow-down runs (docs/ART.md 史诗掉落让位): merged ones, 升级, the green ones of
 * healing and every number over an enemy (BACKLOG 161b). What the hero loses, 打断！, 格挡！ and 闪避 stay as they are.
 */
const YIELD: readonly NumKind[] = ['lvup', 'heal', 'dmg', 'crit', 'pct', 'transfer', 'bleed', 'burn', 'poison', 'chain', 'link', 'settle'];
export const yields = (n: Pick<Num, 'kind' | 'n'>): boolean => (n.n ?? 1) >= 2 || YIELD.includes(n.kind);
/** How fast a number floats up, logical px a second. */
const RISE = 30;
/**
 * Number `n`'s look: its kind's, and for 破绽's 重创 (BACKLOG 145, docs/ART.md 伤害数字 重创; data/epics.json `flaw.num`)
 * that look (a crit's orange stays) × `scale`, the gash `mark` px long, alive `hold` s longer.
 */
const lone = new WeakMap<Num, boolean>();
export function numLookOf(n: Num): NumLook {
  const L = LOOK[n.kind]; if (n.src === PULL) return { ...L, size: L.size * Math.min(1.5, 1 + 0.1 * ((n.n ?? 1) - 1)) }; // the more 飞刀 drawn out at once, the larger (BACKLOG 282)
  if (n.src === SNAP_NUM) { const V = W.D.view.settle; return { ...L, size: LOOK.dmg.size * V.scale, life: (L.life ?? 0.95) + V.hold }; } // 引爆 (BACKLOG 288): as large and as long as 结账's
  if (n.kind === 'settle') { const V = W.D.view.settle; return { ...L, size: L.size * V.scale, life: 0.95 + V.hold }; }
  if (n.kind === 'link') { let on = lone.get(n); if (on === undefined) lone.set(n, on = chainNow()?.on.length === 1); /* (settled as it comes up: it does not jump as the chain goes) */ if (on) return { ...L, dx: 24 }; } // alone on the chain (BACKLOG 308): beside its own blow, or it lies on the 暴击 over that
  if (n.big) return { ...L, size: L.size + 3 }; // 还礼 in it (BACKLOG 316)
  if (!n.gash) return L;
  const G = (W.D.epics.flaw as Flaw).num; return { ...L, size: L.size * G.scale, life: (L.life ?? 0.95) + G.hold, gash: G.mark };
}
/** Where "暴击" sits off a number's middle (logical px): 12 above it, but under a 重创 ("打断！" takes the room above it, docs/ART.md 重创). */
export const critLabelDy = (n: Num, size: number): number => (n.gash ? size / 2 + 4 : -12);
/** How far number `n` has floated up (logical px): a 重创's holds still for `hold` s first. */
export const numRise = (n: Num): number => Math.max(0, n.t - (n.gash ? (W.D.epics.flaw as Flaw).num.hold : n.kind === 'settle' || n.src === SNAP_NUM ? W.D.view.settle.hold : 0)) * RISE;
