// The 史诗 weapon in the hero's hand (BACKLOG 130, docs/ART.md 剑士的史诗武器 “拿在手里”): only the worn 史诗 weapon is drawn
// (armour and accessories never are): a greatsword of about 30 px with that card's blade colour, one or two of its marks
// and its own light. Drawn in the sword's frame (+x from the hilt at the origin; the caller rotates). 剑圣 holding the 太刀,
// 双刀 or 光剑 keeps that weapon's shape with the blade in this 史诗's colour and its light (render/saint.ts).
import { g, px } from './gfx';
import { EPIC_LOOK } from './gearIcons';
import { thunderFlawNow } from '../logic/thunderFlaw';

/** How long 破绽's black blade flares when an interrupt lands (s). */
const FLARE = 0.15;

const STAR_W = '#fff6d8', STAR_G = '#ffd36b', GOLD = '#b08d57', IVORY = '#efe3c8', STONE = '#4a4a5a', WOOD = '#6b4a2f';
/** 饿狼's pelt. */
const FUR = '#8a8478';
/** 破绽's edges, grey iron with no shine, and its grip's cloth. */
const DULL = '#4a5068', CLOTH = '#a03048';
const WINE = '#6e1a2a', BLOOD = '#b3202a', GHOST = '#bcd7ff', GRIP = '#2e2440', SKIN = '#f0c09a';

/** The plain parts: grip (`grip` colour) with the hand, then a crossguard. */
function hilt(grip: string, guard: string): void { px(0, -1.5, 8, 3, grip); px(7, -2, 3, 4, SKIN); px(9, -4, 2, 8, guard); }
/** A straight blade from x 11, `len` long and `w` wide, its top edge line and a point. */
function blade(len: number, w: number, col: string, edge: string): void {
  px(11, -w / 2, len, w, col); px(11, -w / 2, len, 1, edge); px(11 + len, -w / 2 + 1, 2, Math.max(1, w - 2), col);
}
const on = (t: number, k: number, i: number): number => 0.5 + 0.5 * Math.sin(t * k + i * 1.9);

