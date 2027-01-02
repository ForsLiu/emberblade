// 火花 as she is drawn (BACKLOG 324, docs/ART.md 龙「火花」; the rules: logic/pet.ts, logic/shapes.ts): a small red dragon with a head too large for her, curled horns, the left one short of its tip, lamp orange at the throat
// and through the wings, a tuft of fire on the tail; the fire she breathes down; the ball of fire she is from one shape to another; her five outlines for the HUD and 换形's panel. As his shield: render/dragonOutfit.ts.
import { petRests } from './might'; import { plantNow } from '../logic/might';
import { heldNow } from '../logic/held';
import { petFires, petNow, type PetFire } from '../logic/pet';
import { mounted, mountSeen } from '../logic/mount';
import { canShape, heroShape, shapeAge, sinceSpout } from '../logic/shapes'; import { bodyBusy } from '../logic/oneBody';
import { game, W } from '../logic/state';
import { skillCd } from '../logic/sets';
import { clamp } from '../logic/util';
import type { ShapeId } from '../logic/data';
import type { Hero } from '../logic/types';
import { poly } from './bossFigure';
import { bitmap, figure, limb, WARM_LINE, type Frame, type Ramp } from './figure';
import { BODY, EGG, GLYPHS, OPEN, SHUT } from './petArt';
import { ell, g, px, setTint } from './gfx';
import { cx, S } from './screen';

