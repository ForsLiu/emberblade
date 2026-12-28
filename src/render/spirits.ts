// The 精灵 (BACKLOG 250, docs/ART.md 精灵; the rules: logic/spirits.ts): a plump 火蜥蜴 low on the floor, flames along its back and at its
// tail; a half-grown 冰狼, ears too big, its coat of ice shards blown back. Each one picture a frame through render/figure.ts, so ten of them
// cost the canvas little. No status outline: nothing strikes them. Over the hero, or a pile on a boss: render/clearView.ts's rules.
import { MEET, SLAM, SPIT, spiritsOut, type Spirit } from '../logic/spirits';
import { oneBig } from '../logic/summonGear';
import { collar, grown } from './summonGear';
import { VW } from '../logic/consts';
import { game, W } from '../logic/state';
import { clamp } from '../logic/util';
import { netNow } from '../logic/resonate';
import { stepBack } from './clearView';
import { figure, INK_LINE, ready, tone, WARM_LINE, type Frame, type Ramp } from './figure';
import { ell, g, px } from './gfx';
import { FAINT, solidity } from './summons';

const COAL = '#6b3a3c', BACK = '#4a2a33', WINE = '#94403c', WINE_LT = '#c4684a', FIRE = '#ff8a2a', LAMP = '#ffb347', GOLD = '#ffd36b', STAR = '#fff6d8';
const FUR = '#9aa3b4', FUR_LT = '#c5ccd8', FUR_DK = '#6b7488', ICE = '#bcd7ff', ICE_DK = '#7fa3dc', FROST = '#eef5ff', DARK = '#1b1720';
const FRAME: Frame = { w: 56, h: 44, ox: 28, oy: 36 };
/** How wide and high each is drawn (render/clearView.ts crowd). */
const SIZE: Record<Spirit['M']['kind'], readonly [number, number]> = { salamander: [24, 14], wolf: [28, 20], bird: [24, 14], golem: [38, 40] };
/** Room for a 石魔像 with its fists over its head. */
const BIG: Frame = { w: 80, h: 84, ox: 40, oy: 72 };
const CORN = '#e6d98a', CORN_LT = '#fff3b8', CORN_DK = '#a8915a', INDIGO = '#2b2f63', STONE: Ramp = ['#a9a5b0', '#7c7885', '#504c5c'], MOSS = '#5f7f4a', LEAF = '#3fcf6e', LEAF_LT = '#a8f0b8';
/** Room for a big one of three (立约人 5 件, BACKLOG 267), a 石魔像's fists over its head too. */
const HUGE: Frame = { w: 136, h: 142, ox: 68, oy: 120 };
for (const f of [FRAME, BIG, HUGE]) ready(f); // no canvas is made in the middle of a fight (BACKLOG 272)
/** How many times as large a big one is painted. */
const bigK = (q: Spirit): number => (q.n > 1 ? oneBig()?.big ?? 1.6 : 1);
export const spiritSize = (q: Spirit): readonly [number, number] => { const [w, h] = SIZE[q.M.kind], k = bigK(q); return k === 1 ? SIZE[q.M.kind] : [w * k, h * k]; };
/** From the back row to the front, for render/scene.ts to put between the actors. */
export const spiritRows = (): Spirit[] => [...spiritsOut()].sort((a, b) => a.y - b.y);

