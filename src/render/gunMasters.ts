// The 枪手's three masters in the 训练场 (BACKLOG 210, docs/ART.md M8 起的三张卡): 奥托, 吉莉, 杰西, drawn like the 剑士's three
// (render/train.ts), foot at x, y, facing right. None of them wears the hero's starlight white-gold.
import { DARK_GOLD } from '../logic/consts';
import { game } from '../logic/state';
import { g, px, ell } from './gfx';

const now = (): number => (game.frozen ? 0 : game.atime);
const IVORY = '#e8e0cc', IVORY_D = '#bdb4a0', SKIN = '#d8a078', SKIN_D = '#a8704c', INK = '#1a1014';
/** 奥托: stone-wall greys, a wood-brown leather apron, the pipe's lamp orange. */
const GUN = '#6a6a7a', GUN_L = '#9494a4', GUN_D = '#44444f', SHIRT = '#5f5d6b', SHIRT_D = '#3a3a4a', APRON = '#7a5232', APRON_L = '#9a6c44', APRON_D = '#54371f', SOOT = '#3a2c2a', SOOT_L = '#55423c', FIRE = '#ff8a2a', LAMP = '#ffb347';
/** 吉莉: brass, an ivory apron over deep indigo, grey-white curls. */
const BRASS = '#c9a24a', BRASS_L = '#e0c088', BRASS_D = '#7a5c34', INDIGO = '#34406e', INDIGO_D = '#222a4c', CURL = '#c8c4cc', CURL_D = '#8e8a98', GLASS = '#9cb4c4', BOX = '#8a3a34', BOX_L = '#a85048', BOX_D = '#5a2422';
/** 杰西: sand, wood brown, a faded wine-red neckerchief. */
const SAND = '#b49a78', SAND_L = '#cdb592', SAND_D = '#84694c', HAT = '#94744c', HAT_L = '#b8966a', HAT_D = '#5e4630', WINE = '#7c2238', WINE_L = '#a04458', BOOT = '#3a2a20', STRAW = '#d9c45c';

/** 奥托 (about 40, very wide): a cannon barrel longer than himself over the shoulder like a log, a face black with soot but for the goggle rings, cotton in the ears, a big pipe with a glowing bowl. */
function otto(x: number, y: number): void {
  const t = now(), b = Math.round(Math.sin(t * 2) * 0.6);
  // short legs, heavy boots
  px(x - 9, y - 10, 7, 9, SHIRT_D); px(x + 2, y - 10, 7, 9, SHIRT_D); px(x - 10, y - 3, 9, 3, '#241a14'); px(x + 2, y - 3, 9, 3, '#241a14');
  // the round belly and shoulders
  ell(x, y - 17, 12, 10, SHIRT); px(x - 11, y - 28 + b, 22, 9, SHIRT); px(x - 12, y - 25 + b, 3, 12, SHIRT_D);
  // the leather apron, its bib, a pocket with a rag
  ell(x + 3, y - 15, 9, 9, APRON); px(x - 4, y - 25 + b, 13, 12, APRON); px(x - 4, y - 25 + b, 13, 1, APRON_L); px(x + 9, y - 19, 2, 8, APRON_L); px(x - 5, y - 8, 15, 3, APRON_D); px(x, y - 13, 6, 1, APRON_D); px(x + 1, y - 13, 2, 3, IVORY_D);
  // the head, pushed forward: soot, rings of clean skin round the eyes, the goggles up on the brow, a wide grin
  const hx = x + 3, hy = y - 33 + b;
  ell(hx, hy, 6, 6, SOOT); px(hx - 5, hy - 6, 9, 3, '#5c4234'); px(hx - 5, hy - 4, 11, 2, GUN_D); px(hx, hy - 5, 3, 3, GUN_L); px(hx + 4, hy - 5, 2, 3, GUN_L);
  px(hx - 1, hy - 2, 4, 4, SKIN); px(hx + 4, hy - 2, 2, 4, SKIN); px(hx + 1, hy - 1, 1, 2, INK); px(hx + 5, hy - 1, 1, 2, INK); px(hx + 3, hy, 1, 3, SOOT_L); px(hx + 1, hy + 3, 4, 1, IVORY);
  px(hx - 5, hy - 1, 3, 3, IVORY); px(hx - 6, hy, 1, 1, IVORY); // the cotton
  // the pipe out of the corner of the mouth: the bowl aglow, a spark, a curl of smoke
  px(hx + 5, hy + 3, 4, 1, APRON_D); px(hx + 8, hy + 1, 4, 4, APRON); px(hx + 8, hy + 4, 3, 1, APRON_D); px(hx + 8, hy, 4, 1, FIRE); px(hx + 9, hy, 2, 1, LAMP);
  const u = (t * 0.6) % 1; g.globalAlpha = 1 - u; px(hx + 9 + Math.round(Math.sin(u * 5)), hy - 3 - u * 8, 2, 2, '#8a8a9c'); px(hx + 11, hy - 1 - Math.round(((t * 1.3) % 1) * 5), 1, 1, FIRE); g.globalAlpha = 1;
  // the barrel over the near shoulder, muzzle up behind; his arm hooked round it
  g.save(); g.translate(x - 5, y - 25 + b); g.rotate(0.88);
  px(-26, -4, 44, 7, GUN); px(-26, -4, 44, 2, GUN_L); px(-26, 2, 44, 1, GUN_D); px(-28, -5, 4, 9, GUN); px(-28, -5, 4, 2, GUN_L); px(-29, -3, 1, 5, INK); // the muzzle's swell
  for (const q of [-14, 4]) px(q, -5, 3, 9, GUN_D); px(16, -4, 3, 7, GUN_D); px(19, -2, 2, 3, GUN); g.restore();
  px(x - 9, y - 25 + b, 6, 4, SHIRT); px(x - 5, y - 23 + b, 5, 8, SHIRT); px(x - 5, y - 23 + b, 1, 8, SHIRT_D); px(x - 1, y - 18 + b, 5, 4, SOOT_L); px(x + 3, y - 17 + b, 1, 3, SKIN_D);
}

