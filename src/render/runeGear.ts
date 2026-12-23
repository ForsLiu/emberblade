// 灵阵师's own gear looks (BACKLOG 136, docs/ART.md 套装和史诗的样子): 剑冢 2 件's ghost slash (a see-through ghost-blue
// sword shadow cutting out a length past the blade), 剑冢 3 件's soul-fire rings round the sword and its HUD icon, and 镇魂's
// small ghosts (see-through ghost-blue small skeleton knights, upper body only, rising out of mist, a soul flame in the
// helm, a short sword). Nothing here takes hits, so nothing gets an outline. Ghost blue and night indigo only.
import { tombLooks, tombStacks } from '../logic/runeSets';
import { requiemNow } from '../logic/runeEpics';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { g, px } from './gfx';
import { cx, S } from './screen';
import { solidity } from './summons';

const GHOST = '#bcd7ff', SHADE = '#2a3566', NIGHT = '#141a33';

/** 剑冢 3 件: a ring of soul fire round the blade per stack waiting (at most 3), in the sword's own frame (heroSprite). */
export function tombWrap(): void {
  const n = Math.min(3, tombStacks()); if (!n) return;
  const a = g.globalAlpha, t = game.atime;
  for (let i = 0; i < n; i++) {
    const x = 16 + i * 7, fl = Math.sin(t * 14 + i * 2);
    g.globalAlpha = a; for (const [w, c] of [[3.5, NIGHT], [2, GHOST]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, 0, 3, 6, 0, 0, Math.PI * 2); g.stroke(); } // 2 px solid on a dark bed (BACKLOG 183)
    g.globalAlpha = a; px(x - 1 + (fl > 0 ? 1 : 0), -10 - (fl > 0.5 ? 1 : 0), 2, 4, GHOST); px(x, -7, 1, 1, '#ffffff'); // playtest 136: thicker rings, bigger flames
  }
  g.globalAlpha = a;
}

/** 剑冢 3 件's HUD icon (docs/ART.md 主角身上的增益): a 7×7 ghost-blue soul flame, night-blue edge, at (`x0`, `y0`); the stacks, or null when none. */
export function drawTombHud(x0: number, y0: number): number | null {
  const n = tombStacks(); if (!n) return null;
  const x = x0 * S, y = y0 * S, u = S;
  cx.beginPath(); cx.moveTo(x, y - 3.4 * u); cx.quadraticCurveTo(x + 3 * u, y - 0.4 * u, x + 2 * u, y + 2.4 * u); cx.quadraticCurveTo(x, y + 3.6 * u, x - 2 * u, y + 2.4 * u); cx.quadraticCurveTo(x - 3 * u, y - 0.4 * u, x, y - 3.4 * u);
  cx.fillStyle = GHOST; cx.globalAlpha = 0.85; cx.fill(); cx.globalAlpha = 1; cx.lineWidth = Math.max(1, u * 0.6); cx.strokeStyle = NIGHT; cx.stroke();
  cx.fillStyle = '#ffffff'; cx.fillRect(x - 0.6 * u, y + 0.2 * u, 1.2 * u, 1.4 * u);
  return n;
}

/** 剑冢 2 件's ghost slashes: a see-through ghost-blue arc a length past the blade, fading over 0.3 s. */
export function drawTombSlashes(cam: number): void {
  for (const l of tombLooks()) {
    const k = clamp(l.age / 0.3, 0, 1), x = l.x - cam, y = l.y - 24, r = l.r * 0.85;
    g.save(); g.translate(x, y); g.scale(l.face, 1);
    g.globalAlpha = 0.55 * (1 - k); g.strokeStyle = GHOST; g.lineCap = 'round';
    g.lineWidth = 5; g.beginPath(); g.ellipse(0, 6, r, 22, 0, -1.2, 0.9); g.stroke();
    g.globalAlpha = 0.9 * (1 - k); g.lineWidth = 1.5; g.strokeStyle = '#ffffff'; g.beginPath(); g.ellipse(0, 6, r, 22, 0, -1.1, 0.8); g.stroke();
    g.restore();
  }
  g.globalAlpha = 1;
}

/** 镇魂's small ghosts (docs/ART.md 镇魂的小亡灵, about 20 px): rising out of their circle, following, striking, shrinking into a flame. */
export function drawRequiem(cam: number): void {
  const R = requiemNow(), t = game.atime;
  for (const q of R.all) {
    const cap = solidity(q.x, q.y, -99);
    const rise = clamp(q.age / 0.3, 0, 1), end = clamp(q.left / 0.4, 0, 1), a = Math.min(rise, end);
    const x = Math.round(q.x - cam), bob = Math.sin(t * 4 + q.x) * 1, foot = Math.round(q.y - 3 + bob), top = foot - 20 * rise * (0.4 + 0.6 * end);
    g.save(); g.translate(x, 0); g.scale(q.face, 1);
    // mist joining it to the ground
    for (let i = 0; i < 3; i++) { g.globalAlpha = Math.min(cap, a * (0.2 + i * 0.07)); g.fillStyle = GHOST; g.beginPath(); g.ellipse(Math.sin(t * 3 + i) * 1.5, foot - 1 - i * 2, 4 - i, 2, 0, 0, Math.PI * 2); g.fill(); }
    g.globalAlpha = Math.min(cap, a * 0.75); // playtest 136: a touch more solid
    // upper body: ribs over a dark shade, one shoulder plate
    px(-3, top + 7, 7, 7, SHADE); px(-3, top + 7, 6, 6, GHOST); px(-2, top + 9, 4, 1, SHADE); px(-2, top + 11, 4, 1, SHADE); px(3, top + 6, 3, 2, GHOST);
    // helm with a slit and a soul flame inside
    px(-3, top, 6, 6, GHOST); px(-2, top + 3, 4, 1, NIGHT);
    g.globalAlpha = Math.min(cap, a); px(0, top + 1 + (Math.sin(t * 12 + q.x) > 0 ? 0 : 1), 1, 2, '#ffffff');
    // the short sword, raised during a strike
    const sw = q.swing < 0.2 ? q.swing / 0.2 : 1, up = sw < 1 ? -8 + sw * 14 : 0;
    g.globalAlpha = Math.min(cap, a * 0.75); g.save(); g.translate(4, top + 9); g.rotate((up * Math.PI) / 60); px(0, -1, 2, 2, SHADE); px(2, -1, 7, 1, GHOST); g.restore();
    if (sw < 1) { g.globalAlpha = Math.min(cap, a * (1 - sw) * 0.8); g.strokeStyle = GHOST; g.lineWidth = 2; g.lineCap = 'round'; g.beginPath(); g.arc(4, top + 10, 10, -1.1, -1.1 + sw * 2.2); g.stroke(); }
    g.restore();
  }
  // gone: a soul flame shrinking away
  for (const o of R.gone) { const k = clamp(o.age / 0.5, 0, 1); g.globalAlpha = 0.8 * (1 - k); g.fillStyle = GHOST; g.beginPath(); g.ellipse(o.x - cam, o.y - 8 - k * 10, 3 * (1 - k) + 0.5, 4 * (1 - k) + 0.5, 0, 0, Math.PI * 2); g.fill(); }
  g.globalAlpha = 1;
}
