// 引星, 扫光, 引力井 and 空间切割 (BACKLOG 249, docs/ART.md 魔法师的技能特效; the rules: logic/arcane.ts). Star white and gold; what bends time and
// space 奇术紫, no ink and no cold cyan: the well is not 天洞.
import { game, W } from '../logic/state';
import { bigOf } from '../logic/pace';
import { FLARE, SPLIT } from '../logic/arcane';
import { clamp } from '../logic/util';
import type { Hero, PitProj, SlitProj, StarProj } from '../logic/types';
import { buf, frameCtx, g, px, shadeOf, tintColor } from './gfx';
import { drawLight } from './clearView';
import { heldStar, starHigh, starSize } from './mageSets';
import type { MageMove } from '../logic/mageSets';
import { faded, pale, paleRing } from './pastFx';
import { lineIn } from '../logic/portal';
import { rayOuts, slitOuts } from './chronoGear';

const STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#c9a24a', TIME = '#9b6bff', TIME_LT = '#cdb5ff', DARK = '#140c22', STONE = '#8d8496', GRASS = '#6f7a58';
/** An ellipse of the floor, outlined. */
function hoop(x: number, y: number, rx: number, ry: number, col: string, w = 1): void { g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); g.stroke(); }

/** Where the star comes down: one very thin ring of gold, and another closing on the middle (an enemy's warning is filled, and red). */
export function drawStarMark(p: StarProj, cam: number): void {
  if (p.down) return; if (p.past) { paleRing(p.x - cam, p.y, p.S.r * p.big, p.S.r * p.big * p.S.yScale); return; }
  const x = p.x - cam, r = p.S.r * p.big, k = clamp(p.t / p.T, 0, 1), a = g.globalAlpha;
  g.globalAlpha = a * (0.45 + 0.4 * k); hoop(x, p.y, r, r * p.S.yScale, GOLD); g.globalAlpha = a * 0.5 * k; hoop(x, p.y, r * (1 - k), r * p.S.yScale * (1 - k), STAR); g.globalAlpha = a;
}
/** The star itself, a fist of light with a long tail, down from the top of the picture. */
export function drawStarFall(p: StarProj, cam: number): void {
  if (p.down) return; if (p.hung) { hungFall(p, cam); return; }
  const u = clamp(p.t / p.T, 0, 1), q = u * u, x = Math.round(p.x - cam - p.face * 46 * (1 - q)), z = 250 * (1 - q), y = Math.round(p.y - z - 6), a = g.globalAlpha;
  for (let i = 14; i > 0; i--) { const s = Math.max(1, Math.round(6 - i * 0.38)); g.globalAlpha = a * (1 - i / 15) * 0.9; px(x - p.face * i * 1.5 - (s >> 1), y - i * 6 - (s >> 1), s, 7, i < 4 ? STAR : i < 9 ? GOLD : GOLD_DK); }
  g.globalAlpha = a * 0.35; px(x - 7, y - 4, 14, 8, GOLD); px(x - 4, y - 7, 8, 14, GOLD); g.globalAlpha = a;
  px(x - 4, y - 2, 8, 5, GOLD); px(x - 2, y - 4, 5, 8, GOLD); px(x - 2, y - 2, 4, 4, '#ffffff');
}

/** Let go from overhead (巡夜者 5 件, BACKLOG 256): the rope snapped, up a little, over and down, a tail of light the way it came. */
function hungFall(p: StarProj, cam: number): void {
  const H = p.hung!, at = (u: number): [number, number] => [H.x + (p.x - H.x) * u - cam, H.y + (p.y - H.y) * u - starHigh(H.p) * (1 - u) - 70 * Math.sin(Math.PI * Math.min(1, u * 0.95 + 0.05)) * (1 - u)], u = clamp(p.t / p.T, 0, 1) ** 1.6, r = starSize(H.p), a = g.globalAlpha;
  for (let i = 9; i > 0; i--) { const [X, Y] = at(Math.max(0, u - i * 0.035)), s = Math.max(2, Math.round(r * (1.7 - i * 0.16))); g.globalAlpha = a * (1 - i / 10) * 0.8; px(X - s / 2, Y - s / 2, s, s, i < 3 ? STAR : i < 6 ? GOLD : GOLD_DK); }
  g.globalAlpha = a; const [x, y] = at(u); heldStar(Math.round(x), Math.round(y), r, p.t);
  if (p.t < 0.12) for (let i = 0; i < 5; i++) px(H.x - cam + p.face * (8 - i * 2) + p.t * 60 * (i % 2 ? 1 : -1), H.y - 40 - i * 4 + p.t * p.t * 900, 2, 3, i % 2 ? STAR : GOLD); // the rope in bits
}

