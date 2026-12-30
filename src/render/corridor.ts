// What 时空回廊 and 终焉时刻 look like (BACKLOG 265, docs/ART.md 时空回廊的三个自己, 终焉时刻; the rules: logic/corridor.ts, logic/still.ts): three of himself behind him, one paler than the
// other, in brass, not the ivory of those who wait on the spot, each doing what the one before him did a moment ago; then the colour going out of the world toward his feet, and back out from them. Only the background and the floor
// lose it, under every warning; who stands still is in the one colour of 时停. No random number is asked for.
import { game, W } from '../logic/state';
import { VH, VW } from '../logic/consts';
import { clamp } from '../logic/util';
import { corridorNow, RING, ringsNow } from '../logic/corridor';
import { hangs, stands, stillNow, stillSeen } from '../logic/still';
import { skillSpec } from '../logic/branch';
import type { Actor, Hero, Proj } from '../logic/types';
import { g, px, setShades, shadesNow } from './gfx';
import { drawHero } from './heroSprite';
import { pastsNow } from '../logic/past';
import { brassHero, STILLED } from './pastFx';
import { cx } from './screen';

const IVORY = '#efe3c8', BRASS = '#c9a24a', BRASS_DK = '#7a5c2a', TIME = '#9b6bff', TIME_LT = '#cdb5ff', INK = '#141a33', INK_LINE = '#10142a';

