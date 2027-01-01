// Pictures on the 新游戏 class cards (BACKLOG 43, docs/ART.md 界面·选职业): each class is the hero as they look now (BACKLOG 206, 251, 286, 320).
import type { Hero } from '../logic/types';
import { drawHero } from './heroSprite';
import { save } from '../logic/state';
import { drawTo } from './gfx';

/** Card canvas size in pixels (scaled up by CSS); feet stand at (CW / 2, FEET). */
export const CW = 44, CH = 56;
const FEET = 52;

/** A hero standing still, facing right, for the cards. */
const standing = (): Hero => ({ state: 'idle', vx: 0, face: 1, anim: 0 } as unknown as Hero);

/** Draws class `id`'s card picture on `ctx` (cleared first). */
export function drawClassCard(ctx: CanvasRenderingContext2D, id: string): void {
  ctx.clearRect(0, 0, CW, CH);
  drawTo(ctx, () => { // as class `id`, whoever is playing (another class's character: not their branch)
    const { cls, branch } = save; if (cls !== id) { save.cls = id; save.branch = null; }
    try { drawHero(standing(), CW / 2 - 2, FEET); } finally { save.cls = cls; save.branch = branch; }
  });
}
