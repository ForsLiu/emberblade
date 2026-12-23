// How solid 灵阵师's summons are drawn (BACKLOG 183, docs/ART.md M6 统一重画·特效): over the hero, a knight or 统领 沃伦 goes down
// to four tenths, so the one the player steers is always seen; while 你的影子 kneels and its three spots wait, all of them do,
// and render/scene.ts draws them behind it, its hand and the starlight. They stay out and act as before: looks only.
import { game, W } from '../logic/state';

/** Four tenths; 1: as solid as they are drawn anyway. */
export const FAINT = 0.4;
/** The most opaque anything of a summon at (x, y) may be drawn, it and its sword `half` px either side of its middle. */
export function solidity(x: number, y: number, half: number): number {
  if (game.choice) return FAINT;
  const h = W.hero; return h && !h.dead && Math.abs(h.x - x) < half + 8 && Math.abs(h.y - y) < 14 ? FAINT : 1;
}