/** 火蜥蜴, 22 px long, 12 high; `puff`: how full its cheeks are, 0 to 1. */
function salamander(q: Spirit, puff: number): void {
  const go = !q.rest && !q.act, s = go ? Math.floor(q.ran / 5) % 4 : 0, f = Math.floor((game.atime + q.cast * 0.17) * 10), wag = Math.round(Math.sin(game.atime * (go ? 12 : 4) + q.cast) * 1.5);
  for (const [x, k] of [[-6, 0], [4, 2]] as const) { const a = s === k ? 2 : s === (k + 2) % 4 ? -2 : 0; px(x + a, -2, 3, 2, COAL); px(x + 1 - a, -2, 3, 2, WINE); } // stub legs, two by two
  px(-12, -4 + wag, 5, 3, WINE); px(-9, -5 + (wag >> 1), 5, 4, WINE); // the tail, and the fire at its end
  px(-15, -7 + wag - (f % 2), 4, 5, FIRE); px(-14, -8 + wag - ((f + 1) % 2), 2, 4, LAMP); px(-14, -5 + wag, 2, 2, GOLD);
  ell(-1, -5, 7, 4, COAL); px(-6, -3, 11, 2, WINE_LT); px(-5, -8, 9, 2, BACK); px(-4, -9, 7, 1, WINE); for (const x of [-4, 0]) px(x, -6, 2, 1, BACK); // the body, its warm belly
  for (let i = 0; i < 4; i++) { const h = 2 + ((f + i * 3) % 3); px(-6 + i * 3, -8 - h, 2, h + 1, i % 2 ? FIRE : LAMP); } // the little flames along its back
  const c = Math.round(puff * 4); ell(7 + c * 0.6, -6 - c * 0.5, 4 + c * 0.6, 3.5 + c * 0.6, COAL); if (c) { ell(8 + c * 0.7, -4 - c * 0.5, 2 + c * 1.1, 1 + c * 0.95, WINE); ell(8 + c * 0.7, -4 - c * 0.5, 1 + c, c * 0.85, FIRE); ell(8 + c * 0.7, -4 - c * 0.5, c * 0.7, c * 0.55, LAMP); if (c > 2) px(9 + c * 0.5, -5 - c * 0.5, 2, 2, GOLD); } else px(6, -5, 4, 2, WINE); px(8 + c * 0.5, -8 - c, 2, 2, GOLD); px(9 + c * 0.5, -8 - c, 1, 1, DARK); // the head, the cheeks, an eye
  px(1, -5, 2, 2, GOLD); px(1, -5, 1, 1, STAR); // the light it has on loan
}
/** 冰狼, 26 px long, 18 high; `crouch` 0 to 1 before it leaps; `leap`: in the air, stretched out. */
function wolf(q: Spirit, crouch: number, leap: boolean): void {
  const go = !q.rest && !q.act, s = go ? Math.floor(q.ran / 9) % 4 : 0, d = Math.round(crouch * 3), up = go && s % 2 ? 1 : 0, y = d - up, t = Math.sin(game.atime * 5 + q.cast);
  if (leap) { px(-13, -6, 7, 2, FUR_DK); px(-11, -4, 6, 2, FUR); px(6, -6, 8, 2, FUR); px(5, -4, 7, 2, FUR_DK); }
  else for (const [x, k, c] of [[-8, 0, FUR_DK], [-5, 2, FUR], [3, 2, FUR_DK], [6, 0, FUR]] as const) { const a = !go ? 0 : s === k ? 3 : s === (k + 2) % 4 ? -3 : 0; px(x + a, -6 + d, 2, 6 - d, c); px(x + a, -1, 3, 1, ICE); }
  const w = Math.round(t); px(-15, -10 + y + w, 7, 4, FUR); px(-16, -9 + y + w, 3, 3, ICE); px(-14, -11 + y + w, 5, 2, ICE_DK); px(-11, -11 + y, 4, 4, FUR); // the tail
  px(-9, -12 + y, 16, 6, FUR); px(-9, -12 + y, 16, 1, FUR_LT); px(-7, -7 + y, 12, 1, FUR_DK); // the body
  px(-10, -13 + y, 14, 1, ICE_DK); for (const x of [-7, -2, 3]) for (let k = 0; k < 5; k++) { const w = k < 2 ? 4 : k < 4 ? 3 : 2; px(x - 2 - k * 1.5, -14 - k + y, w, 1, k > 2 ? FROST : ICE); } // three big ice shards standing out of its back, blown backwards
  const h = y + d; px(5, -15 + h, 8, 6, FUR); px(5, -15 + h, 8, 1, FUR_LT); px(12, -12 + h, 4, 3, FUR_LT); px(15, -12 + h, 1, 1, DARK); if (q.act && !crouch) px(12, -9 + h, 3, 1, FROST); // the head, the muzzle, its teeth
  for (const [x, c] of [[3, FUR_DK], [8, FUR_LT]] as const) { px(x - 1, -23 + h, 2, 3, c); px(x - 1, -20 + h, 4, 3, c); px(x, -17 + h, 5, 3, c); px(x + 1, -19 + h, 1, 3, ICE); } // two wide pointed ears, too big for it, tipped back
  px(11, -13 + h, 1, 2, ICE_DK); px(1, -10 + y, 2, 2, GOLD); px(1, -10 + y, 1, 1, STAR); // an eye; the light it has on loan
}
/** 雷鸟, 24 px from wing to wing: a round little body, wings bent like lightning, three feathers up on its head. `back`: wings drawn up before the dive. */
function bird(q: Spirit, back: number): void {
  const f = back ? 1 : Math.sin(game.atime * 13 + q.cast), up = Math.round(f * 5);
  for (const s of [-1, 1]) { const c = s < 0 ? CORN_DK : CORN, at = (x: number, w: number): number => (s < 0 ? -x - w : x); px(at(3, 4), -8 - (up >> 1), 4, 3, c); px(at(6, 3), -10 - up, 3, 4, c); px(at(8, 3), -7 - up, 3, 3, c); px(at(10, 3), -10 - Math.round(up * 1.5), 3, 4, INDIGO); px(at(6, 3), -11 - up, 3, 1, CORN_LT); } // each wing up, down and up again, like lightning
  px(-9, -5, 4, 2, CORN_DK); px(-11, -4, 3, 2, INDIGO); ell(0, -6, 5, 4.6, CORN); px(-3, -3, 7, 2, CORN_LT); px(-4, -10, 6, 1, CORN_LT);
  for (const [x, h] of [[-2, 4], [1, 5], [4, 4]] as const) { px(x, -11 - h, 1, h + 1, CORN); px(x, -12 - h, 1, 2, INDIGO); }
  px(2, -8, 2, 2, DARK); px(2, -8, 1, 1, STAR); px(5, -6, 3, 2, LAMP); px(-1, -6, 2, 2, GOLD); px(-1, -6, 1, 1, STAR);
}
/** A dive: the whole bird one jagged bolt, from where it was to where it is. */
function dive(q: Spirit, u: number, cam: number): void {
  const A = q.act!, x0 = A.from.x - cam, y0 = A.from.y - A.from.z - 6, x1 = q.x - cam, y1 = q.y - q.z - 4, a = g.globalAlpha; g.lineJoin = 'miter';
  for (const [w, c, k] of [[5, INDIGO, 0.6], [3, CORN, 1], [1, STAR, 1]] as const) { g.globalAlpha = a * k * (0.5 + 0.5 * u); g.strokeStyle = c; g.lineWidth = w * bigK(q); g.beginPath(); g.moveTo(x0, y0); for (let i = 1; i < 5; i++) { const v = i / 5; g.lineTo(Math.round(x0 + (x1 - x0) * v + (i % 2 ? 6 : -6)), Math.round(y0 + (y1 - y0) * v + (i % 2 ? 3 : -3))); } g.lineTo(x1, y1); g.stroke(); } g.globalAlpha = a;
}
/** 石魔像, 40 px high: boundary stones piled up, no neck, fists bigger than its head. `lift` 0 to 1: the fists over its head; `down`: on the floor in front, hard; `sq`: how far it has come together, 0 to 1. */
function golem(lift: number, down: number, sq: number): void {
  const b = Math.round(Math.sin(game.atime * 2) * 0.6 + down * 4), off = (i: number): number => Math.round((1 - sq) * (6 + i * 7)), glow = 0.5 + 0.5 * Math.sin(game.atime * 3) + lift + down;
  const arm = (x: number, far: boolean): void => { const y = Math.round(-9 - lift * 42), X = Math.round(x + (far ? 2 : 0) * lift + down * 4 - lift * x * 0.25), c: Ramp = far ? [STONE[1], STONE[2], '#3a3746'] : STONE; if (sq < 0.7) return; const top = -27 + b; tone(X - 3 + (x > 0 ? -2 : 2), Math.min(top, y + 6), 6, Math.max(6, Math.abs(y - top)), c); tone(X - 7, y - 3, 14, 12, c); px(X - 4, y + 5, 2, 3, STONE[2]); px(X + 1, y + 5, 2, 3, STONE[2]); if (!far) px(X - 7, y - 3, 8, 2, MOSS); };
  arm(-15, true);
  tone(-9, -8, 8, 8, STONE); tone(2, -8, 8, 8, STONE); // two blocks to stand on
  tone(-11, -20 + b - off(1), 22, 13, STONE); tone(-13, -32 + b - off(2), 27, 13, STONE); px(-13, -32 + b - off(2), 10, 2, MOSS); px(-12, -30 + b - off(2), 4, 2, MOSS); px(5, -9 + b - off(1), 5, 2, MOSS);
  tone(-3, -40 + b - off(3), 13, 9, STONE); px(-3, -40 + b - off(3), 7, 2, MOSS); px(3, -36 + b - off(3), 2, 2, LEAF_LT); px(7, -36 + b - off(3), 2, 2, LEAF_LT); // its head, straight on its shoulders
  if (sq > 0.8) { const c = glow > 1 ? LEAF_LT : LEAF; px(1, -30 + b, 2, 4, c); px(-1, -27 + b, 2, 4, c); px(1, -24 + b, 2, 5, c); px(3, -20 + b, 2, 4, LEAF); px(0, -26 + b, 2, 2, GOLD); px(0, -26 + b, 1, 1, STAR); } // the crack, and the light it has on loan
  arm(16, false);
}
/** The fire it spits: lumps of flame over all that it burns. */
function fire(q: Spirit, u: number): void {
  const far = q.M.reach * q.big, S = bigK(q), a = g.globalAlpha; g.globalAlpha = a * (u > 0.6 ? (1 - u) / 0.4 : 1);
  const out = new Path2D(), near = new Path2D(), on = new Path2D();
  for (let i = 0; i < 7; i++) { const k = (i + 1) / 7, x = Math.round(9 * S + (far - 9 * S) * k * Math.min(1, u * 3 + 0.35)), s = Math.round((2 + k * 5) * S), y = Math.round(-6 * S - k * 3 + Math.round(Math.sin(i * 2.1 + u * 20) * 2 * k) - (s >> 1)); out.rect(x - s, y, s, s); (i < 3 ? near : on).rect(x - s + 1, y + 1, Math.max(1, s - 2), Math.max(1, s - 3)); }
  for (const [p, c] of [[out, FIRE], [near, GOLD], [on, LAMP]] as const) { g.fillStyle = c; g.fill(p); } g.globalAlpha = a;
}

