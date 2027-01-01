// The 骑士's three masters in the 训练场 (BACKLOG 326, docs/ART.md 罗兰, 古斯塔夫, 雷纳德、维克多在训练场), like the other twelve (render/train.ts, gunMasters.ts, mageMasters.ts, knifeMasters.ts): foot at x, y, facing right.
// 雷纳德 and 维克多 are the bosses' own pictures, at rest. Behind 罗兰 his old dragon lies on the wall, which has given way under him: now and then he sneezes and the lamp next to him goes out. 火花 sits on his head until
// somebody is given her. None of them wears the hero's starlight white-gold.
import { ROOM } from '../logic/consts';
import { game } from '../logic/state';
import { clamp } from '../logic/util';
import { petAtHome } from '../logic/trainKnight';
import type { Mon } from '../logic/types';
import { hull, poly } from './bossFigure';
import { bitmap, figure, INK_LINE, limb, WARM_LINE, type Ramp } from './figure';
import { ell, g, px } from './gfx';
import { petAt } from './pet';
import { drawReynard } from './reynard';
import { drawVictor } from './victor';

const now = (): number => (game.frozen ? 0 : game.atime), INK = '#1a1014';
const speaks = (who: string): boolean => { const e = game.talk[0]?.ent as Mon | undefined; return !!e && e.prop?.who === who; };
/** They stand as the bosses do, unhurt, with nobody to fight. */
const resting = (bid: string): Mon => ({ kind: 'boss', bid, state: 'idle', phase: 1, st: 0, hp: 1, maxHp: 1, dead: false, shade: false, face: 1, vx: 0, vz: 0, z: 0, anim: 0 }) as unknown as Mon;
const LORD = resting('reynard'), JUDGE = resting('victor');
/** Somebody has come up to him: he nods, twice. */
let seenAt = -99, seen = false;
function reynard(x: number, y: number): void {
  const near = game.train?.near === 'reynard'; if (near && !seen) seenAt = game.atime; seen = near; const t = game.atime - seenAt;
  LORD.anim = now(); g.save(); g.translate(x, y); drawReynard(LORD, t >= 0 && t < 1 && t % 0.5 < 0.28 ? 2 : 0); g.restore();
}
const IRON: Ramp = ['#6a6e7a', '#3f424e', '#22242d'];
/** The box he has brought for whoever will be his: a smaller one, its lid up, nothing in it. */
function smallBox(): void {
  limb(13, -12, 9, -20, 3, 3, IRON); px(13, -12, 15, 12, IRON[1]); px(13, -12, 2, 12, IRON[0]); px(25, -12, 3, 12, IRON[2]); px(15, -11, 10, 3, '#0e0c14'); px(12, -1, 17, 1, IRON[0]); px(18, -7, 4, 4, '#8a6a2a'); px(18, -7, 4, 1, '#c9a24a'); px(20, -5, 1, 2, INK); limb(28, -3, 33, -1, 1, 1, IRON);
}
function victor(x: number, y: number): void { JUDGE.anim = now(); g.save(); g.translate(x, y); drawVictor(JUDGE, true); figure(BOX, smallBox, INK_LINE); g.restore(); }

