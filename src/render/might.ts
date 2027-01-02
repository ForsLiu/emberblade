// 龙威 as it is drawn (BACKLOG 334, docs/ART.md 龙威（334）; the rules: logic/might.ts): a dragon of fire going round his waist, head and tail never meeting; a row of tongues before the planted shield; three strands of fire from the
// drill's point to the floor; streaks of wind; slabs of the floor heaved up. No full ring, nothing round or curved that shines. What is thrown about: logic/mightFx.ts.
import { game, W } from '../logic/state';
import { gustNow, orbitAt, orbitNow, plantNow } from '../logic/might';
import { heroShape } from '../logic/shapes';
import { mounted } from '../logic/mount';
import { clamp } from '../logic/util';
import { g, px } from './gfx';
import { bitmap } from './figure';
import { OPEN } from './petArt';
import { PET_COLS } from './pet';
import { petNow } from '../logic/pet';
const RED = '#c8322a', FIRE = '#ff8a2a', LAMP = '#ffc266', CORE = '#fff6d8';
/** A tongue of fire, its foot at (x, y), leaning `lean` px at the tip. */
function tongue(x: number, y: number, w: number, k: number, lean: number, a: number, core = true): void {
  for (const [c, q, p] of [[RED, 1, 1], [FIRE, 0.7, 0.8], [LAMP, 0.42, 0.56], ...(core ? [[CORE, 0.18, 0.3] as const] : [])] as const) for (let v = 0; v < k * p; v += 3) { const u = v / (k * p), half = (w / 2) * q * (u < 0.2 ? 0.75 + 1.25 * u : 1 - (u - 0.2) / 0.8); if (half < 0.5) break; g.globalAlpha = a; px(Math.round(x + lean * (v / k) ** 1.6 - half), Math.round(y - v - 3), Math.max(1, Math.round(half * 2)), 3, c); }
}
/** Her own head leads it while she has nothing else to do; else one of fire. */
const flames = (): Record<string, string> => ({ ...PET_COLS, a: FIRE, b: RED, c: '#7c1a24', h: LAMP, i: FIRE, w: CORE, y: LAMP }); // (asked for as it is drawn: render/pet.ts may come after this file, and the dev server stood still at it, BACKLOG 339b)
/** 守护: the back half before he is drawn, the front half after. */
export function drawOrbit(cam: number, front: boolean): void {
  const q = orbitNow(), h = W.hero; if (!q || !h) return; const a0 = g.globalAlpha * (h.mkey === 'dragonMight' && h.state === 'move' && heroShape() === 'drill' ? 0.4 : 1) /* (the strands of 螺旋绞杀 are the same fire: it gives way) */, a1 = g.globalAlpha, grow = clamp(q.t / 0.25, 0, 1), rx = q.r * (0.4 + 0.6 * grow), ry = rx * q.yScale, long = 4.9 * grow * clamp(q.left / 1, 0.1, 1), head = orbitAt(q.t), x = h.x - cam, y = h.y - h.z - (mounted() ? 22 : 12), n = 44, T = Math.floor(game.atime * 20);
  for (let i = n; i >= 1; i--) {
    const u = i / n, a = head - u * long, s = Math.sin(a); if ((s > 0) !== front) continue; const k = 1 - u, X = Math.round(x + Math.cos(a) * rx), Y = Math.round(y + s * ry), tall = Math.round((3 + 7 * k) * (0.7 + 0.15 * ((i * 5 + T) % 5))), wide = 4 + Math.round(3 * k);
    g.globalAlpha = a0 * (front ? 0.8 : 0.5) * (0.3 + 0.7 * k); px(X - (wide >> 1), Y - (tall >> 1), wide, tall, RED); px(X - (wide >> 1), Y - (tall >> 2), wide, tall >> 1, FIRE); if (k > 0.3) px(X - 1, Y - 1, 3, 2, LAMP); if (i % 4 === T % 4 && k > 0.3) { px(X, Y - (tall >> 1) - 4, 2, 4, FIRE); px(X - 1, Y - (tall >> 1) - 1, 4, 1, RED); }
  }
  const s = Math.sin(head); if ((s > 0) === front) { const fx = Math.sin(head) <= 0 ? 1 : -1; g.globalAlpha = a0 * (front ? 1 : 0.8); g.save(); g.translate(Math.round(x + Math.cos(head) * rx), Math.round(y + s * ry)); g.scale(fx, 1); bitmap(-5, -6, OPEN, petRests() ? PET_COLS : flames()); g.restore(); }
  g.globalAlpha = a1;
}
/** She is the ring: not at his shoulder. */
export const petRests = (): boolean => { const p = petNow(); return !!orbitNow() && !!p && (p.act === 'fly' || p.act === 'chin' || p.act === 'sit'); };
/** 龙盾格挡's wall. Far tongues first, those nearer than the shield after him. */
export function drawPlant(cam: number, front: boolean): void {
  const h = W.hero, q = plantNow(h); if (h?.state === 'move' && h.mkey === 'dragonMight' && heroShape() === 'ward' && h.mt > 0.08 && h.mt < 0.3) { const e = (h.mt - 0.08) / 0.22, a0 = g.globalAlpha; for (const [d, k] of [[-15, 20], [-8, 27], [0, 31], [8, 26], [15, 19]] as const) if ((d > 0) === front) tongue(h.x - cam + h.face * (30 + 34 * Math.sqrt(e) - Math.abs(d) * 0.4), h.y + d * 0.7, 13, k * (1 - 0.7 * e), h.face * (10 + 10 * e), a0 * 0.75 * (1 - 0.6 * e)); g.globalAlpha = a0; return; } if (!h || !q || q.rising) return; const a0 = g.globalAlpha, up = clamp(q.t / 0.1, 0.2, 1), T = game.atime;
  for (const [u, d, w, k] of [[20, -17, 13, 24], [30, -12, 15, 31], [36, -4, 15, 36], [35, 5, 15, 30], [26, 12, 13, 22]] as const) { if ((d > 0) !== front) continue; const b = Math.sin(T * 13 + u) * 0.5 + Math.sin(T * 21 + d) * 0.5; tongue(h.x - cam + h.face * u * q.far / 40, h.y + d, w, (k + 4 * b) * up, h.face * (3 + 3 * b), a0 * (front ? 0.5 : 0.62)); }
  g.globalAlpha = a0;
}
/** 螺旋绞杀: three strands of fire from the drill's point down and out to the floor. */
export function drawWhirl(cam: number, front: boolean): void {
  const h = W.hero; if (!h || h.state !== 'move' || h.mkey !== 'dragonMight' || heroShape() !== 'drill') return; const t = h.mt, on = clamp((t - 0.1) / 0.16, 0, 1), shut = clamp((t - 1.08) / 0.12, 0, 1); if (!on || t > 1.38) return;
  const a0 = g.globalAlpha; if (t >= 1.2) { const e = (t - 1.2) / 0.18; for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * Math.PI * 2, S = Math.sin(a), r = 24 + 60 * Math.sqrt(e); if ((S > 0) === front) tongue(h.x - cam + Math.cos(a) * r, h.y + S * r * 0.3, 9, (16 + i * 5 % 9) * (1 - e * 0.8), Math.cos(a) * 7, a0 * 0.75 * (1 - e * 0.5)); } g.globalAlpha = a0; return; }
  const R = 84 * on * (1 - 0.72 * shut), high = 82, x = h.x - cam, y = h.y - h.z;
  const top = h.face * 24 * Math.cos((t - 0.24) / 0.48 * Math.PI * 2) * (1 - shut);
  for (let s = 0; s < 3; s++) for (let i = 0; i < 40; i++) { const u = i / 40, a = -h.face * (t * 11 + s * 2.094 + u * 4.2), r = 3 + (R - 3) * (1 - u) ** 1.2, S = Math.sin(a); if ((S > 0) !== front) continue; const X = x + top * u * u + Math.cos(a) * r, Y = y - u * high + S * r * 0.3, w = Math.round(4 + 6 * (1 - u)), k = Math.round(3 + 3 * (1 - u)); g.globalAlpha = a0 * (front ? 0.7 : 0.4); px(Math.round(X - w / 2), Math.round(Y) - k, w, k, RED); px(Math.round(X - w / 2) + 1, Math.round(Y) - k, w - 2, Math.max(1, k - 2), FIRE); if (front && i % 3) px(Math.round(X) - 1, Math.round(Y) - k, 3, 1, LAMP); }
  g.globalAlpha = a0;
}
/** 振翼: two runs of long streaks. */
export function drawGust(cam: number): void {
  const q = gustNow(); if (!q) return; const v = game.atime - q.at; if (v > 0.34) return; const a0 = g.globalAlpha, run = (far: number, dir: number, n: number, a: number): void => {
    for (let i = 0; i < n; i++) { const late = (i * 7 % n) / n * 0.05, p = clamp((v - late) / 0.2, 0, 1), fade = 1 - clamp((v - late - 0.16) / 0.14, 0, 1), d = ((i * 3) % n) / n * 2 - 1, y = q.y + d * 30 - q.z - 8 - ((i * 11) % 5) * 9, tip = 14 + (far - 14) * p, long = Math.min(tip - 12, 46 + (i % 3) * 14); if (p <= 0 || fade <= 0) continue;
      for (let j = 0; j < long; j += 4) { const e = 1 - j / long, lift = Math.sin((tip - j) * 0.055 + i) * 3 - 9 * p * p * e ** 4; g.globalAlpha = a0 * a * fade * (0.25 + 0.65 * e); px(Math.round(q.x - cam + dir * (tip - j)) - 2, Math.round(y + lift), 4, e > 0.6 ? 2 : 1, i % 3 ? LAMP : FIRE); if (e > 0.5) px(Math.round(q.x - cam + dir * (tip - j)) - 2, Math.round(y + lift) + (e > 0.6 ? 2 : 1), 4, 1, RED); } } };
  run(170, q.face, q.n ? 11 : 8, 0.85); run(80, -q.face, 4, 0.5); g.globalAlpha = a0;
}
/** 践踏: slabs heaved up, one after the other, either way. */
export function drawSlabs(cam: number): void {
  const h = W.hero; if (!h || h.mkey !== 'dragonMight' || !mounted() || h.state !== 'move' || h.mt < 0.42) return; const t = h.mt - 0.42, a0 = g.globalAlpha;
  for (const [row, d0] of [[-1, 0], [1, 8]] as const) for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const d = 16 + d0 + i * 20; if (d > 106) continue; const v = t - d / 700; if (v < 0) continue; const up = v < 0.05 ? v / 0.05 : 1 - clamp((v - 0.05) / 0.3, 0, 1), k = Math.round((12 - i * 1.5) * up), x = Math.round(h.x - cam + s * d), y = Math.round(h.y + row * 13); const gap = 1 - clamp((v - 0.2) / 0.3, 0, 1);
    g.globalAlpha = a0 * gap; px(x - 8, y - 1, 16, 2, '#1a1420'); px(x - 6, y - 1 - Math.round(7 * up), 2, Math.round(7 * up) + 1, FIRE); px(x + 3, y - 1 - Math.round(5 * up), 2, Math.round(5 * up) + 1, RED); px(x - 7, y - 1, 13, 1, FIRE); g.globalAlpha = a0; if (!k) continue;
    for (let j = 0; j < 16; j += 4) { const z = Math.round(k * (s > 0 ? j : 12 - j) / 12); px(x - 8 + j, y - z - 5, 4, 2, '#a8865c'); px(x - 8 + j, y - z - 3, 4, 3, '#6b4a2f'); px(x - 8 + j, y - z, 4, 1, '#3f2b20'); } }
  g.globalAlpha = a0;
}
