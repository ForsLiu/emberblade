// Pictures on the 新游戏 class cards (BACKLOG 43, docs/ART.md 界面·选职业): 剑士 and 枪手 are the
// hero as they look now (BACKLOG 206); the three classes not drawn yet are silhouettes of their three marks, filled 夜墨
// with a thin 暗金 edge.
import type { Hero } from '../logic/types';
import { drawHero } from './heroSprite';
import { save } from '../logic/state';
import { drawTo, px, ell } from './gfx';

/** Card canvas size in pixels (scaled up by CSS); feet stand at (CW / 2, FEET). */
export const CW = 44, CH = 56;
const FEET = 52, INK = '#0b0d18', GOLD = '#b08d57';

/** Each silhouette as shapes drawn in one colour `c` around the feet at (0, 0), facing right. */
const SIL: Record<string, (c: string) => void> = {
  // hood and a staff taller than the body
  mage: (c) => { px(-6, -26, 12, 26, c); px(-8, -6, 16, 6, c); ell(0, -32, 5, 6, c); px(-2, -39, 4, 3, c); px(8, -44, 2, 44, c); ell(9, -45, 3, 3, c); px(5, -22, 4, 3, c); },
  // hood and a pair of daggers held low
  assassin: (c) => { px(-4, -12, 3, 12, c); px(2, -12, 3, 10, c); px(5, -3, 3, 3, c); px(-5, -26, 10, 15, c); ell(0, -31, 5, 5, c); px(-1, -38, 3, 4, c); px(-5, -31, 2, 7, c); px(5, -20, 4, 3, c); px(8, -24, 2, 8, c); px(-9, -20, 4, 3, c); px(-11, -18, 2, 8, c); },
  // round shield in front and a long sword raised behind
  knight: (c) => { px(-5, -11, 4, 11, c); px(1, -11, 4, 11, c); px(-7, -28, 14, 18, c); px(-4, -36, 8, 8, c); px(-1, -39, 2, 3, c); ell(6, -19, 7, 8, c); px(-10, -26, 3, 3, c); px(-12, -46, 2, 22, c); px(-14, -26, 6, 2, c); },
};

/** A hero standing still, facing right, for the 剑士 and 枪手 cards. */
const standing = (): Hero => ({ state: 'idle', vx: 0, face: 1, anim: 0 } as unknown as Hero);

/** Draws class `id`'s card picture on `ctx` (cleared first). */
export function drawClassCard(ctx: CanvasRenderingContext2D, id: string): void {
  ctx.clearRect(0, 0, CW, CH);
  drawTo(ctx, () => {
    const sil = SIL[id];
    if (!sil) { // as class `id`, whoever is playing (another class's character: not their branch)
      const { cls, branch } = save; if (cls !== id) { save.cls = id; save.branch = null; }
      try { drawHero(standing(), CW / 2 - 2, FEET); } finally { save.cls = cls; save.branch = branch; } return;
    }
    ctx.save(); ctx.translate(CW / 2, FEET);
    for (const [dx, dy] of [[-1, 0], [1, 0], [0, -1], [0, 1]]) { ctx.save(); ctx.translate(dx, dy); sil(GOLD); ctx.restore(); }
    sil(INK);
    ctx.restore();
  });
}