/** The well on the floor: a hole of 12 px, a ring of 奇术紫, stones and blades of grass turning in; at the end it draws to a point. */
export function drawPit(p: PitProj, cam: number): void { if (p.past) paleRing(p.x - cam, p.y, 10, 5.5); pale(p, () => pit(p, cam)); }
function pit(p: PitProj, cam: number): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y), t = p.t, P = p.P, a = g.globalAlpha, fly = 0.12;
  if (t < fly) { const u = t / fly, X = p.x0 + (p.x - p.x0) * u - cam, Y = p.y0 + (p.y - p.y0) * u - 26 * (1 - u) - 14 * Math.sin(Math.PI * u); px(X - 2, Y - 2, 5, 5, TIME); px(X - 1, Y - 1, 3, 3, DARK); return; }
  const shut = clamp((P.time - t) / 0.14, 0, 1), open = Math.min(1, (t - fly) / 0.1) * shut, r = P.r * p.big;
  g.globalAlpha = a * 0.4 * open; hoop(x, y, r, r * P.yScale, TIME); // how far it reaches
  for (let i = 0; i < 3; i++) { const u = 1 - ((t * 1.1 + i / 3) % 1); g.globalAlpha = a * 0.5 * (1 - u) * open; hoop(x, y, 8 + (r - 8) * u, (8 + (r - 8) * u) * P.yScale, TIME_LT); }
  g.globalAlpha = a; const s = 0.15 + 0.85 * open;
  g.fillStyle = TIME; g.beginPath(); g.ellipse(x, y, 9 * s, 5 * s, 0, 0, Math.PI * 2); g.fill(); g.fillStyle = DARK; g.beginPath(); g.ellipse(x, y, 6.5 * s, 3.4 * s, 0, 0, Math.PI * 2); g.fill();
  for (let i = 0; i < 12; i++) { // round and in, quicker near the middle
    const u = (t * 0.9 + i * 0.37) % 1, d = (1 - u) ** 1.5 * r * 0.8 + 6, q = i * 2.4 + 5 * u * u + t * 2; g.globalAlpha = a * Math.min(1, u * 4) * open;
    px(Math.round(x + Math.cos(q) * d), Math.round(y + Math.sin(q) * d * P.yScale - (1 - u) * 3), i % 3 ? 2 : 1, i % 3 === 1 ? 2 : i % 3 ? 1 : 3, i % 3 === 1 ? STONE : i % 3 ? TIME_LT : GRASS);
  }
  if (shut < 1) { g.globalAlpha = a * (1 - shut); px(x - 1, y - 2, 3, 3, STAR); } g.globalAlpha = a;
}