/** 罗兰: red bronze, charred leather, white hair; a little dragon red for the lining. */
const BRONZE: Ramp = ['#c98a5e', '#94503a', '#532c22'], BURNT: Ramp = ['#4a3a34', '#2c221f', '#181210'], HAIR: Ramp = ['#f0ece2', '#c4beb4', '#8a8480'], LINING: Ramp = ['#c8322a', '#8a2028', '#561420'], HIDE: Ramp = ['#7a563a', '#543a28', '#33231a'], SKIN: Ramp = ['#d8a07a', '#b07a58', '#7a503c'], PAIL: Ramp = ['#9a7044', '#6b4a2e', '#40301e'], BAND = '#7c7f8c', JERKY = '#a4442e';
function rolandBody(): void {
  const t = now(), b = Math.round(Math.sin(t * 1.4) * 0.6), up = speaks('roland') ? -1 : 0, feed = !up && t % 8 > 6.6;
  // the short cloak's lining behind, the legs in old greaves
  for (let i = 0; i < 24; i++) { const s = Math.round(Math.sin(t * 1.3 + i * 0.12) * (i / 14)); px(-9 - Math.round(i * 0.16) + s, -30 + i + (i < 10 ? b : 0), 8, 1, LINING[i % 5 === 4 ? 2 : 1]); px(-9 - Math.round(i * 0.16) + s, -30 + i + (i < 10 ? b : 0), 1, 1, BURNT[1]); }
  limb(-3, -15, -4, -3, 6, 5, HIDE); limb(3, -15, 5, -3, 6, 5, HIDE); for (const x of [-7, 2]) { px(x, -9, 6, 6, BRONZE[1]); px(x, -9, 6, 1, BRONZE[0]); px(x + 5, -8, 1, 5, BRONZE[2]); } px(-7, -3, 7, 3, BURNT[1]); px(2, -3, 8, 3, BURNT[1]);
  // the scale coat to the thighs, row over row
  for (let i = 0; i < 21; i++) { const w = i < 12 ? 7 : 6.5 + (i - 11) * 0.3, y = -33 + i + (i < 12 ? b : 0), x0 = Math.round(-w), n = Math.round(w * 2); px(x0, y, n, 1, BRONZE[1]); px(x0, y, 2, 1, BRONZE[0]); px(x0 + n - 3, y, 3, 1, BRONZE[2]); if (i % 3 === 2) for (let x = x0 + 1 + (i % 2) * 2; x < x0 + n - 1; x += 4) { px(x, y, 2, 1, BRONZE[2]); px(x, y - 1, 1, 1, BRONZE[0]); } }
  px(-7, -21, 14, 2, HIDE[2]); px(0, -22, 4, 4, '#b08d57'); px(1, -21, 2, 2, HIDE[2]);
  // the pad on his shoulder, burnt black, its edge curled, claw marks in it
  bitmap(-12, -36 + b, ['..aabbbb...', '.abbbbbbb..', 'abbbbbbbbb.', 'abbcbbcbbb.', 'bbbcbbcbbbc', '.bbbcbbcbbc', '..cc.bb.cc.'], { a: '#6a5148', b: BURNT[1], c: BURNT[2] }); px(-9, -36 + b, 3, 1, '#8a4a2e');
  // the far arm, and the pail it never lets go of, strips of jerky over its rim
  limb(6, -30 + b, 9, -23 + b, 5, 4, BRONZE); limb(9, -23 + b, 12, -18 + b, 4, 3, BRONZE); px(11, -18 + b, 3, 3, SKIN[1]); limb(8, -12 + b, 12, -16 + b, 1, 1, [BAND, BAND, BAND]); limb(17, -12 + b, 13, -16 + b, 1, 1, [BAND, BAND, BAND]);
  for (const [x, h] of [[9, 3], [12, 4], [15, 2]] as const) { px(x, -12 - h + b, 2, h + 1, JERKY); px(x, -12 - h + b, 1, 1, '#d0785a'); } for (let i = 0; i < 9; i++) { const w = 9 - Math.floor(i / 4); px(8 + Math.floor(i / 8), -11 + i + b, w, 1, PAIL[1]); px(8 + Math.floor(i / 8), -11 + i + b, 2, 1, PAIL[0]); px(6 + w, -11 + i + b, 2, 1, PAIL[2]); } for (const v of [-9, -4]) px(8, v + b, 9, 1, BAND);
  // the near arm: at his side, or a strip held up over his shoulder to somebody
  if (feed) { limb(-5, -30 + b, -10, -37 + b, 5, 4, BRONZE); limb(-10, -37 + b, -9, -44 + b, 4, 3, BRONZE); px(-10, -47 + b, 3, 3, SKIN[0]); px(-9, -52 + b, 2, 5, JERKY); }
  else { limb(-6, -29 + b, -8, -22 + b, 5, 4, BRONZE); limb(-8, -22 + b, -5, -16 + b, 4, 3, BRONZE); px(-6, -16 + b, 3, 3, SKIN[1]); }
  // the head, tipped back when he talks (to the dragon): hair combed back, white, the near side singed short and brown
  const hx = up ? -1 : 0, hy = -44 + b; px(-3, -35 + b, 7, 3, BRONZE[2]); px(-3 + hx, hy + 2, 8, 9, SKIN[0]); px(-3 + hx, hy + 2, 2, 9, SKIN[1]); px(4 + hx, hy + 5 + up, 2, 3, SKIN[0]); px(hx, hy + 9, 5, 2, HAIR[1]); px(1 + hx, hy + 11, 3, 1, HAIR[2]); px(2 + hx, hy + 5 + up, 1, 2, INK); px(hx, hy + 3 + up, 4, 1, HAIR[2]); px(2 + hx, hy + 8, 3, 1, speaks('roland') && Math.floor(t * 7) % 2 ? INK : SKIN[2]);
  bitmap(-9 + hx, hy - 2, ['...aaaaaaaa..', '.aaabbbaaaaa.', 'aabbbbbbbbaa.', 'abbbbb.......', 'bbbbs........', '.bbss........', '..sks........', '..ks.........', '...k.........'], { a: HAIR[0], b: HAIR[1], s: '#8a5a3a', k: BURNT[1] }); px(-4 + hx, hy + 1, 2, 1, '#6a4630');
}
function roland(x: number, y: number): void { g.save(); g.translate(x, y); figure(HIM, rolandBody, WARM_LINE); g.restore(); }
/** He talks to the dragon, whose head is behind his left shoulder, not to you; and a moment before each sneeze he has gone one step aside. */
export function aside(face: number): [number, number] { const s = sneeze(); return [s > -0.35 && s < 2 ? Math.round(6 * clamp(Math.min((s + 0.35) / 0.25, (2 - s) / 0.3), 0, 1)) : 0, speaks('roland') ? -1 : face]; }

