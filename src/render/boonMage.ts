// The 魔法师's 残光, as they look (BACKLOG 269, docs/ART.md 残光的特效; the rules: logic/boonMage.ts): 归巢's 精灵 with its head down, a streak of green behind it; 旧账's slip of
// paper on its way from one head to the next. 星火's grains are render/reactFx.ts's, 满堂彩's rings and paper sparks and rings, 余颤 render/bondFx.ts and net.ts, 早到 pastFx.ts.
import { homesNow, slipAt, slipsNow } from '../logic/boonMage';
import { game } from '../logic/state';
import { drawSpirit } from './spirits';
import { g, px } from './gfx';

const LEAF = '#3fcf6e', LEAF_LT = '#a8f0b8', TIME = '#9b6bff', PAPER = '#f4ecd8', FOLD = '#cdb5ff', INK = '#2a1b4a';
/** Over the actors. */
export function drawMageBoons(cam: number): void {
  const a = g.globalAlpha;
  for (const o of homesNow()) {
    const l = [...o.trail, { x: o.q.x, y: o.q.y - o.q.z }]; g.lineCap = 'round';
    for (const [w, c, k] of [[14, LEAF, 0.7], [7, LEAF_LT, 0.95]] as const) for (let i = 1; i < l.length; i++) { g.globalAlpha = (a * k * i) / l.length; g.strokeStyle = c; g.lineWidth = (w * i) / l.length; g.beginPath(); g.moveTo(l[i - 1].x - cam, l[i - 1].y - 9); g.lineTo(l[i].x - cam, l[i].y - 9); g.stroke(); }
    g.globalAlpha = a; const x = Math.round(o.q.x - cam), y = Math.round(o.q.y - o.q.z) - 8; g.save(); g.translate(x, y); g.rotate(0.45 * o.q.face); g.translate(-x, -y); drawSpirit(o.q, cam); g.restore();
  }
  for (const q of slipsNow()) {
    const p = slipAt(q), x = Math.round(p.x - cam), y = Math.round(p.y) - 6, f = Math.floor(game.atime * 14) % 2; g.globalAlpha = a;
    px(x - 7, y - 8, 14, 16, INK); px(x - 6, y - 7, 12, 14, PAPER); px(x + 2, y - 7, 4, 4, INK); px(x + 2, y - 7, 3, 3, FOLD); // a corner turned down
    px(x - 4, y - 2, 8, 1, TIME); px(x - 4, y + 1, 8, 1, TIME); px(x - 4, y + 4, 5, 1, TIME); g.globalAlpha = a * 0.6; px(x - 10 - f, y - 3, 2, 2, FOLD); px(x + 9 + f, y + 3, 2, 2, FOLD);
  }
  g.globalAlpha = a;
}
