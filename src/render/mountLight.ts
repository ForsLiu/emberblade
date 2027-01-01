// What 火花's blows leave about them with him on her back (BACKLOG 333, docs/ART.md 火花落地（333：骑乘）, 特效): three rents of her claw, the half round of her tail along the floor, two rows of teeth shut on each other, the roll of fire and the
// low tongue before it, her prints burning behind a charge. On the floor's frame, outside her picture.
import { game, W } from '../logic/state';
import { mounted, mountSeen } from '../logic/mount';
import { clamp } from '../logic/util';
import { ell, g, px, setTint } from './gfx';
import { drawHero } from './heroSprite';

const LAMP = '#ffc266', RED = '#c8322a', CORE = '#fff6d8', FIRE = '#ff8a2a', GLOW = '#ffd36b';
/** Under everybody: the prints of a charge, himself left behind in red. */
export function drawMountFloor(cam: number): void {
  const h = W.hero, R = mountSeen().rush, a0 = g.globalAlpha; if (!h || !R) return; const n = Math.abs(R.x - R.x0), f = Math.sign(R.x - R.x0) || h.face;
  for (let d = 0, i = 0; d < n; d += 17, i++) { const v = game.atime - (R.at + (d / 700)), k = 1 - clamp(v / 0.8, 0, 1); if (v < 0 || !k) continue; const x = Math.round(R.x0 - cam + f * d), y = Math.round(R.y + (i % 2 ? 4 : -4)), up = Math.round(3 + 7 * k); g.globalAlpha = a0 * Math.min(1, k * 2); px(x - 4, y - 1, 8, 3, '#1a1420'); px(x - 3, y - 1, 6, 1, FIRE); px(x - 2, y, 4, 1, LAMP); g.globalAlpha = a0 * 0.8 * k; px(x - 2, y - 1 - up, 4, up, FIRE); px(x - 1, y - 1 - Math.round(up * 0.6), 2, Math.round(up * 0.6), LAMP); }
  const end = game.atime - R.done; if (end >= 0 && end < 0.8) { g.globalAlpha = a0 * (1 - end / 0.8); for (const [u, w] of [[-34, -3], [-28, 4], [22, -3], [30, 4]] as const) px(Math.round(R.x - cam + f * u) - 9, Math.round(R.y + w), 18, 1, '#3f2b20'); }
  if (mounted() && h.mkey === 'dragonRush' && h.mt > 0.14 && h.mt < 0.5) for (const [i, a] of [[2, 0.15], [1, 0.35]] as const) { g.globalAlpha = a0 * a; setTint(RED); drawHero(h, Math.round(h.x - cam - h.face * 22 * i), Math.round(h.y - h.z), undefined, undefined, true); setTint(null); }
  g.globalAlpha = a0;
}
/** Over them. */
export function drawMountLight(cam: number): void {
  const h = W.hero, a0 = g.globalAlpha; if (!h) return; const t = h.mt, x = h.x - cam, y = h.y - h.z, f = h.face, on = mounted() && h.state === 'move', dot = (u: number, v: number, w: number, k: number, c: string): void => px(Math.round(x + (f > 0 ? u : -u - w)), Math.round(y + v), w, k, c);
  if (on && (h.mkey === 'atk1' || h.mkey === 'dash') && t > 0.11 && t < 0.3) { const q = clamp((t - 0.11) / 0.05, 0, 1); g.globalAlpha = a0 * (1 - clamp((t - 0.16) / 0.12, 0, 1)); for (const [x0, y0, x1, y1] of [[40, -46, 52, -5], [50, -50, 62, -7], [60, -50, 71, -11]] as const) for (let i = 0; i <= 20 * q; i++) { const r = i / 20, s = Math.sin(r * Math.PI), u = x0 + (x1 - x0) * r + 5 * s, v = y0 + (y1 - y0) * r, w = Math.round(1 + 3 * s); dot(u - w / 2 - 1, v, w + 2, 3, RED); dot(u - w / 2, v, w, 3, LAMP); if (r > 0.3 && r < 0.7) dot(u, v, 1, 3, CORE); } }
  if (on && h.mkey === 'atk2' && t > 0.13 && t < 0.32) { const q = clamp((t - 0.13) / 0.06, 0, 1), k = 1 - clamp((t - 0.19) / 0.12, 0, 1); for (let i = 0; i <= 40 * q; i++) { const r = i / 40, a = Math.PI * (1 - r), w = Math.round(1 + 3 * r), u = -20 + 60 * Math.cos(a), v = -9 + 8 * Math.sin(a); g.globalAlpha = a0 * k * (0.25 + 0.6 * r / q); dot(u, v - w / 2, 4, w + 1, RED); dot(u, v - w / 2, 4, w, LAMP); if (r > q * 0.66) dot(u, v, 4, 1, CORE); } }
  if (on && h.mkey === 'atk3' && t > 0.2 && t < 0.36) {
    const q = clamp((t - 0.2) / 0.06, 0, 1), c = mountSeen().gift ? GLOW : CORE, top = -49 + 9 * q, low = -23 - 9 * q; g.globalAlpha = a0 * (1 - clamp((t - 0.26) / 0.1, 0, 1));
    for (const u of [54, 62, 70, 78]) { for (let i = 0; i < 9; i++) { const w = 7 - Math.round(i * 0.75); dot(u + (7 - w) / 2, top + i, w, 1, c); } dot(u, top, 7, 1, RED); } for (const u of [58, 65, 72, 79]) { for (let i = 0; i < 8; i++) { const w = 7 - Math.round(i * 0.8); dot(u + (7 - w) / 2, low - i, w, 1, c); } dot(u, low, 7, 1, RED); } if (t >= 0.26) dot(54, -37, 30, 2, CORE);
  }
  if (mounted() && h.state === 'idle' && game.atime % 4 < 0.4) { const v = (game.atime % 4) / 0.4; g.globalAlpha = a0 * 0.5 * (1 - v); for (const s of [0, 1]) dot(42 + 8 * v + s * 4, -47 + s * 3 - 3 * v, 3 + Math.round(2 * v), 2 + Math.round(v), '#c9ced8'); } // she snorts
  const R = mountSeen().fire; if (R) roll(R.x - cam, R.y, R.face, game.atime - R.at, a0); g.globalAlpha = a0;
}
/** 龙息, `v` s after it has left her mouth. */
function roll(x: number, y: number, f: number, v: number, a0: number): void {
  if (v > 0.45) return; const low = 1 - clamp((v - 0.2) / 0.25, 0, 1), T = Math.floor(game.atime * 24); g.globalAlpha = a0 * 0.55;
  for (let u = 30; u < 170; u += 4) { const k = Math.round((5 + ((u * 7 + T * 3) % 5)) * low); if (!k) continue; const X = Math.round(x + (f > 0 ? u : -u - 4)); px(X, Math.round(y) - k, 4, k, RED); px(X, Math.round(y) - Math.round(k * 0.6), 4, Math.round(k * 0.6), FIRE); }
  const q = clamp(v / 0.22, 0, 1), cx = x + f * (46 + 90 * q), cy = y - 34 + 10 * q, r = 12 + 16 * q;
  if (v < 0.22) { [[RED, 1, 0.65], [FIRE, 0.78, 0.65], [LAMP, 0.52, 0.5], [CORE, 0.26, 0.5]].forEach(([c, k, a], i) => { g.globalAlpha = a0 * Number(a); ell(cx - f * 6 * i * q, cy, r * 1.25 * Number(k), r * Number(k), String(c)); }); for (let i = 0; i < 6; i++) { const a = f * (q * Math.PI * 3) + i * Math.PI / 3, X = cx + Math.cos(a) * r * 1.25, Y = cy + Math.sin(a) * r; if (Y > y - 2) continue; g.globalAlpha = a0 * 0.8; px(Math.round(X) - 2, Math.round(Y) - 2, 4, 4, i % 2 ? FIRE : LAMP); } return; }
  const e = clamp((v - 0.22) / 0.16, 0, 1); for (let i = 0; i < 5; i++) { const k = Math.round((12 + (i * 5) % 7) * (1 - e)); g.globalAlpha = a0 * (1 - e); px(Math.round(cx + (i - 2) * 11) - 2, Math.round(y - 6 - 22 * e - k), 4, k, i % 2 ? FIRE : RED); px(Math.round(cx + (i - 2) * 11) - 1, Math.round(y - 6 - 22 * e - k * 0.6), 2, Math.round(k * 0.6), LAMP); }
}