/** 吉莉 (about 28, standing on her toolbox): goggles over half her face, grey curls burst out, a brass flier asleep on them with its rotor turning, a palm-sized robot she never stops tightening. */
function gilly(x: number, y: number): void {
  const t = now(), b = Math.round(Math.sin(t * 2.4) * 0.6);
  // the toolbox she stands on
  px(x - 11, y - 8, 22, 8, BOX); px(x - 11, y - 8, 22, 2, BOX_L); px(x - 11, y - 1, 22, 1, BOX_D); px(x - 3, y - 6, 6, 3, BRASS); px(x - 1, y - 5, 2, 1, INK); for (const q of [-10, 8]) px(x + q, y - 7, 2, 6, BRASS_D);
  y -= 8;
  px(x - 4, y - 6, 3, 5, INDIGO_D); px(x + 1, y - 6, 3, 5, INDIGO_D); px(x - 5, y - 2, 4, 2, BOOT); px(x + 1, y - 2, 5, 2, BOOT);
  px(x - 5, y - 16 + b, 10, 11, INDIGO); px(x - 6, y - 15 + b, 2, 7, INDIGO_D);
  // the ivory apron, its pocket full of screwdrivers
  px(x - 3, y - 14 + b, 8, 11, IVORY); px(x - 3, y - 4, 8, 1, IVORY_D); px(x - 2, y - 9 + b, 6, 1, IVORY_D); for (const [q, c] of [[-2, BOX_L], [0, BRASS], [2, INDIGO]] as const) px(x + q, y - 12 + b, 1, 3, c);
  // the curls, all round; the face; the goggles hiding half of it
  const hy = y - 20 + b;
  for (const [dx, dy, r] of [[-5, -2, 4], [-6, 2, 3], [-1, -5, 4], [4, -4, 3], [6, 0, 2]] as const) ell(x + dx, hy + dy, r, r, dx < -4 ? CURL_D : CURL);
  px(x - 7, hy - 4, 2, 1, CURL); px(x - 8, hy, 1, 2, CURL); px(x + 3, hy - 7, 1, 2, CURL);
  ell(x + 1, hy + 1, 5, 5, SKIN); px(x + 1, hy + 4, 3, 1, '#a84a48');
  px(x - 5, hy - 1, 3, 2, BRASS_D); ell(x, hy, 3.4, 3.4, BRASS); ell(x + 5, hy, 2.8, 3.4, BRASS); ell(x, hy, 2, 2, GLASS); ell(x + 5, hy, 1.6, 2, GLASS); px(x - 1, hy - 1, 1, 1, '#f4f0e0'); px(x + 4, hy - 1, 1, 1, '#f4f0e0');
  // the flier on top: body, legs, rotor
  px(x - 3, hy - 9, 1, 2, BRASS_D); px(x + 1, hy - 9, 1, 2, BRASS_D); px(x - 4, hy - 12, 7, 3, BRASS); px(x - 4, hy - 12, 6, 1, BRASS_L); px(x + 3, hy - 11, 1, 1, INK); px(x - 7, hy - 12, 3, 1, BRASS_D); px(x - 7, hy - 14, 1, 3, BRASS);
  const s = Math.max(1, Math.round(Math.abs(Math.cos(t * 3)) * 7)); px(x - 1, hy - 14, 1, 2, BRASS_D); px(x - 1 - s, hy - 15, s * 2 + 1, 1, BRASS_L);
  // the little robot in one hand, the screwdriver going in the other
  px(x + 3, y - 13 + b, 5, 2, INDIGO); px(x + 7, y - 13 + b, 2, 2, SKIN); px(x + 8, y - 19 + b, 5, 6, BRASS); px(x + 8, y - 19 + b, 5, 1, BRASS_L); px(x + 9, y - 17 + b, 1, 1, INK); px(x + 11, y - 17 + b, 1, 1, INK); px(x + 8, y - 13 + b, 1, 2, BRASS_D); px(x + 12, y - 13 + b, 1, 2, BRASS_D); px(x + 10, y - 21 + b, 1, 2, BRASS_D);
  const k = Math.sin(t * 9) > 0 ? 1 : 0; px(x + 2, y - 10 + b, 6, 2, INDIGO_D); px(x + 8, y - 11 + b + k, 2, 2, SKIN); px(x + 10, y - 11 + b + k, 3, 1, '#a8acb8');
}

