// The 刺客's 残光, as they look (BACKLOG 303, docs/ART.md 残光的特效; the rules: logic/boonKnife.ts): 错身's shadow up to the waist out of the floor at somebody's back, one stab, and down again; 借影's flower of deep
// indigo with a line of dimmed gold along each petal; 回味's three green squares climbing from the feet of whoever has been gone off; 脏招's petal burst out of the flower over a head, the fifth the largest; 散箭's
// arrows, a red line behind each. (连环's trap in the air is any trap's: render/chase.ts.) No random number is asked for.
import { BLOOM_SEEN, bloomsNow, looseAt, looseNow, PASS_SEEN, passesNow, SIP_SEEN, sipsNow, TRICK_SEEN, tricksNow } from '../logic/boonKnife';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { extraBig } from '../logic/extraHit';
import { SORTS } from '../logic/venom';
import { flush, rect } from './batch';
import { HERO_FRAME } from './figure';
import { g, px } from './gfx';
import { RIM, SHADE } from './ravenOutfit';
import { sheet, up } from './shadeArts';
import { arrow } from './traps';
import { SORT_COL } from './venomFx';

const INK = '#141a34', PETAL = '#3a4680', STAR = '#fff6d8', GOLD = '#ffd36b', LEAF = '#b6e04a', MOSS = '#6f9430', RED = '#e0423a';
/** How far up out of the floor 错身's shadow comes: to its waist, px; at most so many of each at once. */
const WAIST = 12, SHOWN = 6, ARROWS = 24;

