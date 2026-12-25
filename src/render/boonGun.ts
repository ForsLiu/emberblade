// The 枪手's 残光, as they look (BACKLOG 224, docs/ART.md 残光的特效): 余温's ring of low fire (in rows among the actors), 备件's cog. The rest is sparks, rings and bullets.
import { game, W } from '../logic/state';
import { boonGn } from '../logic/boonGun';
import { g, px } from './gfx';

const FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', INK = '#141a2e';
/** 备件's own metal (docs/ART.md: a deep copper, not the shells' brass), light to dark. */
const COPPER_LT = '#e8a468', COPPER = '#b06e30', COPPER_DK = '#6a3c18';
/** A copper cog, 9 px, turning: teeth straight, then slanting; a hole through it. */
function cog(x: number, y: number, turn: boolean): void {
  const teeth = turn ? [[-5, -5], [3, -5], [-5, 3], [3, 3]] : [[-1, -5], [-1, 3], [-5, -1], [3, -1]];
  for (const [u, v] of teeth) px(x + u - 1, y + v - 1, 5, 5, INK); px(x - 4, y - 4, 9, 9, INK);
  for (const [u, v] of teeth) px(x + u, y + v, 3, 3, COPPER); px(x - 3, y - 3, 7, 7, COPPER); px(x - 3, y - 3, 7, 1, COPPER_LT); px(x - 3, y - 3, 1, 7, COPPER_LT); px(x + 3, y - 2, 1, 6, COPPER_DK); px(x - 1, y - 1, 3, 3, INK);
}
/** 余温's ring of small flames, sinking as it dies, a few more within: those whose foot is from row `y0` down to before `y1`, so that whoever stands in it is in front of the back half (BACKLOG 227). */
export function drawEmbers(cam: number, y0: number, y1: number): void {
  if (!boonGn.embers.length) return; const a = g.globalAlpha, life = (W.D.well.boons.embers as unknown as { life: number }).life;
  for (const q of boonGn.embers) {
    const k = Math.min(1, q.left / life + 0.25), n = Math.max(16, Math.round(q.r / 2.4)); g.globalAlpha = a * Math.min(1, q.left * 2);
    for (let i = 0; i < n; i++) {
      const u = (i / n) * Math.PI * 2, d = i % 4 === 3 ? 0.55 : 0.94, foot = q.y + Math.sin(u) * q.ry * d; if (foot < y0 || foot >= y1) continue;
      const x = Math.round(q.x - cam + Math.cos(u) * q.r * d), y = Math.round(foot), h = Math.round((6 + ((i * 5 + Math.floor(game.atime * 14)) % 4)) * k);
      px(x - 2, y - (h >> 1), 5, h >> 1, FIRE); px(x - 1, y - h + 2, 3, h, FIRE); px(x + (i % 2), y - h - 1, 1, 3, LAMP); px(x - 1, y - (h >> 1) + 1, 3, (h >> 1) - 1, i % 3 ? LAMP : GOLD);
    }
  }
  g.globalAlpha = a;
}
export function drawGunBoons(cam: number): void {
  const a = g.globalAlpha, S = W.D.well.boons as unknown as Record<string, { life: number; hop: number }>;
  // 回马枪: the fire of the three shots drawn out into one arc, scarf red with a gold heart, the later shots' end the brighter
  const l = boonGn.arc.filter((p) => game.atime - p.at < 0.28);
  if (l.length > 1) for (const [w, col] of [[7, '#c8455a'], [3, GOLD]] as const) for (let i = 1; i < l.length; i++) {
    const p = l[i - 1], q = l[i]; g.globalAlpha = a * (1 - (game.atime - q.at) / 0.28); g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x - cam, p.y); g.quadraticCurveTo((p.x + q.x) / 2 - cam, Math.min(p.y, q.y) - 5, q.x - cam, q.y); g.stroke();
  }
  g.globalAlpha = a;
  for (const c of boonGn.cogs) if (S.spareParts.life - c.t > 1.5 || Math.floor(c.t * 10) % 2) cog(Math.round(c.x - cam), Math.round(c.y - 6 - Math.sin(Math.min(1, c.t / S.spareParts.hop) * Math.PI) * 20), Math.floor(c.t * 9) % 2 === 0);
}