/** 杰西 (about 42, lanky): leaning back on nothing, the hat over the eyes, a straw going up and down, a sand duster to the ankles, two guns on crossed belts and the hands in the pockets. */
function jesse(x: number, y: number): void {
  const t = now(), b = Math.round(Math.sin(t * 1.6) * 0.5);
  // one leg straight, the other crossed in front on its toe, a spur
  px(x - 3, y - 14, 3, 13, BOOT); px(x - 4, y - 2, 5, 2, INK); px(x + 1, y - 14, 3, 11, '#4a3628'); px(x + 3, y - 5, 3, 5, BOOT); px(x + 3, y - 1, 4, 1, INK); px(x - 5, y - 2, 1, 1, GUN_L); px(x + 1, y - 3, 2, 1, GUN_L);
  // the duster: wide at the hem, open in front, its back in shade
  g.fillStyle = SAND; g.beginPath(); g.moveTo(x - 6, y - 32 + b); g.lineTo(x + 3, y - 32 + b); g.lineTo(x + 1, y - 14); g.lineTo(x - 1, y - 3); g.lineTo(x - 10, y - 3); g.lineTo(x - 8, y - 18); g.fill();
  px(x - 8, y - 30 + b, 3, 14, SAND_D); px(x - 10, y - 5, 10, 2, SAND_D); px(x - 5, y - 16, 1, 11, SAND_D); px(x + 4, y - 20, 3, 13, SAND); px(x + 6, y - 20, 1, 13, SAND_L); px(x + 4, y - 8, 3, 1, SAND_D);
  // shirt, the neckerchief, crossed belts with a buckle, a gun butt on either hip
  px(x - 1, y - 31 + b, 6, 14, '#6b5642'); for (let i = 0; i < 6; i++) { px(x - 2 + i, y - 20 + Math.floor(i / 2), 2, 2, HAT_D); px(x + 4 - i, y - 20 + Math.floor(i / 2), 2, 2, HAT_D); } px(x + 1, y - 19, 2, 2, DARK_GOLD);
  px(x - 5, y - 17, 3, 5, HAT_D); px(x - 5, y - 18, 3, 2, GUN_L); px(x + 5, y - 18, 3, 2, GUN_L); px(x + 6, y - 16, 2, 5, HAT_D);
  px(x - 3, y - 33 + b, 8, 3, WINE); px(x - 1, y - 30 + b, 4, 2, WINE); px(x - 3, y - 33 + b, 5, 1, WINE_L);
  // the arm down into the pocket
  px(x - 6, y - 30 + b, 4, 9, SAND_L); px(x - 5, y - 22 + b, 5, 4, SAND_L); px(x - 6, y - 21 + b, 1, 4, SAND_D); px(x - 1, y - 19 + b, 2, 3, SAND_D);
  // the head and the hat over the eyes; the straw
  ell(x + 1, y - 36 + b, 4, 4, SKIN_D); px(x + 1, y - 37 + b, 4, 3, SKIN); px(x - 1, y - 34 + b, 5, 1, '#8a5a40'); px(x + 5, y - 36 + b, 1, 1, SKIN);
  px(x - 3, y - 43 + b, 8, 4, HAT); px(x - 3, y - 43 + b, 7, 1, HAT_L); px(x - 3, y - 40 + b, 8, 1, HAT_D); px(x - 7, y - 39 + b, 16, 2, HAT); px(x - 7, y - 39 + b, 15, 1, HAT_L); px(x - 5, y - 37 + b, 13, 1, HAT_D);
  const s = Math.round(Math.sin(t * 2.6)); px(x + 5, y - 34 + b, 3, 1, STRAW); px(x + 8, y - 35 + b + (s > 0 ? 1 : 0), 3, 1, STRAW);
}

export const GUN_MASTERS: Record<string, (x: number, y: number) => void> = { otto, gilly, jesse };
