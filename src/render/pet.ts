// 火花 as she is drawn (BACKLOG 324, docs/ART.md 龙「火花」; the rules: logic/pet.ts, logic/shapes.ts): a small red dragon with a head too large for her, curled horns, the left one short of its tip, lamp orange at the throat
// and through the wings, a tuft of fire on the tail; the fire she breathes down; the ball of fire she is from one shape to another; her five outlines for the HUD and 换形's panel. As his shield: render/dragonOutfit.ts.
import { heldNow } from '../logic/held';
import { petFires, petNow, type PetFire } from '../logic/pet';
import { canShape, heroShape, shapeAge, sinceSpout } from '../logic/shapes';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import type { ShapeId } from '../logic/data';
import { dome, poly } from './bossFigure';
import { bitmap, figure, limb, WARM_LINE, type Frame, type Ramp } from './figure';
import { ell, g, px } from './gfx';
import { cx, S } from './screen';

export const RED_SCALE: Ramp = ['#e06a50', '#c8322a', '#7e1c22'];
const FAR: Ramp = ['#a82a28', '#861f24', '#571620'], BELLY: Ramp = ['#ffb347', '#e0762a', '#9a4420'];
export const HORN = ['#ecd9ae', '#b3935e'] as const;
const FIRE = '#ff8a2a', LAMP = '#ffb347', CORE = '#fff6d8', RED = '#c8322a', EYE = '#1a0a0a', INK = '#14101c';
const SIZE: Frame = { w: 72, h: 60, ox: 36, oy: 36 };
/** Her head looking right, the near horn whole, the far one broken off short. */
const HEAD = ['.hh....j....', 'h.hH..jJ....', 'h..H.ajJ....', '.hHaaabbaa..', '..aabbbbbba.', '.aabbekbbbba', '.abbbkkbbbbb', '.cbbbbbbbbnb', '..cobbbccc..', '...oocc.....'];
const COLS = { a: RED_SCALE[0], b: RED_SCALE[1], c: RED_SCALE[2], h: HORN[0], H: HORN[1], j: HORN[1], J: HORN[1], e: CORE, k: EYE, o: LAMP, n: EYE };
const her = {}; /** how wide her mouth is open, px */ const jaw = (act: string): number => (act === 'fire' || act === 'leap' ? 3 : act === 'bite' ? (Math.floor(game.atime * 24) % 2 ? 4 : 0) : 0);

