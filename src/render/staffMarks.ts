// What a move of the 魔法师 leaves about him besides the staff's light (BACKLOG 251, docs/ART.md 法杖的动作, 魔法师的技能特效): 气浪's wave up
// out of the floor, dust where the butt comes down, the ring of a 坠地, two scrapes where 扫光 pushes the feet back, smoke off a
// glove. In the hero's own frame, all counted from the move's own clock: nothing here asks for a random number.
import { clamp } from '../logic/util';
import { isPillar } from '../logic/setForms';
import { hoardNow, type MageMove } from '../logic/mageSets';
import type { Hero } from '../logic/types';
import { ell, g, px, shadeOf, tintColor } from './gfx';
import { STAFF } from './staffCards';
import { haltAs } from '../logic/chronoGear';
import { swordAt } from './swordCards';
import { clockOf, keyAt, lineOf, type Line } from './swordPose';

const STAR = '#fff6d8', GOLD = '#ffd36b', GOLD_DK = '#c9a24a', DIRT = '#8a7a78', DIRT_DK = '#5d4e57', SMOKE = '#8d8496', FROST = '#eef5ff', LEAF = '#3fcf6e';
/** `f` at a strength of its own. */
function faint(k: number, f: () => void): void { if (k <= 0) return; const a = g.globalAlpha; g.globalAlpha = a * Math.min(1, k); f(); g.globalAlpha = a; }

/** 气浪: a wave of light welling up out of the floor, running outward as far as it strikes, higher and higher; its crest breaks forward at the height of a chest, foam flying off it, and it sinks back. */
export function wave(t: number, front: number, deep: number): void {
  const tall = (x: number): number => { const q = x / front, u = (t - q * 0.05) / 0.21; return u <= 0 || u >= 1 ? 0 : (14 + 30 * q) * Math.sin(Math.PI * Math.min(1, u * 1.2 + 0.08)) * (0.94 + 0.06 * Math.sin(x * 0.7)); };
  const k = 1 - clamp((t - 0.12) / 0.16, 0, 1) ** 2, body = new Map<string, Path2D>(), crest = new Map<string, Path2D>(); // some three hundred little blocks, a fill a colour and strength (BACKLOG 272)
  const add = (l: Map<string, Path2D>, f: number, x: number, y: number, w: number, h: number, c: string): void => { const n = Math.round(Math.min(1, f) * 12); if (n <= 0) return; const id = `${n} ${c}`; let q = l.get(id); if (!q) l.set(id, q = new Path2D()); q.rect(Math.round(x), Math.round(y), w, h); };
  for (let x = -4; x <= front; x += 2) {
    const h = Math.round(tall(Math.max(0, x))); if (h < 2) continue; const lean = h * 0.18, y = Math.round(deep * 0.22 * Math.sin(x * 0.12));
    for (let v = 0; v < h; v += 4) add(body, k * (0.22 + 0.5 * (v / h) ** 1.5), x + lean * (v / h) ** 2, y - v - 4, 2, 4, v > h * 0.55 ? GOLD : GOLD_DK); // thin at the foot, thicker to the crest
    add(crest, k, x + lean, y - h - 1, 3, 2, STAR); add(crest, k, x + lean, y - h + 1, 2, 2, GOLD); if (x % 8 === 0) add(crest, 0.55 * k, x + lean * 0.4, y - h * 0.7, 1, h * 0.45, STAR); // streaks going up in it
  }
  for (const l of [body, crest]) for (const [id, q] of l) { const i = id.indexOf(' '), c = id.slice(i + 1); faint(Number(id.slice(0, i)) / 12, () => { g.fillStyle = tintColor() ?? shadeOf(c); g.fill(q); }); }
  const h = tall(front - 1); if (h > 6) faint(k, () => { const x = front + h * 0.18; px(x, -h, 5, 2, STAR); px(x + 4, -h + 1, 3, 3, GOLD); px(x + 5, -h + 4, 2, 3, GOLD); }); // the lip curling over
  for (let i = 0; i < 9; i++) { const x = front * (0.25 + 0.75 * i / 9), u = (t - 0.04 - 0.05 * x / front) / 0.22; if (u > 0 && u < 1) faint(1 - u, () => px(x + 14 * u + 4, -tall(x) - 3 - 16 * u + 18 * u * u - (i % 3) * 3, i % 3 ? 2 : 1, i % 3 ? 2 : 1, i % 2 ? GOLD : STAR)); }
  const u = t / 0.24; if (u > 0 && u < 1) faint(0.7 * (1 - u), () => { for (const s of [-1, 1]) for (let i = 0; i < 9; i++) px(4 + i * front / 9, s * deep * 0.5 * Math.min(1, u * 3) * (i / 9), 5, 1, i % 3 ? GOLD : STAR); });
}
/** Dust in a flat ring round (x, 0), `r` px at its widest. */
function puff(t: number, x: number, r: number, n = 8): void {
  const u = t / 0.26; if (u <= 0 || u >= 1) return;
  faint(0.8 * (1 - u), () => { for (let i = 0; i < n; i++) { const q = (i + 0.5) / n * Math.PI * 2, d = r * (0.35 + 0.65 * Math.sqrt(u)); px(x + Math.cos(q) * d - 1, Math.sin(q) * d * 0.35 - 2 - 4 * u, i % 3 ? 3 : 2, 2, i % 2 ? DIRT : DIRT_DK); } });
}
/** A wisp going up from (x, y). */
function wisp(t: number, x: number, y: number, c: string, n = 4): void {
  for (let i = 0; i < n; i++) { const u = (t - i * 0.05) / 0.3; if (u <= 0 || u >= 1) continue; const s = 2 + Math.round(u * 2); faint(0.6 * (1 - u), () => px(x + Math.sin(i * 2 + u * 5) * 3 - 1, y - u * 16, s, s, c)); }
}

