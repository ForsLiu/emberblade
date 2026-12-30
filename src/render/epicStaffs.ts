// The 魔法师's 史诗 in hand (BACKLOG 257, docs/ART.md 魔法师的史诗武器): each about 26 px, in the plain 法杖's place (render/mage.ts drawStaff:
// +x along the wood, the hand at 7 to 12, the head round 27). The head is another shape, so the crystal's three lights are three points on it.
// And their pictures as equipment icons (render/gearIcons.ts). Only a worn 史诗 is drawn.
import { W, game, save } from '../logic/state';
import { epicHeld } from '../logic/sets';
import { crystalNow } from '../logic/crystal';
import { phaseTurn } from '../logic/elementGear';
import { glassNow } from '../logic/chronoGear';
import { thunderFlawNow } from '../logic/thunderFlaw';
import { g, px } from './gfx';
import type { Pix } from './pix';

/** Star gold a shade darker than a light that is on, for what lies next to the lights. */
const HEAP = '#c08a3a';
const IVORY = '#efe3c8', IVORY_DK = '#bdb4a0', STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#b08d57', STONE = '#6a6a7a', STONE_DK = '#4a4a5a', STONE_LT = '#9494a4', COPPER = '#c9a24a', WOOD = '#6b4a2f', WOOD_LT = '#94693f', WOOD_DK = '#4a3020', NIGHT = '#1c2034', DULL = '#3a4060', WINE = '#6e1a2a', WINE_LT = '#a03048', OFF = '#2d3f7c', INK = '#10142a', CLOTH = '#cfc8cc';
const THUNDER_TIP = '#e6d98a', BRASS = '#c9a24a', BRASS_DK = '#7a5c2a';
/** How long 哑钟 flares when an interrupt lands (s). */
const FLARE = 0.15;

/** The wood of it: lit above, dark at the butt, `grip` round the hand. */
function shaft(c: string, lt: string, dk: string, grip: string): void { px(-2, -1, 26, 2, c); px(-2, -1, 26, 1, lt); px(-3, -1, 1, 2, dk); px(7, -1, 5, 2, grip); px(8, 0, 1, 1, dk); }
/** The crystal's three lights, at `at`: dark blue until they are lit. */
function lights(at: readonly (readonly [number, number])[]): void { const n = crystalNow()?.lit ?? 0; at.forEach(([x, y], i) => { px(x, y, 2, 2, n > i ? (i === 2 ? STAR : GOLD) : OFF); if (n > i) px(x, y, 1, 1, '#ffffff'); }); }
/** Turns the drawing, a quarter at a time, so that +y is as near to down on the screen as it gets; `f` draws round (0, 0) at `x` along the staff. */
function hang(x: number, f: () => void): void {
  const [b, d] = (g as unknown as Partial<Pix>).fall?.() ?? [0, 1], turns = [0, 1, 2, 3].map((q) => (q * Math.PI) / 2), down = (q: number): number => d * Math.cos(q) - b * Math.sin(q);
  g.save(); g.translate(x, 0); g.rotate(turns.reduce((p, q) => (down(q) > down(p) + 1e-6 ? q : p))); f(); g.restore();
}

