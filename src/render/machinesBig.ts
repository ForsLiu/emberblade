// 旋翼蜂, 铁卫 and what 超载 leaves of any machine (BACKLOG 215, docs/ART.md 机械). In the machine's own space: (0, 0) at its feet,
// facing right; render/machines.ts puts it there. No outline: they take no hits.
import type { Machine } from '../logic/machines';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { g, px } from './gfx';

/** 铁卫's plates: darker than the little ones that stand at its feet. */
const HULL = '#8f6d40', BRASS = '#b08d57', BRASS_DK = '#7a5c34', BRASS_LT = '#e0c088', WOOD = '#6b4a2f', WOOD_DK = '#46301f', IRON = '#565668', IRON_DK = '#363644', DARK = '#241d1a', GOLD = '#ffd36b', STAR = '#fff6d8', FIRE = '#ff8a2a', LAMP = '#ffb347';

/** 旋翼蜂, 8 px: a flat body, rotors too fast to see, a thin gun barrel for a tail that it turns on whom it shoots; it nods as it flies. */
export function drawBee(q: Machine, tired: boolean): void {
  g.translate(0, -Math.round(q.z)); const age = q.shot ? game.atime - q.shot.at : 9, a = g.globalAlpha, f = Math.floor(q.go * 40) % 2;
  if (q.dive !== null) g.rotate(0.5); else if (tired && Math.floor(q.t * 5) % 3 === 0) g.translate(0, 1);
  g.globalAlpha = a * 0.55; px(-7 + f, -6, 7, 1, STAR); px(1 - f, -6, 7, 1, STAR); g.globalAlpha = a * 0.3; px(-8, -5, 16, 1, BRASS_LT); g.globalAlpha = a; // the blur of the blades
  px(0, -5, 1, 2, IRON); px(-4, -3, 8, 4, BRASS); px(-4, -3, 8, 1, BRASS_LT); px(-3, 1, 6, 1, BRASS_DK); px(-1, -2, 2, 2, GOLD); px(-1, -2, 1, 1, STAR);
  px(4, -2, 2, 2, tired ? BRASS_DK : LAMP); px(2, 1, 6, 1, IRON); px(7, 1, 2, 1, DARK); px(-6, -2, 2, 1, BRASS_DK); px(-7, -3, 1, 3, BRASS_LT); // its eye, the barrel under it, a little key behind
  if (age < 0.05) { px(9, 0, 3, 3, FIRE); px(9, 1, 2, 1, STAR); }
}

/** One of its arms from the shoulder, `r` from hanging (0) to straight ahead (1) and on up, `long` as far as it is stretched; an ink edge, or it is lost on the body. */
function arm(x: number, y: number, r: number, long: number, back: boolean): void {
  const a = (Math.PI / 2) * (1 - r), n = Math.ceil(5 * long), seg = (22 * long) / n, at = (i: number): [number, number] => [Math.round(x + Math.cos(a) * seg * i), Math.round(y + Math.sin(a) * seg * i)], [u, v] = at(n);
  for (let i = 0; i < n; i++) { const [p, q] = at(i); px(p - 4, q - 4, 8, 8, DARK); } px(u - 6, v - 5, 11, 11, DARK);
  for (let i = 0; i < n; i++) { const [p, q] = at(i); px(p - 3, q - 3, 6, 6, i === 2 ? IRON : back ? BRASS_DK : BRASS); px(p - 3, q - 3, 6, 1, i === 2 ? '#8a8a9c' : back ? BRASS : BRASS_LT); }
  px(u - 5, v - 4, 9, 9, back ? IRON_DK : IRON); px(u - 5, v - 4, 9, 2, back ? IRON : '#8a8a9c'); px(u - 3, v + 1, 1, 3, DARK); px(u, v + 1, 1, 3, DARK);
}
/** 铁卫, 47 px: a head over the hero and twice as wide, arms down to its knees, a furnace for a belly glowing through its bars. */
export function drawGuard(q: Machine, tired: boolean, key: (x: number, y: number) => void): void {
  const M = q.M.kind === 'guard' ? q.M : null; if (!M) return;
  const s = Math.floor(q.ran / 9) % 4, a = s === 0 ? 4 : s === 2 ? -4 : 0, up = s % 2, sink = tired && Math.floor(q.t * 5) % 3 ? 1 : 0, rise = Math.max(0, Math.round((1 - q.t / 0.2) * 14));
  // the arms: hanging; flung out, then closing; both fists up, then down
  const sway = 0.05 * Math.sin(q.go * 2); let near = sway, far = -sway, long = 1, lean = 0;
  if (q.grab) { // one flung out low, one high, then both shut in front of it
    const t = q.grab.t, w = M.grab.wind; if (t < w) { const u = t / w; near = 0.55 * u; far = 1.5 * u; long = 1 + 0.9 * u; lean = 3 * u; } else { const u = clamp((t - w) / M.grab.time, 0, 1); near = 0.55 + 0.4 * u; far = 1.5 - 0.42 * u; long = 1.9 - 0.8 * u; lean = 3 - 4 * u; }
  } else if (q.fist !== null) { near = 1.7; far = 1.85; lean = -2; } else if (q.volley) { near = 0.5; far = 0.7; lean = 4; }
  g.translate(0, rise + sink);
  px(-8 - a, -9, 6, 9 - (up ? 1 : 0), IRON_DK); px(-9 - a, -2, 8, 2, DARK); px(2 + a, -9, 6, 9, IRON); px(2 + a, -9, 6, 1, '#8a8a9c'); px(1 + a, -2, 9, 2, DARK); // short legs
  g.translate(lean, -up); key(-23, -27);
  arm(14, -30, far, long, true);
  px(-12, -36, 24, 27, DARK); px(-11, -35, 22, 25, HULL); px(-11, -35, 22, 3, BRASS); px(-11, -35, 4, 25, BRASS); px(7, -32, 4, 22, BRASS_DK); px(-11, -12, 22, 2, BRASS_DK); // a barrel of a body
  px(-11, -27, 22, 1, WOOD_DK); for (const u of [-9, -4, 1, 6]) px(u, -29, 1, 1, STAR); // a seam and its rivets
  const hot = 0.7 + 0.3 * Math.sin(q.go * 9), al = g.globalAlpha; px(-5, -25, 13, 12, DARK); g.globalAlpha = al * (tired ? hot * 0.5 : 1); px(-4, -24, 11, 10, FIRE); px(-3, -20 - Math.round(hot * 2), 9, 6 + Math.round(hot * 2), LAMP); px(0, -18, 4, 4, GOLD); g.globalAlpha = al; for (const u of [-2, 1, 4]) px(u, -25, 1, 12, DARK); // the furnace and its bars
  px(-1, -32, 4, 3, GOLD); px(0, -31, 2, 1, STAR); // its heart
  px(-6, -47, 13, 12, DARK); px(-5, -46, 11, 10, IRON); px(-5, -46, 11, 2, '#8a8a9c'); px(-7, -38, 15, 3, BRASS_DK); px(0, -43, 6, 3, DARK); px(1, -42, 4, 1, tired ? BRASS_DK : LAMP); // a small head, one slit for its eyes
  arm(-13, -29, near, long, false); px(-19, -37, 12, 8, DARK); px(-18, -36, 10, 6, BRASS_DK); px(-18, -36, 10, 2, BRASS_LT);
  const rang = game.atime - q.rang; if (rang < 0.1) { px(11, -30, 2, 18, STAR); px(13, -26, 1, 10, GOLD); } // where a bullet struck it
}

