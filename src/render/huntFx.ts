// 长弓 and 狩猎标记 seen (BACKLOG 289, docs/ART.md 刺客的技能特效: 射箭、满弓, 狩猎标记, 箭扎深; 腰带（M10）, 猎物和陷阱（M10）): an arrow on its way, the red string round the 猎物's neck and the antlers over its head, what sticks
// in it driven in; on the HUD the quiver, a small pair of antlers and the traps that lie about.
import { huntCore, isPrey, litEarly, preyNow } from '../logic/hunt';
import { bossOf } from '../logic/rooms';
import { chaseNext } from '../logic/chase';
import { spotSeen } from './bossFigure';
import { beltNow, pinnedAt } from '../logic/knives';
import { game } from '../logic/state';
import { trapsNow } from '../logic/traps';
import type { KnifeProj, Mon } from '../logic/types';
import { flush, rect } from './batch';
import { g, px } from './gfx';
import { cx, S } from './screen';
import { arrow } from './traps';

const INK = '#0b0d18', STAR = '#fff6d8', GOLD = '#ffd36b', RED = '#e0423a', RED_DK = '#96222a', LEAF = '#86a35c', WOOD = '#9a7044', STEEL = '#b9c0cc';

/** An arrow flat along its row; a 满弓's with rings of air behind it, a 标记箭's trailing its red string. */
export function drawShot(p: KnifeProj, cam: number): void {
  const x = Math.round(p.x - cam), y = Math.round(p.y - p.z), f = p.face, big = !p.h.light && p.src !== 'brand'; g.save(); g.translate(x, y); g.scale(f, 1);
  g.globalAlpha = 0.5; px(-34, 0, 20, 1, STAR); if (big) { px(-46, -1, 30, 3, GOLD); } g.globalAlpha = 1;
  if (big) for (const [i, r] of [[0, 7], [1, 5]] as const) { const u = -15 - i * 11; g.globalAlpha = 0.7 - i * 0.25; px(u, -r, 1, 2 * r + 1, STAR); px(u - 1, -r + 2, 1, 2 * r - 3, STAR); g.globalAlpha = 1; }
  if (p.src === 'brand') { let v = 0; for (let i = 0; i < 26; i++) { const w = Math.round(Math.sin(p.t * 40 - i * 0.5) * Math.min(3, i * 0.18)); px(-12 - i, w - 1, 1, 3, INK); px(-12 - i, w, 1, 1 + Math.abs(w - v), i % 5 ? RED : RED_DK); v = w; } }
  arrow(big ? 15 : 13); g.restore();
}

/** The antlers, 13 × 8, row by row. */
const HORN = ['#..#.....#..#', '#..#.....#..#', '##.##...##.##', '.####...####.', '..###...###..', '....##.##....', '.....###.....', '.....###.....'];
function horns(x: number, y: number, col: string): void { for (const o of [1, 0]) HORN.forEach((r, v) => { for (let u = 0; u < 13; u++) if (r[u] === '#') rect(o ? INK : col, x + u - o, y + v - o, 1 + 2 * o, 1 + 2 * o); }); flush(g); }
/** Over the 猎物: the string round its neck, its two ends flying behind it; the antlers over its head, over the icons if there are any (they drop in as it is marked). */
export function drawPrey(e: Mon, sx: number, sy: number): void {
  if (!isPrey(e) || e.dead) return; const t = preyNow()!.t, low = e.state === 'down', y = Math.round(sy - (low ? 12 : e.h * (e.h > 55 ? 0.78 : 0.68))), w = Math.min(6, Math.max(4, Math.round(e.w * 0.17))), f = e.face, wind = Math.min(1, Math.abs(e.vx) / 80);
  const end = (n: number, i: number): [number, number] => [Math.round(sx - f * (w + i)), y + 1 + n * 3 + Math.round(i * (0.75 + 0.25 * n - 0.7 * wind) + Math.sin(game.atime * 7 - i * 0.6 + n * 2) * (0.6 + i * 0.12))];
  if (!low) {
    const X = Math.round(sx), dip = (i: number): number => Math.round(2 * (1 - (i / w) ** 2)); for (let i = -w; i <= w; i++) rect(INK, X + i - 1, y + dip(i) - 1, 3, 3); for (let i = -w; i <= w; i++) rect(i % 4 === 0 ? RED_DK : RED, X + i, y + dip(i), 1, 1); rect(RED, X - f * w - 1, y - 1, 2, 3); // slack about the neck, a knot at the back
    const ends = chaseNext()?.m === e ? [] : [[0, 13], [1, 9]] as const; // (pulled taut towards the next trap instead: chase.ts, BACKLOG 305c)
    for (const [n, len] of ends) for (let i = 0; i < len; i++) { const [x, v] = end(n, i); rect(INK, x - 1, v - 1, 3, 3); }
    for (const [n, len] of ends) for (let i = 0; i < len; i++) { const [x, v] = end(n, i); rect(i % 4 === 3 ? RED_DK : RED, x, v, 1, 1); }
    flush(g);
  }
  if (litEarly(e)) { // a small ring closing on the lit spot: now, before it begins (it does not flash, as one that has begun does)
    const [u, v] = bossOf(e).weak, [p, q] = spotSeen(e) ?? [sx + f * u, sy - v], X = Math.round(p), Y = Math.round(q), r = 7 + 14 * Math.min(1, e.cd / huntCore()!.early); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2, U = Math.round(X + Math.cos(a) * r) - 1, V = Math.round(Y + Math.sin(a) * r) - 1; rect(INK, U - 1, V - 1, 4, 4); rect(i % 3 ? GOLD : STAR, U, V, 2, 2); } flush(g);
  }
  const over = (e.fx && Object.keys(e.fx).length) || (e.stare?.left ?? 0) > 0 ? 34 : 20, drop = t < 0.14 ? (1 - t / 0.14) * 12 : 0; horns(Math.round(sx) - 6, Math.round(sy - (low ? 14 : e.h) - over - drop + Math.sin(game.atime * 3)), t < 0.2 && Math.floor(t * 30) % 2 ? STAR : LEAF);
}
/** How long the arrows are seen going in, s; from when on: the white of the blow is over by then. */
const DEEP = 0.42, WHITE = 0.07;
/** Over everybody it was done to: the arrows once more, sunk in and their feathers shaking, short rays of star gold out of each. */
export function drawPinned(e: Mon, sx: number, sy: number): void {
  const p = pinnedAt(e), u = p ? (game.atime - p.at - WHITE) / DEEP : 2; if (!p || u < 0 || u > 1) return; const n = Math.min(8, p.shot.length);
  for (let i = 0; i < n; i++) {
    const x = Math.round(sx + Math.sin(i * 2.4) * e.w * 0.34), y = Math.round(sy - e.h * (0.3 + 0.5 * ((i * 0.37) % 1))), in_ = Math.min(1, u * 4);
    g.save(); g.translate(x, y); g.rotate(Math.PI / 2 - 0.5 * e.face + Math.sin(game.atime * 90 + i) * 0.12 * (1 - u)); g.globalAlpha = 1 - u * u; g.translate(3 * in_, 0); arrow(Math.round(12 - 5 * in_)); g.restore();
    const r = 4 + 12 * u; g.globalAlpha = (1 - u) * 0.95; for (let k = 0; k < 6; k++) { const a = (k / 6) * Math.PI * 2 + i, X = Math.round(x + Math.cos(a) * r), Y = Math.round(y + Math.sin(a) * r); rect(INK, X - 1, Y - 1, 4, 4); rect(k % 2 ? GOLD : STAR, X, Y, 2, 2); } flush(g); g.globalAlpha = 1;
  }
}