const LOOKS: Record<string, (t: number) => void> = {
  // 星尘: slender and ivory, a small open bowl heaped with stardust that spills as it goes, more of it in a swing
  meteorRain: (t) => {
    shaft(IVORY, '#ffffff', IVORY_DK, '#d8ccb0'); px(22, -2, 2, 4, GOLD_DK);
    px(24, -4, 3, 8, IVORY_DK); px(24, -4, 2, 8, IVORY); px(26, -6, 3, 2, IVORY); px(26, 4, 3, 2, IVORY_DK); px(27, -4, 2, 8, HEAP); px(29, -2, 1, 4, HEAP); lights([[27, -4], [28, -1], [27, 2]]);
    const a = g.globalAlpha, n = W.hero?.state === 'move' ? 9 : 4; for (let i = 0; i < n; i++) { const u = (t * 1.3 + i / n) % 1, big = n > 4 ? 3 : 2, X = 29 + u * 14 - (i % 3) * 9 * u, Y = Math.round(Math.sin(i * 2.4) * 8 * (0.5 + u)); g.globalAlpha = a * (1 - u * u); if (i % 3 === 0) { px(X - 1, Y, big + 2, 1, STAR); px(X + (big >> 1), Y - 2, 1, 5, STAR); } else px(X, Y - 1, big, big, i % 2 ? STAR : GOLD); } // (BACKLOG 272: grains of a pixel or two were lost in a swing) g.globalAlpha = a;
  },
  // 晴雷: grey, copper wire wound along it, two prongs and an arc that never stops jumping between them
  thunder: (t) => {
    shaft(STONE, STONE_LT, STONE_DK, STONE_DK); for (const x of [1, 4, 14, 17, 20]) { px(x, -1, 1, 2, COPPER); px(x + 1, 0, 1, 1, '#7a5a22'); }
    px(22, -2, 3, 4, STONE_DK); px(23, -5, 3, 4, STONE); px(23, 1, 3, 4, STONE_DK); px(25, -6, 7, 2, STONE_LT); px(25, 4, 7, 2, STONE);
    const f = Math.floor(t * 14); for (let i = 0; i < 8; i++) { const j = (f * 7 + i * 5) % 4; px(27 + j, -4 + i, 2, 1, i % 3 ? IVORY : '#ffffff'); }
    lights([[23, -1], [31, -6], [31, 4]]);
  },
  // 行星: a wooden cradle with a small pitted stone in it, its golden ring slowly going round
  orbit: (t) => {
    shaft(WOOD, WOOD_LT, WOOD_DK, CLOTH); px(22, -3, 3, 6, WOOD_DK); px(23, -5, 4, 2, WOOD); px(23, 3, 4, 2, WOOD_DK);
    ring(29, 0, t, false); stone(29, 0, 4, t * 0.8); ring(29, 0, t, true); lights([[24, -1], [28, -6], [28, 5]]);
  },
  // 哑钟: near black without a shine, a cracked bell with no clapper on wine-red straps, held out on an arm so that it never hides the wood and the lights on it; an interrupt flares all of it once
  flaw: (t) => {
    shaft(NIGHT, DULL, INK, WINE); px(8, -1, 1, 2, WINE_LT); px(10, -1, 1, 2, WINE_LT); px(23, -2, 6, 1, DULL); px(23, -1, 6, 2, NIGHT);
    const f = thunderFlawNow().flare, lit = f >= 0 && f < FLARE, s = Math.round(Math.sin(t * 2.2));
    hang(27, () => { px(-1, -2, 9, 2, NIGHT); px(-1, -2, 9, 1, DULL); px(5, 0, 1, 3, WINE_LT); px(8, 0, 1, 3, WINE); bell(7 + s, 3, lit ? STAR : NIGHT, lit ? '#ffffff' : DULL, lit ? GOLD : INK); });
    lights([[15, -1], [18, -1], [21, -1]]); // last: the staff pointing back, as he runs, the arm lies along it
  },
  // 三相 (BACKLOG 266): three twigs, one burning, one frozen, one crackling; the one whose turn it is shines, at the third skill all of them
  threePhase: (t) => {
    shaft(WOOD, WOOD_LT, WOOD_DK, CLOTH); px(22, -1, 6, 2, WOOD); px(23, -3, 3, 2, WOOD_LT); px(25, -5, 3, 2, WOOD_LT); px(23, 1, 3, 2, WOOD_DK); px(25, 3, 3, 2, WOOD_DK);
    const n = phaseTurn() ?? 0, on = (i: number): boolean => n === i || n === 2, f = Math.floor(t * 10), dim = g.globalAlpha;
    const twig = (i: number, x: number, y: number, c: string, lt: string, dk: string): void => { const o = on(i); px(x, y - 1, 4, 3, o ? c : dk); if (o) { px(x + 1, y, 2, 1, lt); g.globalAlpha = dim * 0.35; px(x - 1, y - 2, 6, 5, c); g.globalAlpha = dim; } };
    twig(0, 28, -5, '#ff8a2a', '#ffd36b', '#8a3a1a'); px(31 + (f % 2), -6 + (f % 3 ? 0 : 1), 2, 1, '#ffb347');
    twig(1, 29, 0, '#bcd7ff', '#ffffff', '#4a6a9c'); px(33, 0, 1, 1, '#eef5ff');
    twig(2, 28, 4, '#e6d98a', '#ffffff', '#7a6c3a'); if (f % 3) px(31 + (f % 2), 3 + (f % 3), 2, 1, STAR);
    lights([[15, -1], [18, -1], [21, -1]]);
  },
  // 避雷针 (BACKLOG 266): long and thin, all iron, burnt in three places, its tip sharp; a bit of chain trails from the butt
  rod: () => {
    px(-3, 0, 35, 1, STONE_DK); px(-3, -1, 33, 1, STONE_LT); px(7, -1, 5, 2, STONE_DK); for (const x of [1, 14, 19]) px(x, -1, 3, 2, '#4a2414');
    px(24, -2, 2, 4, STONE_DK); px(32, -1, 3, 1, THUNDER_TIP); px(30, -1, 2, 1, THUNDER_TIP); px(35, -1, 1, 1, STAR);
    hang(-3, () => { for (let i = 0; i < 3; i++) { px(-1 + (i % 2), 1 + i * 2, 1, 2, i % 2 ? STONE : STONE_LT); } });
    px(24, -5, 1, 10, STONE_LT); lights([[24, -6], [26, -4], [26, 3]]); // beside the iron, clear of the burns
  },
  // 共鸣宝珠 (BACKLOG 267): a big emerald ball one can see into, a silver band round it, four little shades of 精灵 going slowly round a point of gold
  chorusOrb: (t) => {
    shaft(WOOD, WOOD_LT, WOOD_DK, CLOTH); px(21, -3, 3, 6, STONE); px(21, -3, 1, 6, STONE_LT); const a = g.globalAlpha, x = 30, r = 7;
    for (let v = -r; v < r; v++) { const u = Math.round(Math.sqrt(r * r - (v + 0.5) ** 2)); g.globalAlpha = a * 0.72; px(x - u, v, u * 2, 1, v < -2 ? '#3fcf6e' : v < 3 ? '#2a9a52' : '#1f6b3c'); } g.globalAlpha = a;
    px(x - 1, -1, 2, 2, GOLD); px(x - 4, -5, 3, 1, '#a8f0b8'); px(x - 5, -4, 1, 2, '#a8f0b8');
    for (let i = 0; i < 4; i++) { const q = t * 0.7 + (i * Math.PI) / 2, X = Math.round(x + Math.cos(q) * 4), Y = Math.round(Math.sin(q) * 4); if (i === 0) { px(X - 2, Y, 4, 1, INK); px(X + 1, Y - 1, 1, 1, INK); } else if (i === 1) { px(X - 1, Y, 3, 1, INK); px(X + 1, Y - 1, 1, 1, INK); px(X - 1, Y + 1, 1, 1, INK); } else if (i === 2) { px(X - 1, Y - 1, 1, 1, INK); px(X, Y, 1, 1, INK); px(X + 1, Y - 1, 1, 1, INK); } else { px(X - 1, Y - 1, 2, 3, INK); } }
    for (let v = -r - 1; v <= r; v++) px(x + (Math.abs(v) > 5 ? 1 : 2), v, 1, 1, v < 0 ? '#d8dae2' : STONE_LT); lights([[15, -1], [18, -1], [25, -1]]);
  },
  // 引路灯 (BACKLOG 267): its head bent to a hook wound with straw rope, a small lantern on it, a winged mote sitting in it instead of a flame
  guideLamp: (t) => {
    shaft(WOOD, WOOD_LT, WOOD_DK, CLOTH); px(24, -2, 4, 2, WOOD_LT); px(27, -1, 3, 2, WOOD); px(29, 0, 2, 3, WOOD_DK); for (const x of [17, 20, 23]) { px(x, -1, 1, 2, '#c9b37a'); px(x + 1, 0, 1, 1, '#5f7f4a'); }
    const s = Math.round(Math.sin(t * 2.4)), f = Math.sin(t * 9) > 0 ? 1 : 0, a = g.globalAlpha;
    hang(29, () => { px(0, 1, 1, 3, STONE_LT); const x = s; g.globalAlpha = a * 0.22; px(x - 6, 3, 13, 12, IVORY); g.globalAlpha = a; px(x - 3, 4, 7, 1, WOOD_DK); px(x - 4, 5, 9, 1, WOOD_LT); px(x - 4, 6, 1, 7, WOOD); px(x + 4, 6, 1, 7, WOOD_DK); px(x - 3, 6, 7, 7, '#5a4a30'); px(x - 4, 13, 9, 1, WOOD_LT); px(x - 2, 14, 5, 1, WOOD_DK); px(x - 3, 8 - f, 2, 2, IVORY); px(x + 2, 8 - f, 2, 2, IVORY); px(x - 1, 8, 3, 4, IVORY); px(x, 9, 2, 2, '#ffffff'); });
    lights([[12, -1], [14, -1], [26, -4]]);
  },
  // 倒悬沙漏 (BACKLOG 268): an hourglass set in its head, the sand running up, along the staff; rings of a scale down the wood; while a skill is free it is all light
  hourglass: (t) => {
    shaft('#4a3a7c', '#6b55a8', '#2c2150', BRASS_DK); for (const x of [1, 4, 14, 17, 20]) { px(x, -1, 1, 2, BRASS); } px(21, -5, 2, 10, BRASS_DK); px(21, -5, 1, 10, BRASS); px(33, -5, 2, 10, BRASS); px(34, -5, 1, 10, BRASS_DK);
    const N = glassNow(), on = !!N && N.left > 0, a = g.globalAlpha; for (let i = 0; i < 10; i++) { const r = Math.max(1, Math.round(Math.abs(i - 4.5) * 0.85)); g.globalAlpha = a * 0.75; px(23 + i, -r, 1, r * 2, on ? '#cdb5ff' : '#9b6bff'); } g.globalAlpha = a;
    px(29, -2, 1, 4, IVORY); px(30, -3, 3, 6, IVORY); px(31, -3, 1, 6, on ? GOLD : '#d8ccb0'); px(23, -2, 1, 4, IVORY); for (let i = 0; i < 3; i++) px(24 + ((t * (on ? 16 : 7) + i * 2) % 6), i === 1 ? 0 : -1, 1, 1, on ? STAR : IVORY); // up: away from the hand
    lights([[7, -4], [10, -4], [13, -4]]);
  },
  // 回音 (BACKLOG 268): a sea shell wound round and round, its mouth violet; a paler one a step behind it as it goes
  seashell: (t) => {
    shaft(WOOD, WOOD_LT, WOOD_DK, CLOTH); const a = g.globalAlpha, full = !!crystalNow()?.full; if (W.hero?.state === 'move') { g.globalAlpha = a * 0.35; shellAt(23, 4, t, false); g.globalAlpha = a; } shellAt(26, 0, t, full);
    lights([[15, -1], [18, -1], [21, -1]]);
  },
};
/** The shell from `x` on: whorls winding up to a point, the dark seam between two running aslant; its mouth, wider than the shell, open to one side. */
function shellAt(x: number, y: number, t: number, lit: boolean): void {
  const SEAM = '#7d6f5c'; for (let i = 0; i < 15; i++) { const r = Math.max(1, Math.round(6 - i * 0.38)); for (let v = -r; v < r; v++) { const seam = (i * 2 + v + 12) % 8; px(x + i, y + v, 1, 1, seam === 0 ? SEAM : seam === 1 || v > r - 3 ? IVORY_DK : IVORY); } } px(x + 15, y - 1, 1, 1, IVORY);
  for (const [d, h, w] of [[-3, 5, 3], [-2, 5, 6], [0, 5, 8], [2, 5, 9], [4, 5, 8], [6, 5, 5]] as const) { px(x + d, y + h - 2, 2, w, IVORY_DK); px(x + d, y + h - 1, 2, w - 2, '#5b3f9e'); if (w > 5) px(x + d, y + h, 2, w - 4, lit || Math.sin(t * 3) > 0.3 ? '#cdb5ff' : '#9b6bff'); } if (lit) px(x + 1, y + 6, 2, 3, STAR);
}
/** 哑钟's bell, its crown at (`x`, `y`): 8 wide at the mouth, 9 high, a crack up one side. */
function bell(x: number, y: number, c: string, lt: string, dk: string): void { px(x - 2, y, 4, 1, c); px(x - 3, y + 1, 6, 5, c); px(x - 3, y + 1, 1, 5, lt); px(x - 4, y + 6, 8, 2, c); px(x - 4, y + 6, 8, 1, lt); px(x - 3, y + 8, 6, 1, dk); px(x + 1, y + 7, 1, 1, dk); px(x, y + 5, 1, 2, dk); px(x + 1, y + 3, 1, 2, dk); }
/** A little stone, `r` px round, turned by `a`: its pits go by. */
export function stone(x: number, y: number, r: number, a: number): void {
  for (let v = -r; v < r; v++) { const u = Math.round(Math.sqrt(r * r - (v + 0.5) ** 2)); px(x - u, y + v, u * 2, 1, v < -r / 3 ? STONE_LT : v < r / 3 ? STONE : STONE_DK); }
  for (let i = 0; i < 4; i++) { const q = a + i * 1.7, k = Math.cos(q); if (k > 0) px(x + Math.sin(q) * (r - 1) - 0.5, y + ((i * 5) % (r + 1)) - r / 2, k > 0.6 && r > 3 ? 2 : 1, 1, i % 2 ? INK : STONE_DK); }
}
/** Its ring, tilted: the half behind the stone or the one before it; a glint runs round it. */
export function ring(x: number, y: number, t: number, front: boolean, r = 7, col = HEAP): void {
  for (let i = 0; i < 24; i++) { const q = (i / 24) * Math.PI * 2, s = Math.sin(q); if (s > 0 !== front) continue; const X = Math.cos(q) * r; px(x + X - 0.5, y + s * r * 0.32 - X * 0.3, 1, 1, Math.floor(t * 8) % 24 === i ? '#ffffff' : front ? col : GOLD_DK); }
}

