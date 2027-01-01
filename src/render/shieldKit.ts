// What a 骑士 has in hand and how he strikes with it (BACKLOG 315, docs/ART.md M11 落地·骑士, 剑盾的动作): a one-handed sword half as wide as the 剑士's, a scratched round shield on the other arm.
// His own body and the rest of his moves come with BACKLOG 320; until then he stands and walks as the 剑士 does. The words of a card: render/swordCards.ts.
import { px } from './gfx';
import { game } from '../logic/state';
import { card, CARDS, pose, STILL, type Card } from './swordCards';
import { ramNow } from '../logic/shieldman';
import { heldNow } from '../logic/held';
import { lampFresh, lampOn } from '../logic/shieldYard';
import { GUARD } from './swordSkills';
import type { Hero } from '../logic/types';

const STEEL = ['#d9dee8', '#9aa2b4', '#626a7e'] as const, HIDE = '#6b4f3a', BRASS = '#b08d57', SCRATCH = '#b4bac8';
/** How long the sword is from the hand, px (the 剑士's: render/swordArm.ts). */
export const SIDE_SWORD = 24;

/** The sword along +x from the hand, where the 剑士's lies. */
export function sideSword(): void {
  px(5, -1, 4, 2, HIDE); px(9, -3, 2, 6, BRASS); px(11, -1, 17, 2, STEEL[0]); px(11, 1, 16, 1, STEEL[1]); px(28, -1, 2, 1, STEEL[0]);
}
const ROWS: readonly (readonly [number, number])[] = [[-7, 3], [-6, 5], [-5, 6], [-4, 7], [-3, 7], [-2, 8], [-1, 8], [0, 8], [1, 8], [2, 7], [3, 7], [4, 6], [5, 5], [6, 3]];
/** The round shield about its middle, `wide` of it seen (1: its face, 0.4: nearly its edge; the rim is the far side then). */
export function roundShield(x: number, y: number, wide: number, lamp: Lamp | null = null): void {
  x = Math.round(x); y = Math.round(y);
  for (const [dy, half] of ROWS) { const w = Math.max(2, Math.round(half * wide)); px(x - w, y + dy, w * 2, 1, STEEL[2]); if (w > 2 && dy > -7 && dy < 6) { px(x - w + 1, y + dy, w * 2 - 2, 1, STEEL[1]); } }
  for (let i = -5; i <= 4; i++) px(x - Math.max(1, Math.round((6 - Math.abs(i) * 0.5) * wide)), y + i, 1, 1, STEEL[0]); // the light on its near rim
  const own = lampOn(), fresh = lampFresh(), lit = fresh < 1.6 ? 3 : lamp && !(lamp.blink && Math.floor(game.atime * 8) % 2) ? lamp.tier : 0; // (just painted, it burns a moment)
  if (wide < 0.6) { px(x - 1, y - 2, 2, 4, lit ? FLAME[lit] : BRASS); return; }
  px(x - 5, y - 3, 1, 3, SCRATCH); px(x - 4, y - 2, 1, 3, SCRATCH); if (own) lantern(x, y, lit); else glowScratch(x, y, lit); if (fresh < 0.8) { const q = fresh / 0.8; px(x - 2, y - 6 - Math.round(q * 6), 1, 2, FLAME[2]); px(x + 3, y - 3 - Math.round(q * 9), 1, 2, FLAME[3]); } px(x + 3, y + 1, 1, 3, STEEL[2]); px(x + 2, y + 3, 1, 2, STEEL[2]);
}
/** What is on the shield (logic/gift.ts giftNow), as it is drawn. */
export interface Lamp { tier: 0 | 1 | 2 | 3; blink: boolean }
const FLAME = ['#3c3a46', '#e07a2a', '#ffb347', '#ffe2a0'] as const;
/** Before it has its lantern (「戈德温的盾」, BACKLOG 317): a rivet where the emblem was scraped off; what the shield has taken glows in the scratches. */
function glowScratch(x: number, y: number, lit: 0 | 1 | 2 | 3): void {
  const c = lit ? FLAME[lit] : SCRATCH; if (lit) { const r = 2 + lit; px(x - r, y - r + 1, r * 2, r * 2 - 2, FLAME[1]); } for (let i = -3; i <= 3; i++) { px(x + i, y + i, 1, 1, c); px(x + i, y - i + 1, 1, 1, c); } px(x - 1, y, 2, 2, lit > 1 ? '#fff6d8' : BRASS);
}
/** The little lantern on its face: dark, or burning one step higher with what the shield has taken (docs/ART.md 还礼). */
function lantern(x: number, y: number, lit: 0 | 1 | 2 | 3): void {
  px(x - 1, y - 5, 2, 1, BRASS); px(x - 2, y - 4, 5, 1, BRASS); px(x - 2, y - 3, 5, 6, FLAME[0]); px(x - 2, y + 3, 5, 1, BRASS);
  if (lit === 1) { px(x - 1, y + 1, 3, 2, FLAME[1]); px(x, y, 1, 1, FLAME[2]); } else if (lit === 2) { px(x - 1, y - 1, 3, 4, FLAME[2]); px(x, y - 2, 1, 2, FLAME[2]); px(x, y + 1, 1, 2, FLAME[3]); } else if (lit === 3) { px(x - 4, y - 3, 9, 6, FLAME[1]); px(x - 3, y - 5, 7, 1, FLAME[1]); px(x - 3, y + 4, 7, 1, FLAME[1]); px(x - 2, y - 3, 5, 6, FLAME[2]); px(x - 1, y - 2, 3, 5, FLAME[3]); px(x, y - 1, 1, 3, '#fff6d8'); px(x - 4, y - 1, 1, 2, FLAME[2]); px(x + 4, y - 1, 1, 2, FLAME[2]); }
}
/** Where the shield is this moment beside the empty hand (`u`, `v`) and how much of its face shows: before him in 盾砸 and 冲锋, under his feet in 坠盾. */
export function shieldAt(h: Hero, u: number, v: number): { x: number; y: number; wide: number; flat?: true } {
  const k = h.state === 'move' ? h.mkey : null, t = h.mt;
  if (k === 'air') return { x: 1, y: h.slammed ? -2 : 1, wide: 1, flat: true };
  if (k === 'dash') return { x: u + 3, y: v, wide: ramNow()?.stop || t > h.move!.hits![0].t ? 0.9 : 0.55 };
  if (k === 'atk3') return { x: u + 2, y: v, wide: t < h.move!.hits![0].t - 0.06 ? 0.8 : 0.5 };
  if (k === 'bash') return { x: u + 2, y: v, wide: t < h.move!.hits![0].t - 0.05 ? 0.7 : 0.55 }; // (its rim strikes, not its face)
  if (k === 'maul') return h.slammed ? { x: u + 3, y: t > 0.7 ? v : -6, wide: 0.45 } : { x: u, y: v - 2, wide: 0.85 }; // (its rim goes into the floor)
  if (k === 'sunder') return { x: -7, y: -22, wide: 0.5 }; // (both hands on the sword)
  if (k === 'chains') return { x: -8, y: -23, wide: 0.5 }; // on his back: a handful of chain in each
  if (k === 'dragonBreath') return { x: u + 2, y: v, wide: t < h.move!.multi!.from - 0.04 || t > h.move!.multi!.to ? 1 : 0.7 };
  if (k === 'dragonRush') return { x: u, y: v + 1, wide: 0.55 };
  if (k === 'swath') return { x: -7, y: -23 + (h.move!.hits![0].t > t ? 2 : 0), wide: 0.5 }; // on his back: both hands on the sword
  if (h.state === 'charge') return heldNow()?.k === 'revive' ? { x: u + 2, y: v + 2, wide: 0.7 } : { x: u, y: v + 2, wide: 0.8 };
  if (h.state === 'guard') return { x: u + 1, y: v, wide: 1 };
  return { x: u + 1, y: v + 1, wide: k === 'atk2' ? 0.7 : 0.9 };
}
/** … flat under his feet: seen from the side. */
export function shieldFlat(x: number, y: number): void { px(x - 9, y - 1, 18, 1, STEEL[0]); px(x - 8, y, 16, 1, STEEL[1]); px(x - 5, y + 1, 10, 1, STEEL[2]); }

