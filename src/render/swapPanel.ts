// The 换剑 panel (BACKLOG 92, docs/ART.md 界面·换剑面板): four cells in a diamond over the hero's head (上 巨剑, 左 太刀,
// 下 双刀, 右 光剑), each a deep indigo round ground with a thin dark-gold edge, the weapon's small silhouette and its name
// under it; on a keyboard the key in the cell's corner; the cell of the weapon in hand darker. While it is open the whole
// picture is a step darker with a deep indigo rim (time is slow). ui/swapPad.ts lays tap targets over the same cells.
// Under the name a few words on what it does; the cell pointed at has a bright edge (BACKLOG 235; what it does in full: ui/skillTip.ts).
// 换形's (BACKLOG 324): five too, what 火花 can be; not learned yet, a grey egg and the words where it is learned.
// 换弹's (BACKLOG 209) is the same with a fifth cell in the middle: a round of each kind; the one loaded has a brighter edge.
import { W } from '../logic/state';
import { clamp } from '../logic/util';
import type { AmmoId, WeaponId } from '../logic/data';
import { heroShape } from '../logic/shapes';
import { drawShapeIcon } from './pet';
import { ammoCol, heroAmmo } from '../logic/ammo';
import { isShape, pickCells, pickKey, pickNow, pointed, swapOpen, type PickId } from '../logic/swap';
import { ui } from '../ui/uiState';
import { cx, S, view } from './screen';
import { hudInfo, R, T, textWidth } from './hud';
import { TXT } from '../logic/text';
import { DARK_GOLD } from '../logic/consts';

/** A cell's side and the gap from the panel's middle to each cell's middle, in view px. */
const CELL = 18, GAP4 = 28;
/** 换弹's cells are farther out: the middle one's name goes under it. */
const GAP5 = 34;
const STEP: Record<string, [number, number]> = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0], mid: [0, 0] };
const INDIGO = '#1a1f3a', STAR = '#fff6d8', STEEL = '#d9dee8', STEEL_DK = '#7d808c';

/** The four cells (view px: middle x, y and side) over the hero's head, kept on screen; [] when the panel is shut. */
export function swapCells(cam: number): { id: PickId; name: string; dir: string; x: number; y: number; s: number; off?: true }[] {
  const h = W.hero; if (!swapOpen() || !h) return [];
  const cells = pickCells(), GAP = cells.length > 4 ? GAP5 : GAP4;
  const mx = clamp(h.x - cam - view.x0, GAP + CELL, view.w - GAP - CELL);
  const my = Math.max(view.top + GAP + CELL + 26, view.top + h.y - h.z - 46 - CELL - GAP);
  return cells.map(({ id, name, dir, off }) => { const d = STEP[dir]; return { id, name, dir, ...(off ? { off } : {}), x: mx + d[0] * GAP, y: my + d[1] * GAP, s: CELL }; });
}

/** The darker picture and the deep indigo rim while the panel is open (over the world, under the HUD). */
export function drawSwapDim(): void {
  if (!swapOpen()) return;
  const w = cx.canvas.width, hh = cx.canvas.height;
  cx.fillStyle = 'rgba(6,5,14,.28)'; cx.fillRect(0, 0, w, hh);
  const gr = cx.createRadialGradient(w / 2, hh / 2, Math.min(w, hh) * 0.35, w / 2, hh / 2, Math.max(w, hh) * 0.72);
  gr.addColorStop(0, 'rgba(20,24,58,0)'); gr.addColorStop(1, 'rgba(20,24,58,.75)');
  cx.fillStyle = gr; cx.fillRect(0, 0, w, hh);
}

