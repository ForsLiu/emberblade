// The 枪手's 史诗 in hand (BACKLOG 212, docs/ART.md 枪手的史诗武器): each about 14 px, in the revolver's place (render/gunner.ts:
// +x along the barrel, the grip at 8 to 10, the 弹巢 at 11 to 14); 双枪客 holds a pair. Only a worn 史诗 is drawn.
import { W, game, save } from '../logic/state';
import { epicHeld } from '../logic/sets';
import { loadNow } from '../logic/cannonGear';
import { heartAge, mitesNow } from '../logic/clockGear';
import { sixthIn } from '../logic/pistolGear';
import { thunderFlawNow } from '../logic/thunderFlaw';
import { g, px } from './gfx';

const RED = '#e8551f', GOLD = '#c9a24a', GOLD_DK = '#7a5c34', IVORY = '#efe3c8', IVORY_DK = '#bdb4a0', STONE = '#6a6a7a', STONE_DK = '#4a4a5a', STONE_LT = '#9494a4', STAR = '#fff6d8', STAR_G = '#ffd36b', NIGHT = '#1c2034', DULL = '#4a5068', WINE = '#6e1a2a', CLOTH = '#a03048', WOOD = '#6b4a2f', WOOD_DK = '#4a3020', INK = '#10142a', CHAR = '#4a2e20', CHAR_LT = '#7a5034', EMBER = '#ff8a2a', EMBER_LT = '#ffc858', IRON = '#2c3152', IRON_LT = '#4a5078', HONEY = '#e8c872';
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
    for (let i = 0; i < 9; i++) { const v = -3 + [0, 1, 2, 3, 2, 1, 0, 1, 2][i]; px(15 + i, v, 1, 1, '#ffffff'); if (v < 0) px(15 + i, v + 1, 1, 1, STONE_DK); } // one clean zigzag, breech to muzzle
    px(11, -2, 3, 4, STONE_LT); const f = Math.floor(t * 18); for (const s of [0, Math.PI]) for (let i = 0; i < 5; i++) { const a = f * 0.5 + s + i * 0.32, r = 5 + ((i + f) % 2); px(12 + Math.cos(a) * r, -1 + Math.sin(a) * r, 1, 1, i === 4 ? '#ffffff' : STAR); } // two broken arcs going round it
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
  // 焚城 (BACKLOG 221): three rings round the barrel that never cool, the muzzle burnt black, scorched hide on the grip
  fireTrail: (t) => {
    px(8, 0, 3, 5, CHAR); px(8, 2, 3, 1, CHAR_LT); px(7, 4, 2, 2, CHAR); px(10, -3, 5, 5, STONE_DK); px(11, -2, 3, 3, STONE); px(15, -3, 11, 4, STONE); px(15, -3, 11, 1, STONE_LT); px(24, -3, 3, 4, '#1b1b22');
    for (let i = 0; i < 3; i++) { px(16 + i * 3, -4, 1, 6, STONE_DK); px(17 + i * 3, -4, 1, 6, Math.floor(t * 4 + i) % 3 ? EMBER : EMBER_LT); }
  },
  // 闷雷: short and fat, a mouth a fist would go into, bulging; the dial on its side fills with the heat pressed in
  pentThunder: (t) => {
    const k = loadNow(), w = k > 0 && Math.floor(t * 16) % 2 ? 1 : 0; px(8, 1, 3, 5, WOOD); px(8, 4, 3, 2, WOOD_DK);
    px(10, -4, 11, 8, IRON); px(12, -5 - w, 7, 10 + w * 2, IRON); px(11, -4, 9, 1, IRON_LT); px(20, -6, 4, 12, IRON); px(20, -6, 4, 1, IRON_LT); px(23, -4, 1, 8, k > 0 ? EMBER : INK);
    px(11, -4, 9, 9, GOLD); px(12, -5, 7, 11, GOLD); px(12, -4, 7, 9, INK); px(11, -3, 9, 7, INK); px(12, -3, 7, 7, IVORY); const h = Math.ceil(k * 7); if (h) px(12, 4 - h, 7, h, k >= 0.75 ? EMBER_LT : EMBER); // the dial, as tall as the gun (playtest 221)
    const q = -Math.PI * 0.85 + k * Math.PI * 0.7; for (let i = 0; i < 4; i++) px(15 + Math.cos(q) * i, 1 + Math.sin(q) * i, 1, 1, INK);
  },
  // 蜂后 (BACKLOG 222): cells of honeycomb all along it, a brass bee for a trigger guard, two or three specks about the muzzle (more while a swarm is out)
  queenBee: (t) => {
    px(8, 0, 3, 5, WOOD); px(8, 4, 3, 1, WOOD_DK); px(10, -4, 14, 7, GOLD_DK); px(10, -4, 14, 1, HONEY); for (let i = 0; i < 6; i++) { const u = 11 + i * 2, v = i % 2 ? -3 : -1; px(u, v, 2, 2, HONEY); px(u, v + (i % 2 ? 3 : -2), 1, 1, GOLD); } px(23, -3, 2, 5, GOLD); px(24, -2, 1, 3, INK);
    px(11, 4, 9, 5, INK); px(12, 5, 6, 3, STAR_G); px(13, 5, 1, 3, INK); px(15, 5, 1, 3, INK); px(17, 5, 2, 2, GOLD_DK); px(18, 5, 1, 1, STAR); px(12, 8, 2, 2, IVORY); px(15, 8, 2, 2, IVORY); px(10, 6, 1, 1, STAR); // the bee: striped, its head to the muzzle, wings hanging, a sting (BACKLOG 227)
    for (let i = 0; i < (mitesNow().length ? 5 : 3); i++) { const u = 28 + Math.round(Math.sin(t * (4 + i) + i * 2) * 5), v = -2 + Math.round(Math.cos(t * (5 + i * 0.7) + i) * 6); px(u, v, 2, 2, i % 2 ? STAR_G : HONEY); px(u - (Math.floor(t * 24 + i) % 2), v - 1, 3, 1, IVORY); }
  },
  // 发条心: a thin barrel; a window in the side of the grip, a heart of gears beating behind it; a small key on its sill. The second round lights the window
  clockHeart: (t) => {
    const lit = heartAge() < 0.25, beat = lit || (t * 1.3) % 1 < 0.18 ? 1 : 0;
    px(13, -3, 13, 2, GOLD_DK); px(13, -3, 13, 1, HONEY); px(25, -4, 1, 4, GOLD); px(9, -4, 5, 4, GOLD_DK); px(9, -4, 5, 1, HONEY); px(4, -1, 11, 11, GOLD_DK); px(4, -1, 11, 1, HONEY); px(5, 0, 9, 9, lit ? GOLD : INK);
    const k = Math.floor(t * 5) % 2, hub = lit ? STAR : STAR_G; px(7 - beat, 2 - beat, 5 + beat * 2, 5 + beat * 2, hub); for (const [u, v] of k ? [[9, 0], [9, 8], [5, 4], [13, 4]] : [[6, 1], [12, 1], [6, 7], [12, 7]]) px(u, v, 1, 1, hub); px(8, 3, 3, 3, lit ? EMBER : GOLD_DK); px(9, 4, 1, 1, STAR); // the gear of a heart, its teeth going round (BACKLOG 227)
    px(1, 4, 3, 1, HONEY); const o = k ? 3 : 2; px(-2, 4 - o, 3, o * 2 + 1, HONEY); px(-1, 4 - o + 1, 1, o * 2 - 1, INK); /* the key on its sill */ if (lit) { g.globalAlpha *= 0.35; px(2, -4, 15, 15, STAR_G); g.globalAlpha = 1; }
  },
  // 六响 (BACKLOG 223): six barrels in a bundle, the sixth longer and star gold; six slots of different lengths cut in the drum. The gold one shines as its turn comes
  sixShot: (t) => {
    const k = sixthIn(), hot = k === 1; px(8, 0, 3, 5, WOOD); px(8, 4, 3, 1, WOOD_DK); px(10, -4, 4, 8, STONE_DK); px(10, -4, 4, 1, STONE_LT); for (let i = 0; i < 6; i++) px(11, -3 + i, 1 + (i % 3), 1, i < 6 - k ? STAR_G : INK);
    px(14, -5, 9, 11, INK); for (let i = 0; i < 5; i++) { const y = [-5, -3, 1, 3, 5][i]; px(14, y, 9, 1, i < 2 ? STONE_LT : i < 4 ? STONE : STONE_DK); } px(17, -5, 1, 11, STONE_DK); // five thin barrels, ink between them, one band
    px(14, -1, 17, 1, STAR_G); px(14, 0, 17, 1, GOLD); px(30, -2, 1, 4, hot && Math.floor(t * 14) % 2 ? STAR : STAR_G); if (hot) px(20 + Math.floor((t * 30) % 9), -1, 2, 1, STAR); // the sixth, far out in front
  },
  // 回头客: polished wood, bands of dark gold, the barrel hooked round at its end so that the mouth looks back
  comeBack: (t) => {
    px(8, 0, 3, 5, WOOD_DK); px(7, 4, 3, 2, WOOD); px(10, -3, 5, 5, WOOD); px(11, -2, 3, 3, GOLD_DK); px(12, -1, 1, 1, HONEY); px(15, -2, 9, 3, WOOD); px(15, -2, 9, 1, '#a8764a'); for (const x of [16, 21]) px(x, -3, 1, 5, GOLD);
    px(24, -4, 3, 4, WOOD); px(26, -7, 2, 5, WOOD); px(26, -7, 1, 4, '#a8764a'); px(22, -8, 5, 2, WOOD); px(22, -8, 5, 1, '#a8764a'); px(21, -9, 1, 4, GOLD); px(20, -8, 1, 2, INK); if (Math.floor(t * 1.5) % 4 === 0) px(17 + Math.floor((t * 9) % 6), -2, 1, 1, STAR);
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
  orbit: { S: IVORY_DK, L: '#ffffff', G: STAR_G, H: STAR, W: IVORY, D: IVORY_DK },
  queenBee: { S: GOLD_DK, L: HONEY, G: GOLD, H: HONEY, W: WOOD, D: GOLD }, clockHeart: { S: GOLD_DK, L: HONEY, G: STAR_G, H: STAR, W: GOLD_DK, D: STAR_G },
  sixShot: { S: STONE, L: STAR_G, G: STONE_DK, H: STAR, W: WOOD, D: WOOD_DK }, comeBack: { S: WOOD, L: '#a8764a', G: GOLD, H: HONEY, W: WOOD_DK, D: GOLD },
  fireTrail: { S: STONE_DK, L: EMBER, G: STONE, H: EMBER_LT, W: CHAR, D: CHAR_LT }, pentThunder: { S: IRON, L: IRON_LT, G: GOLD, H: IRON_LT, W: WOOD, D: WOOD_DK }, flaw: { S: NIGHT, L: DULL, G: '#2a3050', H: DULL, W: WINE, D: CLOTH },
};
