// 爆炸陷阱, 营火 and 蓄力射击 seen (BACKLOG 296, docs/ART.md 物件, 刺客的技能特效): a pot half in the ground with a red cord round its neck, going up in a ring of 灯火橙; three logs and a flame that sinks as its time runs
// out, a warm light on the floor as far as it mends him; the light on the arrow's point as the bow bends, and one bright line right through. The rules: logic/traps.ts, logic/hunterArts.ts, logic/draw.ts.
import { chargeNow } from '../logic/draw';
import { fireSide, firesNow } from '../logic/hunterArts';
import { game, W } from '../logic/state';
import { BOOM, boomsNow, type Trap } from '../logic/traps';
import { ROOM } from '../logic/consts';
import { clamp } from '../logic/util';
import type { Hero } from '../logic/types';
import { lookBranch } from '../logic/branch';
import { flush, rect } from './batch';
import { footRing } from './draw';
import { ell, g, px } from './gfx';
import { cx, S } from './screen';

const INK = '#0b0d18', STAR = '#fff6d8', GOLD = '#ffd36b', FIRE = '#ff9a3a', FIRE_DK = '#d8571e', LIGHT = '#ffe9a8', CLAY = '#b5663a', CLAY_DK = '#7a3f26', RED = '#e0423a', WOOD = '#8a5a34', WOOD_DK = '#4a2f1e';
/** Stable 0–1 noise. */
const hash = (i: number, s: number): number => { const v = Math.sin(i * 127.1 + s * 311.7) * 43758.5453; return v - Math.floor(v); };