/** A weapon's small silhouette in a cell centred at (x, y), view px, pointing up and to the right. */
function icon(id: WeaponId, x: number, y: number): void {
  cx.save(); cx.translate(x * S, y * S); cx.rotate(-Math.PI / 4); cx.scale(S, S);
  const r = (a: number, b: number, c: number, d: number, col: string) => { cx.fillStyle = col; cx.fillRect(a, b, c, d); };
  if (id === 'great') { r(-8, -1, 3, 2, '#2e2440'); r(-5, -3, 1.5, 6, '#e0b04a'); r(-3.5, -2, 12, 4, STEEL); r(-3.5, -2, 12, 1, STAR); r(-3.5, 1, 12, 1, STEEL_DK); }
  else if (id === 'tachi') { r(-8, -0.75, 3, 1.5, '#2e2440'); r(-5, -1.5, 1.5, 3, '#e0b04a'); for (let i = 0; i < 6; i++) r(-3.5 + i * 2, -1 - (i * i) / 14, 2, 1.6, STEEL); }
  else if (id === 'dual') {
    for (const o of [-2.5, 2.5]) { r(-7, o - 0.6, 2.5, 1.2, '#2e2440'); r(-4.5, o - 1, 1, 2, '#e0b04a'); r(-3.5, o - 0.7, o < 0 ? 11 : 7, 1.4, STEEL); }
  } else { r(-8, -0.75, 3, 1.5, '#2e2440'); r(-5, -1.5, 1.5, 3, '#e0b04a'); cx.globalAlpha = 0.45; r(-3.5, -2, 13, 4, STAR); cx.globalAlpha = 1; r(-3.5, -0.75, 6, 1.5, STEEL); r(-3.5, -0.5, 12, 1, STAR); }
  cx.restore();
}

/** A round of kind `col` standing in a cell centred at (x, y): a brass case, the bullet in its colour. */
function round(col: string, x: number, y: number): void {
  const r = (a: number, b: number, c: number, d: number, f: string): void => { cx.fillStyle = f; cx.fillRect((x + a) * S, (y + b) * S, c * S, d * S); };
  r(-3, 0, 6, 6, '#b08d57'); r(-3, 0, 2, 6, '#e0c088'); r(-3.5, 5, 7, 1.5, '#6b4a2f'); r(-3, -4, 6, 4, col); r(-2, -6, 4, 2, col); r(-1, -7, 2, 1, col); r(-2, -5, 1.5, 4.5, STAR);
}

/** The panel itself (after the HUD, so it is never under it). */
export function drawSwapPanel(cam: number): void {
  const cells = swapCells(cam); if (!cells.length) return;
  const inHand = pickNow(), ammo = !!heroAmmo() || !!heroShape(), at = pointed();
  for (const c of cells) {
    const r = c.s / 2, mine = c.id === inHand, lit = at ? c.id === at : ammo && mine;
    cx.beginPath(); cx.arc(c.x * S, c.y * S, r * S, 0, Math.PI * 2);
    cx.fillStyle = INDIGO; cx.fill(); cx.lineWidth = Math.max(1, 0.8 * S); cx.strokeStyle = lit ? STAR : DARK_GOLD; if (lit) cx.lineWidth = 1.5 * S; cx.stroke();
    if (isShape(c.id)) drawShapeIcon(c.id, c.x - 7.2, c.y - 7.2, 1, 1.1); else if (ammo) round(ammoCol(c.id as AmmoId)!, c.x, c.y); else icon(c.id as WeaponId, c.x, c.y);
    if (mine && !ammo) { cx.beginPath(); cx.arc(c.x * S, c.y * S, r * S, 0, Math.PI * 2); cx.fillStyle = 'rgba(6,5,14,.6)'; cx.fill(); }
    T(c.name, c.x, c.y + r + 3.5, 4.5, c.off ? '#8f8a98' : mine && !ammo ? '#a8a2b4' : '#efe6d8', 'center', 800);
    T((c.off ? TXT.pick.shapes.off[c.id] : TXT.pick.short[c.id]) ?? '', c.x, c.y + r + 8.5, 4.5, c.off ? '#7a7484' : mine && !ammo ? '#9a94a8' : '#cbbfd6', 'center', 600);
    // the key in the cell's corner, keyboard only (the touch layout taps the cell)
    if (!ui.touchMode) { const k = pickKey(c.id), kw = Math.max(5, textWidth(k, 4, 800) + 2); hudInfo.pickKeys[c.id] = k; R(c.x + r - 0.5 - kw / 2, c.y - r - 1, kw, 5.5, '#0b0810'); T(k, c.x + r - 0.5, c.y - r + 1.8, 4, DARK_GOLD, 'center', 800); }
  }
}
