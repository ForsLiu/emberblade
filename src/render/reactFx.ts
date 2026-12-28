// 雷击 and the reactions of an 元素师 (BACKLOG 252, docs/ART.md 魔法师的技能特效; the rules: logic/reaction.ts, logic/element.ts): the bolts off the top of
// the picture and the forks they burn, 蒸汽 standing where it rose, 冻裂's splinters, 过载's fire out of a yellow crack, and a mark on its
// way from one to the next. The hero's side: lamp orange, pale blue, straw yellow; no ink line, no cold cyan. No random number is asked for.
import { boltsNow, FORK } from '../logic/element';
import { cloudsNow, hopsNow, POP, popsNow, type Cloud } from '../logic/reaction';
import { allThree, chained } from '../logic/elementGear';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { onHead } from './clearView';
import { MARK_COL } from './elementOutfit';
import { g, px } from './gfx';

const THUNDER = MARK_COL.thunder, ICE = MARK_COL.ice, FIRE = MARK_COL.fire, LAMP = '#ffb347', GOLD = '#ffd36b', STAR = '#fff6d8', CHAR = '#1c1416', HOT = '#f4e8dc', WARM = '#ffc890';
const hash = (i: number, s: number): number => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5453; return v - Math.floor(v); };
const line = (pts: readonly (readonly [number, number])[], w: number, c: string): void => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); };
/** Many strokes of one width and colour as one: `add` puts one in, `ink` draws them. */
const strokes = (): { add: (pts: readonly (readonly [number, number])[]) => void; ink: (w: number, c: string) => void } => { const q = new Path2D(); return { add: (pts) => pts.forEach(([x, y], i) => (i ? q.lineTo(x, y) : q.moveTo(x, y))), ink: (w, c) => { g.strokeStyle = c; g.lineWidth = w; g.stroke(q); } }; };
/** A lump of whole pixels, `r` px about (x, y), as one shape: three bars across one another. */
function lump(q: Path2D, x: number, y: number, r: number): void { const X = Math.round(x), Y = Math.round(y), R = Math.max(1, Math.round(r)), a = Math.round(R * 0.75), b = Math.round(R * 0.4); q.rect(X - R, Y - b, R * 2, b * 2); q.rect(X - a, Y - a, a * 2, a * 2); q.rect(X - b, Y - R, b * 2, R * 2); }
/** 三色's hoop, by the reaction. */
const COL = { steam: FIRE, shatter: ICE, overload: THUNDER } as const;
/** (x, y), on the picture, is in the fire of a 过载: what is not fire flying there looks like a fault in it. */
export const inBlaze = (x: number, y: number, cam: number): boolean => popsNow().some((p) => p.k === 'overload' && p.t < POP * 0.62 && ((x - p.x + cam) / (p.r * 0.75)) ** 2 + ((y - p.y + p.h * 0.5) / (p.r * 0.6)) ** 2 < 1);
/** What may fly in it: fire, gold, starlight. */
export const FIERY: ReadonlySet<string> = new Set([FIRE, LAMP, GOLD, STAR, '#ffffff']);
/** How long a bolt stands, s. */
const LIT = 0.11;

/** On the floor, under everybody: the forks 雷击 burnt, the rays 过载 did, the wet of the steam. */
export function drawReactFloor(cam: number): void {
  const a = g.globalAlpha;
  for (const b of boltsNow()) {
    const u = (game.atime - b.at) / FORK; if (u < 0 || u >= 1) continue; const x = b.x - cam, s = b.i ? 0.75 : 1; g.globalAlpha = a * 0.6 * (1 - u * u);
    for (const [dx, dy] of [[13, 3], [-12, 4], [4, -4]]) line([[x, b.y], [x + dx * 0.5 * s, b.y + dy * 0.2], [x + dx * s, b.y + dy * s]], 2, CHAR);
    if (u < 0.35) { g.globalAlpha = a * (1 - u / 0.35); line([[x - 7 * s, b.y + 2], [x, b.y], [x + 8 * s, b.y + 2]], 1, THUNDER); }
  }
  for (const c of cloudsNow()) { g.globalAlpha = a * 0.16 * clamp((c.time - c.t) / 0.4, 0, 1); g.fillStyle = WARM; g.beginPath(); g.ellipse(c.x - cam, c.y, c.r, c.ry, 0, 0, Math.PI * 2); g.fill(); }
  for (const p of popsNow()) if (p.k === 'overload') {
    const u = p.t / POP, r = p.r * Math.min(1, u * 5); g.globalAlpha = a * 0.6 * (1 - u * u); const rays = [strokes(), strokes()];
    for (let i = 0; i < 9; i++) { const q = (i + hash(i, p.seed) * 0.7) / 9 * Math.PI * 2, c = Math.cos(q), s = Math.sin(q) * 0.35; rays[i % 2].add([[p.x - cam + c * r * 0.3, p.y + s * r * 0.3], [p.x - cam + c * r * (0.75 + 0.25 * hash(i, 3)), p.y + s * r * (0.75 + 0.25 * hash(i, 3))]]); }
    rays[0].ink(3, CHAR); rays[1].ink(2, CHAR);
  }
  g.globalAlpha = a;
}

