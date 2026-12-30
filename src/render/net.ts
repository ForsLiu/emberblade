// The net of 共鸣核心 (BACKLOG 263, docs/ART.md 共鸣核心的网; the rules: logic/resonate.ts, logic/bond.ts): lines from the mark on his chest to each 精灵, thinner ones between them, every
// one sagging by its own; nothing filled in, no rings. It lies on the floor, under every warning, actor and outline; only what is drawn tight round somebody lies over them. However many there are, the
// canvas is asked a few dozen times: a path a colour. No random number is asked for.
import { bladesNow, BLADE, bonded, linesNow, NET, tradeNow, trading, TIGHT, type Line } from '../logic/bond';
import { litNow, netNow, resonateSeen } from '../logic/resonate';
import type { Spirit } from '../logic/spirits';
import type { Hero } from '../logic/types';
import { game, W } from '../logic/state';
import { riding } from '../logic/stag';
import { lineK } from '../logic/summonGear';
import { tremor, tremorWide } from '../logic/boonMage';
import { clamp } from '../logic/util';
import { rootOf } from './stag';
import { cx } from './screen';
import { g } from './gfx';
import { drawLight } from './clearView';

const LEAF = '#3fcf6e', LEAF_LT = '#a8f0b8', STAR = '#fff6d8', INK = '#141a33';
type P = [number, number];
type End = Hero | Spirit;
const on = (q: End, cam: number): P => ('kind' in q && q.kind === 'hero' ? (q === W.hero && riding() ? rootOf(cam) : [q.x - cam, q.y - q.z - 19]) : [q.x - cam, q.y - ((q as Spirit).M.kind === 'golem' ? 24 : (q as Spirit).M.kind === 'bird' && q.z > 16 ? 14 : q.z + 7)]);
/** A number of its own for each 精灵, 0 to 1. */
const own = new WeakMap<object, number>(); let made = 0;
const hash = (a: End, b: End): number => { const c = (q: End): number => { let v = own.get(q); if (v === undefined) own.set(q, v = (++made * 0.618) % 1); return v; }; return (c(a) + c(b)) % 1; };
/** Each line hangs by its own: px in the middle. */
const sagOf = (a: P, b: P, r: number): number => 3 + Math.min(9, Math.hypot(b[0] - a[0], b[1] - a[1]) * 0.05) * (0.5 + r) ;
/** The point `u` of the way from `a` to `b`. */
const at = (a: P, b: P, sag: number, u: number): P => [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u + 4 * sag * u * (1 - u)];
/** The part of it from `u0` to `u1`. */
function run(q: Path2D, a: P, b: P, sag: number, u0 = 0, u1 = 1): void {
  if (u1 <= u0) return; const k = tremor();
  if (k) { // 余颤 (BACKLOG 269, 272): in waves, as render/bondFx.ts's; the ends stay where they are
    const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, n = Math.max(3, Math.round(l * (u1 - u0) / 8)), nx = -(b[1] - a[1]) / l, ny = (b[0] - a[0]) / l;
    for (let i = 0; i <= n; i++) { const u = u0 + (u1 - u0) * i / n, p = at(a, b, sag, u), w = 5 * k * Math.sin(u * l / 7 + game.atime * 38) * Math.min(1, 4 * u * (1 - u)); if (i) q.lineTo(p[0] + nx * w, p[1] + ny * w); else q.moveTo(p[0] + nx * w, p[1] + ny * w); } return;
  }
  if (u0 === 0 && u1 === 1) { q.moveTo(...a); q.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 2 * sag, ...b); return; }
  for (let i = 0; i <= 6; i++) { const p = at(a, b, sag, u0 + (u1 - u0) * i / 6); if (i) q.lineTo(...p); else q.moveTo(...p); }
}
/** An ear of wheat along it from `u0` to `u1`: the blade into `leaf`, its edge into `edge`. */
function ear(leaf: Path2D, edge: Path2D, a: P, b: P, sag: number, u0: number, u1: number, w: number): void {
  const p = at(a, b, sag, u0), q = at(a, b, sag, u1), l = Math.hypot(q[0] - p[0], q[1] - p[1]); if (l < 4) return; const nx = -(q[1] - p[1]) / l, ny = (q[0] - p[0]) / l, m = at(a, b, sag, (u0 + u1) / 2);
  for (const [o, r] of [[leaf, w], [edge, w * 0.35]] as const) { o.moveTo(...p); o.quadraticCurveTo(m[0] + nx * r * 2, m[1] + ny * r * 2, ...q); o.quadraticCurveTo(m[0] - nx * r * 2, m[1] - ny * r * 2, ...p); }
  for (let i = 1; i < l / 8; i++) { const v = at(a, b, sag, u0 + (u1 - u0) * (i * 8 / l)), s = i % 2 ? 1 : -1, r = w * 0.8 + 2; edge.moveTo(...v); edge.lineTo(v[0] + (nx * s + (q[0] - p[0]) / l) * r, v[1] + (ny * s + (q[1] - p[1]) / l) * r); edge.lineTo(v[0] + 1, v[1] + 1); }
}
const ink = (q: Path2D, c: string, w: number, a: number): void => { g.globalAlpha = a; g.strokeStyle = c; g.lineWidth = w; g.stroke(q); };
const fill = (q: Path2D, c: string, a: number): void => { g.globalAlpha = a; g.fillStyle = c; g.fill(q); };