/** Each 史诗's look; `t` game time, `swing` the hero is mid-move. */
const LOOKS: Record<string, (t: number, swing: boolean) => void> = {
  // deep indigo, star-gold specks twinkling in it, a four-pointed star crossguard; starlight falls as it swings
  meteorRain: (t, swing) => {
    px(0, -1.5, 8, 3, GRIP); px(7, -2, 3, 4, SKIN); blade(28, 5, EPIC_LOOK.meteorRain.blade, EPIC_LOOK.meteorRain.edge);
    px(9, -5, 2, 10, STAR_W); px(8, -1, 4, 2, STAR_W);
    for (let i = 0; i < 5; i++) { g.globalAlpha = 0.4 + 0.6 * on(t, 6, i); px(14 + i * 5, i % 2 ? 0 : -1, 1, 1, STAR_G); }
    if (swing) for (let i = 0; i < 4; i++) { g.globalAlpha = 0.7 - i * 0.15; px(16 + i * 6, 4 + ((t * 40 + i * 5) % 6), 1, 1, STAR_G); }
    g.globalAlpha = 1;
  },
  // stone grey, a zigzag silver line along the spine, tiny pale arcs crawling over it
  thunder: (t) => {
    hilt(GRIP, GOLD); blade(28, 5, EPIC_LOOK.thunder.blade, '#6a6a7a');
    for (let i = 0; i < 14; i++) px(12 + i * 2, i % 2 ? -1 : -2, 2, 1, IVORY);
    const f = Math.floor(t * 18);
    for (let i = 0; i < 3; i++) if ((f + i) % 3 === 0) { const x = 14 + ((f * 7 + i * 9) % 24); px(x, -4, 1, 2, STAR_W); px(x + 1, -5, 1, 1, STAR_W); }
  },
  // slender ivory, a dark-gold guard, three rings of golden light floating round it
  orbit: (t) => {
    hilt(GRIP, GOLD); blade(29, 3, EPIC_LOOK.orbit.blade, '#ffffff');
    g.strokeStyle = STAR_G; g.lineWidth = 1;
    for (let i = 0; i < 3; i++) { const x = 16 + i * 8, rx = 1 + 1.5 * Math.abs(Math.sin(t * 3 + i * 2.1)), dy = Math.sin(t * 2 + i * 2) * 0.8; g.beginPath(); g.ellipse(x, dy, rx, 5.5, 0, 0, Math.PI * 2); g.stroke(); } // floating clear of the blade
  },
  // near black, no shine at all, a wine-red grip (its one flash comes with 破绽's own effect)
  flaw: () => {
    // BACKLOG 183: a wide blade with a dull grey spine and a notched back, so the black is seen on dark ground; the grip's wine-red cloth wound on slantwise, its end hanging
    px(-3, -2, 11, 4, WINE);
    px(7, -2, 3, 4, SKIN); px(9, -5, 2, 10, DULL); px(9, -5, 1, 10, '#6a7088');
    blade(28, 6, EPIC_LOOK.flaw.blade, DULL); px(12, 2, 27, 1, DULL); for (const x of [21, 27, 33]) px(x, -3, 2, 1, EPIC_LOOK.flaw.blade);
    px(11, -4, 6, 7, WINE); for (const x of [11, 13, 15]) { px(x, -4, 1, 4, CLOTH); px(x + 1, 0, 1, 3, CLOTH); } px(12, 3, 2, 3, CLOTH); px(11, 6, 2, 3, WINE); // wound on past the guard, or the hand and sleeve would hide it all
    // BACKLOG 134: an interrupt flares the whole blade star white for a single instant
    const f = thunderFlawNow().flare; if (f >= 0 && f < FLARE) { g.globalAlpha = 1 - f / FLARE; blade(28, 6, STAR_W, '#ffffff'); px(9, -5, 2, 10, STAR_W); g.globalAlpha = 1; }
  },
  // wine red, a blood groove where the blood runs slowly down
  bloodDrinker: (t) => {
    hilt(GRIP, GOLD); blade(28, 5, EPIC_LOOK.bloodDrinker.blade, '#8a2a3a'); px(12, 0, 25, 1, '#4a0f1a');
    for (let i = 0; i < 5; i++) px(12 + ((i * 5 + t * 8) % 24), 0, 2, 1, BLOOD);
  },
  // broad and short, a row of wolf teeth on the edge, two curved fangs for a guard, grey fur round the grip
  hungryWolf: () => {
    // the pelt (BACKLOG 183): a shaggy grey ruff standing out round the guard, where hand and sleeve do not hide it, its tail hanging; the fangs curve forward
    px(-2, -2, 10, 4, FUR); px(7, -2, 3, 4, SKIN);
    px(9, -5, 2, 10, IVORY); px(10, -7, 2, 2, IVORY); px(12, -8, 2, 1, IVORY); px(10, 5, 2, 2, IVORY); px(12, 7, 2, 1, IVORY);
    px(11, -3.5, 22, 7, STONE); px(11, -3.5, 22, 1, '#6a6a7a'); px(33, -2.5, 2, 5, STONE);
    for (let i = 1; i < 7; i++) px(12 + i * 3, 3, 2, 1 + (i % 2), IVORY);
    px(11, -4, 4, 8, FUR); for (const [x, y, w, h] of [[12, -6, 1, 2], [14, -5, 1, 2], [15, -3, 2, 1], [15, 0, 2, 1], [15, 3, 1, 1], [12, 4, 2, 3], [11, 7, 2, 3], [11, 10, 1, 2]]) px(x, y, w, h, FUR); for (const [x, y] of [[11, -3], [13, -2], [12, 0], [14, 1], [11, 2], [12, 6], [11, 9]]) px(x, y, 1, 1, '#d8d2c6');
  },
  // deep indigo etched with ghost-blue runes, three small soul lanterns hanging from the hilt
  requiemBlade: (t) => {
    hilt(GRIP, GOLD); blade(28, 5, EPIC_LOOK.requiemBlade.blade, EPIC_LOOK.requiemBlade.edge);
    // BACKLOG 183: both edges of the blade in pale indigo, the runes tall enough to be read as runes
    px(11, -3, 28, 1, '#5a6ab0'); px(11, 2, 28, 1, '#46549a');
    for (let i = 0; i < 5; i++) { px(13 + i * 5, -1, 3, 1, GHOST); px(14 + i * 5, -2, 1, 3, GHOST); px(13 + i * 5 + (i % 2) * 2, 1, 1, 1, GHOST); }
    for (let i = 0; i < 3; i++) { const sw = Math.round(Math.sin(t * 3 + i) * 1); px(2 + i * 2 + sw, 3 + i * 2, 1, 1, '#7a7f90'); g.globalAlpha = 0.6 + 0.4 * on(t, 4, i); px(1 + i * 2 + sw, 4 + i * 2, 2, 2, GHOST); g.globalAlpha = 1; }
  },
  // broad stone grey, earth caked on the tip, an open eye-shaped pale blue gem in the guard, always glowing
  sleepless: (t) => {
    hilt(GRIP, '#6a6a7a'); blade(28, 6, EPIC_LOOK.sleepless.blade, '#6a6a7a'); px(33, -3, 6, 6, WOOD); px(36, 1, 4, 1, '#4a3420');
    g.globalAlpha = 0.35 + 0.15 * on(t, 2, 0); px(8, -3, 5, 6, GHOST); g.globalAlpha = 1; px(9, -1, 3, 2, GHOST); px(10, -1, 1, 2, '#ffffff');
  },
  // many thin ivory blades laid one over another with dark-gold rivets; they fan apart as it swings and close again
  thousand: (_t, swing) => {
    hilt(GRIP, GOLD);
    // four thin blades, each a little shorter, with a dark seam between them and stepped points
    for (let i = 0; i < 4; i++) { g.save(); g.rotate((i - 1.5) * (swing ? 0.08 : 0.02)); const len = 30 - i * 3; px(11, -3 + i * 1.6, len, 1.3, i % 2 ? '#d8ccb0' : IVORY); px(11 + len, -3 + i * 1.6, 2, 1, '#ffffff'); px(11, -1.7 + i * 1.6, len, 0.4, '#5a5048'); g.restore(); }
    for (const x of [14, 21, 28]) px(x, -1, 2, 2, GOLD);
  },
  // a thick box of a blade, dark-gold trim, a slit along its side with the white-gold point of a second blade in it
  swordCase: () => {
    hilt(GRIP, GOLD); px(11, -4, 28, 8, GOLD); px(12, -3, 26, 6, IVORY); // the box with its dark-gold trim
    px(14, -1, 22, 2, '#2a2430'); px(27, -1, 9, 2, STAR_W); px(35, -0.5, 2, 1, '#ffffff'); // the slit, the hidden blade's point in it
  },
};

/** Draws 史诗 `fx` as the greatsword in hand; false for an unknown one (the caller draws the usual sword). */
export function drawEpicBlade(fx: string, t: number, swing: boolean): boolean {
  const f = LOOKS[fx]; if (!f) return false;
  f(t, swing); return true;
}
/** For 剑圣's 太刀, 双刀 and 光剑 (docs/ART.md): the blade colour of 史诗 `fx` and its light along the blade. */
export function epicTint(fx: string): { blade: string; light: string } | null {
  const L = EPIC_LOOK[fx]; if (!L) return null;
  return { blade: L.blade, light: L.hi ?? L.ring ?? L.edge };
}