/** Steam curling up, thin enough to see who stands in it. */
function steam(c: Cloud, cam: number, n: number): void {
  const a = g.globalAlpha, on = clamp(c.t / 0.15, 0, 1) * clamp((c.time - c.t) / 0.5, 0, 1), seed = Math.round(c.x + c.y * 3) % 89;
  for (let i = 0; i < n; i++) {
    const u = (c.t * (0.5 + 0.3 * hash(i, seed)) + hash(i, seed + 1)) % 1, side = (hash(i, seed + 2) * 2 - 1) * c.r * 0.85, x = c.x - cam + side + Math.sin(u * 5 + i) * 6, y = c.y + (hash(i, seed + 4) * 2 - 1) * c.ry * 0.6 - u * 52, r = 5 + 7 * u;
    if (onHead(x, y)) continue; const k = a * on * Math.sin(Math.PI * Math.min(1, u * 1.1 + 0.08)), q = new Path2D(), l = new Path2D(); lump(q, x, y, r); lump(l, x - 1, y - 2, r * 0.55);
    g.globalAlpha = k * 0.34; g.fillStyle = i % 3 ? HOT : WARM; g.fill(q); g.globalAlpha = k * 0.4; g.fillStyle = i % 3 ? '#ffffff' : HOT; g.fill(l); // lit from above
  }
  g.globalAlpha = a;
}
/** Over everybody. */
export function drawReacts(cam: number): void {
  const a = g.globalAlpha, clouds = cloudsNow(), n = Math.max(3, 13 - clouds.length); for (const c of clouds) steam(c, cam, n);
  const pops = popsNow(), fires = pops.filter((p) => p.k === 'overload' && p.t < POP * 0.5).length, many = Math.min(1, 0.45 + 1.1 / Math.max(1, fires)), first = pops.find((p) => p.k === 'overload' && p.t < POP * 0.5); // a crowd of them: each thinner, the crack only under the first (BACKLOG 273: several over one another were roots)
  for (const p of pops) {
    const u = p.t / POP, x = p.x - cam, y = p.y - p.h * 0.5;
    if (p.n > 1 && u < 0.7 && chained()) { const k = Math.min(6, p.n), q = Math.min(1, u * 4), r = (9 + 4 * k) * (0.5 + 0.5 * q); g.globalAlpha = a * (1 - u / 0.7); for (const [w, c] of [[1 + k * 0.7, COL[p.k]], [1, STAR]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, r, r * 0.8, 0, 0, Math.PI * 2); g.stroke(); } } // 三色 3 件: a hoop about it, wider and thicker the later in the row
    if (p.k === 'steam' && u < 0.4) { const q = u / 0.4; g.globalAlpha = a * 0.7 * (1 - q); for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4, d = 6 + p.r * 0.6 * q; px(x + Math.cos(w) * d - 2, y + Math.sin(w) * d * 0.6 - 2, 5, 4, i % 2 ? HOT : LAMP); } }
    if (p.k === 'shatter') { // the ice on it bursts: long splinters, a bit of yellow at their tails
      if (u < 0.16) { g.globalAlpha = a * 0.9; px(x - 9, y - p.h * 0.35, 18, p.h * 0.7, '#eef5ff'); px(x - 12, y - 4, 24, 8, '#eef5ff'); }
      const q = 1 - (1 - Math.min(1, u * 1.5)) ** 2, tail = strokes(), ice = new Path2D(), dark = new Path2D(), edge = strokes();
      for (let i = 0; i < 13; i++) { // lumps of it, no two alike, tumbling
        const w = (i + hash(i, p.seed) * 0.6) / 13 * Math.PI * 2, c = Math.cos(w), s = Math.sin(w) * 0.62, d = 6 + p.r * (0.45 + 0.5 * hash(i, 2)) * q, X = x + c * d, Y = y + s * d + 30 * u * u, r = (2.5 + 5 * hash(i, 5)) * (1 - 0.4 * u), turn = i + u * (i % 2 ? 7 : -7);
        const at = (k: number): [number, number] => { const v = turn + ((k + 0.6 * hash(i, k + 11)) / 5) * Math.PI * 2, R = r * (0.65 + 0.6 * hash(i, k + 17)); return [X + Math.cos(v) * R, Y + Math.sin(v) * R]; }, P = [0, 1, 2, 3, 4].map(at);
        P.forEach(([a, b], k) => (k ? ice.lineTo(a, b) : ice.moveTo(a, b))); ice.closePath(); dark.moveTo(...P[2]); dark.lineTo(...P[3]); dark.lineTo(X, Y); dark.closePath(); edge.add([P[4], P[0], P[1]]); if (i % 2) tail.add([[X - c * (r + 5), Y - s * (r + 5)], [X - c * r, Y - s * r]]);
      }
      g.lineCap = 'butt'; g.globalAlpha = a * (1 - u * u); tail.ink(2, THUNDER); g.fillStyle = ICE; g.fill(ice); g.fillStyle = '#7fa3dc'; g.fill(dark); edge.ink(1, '#ffffff');
    }
    if (p.k === 'overload') { // fire forced out of a yellow crack
      const q = 1 - (1 - Math.min(1, u * 2.6)) ** 2, late = p.n > 1, r = (7 + p.r * 0.62 * q) * (late ? 0.62 : 1), on = (1 - clamp((u - (late ? 0.12 : 0.22)) / (late ? 0.25 : 0.4), 0, 1)) * (late ? 0.65 : 1) * many, open = clamp((u - 0.08) / 0.16, 0, 1); // those after the first smaller and thinner: a row of them is no wall of fire; it opens in the middle, whoever stands in it is seen
      if (on > 0) for (const [k, c, f] of [[1, FIRE, 0.8], [0.72, LAMP, 0.9], [0.4, GOLD, 1]] as const) { const B = new Path2D(), n = 26, ring = (R: number, tooth: number, seed: number): void => { for (let i = 0; i < n; i++) { const w = (i + 0.5 * hash(i, seed)) / n * Math.PI * 2, d = R * (i % 2 ? 1 + tooth * hash(i, seed + 1) : 1 - tooth * hash(i, seed + 2)), X = x + Math.cos(w) * d, Y = y + Math.sin(w) * d * 0.78; if (i) B.lineTo(X, Y); else B.moveTo(X, Y); } B.closePath(); };
        const out = k + (1 - 0.3 * (1 - k) - k) * open, hole = open * (0.52 + 0.14 * (1 - k)); ring(r * out, 0.22, p.seed + k * 10); if (hole > 0.05) ring(r * hole, 0.3, p.seed + 5 + k * 10); // tongues out, tongues in
        g.globalAlpha = a * on * f; g.fillStyle = c; g.fill(B, 'evenodd'); }
      if (u < 0.5 && p === first) { g.globalAlpha = a * (1 - u / 0.5); const crack = strokes(); for (let i = 0; i < 6; i++) { const w = (i + hash(i, p.seed)) / 6 * Math.PI * 2, c = Math.cos(w), s = Math.sin(w) * 0.8, R = r * 1.35; const pts = [[x, y], [x + c * R * 0.45 - s * 5, y + s * R * 0.45 + c * 5], [x + c * R * 0.7 + s * 4, y + s * R * 0.7 - c * 4], [x + c * R, y + s * R]] as [number, number][]; crack.add(pts); } crack.ink(3, THUNDER); crack.ink(1, STAR); }
    }
  }
  for (const b of boltsNow()) {
    const t = game.atime - b.at; if (t < 0 || t > LIT) continue; const x = b.x - cam, y = b.y - b.top * 0.4, segs = 8, first = b.i === 0, on = 1 - clamp((t - 0.05) / (LIT - 0.05), 0, 1), pts: [number, number][] = [];
    for (let i = 0; i <= segs; i++) pts.push([x + (i === segs ? 0 : (hash(i, b.seed) - 0.5) * (first ? 26 : 18)), (y * i) / segs]);
    g.lineJoin = 'miter'; for (const [w, c, f] of [[first ? 12 : 6, THUNDER, 0.35], [first ? 6 : 3, THUNDER, 1], [first ? 2 : 1, STAR, 1]] as const) { g.globalAlpha = a * on * f; line(pts, w, c); }
    const [bx, by] = pts[4]; g.globalAlpha = a * on; line([[bx, by], [bx + (b.seed % 2 ? 11 : -11), by + 12], [bx + (b.seed % 2 ? 15 : -15), by + 25]], first ? 2 : 1, THUNDER); // a branch of it
    g.globalAlpha = a * on; line([[x, y], [x, b.y]], first ? 4 : 2, THUNDER);
    if (allThree(b.cast)) for (const [d, c] of [[-7, FIRE], [7, ICE]] as const) line(pts.map(([X, Y], i) => [X + d * (i % 2 ? 1 : -1), Y] as const), 2, c); // 三相 (BACKLOG 266): fire and ice wound about it
  }
  const wider = chained(); for (const q of hopsNow()) { // (三色 3 件, BACKLOG 266: bigger the later in the row) a mark on its way: a grain of its colour in a low arc
    const c = MARK_COL[q.mark]; for (let i = 3; i >= 0; i--) { const u = q.t / q.T - i * 0.13; if (u < 0) continue; const x = q.x + (q.m.x - q.x) * u - cam, y = q.y + (q.m.y - q.y) * u - q.z - 22 * Math.sin(u * Math.PI); g.globalAlpha = a * Math.min(1, (1 - i * 0.22) * (wider ? 0.75 + 0.1 * q.n : 1)); const s = (i ? 3 : 4) + (wider ? Math.min(5, q.n) : 0) + (q.calm ? 5 : 0); if (q.calm && i < 2) px(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2, CHAR); /* 星火 (BACKLOG 272): big enough to follow in a crowd */ px(x - s / 2, y - s / 2, s, s, c); if (!i) px(x - 1, y - 1, 2, 2, STAR); }
  }
  g.globalAlpha = a;
}
