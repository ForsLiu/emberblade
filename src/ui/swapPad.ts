// The 换剑 panel's tap and click targets (BACKLOG 92, docs/ART.md 换剑面板: 手机直接点格子): see-through buttons laid
// over the cells render/swapPanel.ts draws, shown only while the panel is open. Keys W A S D and the arrows are ui/controls.ts.
import { game } from '../logic/state';
import { pickWeapon, pointMouse, swapOpen, type PickId } from '../logic/swap';
import { swapCells } from '../render/swapPanel';
import { view } from '../render/screen';
import { Sfx } from '../audio';
import { $ } from './dom';

/** Wires the buttons (index.html #swapPad): a press picks that weapon. */
export function installSwapPad(): void {
  for (const b of $('swapPad').querySelectorAll<HTMLElement>('[data-w]')) {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (game.mode !== 'play') return; Sfx.init(); pickWeapon(b.dataset.w as PickId); });
    // the mouse over a cell points at it (BACKLOG 235); one that lay there as the panel opened does not until it moves
    b.addEventListener('pointermove', (e) => { if (e.pointerType === 'mouse' && (e.movementX || e.movementY)) pointMouse(b.dataset.w as PickId); });
    b.addEventListener('pointerleave', () => pointMouse(null));
  }
}

/** The smallest tap target, CSS px (docs/ART.md 换剑面板, BACKLOG 101). */
const MIN_TAP = 44;
/**
 * Each frame: the buttons follow the cells over the hero's head (page px), or hide when the panel is shut. The tap
 * targets are bigger than the drawn cells (at least 44×44) and laid like a pinwheel round the panel's middle, so each
 * holds its whole cell and no two overlap (BACKLOG 101): up takes the band above the middle shifted right, right the band
 * to the right shifted down, down below shifted left, left to the left shifted up.
 */
export function updateSwapPad(): void {
  const pad = $('swapPad'), on = swapOpen() && game.mode === 'play';
  if (pad.hidden === on) pad.hidden = !on;
  if (!on) return;
  const k = view.css, cells = swapCells(Math.round(game.camX)); if (!cells.length) return;
  const mx = cells.reduce((a, c) => a + c.x, 0) / cells.length, my = cells.reduce((a, c) => a + c.y, 0) / cells.length;
  const gap = Math.max(...cells.map((c) => Math.hypot(c.x - mx, c.y - my))) * k, cs = cells[0].s * k; // middle to a cell's middle; a cell's side
  const side = Math.ceil(Math.max(MIN_TAP, cs + 6, (gap + cs) / 2 + 3)), mid = cells.length > 4;
  // 换弹's fifth (BACKLOG 209) has the square in the middle, at least a finger wide; the four lie round it
  const half = mid ? Math.max(MIN_TAP / 2, Math.min(gap / 2, gap - cs / 2)) : gap / 2;
  const x0 = Math.round(view.left + mx * k - half), x1 = Math.round(view.left + mx * k + half);
  const y0 = Math.round(view.topPx + my * k - half), y1 = Math.round(view.topPx + my * k + half);
  const at: Record<string, [number, number]> = { up: [x0, y0 - side], right: [x1, y0], down: [x1 - side, y1], left: [x0 - side, y1 - side], mid: [x0, y0] };
  for (const b of pad.querySelectorAll<HTMLElement>('[data-w]')) b.hidden = !cells.some((c) => c.id === b.dataset.w);
  for (const c of cells) {
    const b = pad.querySelector<HTMLElement>(`[data-w="${c.id}"]`), p = at[c.dir]; if (!b || !p) continue; b.setAttribute('aria-label', c.name);
    b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px'; b.style.width = (c.dir === 'mid' ? x1 - x0 : side) + 'px'; b.style.height = (c.dir === 'mid' ? y1 - y0 : side) + 'px'; // each side rounds on its own
  }
}
