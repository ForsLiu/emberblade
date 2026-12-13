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

/** Each frame: the buttons follow the cells over the hero's head (page px), or hide when the panel is shut. */
export function updateSwapPad(): void {
  const pad = $('swapPad'), on = swapOpen() && game.mode === 'play';
  if (pad.hidden === on) pad.hidden = !on;
  if (!on) return;
  const k = view.css, cells = swapCells(Math.round(game.camX));
  for (const c of cells) {
    const b = pad.querySelector<HTMLElement>(`[data-w="${c.id}"]`); if (!b) continue;
    const s = (c.s + 6) * k; // a little bigger than the drawn cell, to be easy to hit
    b.style.left = Math.round(view.left + c.x * k - s / 2) + 'px'; b.style.top = Math.round(view.topPx + c.y * k - s / 2) + 'px';
    b.style.width = b.style.height = Math.round(s) + 'px';
  }
}