// ---- the three behind him
/** So near one who waits for his turn (px) they all but go out: two of him on one spot would be one heap. */
const NEAR = 24;
/** From the nearest: how far behind him, how much of him is seen (more of him while the world stands still: he does not), how long ago he did what this one does now. */
const SELVES = [{ off: 22, a: 0.6, still: 0.85, lag: 0.08 }, { off: 42, a: 0.45, still: 0.7, lag: 0.16 }, { off: 62, a: 0.35, still: 0.55, lag: 0.24 }] as const;
/** They come out from this moment of the opening on, one after another, each within `COME` s; how long the last ones fall to scraps, a turn takes. */
const FROM = 0.1, NEXT = 0.08, COME = 0.15, GO = 0.35, TURN = 0.15;
type Pose = Pick<Hero, 'state' | 'st' | 'move' | 'mkey' | 'mt' | 'anim' | 'face' | 'z' | 'vx' | 'vy' | 'vz' | 'cast' | 'stun'>;
const poseOf = ({ state, st, move, mkey, mt, anim, face, z, vx, vy, vz, cast, stun }: Hero): Pose => ({ state, st, move, mkey, mt, anim, face, z, vx, vy, vz, cast, stun });
const M = { was: [] as { at: number; p: Pose }[], since: -Infinity, over: -Infinity, on: false, side: -1, at: -Infinity, room: -1, who: null as Hero | null, bodies: [] as Hero[] };
/** Behind him, before he is drawn. */
export function drawSelves(h: Hero, sx: number, sy: number): void {
  const on = !!corridorNow(), now = game.atime;
  if (M.who !== h || M.room !== game.room || M.at > now) Object.assign(M, { was: [], over: -Infinity, on: false, room: game.room, who: h, side: -h.face, bodies: SELVES.map(() => ({ ...h })) });
  if (on !== M.on) { if (on) M.since = now; else M.over = h.dead ? -Infinity : now; M.on = on; }
  const dt = now - M.at; M.at = now; if (!on && now - M.over > GO + 0.2) { M.was = []; return; }
  if (dt > 0 || !M.was.length) { M.was.push({ at: now, p: poseOf(h) }); while (M.was.length > 1 && now - M.was[1].at >= SELVES[2].lag) M.was.shift(); }
  M.side += clamp(-h.face - M.side, -Math.max(0, dt) * 2 / TURN, Math.max(0, dt) * 2 / TURN);
  const a = g.globalAlpha, waits = pastsNow().filter((q) => now < q.last + 0.1 && Math.abs(q.y - h.y) < 14);
  for (let i = 2; i >= 0; i--) {
    const S = SELVES[i], come = clamp((now - M.since - FROM - i * NEXT) / COME, 0, 1), gone = on ? 0 : clamp((now - M.over - (2 - i) * 0.1) / GO, 0, 1); if (come <= 0 || gone >= 1) continue;
    const hides = i > 0 && W.ents.some((e) => e.kind === 'boss' && !e.dead && e.y < h.y && Math.abs(e.x - (h.x + M.side * S.off)) < e.w / 2 + 30 /* he is drawn wider than he stands */); /* before a boss only the nearest is as ever (BACKLOG 306) */ const x = Math.round(sx + M.side * S.off * come), was = (M.was.filter((q) => now - q.at >= S.lag - 1e-6).at(-1) ?? M.was[0]).p, b = M.bodies[i], wx = h.x + x - sx, k = waits.some((q) => Math.abs(q.x - wx) < NEAR) ? 0.15 : hides ? Math.min(W.D.view.clear.boss.own, S.a) : stillNow() ? S.still : S.a, y = Math.round(sy + h.z - was.z);
    Object.assign(b, was, { flash: 0, inv: 0 }); face(x, Math.round(sy + h.z), a * k * 1.2 * come * (1 - gone), now - M.since - FROM - i * NEXT < 0.3 && on);
    g.save(); g.globalAlpha = a * k * come; if (gone) { g.beginPath(); g.rect(x - 60, y - 70, 120, 76 - Math.round(46 * gone)); g.clip(); } brassHero(b, x, y, drawHero); g.restore();
    if (gone) for (let j = 0; j < 8; j++) { g.globalAlpha = a * k * (1 - gone); px(x + ((j * 7) % 19) - 9, y - 46 * gone * ((j * 0.61) % 1) - 10 * gone, j % 3 ? 2 : 3, 2, BRASS); }
  }
  g.globalAlpha = a;
}
/** The small clock face each of them has at the feet: no hand (only who waits for his turn has one). */
function face(x: number, y: number, a: number, lit: boolean): void {
  g.globalAlpha = Math.min(1, lit ? a * 1.6 : a); g.strokeStyle = lit ? TIME_LT : BRASS; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, 5, 2, 0, 0, Math.PI * 2); g.stroke();
  for (const [u, v] of [[5, 0], [0, 2], [-5, 0], [0, -2]] as const) px(x + u - 0.5, y + v - 0.5, 1, 1, IVORY);
}
/** 时停 settled on somebody in it: a thin ring as wide as it strikes, twelve marks flying off its edge. */
export function drawBurstRings(cam: number): void {
  const a = g.globalAlpha; for (const q of ringsNow()) {
    const u = (game.atime - q.at) / RING; if (u < 0 || u >= 1) continue; const r = q.r * (0.35 + 0.65 * Math.min(1, u * 2.5)), x = q.x - cam; g.globalAlpha = a * (1 - u * u); g.strokeStyle = TIME; g.lineWidth = 1.5; g.beginPath(); g.ellipse(x, q.y, r, r * 0.35, 0, 0, Math.PI * 2); g.stroke();
    for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6, k = r + 9 * u; px(x + Math.cos(t) * k - 1, q.y + Math.sin(t) * k * 0.35 - 1, i % 3 ? 2 : 3, 2, i % 3 ? BRASS_DK : BRASS); }
  }
  g.globalAlpha = a;
}

