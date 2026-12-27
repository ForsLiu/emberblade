// 「温蒂的课」 (BACKLOG 248, docs/ART.md 温蒂, 物件·泡泡, 冒烟的瓶子): 温蒂 slouching on her hay bale, the three smoky bubbles, a vial in
// her hand, in the air and gone off, the hero's face gone black. The yard itself: render/yard.ts, the door: render/train.ts.
import { VH, VW, WARN_RED } from '../logic/consts';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { sootNow, vialZone, wandData, type Vial } from '../logic/wandYard';
import type { Mon } from '../logic/types';
import { figure, limb, tone, WARM_LINE, type Ramp } from './figure';
import { ell, g, px } from './gfx';

const HAY: Ramp = ['#c8a860', '#a08244', '#6e5630'], ROPE = '#5a4228';
/** Faded star-tower blue, wood brown, her vials' dull colours, ash hair. */
const CLOAK: Ramp = ['#6a78a4', '#4a5680', '#313a5a'], HAT: Ramp = ['#5c6890', '#414c72', '#2a3250'], POCKET = '#7a5a3c', POCKET_D = '#54402c', SKIN = '#d9a27a', SKIN_D = '#a8704c', HAIR = '#8a6a4a', HAIR_D = '#5e4630', INK = '#1a1014', BOOT = '#3a2a20', CORK = '#b08a5c';
const VIALS = ['#7c4450', '#4f7a5c', '#8a7440', '#5a5480'], SMOKE = '#8d8f99', SMOKE_D = '#6a6a7a', GREEN = '#a9b86a';
const now = (): number => (game.frozen ? 0 : game.atime);
const vialNow = (): Vial | null => game.yard?.wand?.vial ?? null;

