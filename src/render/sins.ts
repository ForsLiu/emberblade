// 罪状 and 罪匣 seen (BACKLOG 322, docs/ART.md 骑士的技能特效（M11）: 罪状, 抽长夜; 罪匣（M11，惩戒骑士）): five small locks over whoever has something against them, each shut and in its own colour once that
// is; a thread of ink out of whoever 惩戒 has struck, thicker the more there was, into the box on his back; the small box on the HUD, its ink rising.
import { flyLift } from '../logic/fx';
import { boxNow, sinAge, SINS, WISP, wispsNow, type Sin } from '../logic/sins';
import { doomedNow, leastBox } from '../logic/sentence'; import { nightNow } from '../logic/night'; import { echoOn, ironClad } from '../logic/judgeGear';
import { game, W } from '../logic/state';
import type { Mon } from '../logic/types';
import { countSins } from '../logic/sins';
import { rect } from './batch';
import { frame, g, px } from './gfx';
import { AIL_COL } from './numLook';
import { cx, S } from './screen';

const INK = '#14101c', NIGHT = '#0b0d18', NIGHT_LT = '#7f8cc0', CYAN = '#5fd0e0', IRON = '#7d92c4', OPEN = '#8189a6', INSIDE = '#171a2c', FULL_LT = '#c9d6f4';
/** 禁锢 in the blue of his chains; 灼罪 in the lamps' orange; the rest as their icons. */
export const SIN_COL: Record<Sin, string> = { feeble: AIL_COL.feeble, break: AIL_COL.break, bind: IRON, burn: AIL_COL.burn, fear: AIL_COL.fear };
/** 判罪 (BACKLOG 339): s from one lock's jolt to the next. */
const JOLT = 0.045;
/** From one lock to the next, px; how wide all five are. */
const STEP = 6; export const LOCKS = STEP * SINS.length - 1;
const SHUT = ['.###.', '.#.#.', '#####', '##.##', '#####'], AJAR = ['###..', '#....', '.###.', '.#.#.', '.###.'];
/** The five at (`x`, `y`), the left upper corner of the first; one just shut drops into place. */
export function drawLocks5(e: Mon, x: number, y: number): void {
  const D = doomedNow(), jolt = D ? (game.atime - D.at) / 0.1 : 1, all = jolt >= 0 && jolt < 1; if (all) y -= Math.round(3 * (1 - jolt)); // 末日审判 (BACKLOG 336): every lock at once
  const E = echoOn(e), iron = ironClad(); let nth = 0; // 判罪 (BACKLOG 339): one shut lock after another, a short stroke of light across each; 铁律 3 件: a rim of iron under each
  SINS.forEach((s, i) => {
    const t = sinAge(e, s), on = t < Infinity, hit = on && E ? game.atime - E.at - nth * JOLT : -1, u = x + i * STEP, v = y + (hit >= 0 && hit < JOLT ? 1 : 0) - (on && t < 0.14 ? Math.round(3 * (1 - t / 0.14)) : 0);
    if (on) { rect(INK, u - 1, v + 1, 7, 5); rect(INK, u, v - 1, 5, 2); } else rect(INK, u, v + 1, 5, 5); const c = on ? (all ? '#fff6d8' : t < 0.08 ? '#efe3c8' : SIN_COL[s]) : OPEN; if (on && iron) { rect(INK, u - 1, v + 5, 7, 2); rect('#c3cde6', u, v + 5, 5, 1); rect('#c3cde6', u - 1, v + 2, 1, 3); rect('#c3cde6', u + 5, v + 2, 1, 3); } if (on && E) { const d = game.atime - E.at - nth++ * JOLT; if (d >= 0 && d < JOLT * 2) { rect('#fff6d8', u - 2, v + 2, 9, 1); rect(IRON, u - 3, v + 3, 11, 1); } } (on ? SHUT : AJAR).forEach((row, r) => { for (let k = 0; k < 5; k++) if (row[k] === '#') rect(c, u + k, v + r, 1, 1); });
  });
}
/** One small lock by itself, shut (one on its way, BACKLOG 336). */
export function lockAt(x: number, y: number, col: string): void { rect(INK, x - 1, y + 1, 7, 5); rect(INK, x, y - 1, 5, 2); SHUT.forEach((row, r) => { for (let k = 0; k < 5; k++) if (row[k] === '#') rect(col, x + k, y + r, 1, 1); }); }
/** One speck in their place, where too many have something against them. */
export function drawSpeck(x: number, y: number): void { rect(INK, x - 2, y, 5, 5); rect(IRON, x - 1, y + 1, 3, 3); }
/** The nearest `FULL` have all five drawn, and a boss always. */
const FULL = 5, near = { n: -1, on: new Set<Mon>() };
export function locksFull(e: Mon): boolean {
  const h = W.hero; if (!h || e.kind === 'boss') return true;
  if (near.n !== frame.n) { near.n = frame.n; near.on = new Set(W.ents.filter((m) => !m.dead && m.kind !== 'boss' && countSins(m) > 0).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x)).slice(0, FULL)); } return near.on.has(e);
}

