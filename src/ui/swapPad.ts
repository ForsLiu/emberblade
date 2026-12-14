// The 换剑 panel's tap and click targets (BACKLOG 92, docs/ART.md 换剑面板: 手机直接点格子): four see-through buttons laid
// over the cells render/swapPanel.ts draws, shown only while the panel is open. Keys W A S D and the arrows are ui/controls.ts.
import { game } from '../logic/state';
import { pickWeapon, swapOpen } from '../logic/swap';
import type { WeaponId } from '../logic/data';
import { swapCells } from '../render/swapPanel';
import { weaponSpec } from '../logic/saint';
import { view } from '../render/screen';
import { Sfx } from '../audio';
import { $ } from './dom';

/** Wires the four buttons (index.html #swapPad): a press picks that weapon. */
export function installSwapPad(): void {
  for (const b of $('swapPad').querySelectorAll<HTMLElement>('[data-w]')) {
    b.setAttribute('aria-label', weaponSpec(b.dataset.w as WeaponId)?.name ?? '');
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); if (game.mode !== 'play') return; Sfx.init(); pickWeapon(b.dataset.w as WeaponId); });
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
  const side = Math.ceil(Math.max(MIN_TAP, cs + 6, (gap + cs) / 2 + 3)), half = gap / 2;
  const x0 = Math.round(view.left + mx * k - half), x1 = Math.round(view.left + mx * k + half);
  const y0 = Math.round(view.topPx + my * k - half), y1 = Math.round(view.topPx + my * k + half);
  const at: Record<string, [number, number]> = { up: [x0, y0 - side], right: [x1, y0], down: [x1 - side, y1], left: [x0 - side, y1 - side] };
  for (const c of cells) {
    const b = pad.querySelector<HTMLElement>(`[data-w="${c.id}"]`), p = at[weaponSpec(c.id)?.dir ?? 'up']; if (!b || !p) continue;
    b.style.left = p[0] + 'px'; b.style.top = p[1] + 'px'; b.style.width = b.style.height = side + 'px';
  }
}
