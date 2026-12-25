// The 枪手's 残光, as they look (BACKLOG 224, docs/ART.md 残光的特效): 余温's ring of low fire, 备件's cog. The rest is sparks, rings and bullets.
import { game, W } from '../logic/state';
import { boonGn } from '../logic/boonGun';
import { g, px } from './gfx';

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', BRASS = '#c9a24a', INK = '#141a2e';
/** A brass cog, turning. */
function cog(x: number, y: number, turn: boolean): void {
  px(x - 4, y - 4, 9, 9, INK); px(x - 2, y - 2, 5, 5, BRASS);
  if (turn) for (const u of [-3, 2]) for (const v of [-3, 2]) px(x + u, y + v, 2, 2, BRASS); else { px(x, y - 4, 1, 9, BRASS); px(x - 4, y, 9, 1, BRASS); }
  px(x - 1, y - 1, 3, 3, '#7a5c34'); px(x, y, 1, 1, GOLD);
}
export function drawGunBoons(cam: number): void {
  const a = g.globalAlpha, S = W.D.well.boons as unknown as Record<string, { life: number; hop: number }>;
  for (const q of boonGn.embers) { // a ring of small flames, sinking as it dies; a few more within
    const k = Math.min(1, q.left / S.embers.life + 0.25), n = Math.max(16, Math.round(q.r / 2.4)); g.globalAlpha = a * Math.min(1, q.left * 2);
    for (let i = 0; i < n; i++) {
      const u = (i / n) * Math.PI * 2, d = i % 4 === 3 ? 0.55 : 0.94, x = Math.round(q.x - cam + Math.cos(u) * q.r * d), y = Math.round(q.y + Math.sin(u) * q.ry * d), h = Math.round((6 + ((i * 5 + Math.floor(game.atime * 14)) % 4)) * k);
      px(x - 2, y - (h >> 1), 5, h >> 1, FIRE); px(x - 1, y - h + 2, 3, h, FIRE); px(x + (i % 2), y - h - 1, 1, 3, LAMP); px(x - 1, y - (h >> 1) + 1, 3, (h >> 1) - 1, i % 3 ? LAMP : GOLD);
    }
  }
  g.globalAlpha = a;
  for (const c of boonGn.cogs) if (S.spareParts.life - c.t > 1.5 || Math.floor(c.t * 10) % 2) cog(Math.round(c.x - cam), Math.round(c.y - 6 - Math.sin(Math.min(1, c.t / S.spareParts.hop) * Math.PI) * 20), Math.floor(c.t * 9) % 2 === 0);
}