/** 引星 down, over whoever it struck (they stand white for a moment themselves, so its heart has a gold edge): a white core, four long points of light, then a ring flat along the floor and chips of star. */
function starBurst(p: StarProj, cam: number): void {
  const t = p.t - p.T, u = clamp(t / FLARE, 0, 1), x = Math.round(p.x - cam), y = Math.round(p.y - 8), r = p.S.r * p.big, a = g.globalAlpha, core = Math.max(0, 1 - t / 0.16);
  const wide = r * Math.min(1, 0.3 + 1.5 * u); for (const [w, c, k] of [[7, GOLD_DK, 0.35], [4, GOLD, 0.75], [2, STAR, 1]] as const) { g.globalAlpha = a * k * (1 - u * u); hoop(x, p.y, wide, wide * p.S.yScale, c, w * (1 - 0.5 * u) * (1 + (p.hung?.p ?? 0))); } // (gathered full: twice as thick)
  g.globalAlpha = a; if (core > 0) drawLight(t, () => {
    const R = Math.round(6 + 15 * core), q = Math.max(1, Math.round(5 * core));
    for (const [d, w, c] of [[R * 1.9, q + 4, GOLD_DK], [R * 1.75, q + 2, GOLD], [R * 1.5, q, '#ffffff']] as const) { const h = w / 2 + 1; g.fillStyle = c; g.beginPath(); g.moveTo(x - d * 1.15, y); g.lineTo(x, y - h); g.lineTo(x + d * 1.15, y); g.lineTo(x, y + h); g.closePath(); g.moveTo(x, y - d * 1.6); g.lineTo(x + h, y); g.lineTo(x, y + d * 0.4); g.lineTo(x - h, y); g.closePath(); g.fill(); } // four long points, thin at their ends
    for (const [k, c] of [[1, GOLD_DK], [0.86, GOLD], [0.7, STAR], [0.5, '#ffffff']] as const) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, R * k, R * k * 0.85, 0, 0, Math.PI * 2); g.fill(); }
  });
  for (let i = 0; i < 12; i++) { const q = i * 2.4 + p.cast, d = r * 0.9 * Math.sqrt(u) * (0.5 + (i % 4) / 6), up = 30 * u * (1 + (i % 3)) - 80 * u * u; g.globalAlpha = a * (1 - u); px(x + Math.cos(q) * d - 1, p.y + Math.sin(q) * d * 0.4 - Math.max(0, up) - 2, i % 3 ? 3 : 2, i % 3 ? 3 : 2, i % 2 ? GOLD : STAR); }
  g.globalAlpha = a;
}
/** What comes out of the other door (钟楼 5 件, BACKLOG 268): as it is now, or was as it split. */
const viaOf = (p: SlitProj): SlitProj['via'] => (p.split ? p.via : lineIn(p, p.box[1])?.outs);
/** Where 空间切割 is, on the picture. */
const slitAt = (p: SlitProj, cam: number): { lo: number; w: number; y: number } => { const b = p.box, x0 = p.x + p.face * b[0] - cam, x1 = p.x + p.face * b[1] - cam; return { lo: Math.round(Math.min(x0, x1)), w: Math.round(Math.abs(x1 - x0)), y: Math.round(p.y - p.z - 22) }; };
/** 空间切割 before it splits: a hair of 奇术紫 drawn from the hero out, a point of light running along it until the moment comes. */
export function drawSlit(p: SlitProj, cam: number): void {
  if (p.split) return; const { lo, w, y } = slitAt(p, cam), a = g.globalAlpha, u = clamp(p.t / 0.06, 0, 1), l = Math.round(w * u); px(p.face > 0 ? lo : lo + w - l, y, l, 1, TIME); const V = viaOf(p); if (V) slitOuts(V, cam, u, 0);
  if (u >= 1) { const q = Math.round(((p.t - 0.06) / p.L.after) * w); g.globalAlpha = a * 0.9; px((p.face > 0 ? lo + q : lo + w - q) - 5, y, 10, 1, STAR); g.globalAlpha = a; }
}
/** How much of the picture above and below the cut slips, px. */
const FLAP = 15;
const sheet = frameCtx(Object.assign(document.createElement('canvas'), { width: buf.width, height: FLAP * 2 }), false);
/**
 * Split: the picture itself is cut along the line like a sheet of paper. What is above it slips 3 px one way and up, what is below 3 px the other and
 * down, each less the further from the cut; in the gap, widest in the middle, the night with its stars; a thin violet edge on both sides.
 */