function passes(cam: number): void {
  const h = W.hero, l = passesNow().filter((q) => q.hit && !q.m.remove).slice(-SHOWN); if (!h || !l.length) return;
  const c = sheet('past', h, { state: 'move', mkey: 'slipBehind', move: W.D.skills.slipBehind, mt: 0.14, cast: h.cast });
  for (const q of l) {
    const t = game.atime - q.at, down = clamp((t - 0.2) / (PASS_SEEN - 0.2), 0, 1), x = q.m.x - q.face * (q.m.w / 2 + 10) - cam, y = q.m.y, cut = HERO_FRAME.oy - WAIST;
    for (const [w, col] of [[15, INK], [11, SHADE]] as const) { g.fillStyle = col; g.beginPath(); g.ellipse(x, y, w * (1 - down * 0.6), w * 0.33 * (1 - down * 0.6), 0, 0, Math.PI * 2); g.fill(); } const sunk = Math.round((cut - 4) * down * 0.6); /* back into the floor: less and less of it, from the bottom */ up(c, x, y + WAIST + sunk, q.face, 1, 1, 0, 0, Math.max(1, cut - sunk));
    if (t < 0.16) { const a = 1 - t / 0.16, n = Math.round(16 + 12 * a), X = q.m.x - cam - q.face * q.m.w * 0.3, z = y - q.m.z - Math.min(q.m.h * 0.45, 24), bar = (dx: number, w: number, hh: number, col: string): void => px(q.face > 0 ? X + dx : X - dx - w, z - hh / 2, w, hh, col); g.globalAlpha = 0.4 + 0.6 * a; bar(-3, n + 6, 5, INK); bar(-2, n + 4, 3, RIM); bar(0, n + 4, 1, STAR); g.globalAlpha = 1; }
  }
}
/** On the floor, under every warning and everybody: 借影's flower is broad (playtest 303). */
export function drawBlooms(cam: number): void {
  for (const q of bloomsNow()) {
    const u = clamp((game.atime - q.at) / BLOOM_SEEN, 0, 1), out = 1 - (1 - u) ** 3, r = q.r * (0.25 + 0.75 * out), x = q.x - cam, k = clamp((1 - u) * 2, 0, 1), N = 9;
    // each petal from the heart to its tip, flat on the floor, its middle bowed up as it opens
    const petal = (i: number, l: number, wide: number, lift: number): void => { const a = (i / N) * Math.PI * 2 + 0.2, X = Math.cos(a) * l, Y = Math.sin(a) * l * 0.35, sx = -Math.sin(a) * wide, sy = Math.cos(a) * wide * 0.45; g.moveTo(x, q.y); g.quadraticCurveTo(x + X * 0.55 + sx, q.y + Y * 0.55 + sy - lift, x + X, q.y + Y); g.quadraticCurveTo(x + X * 0.55 - sx, q.y + Y * 0.55 - sy - lift, x, q.y); };
    for (const [l, w, col] of [[r + 2, 17, INK], [r, 14, PETAL], [r * 0.7, 8, SHADE]] as const) { g.globalAlpha = k * 0.92; g.fillStyle = col; g.beginPath(); for (let i = 0; i < N; i++) petal(i, l, w, 20 * (1 - out) + 5); g.fill(); }
    g.globalAlpha = k; g.strokeStyle = RIM; g.lineWidth = 1.2; g.beginPath(); for (let i = 0; i < N; i++) petal(i, r * 0.9, 9, 20 * (1 - out) + 5); g.stroke(); if (u < 0.3) { px(x - 2, q.y - 4, 5, 3, STAR); } g.globalAlpha = 1;
  }
}
function sips(cam: number): void {
  for (const { m, at } of sipsNow().slice(-SHOWN * 2)) {
    if (m.dead || m.remove) continue; const u = (game.atime - at) / SIP_SEEN, x = Math.round(m.x - cam), y = Math.round(m.y - m.z), w = Math.max(9, Math.round(m.w * 0.42)); // one after another, and up
    for (let i = 0; i < 3; i++) { const v = clamp((u - i * 0.16) / 0.5, 0, 1); if (v <= 0 || (u > 0.85 && Math.floor(u * 40) % 2)) continue; const Y = Math.round(y - 3 - i * 8 * v), half = w - i * 2; for (const s of [-1, 1]) { const X = x + s * half; rect(INK, X - 2, Y - 6, 3, 8); rect(INK, X - 3, Y - 4, 5, 5); rect(MOSS, X - 1, Y - 5, 1, 2); rect(MOSS, X - 2, Y - 3, 3, 3); rect(LEAF, X - 2, Y - 2, 1, 1); } /* a drop going up: square, they were six bricks (BACKLOG 305d) */ }
  } flush(g);
}
function tricks(cam: number): void {
  const big = extraBig();
  for (const q of tricksNow().filter((o) => o.hit).slice(-SHOWN * 3)) {
    const u = clamp((game.atime - q.at) / TRICK_SEEN, 0, 1), out = 1 - (1 - u) ** 3, k = clamp((1 - u) * 1.8, 0, 1), x = q.m.x - cam, y = q.m.y - q.m.z - q.m.h - 12, far = (14 + (q.n - 2) * 8) * (0.4 + 0.6 * out), col = SORT_COL[SORTS[(q.n - 1) % SORTS.length]], all = q.n >= SORTS.length;
    g.globalAlpha = k; const r = W.D.well.boons.dirtyTrick as unknown as { r: number }; g.strokeStyle = LEAF; g.lineWidth = q.n - 1; g.beginPath(); g.ellipse(q.m.x - cam, q.m.y, r.r * big * out, r.r * big * out * 0.35, 0, 0, Math.PI * 2); g.stroke(); // how far it reaches
    const N = SORTS.length, a0 = all ? 0 : -Math.PI / 2 + ((q.n - 1) / N) * Math.PI * 2; // one broad petal thrown out on its own side of the flower, the fifth time all five: a shape, among the squares of the 引爆 (BACKLOG 305b)
    for (let i = 0; i < (all ? N : 1); i++) { const a = a0 + (i / N) * Math.PI * 2, X = Math.cos(a), Y = Math.sin(a) * 0.85, w = 7 + q.n * 1.6, r0 = far * 0.35 * out; for (const [d, c] of [[2.5, INK], [0, all ? SORT_COL[SORTS[i]] : col], [-w * 0.55, STAR]] as const) { const f = far * 1.15 + d, W0 = w + d, bx = x + X * r0, by = y + Y * r0, mx = x + X * (r0 + (f - r0) * 0.6), my = y + Y * (r0 + (f - r0) * 0.6); g.fillStyle = c; g.beginPath(); g.moveTo(bx - X * d, by - Y * d); g.quadraticCurveTo(mx - Y * W0, my + X * W0, x + X * f, y + Y * f); g.quadraticCurveTo(mx + Y * W0, my - X * W0, bx - X * d, by - Y * d); g.fill(); } }
    if (u < 0.25) { rect(STAR, Math.round(x) - q.n, Math.round(y) - 1, q.n * 2, 3); rect(STAR, Math.round(x) - 1, Math.round(y) - q.n, 3, q.n * 2); } flush(g); g.globalAlpha = 1;
  }
}
function loose(cam: number): void {
  for (const q of looseNow().filter((o) => o.t >= 0).slice(0, ARROWS)) {
    const p = looseAt(q), b = looseAt({ ...q, t: Math.max(0, q.t - 0.07) }), a = Math.atan2(p.y - b.y, p.x - b.x), l = Math.min(40, Math.hypot(p.x - b.x, p.y - b.y)); g.save(); g.translate(Math.round(p.x - cam), Math.round(p.y)); g.rotate(a);
    if (l > 2) { g.globalAlpha = 0.55; px(-14 - l, -1, l, 3, INK); g.globalAlpha = 0.95; px(-13 - l, 0, l, 1, RED); px(-13 - l * 0.4, 0, l * 0.3, 1, GOLD); g.globalAlpha = 1; } arrow(13); g.restore();
  }
}
/** Over the actors. */
export function drawKnifeBoons(cam: number): void { passes(cam); sips(cam); tricks(cam); loose(cam); }
