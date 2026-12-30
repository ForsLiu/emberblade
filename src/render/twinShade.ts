// 影缚 and 影葬 (BACKLOG 297, docs/ART.md 刺客的技能特效, 动作卡：影舞者): his shadow up at the other end, doing as he does the other way round, a faint indigo band from his feet to its; the light gone, himself no more
// than a shape and two eyes, and wave after wave a shadow up at every back, fine lines out through the chests; then his lamp again. The rules: logic/twinShade.ts; his shadow itself: shadeArts.ts.
import { game, W } from '../logic/state';
import { VH, VW } from '../logic/consts';
import { clamp } from '../logic/util';
import { burialAt, burialNow, twinNow, twinSeen } from '../logic/twinShade';
import type { Hero, Mon } from '../logic/types';
import { g, px } from './gfx';
import { drawStabs, HEAD_LINK, links, sheet, up } from './shadeArts';
import { RAVEN, RIM } from './ravenOutfit';
import { SCARF } from './heroBody';
import { cx } from './screen';

const NIGHT = '#0b0d18', BAND = '#535f96', STAR = '#fff6d8', LAMP = '#ffb347';
/** What he does that it does not: getting out of the way, changing places. */
const APART: ReadonlySet<string> = new Set(['back', 'roll', 'imprint']);
/** Up out of the floor, down into it, s. */
const RISE = 0.3, SINK = 0.35;

/** On the floor, under every warning: the band between their feet. */
export function drawTwinBand(cam: number): void {
  const h = W.hero, T = twinNow(); if (!h || !T || h.dead) return; const x0 = h.x - cam, x1 = T.x - cam, a = clamp((game.atime - T.born) / RISE, 0, 1) * clamp(1.4 - Math.abs(x1 - x0) / 400, 0.4, 1); if (Math.abs(x1 - x0) < 4) return;
  g.fillStyle = BAND; for (const [w, k] of [[3, 0.3], [1, 0.4]]) { g.globalAlpha = a * k; g.beginPath(); g.moveTo(x0, h.y - w); g.lineTo(x1, T.y - w); g.lineTo(x1, T.y + w); g.lineTo(x0, h.y + w); g.fill(); } g.globalAlpha = 1;
}
/** Its row among everybody. */
export const twinRow = (): number | null => { const T = twinNow(); return T ? Math.max(T.y, ...on(T).map((e) => e.y + 0.1)) : twinSeen().gone?.y ?? null; };
/** Those it stands in, at the end of a room (elsewhere it is beside them): it is before them then, see-through (BACKLOG 305). */
const on = (T: { x: number; y: number }): Mon[] => W.ents.filter((e) => !e.dead && e.kind !== 'prop' && Math.abs(e.x - T.x) < e.w / 2 && Math.abs(e.y - T.y) < 14);
export function drawTwin(cam: number): void {
  const h = W.hero, T = twinNow(), t = game.atime; if (!h) return;
  if (!T) { const o = twinSeen().gone, k = o ? (t - o.at) / SINK : 1; if (o && k >= 0 && k < 1) { g.globalAlpha = 1 - k * 0.5; up(sheet('twin', h, { state: 'idle' }), o.x - cam, o.y, o.face, 1 + 0.4 * k, 1 - k); g.globalAlpha = 1; } return; }
  if (t < T.born) return; const u = clamp((t - T.born) / RISE, 0, 1), as = h.state === 'move' && h.mkey && !APART.has(h.mkey) ? h : null, c = sheet('twin', h, as ? { state: 'move', move: as.move, mkey: as.mkey, mt: as.mt, cast: as.cast } : ['walk', 'run', 'jump'].includes(h.state) ? { state: h.state, vx: Math.abs(h.vx), vz: h.vz, anim: Math.floor(h.anim * 12) / 12 } : { state: 'idle' }), X = T.x - cam, z = as || h.state === 'jump' ? h.z : 0; /* (up with him from the leap on: no jump as he strikes up there) */
  g.globalAlpha = 0.5; for (let i = -1; i < 2; i++) px(X - 13 + Math.abs(i) * 4, T.y + i, 26 - Math.abs(i) * 8, 1, '#141a34'); g.globalAlpha = 1;
  // on its way from one side to the other it is a sheet turned edge on
  g.globalAlpha = T.walk >= 1 && on(T).length ? 0.7 : 1; up(c, X, T.y - z, T.face, T.walk < 1 ? Math.max(0.15, Math.abs(Math.cos(T.walk * Math.PI))) : 1, 0.15 + 0.85 * u, as ? 0 : Math.sin(t * 2.2) * 0.8); g.globalAlpha = 1;
}
/** Its own chain on whom he has hooked, the stab after a 完美格挡, the waves. */
export function drawTwinFx(cam: number): void {
  const h = W.hero, T = twinNow(), { hook, stabs } = twinSeen(), t = game.atime; if (!h) return;
  if (T && hook && !hook.m.remove && t - hook.at >= 0 && t - hook.at < 0.18) links({ x: T.x + T.face * 14, y: T.y - 23 }, { x: hook.m.x, y: hook.m.y - hook.m.z - HEAD_LINK }, 2, cam);
  if (!stabs) return; const k = (t - stabs.at) / 0.2; drawStabs(stabs.on, h, t - stabs.at, cam); if (k < 0 || k >= 1) return;
  g.globalAlpha = 1 - k; stabs.on.forEach((q, i) => { const z = q.m.y - q.m.z - q.m.h * 0.5; for (let j = 0; j < 3; j++) { const l = 12 + ((i * 5 + j * 7) % 9), x = q.m.x - cam + q.face * (4 + 26 * k + j * 3); px(q.face > 0 ? x : x - l, z - 9 + j * 8 + ((i + j) % 3), l, 1, j === 1 ? STAR : RIM); } }); g.globalAlpha = 1;
}