// ---- 终焉时刻
/** How long the colour takes to run back out, s; how far that is, px. */
const BACK = 0.35, FAR = 560;
/** The edge between colour and none: round (`x`, `y`), `r` px along the floor. Null: all of it as ever. */
function edge(): { x: number; y: number; r: number; back: boolean } | null {
  const h = W.hero; if (!h) return null; if (stillNow()) return { x: h.x, y: h.y, r: 0, back: false }; const Z = stillSeen(), t = game.atime - Z.over;
  if (t >= 0 && t < BACK) return { x: Z.x, y: Z.y, r: FAR * (t / BACK), back: true };
  const U = h.state === 'move' && h.mkey ? skillSpec(h.mkey)?.unleash : undefined, K = U?.still; if (!K || h.move?.name !== U!.name || h.mt < K.from) return null;
  const u = clamp((h.mt - K.from) / (K.t - K.from), 0, 1); return { x: h.x, y: h.y, r: FAR * (1 - u * (2 - u)), back: false };
}
/** Who is not reached yet by the colour running back out. */
export const unswept = (m: { x: number; y: number }): boolean => { const e = 'team' in m && m.team === 1 && !stillNow() ? edge() : null; return !!e?.back && Math.hypot(m.x - e.x, m.y - e.y) > e.r; };
/** Over the background and the floor, under every warning: their colour gone but for a little, no darker than they were. */
export function drawStillness(cam: number): void {
  const e = edge(); if (!e) return; g.save(); g.globalCompositeOperation = 'color'; g.globalAlpha = 0.85; g.fillStyle = '#8a84a0'; g.beginPath(); g.rect(0, -12, VW, VH + 24); if (e.r > 1) g.ellipse(e.x - cam, e.y, e.r, e.r * 0.62, 0, 0, Math.PI * 2, true); g.fill(); g.restore();
}
/** What runs ahead of the colour as it comes back, or in to him just before: twelve short marks, no line. */
export function drawStillEdge(cam: number): void {
  const Z = stillNow(); if (Z && Z.left < SOON && W.hero) { // about to go on: the same marks draw in to his feet once (BACKLOG 272)
    const h = W.hero, u = 1 - Z.left / SOON, r = 92 - 78 * u * u, a = g.globalAlpha; for (const [c, w] of [[INK, 4], [IVORY, 2]] as const) { g.globalAlpha = a * Math.min(1, u * 5); g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6 + 0.26, X = Math.cos(t), Y = Math.sin(t) * 0.4; g.moveTo(h.x - cam + X * r, h.y + Y * r); g.lineTo(h.x - cam + X * (r + 12), h.y + Y * (r + 12)); } g.stroke(); } g.globalAlpha = a; return;
  }
  const e = edge(); if (!e?.back) return; const a = g.globalAlpha; g.globalAlpha = a * 0.8; g.strokeStyle = IVORY; g.lineWidth = 2; g.beginPath(); for (let i = 0; i < 12; i++) { const t = i * Math.PI / 6 + 0.26, c = Math.cos(t), s = Math.sin(t) * 0.62, r = e.r + 6; g.moveTo(e.x - cam + c * r, e.y + s * r); g.lineTo(e.x - cam + c * (r + 14), e.y + s * (r + 14)); } g.stroke(); g.globalAlpha = a;
}
/** The time the background goes by: while the world stands still, when it stopped. */
export const stillClock = (): number => (stillNow() ? stillSeen().at : game.atime);
/** About to go on, whoever stands still trembles, px. */
const SOON = 0.8, near = (): number => { const S = stillNow(); return S && S.left < SOON ? (Math.floor(game.atime * 30) % 2 ? 2 : -2) : 0; };
export const shiver = (e: Actor): number => (e.kind !== 'hero' && stands(e) ? near() : 0);
/** Draws `p`, hanging in the air if it does: in the one colour, a dark edge about it. */
export function hung(p: Proj, f: () => void): void {
  if (!hangs(p) || shadesNow()) { f(); return; } const dx = near(); g.save(); if (dx) g.translate(dx, 0); setShades(() => INK_LINE);
  try { for (const [u, v] of [[-1, 0], [1, 0], [0, -1], [0, 1]] as const) { g.translate(u, v); f(); g.translate(-u, -v); } setShades(STILLED); f(); } finally { setShades(null); g.restore(); }
}

/** The 觉醒 icon, 9 × 9: a gate within a gate, a light standing in it. */
export function corridorIcon(x: number, y: number, u: number): void {
  const box = (l: number, t: number, w: number, h: number, c: string): void => { cx.fillStyle = c; cx.fillRect(x + (l - 4.5) * u, y + (t - 4.5) * u, w * u, h * u); };
  box(-1, -1, 11, 11, INK); box(0, 0, 9, 1, TIME); box(0, 0, 1, 9, TIME); box(8, 0, 1, 9, TIME); box(2, 3, 5, 1, TIME_LT); box(2, 3, 1, 6, TIME_LT); box(6, 3, 1, 6, TIME_LT); box(4, 5, 1, 3, '#fff6d8');
}