/** How long it takes to grow, a line at a time, then the thin ones; how long the thin ones take to fade at the end; how long a flare runs, a pull lasts, s. */
const GROW = 0.26, WEB = 0.14, FADE = 0.3, FLARE = 0.2, PULL = 0.2;
/** px of a thread from the antlers on that lie over the stag. */
const VEIL = 78;
/** The thin pieces as last drawn, to fade when the state is over. */
let last: [End, End][] = [];
/** On the floor, before the first warning. */
export function drawNet(cam: number): void {
  const h = W.hero, s = resonateSeen(); if (!h || h.dead) { last = []; return; } const A = g.globalAlpha, since = game.atime - s.over;
  if (!netNow()) { // over: the thin ones part in the middle
    if (last.length && since >= 0 && since < FADE) { const u = since / FADE, q = new Path2D(); for (const [a, b] of last) { const p = on(a, cam), r = on(b, cam), sag = sagOf(p, r, hash(a, b)); run(q, p, r, sag, 0, 0.5 - 0.5 * u); run(q, p, r, sag, 0.5 + 0.5 * u, 1); } g.lineCap = 'round'; ink(q, LEAF, 1, A * 0.5 * (1 - u)); g.globalAlpha = A; } else last = [];
    return;
  }
  const L = linesNow().find((q) => q.kind === NET); if (!L || trading(h)) return; draw(L, cam, h, A); g.globalAlpha = A;
}
function draw(L: Line, cam: number, h: Hero, A: number): void {
  const s = resonateSeen(), t = game.atime - s.at, all = bonded(), n = all.length, main = new Path2D(), thin = new Path2D(), loose = new Path2D(), veiled = new Path2D() /* what lies over the stag's body (BACKLOG 264): faint, or nothing is seen of it */, up = !!riding(), pool = new Path2D(), leaf = new Path2D(), edge = new Path2D(), pulled = pulls(cam);
  const grown = (q: End): number => clamp((t - 0.06 - (GROW * all.indexOf(q as Spirit)) / n) / 0.1, 0, 1), web = clamp((t - GROW - 0.12) / WEB, 0, 1);
  for (const q of all) { const x = q.x - cam; pool.moveTo(x + 13, q.y); pool.ellipse(x, q.y, 13, 4, 0, 0, Math.PI * 2); }
  for (const q of all) if (q.M.kind === 'bird' && q.z > 16) { const x = Math.round(q.x - cam); thin.moveTo(x, q.y - 14); thin.lineTo(x, q.y - q.z - 2); } // up from the floor to the bird itself
  last = L.ways.filter(([a]) => a !== h);
  for (const [ways, out] of [[L.ways, null], [L.loose, loose]] as const) for (const [a, b] of ways) {
    const mine = a === h, u = mine ? grown(b) : web; if (!u || (mine && pulled.some((q) => q.b === b))) continue; const p = on(a, cam), r = on(b, cam), sag = sagOf(p, r, hash(a, b)); const u0 = up && mine && !out ? Math.min(0.7, VEIL / (Math.hypot(r[0] - p[0], r[1] - p[1]) || 1)) : 0; if (u0) run(veiled, p, r, sag, 0, Math.min(u0, u)); run(out ?? (mine ? main : thin), p, r, sag, u0, u);
  }
  for (const q of bladesNow()) { const k = (game.atime - q.at) / BLADE; if (k < 0 || k >= 1) continue; const p = on(q.a, cam), r = on(q.b, cam); ear(leaf, edge, p, r, sagOf(p, r, hash(q.a, q.b)), 0, 1, 5 * (1 - k * k) * Math.min(1, 130 / (Math.hypot(r[0] - p[0], r[1] - p[1]) || 1))); /* a long one thinner (BACKLOG 272) */ }
  const lit = L.lit ? 1 : 0.7, K = lineK() * tremorWide(); /* 共鸣宝珠 (BACKLOG 267) */ g.lineJoin = 'round'; g.lineCap = 'round'; fill(pool, LEAF, A * 0.16 * lit);
  ink(veiled, LEAF, 1.5, A * 0.3 * lit); g.setLineDash([3, 5]); ink(loose, LEAF, 1.5, A * 0.5 * lit); g.setLineDash([]); ink(thin, LEAF, 1.5 * K, A * 0.6 * lit); ink(main, LEAF, Math.min(6, 3 + L.n) * K, A * 0.55 * lit); ink(main, LEAF_LT, 1, A * 0.9 * lit * lit);
  fill(leaf, LEAF, A * 0.8); ink(edge, LEAF_LT, 1, A * 0.8); fill(edge, STAR, A * 0.9);
}
/** 网亮, over the 精灵 (under them it was lost: BACKLOG 272): a bead of light with a tail runs out along every line, and where one lies on an enemy that piece is a bright ear of wheat. */
function drawFlare(cam: number, A: number): void {
  const h = W.hero, s = resonateSeen(), k = game.atime - s.flare; if (!h || !netNow() || trading(h) || k < 0 || k > FLARE + 0.06) return; const L = linesNow().find((q) => q.kind === NET); if (!L) return;
  const fl = k / FLARE, tail = new Path2D(), bead = new Path2D(), leaf = new Path2D(), edge = new Path2D(), many = litNow().length > 6; // a crowd lit at once is not one white heap
  if (fl < 1) for (const [a, b] of L.ways) { const p = on(a, cam), r = on(b, cam), sag = sagOf(p, r, hash(a, b)), [x, y] = at(p, r, sag, fl), mine = a === h; if (mine) { for (let i = 0; i <= 3; i++) { const q = at(p, r, sag, Math.max(0, fl - 0.28 + i * 0.28 / 3)); if (i) tail.lineTo(...q); else tail.moveTo(...q); } bead.rect(Math.round(x) - 2, Math.round(y) - 1, 5, 3); bead.rect(Math.round(x) - 1, Math.round(y) - 2, 3, 5); } else bead.rect(Math.round(x) - 1, Math.round(y) - 1, 2, 2); }
  for (const q of litNow()) { const p = on(q.a, cam), r = on(q.b, cam), l = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, d = Math.min(0.5, 20 / l); ear(leaf, edge, p, r, sagOf(p, r, hash(q.a, q.b)), Math.max(0, q.u - d), Math.min(1, q.u + d), (many ? 5 : 8) * (1 - (k / (FLARE + 0.06)) ** 2)); }
  drawLight(k, () => { g.lineCap = 'round'; g.lineJoin = 'round'; ink(tail, LEAF_LT, 3, A * 0.75); fill(leaf, LEAF, A * (many ? 0.6 : 0.85)); ink(edge, LEAF_LT, 1, A * 0.85); fill(edge, STAR, A * (many ? 0.6 : 1)); fill(bead, STAR, A); }); g.globalAlpha = A; // (seen through after a tenth of a second: BACKLOG 306)
}
/** The lines that draw in on whoever struck him, as they are now: bent through his chest and back. */
function pulls(cam: number): { a: P; b0: P; b: Spirit; c: P }[] {
  const q = resonateSeen().pull, h = W.hero; if (!q || !h || game.atime - q.at >= PULL) return []; const k = Math.sin(Math.PI * Math.min(1, ((game.atime - q.at) / PULL) * 0.85 + 0.15)), x = q.m.x - cam, y = q.m.y - q.m.z - q.m.h * 0.55;
  return bonded().map((b) => ({ b, d: Math.hypot(b.x - q.m.x, b.y - q.m.y) })).sort((a, b) => a.d - b.d).slice(0, 4).map(({ b }) => { const a = on(h, cam), b0 = on(b, cam), mx = (a[0] + b0[0]) / 2, my = (a[1] + b0[1]) / 2; return { a, b0, b, c: [mx + (x - mx) * 2 * k, my + (y - my) * 2 * k] as P }; });
}
/** Over the actors: a net drawn in, a net drawn tight (替身). */
export function drawNetTight(cam: number): void {
  const A = g.globalAlpha; drawFlare(cam, A); const l = pulls(cam), T = tradeNow(), t = T ? game.atime - T.at : -1;
  if (l.length) {
    const q = new Path2D(), k = new Path2D(), m = resonateSeen().pull!.m, x = Math.round(m.x - cam), y = Math.round(m.y - m.z - m.h * 0.55); for (const o of l) { q.moveTo(...o.a); q.quadraticCurveTo(...o.c, ...o.b0); }
    g.lineCap = 'round'; ink(q, LEAF, 4, A * 0.7); ink(q, LEAF_LT, 1.5, A); k.rect(x - 4, y - 2, 9, 5); k.rect(x - 2, y - 4, 5, 9); fill(k, LEAF, A); const c = new Path2D(); c.rect(x - 1, y - 1, 3, 3); fill(c, STAR, A);
  }
  if (T?.net.length && t >= 0 && t < TIGHT) { const q = new Path2D(), web = new Path2D(); for (const [a, b] of T.net) { const o = a.x === T.x1 && a.y === T.y1 ? q : web; o.moveTo(a.x - cam, a.y - 14); o.lineTo(b.x - cam, b.y - 14); } g.lineCap = 'butt'; ink(web, LEAF, 1, A * 0.45); ink(q, LEAF, 5, A * 0.7); ink(q, LEAF_LT, 2.5, A * 0.9); ink(q, '#ffffff', 1, A); }
  g.globalAlpha = A;
}
/** The 觉醒 icon (docs/ART.md): a grain of starlight, three threads out of it, a green dot on each; the dots light up as the net flares. */
export function netIcon(x: number, y: number, u: number): void {
  const lit = game.atime - resonateSeen().flare < FLARE, ends: P[] = [[0, -4], [-3.5, 3], [3.5, 3]];
  cx.fillStyle = INK; ends.forEach(([a, b], i) => { const w = i ? 2 : 3; cx.fillRect(x + (a - w / 2 - 0.7) * u, y + (b - 1.7) * u, (w + 1.4) * u, 3.4 * u); }); cx.fillRect(x - 1.9 * u, y - 1.9 * u, 3.8 * u, 3.8 * u);
  cx.beginPath(); for (const [a, b] of ends) { cx.moveTo(x, y); cx.lineTo(x + a * u, y + b * u); } cx.strokeStyle = INK; cx.lineWidth = 2.6 * u; cx.stroke();
  cx.strokeStyle = LEAF; cx.lineWidth = 1.2 * u; cx.stroke();
  ends.forEach(([a, b], i) => { const w = i ? 2 : 3; cx.fillStyle = lit ? LEAF_LT : LEAF; cx.fillRect(x + (a - w / 2) * u, y + (b - 1) * u, w * u, 2 * u); });
  cx.fillStyle = STAR; cx.fillRect(x - 1.2 * u, y - 1.2 * u, 2.4 * u, 2.4 * u);
}
