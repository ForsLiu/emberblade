// What the 刺客's skills of BACKLOG 284 look like (docs/ART.md 刺客的技能特效, 匕首的动作): 甩刀's fan coming down, 影步's streak along the floor, 锁链钩's chain, 乱刺's points. How he moves in them: knifeCards.ts.
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { hookNow, slipped } from '../logic/shade';
import { fanSpot, type KnifeMove } from '../logic/knifeSets';
import type { Hero } from '../logic/types';
import { ell, g, px } from './gfx';
import { hookIn } from './ravenGear';

const STEEL = '#b9c0cc', STEEL_LT = '#e6ebf2', STEEL_DK = '#6e7686', INK = '#0b0d18', CLOTH = '#efe3c8', STAR = '#fff6d8', GOLD = '#ffd36b';
/** The hero's own shadow: deep indigo, and just inside its edge a line of star gold a shade down (docs/ART.md 主角的影子). */
const SHADE = '#232a4a', RIM = '#d8ab4a';

/** On the floor: the way 影步 took, a band of shadow thinning out, darkest where he comes up; the two ends as he sinks and rises. */
export function drawSlip(cam: number): void {
  const h = W.hero; if (!h || h.state !== 'move' || !h.move?.slip) return; const t = h.mt, s = slipped(h), K = h.move.slip;
  const pool = (x: number, y: number, k: number): void => { if (k <= 0) return; ell(x - cam, y, 17 * k, 5 * k, RIM); ell(x - cam, y, 17 * k - 1.2, 5 * k - 1, SHADE); };
  if (!s) { pool(h.x, h.y, clamp(t / K.t, 0, 1)); const u = clamp((t - K.t * 0.4) / (K.t * 0.6), 0, 1); if (u > 0) { g.globalAlpha = 0.7; ell(h.x + h.face * 22 * u - cam, h.y, 20 * u, 3, SHADE); g.globalAlpha = 1; } return; }
  const fade = clamp(1 - (t - K.t) / (h.move.dur - K.t), 0, 1), n = Math.max(2, Math.ceil(Math.abs(s.x1 - s.x0) / 8));
  for (let i = 0; i <= n; i++) { const u = i / n, w = 2 + 3 * u; g.globalAlpha = fade * (0.35 + 0.5 * u); const x = s.x0 + (s.x1 - s.x0) * u - cam, y = s.y0 + (s.y1 - s.y0) * u; px(x - 5, y - w / 2, 10, w, SHADE); px(x - 5, y + w / 2 - 1.5, 10, 1, RIM); }
  g.globalAlpha = 1; pool(s.x0, s.y0, fade * 0.7); pool(s.x1, s.y1, fade);
}