/** The quiver on the HUD (docs/ART.md 腰带: a 猎人's): a feather for each arrow he has, a dark stub for one that is out (gold where it sticks in somebody), the next one back growing out of it. (`x`, `y`): as drawBeltHud. */
export function drawQuiverHud(x: number, y: number): { left: number; n: number; stuck: number } | null {
  const b = huntCore() ? beltNow() : null; if (!b) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(u * S, v * S, w * S, h * S); };
  const X = x - 1.5, w = b.n * 1.75 + 1.4; r(X - 0.5, y - 0.2, w + 1, 5.4, INK); r(X, y + 0.3, w, 4.4, WOOD); r(X, y + 0.3, w, 0.9, '#c79a64'); r(X, y + 3.4, w, 1.3, '#5a3a22');
  for (let i = 0; i < b.n; i++) {
    const u = X + 0.8 + i * 1.75, out = i >= b.left, k = !out ? 1 : i === b.left ? b.next : 0; if (out && i - b.left < b.own) r(u, y + 1.6, 1.1, 1.1, GOLD);
    if (k <= 0) continue; const h = 6 * k; cx.globalAlpha = out ? 0.55 : 1; r(u - 0.25, y - h - 0.6, 1.7, h + 0.8, INK); r(u, y - h - 0.2, 1.1, h + 0.4, RED); r(u + 0.4, y - h - 0.2, 0.35, h + 0.4, STAR); cx.globalAlpha = 1;
  }
  return { left: b.left, n: b.n, stuck: b.stuck };
}
/** A 捕兽夹 lying open, from above: two toothed bows, the plate between. */
const JAWS = ['..#####..', '.#t.t.t#.', '#.......#', '#..ggg..#', '#.......#', '.#t.t.t#.', '..#####..'];
/** A 爆炸陷阱, from the side (BACKLOG 296). */
const POT = ['...###...', '..#####..', '.rrrrrrr.', '.ccccccc.', 'ccccccccc', 'ccccccccc', '.ccccccc.'], GLYPH: Record<string, string> = { '#': STEEL, g: GOLD, t: STAR, r: RED, c: '#b5663a' };
/** The antlers (lit while there is a 猎物) and a small one of its kind for each trap on the floor, six at the most; one about to go blinks. (`x`, `y`): the left upper corner. `end`: where they stop. */
export function drawPreyHud(x: number, y: number): { prey: boolean; traps: number; shown: number; end: number } | null {
  if (!huntCore()) return null; const r = (u: number, v: number, w: number, h: number, c: string): void => rect(c, u * S, v * S, w * S, h * S) /* (a fill a colour: the canvas budget, BACKLOG 302) */, prey = !!preyNow(), k = 0.75;
  for (const o of [0.6, 0]) HORN.forEach((row, v) => { for (let u = 0; u < 13; u++) if (row[u] === '#') r(x + u * k - o, y + 1 + v * k - o, k + 2 * o, k + 2 * o, o ? INK : prey ? LEAF : '#7a86b0'); });
  const all = trapsNow().filter((q) => !q.bit), n = Math.min(6, all.length); let u = x + 12;
  for (let i = 0; i < n; i++) { const q = all[i]; if (!(q.S.time - q.t < 4 && Math.floor(game.atime * 5) % 2)) { for (const o of [0.5, 0]) (q.S.blast ? POT : JAWS).forEach((row, v) => { for (let c = 0; c < 9; c++) if (row[c] !== '.') r(u + c * 0.85 - o, y + 1.2 + v * 0.85 - o, 0.85 + 2 * o, 0.85 + 2 * o, o ? INK : GLYPH[row[c]]); }); } u += 8.6; }
  flush(cx); return { prey, traps: all.length, shown: n, end: u };
}