export const RED_SCALE: Ramp = ['#e06a50', '#c8322a', '#7c1a24'];
export const HORN = ['#f0c09a', '#b08d57'] as const;
const FAR: Ramp = ['#a8323a', '#8a2028', '#561420'];
const FIRE = '#ff8a2a', LAMP = '#ffc266', CORE = '#fff6d8', RED = '#c8322a', SKIN = '#ffb35c', SKIN_FAR = '#a8452a';
const SIZE: Frame = { w: 72, h: 60, ox: 36, oy: 36 };
export const PET_COLS = { a: RED_SCALE[0], b: RED_SCALE[1], c: RED_SCALE[2], h: HORN[0], i: HORN[1], k: WARM_LINE, w: CORE, e: FIRE, E: LAMP, y: '#e8b070' };
const her = {};
/** Her wings up and beaten down: root, elbow, tip, and back along the trailing edge. */
const UP: Edge = [[-1, -3], [-5, -12], [-16, -14], [-12, -9], [-12, -4], [-7, -5], [-5, 0]], DOWN: Edge = [[-1, -3], [-8, -5], [-15, 5], [-10, 3], [-7, 8], [-4, 3], [1, 2]];
type Edge = readonly (readonly [number, number])[];
function wing(edge: Edge, far: boolean): void {
  const e = edge.map(([x, y]): [number, number] => [x + (far ? 6 : 0), y]), c = far ? FAR : RED_SCALE, [r, el, tip, , mid] = e; poly(e, far ? SKIN_FAR : FIRE); if (!far) poly([r, el, e[5], e[6]], SKIN);
  limb(r[0], r[1], el[0], el[1], 3, 2, c); limb(el[0], el[1], tip[0], tip[1], 2, 1, c); limb(el[0], el[1], mid[0], mid[1], 1, 1, c); px(el[0], el[1] - 2, 1, 2, far ? HORN[1] : HORN[0]);
}
/** Her middle at (0, 0), looking right. */
function body(act: string, mouth: boolean): void {
  const t = game.atime, sit = act === 'sit', quick = act === 'leap' || act === 'bite', edge = quick ? DOWN : sit ? UP : Math.floor(t / 0.16) % 2 ? DOWN : UP, lick = sit ? 3 - (Math.floor(t * 3) % 2) : act === 'chin' ? -(Math.floor(t * 2) % 2) : act === 'fire' ? -1 : 0, back = act === 'fire' ? -3 : 0;
  if (!sit) wing(edge, true);
  for (const [x, y, h] of [[-7, 0, 4], [-10, 1, 4], [-12, 1, 3], [-14, 0, 3], [-16, -2, 3]] as const) { const v = y + (sit ? 2 : Math.round(Math.sin(t * 4 + x * 0.3))); px(x, v, 3, h, RED_SCALE[1]); px(x, v, 3, 1, RED_SCALE[0]); px(x, v + h - 1, 3, 1, RED_SCALE[2]); }
  const f = Math.floor(t * 10) % 2, ty = sit ? 0 : -2; px(-18, ty - 4 - f, 3, 5 + f, FIRE); px(-17, ty - 3, 2, 3, LAMP); px(-17, ty - 1, 1, 1, CORE); // a tuft of fire at the end of it
  bitmap(-5, -4, BODY, PET_COLS); bitmap(2 + back, -13 + lick, mouth ? OPEN : SHUT, act === 'chin' && Math.floor(t) % 3 !== 2 ? { ...PET_COLS, w: RED_SCALE[1] } : PET_COLS); if (act === 'fire') px(6 + back, -5 + lick, 4, 3, LAMP);
  if (sit) { poly([[-1, -3], [-7, -7], [-12, 2], [-6, 2]], FIRE); limb(-1, -3, -7, -7, 2, 1, RED_SCALE); limb(-7, -7, -12, 2, 1, 1, RED_SCALE); } else wing(edge, false);
}
/** Her by herself, her middle at (`x`, `y`) on the screen: in the 训练场, before she is his (BACKLOG 326). */
export function petAt(x: number, y: number, face: number, act: string): void { g.save(); g.translate(Math.round(x), Math.round(y)); g.scale(face, 1); figure(her, () => body(act, false), WARM_LINE, SIZE); g.restore(); }
/** Where a 伙伴 is drawn: before him while she only follows (`over` false), over everybody at her work and under his hand. */
export function drawPet(cam: number, over: boolean): void {
  const q = petNow(), work = !!q && q.act !== 'fly'; if (over) for (const f of petFires()) column(f, cam, q && q.fire === f && f.t > 0.1 ? q : null);
  if (q && work === over && shapeAge().t >= 0.13 && !petRests() && !bodyBusy() /* (BACKLOG 337) */) {
    const x = Math.round(q.x - cam), y = Math.round(q.y - q.z), quick = q.act === 'leap' || q.act === 'bite', age = shapeAge().t, mouth = quick || (q.act === 'fire' && !!q.fire && q.fire.t > q.fire.K.wait - 0.04); if (q.act !== 'hold') { g.globalAlpha = 0.28; ell(x, q.y, 5, 1.5, '#000'); g.globalAlpha = 1; }
    const at = (u: number, v: number, a: number): void => { g.save(); g.translate(u, v); g.scale(q.face, 1); if (q.act === 'fire') g.rotate(0.35); g.globalAlpha = a; figure(her, () => body(q.act, mouth), WARM_LINE, SIZE); g.restore(); g.globalAlpha = 1; };
    if (quick) for (const [i, a] of [[3, 0.15], [2, 0.3], [1, 0.5]] as const) { setTint(RED); at(x - q.face * i * 8, y - i * (q.act === 'leap' ? 4 : 0), a); setTint(null); }
    if (age < 0.17) setTint(age < 0.15 ? FIRE : RED_SCALE[0]); at(x, y, 1); setTint(null);
  }
  if (over) turning(cam);
}
/** Fire from her mouth down to the floor, wider and wider; whoever stands in it is seen through it. */
function column(f: PetFire, cam: number, q: { x: number; y: number; z: number; face: number } | null): void {
  const K = f.K, u = f.t - K.wait; if (u < -0.14) return; const end = K.n * K.every, x1 = f.x - cam, y1 = f.y, x0 = q ? q.x - cam + q.face * 9 : x1, y0 = q ? q.y - q.z + 6 : f.y - f.high - 22;
  if (u < 0) { const r = Math.round(2 + 4 * (1 + u / 0.14)); px(Math.round(x0) - r, Math.round(y0) - r, 2 * r, 2 * r, FIRE); px(Math.round(x0) - 1, Math.round(y0) - 1, 3, 3, CORE); return; } // drawn in, at her throat
  if (!q) { px(Math.round(x0) - 3, Math.round(y0) - 2, 6, 5, FIRE); px(Math.round(x0) - 1, Math.round(y0) - 1, 2, 3, CORE); } // (she is his shield by now: a knot of fire goes on for her)
  const T = Math.floor(game.atime * 24), down = clamp(u / 0.08, 0, 1), over = clamp((u - end + K.every) / 0.1, 0, 1), n = Math.max(4, Math.round((y1 - y0) / 3)), wide = K.blast.r * f.big;
  for (const [c, w] of [[RED, 1], [FIRE, 0.7], [LAMP, 0.36], [CORE, 0.14]] as const) for (let i = Math.round(n * over); i <= n * down; i++) {
    const p = i / n, half = (4 + 13 * p ** 1.4) * (wide / K.blast.r) * w * (1 + 0.2 * Math.sin(i * 1.1 - T * 1.9) + 0.1 * Math.sin(i * 2.7 + T)); g.globalAlpha = (p < 0.3 ? 0.74 : 0.74 - 0.5 * Math.min(1, (p - 0.3) / 0.2)) * (c === CORE || c === LAMP ? 1 - 0.5 * p : 1) * (Math.abs(p - ((u / K.every) % 1)) < 0.1 ? 1.4 : 1); /* (from over its head down whoever stands in it shows through: a raised hand is never hidden) */ px(Math.round(x0 + (x1 - x0) * p - half), Math.round(y0 + (y1 - y0) * p), Math.max(1, Math.round(half * 2)), 3, c);
  }
  if (down >= 1) for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + T * 0.11, r = wide * (0.72 + 0.28 * ((i * 5 + T) % 7) / 6), h = 3 + ((i * 3 + T) % 5); g.globalAlpha = 0.8 * (1 - over); px(Math.round(x1 + Math.cos(a) * r) - 1, Math.round(y1 + Math.sin(a) * r * (K.blast.yScale ?? 0.4)) - h, 3, h, i % 3 ? FIRE : RED); px(Math.round(x1 + Math.cos(a) * r), Math.round(y1 + Math.sin(a) * r * (K.blast.yScale ?? 0.4)) - h + 2, 1, h - 2, LAMP); }
  g.globalAlpha = 1;
}
const was = { x: 0, y: 0 };
/** 换形 (0.18 s): what she was draws into a ball of fire, which runs over to where she will be, four smaller ones behind it. */
function turning(cam: number): void {
  const h = W.hero, { t, from } = shapeAge(), s = heroShape(); if (!h || !s) return; const mine = (id: ShapeId): [number, number] => (id === 'free' ? [h.x - h.face * 24, h.y - h.z - 38] : id === 'drill' ? [h.x + h.face * 4, h.y - h.z - 18] : id === 'wing' ? [h.x - h.face * 8, h.y - h.z - 30] : id === 'mount' ? (mounted() ? [h.x - h.face * 4, h.y - 14] : [mountSeen().x, mountSeen().y - 20]) : [h.x + h.face * 14, h.y - h.z - 17]);
  if (t > 0.2) { const q = petNow(); if (q) { was.x = q.x; was.y = q.y - q.z; } return; } if (t >= 0.14) return;
  const a: [number, number] = from === 'free' && Math.abs(was.x - h.x) < 320 ? [was.x, was.y] : mine(from), b = mine(s), on = (v: number): [number, number] => { const u = clamp((v - 0.04) / 0.09, 0, 1), e = u * u * (3 - 2 * u); return [Math.round(a[0] + (b[0] - a[0]) * e - cam), Math.round(a[1] + (b[1] - a[1]) * e - Math.sin(u * Math.PI) * 10)]; };
  const ball = (x: number, y: number, r: number): void => { for (const [k, c] of [[1, RED], [0.75, FIRE], [0.28, CORE]] as const) ell(x, y, Math.max(1, r * k), Math.max(1, r * k), c); };
  [6, 5, 3, 2].forEach((r, i) => { const v = t - 0.012 * (i + 1); if (v > 0.04) ball(...on(v), r); }); ball(...on(t), t < 0.04 ? 4 + 4 * (t / 0.04) : 8);
}
/** How hot the shield glows, 0 to 1: as 盾焰喷射 goes on, and for a moment after the fire of a 完美举盾. */
export const shieldHeat = (): number => { const q = heldNow(), pl = plantNow(); if (pl && !pl.rising) return 0.25 + 0.75 * pl.t / pl.full; return q?.k === 'dragonBreath' ? 0.25 + 0.75 * q.p : clamp(1 - sinceSpout() / 0.35, 0, 1); };
/** 龙盾击: the fire she drags him along by: a bow of it bent round before the shield, its two ends blown back past him in long tongues, red after-images of her behind. */
function heatWall(h: Hero, cam: number): void {
  const [t0, t1, v] = h.move!.lunge!, t = h.mt; if (t < t0 || t > t1 + 0.1) return; const fade = t > t1 ? 1 - (t - t1) / 0.1 : 1, x = h.x - cam, y = h.y - h.z - 23, T = game.atime * 26, back = Math.min(74, (t - t0) * v), at = (u: number, w: number): number => Math.round(h.face > 0 ? x + u : x - u - w);
  for (const k of [3, 2, 1]) { const d = k * 15; if (d > back) continue; g.globalAlpha = fade * (0.34 - 0.08 * k); px(at(20 - d, 13), Math.round(y - 13), 13, 24, RED); px(at(23 - d, 7), Math.round(y - 20), 7, 7, RED); }
  for (const [c, wide, reach] of [[RED, 7, 1], [FIRE, 5, 0.82], [LAMP, 3, 0.58], [CORE, 1, 0.3]] as const) {
    for (let i = -18; i <= 18; i += 2) { const q = i / 18, u = 38 + 9 * (1 - q * q) + Math.sin(T + i * 0.7); g.globalAlpha = fade * 0.62; px(at(u - wide, wide), Math.round(y + i), wide, 2, c); }
    for (const s of [-1, 1]) for (let d = 0; d < back * reach; d += 4) { const q = d / (back || 1), n = Math.sin(d * 0.22 - T + s) * 2.4 * q, r = Math.max(1, Math.round(wide * (1 - q) * 0.9)); g.globalAlpha = fade * 0.6 * (1 - 0.6 * q); px(at(36 - d, 5), Math.round(y + s * (19 + 2 * q) + n - r / 2), 5, r, c); }
  }
  g.globalAlpha = 1;
}
/** Fire out of her mouth on the shield's top, as far as it strikes: held, or the one after a 完美举盾. */
export function drawSpout(cam: number): void {
  const h = W.hero; if (!h || heroShape() !== 'ward') return; if (h.state === 'move' && h.move?.ram && h.mkey === 'dragonRush') heatWall(h, cam); const q = heldNow(), on = q?.k === 'dragonBreath' ? clamp((q.t - 0.04) / 0.12, 0, 1) : 0, p = sinceSpout(), k = on || (p < 0.24 ? 1 : 0); if (!k) return;
  const far = (on ? 110 * on : 96 * clamp(p / 0.06, 0.3, 1)), gone = on ? 0 : clamp((p - 0.1) / 0.14, 0, 1), x0 = 25, y = h.y - h.z - 26, T = Math.floor(game.atime * 24);
  for (const [c, wide, len] of [[RED, 1, 1], [FIRE, 0.76, 0.95], [LAMP, 0.5, 0.84], [CORE, 0.26, 0.62]] as const) for (let d = x0 + (far - x0) * gone; d < x0 + (far - x0) * len; d += 3) {
    const u = (d - x0) / (far - x0), n = Math.sin(d * 0.21 - T * 1.7) * 0.6 + Math.sin(d * 0.47 + T * 2.3) * 0.4, half = (3 + 12 * u ** 0.8) * wide * (1 + 0.18 * n) * (u > 0.86 ? 1 - (u - 0.86) * 4.5 : 1); if (half < 1) continue; g.globalAlpha = 0.24 + 0.44 * (1 - u); px(Math.round(h.x - cam + h.face * d) - (h.face > 0 ? 0 : 3), Math.round(y + 11 * u - half), 3, Math.round(half * 2), c);
  }
  g.globalAlpha = 1;
}

