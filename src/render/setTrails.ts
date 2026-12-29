// 巡夜者 5 件's stomp rings and 灰烬 5 件's ash (BACKLOG 131, 183; docs/ART.md 套装和史诗的特效), drawn from logic/setMoves.ts
// (the same rings that hit). The stomp: a bright white-gold ring with stardust thrown up all along it. The ash: a ring of
// ivory and grey flecks round the hero's feet as they walk and spin (旋刃), drawn out behind them.
import { game, W } from '../logic/state';
import { finishOf, ringsNow, setFxOf } from '../logic/setMoves';
import type { MageMove } from '../logic/mageSets';
import type { KnifeMove } from '../logic/knifeSets';
import { g, px } from './gfx';
import { star4 } from './choice';

const STAR_WG = '#ffe9b0', CORE = '#fffbe8', ASH = ['#efe3c8', '#b9b0a0', '#7a7a8c'];
export function drawStomps(cam: number): void {
  for (const q of ringsNow()) {
    const x = q.x - cam, oval = (d: number, w: number, c: string): void => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, q.y, Math.max(1, q.r - d), Math.max(1, q.depth - d / 2), 0, 0, Math.PI * 2); g.stroke(); };
    g.save(); g.globalCompositeOperation = 'lighter'; g.globalAlpha = 0.3; oval(2, 14, STAR_WG); g.globalAlpha = 0.35; oval(12, 5, STAR_WG); g.restore();
    oval(0, 5, STAR_WG); oval(3, 2, CORE);
    // stardust thrown up along it, a small four-pointed star here and there
    for (let i = 0; i < 30; i++) {
      const a = i * 2.39996, k = (i * 0.37 + q.r / 34) % 1, X = x + Math.cos(a) * (q.r - 6 + (i % 4) * 4), Y = q.y + Math.sin(a) * q.depth - Math.sin(k * Math.PI) * (8 + (i % 3) * 6);
      if (i % 5) px(X, Y, i % 2 ? 2 : 1, i % 2 ? 2 : 1, i % 3 ? STAR_WG : CORE); else star4(X, Y, 4.5 * (1 - k * 0.5), 0, CORE);
    }
  }
}
/** The flecks behind the hero, then (`front`) those before them. */
export function drawAsh(cam: number, front: boolean): void {
  const h = W.hero; if (!h || h.dead || h.state !== 'move' || !h.move?.multi || setFxOf(h.move) || (h.move as MageMove).sweep || (h.move as KnifeMove).round || !finishOf(h.mkey)) return; // (扫光's: render/mageSets.ts, 乱刺's: render/knifeSets.ts)
  const t = game.atime, N = 44, box = h.move.multi.box, rx = box[1] * 0.8, x0 = h.x - cam;
  for (let i = 0; i < N; i++) {
    const a = -t * 9 + i / N * Math.PI * 2, s = Math.sin(a); if (s > 0 !== front) continue;
    const late = (i % 5) / 5, d = rx * (0.82 + 0.2 * Math.sin(i * 2.1)), X = x0 + Math.cos(a) * d - h.vx * 0.1 * late, Y = h.y - h.z - 2 + s * d * 0.3 - (i % 4) * 2.2;
    for (let j = 0; j < 3; j++) { g.globalAlpha = 0.9 - j * 0.3; px(X + s * j * 3, Y - Math.cos(a) * j, i % 3 && !j ? 3 : 2, 2, ASH[(i + j) % 3]); }
  }
  g.globalAlpha = 1;
}
