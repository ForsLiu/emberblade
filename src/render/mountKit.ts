// The poses of 火花 as his mount (BACKLOG 333, docs/ART.md 火花落地（333：骑乘）): her head, shut and open; the table of her poses as it stands there; which of them each move goes through, and by when. Numbers only, no canvas.
export type P = readonly [number, number];
/** From the floor under him, looking right. `feet`: near fore, far fore, near hind, far hind; `seat`: how high he sits; what is there or not there at once, no way between: her mouth `open`, a claw out (`claw`), her tail before her (`front`), a wing up (`wing`). */
export interface Beast { seat: number; chest: P; hip: P; neck: P; head: P; turn: number; tail: readonly [P, P, P]; feet: readonly [P, P, P, P]; open?: boolean; claw?: boolean; front?: boolean; wing?: boolean }
/** The 6th of the 13th row is the point the table calls 头. */
export const HEAD_SHUT = [
  '..............hh....',
  '.............hhhi...',
  'hhh..........hhhi...',
  'hhhi........hhhi....',
  '.hhhi......hhhi.....',
  '..hhhi...hhhhi......',
  '...hhiaaahhii.......',
  '...hiaaaaaaaa.......',
  '..aaabbbbbbbbaa.....',
  '.aabbbbkwwbbbbaaaa..',
  '.aabbbbkkwbbbbbbbkba',
  '.abbbbbbkkbbbbbbbbbb',
  '.abbbbbbbbbbbbbbbbbb',
  '.cbbbcbbkkkkkkkkkkkk',
  '.cbbbbcbkyyyyyyyhyy.',
  '..cbbEEebyyyyyyyyy..',
  '...ceEEeeyyyyy......',
];
export const HEAD_OPEN = [
  '..............hh....',
  '.............hhhi...',
  'hhh..........hhhi...',
  'hhhi........hhhi....',
  '.hhhi......hhhi.....',
  '..hhhi...hhhhi..aaa.',
  '...hhiaaahhiiaaabbka',
  '...hiaaaaaaaabbbbbbb',
  '..aaabbbbbbbbbbbbbbb',
  '.aabbbbkwwbbbbbbkkkk',
  '.aabbbbkkwbbbkkkEhEh',
  '.abbbbbbkkbbkEEEe...',
  '.abbbbbbbbbkEEEe....',
  '.cbbbcbbbbkEEEe.....',
  '.cbbbbcbbbkEEe.h.h..',
  '..cbbEEebbkkkkkkkkk.',
  '...ceEEeebyyyyyyyyy.',
  '.....eee..yyyyyyy...',
];
/** 座, 胸, 臀, 脖根, 头, 尾 ×3, 脚 ×4 (前近, 前远, 后近, 后远). */
const TABLE = `
立   23  8,-38   -14,-24  10,-46  16,-62            -26,-13  -37,-6   -48,-10  27,-36  19,-43  -7,0    -17,0   翅张 爪长
砸   13  17,-19  -13,-26  22,-24  34,-29 张         -26,-32  -36,-41  -46,-44  31,0    21,0    -17,0   -26,0   爪长
站   17  13,-25  -15,-25  17,-32  24,-44            -29,-22  -39,-14  -48,-20  20,0    12,0    -17,0   -25,0
走一 17  13,-25  -15,-25  17,-32  25,-43            -29,-22  -40,-16  -49,-22  30,0    6,0     -29,0   -7,0
走二 17  13,-25  -15,-25  17,-32  24,-44            -29,-21  -39,-12  -48,-17  7,0     29,0    -6,0    -30,0
跑一 19  15,-27  -15,-26  20,-33  31,-41            -30,-29  -42,-31  -53,-27  37,-5   30,-10  -32,-5  -38,-9
跑二 17  13,-24  -12,-27  18,-31  28,-42            -26,-31  -37,-36  -47,-33  6,0     -1,-4   5,-3    -4,0
起跳 20  13,-30  -15,-23  17,-37  23,-50            -29,-17  -38,-9   -46,-6   24,-14  17,-12  -24,0   -31,-2  翅张
下落 18  13,-25  -15,-28  18,-31  27,-41            -29,-33  -38,-42  -47,-45  24,-1   17,-3   -12,-7  -20,-9  翅张
落地 11  14,-19  -15,-19  19,-25  30,-32            -29,-15  -40,-9   -50,-12  26,0    17,0    -18,0   -29,0
爪起 19  9,-29   -16,-23  13,-36  17,-51            -30,-20  -41,-15  -50,-20  33,-35  14,0    -16,0   -26,0   爪长
爪   17  18,-24  -13,-25  23,-30  33,-41            -27,-26  -38,-30  -48,-27  46,-10  20,0    -20,0   -27,0   爪长
尾起 17  15,-24  -13,-26  19,-31  27,-42            -30,-34  -36,-46  -28,-56  24,0    14,0    -12,0   -22,0
尾   16  10,-23  -18,-25  14,-31  20,-44            -36,-20  -52,-13  -66,-9   16,0    8,0     -17,0   -28,0
尾收 17  12,-24  -15,-25  16,-31  23,-43            -27,-9   -4,-4    25,-3    20,0    11,0    -18,0   -26,0   尾在前
咬起 15  9,-24   -17,-21  13,-32  16,-48 张         -31,-20  -42,-17  -51,-22  20,0    11,0    -14,0   -24,0
咬   17  19,-24  -12,-25  24,-30  44,-33            -26,-29  -37,-36  -47,-36  30,0    20,0    -20,0   -28,0
吸   18  11,-27  -15,-23  14,-35  18,-50 转-0.35    -29,-18  -40,-12  -49,-16  20,0    11,0    -16,0   -25,0   翅张
喷   16  16,-23  -14,-25  21,-29  35,-36 张 转0.1   -28,-27  -40,-29  -50,-26  29,0    19,0    -18,0   -27,0
冲一 17  17,-24  -14,-26  22,-29  37,-28 转0.25     -29,-28  -42,-30  -54,-28  40,-5   34,-9   -32,-5  -38,-9
冲二 14  15,-21  -11,-25  20,-27  35,-26 转0.25     -25,-29  -37,-34  -48,-32  8,0     1,-4    6,-3    -3,0`;
function read(line: string): [string, Beast] {
  const [name, seat, ...w] = line.trim().split(/\s+/), at: P[] = []; let turn = 0; const has = new Set<string>();
  for (const q of w) if (/^-?\d+,-?\d+$/.test(q)) at.push(q.split(',').map(Number) as unknown as P); else if (q[0] === '转') turn = Number(q.slice(1)); else has.add(q);
  const [chest, hip, neck, head, t1, t2, t3, a, b, c, d] = at; return [name, { seat: Number(seat), chest, hip, neck, head, turn, tail: [t1, t2, t3], feet: [a, b, c, d], open: has.has('张'), claw: has.has('爪长'), front: has.has('尾在前'), wing: has.has('翅张') }];
}
export const BEASTS: Record<string, Beast> = Object.fromEntries(TABLE.trim().split('\n').map(read));
export type Beat = readonly [number, string];
/** By the move's own clock. */
export const RIDE_BEATS: Record<string, readonly Beat[]> = {
  atk1: [[0, '站'], [0.08, '爪起'], [0.14, '爪'], [0.2, '爪'], [0.34, '站']], atk2: [[0, '站'], [0.09, '尾起'], [0.16, '尾'], [0.21, '尾收'], [0.28, '尾收'], [0.4, '站']], atk3: [[0, '站'], [0.14, '咬起'], [0.2, '咬起'], [0.26, '咬'], [0.4, '咬'], [0.58, '站']],
  air: [[0, '落地'], [0.1, '落地'], [0.2, '站']], dragonBreath: [[0, '站'], [0.12, '吸'], [0.25, '吸'], [0.3, '喷'], [0.5, '喷'], [0.68, '站']], dragonMight: [[0, '站'], [0.1, '落地'], [0.26, '立'], [0.34, '立'], [0.42, '砸'], [0.58, '砸'], [0.76, '站']], dragonRush: [[0, '站'], [0.08, '落地'], [0.13, '冲一'], [0.5, '冲二'], [0.56, '落地'], [0.62, '落地'], [0.7, '站']],
};
/** As she comes up under him, s since 换形; where his seat is then, and as he gets off her by 后跳 (the move's clock). */
export const RISE_BEATS: readonly Beat[] = [[0.13, '站'], [0.17, '落地'], [0.24, '站']];
export const SEAT_UP: readonly P[] = [[0.06, 0], [0.1, 8], [0.14, 21], [0.17, 12], [0.22, 17]], SEAT_OFF: readonly P[] = [[0, 17], [0.05, 17], [0.12, 24], [0.24, 0]];
export const lineAt = (l: readonly P[], t: number): number => { if (t <= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (t <= l[i][0]) return l[i - 1][1] + (l[i][1] - l[i - 1][1]) * (t - l[i - 1][0]) / (l[i][0] - l[i - 1][0]); return l[l.length - 1][1]; };
const way = (a: P, b: P, q: number): P => [a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q];
/** `q` of the way from `a` to `b`; what goes by no half ways is `b`'s. */
export function between(a: Beast, b: Beast, q: number): Beast {
  if (q <= 0) return a; if (q >= 1) return b; const w = (x: P, y: P): P => way(x, y, q);
  return { ...b, seat: a.seat + (b.seat - a.seat) * q, turn: a.turn + (b.turn - a.turn) * q, chest: w(a.chest, b.chest), hip: w(a.hip, b.hip), neck: w(a.neck, b.neck), head: w(a.head, b.head), tail: [0, 1, 2].map((i) => w(a.tail[i], b.tail[i])) as unknown as Beast['tail'], feet: [0, 1, 2, 3].map((i) => w(a.feet[i], b.feet[i])) as unknown as Beast['feet'] };
}
export function beatAt(list: readonly Beat[], t: number): Beast {
  if (t <= list[0][0]) return BEASTS[list[0][1]]; for (let i = 1; i < list.length; i++) if (t <= list[i][0]) { const [a, p] = list[i - 1], [b, q] = list[i]; return between(BEASTS[p], BEASTS[q], (t - a) / (b - a)); } return BEASTS[list[list.length - 1][1]];
}
/** To and fro between two strides, `u` rounds on; the feet that swing forward are lifted by `lift` in the middle of it. */
export function stride(one: string, two: string, u: number, lift = 0): Beast {
  const r = ((u % 1) + 1) % 1, back = r >= 0.5, q = (r % 0.5) * 2, a = BEASTS[back ? two : one], b = BEASTS[back ? one : two], n = between(a, b, q); if (!lift) return n;
  return { ...n, feet: n.feet.map(([x, y], i): P => [x, b.feet[i][0] > a.feet[i][0] ? y - lift * Math.sin(Math.PI * q) : y]) as unknown as Beast['feet'] };
}