/** 大飞弹 gathering at the crystal (`u` 0 to 1): a ball of light, bigger and bigger, motes drawn into it from all sides. */
function gather(L: Line, u: number, t: number): void {
  if (u <= 0) return; const { tip } = swordAt(keyAt(L, t, null), L.r, STAFF.head), [x, y] = tip, r = 2 + 5 * u;
  faint(0.35, () => ell(x, y, r * 1.8, r * 1.8, GOLD)); faint(0.95, () => { ell(x, y, r, r, GOLD); ell(x, y, r * 0.65, r * 0.65, STAR); });
  for (let i = 0; i < 8; i++) { const v = (t * 7 + i * 0.37) % 1, d = r + 15 * (1 - v), q = i * 2.4; faint(v * u * 1.4, () => px(x + Math.cos(q) * d - 1, y + Math.sin(q) * d - 1, 2, 2, i % 2 ? STAR : GOLD)); }
}
export function drawStaffMarks(h: Hero): void {
  const L = lineOf(h), d = h.move; if (!L || !d) return; const t = clockOf(h, L), k = h.mkey, at = L.keys.find((q) => q.hit >= 0)?.t ?? 0;
  if (k === 'gust') { const b = d.hits?.[0]?.box; if (b && !isPillar(d)) wave(t - at + 0.03, b[1], b[2]); puff(t - at + 0.02, -4, 16); }
  else if (k === 'atk3') { if (t < at) gather(L, clamp((t - 0.03) / (at - 0.05), 0, 1), t); puff(t - 0.32, 13, 12); }
  else if (k === 'dash') { const q = t - at; if (q > 0 && q < 0.24) faint(1 - q / 0.24, () => { for (let i = 0; i < 9; i++) { const up = 26 + (i * 37 % 10) * 5; px(6 + i * 4 + (20 + i * 12) * q, -Math.max(0, up * q - 190 * q * q) - 1, i % 3 ? 2 : 1, i % 3 ? 2 : 1, i % 2 ? DIRT : DIRT_DK); } }); }
  else if (k === 'air' && h.slammed && d.plunge) { // the ring opens to where it strikes
    const u = (t - at) / 0.24, B = d.plunge.blast, r = B.r * Math.min(1, 0.25 + 1.1 * u); if (u >= 0 && u < 1) for (const [w, c, f] of [[4, GOLD, 0.45], [1.5, STAR, 1]] as const) faint(f * (1 - u * u), () => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(0, 0, r, r * B.yScale, 0, 0, Math.PI * 2); g.stroke(); });
    puff(t - at, 4, 30, 12);
  } else if (k === 'air') faint(0.8 * clamp((t - 0.05) / 0.05, 0, 1), () => { for (const [x, y, l, c] of [[-7, -30, 26, GOLD_DK], [-3, -44, 34, STAR], [2, -46, 40, GOLD], [7, -34, 24, GOLD_DK]] as const) px(x, y - l, 1, l, c); }); // coming down he is one straight line
  else if (k === 'starcall') puff(t - at - 0.02, 14, 12);
  else if (k === 'ray' && d.multi && !(d as MageMove).sweep) { // pushed back by it: the feet scrape two lines the light runs away from
    const on = clamp((t - at) / 0.5, 0, 1), off = clamp((t - d.multi.to) / 0.12, 0, 1); if (on > 0) faint(0.75 * (1 - off), () => { for (const [x, y] of [[16, 0], [-9, 3]]) { px(x, y, 5 + 13 * on, 2, DIRT_DK); px(x + 1, y - 1, 3 + 11 * on, 1, DIRT); } px(-20, 0, 5, 2, DIRT); px(-19, -1, 3, 1, DIRT_DK); });
    if (on > 0 && off < 1) for (let i = 0; i < 4; i++) { const u = (t * 3 + i / 4) % 1; faint(0.6 * (1 - u) * (1 - off), () => px(-12 - u * 12 + (i % 2) * 14, -1 - u * 6 - (i % 3), 2, 2, i % 2 ? DIRT : DIRT_DK)); }
    wisp(t - d.multi.to - 0.02, 19, -36, SMOKE);
  } else if (k === 'fireball') wisp(t - at - 0.05, 17, -24, SMOKE, 3);
  else if (k === 'strike' && t > at) { const u = (t - at) / 0.2; if (u < 1) faint(1, () => { const l = Math.round(6 * (1 - u * u)), lean = 6 * (1 - u); for (let i = 0; i < 4; i++) for (let q = 0; q < l; q++) px(-3 + i * 3 + lean + (i - 1.5) * q * 0.3, -39 + 6 * Math.min(1, u * 4) - q, 1, 1, q > l - 3 ? '#e6d98a' : STAR); }); } // a few hairs on end
  else if (k === 'iceWall' && t < at + 0.12) { // frost spreading from under the palm, then going up with the hands
    const u = clamp((t - 0.05) / Math.max(0.05, at - 0.05), 0, 1), out = clamp((t - at) / 0.12, 0, 1); if (u > 0) faint(0.85 * (1 - out), () => { for (let i = 0; i < 9; i++) px(9 + i * 5 * u, -1 - ((i * 5) % 3) - out * (10 + i * 2), 4, 1, i % 2 ? FROST : '#bcd7ff'); });
  } else if (k === 'stormCloud' && t < at) { const u = clamp((t - 0.02) / (at - 0.02), 0, 1); faint(0.9, () => { const x = 8, y = -18 - 26 * u * u, r = 3 + 3 * u; ell(x, y, r * 1.5, r, '#3f3b49'); ell(x - 1, y - 1, r, r * 0.6, '#77728a'); }); } // out of the sleeve and up
  else if (k === 'icicle') wisp(t - at - 0.05, 9, -30, FROST, 3); // his breath
  else if (k === 'blink') { const u = (t - 0.13) / 0.13; if (u >= 0 && u < 1) faint(1 - u, () => { for (const x of [-7, 8]) { px(x - 1, 0, 6, 2, GOLD); px(x, 0, 4, 1, STAR); } }); }
  else if ((k === 'salamander' || k === 'iceWolf') && d.spirit) { // the light under the palm, drawn up with it
    const u = clamp((t - 0.06) / Math.max(0.05, at - 0.06), 0, 1), out = clamp((t - at) / 0.12, 0, 1); if (u > 0 && out < 1) faint(0.8 * (1 - out), () => { g.strokeStyle = LEAF; g.lineWidth = 1; g.beginPath(); g.ellipse(16, 0, 4 + 9 * u, (4 + 9 * u) * 0.35, 0, 0, Math.PI * 2); g.stroke(); for (let i = 0; i < 5; i++) px(10 + i * 3, -2 - ((i * 7 + Math.floor(t * 60)) % 9) * (0.4 + out), 1, 2, i % 2 ? STAR : LEAF); });
  } else if (k === 'thunderbird') { const u = clamp(t / at, 0, 1), o = clamp((t - at) / 0.14, 0, 1); if (o < 1) faint(0.9 * (1 - o), () => { for (let i = 0; i < 5; i++) { const v = (t * 6 + i * 0.4) % 1, x = 9 + (i - 2) * 4 * (1 - v), y = -30 - 14 * u - 9 * v; px(x, y, 2, 3, i % 2 ? '#e6d98a' : LEAF); px(x + (i % 2 ? 2 : -1), y + 3, 2, 2, i % 2 ? '#e6d98a' : STAR); } }); }
  else if (k === 'stoneGolem') { [0.10, 0.21, at].forEach((b, i) => { puff(t - b, 13, 9 + i * 7, 7 + i * 3); const u = (t - b) / 0.2; if (u > 0 && u < 1) faint(1 - u, () => { for (let j = 0; j < 3 + i * 2; j++) { const s = j % 2 ? 1 : -1, l = (6 + i * 6) * Math.min(1, u * 3) * (0.5 + j * 0.16); px(13 + s * l, (j % 3) - 1, 4, 1, j % 3 ? LEAF : DIRT_DK); } }); }); }
  else if (k === 'chord' && t < at) { const u = clamp((t - 0.04) / (at - 0.05), 0, 1); if (u > 0) faint(0.6 + 0.4 * u, () => { const w = 9 + 10 * u, q = Math.sin(t * 150) * u; for (const [y, c] of [[-1, LEAF], [1, STAR], [3, LEAF]] as const) px(-w * 0.7, -23 + y + (y > 0 ? q : -q), w * 1.7, 1, c); }); } // drawn tight between the hands, humming
  else if (k === 'gravity') { const u = (t - 0.03) / (at - 0.03); if (u > 0 && u < 1) faint(0.9, () => { const r = Math.round(4 - 2.5 * u); ell(9 + 9 * u, -30 + 6 * u, r + 1, r + 1, '#9b6bff'); ell(9 + 9 * u, -30 + 6 * u, r - 0.5, r - 0.5, '#140c22'); }); } // the point it is squeezed to
  else if (k === 'halt' && d.halt && t >= d.halt.t) { // the snap (BACKLOG 272): a spark off the fingers, and the marks of a clock run out to as far as it holds
    const u = t - d.halt.t, [x0, x1, deep] = haltAs(d.halt).box, r = Math.min(1, u / 0.12), k1 = 1 - clamp((u - 0.12) / 0.12, 0, 1), f = 1 - u / 0.1;
    if (f > 0) faint(1, () => { const l = 3 + Math.round(8 * f); px(17 - l, -34, l * 2 + 1, 2, STAR); px(16, -33 - l, 2, l * 2 + 1, STAR); px(14, -36, 7, 7, '#cdb5ff'); px(15, -35, 5, 5, '#ffffff'); });
    const mark = (x: number, y: number, up: boolean, main: boolean): void => { const w = up ? 2 : main ? 9 : 5, h = up ? (main ? 7 : 4) : 2; px(x - (up ? 1 : w), y - h / 2 - 1, w + (up ? 2 : 2), h + 2, '#231540'); px(x - (up ? 0 : w - 1), y - h / 2, w, h, main ? '#efe3c8' : '#cdb5ff'); };
    faint(k1, () => { const X = x0 + (x1 - x0) * r, Y = deep * r; for (let i = 1; i <= 6; i++) for (const s of [-1, 1]) mark(x0 + (X - x0) * i / 6, s * Y, true, i % 3 === 0); for (let i = -2; i <= 2; i++) mark(X, Y * i / 2.5, false, i === 0); });
  }
  else if (k === 'portal' && t < at + 0.05) { const u = clamp((t - 0.05) / (at - 0.05), 0, 1), q = -1.2 - 6.3 * u; if (u > 0) faint(0.9, () => { for (let i = 0; i < 12; i++) { const v = q + i * 0.5 * Math.min(1, u * 1.4); px(20 + Math.cos(v) * 8, -24 + Math.sin(v) * 15, 2, 2, i % 3 ? '#9b6bff' : '#c9a24a'); } }); } // the ring he draws in the air
  else if (k === 'turnBack') { const u = clamp((t - 0.02) / 0.1, 0, 1), q = Math.PI * u, c = Math.cos(q), w = Math.sin(q); faint(1 - clamp((t - 0.34) / 0.05, 0, 1), () => { for (const s of [-1, 1]) { px(14 - s * w * 7 - 4, -33 - s * c * 7, 8, 2, '#c9a24a'); for (let i = 1; i < 4; i++) px(14 - s * w * i * 1.8 - i, -33 - s * c * i * 1.8, i * 2, 2, s * c > 0 === (t < 0.12) ? '#efe3c8' : '#b9a8e0'); } }); } // the hourglass in front of him, turned over
  else if (k === 'drift') { const u = clamp((t - 0.05) / (at - 0.05), 0, 1), o = clamp((t - at) / 0.1, 0, 1); if (u > 0 && o < 1) faint(1 - o, () => { for (let i = 0; i < 12 * u; i++) { const v = 0.4 - i * Math.PI / 6; px(Math.cos(v) * 17 - 1, Math.sin(v) * 6 - 1, i % 3 ? 2 : 3, 2, i % 3 ? '#cdb5ff' : '#c9a24a'); } }); } // the marks lighting up one by one round his feet
  if (k === 'starcall' && t < at && !(hoardNow() || ((d as MageMove).hoard && t > (d as MageMove).hoard!.at))) faint(clamp(t / 0.06, 0, 1), () => { const down = clamp((t / at - 0.6) / 0.4, 0, 1) ** 2, x = 9, y = -44 + 24 * down, r = 2 + Math.round(3 * clamp(t / at, 0, 1)); px(x - r, y, r * 2 + 1, 1, GOLD_DK); px(x, y - r, 1, r * 2 + 1, GOLD_DK); px(x - 1, y - 1, 3, 3, STAR); if (down > 0) px(x, y - 14 * down, 1, 14 * down, GOLD); }); // the star caught in the fingers
}