/** The bale she leans on, behind her, at foot (x, y). */
function bale(x: number, y: number): void {
  tone(x - 13, y - 17, 26, 17, HAY); for (const [i, j, w] of [[-11, -14, 5], [-3, -11, 7], [5, -14, 6], [-9, -7, 6], [1, -5, 8], [-11, -3, 4]] as const) px(x + i, y + j, w, 1, HAY[j % 2 ? 0 : 2]);
  for (const i of [-7, 5]) px(x + i, y - 17, 2, 17, ROPE); for (const [i, j] of [[-15, -2], [13, -5], [-14, -9], [9, -19], [-4, -18]] as const) px(x + i, y + j, 3, 1, HAY[0]);
}
/** 温蒂 (about 36), facing right: a wide hat with its point fallen in, a cloak of stitched-on pockets with a vial in each, one eyebrow; leaning back, yawning now and then. `up`: a vial held up, 0 to 1. */
export function wendy(up = 0): void {
  const t = now(), yawn = t % 6 > 4.6 && !up, b = Math.round(Math.sin(t * 1.5) * 0.6);
  // legs crossed at the ankle
  limb(-2, -11, 4, -2, 3, 3, [BOOT, BOOT, INK]); limb(1, -11, 0, -2, 3, 3, ['#4a3628', BOOT, INK]); px(-2, -2, 5, 2, INK); px(4, -2, 5, 2, INK);
  // the cloak, crooked, wider at the hem, frayed
  for (let i = 0; i < 18; i++) { const w = 9 + Math.round(i * 0.42), x = -5 - Math.round(i * 0.1); px(x, -26 + b + i, w, 1, CLOAK[1]); px(x, -26 + b + i, 2, 1, CLOAK[0]); px(x + w - 2, -26 + b + i, 2, 1, CLOAK[2]); }
  for (const x of [-7, -3, 2, 6]) px(x, -8 + b, 2, 2, CLOAK[x % 2 ? 1 : 2]);
  // pockets everywhere, a vial's neck out of each, two of them smoking
  [[-4, -22], [1, -21], [-5, -17], [0, -16], [4, -17], [-6, -12], [-1, -11], [4, -12]].forEach(([x, y], i) => { px(x, y + b, 4, 4, POCKET); px(x, y + 3 + b, 4, 1, POCKET_D); px(x + 1, y - 2 + b, 2, 2, VIALS[i % 4]); px(x + 1, y - 3 + b, 1, 1, CORK); });
  // the far hand in its pocket; the near one too, or up with a vial
  if (up > 0) { limb(3, -23 + b, 9, Math.round(-23 - 9 * up) + b, 3, 3, CLOAK); px(9, Math.round(-26 - 9 * up) + b, 3, 3, SKIN); vialPic(11, Math.round(-28 - 9 * up) + b); }
  else { limb(4, -24 + b, 7, -18 + b, 3, 3, CLOAK); limb(7, -18 + b, 3, -14 + b, 3, 3, CLOAK); }
  // hair like straw, the face tipped back, one brow, a sooty patch where the other was
  for (const [x, y, w, h] of [[-6, -31, 4, 7], [-7, -28, 3, 6], [-4, -26, 2, 3]] as const) px(x, y + b, w, h, HAIR); px(-7, -24 + b, 2, 3, HAIR_D); px(5, -28 + b, 1, 4, HAIR_D);
  ell(1, -29 + b, 4, 4, SKIN); px(-3, -27 + b, 2, 3, SKIN_D); px(0, -30 + b, 1, yawn ? 1 : 2, INK); px(4, -30 + b, 1, yawn ? 1 : 2, INK); px(-2, -32 + b, 4, 1, HAIR_D); px(3, -32 + b, 3, 1, '#e8b890'); px(4, -31 + b, 1, 1, '#c86a50');
  if (yawn) px(2, -28 + b, 2, 3, '#5a2422'); else px(2, -26 + b, 2, 1, '#8a4a40');
  // the hat: a wide torn brim, the crown caved in, the point hanging down behind
  px(-10, -34 + b, 21, 2, HAT[1]); px(-10, -34 + b, 15, 1, HAT[0]); px(-8, -32 + b, 6, 1, HAT[2]); px(8, -32 + b, 3, 1, HAT[1]); px(5, -34 + b, 1, 1, SKIN_D);
  px(-6, -38 + b, 11, 4, HAT[1]); px(-6, -38 + b, 3, 4, HAT[0]); px(3, -38 + b, 2, 4, HAT[2]); px(-6, -35 + b, 11, 1, POCKET); px(-5, -41 + b, 7, 3, HAT[1]); px(-5, -41 + b, 3, 1, HAT[0]);
  limb(-4, -40 + b, -10, -38 + b, 4, 3, HAT); limb(-10, -38 + b, -12, -33 + b, 3, 1, HAT);
}
function vialPic(x: number, y: number): void { px(x - 1, y - 3, 2, 2, CORK); px(x - 2, y - 1, 4, 4, '#5f8a4c'); px(x - 2, y - 1, 1, 3, '#b8d08a'); px(x + 1, y + 2, 1, 1, '#3f5f34'); }
/** Thin smoke off two of her pockets (outside the ink line). */
function pocketSmoke(x: number, y: number, f: number): void {
  const t = now(), a = g.globalAlpha; for (const [dx, dy, o] of [[2, -20, 0], [-5, -15, 0.5], [6, -16, 0.8]] as const) for (let i = 0; i < 4; i++) { const u = (t * 0.45 + o + i * 0.25) % 1; g.globalAlpha = a * 0.95 * (1 - u * u); px(x + f * dx + Math.round(Math.sin(u * 6 + o * 9) * 2), y + dy - Math.round(u * 16), u > 0.3 ? 3 : 2, 2, o ? '#b4b6c0' : '#c4d47c'); } g.globalAlpha = a;
}
const her = {}, hay = {};
function bubble(e: Mon, x: number, y: number): void {
  const t = now(), a = g.globalAlpha, cy = y - 6, i = Number(e.prop?.who ?? 0);
  g.globalAlpha = a * 0.85; ell(x, cy, 6, 6, SMOKE_D); g.globalAlpha = a * 0.6; ell(x - 1, cy - 1, 4, 4, SMOKE); g.globalAlpha = a * 0.75; for (let k = 0; k < 7; k++) { const q = t * 0.8 + i + k * 0.55, r = 1 + k * 0.5; px(x + Math.round(Math.cos(q) * r) - 1, cy + Math.round(Math.sin(q) * r), 2, 1, [VIALS[i % 4], '#a49cc0', SMOKE][k % 3]); } // a curl of colour turning inside
  g.globalAlpha = a; g.strokeStyle = '#b8b6c4'; g.lineWidth = 1; g.beginPath(); g.ellipse(x, cy, 6, 6, 0, 0, Math.PI * 2); g.stroke(); px(x - 3, cy - 4, 2, 1, '#efeaf4'); px(x - 4, cy - 3, 1, 2, '#efeaf4'); px(x + 3, cy + 3, 1, 1, '#d8d4e0');
}
/** Draws one of the lesson's own with its foot at `sx, sy`; false for any other prop. */
export function drawWandProp(e: Mon, sx: number, sy: number): boolean {
  const p = e.prop; if (p?.kind === 'bubble') { bubble(e, sx, sy); return true; }
  if (p?.kind !== 'master' || p.who !== 'wendy') return false;
  const v = vialNow(), up = v?.at === 'hand' ? clamp(v.t / 0.2, 0, 1) : v?.at === 'fly' && v.t < 0.15 ? 0.4 : 0;
  g.save(); g.translate(sx, sy); figure(hay, () => bale(-9, -1), WARM_LINE); figure(her, () => { g.save(); g.scale(e.face, 1); wendy(up); g.restore(); }, WARM_LINE); g.restore();
  pocketSmoke(sx, sy, e.face); return true;
}