/** 古斯塔夫: red gone pale, half of it off and the grey hide bare, an ivory beard, a dull orange throat. */
const OLD: Ramp = ['#c07a6a', '#93504a', '#5a3038'], BARE: Ramp = ['#8f8a92', '#6a6670', '#464350'], BEARD: Ramp = ['#f0e6d0', '#cdbfa2', '#948872'], BONE: Ramp = ['#cfc0a2', '#9a8a6e', '#62543f'], GRASS = '#7f8f4a', THROAT = '#b8622c', WEB: Ramp = ['#7a4440', '#5a3034', '#3a2028'];
/** Where he lies: his middle (x), and how high off the yard's floor (the wall broken down to that under him). */
const LIES = 684, HIGH = 24;
/** A sneeze every so often: s since the last (below 0: on its way). The fire is out of him at 0, at the lamp at `REACH`, which is lit again a while after. */
const EVERY = 11, REACH = 0.3;
const sneeze = (): number => { const t = (now() + 4) % EVERY; return t > EVERY - 1 ? t - EVERY : t; };
/** How far the lamp beside him burns, 0 to 1. */
export const lampLit = (): number => { const s = sneeze(); return s < REACH ? 1 : clamp((s - 5) / 1.2, 0, 1); };
const HEAD = ['.hh.........hh............', '.hhh........hhh...........', '..hhi........hhi..........', '...hiaaaaaaaaahi..........', '..aaabbbbbbbbbbaa.........', '.aabbbbbbbbbbbbbbaa.......', '.abddddbbbbbddddbbbaaa....', '.abbbbbbbbbbkwwkbbbbbbaaa.', '.abkkkkbbbbbkwkkbbbbbbbkba', '.abbbbbbbbbbbkkbbbbbbbbbbb', '.cbbbbbbbbbbbbbbbbbbbbbbbc', '..cbbbbbbkkkkkkkkkkkkkkkc.', '..ccbbbbbbcccccccccccccc..', '...cccbbbbbbbbbbbcc.......'];
/** The eye that is open rolled up; shut for the sneeze. */
const eye = (rows: readonly string[], how: 'rolls' | 'shut' | ''): string[] => (!how ? [...rows] : rows.map((r, i) => (i < 7 || i > 9 ? r : r.slice(0, 12) + (how === 'rolls' ? ['kkkk', 'kwwk', '.kk.'] : ['bbbb', 'kkkk', 'bbbb'])[i - 7].replace(/\./g, 'b') + r.slice(16))));
function oldBody(): void {
  const t = now(), s = sneeze(), b = Math.round(Math.sin(t * 1.1) * 0.8), in_ = s < 0 ? clamp((s + 1) / 0.8, 0, 1) : 0, out = s >= 0 && s < 0.4, sway = Math.sin(t * 0.9) * 1.2;
  // the tail over the back of the wall and down its front
  limb(-36, -7, -46, -2, 9, 7, OLD); limb(-46, -2, -49, 10, 7, 5, BARE); limb(-49, 10, -45, 19 + sway, 5, 3, OLD); limb(-45, 19 + sway, -40, 20 + sway, 3, 1, OLD);
  // the body: the grey hide, then what is left of the scales, in patches
  const edge = [[-33 - b, -16, -2], [-30 - b, -26, 7], [-25, -33, 14], [-17, -39, 19], [-8, -42, 21], [1, -40, 19]] as const; hull(edge, BARE, 0, 0, 3, 0.3);
  for (let y = -31; y < 0; y += 3) for (let x = -40 + ((y + 33) % 2) * 2; x < 20; x += 4) { const k = edge.findIndex((q) => q[0] > y), q = edge[Math.max(0, k - 1)], r = edge[Math.max(1, k)], u = (y - q[0]) / (r[0] - q[0] || 1), l = q[1] + (r[1] - q[1]) * u, w = q[2] + (r[2] - q[2]) * u; if (x < l + 1 || x + 3 > w - 1 || Math.sin(x * 0.21 + y * 0.13) + Math.cos(y * 0.31 - x * 0.07) < -0.25) continue; const c = x > l + (w - l) * 0.7 ? 1 : 0; px(x, y, 3, 2, OLD[c ? 2 : 1]); px(x, y, 3, 1, OLD[c]); }
  for (const [x, y] of [[-30, -27], [-23, -31], [-8, -34], [0, -33]] as const) poly([[x - 3, y + 2 - b], [x - 1, y - 5 - b], [x + 3, y + 2 - b]], BONE[1]); // (two of the spines are gone)
  // the wing, folded, a hole in it
  poly([[4, -28 - b], [-9, -38 - b], [-40, -12], [-27, -10], [-20, -13], [-10, -9], [0, -14]], WEB[1]); for (const [x, y] of [[-40, -12], [-27, -10], [-10, -9]] as const) limb(-9, -37 - b, x, y, 2, 1, WEB); limb(4, -28 - b, -9, -38 - b, 4, 3, OLD); px(-22, -19, 4, 3, BARE[2]); px(-21, -20, 2, 5, BARE[2]); px(-10, -41 - b, 2, 4, BONE[0]);
  // his fore paws over the broken edge
  for (const x of [3, 15]) { limb(x, -7, x + 1, 4, 9, 8, OLD); for (const q of [-4, -1, 2]) { px(x + q, 6, 2, 4, BONE[0]); px(x + q + 1, 8, 1, 2, BONE[2]); } }
  // the neck, a dull glow at the throat; the head on the planks, or drawn back and thrown out
  const hx = 19 - Math.round(in_ * 5) + (out ? 4 : 0), hy = -21 - Math.round(in_ * 7) + (out ? 2 : 0); limb(12, -19, hx + 7, hy + 9, 15, 12, OLD); limb(14, -11, hx + 8, hy + 14, 4, 3, [THROAT, THROAT, '#7a3c20']);
  if (out) { px(hx + 10, hy + 12, 14, 5, '#3a1418'); px(hx + 12, hy + 13, 12, 2, '#ff8a2a'); px(hx + 8, hy + 16, 15, 2, OLD[2]); }
  bitmap(hx, hy, eye(HEAD, in_ > 0.3 || out ? 'shut' : speaks('roland') ? 'rolls' : ''), { h: BONE[0], i: BONE[2], a: OLD[0], b: OLD[1], c: OLD[2], d: BEARD[1], k: INK, w: '#e8c070' });
  for (const [x, y] of [[4, 9], [9, 5], [17, 10]] as const) px(hx + x, hy + y, 3, 1, BARE[0]);
  // the beard, down over the wall, grass in it
  const by = hy + 13 + (out ? 4 : 0); for (const [x, l, w] of [[5, 15, 4], [8, 21, 5], [12, 26, 5], [16, 20, 4], [19, 13, 3]] as const) { const k = sway * (l / 20); limb(hx + x, by - 1, hx + x + k * 0.5, by + l * 0.6, w, w - 1, BEARD); limb(hx + x + k * 0.5, by + l * 0.6, hx + x + k, by + l, w - 1, 1, BEARD); }
  for (const [x, y] of [[7, 8], [14, 14], [11, 20], [18, 7]] as const) { px(hx + x, by + y, 3, 1, GRASS); px(hx + x + 2, by + y - 1, 1, 1, GRASS); }
}
/** The wall where he has come down on it: planks snapped off and hanging this way and that. */
function broken(x: number, y: number): void {
  px(x - 41, y - 40, 74, 16, '#1b1828'); for (const [u, h, d, c] of [[-44, 33, -3, 0], [-36, 22, 2, 1], [-27, 25, -2, 2], [-18, 21, 1, 1], [-8, 24, 3, 0], [2, 20, -2, 2], [11, 24, 2, 1], [20, 21, -3, 0], [29, 27, 4, 1]] as const) { const q = ['#543c28', '#4a3524', '#3e2c20'][c]; poly([[x + u - 4, y], [x + u - 4 + d, y - h + 4], [x + u - 1 + d, y - h - 3], [x + u + 1 + d, y - h + 2], [x + u + 4 + d, y - h], [x + u + 5, y]], q); limb(x + u - 4, y, x + u - 4 + d, y - h + 4, 1, 1, ['#7c5c3c', '#7c5c3c', '#7c5c3c']); }
  limb(x - 46, y - 27, x - 20, y - 15, 4, 4, ['#8a6844', '#5e442c', '#3a2a1e']); limb(x + 36, y - 28, x + 14, y - 12, 4, 4, ['#8a6844', '#5e442c', '#3a2a1e']); px(x - 30, y - 1, 9, 2, '#543c28'); px(x + 4, y, 11, 2, '#4a3524');
}
/** What comes of a sneeze: a small ball of fire, over to the lamp, and smoke where that was. */
function puff(x: number, y: number): void {
  const s = sneeze(), a = g.globalAlpha; if (s >= 0 && s < 0.55) for (let i = 0; i < 7; i++) { const u = clamp((s - i * 0.03) / REACH, 0, 1.2), r = (2 + 4 * u) * (1 - i / 9) * (s > REACH ? Math.max(0, 1 - (s - REACH) / 0.25) : 1); if (u <= 0 || r < 1) continue; const X = Math.round(x + 46 + u * 54), Y = Math.round(y - 7 - u * 17 + Math.sin(i * 2 + s * 30) * 2); ell(X, Y, r, r, i < 2 ? '#ff8a2a' : '#c8502a'); if (i < 3) ell(X, Y, r * 0.5, r * 0.5, '#ffc266'); }
  if (s > REACH && s < 3) for (let i = 0; i < 5; i++) { const u = ((s - REACH) * 0.6 + i / 5) % 1; g.globalAlpha = a * 0.5 * (1 - u) * (1 - s / 3); px(788 - LIES + x + Math.sin(u * 6 + i) * 3, ROOM.top - 48 - u * 22, 2 + u * 3, 2 + u * 2, '#8d8496'); } g.globalAlpha = a;
}
/** Old 古斯塔夫 on the yard's wall, and 火花 on his head or on her way back to it. */
export function drawOldDragon(cam: number): void {
  const x = Math.round(LIES - cam), y = ROOM.top; broken(x, y); g.save(); g.translate(x, y - HIGH); figure(BEAST, oldBody, WARM_LINE); g.restore(); puff(x, y - HIGH);
  const q = petAtHome(); if (q) petAt(q.x - cam, q.y - q.z - (q.sits ? Math.round(7 * clamp((sneeze() + 1) / 0.8, 0, 1) * (sneeze() < 0 ? 1 : 0)) : 0), q.face, q.sits ? 'sit' : 'fly');
}

const HIM = {}, BOX = {}, BEAST = {};
export const KNIGHT_MASTERS: Record<string, (x: number, y: number) => void> = { reynard, victor, roland };