/** 超载 is about to go: lamp orange through every seam of a machine `w` px wide and `h` px tall, and it shakes. */
export function overheated(): number { const h = W.hero, O = h?.state === 'move' ? h.move?.overload : undefined; return O && h!.mt < O.t ? h!.mt / O.t : 0; }
export function drawSeams(q: Machine, k: number): void {
  const [w, h] = SIZE[q.M.kind], y = -Math.round(q.z), a = g.globalAlpha; g.globalAlpha = a * k;
  for (let i = 0; i < 8; i++) px(Math.round(-w / 2 + ((i * 7) % w)), y - 3 - Math.round((i / 8) * (h - 5)), i % 2 ? 6 : 2, i % 2 ? 2 : 5, i % 2 ? FIRE : LAMP); g.globalAlpha = a;
}
/** How wide and how tall each kind is, px. */
export const SIZE: Record<Machine['M']['kind'], readonly [number, number]> = { windup: [10, 16], turret: [16, 22], bee: [12, 8], guard: [38, 47] };
/** Blown apart: its parts spin on the floor; in the last moments they fly back to where they were on it. */
export function drawApart(q: Machine): void {
  const [w, h] = SIZE[q.M.kind], n = q.M.kind === 'guard' ? 12 : q.M.kind === 'bee' ? 4 : 7, back = clamp(1 - (q.off ?? 0) / 0.4, 0, 1), u = back * back;
  for (let i = 0; i < n; i++) {
    const r = i * 2.4, x0 = Math.cos(r) * (8 + (i % 3) * 5) * (w / 18), y0 = Math.sin(r) * 5, x1 = ((i % 3) - 1) * w * 0.3, y1 = -(i / n) * h - 2 - (q.M.kind === 'bee' ? q.z : 0);
    const x = Math.round(x0 + (x1 - x0) * u), y = Math.round(y0 + (y1 - y0) * u), turn = Math.floor(q.t * (3 + back * 20) + i) % 4, big = q.M.kind === 'guard' ? 5 : 3, W2 = turn % 2 ? big : Math.max(1, big - 2), H2 = turn % 2 ? Math.max(1, big - 2) : big, col = [BRASS, IRON, WOOD, BRASS_LT][i % 4];
    px(x - 1, y - H2 - 1, W2 + 2, H2 + 2, DARK); px(x, y - H2, W2, H2, col);
  }
  const x = Math.round(Math.sin(q.t * 6)); px(x, -3 - Math.round((h * 0.6 + (q.M.kind === 'bee' ? q.z : 0)) * u), 3, 3, GOLD); px(x + 1, -2 - Math.round((h * 0.6 + (q.M.kind === 'bee' ? q.z : 0)) * u), 1, 1, STAR); // its heart goes on
}