const dark = (c: Card): Card => ({ ...c, light: [] });
/** 直劈 short and straight down; 反削 out from behind the shield; 盾砸 and 冲锋 behind it, 坠盾 on it: no light of a blade in those. */
export const SHIELD_CARDS: Record<string, Card> = {
  ...CARDS,
  atk1: card('0.05 竖3.9 伸8 倾-3 沉2 扭-0.6 腿5/-6 手12,-22', '0.11! 竖6.3 伸13 倾5 沉4 扭0.2 腿10/-8 手7,-21', '0.16 竖6.9 伸12 倾5 沉5 扭0.4 腿10/-8 手5,-20'),
  atk2: card('0.06 斜挑2.5 伸7 倾2 沉5 扭-1 腿6/-6 手11,-20', '0.12! 平0 伸14 倾5 沉3 扭0.3 腿10/-8 手1,-21', '0.17 平-1.3 伸13 倾4 沉2 扭1 腿9/-8 手-6,-21'),
  atk3: dark(card('0.12 竖3.0 伸7 倾-5 沉7 扭0.6 腿5/-6 手4,-21', '0.20! 竖2.8 伸9 倾10 沉4 扭-1 腿15/-11 手21,-23', '0.28 竖2.8 伸9 倾9 沉5 扭-1 腿15/-10 手20,-22', '0.42 竖2.6 伸9 倾4 沉4 扭-0.5 腿10/-8 手12,-20')),
  dash: dark(card('0.04 竖2.9 伸8 倾9 沉7 扭-0.8 腿9/-10 手14,-22', '0.28! 竖2.9 伸8 倾11 沉6 扭-1 腿13/-12 手17,-22', '0.36 竖2.7 伸9 倾2 沉4 扭0 腿11/-9 手13,-27')),
  bash: dark(card('0.06 竖2.7 伸7 倾7 沉9 扭0.4 腿9/-8 手11,-9', '0.12! 竖2.9 伸9 倾-2 沉-2 扭-1 腿8/-6 提0/3 手15,-43', '0.20 竖2.9 伸9 倾-3 沉-1 扭-0.9 腿8/-6 提0/2 手13,-44', '0.30 竖2.5 伸8 倾4 沉4 扭-0.5 腿12/-8 手13,-23')),
  maul: dark(card('0.07 握9,-12 竖1.57 空 倾6 沉9 腿9/-7 手14,-12', '0.16 握6,-44 空 倾-4 沉-1 腿7/-3 提8/3 手9,-48', '0.34 握0,-46 空 倾-8 沉-2 腿9/3 提11/8 手3,-51', '0.44 握10,-34 空 倾5 沉0 腿10/-2 提7/6 手14,-36', '0.47 握15,-9 空 倾14 沉13 腿14/-11 手19,-9', '0.66 握15,-9 空 倾12 沉13 腿14/-11 手19,-9', '0.80 握11,-20 空 倾4 沉5 腿10/-8 手13,-20')),
  swath: { ...dark(card('0.14 平2.7 高18 伸10 倾-3 沉7 扭-1 腿9/-8 双', '0.24! 平0 高19 伸13 倾4 沉6 扭0 腿12/-9 双', '0.56! 平0 高25 伸14 倾3 沉4 扭0 腿11/-9 双', '0.92! 平0 高30 伸15 倾6 沉4 扭0 腿14/-11 双', '1.00 平-1.9 高28 伸14 倾6 沉5 扭1 腿14/-11 双', '1.14 插15 倾7 沉8 腿12/-9 双')), whirl: [0.24, 0.92, 2] },
  sunder: { ...card('0.10 平2.9 高27 伸7 倾-4 沉4 扭-1 腿7/-7 双', '0.15 斜落-2.5 伸9 倾-5 沉1 扭-0.9 腿6/-6 双', '0.20! 斜落0.15 伸14 倾6 沉5 扭0.2 腿14/-10 双', '0.27 斜落0.2 伸14 倾7 沉6 扭0.2 腿14/-10 双', '0.33 斜落1.15 伸13 倾9 沉8 扭0.8 腿14/-10 双', '0.44 竖0.9 伸10 倾-2 沉5 扭0.6 腿5/-10 双'), heavy: true },
  chains: dark(card('0.10 握-9,-26 竖2.4 空 倾-5 沉4 扭-1 腿7/-8 手-10,-20', '0.18! 握19,-28 空 倾9 沉5 扭0.6 腿15/-10 手17,-20', '0.24 握17,-25 空 倾4 沉6 扭0.3 腿13/-11 手15,-19', '0.34 握2,-19 空 倾-9 沉10 扭-0.8 腿14/-9 手4,-15', '0.44 握3,-18 空 倾-7 沉8 扭-0.6 腿12/-9 手5,-15')),
  dragonBreath: dark(card('0.12 竖2.7 伸7 倾6 沉8 扭-0.6 腿9/-7 手9,-19', '0.18 竖2.5 伸8 倾-7 沉5 扭-1 腿12/-10 手15,-24', '0.36 竖2.5 伸8 倾-9 沉6 扭-1 腿14/-11 手14,-25', '0.54 竖2.5 伸8 倾-8 沉6 扭-1 腿14/-11 手15,-24', '0.62 竖1.9 伸8 倾1 沉4 扭-0.3 腿8/-7 手11,-14')),
  dragonRush: dark(card('0.05 刺0 伸3 倾5 沉9 扭-1 腿10/-10 手12,-20', '0.10 刺0 伸13 倾13 沉8 扭0.8 腿13/-15 手-9,-24', '0.26 刺0 伸14 倾14 沉8 扭-0.6 腿12/-16 手-6,-20', '0.42 刺0 伸14 倾13 沉8 扭0.8 腿14/-15 手-9,-24', '0.44! 刺0 伸15 倾8 沉7 扭0.6 腿16/-11 手-9,-25', '0.56 刺0.05 伸13 倾4 沉5 扭0.3 腿12/-8 手-4,-22')),
  lightHammer: dark(card('0.04 握15,-36 竖1.57 空 倾8 沉4 腿12/-9 手7,-18', '0.08 握19,-14 空 倾12 沉8 腿14/-10 手4,-17', '0.24 握17,-13 空 倾10 沉8 腿14/-10 手5,-17')),
  revive: dark(card('0.16 握10,-20 竖1.57 空 倾3 沉5 腿8/-7 手11,-18')),
  air: { ...dark(card('0.05 竖-1.3 伸9 倾0 沉3 腿4/-3 提10/9 手-8,-32', '0.12! 竖-1.1 伸10 倾2 沉8 腿6/-6 手-9,-26', '0.30 竖0.5 伸9 倾3 沉4 腿7/-7 手8,-19')), air: true },
};
/** 审判之锤 held (the open hand over his head, lower and lower under it), 复苏 (on one knee, his forehead on the shield; the shoulders up with each beat) (BACKLOG 318; all of his body: 320). */
export const SHIELD_HELD = { hammer: [pose('握7,-47 竖1.57 空 倾-2 沉0 腿6/-6 手9,-18'), pose('握6,-42 竖1.57 空 倾2 沉6 腿10/-9 手9,-15')], pray: [pose('握11,-19 竖1.57 空 跪 倾6 沉10 腿8/-8 手11,-17'), pose('握11,-22 竖1.57 空 跪 倾4 沉7 腿8/-8 手11,-19')] } as const;
/** 举盾 (BACKLOG 316): set down before him, he small behind it, the sword back and ready; a blow taken on it; a 完美 one knocked away. */
export const SHIELD_GUARD: typeof GUARD = { up: pose('竖2.5 伸7 倾2 沉3 腿6/-6 手9,-20'), hold: pose('竖2.35 伸6 倾4 沉6 扭-0.4 腿9/-8 手13,-20'), hit: pose('竖2.4 伸6 倾-2 沉7 扭-0.2 腿11/-10 手9,-21'), perfect: pose('竖2.9 伸9 倾7 沉3 扭-1 腿13/-9 手20,-27') };
/** At rest: the shield before the left leg, the sword's point to the floor. */
const IDLE = ['竖1.0 倾0 沉0 腿4/-4 手9,-18', '竖1.02 沉1 扭-0.2 腿4/-4 手9,-17', '竖1.04 沉1 扭-0.3 腿4/-4 手9,-17', '竖1.02 沉1 扭-0.2 腿4/-4 手9,-17'].map((l) => pose(l));
export const SHIELD_STILL: typeof STILL = { ...STILL, idle: IDLE, run: pose('平2.6 高12 伸9 倾6 沉2 扭-0.6 手12,-23') };