/** The threads of 长夜, over everybody: a ragged line of soot, pale at its edge or it is lost in the dark rooms, that bends up and runs in at the box; only its very end, at the slit, is cold. */
export function drawWisps(cam: number): void {
  const h = W.hero; if (!h) return;
  for (const q of wispsNow()) {
    const t = (game.atime - q.at) / WISP; if (t < 0 || t >= 1) continue; const x1 = h.x - h.face * 10, y1 = h.y - h.z - flyLift(h as unknown as Mon) - 26, up = 16 + 5 * q.n, len = 0.42, n = 20, big = 2 + q.n;
    const at = (u: number): [number, number] => [q.x + (x1 - q.x) * u - cam + Math.sin(u * 9 + q.at * 7) * 2 * (1 - u), q.y + (y1 - q.y) * u - up * 4 * u * (1 - u)];
    const head = Math.min(1, t * (1 + len)), e = (u: number): number => u * u * (3 - 2 * u);
    for (const [c, more] of [[NIGHT_LT, 2], [NIGHT, 0]] as const) { g.globalAlpha = more ? 0.5 : 1; for (let i = n; i >= 0; i--) { const u = head - (i / n) * len + (t > 0.7 ? (t - 0.7) * 1.2 : 0); if (u < 0 || u > 1) continue; const [x, y] = at(e(u)), w = Math.max(1, Math.round(big * (1 - (i / n) * 0.75) * (1 - u * 0.45))) + more, o = Math.round(Math.sin(i * 2.3 + q.at * 11) * (1 + i * 0.15)); px(Math.round(x - w / 2), Math.round(y - w / 2) + o, w, w, c); } }
    if (head > 0.9) { px(Math.round(x1 - cam) - 2, Math.round(y1) - 6, 4, 12, CYAN); px(Math.round(x1 - cam) - 5, Math.round(y1) - 1, 10, 2, CYAN); } // drawn in at the slit
  }
  g.globalAlpha = 1;
}

/** The small box on the HUD, its left upper corner at (`x`, `y`), 11 by 13 logical px; full, its lid hops and points of blue go round it; the 夜罚者's (BACKLOG 323) has its lid flung back and runs out at the foot, `left` s yet. Null: no 惩戒骑士. */
export function drawBoxHud(x: number, y: number): { v: number; full: boolean; end: number; left: number | null } | null {
  const q0 = boxNow(), f = nightNow(), out = !!f?.on; if (!q0) return null; const q = { ...q0, full: q0.full || q0.v >= (leastBox() ?? Infinity) }; /* enough for 化身 (宣判, BACKLOG 336) */ const r = (u: number, v: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect((x + u) * S, (y + v) * S, w * S, h * S); };
  const t = game.atime, hop = out ? 0 : q.full ? Math.max(0, Math.sin(t * 9)) * 1.3 : q.sinceGain < 0.12 ? 0.6 : 0, k = Math.min(1, q.v / q.max), deep = 8 * k;
  r(-0.6, 2.4, 12.2, 11.2, INK); r(0, 3, 11, 10, '#3a3f52'); r(1, 4, 9, 8, INSIDE); // the iron of it, and through its front what is inside
  if (k > 0) { r(1, 12 - deep, 9, deep, q.full ? '#93a8dc' : IRON); r(1, 12 - deep, 9, 0.8, FULL_LT); } for (const u of [1.6, 5, 8.4]) r(u, 3, 1, 10, '#565d74'); r(0, 7.4, 11, 0.8, '#565d74');
  if (out) { // the lid flung back; it drips from its foot
    r(8.6, -3.4, 3.6, 6.4, INK); r(9.2, -2.8, 2.4, 5.2, '#6c7387'); r(9.2, -2.8, 0.7, 5.2, '#aab2c8'); for (let i = 0; i < 3; i++) { const p = (t * 1.6 + i * 0.37) % 1; r(1.6 + i * 3.2, 13 + p * 4, 1, 1.6 * (1 - p), IRON); } return { v: q.v, full: false, end: x + 12, left: Math.ceil(f!.left) };
  }
  r(-0.9, -0.3 - hop, 12.8, 3.6, INK); r(-0.3, 0.3 - hop, 11.6, 2.4, '#6c7387'); r(-0.3, 0.3 - hop, 11.6, 0.7, '#aab2c8'); r(4.6, 1.4 - hop, 1.8, 2, '#8a2436'); // the lid, a seal of wax on it
  if (q.full) { for (let i = 0; i < 8; i++) { const a = t * 2.2 + (i * Math.PI) / 4; r(5.5 + Math.cos(a) * 8.4 - 0.5, 6.5 + Math.sin(a) * 8.6 - 0.5, 1.1, 1.1, i % 2 ? IRON : '#b8c6e6'); } }
  return { v: q.v, full: q.full, end: x + 12, left: null };
}