/** 甩刀's knives as they fan out of his hands and come down, then stand in the floor a moment; those that struck somebody stick in them instead (render/knives.ts drawStuck). */
function drawFan(h: Hero, cam: number): void {
  const H = h.move!.hits![0], t = h.mt, from = H.t - 0.07, P = (h.move as KnifeMove).plant, N = P?.n ?? 11;
  for (let i = 0; i < N; i++) { // one after another, the nearest first
    const born = from + i * 0.011, u = clamp((t - born) / 0.09, 0, 1), gone = clamp((t - born - 0.22) / 0.18, 0, 1); if (u <= 0 || gone >= 1 || (P && u >= 1)) continue; /* (巡夜者 5 件: from there on render/knifeSets.ts's) */ const v = (i + 0.5) / N, at = P ? fanSpot(h, H.box, i, N) : null, tx = at?.x ?? h.x + h.face * (H.box[0] + (H.box[1] - H.box[0]) * v), ty = at?.y ?? h.y + Math.sin(i * 2.4) * H.box[2] * 0.8, x = h.x + h.face * 8 + (tx - h.x - h.face * 8) * u, y = h.y + (ty - h.y) * u, z = 58 * (1 - u) * (1 + 0.5 * u);
    const a = Math.atan2(58, (tx - h.x)); g.save(); g.globalAlpha = 1 - gone; g.translate(Math.round(x - cam), Math.round(y - z)); g.rotate(a);
    if (u < 1) { g.globalAlpha = 0.55; px(-22, 0, 18, 1, i % 2 ? GOLD : STAR); g.globalAlpha = 1; }
    px(-7, -2, 9, 4, INK); px(-3, -1, 6, 2, STEEL_LT); px(-6, -1, 3, 2, '#8a6340'); px(-9, -1, 3, 1, CLOTH); g.restore();
  }
}
/** The hook flying right, its shank at the origin [x, y, w, h, colour]: a bow of iron bent back on itself, its point star gold. */
const HOOK: readonly (readonly [number, number, number, number, string])[] = [[-3, -1, 5, 2, STEEL], [2, -2, 3, 2, STEEL_LT], [5, -1, 2, 5, STEEL_LT], [2, 4, 4, 2, STEEL], [-1, 3, 3, 2, STEEL], [-3, 1, 2, 2, GOLD], [-4, 0, 1, 1, STAR]];
/** 锁链钩: iron links one by one from his hand to the hook, star gold at its point; taut and shaking as it hauls. */
function drawChain(h: Hero, cam: number): void {
  const H = hookNow(h); if (!H) return; const K = h.move!.hook!, back = H.gone === null ? 0 : clamp((h.mt - H.gone) / 0.12, 0, 1); if (back >= 1) return;
  const x0 = h.x + h.face * 15, z0 = 25, m = H.m && H.gone === null ? H.m : null, tip = H.x + (x0 - H.x) * back, x1 = m ? m.x - h.face * m.w * 0.2 : tip, y1 = m ? m.y : h.y, z1 = m ? m.z + Math.min(m.h * 0.55, 60) : z0;
  const n = Math.max(1, Math.floor(Math.abs(x1 - x0) / 6)), sag = m ? 0 : 5 * (0.3 + back), dir = Math.sign(x1 - x0) || h.face;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n, shake = m ? Math.round(Math.sin(game.atime * 90 + i * 2)) : Math.round(Math.sin(u * 9 - h.mt * 40) * 1.5 * u), x = Math.round(x0 + (x1 - x0) * u - cam), y = Math.round(h.y + (y1 - h.y) * u - (z0 + (z1 - z0) * u) + Math.sin(u * Math.PI) * sag + shake);
    if (i % 2) { px(x - 4, y - 2, 8, 5, INK); px(x - 3, y - 1, 6, 3, STEEL); px(x - 1, y, 2, 1, INK); } else { px(x - 3, y - 1, 6, 3, INK); px(x - 3, y, 6, 1, STEEL_DK); }
  }
  if (H.row) for (const q of H.row.on) if (q.m !== m && !q.m.dead && back === 0) { const v = clamp((q.m.x - x0) / (x1 - x0 || 1), 0, 1); hookIn(Math.round(q.m.x - cam), Math.round(h.y + (y1 - h.y) * v - (z0 + (z1 - z0) * v)), dir); } // 鸦羽 5 件 (BACKLOG 300): a hook in each
  const hx = Math.round(x1 - cam), hy = Math.round(y1 - z1); for (const o of [1, 0]) for (const [u, v, w, l, c] of HOOK) px(hx + (dir > 0 ? u : -u - w) - o, hy + v - o, w + 2 * o, l + 2 * o, o ? INK : c);
  if (H.self && m) for (const dy of [-2, 2]) { const w = Math.abs(h.x - H.from.x); g.globalAlpha = 0.5; px(Math.min(h.x, H.from.x) - cam, h.y + dy, w, 1, '#8a7f78'); g.globalAlpha = 1; } // his two heels along the floor
  if (K && !m && back === 0) { g.globalAlpha = 0.5; px(dir > 0 ? hx - 26 : hx + 6, hy, 20, 1, GOLD); g.globalAlpha = 1; }
}
/** 锁链钩 before it is off: the chain whirled at his side, two rounds, the second wider. */
function drawWhirl(h: Hero, cam: number): void {
  const u = clamp(h.mt / h.move!.hook!.t, 0, 1), r = 9 + 9 * u, x0 = h.x + h.face * 8 - cam, y0 = h.y - 27, a = -u * Math.PI * 4;
  for (let i = 9; i >= 0; i--) { const b = a + i * 0.42, x = Math.round(x0 + Math.cos(b) * r * h.face), y = Math.round(y0 + Math.sin(b) * r); px(x - 2, y - 2, i ? 4 : 5, i ? 4 : 5, INK); px(x - 1, y - 1, i ? 2 : 3, i ? 2 : 3, i ? (i % 2 ? STEEL : STEEL_DK) : STAR); }
}
/** 乱刺's many: close in front of him short bright points, never where they were, thick and fast. */
function drawJabs(h: Hero, cam: number): void {
  const M = h.move!.multi!; if (h.mt < M.from || h.mt > M.to + 0.04) return; const f = Math.floor(h.mt / 0.034), rnd = (i: number): number => { const v = Math.sin((f - i % 3) * 12.9 + i * 78.2) * 43758.5; return v - Math.floor(v); };
  for (let i = 0; i < 9; i++) { const w = 5 + Math.round(rnd(i) * 6), x = 15 + rnd(i + 20) * (M.box[1] - 20), y = Math.round(h.y - 12 - rnd(i + 40) * 26), sx = Math.round(h.x + h.face * x - (h.face > 0 ? 0 : w) - cam); g.globalAlpha = [1, 0.75, 0.45][i % 3]; px(sx, y, w, i % 3 ? 1 : 2, i % 2 ? GOLD : STAR); }
  g.globalAlpha = 1;
}
/** Over everybody: the fan, the points, the chain. */
export function drawShadeSkills(cam: number): void { const h = W.hero; if (!h || h.state !== 'move' || !h.move) return; if (h.mkey === 'knifeFan') { if (h.move.hits) drawFan(h, cam); } else if (h.mkey === 'jabs' && h.move.multi) drawJabs(h, cam); else if (h.move.hook) { if (h.mt < h.move.hook.t) drawWhirl(h, cam); else drawChain(h, cam); } }
