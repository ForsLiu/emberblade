// What a 骑士 has in hand (BACKLOG 315, docs/ART.md M11 落地·骑士): a one-handed sword half as wide as the 剑士's, a scratched round shield on the other arm. How he moves with them:
// render/shieldCards.ts; his own body: render/shieldOutfit.ts.
import { g, px } from './gfx';
import { game } from '../logic/state';
import { lampFresh, lampOn } from '../logic/shieldYard';
import { INK_LINE } from './figure';
import { IRON as STEEL, LEATHER } from './heroBody';

const BLADE = ['#e6ebf2', '#b4bac8'] as const, HIDE = LEATHER[0], BRASS = '#b08d57', SCRATCH = '#b4bac8';
/** How long the sword is from the hand, px (the 剑士's: render/swordArm.ts). */
export const SIDE_SWORD = 24;

/** The sword along +x from the hand, where the 剑士's lies. */
export function sideSword(): void {
  px(11, -2, 18, 4, INK_LINE); px(5, -1, 4, 2, HIDE); px(9, -3, 2, 6, BRASS); px(11, -1, 17, 2, BLADE[0]); px(11, 1, 16, 1, BLADE[1]); px(28, -1, 2, 1, BLADE[0]);
}
const ROWS: readonly (readonly [number, number])[] = [[-7, 3], [-6, 5], [-5, 6], [-4, 7], [-3, 7], [-2, 8], [-1, 8], [0, 8], [1, 8], [2, 7], [3, 7], [4, 6], [5, 5], [6, 3]];
/** The round shield about its middle, `wide` of it seen (1: its face, 0.4: nearly its edge; the rim is the far side then), over 1 nearer to us; `tilt`: turned. */
export function roundShield(x: number, y: number, wide: number, lamp: Lamp | null = null, tilt = 0, steel: readonly string[] = STEEL): void {
  x = Math.round(x); y = Math.round(y);
  if (tilt || wide > 1) { g.save(); g.translate(x, y); g.rotate(tilt); if (wide > 1) g.scale(wide, wide); roundShield(0, 0, Math.min(1, wide), lamp, 0, steel); g.restore(); return; }
  for (const [dy, half] of ROWS) { const w = Math.max(2, Math.round(half * wide)) + 1; px(x - w, y + dy, w * 2, 1, INK_LINE); } px(x - Math.round(3 * wide), y - 8, Math.round(6 * wide), 1, INK_LINE); px(x - Math.round(3 * wide), y + 7, Math.round(6 * wide), 1, INK_LINE); // iron on iron: an edge round it
  for (const [dy, half] of ROWS) { const w = Math.max(2, Math.round(half * wide)); px(x - w, y + dy, w * 2, 1, steel[2]); if (w > 2 && dy > -7 && dy < 6) { px(x - w + 1, y + dy, w * 2 - 2, 1, steel[1]); } }
  for (let i = -5; i <= 4; i++) px(x - Math.max(1, Math.round((6 - Math.abs(i) * 0.5) * wide)), y + i, 1, 1, steel[0]); // the light on its near rim
  const own = lampOn(), fresh = lampFresh(), lit = fresh < 1.6 ? 3 : lamp && !(lamp.blink && Math.floor(game.atime * 8) % 2) ? lamp.tier : 0; // (just painted, it burns a moment)
  if (wide < 0.6) { px(x - 1, y - 2, 2, 4, lit ? FLAME[lit] : BRASS); return; }
  px(x - 5, y - 3, 1, 3, SCRATCH); px(x - 4, y - 2, 1, 3, SCRATCH); if (own) lantern(x, y, lit); else glowScratch(x, y, lit); if (fresh < 0.8) { const q = fresh / 0.8; px(x - 2, y - 6 - Math.round(q * 6), 1, 2, FLAME[2]); px(x + 3, y - 3 - Math.round(q * 9), 1, 2, FLAME[3]); } px(x + 3, y + 1, 1, 3, steel[2]); px(x + 2, y + 3, 1, 2, steel[2]);
}
/** What is on the shield (logic/gift.ts giftNow), as it is drawn. */
export interface Lamp { tier: 0 | 1 | 2 | 3; blink: boolean }
export const FLAME = [LEATHER[1], '#e07a2a', '#ffb347', '#ffe2a0'] as const;
/** Before it has its lantern (「戈德温的盾」, BACKLOG 317): a rivet where the emblem was scraped off; what the shield has taken glows in the scratches. */
function glowScratch(x: number, y: number, lit: 0 | 1 | 2 | 3): void {
  const c = lit ? FLAME[lit] : SCRATCH; if (lit) { const r = 2 + lit; px(x - r, y - r + 1, r * 2, r * 2 - 2, FLAME[1]); } for (let i = -3; i <= 3; i++) { px(x + i, y + i, 1, 1, c); px(x + i, y - i + 1, 1, 1, c); } px(x - 1, y, 2, 2, lit > 1 ? '#fff6d8' : BRASS);
}
/** The little lantern on its face: dark, or burning one step higher with what the shield has taken (docs/ART.md 还礼). */
function lantern(x: number, y: number, lit: 0 | 1 | 2 | 3): void {
  px(x + 1, y - 6, 2, 1, BRASS); px(x, y - 5, 4, 1, BRASS); px(x - 1, y - 4, 5, 3, FLAME[0]); px(x - 2, y - 1, 5, 4, FLAME[0]); px(x - 3, y + 3, 5, 1, BRASS); px(x, y - 1, 1, 3, BRASS); /* painted by hand, askew */
  if (lit === 1) { px(x - 1, y + 1, 3, 2, FLAME[1]); px(x, y, 1, 1, FLAME[2]); } else if (lit === 2) { px(x - 1, y - 1, 3, 4, FLAME[2]); px(x, y - 2, 1, 2, FLAME[2]); px(x, y + 1, 1, 2, FLAME[3]); } else if (lit === 3) { px(x - 4, y - 3, 9, 6, FLAME[1]); px(x - 3, y - 5, 7, 1, FLAME[1]); px(x - 3, y + 4, 7, 1, FLAME[1]); px(x - 2, y - 3, 5, 6, FLAME[2]); px(x - 1, y - 2, 3, 5, FLAME[3]); px(x, y - 1, 1, 3, '#fff6d8'); px(x - 4, y - 1, 1, 2, FLAME[2]); px(x + 4, y - 1, 1, 2, FLAME[2]); }
}
/** … flat under his feet: seen from the side. */
export function shieldFlat(x: number, y: number): void { px(x - 11, y - 1, 22, 4, INK_LINE); px(x - 10, y - 1, 20, 1, STEEL[0]); px(x - 9, y, 18, 1, STEEL[1]); px(x - 6, y + 1, 12, 1, STEEL[2]); px(x - 2, y + 2, 4, 1, BRASS); }