/** Where a 冰狼 last trod: two or three frosty paws, going out. */
export function drawPrints(cam: number): void {
  const a = g.globalAlpha;
  for (const q of spiritsOut()) for (const p of q.prints) { const u = (game.atime - p.at) / 0.8; if (u < 0 || u >= 1) continue; const x = Math.round(p.x - cam), y = Math.round(p.y); g.globalAlpha = a * 0.7 * (1 - u); px(x - 2, y - 1, 3, 2, ICE); px(x + 1, y - 2, 2, 1, FROST); px(x + 2, y, 2, 1, FROST); }
  g.globalAlpha = a;
}
/** In 共鸣核心 they are a shade brighter (BACKLOG 263): the same picture laid on once more as light. */
function lit(draw: () => void): void { draw(); if (!netNow()) return; const a = g.globalAlpha, o = g.globalCompositeOperation; g.globalAlpha = a * 0.13; g.globalCompositeOperation = 'lighter'; draw(); g.globalCompositeOperation = o; g.globalAlpha = a; }
/** Under all of them, a path a colour (BACKLOG 263): their shadows, and the light a 火蜥蜴's own fire throws about it, so it reads on a dark floor. */
export function drawSpiritFloor(cam: number): void {
  const all = spiritsOut(); if (!all.length) return; const a = g.globalAlpha, dark = new Path2D(), rings = [new Path2D(), new Path2D(), new Path2D()], put = (p: Path2D, x: number, y: number, r: number, v: number): void => { p.moveTo(x + r, y); p.ellipse(x, y, r, v, 0, 0, Math.PI * 2); };
  for (const q of all) {
    const x = q.x - cam, w = 9.8 * bigK(q) * (1 - Math.min(0.5, q.z / 240)); put(dark, x, q.y, w, Math.max(1.5, w * 0.3)); if (q.M.kind !== 'salamander') continue;
    const f = Math.floor(game.atime * 8 + q.cast) % 2 + (q.act ? 3 * clamp(q.act.t / q.M.wind, 0, 1) : 0); [19 + f, 13 + f, 8 + f].forEach((r, i) => put(rings[i], x - q.face * q.big, q.y, r * q.big, r * 0.3 * q.big));
  }
  g.globalAlpha = 0.32; g.fillStyle = '#000'; g.fill(dark); g.fillStyle = FIRE; rings.forEach((p, i) => { g.globalAlpha = a * [0.1, 0.14, 0.16][i]; g.fill(p); }); g.globalAlpha = a;
}
/** Its picture, at its own size: `paint` once a drawn frame; a big one the same drawn larger, not a small picture blown up. */
function pose(q: Spirit, of: object, paint: () => void, ink: string, size: Frame): void {
  const k = of === q ? bigK(q) : 1, all = (): void => { if (k > 1) grown(q, false); paint(); if (k > 1) grown(q, true); if (q.M.kind === 'golem') { if (q.t > 0.24) collar(q, -4, -32, 15, true); } else if (q.M.kind === 'salamander') collar(q, 3, -9, 7); else if (q.M.kind === 'wolf') { if (!(q.act && q.act.t >= q.M.wind)) collar(q, 5, -13, 6); } else collar(q, -4, -4, 8, true); };
  lit(() => figure(of, k > 1 ? () => { g.save(); g.scale(k, k); all(); g.restore(); } : all, ink, k > 1 ? HUGE : size));
}
/** Three that become one (BACKLOG 267): each from where it was, round one another and in. */
function meets(q: Spirit, u: number, cam: number): void {
  const M = q.met!, k = bigK(q), a = g.globalAlpha, c = clamp(u * 2, 0, 1), wide = q.M.kind === 'golem' ? 26 : 18;
  M.from.forEach((f, i) => {
    const w = (i / M.from.length + u) * Math.PI * 2, r = wide * (1 - u * u), x = f.x + (q.x - f.x) * c + Math.cos(w) * r * c, y = f.y + (q.y - f.y) * c + Math.sin(w) * r * 0.35 * c;
    g.save(); g.translate(Math.round(x - cam), Math.round(y - q.z)); g.scale(((q.x >= x ? 1 : -1) * q.big) / k, q.big / k);
    if (q.M.kind === 'golem') pose(q, f, () => golem(0, 0, 1), INK_LINE, BIG); else if (q.M.kind === 'bird') pose(q, f, () => bird(q, 0), INK_LINE, FRAME); else if (q.M.kind === 'wolf') pose(q, f, () => wolf(q, 0, false), INK_LINE, FRAME); else pose(q, f, () => salamander(q, 0), WARM_LINE, FRAME);
    g.restore();
  });
  g.globalAlpha = a * u; g.strokeStyle = LEAF; g.lineWidth = 2; g.beginPath(); g.ellipse(q.x - cam, q.y, wide * k * (1.4 - u * 0.6), wide * k * 0.35 * (1.4 - u * 0.6), 0, 0, Math.PI * 2); g.stroke(); g.globalAlpha = a;
}
/** A big 石魔像 with somebody behind it is seen through: his wind-up must show (playtest 267). */
const hides = (q: Spirit): boolean => q.n > 1 && q.M.kind === 'golem' && W.ents.some((m) => !m.dead && m.kind !== 'prop' && m.y < q.y && q.y - m.y < 60 && Math.abs(m.x - q.x) < spiritSize(q)[0] / 2 + m.w / 2);
/** One 精灵, stepped `back` when it is one too many on a boss. */
export function drawSpirit(q: Spirit, cam: number, back = false): void {
  const x = Math.round(q.x - cam); if (x < -50 || x > VW + 50) return;
  const met = q.met ? (game.atime - q.met.at) / MEET : 1; if (met >= 0 && met < 1) { meets(q, met, cam); return; }
  const a = g.globalAlpha, h = W.hero, K = bigK(q), A = q.act, wind = q.M.wind, w = A ? clamp(A.t / wind, 0, 1) : 0, on = !!A && A.t >= wind, rise = clamp(q.t / 0.18, 0.15, 1);
  g.globalAlpha = a * Math.min(h && q.y > h.y ? solidity(q.x, q.y, spiritSize(q)[0] / 2) : 1, stepBack(q, back), hides(q) ? FAINT : 1) * (q.left < 1.5 && Math.floor(q.left * 8) % 2 ? 0.55 : 1); // its last second and a half: it flickers
  g.save(); g.translate(x, Math.round(q.y - q.z)); g.scale((q.face * q.big) / K, (q.big / K) * rise);
  if (q.M.kind === 'golem') { const up = q.fall ? 1 : on ? 0 : w, v = on ? clamp((A!.t - wind) / SLAM, 0, 1) : 1, sq = clamp(q.t / 0.24, 0, 1); g.scale(1, 1 / rise); pose(q, q, () => golem(up, on ? 1 - v * v : 0, sq), INK_LINE, BIG); g.restore(); g.globalAlpha = a; return; }
  if (q.M.kind === 'bird') { if (!on) pose(q, q, () => bird(q, A ? w : 0), INK_LINE, FRAME); g.restore(); if (on) dive(q, clamp((A!.t - wind) / q.M.leap!, 0, 1), cam); g.globalAlpha = a; return; }
  if (q.M.kind === 'wolf') pose(q, q, () => wolf(q, on ? 0 : w, on), INK_LINE, FRAME); else { pose(q, q, () => salamander(q, on ? 0 : w), WARM_LINE, FRAME); if (on) { g.scale(K / q.big, K / q.big); fire(q, clamp((A!.t - wind) / SPIT, 0, 1)); } }
  g.restore(); g.globalAlpha = a;
}