/** One wing from its root, `beat` 1 up, -1 down. */
function wing(x: number, y: number, beat: number, c: Ramp, skin: string): void {
  const up = (beat + 1) / 2, at = (a: readonly [number, number], b: readonly [number, number]): [number, number] => [x + b[0] + (a[0] - b[0]) * up, y + b[1] + (a[1] - b[1]) * up];
  const el = at([-3, -14], [-8, 3]), tip = at([-15, -15], [-18, 9]), m = at([-11, -6], [-13, 7]), e = at([-7, 1], [-6, 6]);
  poly([[x + 2, y], el, tip, m, e], skin); limb(x, y, el[0], el[1], 2, 2, c); limb(el[0], el[1], tip[0], tip[1], 2, 1, c); limb(el[0], el[1], m[0], m[1], 1, 1, c);
}
/** Her middle at (0, 0), looking right. */
function body(act: string, rest: number): void {
  const t = game.atime, sit = rest > 4.4, beat = sit ? 0 : Math.sin(t * (act === 'leap' ? 26 : 13)), lift = sit ? 0 : Math.round(-beat), rear = act === 'fire' ? 2 : 0, lick = sit ? Math.round(Math.max(0, Math.sin(t * 5)) * 2) : 0;
  if (!sit) wing(-1, -4 + lift, beat * 0.9, FAR, '#a84a22');
  let x = -7, y = 1 + lift; for (let i = 0; i < 8; i++) { const a = (sit ? 0.1 : 0.45) - i * 0.12 + Math.sin(t * 4 - i * 0.6) * 0.14, u = x - Math.cos(a) * 1.9, v = y + Math.sin(a) * 1.9; limb(x, y, u, v, Math.max(1, 4 - i * 0.45), Math.max(1, 4 - i * 0.45), RED_SCALE); x = u; y = v; } const f = Math.floor(t * 12) % 2; px(x - 3, y - 2 - f, 3, 4 + f, FIRE); px(x - 2, y - 1, 2, 2, CORE); px(x - 4 - f, y - 1, 2, 2, RED); // a tuft of fire at the end of it
  dome(-1, 1 + lift, 7, 4, RED_SCALE); for (let i = 0; i < 4; i++) px(-4 + i * 3, 3 + lift, 2, 2, BELLY[i % 2]); for (let i = 0; i < 4; i++) px(-6 + i * 3, -4 + lift, 1, 1, RED_SCALE[2]);
  if (sit) { limb(4, 2, 5, 6, 3, 3, RED_SCALE); limb(-5, 3, -3, 6, 4, 3, RED_SCALE); px(4, 6, 3, 1, HORN[0]); } else { limb(3, 3 + lift, 5, 6 + lift, 2, 2, RED_SCALE); limb(-4, 3 + lift, -7, 6 + lift, 2, 2, RED_SCALE); px(5, 6 + lift, 2, 1, HORN[0]); px(-8, 6 + lift, 2, 1, HORN[0]); }
  const nx = act === 'leap' ? 9 : 7 - rear, ny = act === 'leap' ? -3 : -7 - rear + lift + lick; limb(4, -1 + lift, nx, ny + 3, 5, 4, RED_SCALE); px(nx - 1, ny + 3, 3, 3, act === 'fire' ? CORE : LAMP); px(nx - 1, ny + 5, 2, 2, FIRE); // the throat
  const open = jaw(act); bitmap(nx - 4, ny - 9, HEAD, COLS); if (open) { px(nx + 2, ny - 1, 6, open, '#571620'); px(nx + 2, ny - 1, 5, 1, CORE); px(nx + 1, ny - 1 + open, 6, 1, RED_SCALE[2]); px(nx + 3, ny - 2 + open, 4, 1, CORE); }
  if (sit) { poly([[-1, -4], [-8, -9], [-13, 0], [-7, 1]], '#d0682a'); limb(-1, -4, -8, -9, 2, 1, RED_SCALE); limb(-8, -9, -13, 0, 1, 1, RED_SCALE); } else wing(-2, -4 + lift, beat, RED_SCALE, '#e8832e');
}
/** Where a 伙伴 is drawn: before him while she only follows (`over` false), over everybody at her work. */
export function drawPet(cam: number, over: boolean): void {
  const q = petNow(); if (over) { for (const f of petFires()) column(f, cam, q && q.fire === f ? q : null); if (!q) for (const f of petFires()) if (f.t > 0.02) head(f, cam); } if (!q || (q.act !== 'fly') !== over) { if (over) turning(cam); return; }
  const t = shapeAge().t; if (t >= 0.14) { const x = Math.round(q.x - cam), y = Math.round(q.y - q.z); if (!over || q.z < 90) { g.globalAlpha = 0.28; ell(x, q.y, 7, 2, '#000'); g.globalAlpha = 1; } g.save(); g.translate(x, y - (q.rest > 4.4 ? 6 : 0)); g.scale(q.face, 1); if (q.act === 'fire') g.rotate(0.5); figure(her, () => body(q.act, q.rest), WARM_LINE, SIZE); g.restore(); }
  if (over) turning(cam);
}
/** What she has left burning in the air as she became his shield: only a knot of fire. */
function head(f: PetFire, cam: number): void { const x = Math.round(f.x - cam), y = Math.round(f.y - f.high - 24), r = 3 + Math.floor(game.atime * 16) % 2; px(x - r - 1, y - r, 2 * r + 2, 2 * r, RED); px(x - r, y - r - 1, 2 * r, 2 * r + 2, FIRE); px(x - 2, y - 2, 4, 4, CORE); }
/** Fire from her mouth down to the floor, wider and wider; whoever stands in it is seen through it. */
function column(f: PetFire, cam: number, q: { x: number; y: number; z: number; face: number } | null): void {
  const K = f.K, u = f.t - K.wait; if (u < -0.14) return; const end = K.n * K.every, x1 = f.x - cam, y1 = f.y, x0 = q ? q.x - cam + q.face * 9 : x1, y0 = q ? q.y - q.z + 6 : f.y - f.high - 22;
  if (u < 0) { const r = Math.round(2 + 4 * (1 + u / 0.14)); px(Math.round(x0) - r, Math.round(y0) - r, 2 * r, 2 * r, FIRE); px(Math.round(x0) - 1, Math.round(y0) - 1, 3, 3, CORE); return; } // drawn in, at her throat
  const T = Math.floor(game.atime * 24), down = clamp(u / 0.08, 0, 1), over = clamp((u - end + K.every) / 0.1, 0, 1), n = Math.max(4, Math.round((y1 - y0) / 3)), wide = K.blast.r * f.big;
  for (const [c, w] of [[RED, 1], [FIRE, 0.74], [LAMP, 0.48], [CORE, 0.24]] as const) for (let i = Math.round(n * over); i <= n * down; i++) {
    const p = i / n, half = (3 + (wide * 0.62 - 3) * p ** 1.6) * w * (1 + 0.2 * Math.sin(i * 1.1 - T * 1.9) + 0.1 * Math.sin(i * 2.7 + T)); g.globalAlpha = 0.75 - 0.4 * p; px(Math.round(x0 + (x1 - x0) * p - half), Math.round(y0 + (y1 - y0) * p), Math.max(1, Math.round(half * 2)), 3, c);
  }
  if (down >= 1) for (let i = 0; i < 14; i++) { const a = (i / 14) * Math.PI * 2 + T * 0.11, r = wide * (0.72 + 0.28 * ((i * 5 + T) % 7) / 6), h = 3 + ((i * 3 + T) % 5); g.globalAlpha = 0.8 * (1 - over); px(Math.round(x1 + Math.cos(a) * r) - 1, Math.round(y1 + Math.sin(a) * r * (K.blast.yScale ?? 0.4)) - h, 3, h, i % 3 ? FIRE : RED); px(Math.round(x1 + Math.cos(a) * r), Math.round(y1 + Math.sin(a) * r * (K.blast.yScale ?? 0.4)) - h + 2, 1, h - 2, LAMP); }
  g.globalAlpha = 1;
}
const was = { x: 0, y: 0 };
/** 换形: what she was draws into a ball of fire, which runs over to where she will be. */
function turning(cam: number): void {
  const h = W.hero, { t, from } = shapeAge(), s = heroShape(); if (!h || !s) return; const mine = (id: ShapeId): [number, number] => (id === 'free' ? [h.x - h.face * 24, h.y - h.z - 30] : [h.x + h.face * 13, h.y - h.z - 20]);
  if (t > 0.24) { const q = petNow(); if (q) { was.x = q.x; was.y = q.y - q.z; } return; }
  const a: [number, number] = from === 'free' && Math.abs(was.x - h.x) < 320 ? [was.x, was.y] : mine(from), b = mine(s), u = clamp(t / 0.18, 0, 1), e = u * u * (3 - 2 * u);
  for (let i = 9; i >= 0; i--) { const v = Math.max(0, e - i * 0.06), x = Math.round(a[0] + (b[0] - a[0]) * v - cam), y = Math.round(a[1] + (b[1] - a[1]) * v - Math.sin(v * Math.PI) * 12), r = Math.max(1, Math.round((8 - i * 0.7) * (t > 0.18 ? 1 - (t - 0.18) / 0.06 : 1))); px(x - r, y - r + 1, r * 2, r * 2 - 2 || 1, i > 5 ? RED : FIRE); px(x - r + 1, y - r, r * 2 - 2 || 1, r * 2, i > 5 ? RED : i > 2 ? FIRE : LAMP); if (i < 3) px(x - 2, y - 2, 4, 4, CORE); }
}
/** How hot the shield glows, 0 to 1: as 盾焰喷射 goes on, and for a moment after the fire of a 完美举盾. */
export const shieldHeat = (): number => { const q = heldNow(); return q?.k === 'dragonBreath' ? 0.25 + 0.75 * q.p : clamp(1 - sinceSpout() / 0.35, 0, 1); };
/** Fire out of her mouth on the shield's top, as far as it strikes: held, or the one after a 完美举盾. */
export function drawSpout(cam: number): void {
  const h = W.hero; if (!h || heroShape() !== 'ward') return; const q = heldNow(), on = q?.k === 'dragonBreath' ? clamp((q.t - 0.04) / 0.12, 0, 1) : 0, p = sinceSpout(), k = on || (p < 0.24 ? 1 : 0); if (!k) return;
  const far = (on ? 110 * on : 96 * clamp(p / 0.06, 0.3, 1)), gone = on ? 0 : clamp((p - 0.1) / 0.14, 0, 1), x0 = 22, y = h.y - h.z - 30, T = Math.floor(game.atime * 24);
  for (const [c, wide, len] of [[RED, 1, 1], [FIRE, 0.76, 0.95], [LAMP, 0.5, 0.84], [CORE, 0.26, 0.62]] as const) for (let d = x0 + (far - x0) * gone; d < x0 + (far - x0) * len; d += 3) {
    const u = (d - x0) / (far - x0), n = Math.sin(d * 0.21 - T * 1.7) * 0.6 + Math.sin(d * 0.47 + T * 2.3) * 0.4, half = (3 + 13 * u ** 0.8) * wide * (1 + 0.18 * n) * (u > 0.86 ? 1 - (u - 0.86) * 4.5 : 1); if (half < 1) continue; g.globalAlpha = 0.36 + 0.4 * (1 - u); px(Math.round(h.x - cam + h.face * d) - (h.face > 0 ? 0 : 3), Math.round(y + 7 * u - half), 3, Math.round(half * 2), c);
  }
  g.globalAlpha = 1;
}