/** A 爆炸陷阱 on the floor, `k` of the way into its place: the pot, the cord, its end tied to a wire stretched over the ground; lit, the cord burns. */
export function pot(q: Trap, x: number, y: number, k: number): void {
  const up = Math.round(3 * (1 - k)), d = q.dir; y -= up; rect(INK, x - 7, y - 4, 14, 7); rect(INK, x - 4, y - 7, 8, 4);
  rect(CLAY_DK, x - 6, y - 3, 12, 5); rect(CLAY, x - 6, y - 3, 12, 3); rect('#d98f5e', x - 4, y - 3, 3, 1); rect(CLAY, x - 3, y - 6, 6, 2); rect(INK, x - 2, y - 6, 4, 1); rect(RED, x - 4, y - 4, 8, 1); rect('#86a35c', x - 7, y + 1, 3, 2); rect('#4a6b3a', x + 4, y + 1, 4, 2);
  if (k >= 1) { for (let i = 0; i < 8; i++) rect(i % 2 ? '#b9c0cc' : '#6e7686', x + d * (6 + i) - (d < 0 ? 1 : 0), y - 1 + (i >> 2), 1, 1); rect(GOLD, x + d * 14 - 1, y, 2, 2); }
  if (q.lit !== undefined) { const f = Math.floor(game.atime * 40) % 2; rect(INK, x - 3, y - 11, 7, 6); rect(FIRE, x - 2, y - 10, 5, 4); rect(STAR, x - 1 + f, y - 9 - f, 3, 3); for (const [u, v] of [[-5, -10], [5, -12], [1, -14]]) rect(f ? STAR : FIRE, x + u, y + v - f, 2, 2); }
}
/** On the floor: how far a pot going up reached, run out to it at once and thin (it warns nobody). */
function rings(cam: number): void {
  for (const b of boomsNow()) { const u = (game.atime - b.at) / BOOM; if (u < 0 || u >= 1) continue; const out = 1 - (1 - Math.min(1, u * 2.2)) ** 2, a = g.globalAlpha; g.globalAlpha = a * (1 - u); g.strokeStyle = FIRE; g.lineWidth = 2; g.beginPath(); g.ellipse(Math.round(b.x - cam), b.y, b.r * out, b.ry * out, 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = a * 0.3 * (1 - u); ell(Math.round(b.x - cam), b.y, b.r * out * 0.8, b.ry * out * 0.8, '#1a1210'); g.globalAlpha = a; }
}
/** Under every warning: the light of each fire on the floor, faint and warm and in no ring; the fire itself, lower the less it has left. */
export function drawFires(cam: number): void {
  rings(cam);
  for (const f of firesNow()) {
    const x = Math.round(f.x - cam), y = Math.round(f.y); if (x < -100 || x > 580) continue; const left = f.K.time - f.t, on = clamp(f.t / 0.2, 0, 1), k = on * (0.45 + 0.55 * clamp(left / f.K.time, 0, 1)), a = g.globalAlpha, rx = f.K.r * f.big, wave = 1 + 0.03 * Math.sin(game.atime * 9 + f.x);
    for (const [q, l] of [[1, 0.07], [0.72, 0.08], [0.45, 0.1]] as const) { g.globalAlpha = a * l * on * clamp(left / 0.6, 0, 1); ell(x, y, rx * q * wave, rx * q * f.K.yScale * wave, '#ffb347'); } g.globalAlpha = a;
    for (let i = 0; i < 12; i++) { const u = hash(i, 3) * Math.PI * 2, d = 0.35 + 0.6 * hash(i, 5); rect(i % 3 ? '#8a7a45' : '#c79a4a', Math.round(x + Math.cos(u) * rx * d), Math.round(y + Math.sin(u) * rx * f.K.yScale * d), 1, 2); } // blades of grass that catch it
    for (let i = 0; i < 40; i++) { const u = (i / 40) * Math.PI * 2, X = f.x + Math.cos(u) * f.K.traps, Y = f.y + Math.sin(u) * f.K.traps; if (Y < ROOM.top || Y > ROOM.bot) continue; const b = Math.sin(game.atime * 3 + i * 2.4); if (b > -0.4) rect(b > 0.5 ? FIRE : '#8a4a22', Math.round(X - cam), Math.round(Y), 2, 1); } // as far as it lays a trap again: embers strewn at that distance (BACKLOG 305c)
    rect(INK, x - 10, y - 4, 20, 7); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { rect(i > 6 ? '#d8a878' : WOOD, x + s * (i - 4) * 2 - 1, y - 3 + (i >> 1), 2, 2); rect(WOOD_DK, x + s * (i - 4) * 2 - 1, y - 1 + (i >> 1), 2, 1); } rect(WOOD, x - 2, y - 3, 4, 5); rect('#ff6a2a', x - 4, y - 1, 8, 1);
    const h = Math.round(17 * k); for (const [w, c, o] of [[1, INK, 1], [1, FIRE_DK, 0], [0.78, FIRE, 0], [0.45, LIGHT, 0]] as const) for (let v = 0; v < h * w + o; v++) { const u = v / Math.max(1, h * w), wide = Math.max(1, Math.round((5.2 * (1 - u) ** 0.7 + 0.6) * (0.6 + 0.4 * w))) + o, sway = Math.round(Math.sin(game.atime * 13 + v * 0.55 + f.x) * 1.7 * u); rect(c, x - wide + sway, y - 3 - v - o, wide * 2, 1 + o); }
    for (let i = 0; i < 4; i++) { const u = (game.atime * 0.9 + hash(i, 7)) % 1; if (u < 0.8 * k + 0.1) rect(i % 2 ? FIRE : LIGHT, Math.round(x + (hash(i, 9) - 0.5) * 12 + Math.sin(u * 9 + i) * 3), Math.round(y - 12 - u * 24), 1, 2); }
    flush(g);
  }
}
/** A round lump of fire or smoke, row by row, dark under it. */
function lump(x: number, y: number, r: number, col: string, edge: string): void { r = Math.round(r); if (r < 1) return; for (const [o, c] of [[1, edge], [0, col]] as const) for (let v = -r - o; v < r + o; v++) { const w = Math.round(Math.sqrt(Math.max(0, (r + o) ** 2 - (v + 0.5) ** 2))); if (w) rect(c, x - w, y + v, w * 2, 1); } }
/** A lick of flame leaning outward, `l` long, ragged: a round one was a bubble (BACKLOG 305c). */
function tongue(x: number, y: number, d: number, l: number, col: string): void { l = Math.round(l); for (let i = 0; i < l; i += 2) { const w = Math.max(1, Math.round(l * 0.42 * (1 - i / l) + (i % 4 ? 0 : 1))); rect(col, x + d * (i >> 1) - w, y - i, 2 * w, 2); } }
/** A three-cornered bit of the pot, 6 px, turned a quarter at a time. */
function sherd(x: number, y: number, q: number, col: string): void { for (const o of [1, 0]) for (let i = 0; i < 5; i++) { const w = q % 2 ? 5 - i : i + 1; rect(o ? INK : i === (q % 2 ? 0 : 4) ? '#d98f5e' : col, x - (q > 1 ? w : 0) - o, y + i - o, w + 2 * o, 1 + 2 * o); } }
/** Over everybody: a pot going up, tongues of fire thrown out and up, small and gone at once so that whom it strikes is seen, then smoke; the shot let go. */
export function drawHunterArts(cam: number): void {
  for (const b of boomsNow()) {
    const u = (game.atime - b.at) / BOOM; if (u < 0 || u >= 1) continue; const x = Math.round(b.x - cam), y = Math.round(b.y), out = 1 - (1 - Math.min(1, u * 1.9)) ** 2, a = g.globalAlpha;
    const at = (n: number, far: number, up: number): [number, number] => { const w = ((n + 0.5 * hash(n, b.x)) / 11) * Math.PI * 2, d = b.r * far * (0.55 + 0.45 * hash(n, 5)); return [Math.round(x + Math.cos(w) * d), Math.round(y - 7 + Math.sin(w) * d * 0.45 - up * (0.4 + hash(n, 9)))]; };
    if (u > 0.2) { g.globalAlpha = a * 0.55 * (1 - u); for (let n = 0; n < 8; n++) { const [p, q] = at(n, 0.75 * out, 14 + 26 * u); lump(p, q, 5 - 3 * u, '#5a5058', '#332d38'); } flush(g); g.globalAlpha = a; }
    if (u < 0.55) { const v = u / 0.55; for (let n = 0; n < 11; n++) { const [p, q] = at(n, 0.95 * out, 12 * v); tongue(p, q, Math.sign(p - x) || 1, (n % 3 ? 9 : 13) * (1 - v * v), n % 2 ? FIRE : FIRE_DK); } for (let n = 0; n < 6; n++) { const [p, q] = at(n * 2, 0.45 * out, 8 * v); tongue(p, q, Math.sign(p - x) || 1, 9 * (1 - v * 1.4), n % 2 ? LIGHT : GOLD); } flush(g); if (u < 0.14) { for (let n = 0; n < 8; n++) { const w = (n / 8) * Math.PI * 2, L = n % 2 ? 18 : 30; for (let d = 4; d < L; d += 2) rect(d < L * 0.6 ? STAR : LIGHT, Math.round(x + Math.cos(w) * d) - 1, Math.round(y - 9 + Math.sin(w) * d * 0.7) - 1, d < L * 0.5 ? 3 : 2, d < L * 0.5 ? 3 : 2); } } flush(g); }
    for (let n = 0; n < 9; n++) sherd(Math.round(x + (n / 8 - 0.5) * 2 * b.r * out * (0.6 + 0.4 * hash(n, 13))), Math.round(y - 6 - (26 + 26 * hash(n, 15)) * 4 * u * (1 - u)), Math.floor(u * 14 + n) % 4, n % 3 ? CLAY : CLAY_DK); flush(g); // the pot, over the fire, till all of it is down (BACKLOG 305c)
  }
  const h = W.hero; if (h?.state === 'move' && h.mkey === 'fullDraw' && h.move?.hits) shot(h, cam);
}
/** How long the line is seen, s; how soon its tail starts after it. */
const LINE = 0.24, OUT = 0.04;
function shot(h: Hero, cam: number): void {
  const H = h.move!.hits![0], t = h.mt - H.t; if (t < 0 || t >= LINE) return; const full = H.heavy !== false, from = 20, to = H.box[1], head = to /* at once: the hit-stop holds this very moment (playtest 296) */, tail = from + (to - from) * clamp((t - OUT * 1.5) / (LINE - OUT * 1.5), 0, 1) ** 1.6, y = Math.round(h.y - h.z - 26), a = g.globalAlpha;
  const bar = (p: number, q: number, dy: number, w: number, c: string): void => { if (q > p) px((h.face > 0 ? h.x + p : h.x - q) - cam, y + dy, q - p, w, c); }, k = 1 - t / LINE;
  if (full) { g.globalAlpha = a * 0.3 * k; bar(tail, head, -4, 9, GOLD); g.globalAlpha = a * 0.55 * k; bar(tail, head, -2, 5, GOLD); } g.globalAlpha = a; bar(tail, head, -1, 3, full ? GOLD : '#b98f4a'); bar(tail, head, 0, 1, STAR);
  if (head > tail) { bar(head - 9, head, -2, 5, INK); bar(head - 8, head - 1, -1, 3, '#e6ebf2'); }
  for (let i = 0; i < 34; i++) { const d = from + (to - from) * ((i + hash(i, 3)) / 34); const u = clamp((t - (d / to) * OUT) / 0.2, 0, 1), s = i % 2 ? 1 : -1, bend = Math.round((full ? 5 : 3) * Math.sin(Math.PI * Math.min(1, u * 1.3))); g.globalAlpha = a * k; for (let v = 0; v < 4; v++) px(h.x + h.face * d - cam + h.face * Math.round((bend * v) / 4), h.y + s * (5 + hash(i, 5) * 5) - v + (s > 0 ? Math.round((bend * v) / 8) : 0), 1, 1, i % 3 ? '#86a35c' : '#4a6b3a'); } // the grass on either side leans away
  const s = clamp(t / 0.12, 0, 1); g.globalAlpha = a * (1 - s); for (let i = 0; i < 6; i++) rect(i % 2 ? '#a89a9c' : '#6a5a62', Math.round(h.x - cam - h.face * (4 + i * 3 + 9 * s)), Math.round(h.y - 1 - (i % 3) * 2 * s), 4 - (i >> 1), 2); flush(g); // thrown back a step, his heels in the dust (BACKLOG 305c)
  g.globalAlpha = a;
}
/** 蓄力射击 being drawn, in the hero's own space: a light on the arrow's point, larger the farther it is bent, a flash as it is full; the ring at his feet closing as 拔刀术's does. Anybody but a 猎人 holds a plain bow for it. */
export function drawBowCharge(by: number, hand: [number, number] | null): void {
  const c = chargeNow(); if (!c) return; const a = g.globalAlpha, [bx, bz] = hand ?? [14, -24 + by], own = lookBranch() === 'hunter', x = Math.round(bx + (own ? 17 : 12)), y = Math.round(bz), r = c.flash ? 6 : 1 + Math.round(3 * c.p), op = g.globalCompositeOperation;
  if (!own) { const pull = 4 + 10 * c.p, b = 2 + 5 * c.p; for (let u = -15; u <= 15; u++) { const w = Math.round(bx + b * (1 - (u / 15) ** 2) - b * 0.5); px(w - 1, y + u, 4, 1, INK); px(w, y + u, 2, 1, Math.abs(u) < 3 ? WOOD_DK : '#c79a64'); } for (let i = 0; i <= 15; i++) { const w = Math.round(bx - b * 0.5 - pull * (1 - i / 15)); px(w, y + i, 1, 1, STAR); px(w, y - i, 1, 1, STAR); } px(bx - pull - 2, y, pull + 13, 1, '#c79a64'); }
  g.globalCompositeOperation = 'lighter'; g.globalAlpha = a * (0.25 + 0.4 * c.p); ell(x, y, r + 3, r + 3, GOLD); g.globalCompositeOperation = op; g.globalAlpha = a; ell(x, y, r, r, GOLD); ell(x, y, Math.max(1, r * 0.55), Math.max(1, r * 0.55), STAR); if (c.full) { const q = 6 + (Math.floor(game.atime * 16) % 2) * 2; px(x - q, y, 2 * q + 1, 1, STAR); px(x, y - q, 1, 2 * q + 1, STAR); }
  footRing(c.p, c.flash, a); g.globalAlpha = a;
}
/** On the HUD while he stands by one (docs/ART.md 猎物和陷阱): a small flame, as high as it has left. Where it ends; null: he does not. */
export function drawFireHud(x: number, y: number): number | null {
  const f = fireSide(W.hero); if (!f) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(u * S, v * S, w * S, h * S); }, k = 0.4 + 0.6 * (1 - f.t / f.K.time);
  r(x, y + 6.6, 9, 2.6, INK); r(x + 0.6, y + 7.2, 7.8, 1.4, WOOD); r(x + 3, y + 7.2, 1, 1.4, WOOD_DK); for (const [o, c, q] of [[0.5, INK, 1], [0, FIRE, 1], [0, LIGHT, 0.55]] as const) for (let i = 0; i < 6; i++) { const h = 6.6 * k * q, w = 3 * q * (1 - i / 6) + 0.6; r(x + 4.5 - w - o, y + 7 - (h * (i + 1)) / 6 - o, 2 * w + 2 * o, h / 6 + 2 * o, c); } return x + 9;
}