/** How dark it is, 0 to 1. */
export function gloom(): number {
  const q = burialNow(), h = W.hero; if (!q || !h) return 0; if (q.t < 0) return clamp((h.mt - 0.1) / 0.12, 0, 1); return clamp((burialAt(q.R, q.n - 1) + q.R.linger - q.t) / 0.25, 0, 1);
}
/** The place two shades darker, under every warning. */
export function drawBurialDark(): void { const k = gloom(); if (!k) return; g.globalAlpha = 0.68 * k; g.fillStyle = NIGHT; g.fillRect(0, -12, VW, VH + 24); g.globalAlpha = 1; }
/** Over himself: a shape in the dark with two eyes; as it ends his lamp at his belt first of all. */
export function drawBurialHero(cam: number): void {
  const k = gloom(), h = W.hero, q = burialNow(); if (!k || !h || !q || h.dead) return; const on: Partial<Hero> = h.state === 'move' ? { state: 'move', move: h.move, mkey: h.mkey, mt: h.mt, cast: h.cast } : { state: 'idle' }, x = Math.round(h.x - cam), y = Math.round(h.y - h.z);
  if (h.mkey === 'twinShade') { g.globalAlpha = 0.85 * k; up(sheet('dark', h, on), x, y, h.face, 1, 1); g.globalAlpha = k; for (const d of [2, 6]) px(x + h.face * d - (h.face < 0 ? 1 : 0), y - 35, 2, 1, STAR); g.globalAlpha = 1; }
  if (q.t >= 0 && k < 1) { const r = 10 + 40 * (1 - k); g.globalAlpha = 0.35 * k; g.fillStyle = LAMP; g.beginPath(); g.ellipse(x, y - 15, r, r * 0.7, 0, 0, Math.PI * 2); g.fill(); g.globalAlpha = 1; px(x - h.face * 6 - 1, y - 16, 3, 4, LAMP); }
}

/** The icon of the 觉醒 on the HUD (docs/ART.md 影缚的觉醒图标), 9×9 about (`x`, `y`): two of him back to back, the left one the shadow. */
export function twinIcon(x: number, y: number, u: number): void {
  const box = (l: number, t: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(x + (l - 4.5) * u, y + (t - 4.5) * u, w * u, h * u); };
  box(-1, -1, 11, 11, NIGHT); for (const [l, c] of [[0, '#5d6cb0'], [5, RAVEN]] as const) { box(l + 1, 0, 2, 2, c); box(l, 2, 4, 1, SCARF[0]); box(l, 3, 4, 3, c); box(l, 6, 1, 3, c); box(l + 3, 6, 1, 3, c); } box(3, 4, 1, 1, RIM);
}