/** Her five outlines, 11 by 11: a head, a shield, a drill, a wing, a saddle. */
const GLYPH: Record<ShapeId, readonly string[]> = {
  free: ['#.....#....', '##...##....', '.##.##.....', '..######...', '.########..', '.###.#####.', '.##########', '.##########', '..####.....', '...###.....', '....##.....'],
  ward: ['#.........#', '.#..###..#.', '..#######..', '.####.####.', '.#########.', '.#########.', '.#########.', '..#######..', '..#######..', '...#####...', '.....#.....'],
  drill: ['..........#', '........##.', '......###..', '.....##.#..', '....#.##...', '...##.#....', '..#.###....', '.###.#.....', '####.......', '.###.......', '#..........'],
  wing: ['.....#.....', '...###.....', '..####.....', '.######....', '.#######...', '#########..', '##.######..', '#...##.###.', '....#...##.', '.........##', '..........#'],
  mount: ['#.........#', '##.......##', '.##.....##.', '.#########.', '..#######..', '..##...##..', '..#.....#..', '..#.....#..', '.##.....##.', '.#.......#.', '.##.....##.'],
};
/** One of them about (`x`, `y`), logical px, `k` of it lit from below (a 换形 still cooling), in `col`; not learned yet: a grey egg. */
export function drawShapeIcon(id: ShapeId, x: number, y: number, k = 1, size = 1, col = '#e06a50'): void {
  const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect((x + u * size) * S, (y + v * size) * S, w * size * S, h * size * S); };
  if (!canShape(id)) { for (const [dy, half] of [[-5, 1.5], [-4, 2.5], [-3, 3.3], [-2, 3.8], [-1, 4.2], [0, 4.4], [1, 4.4], [2, 4.2], [3, 3.6], [4, 2.4]] as const) r(-half, dy, half * 2, 1.05, '#6a6672'); r(-2, -3, 1.4, 2.4, '#8f8a98'); r(0.6, 0.4, 1.2, 1.2, '#514d5a'); return; }
  GLYPH[id].forEach((row, i) => { for (let j = 0; j < row.length; j++) if (row[j] === '#') r(j - 5.5, i - 5.5, 1.05, 1.05, (10 - i) / 11 < k ? (i < 3 ? '#f39a80' : col) : '#4a3a42'); });
}
/** The HUD's, its left upper corner at (`x`, `y`), 13 by 13. Null: no 龙骑士. */
export function drawPetHud(x: number, y: number): { id: ShapeId; end: number } | null {
  const id = heroShape(), h = W.hero; if (!id || !h) return null; cx.fillStyle = INK; cx.fillRect((x - 0.5) * S, (y - 0.5) * S, 14 * S, 14 * S); cx.fillStyle = '#2a1c24'; cx.fillRect(x * S, y * S, 13 * S, 13 * S); cx.fillStyle = '#7e1c22'; cx.fillRect(x * S, (y + 12.3) * S, 13 * S, 0.7 * S);
  const all = W.D.skills.shape.cd, cd = h.cds.shape ?? 0; drawShapeIcon(id, x + 6.5, y + 6.5, cd > 0 ? 1 - Math.min(1, cd / all) : 1); return { id, end: x + 13 };
}
