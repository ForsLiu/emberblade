// The 换剑 panel (BACKLOG 92, docs/ART.md 界面·换剑面板): four cells in a diamond over the hero's head (上 巨剑, 左 太刀,
// 下 双刀, 右 光剑), each a deep indigo round ground with a thin dark-gold edge, the weapon's small silhouette and its name
// under it; on a keyboard the key in the cell's corner; the cell of the weapon in hand darker. While it is open the whole
// picture is a step darker with a deep indigo rim (time is slow). ui/swapPad.ts lays tap targets over the same cells.
import { W } from '../logic/state';
import { clamp } from '../logic/util';
import { WEAPONS, type WeaponId } from '../logic/data';
import { heroWeapon, weaponSpec } from '../logic/saint';
import { pickKey, swapOpen } from '../logic/swap';
import { ui } from '../ui/uiState';
import { cx, S, view } from './screen';
import { hudInfo, R, T, textWidth } from './hud';
import { DARK_GOLD } from '../logic/consts';

/** A cell's side and the gap from the panel's middle to each cell's middle, in view px. */
const CELL = 18, GAP = 22;
const STEP: Record<string, [number, number]> = { up: [0, -1], left: [-1, 0], down: [0, 1], right: [1, 0] };
const INDIGO = '#1a1f3a', STAR = '#fff6d8', STEEL = '#d9dee8', STEEL_DK = '#7d808c';

/** The four cells (view px: middle x, y and side) over the hero's head, kept on screen; [] when the panel is shut. */
export function swapCells(cam: number): { id: WeaponId; x: number; y: number; s: number }[] {
  const h = W.hero; if (!swapOpen() || !h) return [];
  const mx = clamp(h.x - cam - view.x0, GAP + CELL, view.w - GAP - CELL);
  const my = Math.max(view.top + GAP + CELL + 26, view.top + h.y - h.z - 44 - CELL - GAP);
  return WEAPONS.map((id) => { const d = STEP[weaponSpec(id)?.dir ?? 'up']; return { id, x: mx + d[0] * GAP, y: my + d[1] * GAP, s: CELL }; });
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

/** The panel itself (after the HUD, so it is never under it). */
export function drawSwapPanel(cam: number): void {
  const cells = swapCells(cam); if (!cells.length) return;
  const inHand = heroWeapon();
  for (const c of cells) {
    const w = weaponSpec(c.id); if (!w) continue;
    const r = c.s / 2, mine = c.id === inHand;
    cx.beginPath(); cx.arc(c.x * S, c.y * S, r * S, 0, Math.PI * 2);
    cx.fillStyle = INDIGO; cx.fill(); cx.lineWidth = Math.max(1, 0.8 * S); cx.strokeStyle = DARK_GOLD; cx.stroke();
    icon(c.id, c.x, c.y);
    if (mine) { cx.beginPath(); cx.arc(c.x * S, c.y * S, r * S, 0, Math.PI * 2); cx.fillStyle = 'rgba(6,5,14,.6)'; cx.fill(); }
    T(w.name, c.x, c.y + r + 3.5, 4.5, mine ? '#8a8496' : '#efe6d8', 'center', 800);
    // the key in the cell's corner, keyboard only (the touch layout taps the cell)
    if (!ui.touchMode) { const k = pickKey(c.id), kw = Math.max(5, textWidth(k, 4, 800) + 2); hudInfo.pickKeys[c.id] = k; R(c.x + r - 0.5 - kw / 2, c.y - r - 1, kw, 5.5, '#0b0810'); T(k, c.x + r - 0.5, c.y - r + 1.8, 4, DARK_GOLD, 'center', 800); }
  }
}
