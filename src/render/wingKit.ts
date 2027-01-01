// The poses of 火花 as his wings (BACKLOG 332, docs/ART.md 火花落地（332：翼形）): nine points each of the near one and the far one (root, elbow, tip, a notch, the first finger, a notch, the second, a notch, under the root),
// from his feet, looking right; which of them each move goes through, and by when. Numbers only, no canvas.
type P = readonly [number, number];
export type Wing = readonly P[];
export interface Spread { near: Wing; far: Wing }
const w = (s: string): Wing => s.trim().split(/\s+/).map((q) => q.split(',').map(Number) as unknown as P);
const pair = (near: string, far: string): Spread => ({ near: w(near), far: w(far) });
export const WING = {
  收: pair('-6,-29 -18,-48 -35,-27 -27,-28 -28,-11 -21,-21 -18,-6 -12,-18 -7,-19', '0,-30 7,-51 18,-47 13,-44 16,-36 10,-38 9,-30 5,-33 2,-27'),
  拖: pair('-6,-29 -19,-40 -38,-20 -31,-22 -32,-13 -25,-17 -21,-9 -14,-15 -7,-19', '0,-30 -13,-45 -36,-30 -29,-29 -30,-22 -23,-23 -18,-16 -10,-17 -2,-19'),
  举: pair('-6,-29 -18,-46 -38,-54 -31,-43 -37,-33 -26,-33 -25,-20 -15,-24 -7,-19', '0,-30 10,-49 20,-62 17,-51 22,-45 13,-44 13,-35 7,-34 3,-28'),
  平: pair('-6,-29 -19,-42 -40,-38 -32,-33 -36,-21 -26,-25 -23,-12 -14,-20 -7,-19', '0,-30 11,-47 22,-49 18,-43 21,-35 13,-37 12,-28 7,-31 3,-27'),
  压: pair('-6,-29 -20,-36 -36,-18 -29,-21 -29,-8 -21,-16 -17,-5 -12,-15 -7,-19', '0,-30 12,-41 23,-31 18,-31 19,-22 13,-28 11,-19 7,-26 3,-26'),
  撑: pair('-6,-29 -22,-41 -40,-14 -32,-20 -32,-6 -24,-16 -20,-5 -13,-15 -7,-19', '0,-30 14,-43 29,-20 23,-25 22,-14 16,-23 13,-14 8,-23 3,-25'),
  箭: pair('-5,-27 -16,-30 -26,4 -20,-3 -18,5 -14,-6 -10,1 -8,-11 -5,-17', '2,-31 10,-34 14,6 9,-3 7,4 6,-8 4,-1 4,-14 3,-20'),
  尖: pair('-6,-28 -13,-31 -9,14 -8,5 -5,10 -6,-1 -2,5 -5,-8 -5,-16', '0,-30 5,-33 -4,16 -2,7 -2,10 1,0 1,5 3,-8 3,-17'),
  垂: pair('-5,-29 -8,-42 -7,-8 -7,-14 -6,-5 -5,-13 -3,-7 -4,-14 -5,-19', '0,-30 3,-44 8,-16 5,-18 6,-10 3,-15 2,-9 1,-15 0,-19'),
} as const;
export type WingPose = keyof typeof WING;
/** By the move's own clock. */
export type Beat = readonly [number, WingPose];
export const WING_BEATS: Record<string, readonly Beat[]> = {
  shape: [[0.13, '收'], [0.15, '举'], [0.17, '平'], [0.25, '收']],
  atk3: [[0, '收'], [0.07, '举'], [0.14, '压'], [0.19, '平'], [0.3, '举']],
  air: [[0.05, '举'], [0.1, '拖'], [0.15, '拖'], [0.24, '平']],
  air2: [[0.05, '压'], [0.11, '举'], [0.17, '举'], [0.26, '平']],
  air3: [[0.09, '举'], [0.16, '压'], [0.24, '压'], [0.34, '平']],
  dragonMight: [[0.05, '收'], [0.12, '举'], [0.2, '撑'], [0.25, '撑'], [0.34, '举'], [0.42, '撑'], [0.52, '撑'], [0.64, '收']],
  dragonBreath: [[0.05, '收'], [0.13, '举'], [0.16, '尖'], [0.32, '尖'], [0.34, '撑'], [0.46, '撑'], [0.56, '收']],
  dragonRush: [[0.03, '举'], [0.05, '箭'], [0.26, '箭'], [0.31, '平']],
};
const way = (a: Wing, b: Wing, q: number): Wing => a.map(([x, y], i): P => [x + (b[i][0] - x) * q, y + (b[i][1] - y) * q]);
export const between = (a: Spread, b: Spread, q: number): Spread => (q <= 0 ? a : q >= 1 ? b : { near: way(a.near, b.near, q), far: way(a.far, b.far, q) });
/** `t` s along `list`. */
export function beatAt(list: readonly Beat[], t: number): Spread {
  if (t <= list[0][0]) return WING[list[0][1]];
  for (let i = 1; i < list.length; i++) if (t <= list[i][0]) { const [a, p] = list[i - 1], [b, q] = list[i]; return between(WING[p], WING[q], (t - a) / (b - a)); }
  return WING[list[list.length - 1][1]];
}
/** Round and round, `T` s for all of `list`. */
export function roundOf(list: readonly WingPose[], t: number, T: number): Spread { const u = ((t / T) % 1) * list.length, i = Math.floor(u), q = u - i; return between(WING[list[i]], WING[list[(i + 1) % list.length]], q * q * (3 - 2 * q)); }
/** Her head over his shoulder, 10 by 9. */
export const WING_HEAD = ['.......hh.', '.h....hhi.', '.hh...hi..', '..iaaaahi.', '.aabbbbaa.', 'aabwkbbbba', 'cbbkkbbbbk', '.cbbbbcccc', '..eEEyyyy.'];
/** One of them round him in a 前滚翻, in two pieces. */
export const WING_BALL: readonly (readonly [string, readonly P[]])[] = [['#ff7a3a', w('-4,-12 -13,-9 -14,5 -10,1 -6,7 -7,-2')], ['#7c1a24', w('-1,-13 -9,-13 -15,-3 -11,-4 -9,3 -5,-5')]];