/** One of her five outlines with its left upper corner at (`x`, `y`), logical px, 13 by 13 times `size`; `k` of it lit from below (换形 still cooling); not learned yet: a grey egg, which rocks for a moment when it is tried. */
export function drawShapeIcon(id: ShapeId, x: number, y: number, k = 1, size = 1, col = '#e06a50'): void {
  const off = !canShape(id), rows = off ? EGG : GLYPHS[id], cols: Record<string, string> = off ? { a: '#8d8f99', b: '#62646f', c: '#45474f' } : {};
  rows.forEach((row, i) => { for (let j = 0; j < row.length;) { const c = row[j]; let n = 1; while (row[j + n] === c) n++; if (c !== '.') { cx.fillStyle = cols[c] ?? ((13 - i) / 13 <= k + 1e-6 ? col : '#6e4a48'); cx.fillRect((x + j * size) * S, (y + i * size) * S, n * size * S + 0.4, size * S + 0.4); } j += n; } });
}
/** The HUD's, its left upper corner at (`x`, `y`), 13 by 13; the moment 换形 is ready again all of it flashes. Null: no 龙骑士. */
export function drawPetHud(x: number, y: number): { id: ShapeId; end: number } | null {
  const id = heroShape(), h = W.hero; if (!id || !h) return null; cx.fillStyle = '#12142a'; cx.fillRect((x - 1) * S, (y - 1) * S, 15 * S, 15 * S);
  const cd = h.cds.shape ?? 0, k = cd > 0 ? 1 - Math.min(1, cd / skillCd('shape', W.D.skills.shape.cd)) : 1; if (cd > 0) lit.at = game.atime; drawShapeIcon(id, x, y, k, 1, cd <= 0 && game.atime - lit.at < 0.1 ? LAMP : undefined); return { id, end: x + 13 };
}
const lit = { at: -Infinity };

/** Her head alone, for a panel (BACKLOG 325): how large it is; drawn, if there is anything to draw on. */
export function petHead(c: CanvasRenderingContext2D | null): [number, number] {
  if (c) SHUT.forEach((row, y) => [...row].forEach((q, x) => { const col = (PET_COLS as Record<string, string>)[q]; if (col) { c.fillStyle = col; c.fillRect(x, y, 1, 1); } })); return [SHUT[0].length, SHUT.length];
}
