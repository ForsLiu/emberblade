// The 枪手's 史诗 in hand (BACKLOG 212, docs/ART.md 枪手的史诗武器): each about 14 px, in the revolver's place (render/gunner.ts:
// +x along the barrel, the grip at 8 to 10, the 弹巢 at 11 to 14); 双枪客 holds a pair. Only a worn 史诗 is drawn.
import { W, game, save } from '../logic/state';
import { epicHeld } from '../logic/sets';
import { thunderFlawNow } from '../logic/thunderFlaw';
import { g, px } from './gfx';

const RED = '#e8551f', GOLD = '#c9a24a', GOLD_DK = '#7a5c34', IVORY = '#efe3c8', IVORY_DK = '#bdb4a0', STONE = '#6a6a7a', STONE_DK = '#4a4a5a', STONE_LT = '#9494a4', STAR = '#fff6d8', STAR_G = '#ffd36b', NIGHT = '#1c2034', DULL = '#4a5068', WINE = '#6e1a2a', CLOTH = '#a03048', WOOD = '#6b4a2f', WOOD_DK = '#4a3020', INK = '#10142a';
/** How long 冷枪 flares when an interrupt lands (s). */
const FLARE = 0.15;

const LOOKS: Record<string, (t: number) => void> = {
  // 礼花: a short tube pasted over with stripes of paper, its muzzle folded open like petals, a ribbon on the grip
  meteorRain: (t) => {
    px(8, 0, 3, 5, WOOD); const w = Math.round(Math.sin(t * 5)); px(6, 4, 2, 1, RED); px(5 - w, 5, 2, 1, RED); px(4, 6 + w, 1, 2, GOLD); px(7, 5, 1, 2, IVORY);
    px(10, -3, 10, 6, IVORY); for (const [x, c] of [[10, RED], [13, GOLD], [16, RED], [19, GOLD]] as const) px(x, -3, 2, 6, c); px(10, 2, 10, 1, GOLD_DK);
    px(20, -4, 2, 2, RED); px(20, 2, 2, 2, RED); px(21, -5, 2, 2, IVORY); px(21, 3, 2, 2, IVORY); px(22, -2, 2, 1, GOLD); px(22, 1, 2, 1, GOLD); px(20, -2, 1, 4, INK);
  },
  // 惊雷: stone grey, a zigzag of silver down the barrel, thin arcs crawling round the 弹巢
  thunder: (t) => {
    px(8, 0, 3, 3, WOOD); px(8, 3, 2, 2, WOOD_DK); px(10, -3, 5, 5, STONE_DK); px(15, -3, 9, 4, STONE); px(15, -3, 9, 1, STONE_LT); px(22, -4, 1, 1, STONE_LT);
    for (let i = 0; i < 8; i++) px(16 + i, i % 4 < 2 ? -2 + (i % 2) : -1 + (i % 2) * -1, 1, 1, IVORY);
    px(11, -2, 3, 4, STONE_LT); const f = Math.floor(t * 18); for (let i = 0; i < 3; i++) { const k = (f + i * 5) % 8, a = (k / 8) * Math.PI * 2; px(12 + Math.cos(a) * 4, -1 + Math.sin(a) * 4, k % 2 ? 2 : 1, 1, STAR); }
  },
  // 流萤: slender ivory, a clear 弹巢 with six points of light going slowly round, one drifting at the muzzle
  orbit: (t) => {
    px(8, 0, 2, 3, IVORY_DK); px(8, 3, 2, 2, IVORY_DK); px(10, -2, 5, 3, IVORY); px(15, -2, 10, 2, IVORY); px(15, -2, 10, 1, '#ffffff'); px(14, 0, 9, 1, IVORY_DK);
    px(10, -4, 6, 7, '#5a6a88'); px(11, -3, 4, 5, '#2a3450'); for (let i = 0; i < 6; i++) { const a = t * 1.6 + (i / 6) * Math.PI * 2; px(12.5 + Math.cos(a) * 2, -1 + Math.sin(a) * 2.4, 1, 1, i % 2 ? STAR_G : STAR); }
    px(26 + Math.round(Math.sin(t * 2) * 1.5), -2 + Math.round(Math.cos(t * 3)), 2, 2, STAR_G);
  },
  // 冷枪: near black with no shine, a very long barrel, wine-red cloth on the grip; an interrupt flares all of it once
  flaw: () => {
    const f = thunderFlawNow().flare, lit = f >= 0 && f < FLARE;
    px(8, 0, 3, 5, WINE); px(8, 1, 3, 1, CLOTH); px(8, 3, 3, 1, CLOTH); px(7, 5, 2, 2, CLOTH);
    px(10, -3, 5, 5, NIGHT); px(10, -3, 5, 1, DULL); px(15, -3, 15, 3, NIGHT); px(15, -3, 15, 1, DULL); px(29, -4, 1, 1, DULL); px(11, -1, 3, 2, DULL);
    if (lit) { g.globalAlpha = 1 - f / FLARE; px(8, 0, 3, 5, STAR); px(10, -3, 5, 5, STAR); px(15, -3, 15, 3, '#ffffff'); g.globalAlpha = 1; }
  },
};
const worn = (): ((t: number) => void) | undefined => { const b = save.bag[save.worn.weapon]; return b && W.D.equipment[b.id]?.cls === 'gunner' ? LOOKS[epicHeld() ?? ''] : undefined; };
export const epicGunHeld = (): boolean => !!worn();
/** Draws the 史诗 gun in the hero's hand; false when they wear none (the caller draws the plain revolver). */
export function drawEpicGun(): boolean {
  const f = worn(); if (!f) return false;
  f(game.atime); return true;
}
/** On the equipment icon: the barrel's, the 弹巢's and the grip's colours, and a light along it. */
export const GUN_LOOK: Record<string, { S: string; L: string; G: string; H: string; W: string; D: string }> = {
  meteorRain: { S: RED, L: IVORY, G: GOLD, H: RED, W: WOOD, D: GOLD }, thunder: { S: STONE_DK, L: IVORY, G: STONE, H: STAR, W: WOOD, D: WOOD_DK },
  orbit: { S: IVORY_DK, L: '#ffffff', G: STAR_G, H: STAR, W: IVORY, D: IVORY_DK }, flaw: { S: NIGHT, L: DULL, G: '#2a3050', H: DULL, W: WINE, D: CLOTH },
};
