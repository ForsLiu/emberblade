// 旧我 and 时停 (BACKLOG 254, docs/ART.md 旧我, 时停; the rules: logic/past.ts, logic/ledger.ts). A 旧我 is the hero like an old picture, washed out toward ivory,
// half see-through, fixed to the spot, a small clock face under the feet whose one hand goes round once; as he strikes the colour is
// back for a moment, then he goes to scraps of paper from the feet up. No 奇术紫 on him (that is 时之残影's), no outline. Whoever 时停 holds is one
// colour, 奇术紫, the dust about them hanging in the air. No random number is asked for.
import { FADE, pastsNow, type Past } from '../logic/past';
import { bookOf, halted } from '../logic/ledger';
import { isPillar } from '../logic/setForms';
import type { MageMove } from '../logic/mageSets';
import { VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { Hero, Mon } from '../logic/types';
import { drawTo, g, px, setShades, shadesNow } from './gfx';
import { HERO_FRAME } from './figure';
import { drawHero } from './heroSprite';
import { wave } from './staffMarks';
import { withoutGlass } from './chronoOutfit';
import { corridorNow } from '../logic/corridor';
import { unswept } from './corridor';
import { selfK } from '../logic/chronoGear';
import { lineIn } from '../logic/portal';
import { rayOuts } from './chronoGear';

const IVORY = '#efe3c8', BRASS = '#c9a24a', BRASS_DK = '#7a5c2a', GOLD = '#ffd36b';
/** How many are drawn at most, the nearest (what they do is done all the same). */
const SHOWN = 8;
const parts = (c: string): [number, number, number] | null => { if (c[0] !== '#' || c.length !== 7) return null; const n = parseInt(c.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
const hex = (r: number, q: number, b: number): string => '#' + [r, q, b].map((v) => Math.round(clamp(v, 0, 255)).toString(16).padStart(2, '0')).join('');
/** One colour to another, each worked out once. */
const shading = (f: (r: number, q: number, b: number, l: number) => [number, number, number]) => { const had = new Map<string, string>(); return (c: string): string => { let v = had.get(c); if (v === undefined) { const p = parts(c); v = p ? hex(...f(...p, (p[0] * 0.3 + p[1] * 0.59 + p[2] * 0.11) / 255)) : c; had.set(c, v); } return v; }; };
/** Washed out: most of the colour gone, all of it lighter and toward ivory; the red of the scarf still red. */
export const FADED = shading((r, q, b, l) => { const v = 0.34 + 0.66 * l, k = r > q * 1.7 && r > b * 1.5 ? 0.55 : 0.2; return [239 * v * (1 - k) + r * k + 30 * k, 227 * v * (1 - k) + q * k, 200 * v * (1 - k) + b * k]; });
/** Time stands still: one colour, by how light it was. */
export const STILLED = shading((_r, _q, _b, l) => [38 + 190 * l, 24 + 158 * l, 82 + 173 * l]);
/** The three behind him in 时空回廊 (BACKLOG 265): brass, by how light it was. */
const BRASSY = shading((_r, _q, _b, l) => { const v = 0.42 + 0.85 * l; return [201 * v, 162 * v, 74 * v]; });
/** `f` in the shading `s`. */
function shaded(s: ((c: string) => string) | null, f: () => void): void { const was = shadesNow(); setShades(s); try { f(); } finally { setShades(was); } }
const EDGE = (): string => '#10142a';
/** Held by 时停 (not by 终焉时刻, which stops everybody). */
const heldNow = (m: object): boolean => (bookOf(m)?.stop ?? 0) > 0;
/** Draws `m` as 时停 has it, if it is held: a dark edge about each, or several of them are one violet lump (BACKLOG 272). */
export function stilled(m: { x: number; y: number }, f: () => void): void {
  if (heldNow(m) && !shadesNow()) shaded(EDGE, () => { for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) { g.translate(u, v); f(); g.translate(-u, -v); } });
  if ((halted(m) || unswept(m)) && !shadesNow()) shaded(STILLED, f); else f();
}

/** The body each is drawn with, and the picture of him waiting: painted once, he does not move. */
const kept = new WeakMap<Past, { h: Hero; c: HTMLCanvasElement }>();
const { w: FW, h: FH, ox: OX, oy: OY } = HERO_FRAME;
const page = (): CanvasRenderingContext2D => { const c = document.createElement('canvas'); c.width = FW; c.height = FH; return c.getContext('2d')!; };
/** The canvases they are painted on, made before the first fight (BACKLOG 272: one a past was made in the middle of it); the one longest used is painted over. More than are ever shown at once. */
const pages = Array.from({ length: 12 }, () => ({ x: page(), of: null as Past | null }));
function bodyOf(q: Past, h: Hero): { h: Hero; c: HTMLCanvasElement } {
  let k = kept.get(q); if (k) return k; const p = pages.shift()!, ctx = p.x, c = ctx.canvas; if (p.of) kept.delete(p.of); p.of = q; pages.push(p); ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.clearRect(0, 0, FW, FH);
  k = { h: { ...h, x: q.x, y: q.y, z: q.z, vx: 0, vy: 0, vz: 0, face: q.face, state: 'move', move: q.move, mkey: q.key, mt: q.lone ? q.mt0 - 0.04 : Math.min(0.02, q.mt0), cast: q.cast, flash: 0, inv: 0 }, c }; const b = k.h;
  drawTo(ctx, () => shaded(FADED, () => drawHero(b, OX, OY, undefined, undefined, true))); kept.set(q, k); return k;
}
/** The clock face under the feet, 16 px across, a hand for each who stands there, once round by the moment. */
function dial(x: number, y: number, ks: number[], a: number, big = 1): void {
  if (big !== 1) { g.save(); g.translate(x, y); g.scale(big, big); dial(0, 0, ks, a); g.restore(); return; }
  g.globalAlpha = a * 0.75; g.strokeStyle = BRASS_DK; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 9, 3.6, 0, 0, Math.PI * 2); g.stroke(); g.strokeStyle = BRASS; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 8, 3, 0, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 4; i++) px(x + Math.cos(i * Math.PI / 2) * 8 - 1, y + Math.sin(i * Math.PI / 2) * 3 - 0.5, 2, 1, IVORY);
  g.globalAlpha = a; g.strokeStyle = GOLD; g.lineWidth = 1.5; g.beginPath(); for (const k of ks) { const q = -Math.PI / 2 + Math.PI * 2 * k; g.moveTo(x, y); g.lineTo(x + Math.cos(q) * 7, y + Math.sin(q) * 2.7); } g.stroke();
}
/** 气浪 once more: the same wave out of the floor, paler. */
function gustAgain(q: Past, t: number, cam: number): void {
  const b = q.move.hits?.[0]?.box; if (!b || t < 0 || t > 0.4) return; const a = g.globalAlpha;
  if (isPillar(q.move)) { const x = Math.round(q.x + q.face * (b[0] + b[1]) / 2 - cam), w = b[1] - b[0], u = Math.min(1, t / 0.08), k = 1 - clamp((t - 0.12) / 0.28, 0, 1); for (const [f, c, v] of [[1, IVORY, 0.25], [0.6, IVORY, 0.3], [0.2, '#fffaf0', 0.7]] as const) { g.globalAlpha = a * v * k; px(x - w * f / 2, q.y - b[4] * u, w * f, b[4] * u, c); } g.globalAlpha = a; return; } // 晨曦 5 件 (BACKLOG 256)
 g.save(); g.translate(Math.round(q.x - cam), Math.round(q.y)); g.scale(q.face, 1); g.globalAlpha = a * 0.6; shaded(FADED, () => wave(t + 0.03, b[1], b[2])); g.restore(); g.globalAlpha = a;
}
/** 扫光 once more: one pale light, thin. */
function rayAgain(q: Past, cam: number): void {
  const m = q.move.multi; if (!q.move.moveY || !m || game.atime < q.fire || game.atime > q.last + 0.08) return; const via = (q.move as MageMove).sweep ? null : lineIn(q, m.box[1]) /* 钟楼 5 件 (BACKLOG 268) */, a = g.globalAlpha, x0 = q.x + q.face * 27 - cam, x1 = q.x + q.face * m.box[1] - cam; if (via) pale({ past: true }, () => rayOuts(via.outs, cam, 7));
  const M = q.move as MageMove; if (M.sweep) { // 灰烬 5 件 (BACKLOG 256): his goes round as well
    const u = Math.PI * 2 * clamp((game.atime - q.fire) / Math.max(0.05, q.last - q.fire), 0, 1), X = q.x + Math.cos(u) * m.box[1] * q.face - cam, Y = q.y + Math.sin(u) * m.box[2] - 3; for (const [w, c, k] of [[7, GOLD, 0.2], [4, IVORY, 0.4], [1, '#fffaf0', 0.7]] as const) { g.globalAlpha = a * k; g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(q.x + q.face * 5 - cam, q.y - 46); g.lineTo(X, Y); g.stroke(); } g.globalAlpha = a; return;
  }
  for (const [w, c, k] of [[7, GOLD, 0.2], [4, IVORY, 0.45], [1, '#fffaf0', 0.8]] as const) { g.globalAlpha = a * k; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(x0, q.y - 20); g.lineTo(x1, q.y - 5); g.stroke(); } g.globalAlpha = a;
}
/** So near one another two would be one heap, px. */
const CLOSE = 26;
/** Nearer the hero than this he keeps his washed-out colour as he strikes, px. */
const BESIDE = 46;
/** The clock faces of those on the hero's own spot, drawn over him (BACKLOG 272: he hid them). */
const over: [number, number, number[]][] = [];
export function drawPastDials(): void { const a = g.globalAlpha; for (const [x, y, ks] of over) dial(x, y, ks, a, 1.5); /* 24 px: he himself is not drawn there (BACKLOG 306) */ g.globalAlpha = a; }
/** The moment he strikes: a ring of ivory thrown out along the floor, short rays round him. */
function flare(x: number, y: number, u: number, a: number): void {
  const k = 1 - u * u; g.globalAlpha = a * k; g.strokeStyle = IVORY; g.lineWidth = 2; g.beginPath(); g.ellipse(x, y, 9 + 20 * u, 3.6 + 7 * u, 0, 0, Math.PI * 2); g.stroke();
  for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4 + 0.39, r = 21 + 12 * u; px(x + Math.cos(q) * r - 1, y - 19 + Math.sin(q) * r - 1, 3, 3, i % 2 ? GOLD : IVORY); }
}
/** The picture `c` of one who strikes twice as hard (回音, BACKLOG 268): a second edge of himself on either side, ivory, 2 px off. */
function twice(c: HTMLCanvasElement, x: number, y: number): void { const a = g.globalAlpha; g.globalAlpha = a * 0.55; for (const [dx, dy] of [[-3, 0], [3, 0], [0, -3]] as const) g.drawImage(c, x + dx, y + dy); g.globalAlpha = a; }
const sheet = page();
/** A clean sheet as large as he is, the same each time. */
function again(): CanvasRenderingContext2D { sheet.clearRect(0, 0, FW, FH); return sheet; }
/** When the hero last stood on the spot of each: he comes up slowly from then on. */
const under = new WeakMap<Past, number>();
/** Behind everybody (render/scene.ts). */
export function drawPasts(cam: number): void {
  over.length = 0; const h = W.hero, all = pastsNow(); if (!h || !all.length) return; const far = (q: Past): number => Math.abs(q.x - h.x) + Math.abs(q.y - h.y), l = (all.length > SHOWN ? [...all].sort((a, b) => far(a) - far(b)).slice(0, SHOWN) : [...all]).sort((a, b) => a.y - b.y), a = g.globalAlpha, now = game.atime, solid = selfK(0, false) ? 0.85 : 0.7; // 钟楼 3 件: a shade more solid (BACKLOG 268)
  const round = (q: Past): number => clamp((now - q.born) / (q.fire - q.born), 0, 1), faced = new Set<Past>();
  for (const q of l) {
    const x = Math.round(q.x - cam) - (q.soon ? q.face * 24 : 0) /* 早到 (BACKLOG 269): at his back, or the hero would hide him */, y = Math.round(q.y - q.z); if (x < -80 || x > VW + 80) continue; const k = bodyOf(q, h), t = now - q.fire, gone = clamp((now - q.last - 0.1) / (FADE - 0.1), 0, 1);
    if (!gone && !faced.has(q)) { const here = l.filter((o) => o === q || (o.x === q.x && o.y === q.y && now < o.last + 0.1)); for (const o of here) faced.add(o); const X = Math.round(q.x - cam), Y = Math.round(q.y); if (!q.soon && Math.abs(q.x - h.x) < 16 && Math.abs(q.y - h.y) < 8) over.push([X, Y, here.map(round)]); else dial(x, Y, here.map(round), a); }
    // several on one spot would be one grey heap: the next to strike is drawn, of the others the clock
    if (t < -q.mt0 && l.some((o) => o !== q && now < o.last + 0.1 && (!!o.loud === !!q.loud ? o.fire < q.fire : !!o.loud) && Math.abs(o.x - q.x) < CLOSE && Math.abs(o.y - q.y) < CLOSE / 2)) continue;
    if (t < -q.mt0) { if (!q.soon && Math.abs(q.x - h.x) < 16 && Math.abs(q.y - h.y) < 8) { under.set(q, now); continue; } /* the hero stands in him: two in one, neither to be made out (BACKLOG 306) */ g.globalAlpha = a * (q.loud || q.soon ? 0.95 : solid) * clamp((now - Math.max(q.born, under.get(q) ?? -9)) / (under.has(q) ? 0.3 : 0.12), 0, 1); if (q.loud) twice(k.c, x - OX, y - OY); g.drawImage(k.c, x - OX, y - OY); g.globalAlpha = a; continue; }
    Object.assign(k.h, { y: q.y, mt: Math.min(q.move.dur - 0.01, q.mt0 + t) }); g.save(); if (gone) { g.beginPath(); g.rect(x - 70, y - OY, 140, OY + 6 - Math.round(46 * gone)); g.clip(); }
    const now1 = t >= 0 && t < 0.26, back = t >= 0 && t < (corridorNow() ? 0.26 : 0.18), hid = now1 && !q.soon && Math.abs(q.x - h.x) < 16 && Math.abs(q.y - h.y) < 10 ? Math.round(q.face * 18 * Math.sin(Math.PI * Math.min(1, t / 0.26 + 0.2))) : 0; /* the hero on the very spot: a step back, or nobody sees who does it (playtest 265) */ if (now1) flare(x, y, t / 0.26, a); g.globalAlpha = a * (back ? 0.95 : solid) * (1 - gone * 0.5); const as = (X: number, Y: number): void => shaded(back && !q.soon && Math.abs(q.x - h.x) > BESIDE /* so near him two in full colour would be two heroes (BACKLOG 272, 273) */ ? null : FADED, () => drawHero(k.h, X, Y, undefined, undefined, true)); if (q.loud) { const c = again(), own = g.globalAlpha; drawTo(c, () => { g.globalAlpha = 1; as(OX, OY); }); g.globalAlpha = own; const v = g.globalAlpha; twice(c.canvas, x - hid - OX, y - OY); g.globalAlpha = Math.max(v, 0.95 * a * (1 - gone * 0.5)); g.drawImage(c.canvas, x - hid - OX, y - OY); } else as(x - hid, y); g.restore();
    if (gone) for (let i = 0; i < 12; i++) { const v = ((i * 0.37) % 1) * gone, X = x + ((i * 7) % 19) - 9 + Math.round(Math.sin(i + gone * 6) * 3), Y = y - 46 * gone * ((i * 0.61) % 1) - 14 * v; g.globalAlpha = a * (1 - gone); px(X, Y, i % 3 ? 2 : 3, 2, i % 4 ? IVORY : '#d9a08c'); }
    g.globalAlpha = a; if (q.key === 'gust') gustAgain(q, t, cam); rayAgain(q, cam);
  }
  g.globalAlpha = a;
}
/** What 时停 leaves about whoever it holds, over them: dust that does not fall, and at the feet a small clock face, its hand stopped (BACKLOG 272); 终焉时刻 stops the whole world and needs none. */
export function drawStillDust(m: Mon, sx: number, sy: number): void {
  if (!halted(m)) return; const a = g.globalAlpha; if (heldNow(m)) { const y = sy + m.z, r = Math.min(26, m.w * 0.5 + 5); g.globalAlpha = a * 0.9; for (const [c, w] of [['#231540', 3], ['#cdb5ff', 1]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(sx, y, r, r * 0.34, 0, 0, Math.PI * 2); g.moveTo(sx, y); g.lineTo(sx + r * 0.62, y - r * 0.16); g.stroke(); } for (const [u, v] of [[r, 0], [0, r * 0.34], [-r, 0], [0, -r * 0.34]]) px(sx + u - 1, y + v - 1, 2, 2, IVORY); }
  for (let i = 0; i < 9; i++) { g.globalAlpha = a * (i % 3 ? 0.55 : 0.9); px(sx + ((i * 13) % (m.w + 18)) - (m.w + 18) / 2, sy - 3 - ((i * 17) % (m.h + 14)), i % 4 ? 1 : 2, i % 4 ? 1 : 2, i % 2 ? '#cdb5ff' : IVORY); } g.globalAlpha = a;
}

/** Where he was a moment ago, for the two of himself behind him on the move. */
const trail: { x: number; y: number; face: number; at: number }[] = [];
const LAG = [[0.2, 0.1], [0.1, 0.2]] as const;
/** An 奇术师 walking or running: two of himself behind him, faded, the farther the paler. Before he is drawn. */
export function drawWake(h: Hero, sx: number, sy: number): void {
  const now = game.atime; while (trail.length && (trail[0].at > now || now - trail[0].at > 0.3)) trail.shift(); if (trail.at(-1)?.at !== now) trail.push({ x: h.x, y: h.y, face: h.face, at: now });
  if ((h.state !== 'walk' && h.state !== 'run') || corridorNow() /* there are three of him now */) return; const a = g.globalAlpha;
  for (const [lag, k] of LAG) { const q = trail.find((p) => now - p.at <= lag + 1e-6); if (!q || q.face !== h.face || Math.abs(q.x - h.x) > 60 || Math.abs(q.x - h.x) + Math.abs(q.y - h.y) < 4) continue; g.globalAlpha = a * k; withoutGlass(() => shaded(FADED, () => drawHero(h, Math.round(sx + q.x - h.x), Math.round(sy + q.y - h.y), undefined, undefined, true))); } g.globalAlpha = a;
}
/** The hero as `h` says, washed out, without his hourglass (逆转's ribbon, BACKLOG 261). */
export const fadedHero = (h: Hero, x: number, y: number, draw: typeof drawHero): void => withoutGlass(() => shaded(FADED, () => draw(h, x, y, undefined, undefined, true)));
/** One of the three behind him. */
export const brassHero = (h: Hero, x: number, y: number, draw: typeof drawHero): void => withoutGlass(() => shaded(BRASSY, () => draw(h, x, y, undefined, undefined, true)));
/** The picture cut by his 空间切割: solid, its edges and stars ivory. */
export const faded = (p: { past?: true }, f: () => void): void => { if (p.past) shaded(FADED, f); else f(); };
/** What a 旧我's skill throws, a shade paler, an ivory ring where it works. */
export function pale(p: { past?: true }, f: () => void): void { if (!p.past) { f(); return; } const a = g.globalAlpha; g.globalAlpha = a * 0.6; shaded(FADED, f); g.globalAlpha = a; }
export function paleRing(x: number, y: number, rx: number, ry: number): void { const a = g.globalAlpha; g.globalAlpha = a * 0.7; g.strokeStyle = IVORY; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, Math.max(1, rx + 1), Math.max(1, ry + 1), 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = a; }
