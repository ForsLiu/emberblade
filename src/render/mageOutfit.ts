// What the 魔法师 of no branch wears (BACKLOG 251, docs/ART.md M9 落地): a deep blue robe down to the ankles, wide at the hem and stitched
// with silver stars, a big hood thrown back on the shoulders, sleeves so wide that they slide to the elbow when a hand goes up
// and show the forearm wrapped in cloth. And the ball of a 前滚翻, the staff hugged in it. In the sprite's frame, as heroBody.ts.
import { HAIR, IRON, LEATHER, MARK, SCARF, SKIN, TIP, type Dress } from './heroBody';
import { bitmap, limb, type Ramp } from './figure';
import { px } from './gfx';
import type { Pose } from './heroPose';
import { bones } from './swordArm';

export const ROBE: Ramp = ['#4a78c8', '#2d3f7c', '#232a4a'];
const SILVER = IRON[0], WRAP = HAIR[1];
export const MAGE_DRESS: Dress = { coat: ROBE, sleeve: ROBE, legs: [ROBE[1], ROBE[2], ROBE[2]], trim: SILVER };

/** The cloth it is cut from: the 魔法师's blue, or an 奇术师's own (BACKLOG 254). */
let cloth: Ramp = ROBE;
export function robeCloth(r: Ramp = ROBE): void { cloth = r; }
/** The silver stars on the robe: [across, down] of it. */
const STARS = [[0.55, 0.14], [0.22, 0.34], [0.72, 0.44], [0.42, 0.6], [0.14, 0.78], [0.82, 0.8]] as const;
const lerp = (a: number, b: number, q: number): number => a + (b - a) * q;
/**
 * The skirt of the robe, row by row from the belt to the hem, which goes with the feet: spread by a step, streaming behind a run (`sway`), blown up
 * by a fall (`vz` felt, down is less). `trim`: a broad hem in pieces (元素师; 召唤师: one). `short`: that much of it cut off, px (召唤师). `back`: the far side of it, seen between the legs.
 */
export function robe(x: number, by: number, p: Pose, sway: number, vz: number, back: boolean, trim?: readonly string[], short = 0): void {
  x = Math.round(x); const blown = Math.max(0, Math.min(1, -vz / 260)), top = -15 + by, kneel = !!p.kneel, a = 2 + p.legA * 0.9, b = -3 + p.legB * 0.9, up = Math.min(p.liftA ?? 0, p.liftB ?? 0);
  const hem = kneel ? -1 : Math.round(Math.max(top + (short ? 4 : 7), -4 - short - up * 0.7 - 5 * blown)), wide = trim?.length === 3 && !kneel ? 1 : 0 /* 元素师: a wider hem, told by its outline alone (BACKLOG 306b) */, l1 = kneel ? -13 : Math.min(a, b, x - 3) - 4 - Math.max(0, sway) * 0.9 - 3 * blown - 5 * wide - (back ? 1 : 0), r1 = kneel ? 6 : Math.max(a, b, x + 3) + 3 + 2 * blown + 3 * wide - (back ? 1 : 0), [lt, mid, dk] = back ? [cloth[2], cloth[2], cloth[2]] : cloth;
  const slack = wide ? Math.max(0, r1 - l1 - 40) : 0; // thrown wide open, the wider hem was one flat ribbon (BACKLOG 308): its hind end hangs back in and lower
  const edge = (y: number): [number, number] => { const q = (y - top) / Math.max(1, hem - top), bell = q ** 1.25, belly = Math.sin(Math.PI * q) * Math.max(0, sway) * 0.35; return [Math.round(lerp(x - 5, l1 + slack, bell) - belly), Math.round(lerp(x + 6, r1, bell) - (q > 0.7 && !kneel ? (q - 0.7) * 9 : 0))]; }; // open in front at the foot of it
  for (let y = top; y <= hem; y++) {
    const [l, r] = edge(y), w = Math.max(3, r - l), low = y === hem, d = Math.max(2, Math.round(w * 0.26)); px(l, y, w, 1, low ? lt : mid); if (short && trim && y > hem - 2) { for (let q = 0; q < w; q++) { const fold = (q + (y === hem ? 0 : 1)) % 5 === 0; if (y === hem ? !fold : !fold && q % 5 !== 1) px(l + q, y, 1, 1, back ? cloth[2] : trim[0]); } if (!back) px(l + w - d, y, d, 1, trim[1] ?? trim[0]); continue; } if (trim && !short && y > hem - 4) { trim.forEach((c, i) => { const u = Math.round(l + w * i / trim.length), v = Math.round(l + w * (i + 1) / trim.length); px(u, y, v - u, 1, back ? cloth[2] : c); }); continue; } if (back) continue;
    px(l + w - d, y, d, 1, dk); px(l, y, low ? 2 : 1, 1, lt); const f = l + Math.round(w * 0.36); if (y > top + 2) { px(f, y, 1, 1, dk); if ((y & 1) || y > hem - 4) px(f + 1, y, 1, 1, lt); } if (y > top + 5) px(l + Math.round(w * 0.6), y, 1, 1, dk);
    if (trim && trim.length <= 3 && !short) { const up = hem - 3 - y; if (up < 5) for (let q = 0; q < w; q++) if (up < 2 ? (q + y) & 1 : up < 4 ? (q + 2 * y) % 4 === 0 : (q % 5) === 0) px(l + q, y, 1, 1, trim[Math.min(trim.length - 1, Math.floor(q * trim.length / w))]); } // 元素师 (BACKLOG 306b): the three colours run up into the cloth, to the knee
  }
  if (!back) for (const [u, v] of STARS) { const y = Math.round(lerp(top + 1, hem - 1, v)), [l, r] = edge(y); px(l + (r - l) * u, y, 1, 1, SILVER); if (v > 0.3 && v < 0.65) { px(l + (r - l) * u, y - 1, 1, 1, SILVER); } }
}
/** The stars on the chest; the lantern hangs over the robe (heroSprite.ts). */
export function robeFront(x: number, by: number, turn: number): void { x = Math.round(x + turn); px(x - 3, -20 + by, 1, 1, SILVER); px(x + 1, -23 + by, 1, 1, SILVER); }
/** The hood lying on the back of the shoulders, its mouth open upwards: it lags behind a run and lifts in a fall. */
export function hood(hx: number, hy: number, sway: number, vz: number): void {
  const x = Math.round(hx - 10 - Math.max(0, sway) * 0.35), y = Math.round(hy + 4 - Math.max(0, Math.min(4, -vz / 70)));
  bitmap(x, y, ['...SSSS......', '..SaccccS....', '.SacccccaS...', '.abcccccbaS..', 'aabbcccbbbaS.', 'abbbbbbbbbbb.', 'abbbbbbbbbbc.', 'abbbbbbbbcc..', '.abbbbbcc....', '.abbbcc......', '.abbc........', '..bc.........'], { S: SILVER, a: cloth[0], b: cloth[1], c: cloth[2] }); // a bright edge round its dark mouth, its peak hanging down the back
}

