// 还礼 on the HUD, what goes back off the shield, and who stands dizzy after a 盾击 (BACKLOG 316, docs/ART.md 盾（M11，骑士）, 举盾、弹回去, 盾击; the rules: logic/gift.ts). The lantern on the
// shield itself: render/shieldKit.ts.
import { giftNow } from '../logic/gift';
import { dazed } from '../logic/beetle';
import { game } from '../logic/state';
import { ell, px, tinted } from './gfx';
import { cx, S } from './screen';
import type { BackProj, Mon } from '../logic/types';

const STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#b08d57', INK = '#14101c', STEEL = '#626a7e', STEEL_LT = '#9aa2b4', FLAME = ['#3c3a46', '#e07a2a', '#ffb347', '#ffe2a0'] as const;

/** The small round shield with its lantern about (`x`, `y`) (logical px), round it how long what is on it stays. Null: no 骑士. */
export function drawGiftHud(x: number, y: number): { tier: number; left: number } | null {
  const q = giftNow(); if (!q) return null; const on = q.blink && Math.floor(game.atime * 8) % 2 ? 0 : q.tier;
  const disc = (r: number, c: string): void => { cx.fillStyle = c; cx.beginPath(); cx.arc(x * S, y * S, r * S, 0, Math.PI * 2); cx.fill(); }, box = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect((x + u) * S, (y + v) * S, w * S, h * S); };
  disc(6.5, INK); disc(5.4, STEEL_LT); disc(4.6, STEEL);
  box(-0.5, -4.4, 1, 1, GOLD_DK); box(-1.6, -3.5, 3.2, 0.8, GOLD_DK); box(-2.3, -2.7, 4.6, 4.8, FLAME[0]); box(-1.6, 2.1, 3.2, 0.8, GOLD_DK);
  // a flame, not a level: it stands higher and wider the more there is
  const flame = (w: number, h: number, c: string): void => { cx.fillStyle = c; cx.beginPath(); cx.moveTo(x * S, (y + 1.9 - h) * S); cx.quadraticCurveTo((x + w) * S, (y + 1.9 - h * 0.35) * S, x * S, (y + 1.9) * S); cx.quadraticCurveTo((x - w) * S, (y + 1.9 - h * 0.35) * S, x * S, (y + 1.9 - h) * S); cx.fill(); };
  if (on === 3) { box(-2.3, -2.7, 4.6, 4.8, FLAME[1]); } if (on) { flame([0, 1.6, 2.6, 3.6][on], [0, 2.2, 3.6, 4.6][on], FLAME[on === 1 ? 2 : on]); if (on > 1) flame(1.4, 2, STAR); }
  if (q.v > 0) { cx.strokeStyle = on ? GOLD : GOLD_DK; cx.lineWidth = 0.9 * S; cx.beginPath(); cx.arc(x * S, y * S, 6.1 * S, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (q.left / q.time)); cx.stroke(); }
  return { tier: q.tier, left: q.left };
}

/** What a 骑士 sent back: the thing itself, head and tail the other way round, a trail of star gold behind it. */
export function drawFlung(p: BackProj, cam: number): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), f = p.face;
  for (let i = 5; i > 0; i--) px(x - f * i * 5 - 1, y - 1 + (p.bomb ? Math.round(p.bomb.vz * i * 0.012) : 0), i < 3 ? 3 : 2, i < 3 ? 2 : 1, i < 3 ? STAR : GOLD);
  if (p.bomb) { const c = p.bomb.rock ? '#6e665c' : p.bomb.keg && !p.bomb.ball ? '#8a6a40' : '#1b1b22'; ell(x, y - 2, 5, 5, GOLD); ell(x, y - 2, 4, 4, c); px(x - 2, y - 5, 2, 1, STAR); return; }
  if (p.look === 'shot') { px(f > 0 ? x : x - 7, y, 7, 1, STAR); px(x - 1, y - 1, 2, 3, GOLD); return; }
  ell(x, y, 6, 6, GOLD_DK); ell(x, y, 5, 5, GOLD); ell(x + f, y - 1, 2, 2, STAR);
}

/** Two small stars of dark gold going round the head of whoever stands dizzy; 晶甲虫 has its own (render/beetle.ts). */
export function drawDizzy(e: Mon, sx: number, sy: number): void {
  if (e.kind === 'beetle' || e.dead || tinted() || !(dazed(e) || (e.dazeUp && e.state === 'down'))) return;
  const top = sy - (e.state === 'down' ? 12 : e.h) - 7; for (let i = 0; i < 2; i++) { const a = game.atime * 5 + i * Math.PI, x = Math.round(sx + Math.cos(a) * 9), y = Math.round(top + Math.sin(a) * 2.5); px(x - 1, y, 3, 1, GOLD_DK); px(x, y - 1, 1, 3, GOLD_DK); px(x, y, 1, 1, GOLD); }
}