function cutPaper(p: SlitProj, cam: number): void {
  const { lo, w, y } = slitAt(p, cam), u = clamp((p.t - p.L.after) / SPLIT, 0, 1), k = Math.sin(Math.PI * Math.min(1, u * 1.15 + 0.22)); if (k <= 0.02) return; if (p.via) slitOuts(p.via, cam, 1, k);
  const a = g.globalAlpha, slip = 3 * k, gape = 3.2 * k, x0 = Math.max(0, lo), x1 = Math.min(buf.width, lo + w), W0 = x1 - x0, top = y - FLAP, off = Math.round(g.getTransform().f || 0); if (W0 < 4 || top + off < 0 || y + FLAP + off > buf.height) return; // `off`: the picture shaken
  const half = (x: number): number => Math.max(0, Math.round(gape * Math.sqrt(Math.max(0, 1 - (2 * (x - lo) / w - 1) ** 2)) + (((x >> 2) * 7) % 3 === 0 ? 0.4 : 0)));
  sheet.clearRect(0, 0, W0, FLAP * 2); sheet.drawImage(buf, x0, top + off, W0, FLAP * 2, 0, 0, W0, FLAP * 2);
  const sm = g.imageSmoothingEnabled; g.imageSmoothingEnabled = false;
  for (let i = 0; i < FLAP; i += 3) { const q = Math.round(slip * (i + 3) / FLAP), v = FLAP * 2 - 3 - i; g.drawImage(sheet.canvas, 0, i, W0, 3, x0 + q, top + i, W0, 3); g.drawImage(sheet.canvas, 0, v, W0, 3, x0 - q, top + v, W0, 3); } // most at the cut, none at the far edge
  g.imageSmoothingEnabled = sm;
  const ink = { [DARK]: new Path2D(), [STAR]: new Path2D(), [TIME]: new Path2D(), [GOLD]: new Path2D() }; // a fill a colour: a long cut is some three hundred little blocks
  for (let x = x0; x < x1; x += 4) { const h = half(x); if (!h) continue; ink[DARK].rect(x, y - h, 4, h * 2); ink[STAR].rect(x + 1, y - h - 1, 4, 1); ink[TIME].rect(x - 1, y + h, 4, 1); }
  for (let i = 0; i < Math.round(w / 9); i++) { const x = lo + ((i * 53 + 17) % w), h = half(x); if (h > 1 && x > x0 && x < x1) ink[i % 3 ? STAR : GOLD].rect(x, y - h + 1 + ((i * 5) % (h * 2 - 1)), i % 4 ? 1 : 2, 1); }
  for (const [c, q] of Object.entries(ink)) { g.fillStyle = tintColor() ?? shadeOf(c); g.fill(q); }
  g.globalAlpha = a;
}
/** What 引星 and 空间切割 do to the picture at their moment, over everybody (render/scene.ts). */
export function drawArcaneBursts(cam: number): void { for (const p of W.projs) if (p.k === 'star' && p.down) pale(p, () => starBurst(p, cam)); else if (p.k === 'slit' && p.split) faded(p, () => cutPaper(p, cam)); }

/** The rows 扫光 lay on in the last half second. */
const trail: { x: number; y: number; face: number; l: number; at: number }[] = [];
const TRAIL = 0.5;
/** 扫光: from the head of the 法杖 to the floor at its end, 6 px, white between gold; the end lags behind as the hero goes up or down, and leaves a pale trace. */
export function drawRay(cam: number): void {
  const h: Hero | null = W.hero, m = h?.state === 'move' && h.move?.moveY && !(h.move as MageMove).sweep ? h.move.multi : undefined, now = game.atime, a = g.globalAlpha;
  while (trail.length && (now - trail[0].at > TRAIL || trail[0].at > now)) trail.shift();
  /** `x`, `y`: where the hero stands (or stood); `end`: the row its far end is on. */
  const beam = (x: number, y: number, face: number, l: number, end: number, w: number, col: string): void => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x + face * 27 - cam, y - 20); g.lineTo(x + face * l - cam, end - 5); g.stroke(); };
  for (const q of trail) { g.globalAlpha = a * 0.3 * (1 - (now - q.at) / TRAIL); beam(q.x, q.y, q.face, q.l, q.y, 2, GOLD); } g.globalAlpha = a;
  if (!h || !m || h.mt < m.from - 0.03 || h.mt > m.to + 0.03) return;
  const via = lineIn(h, m.box[1]), l = m.box[1], last = trail.at(-1); /* 钟楼 5 件 (BACKLOG 268) */ if (!last || now - last.at > 0.03) trail.push({ x: h.x, y: h.y, face: h.face, l, at: now });
  const end = trail.find((q) => now - q.at < 0.12)?.y ?? h.y, big = bigOf(h), fl = Math.floor(now * 30) % 2; // the end follows a moment later
  drawLight(h.mt - m.from, () => {
  if (via) rayOuts(via.outs, cam, 8 * big);
  g.globalAlpha = a * 0.25; beam(h.x, h.y, h.face, l, end, (10 + fl * 2) * big, GOLD); g.globalAlpha = a; beam(h.x, h.y, h.face, l, end, 6 * big, GOLD); beam(h.x, h.y, h.face, l, end, (2 + fl) * big, '#ffffff');
  const x = Math.round(h.x + h.face * l - cam), y = Math.round(end - 4); g.globalAlpha = a * 0.6; px(x - 8, y + 2, 16, 3, GOLD); g.globalAlpha = a; px(x - 4, y - 3, 8, 6, STAR); px(x - 2, y - 5 - fl, 4, 10, '#ffffff');
  const bx = Math.round(h.x + h.face * 27 - cam), by = Math.round(h.y - 20); px(bx - 4, by - 4, 8, 8, GOLD); px(bx - 3, by - 3, 6, 6, '#ffffff');
  });
}