/** An arm in the wide sleeve, shoulder to hand; the hand above the elbow, the sleeve hangs open from the elbow and the forearm is bare but for its wrapping. `far`: the one behind the body. */
export function robeArm(sx: number, sy: number, hx: number, hy: number, far: boolean, soft: (on: boolean) => void, glove?: readonly [string, string], cord?: string): void {
  const c: Ramp = far ? [cloth[1], cloth[2], cloth[2]] : cloth, [ex, ey] = bones(sx, sy, hx, hy, 0, 0, null), up = hy < ey - 2;
  if (up) {
    limb(sx, sy, ex, ey, 5, 6, c); limb(ex, ey - 1, ex - 1, ey + 4, 6, 3, c); px(ex - 3, ey + 4, 5, 1, SILVER); // the sleeve fallen back
    limb(ex, ey - 1, hx, hy, 3, 3, [WRAP, WRAP, HAIR[2]]); for (const q of [0.35, 0.65]) px(ex + (hx - ex) * q - 1, ey + (hy - ey) * q, 3, 1, HAIR[2]);
  } else {
    limb(sx, sy, ex, ey, 5, 5, c); const wx = ex + (hx - ex) * 0.75, wy = ey + (hy - ey) * 0.75; limb(ex, ey, wx, wy, 5, 7, c); // wider and wider to the wrist
    const n = Math.hypot(hx - ex, hy - ey) || 1, ux = (hx - ex) / n, uy = (hy - ey) / n; for (let i = -3; i <= 3; i++) px(wx + ux * 1.5 - uy * i, wy + uy * 1.5 + ux * i, 1, 1, SILVER);
  }
  soft(false); if (glove) { px(hx - 2, hy - 3, 5, 5, glove[0]); px(hx - 2, hy, 5, 2, glove[1]); px(hx - 2, hy - 3, 1, 1, glove[1]); } else { px(hx - 1, hy - 2, 3, 3, SKIN[far ? 1 : 0]); px(hx - 1, hy, 3, 1, SKIN[far ? 2 : 1]); } if (cord) { const n = Math.hypot(hx - ex, hy - ey) || 1; px(hx - (hx - ex) / n * 3 - 1.5, hy - (hy - ey) / n * 3 - 2.5, 4, 4, cord); } soft(true);
}

/** 前滚翻: a corner of the hood flying, the staff hugged to the chest and sticking out at both ends (`staff` draws it along +x). */
export function mageBall(eye: string, staff: () => void, hem?: () => void, top?: () => void): void {
  bitmap(-19, -9, ['..........ab', '.......aabbb', '....aabbbbbb', '.aabbbbbbbbb', 'aabccccbbbbb', '.abbcccccbbb', '...bbbccbbbb', '.....cbbbbbb', '...cbbbbbbbb', '....ccbbbbbb'], { a: cloth[0], b: cloth[1], c: cloth[2] });
  bitmap(-9, -9, [
    '......hhhHh.......', '...aahhhhhhhHh....', '..aabHhhhhllhhh...', '.aabbrhhllsssh....', '.abbbrrlsssses....', 'aabbbbrrrssss.....', 'aabbbbbbrrraaa....', 'abbSbbbbbmmaaab...',
    'abbbbbbbmMMmaabb..', 'abbbbbSbbmmaabbb..', 'abbbbbbbbbaabbbb..', 'cabbSbbccbbbbbSb..', '.cbbbbccbbSbbbbb..', '.ccbbccbbbbbbbkk..', '..cccbbbbbbbkkk...', '....ccbbbSbkkk....', '......cccc........',
  ], { a: cloth[0], b: cloth[1], c: cloth[2], S: SILVER, h: HAIR[0], H: TIP, l: HAIR[1], s: SKIN[0], e: eye, r: SCARF[1], k: LEATHER[1], m: MARK, M: TIP });
  hem?.(); staff(); limb(-2, 0, 5, 3, 5, 4, cloth); px(5, 2, 3, 3, SKIN[0]); top?.();
}