/** Where a vial in the air is, `k` 0 to 1 of the way. */
const arcAt = (v: Vial, k: number): [number, number] => { const y = v.y0 + (v.y - v.y0) * k; return [v.x0 + (v.x - v.x0) * k, y - (32 * (1 - k) + Math.sin(k * Math.PI) * 62)]; };
/** The circle where it comes down, from the moment it leaves her hand (the same as an enemy's bomb). */
export function drawVialMark(cam: number): void {
  const v = vialNow(); if (v?.at !== 'fly') return;
  const z = vialZone(v), k = clamp(v.t / wandData().vial.fly, 0, 1), a = g.globalAlpha;
  g.beginPath(); g.ellipse(z.x - cam, z.y, z.rx, z.ry, 0, 0, Math.PI * 2); g.globalAlpha = 0.3 + 0.15 * k; g.fillStyle = WARN_RED; g.fill(); g.globalAlpha = 0.7 + 0.3 * k; g.strokeStyle = WARN_RED; g.lineWidth = 1; g.stroke(); g.globalAlpha = a;
}
/** The vial in the air with its trail; the ball of smoke, thin enough to see the hero in it. */
export function drawVial(cam: number): void {
  const v = vialNow(); if (!v || v.at === 'hand') return;
  const V = wandData().vial, a = g.globalAlpha;
  if (v.at === 'fly') {
    const k = v.t / V.fly; for (let i = 9; i > 0; i--) { const q = k - i * 0.03; if (q < 0) continue; const [x, y] = arcAt(v, q); g.globalAlpha = a * (0.7 - i * 0.06); px(x - cam - 1, y - i * 0.6, 2 + (i >> 2), 2 + (i >> 2), i % 2 ? GREEN : SMOKE); }
    g.globalAlpha = a; const [x, y] = arcAt(v, k); g.save(); g.translate(Math.round(x - cam), Math.round(y)); g.rotate(v.t * 11); vialPic(0, 0); g.restore(); return;
  }
  const u = v.t / V.smoke, z = vialZone(v), grow = Math.min(1, v.t / 0.12), x = Math.round(z.x - cam); if (x < -80 || x > VW + 80 || z.y > VH + 80) return;
  for (let i = 0; i < 26; i++) { const q = i * 2.4, r = (0.25 + 0.75 * ((i * 7) % 13) / 13) * grow, s = 7 + (i % 4) * 2; g.globalAlpha = a * 0.55 * (1 - u); ell(x + Math.round(Math.cos(q) * z.rx * 0.8 * r), z.y - 8 - (i % 5) * 6 * grow - u * 10 + Math.round(Math.sin(q) * z.ry * 0.5 * r), s * grow + 1, s * grow, [SMOKE, SMOKE_D, GREEN, SMOKE][i % 4]); }
  g.globalAlpha = a;
}

/** Soot on the hero's face (drawn in the sprite's own frame, over the head at `hx, hy`), and a wisp rising off it; undefined: none. */
export function sootOver(): ((hx: number, hy: number) => void) | undefined {
  const k = sootNow(); if (!k) return undefined;
  return (hx, hy) => { const a = g.globalAlpha; g.globalAlpha = a * k; px(hx + 1, hy + 2, 6, 5, '#2a2228'); px(hx + 2, hy + 1, 4, 1, '#2a2228'); px(hx + 2, hy + 7, 4, 1, '#3a2c2a'); px(hx + 3, hy + 3, 1, 2, '#efe6d8'); px(hx + 6, hy + 3, 1, 2, '#efe6d8'); const u = (now() * 1.4) % 1; g.globalAlpha = a * k * (1 - u); px(hx + 3, hy - 3 - u * 9, 2, 2, SMOKE); g.globalAlpha = a; };
}
