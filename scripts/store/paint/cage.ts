// K5's great cage (docs/ART.md 物件·铁笼, K5): the bird cage that was to hold a star, lying on its side in the ash. Its round floor
// stands on edge at the left, the dome and its brass ring lie to the right, the door hangs open on the side towards us. Laid into
// the game's own picture of 哈罗德's room behind the hero (scripts/store/art.mjs), whose own cage is put away for it.
import { VH, VW } from '../../../src/logic/consts';
import { limb, type Ramp } from '../../../src/render/figure';
import { drawTo, px } from '../../../src/render/gfx';
import { dither, poly } from '../../../src/render/scenePix';
import { canvas, ctx, INKED, piece } from './piece';

const NEAR: Ramp = ['#aeb2c0', '#777b8c', '#40434f'], FAR: Ramp = ['#4c4f5e', '#393b48', '#282a34'], BRASS: Ramp = ['#e0bc64', '#b08d3e', '#6e5628'];
/** The middle of its floor, how long it is up to the ring, how wide its body, the lean of its axis (down to the right), how round its hoops look. */
const C = { x: 226, y: 118, len: 176, r: 63, lean: 0.07, round: 0.3 }, AX = [Math.cos(C.lean), Math.sin(C.lean)] as const, UP = [Math.sin(C.lean), -Math.cos(C.lean)] as const;
/** How wide it is at `u` (0 the floor, 1 the ring): straight walls, then the dome drawn in to its top. */
const wide = (u: number): number => C.r * (u < 0.58 ? 1 : 0.1 + 0.9 * Math.max(0, Math.cos(((Math.min(1, u) - 0.58) / 0.42) * Math.PI / 2)) ** 0.8);
/** The point of it at `u` along, `a` round: 0 the top edge, π/2 the side towards us, π the edge in the ash. */
const at = (u: number, a: number): [number, number] => { const r = wide(u), s = Math.cos(a) * r, d = Math.sin(a) * r * C.round; return [C.x + AX[0] * (u * C.len - d) + UP[0] * s, C.y + AX[1] * (u * C.len - d) + UP[1] * s]; };
const line = (f: (k: number) => [number, number], n: number, w: number, c: Ramp): void => { for (let i = 0; i < n; i++) limb(...f(i / n), ...f((i + 1) / n), w, w, c); };
const bar = (a: number, u0: number, u1: number, w: number, c: Ramp): void => line((k) => at(u0 + (u1 - u0) * k, a), 18, w, c);
const hoop = (u: number, a0: number, a1: number, w: number, c: Ramp): void => line((k) => at(u, a0 + (a1 - a0) * k), 22, w, c);

/** The doorway, in the side towards us: from `u0` to `u1`, between the bars at `a0` and `a1`. */
const DOOR = { u0: 0.1, u1: 0.5, a0: 1.02, a1: 2.1 }, PI = Math.PI;
function far(): void {
  hoop(0, PI, PI * 2, 4, FAR); for (const a of [3.5, 3.95, 4.4, 4.85, 5.3, 5.75]) bar(a, 0, 1, 2, FAR); for (const u of [0.3, 0.58, 0.82]) hoop(u, PI, PI * 2, 2, FAR);
  for (const a of [0.7, 1.2, 1.7, 2.2]) limb(...at(0, a), ...at(0, -a), 2, 2, FAR); // the slats of its floor
}
function near(): void {
  const { u0, u1, a0, a1 } = DOOR;
  for (const a of [0, 0.52, a0, a1, 2.62, PI]) bar(a, 0, 1, a === 0 || a === PI ? 4 : 3, NEAR);
  bar(1.56, u1, 1, 3, NEAR); bar(1.56, 0, u0, 3, NEAR); // the bar the doorway cuts
  hoop(0, 0, PI, 6, NEAR); hoop(0.58, 0, PI, 4, NEAR); hoop(0.82, 0, PI, 3, NEAR); hoop(0.3, 0, a0, 3, NEAR); hoop(0.3, a1, PI, 3, NEAR);
  hoop(u0, a0, a1, 3, NEAR); hoop(u1, a0, a1, 3, NEAR);
  // the door, on two brass hinges at the doorway's lower edge, let down on to the ash
  const p = at(u0, a1), q = at(u1, a1), drop: [number, number] = [-13, 48], down = (k: number, s: number): [number, number] => [p[0] + (q[0] - p[0]) * k + drop[0] * s, p[1] + (q[1] - p[1]) * k + drop[1] * s];
  for (const s of [0.06, 0.5, 1]) limb(...down(0, s), ...down(1, s), 3, 3, NEAR); for (const k of [0, 0.25, 0.5, 0.75, 1]) limb(...down(k, 0.06), ...down(k, 1), k % 1 ? 2 : 3, k % 1 ? 2 : 3, NEAR);
  for (const k of [0.12, 0.88]) limb(...down(k, -0.06), ...down(k, 0.12), 6, 6, BRASS);
  // the crown: a brass cap and the ring it hung by, with 星塔's smaller ring in it
  limb(...at(0.97, PI / 2), ...at(1.06, PI / 2), 17, 10, BRASS); const [rx, ry] = at(1.14, PI / 2);
  for (const [r, w] of [[11, 3], [5, 2]]) line((k) => [rx + Math.cos(k * PI * 2) * r, ry + Math.sin(k * PI * 2) * r], 24, w, BRASS);
}
/** 480 × 270, clear but for the cage: the dark it stands against, its far bars, its near ones, ash blown up against it. */
export function paintCage(): HTMLCanvasElement {
  const c = canvas(VW, VH), x = ctx(c), put = (f: () => void, line: string | null): void => { x.drawImage(piece(VW, VH, 0, 0, line, f), 0, 0); };
  // the wood behind it, darkened, so that the bars stand off the branches
  x.globalAlpha = 0.5; put(() => poly([...Array(24).keys()].map((i) => at(i / 24, 0)).concat([...Array(24).keys()].map((i) => at(1 - (i + 1) / 24, PI))), '#101118'), null); x.globalAlpha = 1;
  put(far, INKED.none); put(near, INKED.cold);
  // drifts of ash over its lower edge
  drawTo(x, () => { for (let i = 0; i < 230; i++) { const q = 196 + i, h = Math.round(5 + Math.sin(i * 0.05) * 3 + Math.sin(i * 0.13) * 1.5) * Math.min(1, i / 20, (230 - i) / 20); if (h < 1) continue; px(q, 185 - h, 1, h + 1, '#3f3e48'); px(q, 185 - h, 1, 1, '#6a6870'); } dither(196, 184, 230, 3, '#1f1e27', 0.5); });
  return c;
}