const worn = (): ((t: number) => void) | undefined => { const b = save.bag[save.worn.weapon]; return b && W.D.equipment[b.id]?.cls === 'mage' ? LOOKS[epicHeld() ?? ''] : undefined; };
/** Draws the 史诗 staff in the hero's hand; false when they wear none (the caller draws the plain one). */
export function drawEpicStaff(): boolean { const f = worn(); if (!f) return false; f(game.atime); return true; }

/** As an equipment icon, 12×12: the plain one's wood in other colours, a head of its own (rows from the top, up to six). `W` `D` `C` `G`: as render/gearIcons.ts has them. */
export const STAFF_LOOK: Record<string, { col: Record<string, string>; head: readonly string[] }> = {
  meteorRain: { col: { W: IVORY, D: IVORY_DK, C: '#d8ccb0', G: GOLD_DK, a: IVORY, b: GOLD, c: STAR }, head: ['.......c..b.', '.....a.bb.c.', '.....abbbb..', '......abbba.', '......aaaa..', '......GGa...'] },
  thunder: { col: { W: STONE_LT, D: STONE, C: COPPER, G: STONE_DK, a: STONE_LT, b: IVORY, c: '#ffffff' }, head: ['......a.....', '.....aa.b...', '.....a.cb...', '.....aabc.a.', '......aaaaa.', '......GGa...'] },
  orbit: { col: { W: WOOD_LT, D: WOOD, C: CLOTH, G: WOOD_DK, a: STONE_LT, b: STONE, c: GOLD, d: '#ffffff', e: GOLD_DK }, head: ['.....aaa.ee.', '....adaaa..c', '..e.aaaab.cc', '.c..aabbccc.', '.c..bbccc...', '.ccccccbb...'] },
  flaw: { col: { W: DULL, D: NIGHT, C: WINE, G: WINE_LT, a: '#aab4d6', b: '#5a6496', c: INK }, head: ['......WDDG..', '......W.ab..', '.....W.aabb.', '.....W.aacb.', '....W..abcb.', '....WDaaabbb'] },
  threePhase: { col: { W: WOOD_LT, D: WOOD, C: CLOTH, G: WOOD_DK, a: '#ff8a2a', b: '#bcd7ff', c: '#e6d98a' }, head: ['...aa.......', '...aa..bb...', '....W..bb...', '....WW.W..cc', '.....WWDDDcc', '......WD....'] },
  rod: { col: { W: STONE_LT, D: STONE, C: STONE_DK, G: '#2a1c18', a: '#e6d98a', b: STAR, c: STONE_DK }, head: ['............', '........b...', '........a...', '.......aa...', '.......WD...', '......WG....'] },
  chorusOrb: { col: { W: WOOD_LT, D: WOOD, C: CLOTH, G: STONE_LT, a: '#3fcf6e', b: '#1f6b3c', c: GOLD }, head: ['.......GG...', '......aaaG..', '.....aabaaG.', '.....abcabG.', '.....aabab..', '......Gaa...'] },
  guideLamp: { col: { W: WOOD_LT, D: WOOD, C: CLOTH, G: '#c9b37a', a: IVORY, b: GOLD, c: WOOD_DK }, head: ['.....WWW....', '....WD.DW...', '....W...c...', '....WG.ccc..', '.....W.aba..', '.....WDccc..'] },
  hourglass: { col: { W: '#6b55a8', D: '#4a3a7c', C: BRASS_DK, G: BRASS, a: '#9b6bff', b: IVORY, c: BRASS }, head: ['.....cccccc.', '......aaaa..', '.......bb...', '.......bb...', '......bbbb..', '.....cccccc.'] },
  seashell: { col: { W: WOOD_LT, D: WOOD, C: CLOTH, G: WOOD_DK, a: IVORY, b: IVORY_DK, c: '#9b6bff' }, head: ['.....aaaaa..', '....abbbbaa.', '...aba.aaba.', '...abaabaab.', '..ccabbbab..', '..cccGaaa...'] },
};
