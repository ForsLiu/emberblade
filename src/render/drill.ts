// What a 骑士's 审讯锁链, 龙息 and 龙突 look like (BACKLOG 319, docs/ART.md 骑士的技能特效（M11）; the rules: logic/haul.ts): three chains one can count the links of, a little lock at the end of
// each, taut as they haul; the links round whoever is held; fire out of the shield's face, white inside, 龙红 at its edge; lines of light turning about the way he goes.
import { chained, haulNow, rushFrom } from '../logic/haul';
import { game, W } from '../logic/state';
import { ROOM } from '../logic/consts';
import { flyLift } from '../logic/fx';
import { bigOf } from '../logic/pace';
import { crackEnd } from '../logic/maul';
import { clamp } from '../logic/util'; import { sentenceSpec } from '../logic/sentence';
import type { Hero } from '../logic/types';
import { g, px } from './gfx';

const IRON = '#7d92c4', IRON_LT = '#b8c6e6', IRON_DK = '#3a4466', STAR = '#fff6d8', GOLD = '#ffd36b', FIRE = '#ff8a2a', LAMP = '#ffb347', RED = '#c8322a';
const mine = (k: string): Hero | null => { const h = W.hero; return h && h.state === 'move' && h.mkey === k && h.move ? h : null; };

/** Link after link from one point to another, hanging `sag` px in the middle; every other one is seen from its side. */
function links(x0: number, y0: number, x1: number, y1: number, sag: number): void {
  const n = Math.max(1, Math.round(Math.hypot(x1 - x0, y1 - y0) / 6));
  for (let i = 0; i <= n; i++) {
    const q = i / n, x = Math.round(x0 + (x1 - x0) * q), y = Math.round(y0 + (y1 - y0) * q + 4 * sag * q * (1 - q));
    if (i % 2) { px(x - 3, y - 1, 6, 2, IRON_DK); px(x - 3, y - 1, 6, 1, IRON_LT); } else { px(x - 3, y - 2, 6, 5, IRON_DK); px(x - 2, y - 2, 4, 1, IRON); px(x - 2, y + 2, 4, 1, IRON); px(x - 3, y - 1, 1, 3, IRON); px(x + 2, y - 1, 1, 3, IRON); }
  }
}
/** A small padlock, its middle at (`x`, `y`). */
function lock(x: number, y: number): void {
  x = Math.round(x); y = Math.round(y); px(x - 3, y - 6, 6, 1, IRON_LT); px(x - 3, y - 5, 1, 4, IRON); px(x + 2, y - 5, 1, 4, IRON); px(x - 4, y - 2, 8, 7, IRON_DK); px(x - 3, y - 1, 6, 5, IRON); px(x - 3, y - 1, 6, 1, IRON_LT); px(x - 1, y + 1, 2, 2, IRON_DK);
}
/** s before the blow they leave his hands; … after the haul they are gone. */
const THROW = 0.07, GONE = 0.1;
/** 审讯锁链's three, from his hands: out like a fan, then to three of those they have, or fallen slack. */
export function drawChains(cam: number): void {
  const h = mine('chains'), b = h?.move!.hits?.[0], K = h?.move!.haul; if (!h || !b || !K) return;
  const t = h.mt - b.t, end = K.time + GONE; if (t < -THROW || t > end) return;
  const S = haulNow(), on = S.cast === h.cast ? S.on : [], pull = clamp((t - 0.04) / 0.12, 0, 1), hand = (lane: number): number => h.y - h.z - (lane < 1 ? 30 - 12 * pull : 17 - 3 * pull) /* one hand high, one low */, out = clamp((t + THROW) / THROW, 0, 1), slack = clamp(t / K.time, 0, 1);
  // each of the three takes the one farthest off in its own third of the floor, so that all three are seen apart
  const taken = new Set<unknown>(); g.globalAlpha = t > K.time ? clamp((end - t) / GONE, 0, 1) : 1;
  for (const side of sentenceSpec()?.round ? [1, -1] : [1]) for (const lane of [-1, 1, 0]) { // (宣判, BACKLOG 336: three behind him as well)
    const face = h.face * side, x0 = h.x - cam + face * (18 - 15 * pull), far = crackEnd({ ...h, face } as Hero, b.box[1]), dy = lane * b.box[2] * 0.62, pick = on.filter((q) => !taken.has(q) && (!sentenceSpec() || (q.x0 - h.x) * face >= 0)).sort((p, q) => Math.abs(p.m.y - h.y - dy) - Math.abs(q.m.y - h.y - dy) || Math.abs(q.m.x - h.x) - Math.abs(p.m.x - h.x))[0];
    if (pick && t >= 0) { taken.add(pick); const m = pick.m, x1 = m.x - cam, y1 = m.y - m.z - flyLift(m) - m.h * 0.5; links(x0, hand(lane), x1, y1, 0); continue; }
    const d = far * out * (1 - 0.92 * slack), x1 = h.x - cam + face * d, y1 = h.y + dy * (d / b.box[2] > 1 ? 1 : d / b.box[2]) - 20 + 16 * slack; links(x0, hand(lane), x1, y1, -6 * (1 - out) + 7 * slack); lock(x1, y1);
  }
  g.globalAlpha = 1;
}
/** A turn of chain about whoever they hold, a lock on the chest. */
export function drawLocks(cam: number): void {
  for (const m of W.ents) {
    if (m.dead || m.remove || !chained(m)) continue; const X = m.x - cam, Y = m.y - m.z - flyLift(m), w = m.w / 2, f = m.fx!.bind!, a = clamp((f.time - f.age) / 0.2, 0, 1);
    g.globalAlpha = a; const low = m.state === 'down' ? 7 : m.h * 0.46; links(X - w, Y - low - 3, X + w, Y - low + 2, 1); lock(X, Y - low);
  }
  g.globalAlpha = 1;
}

/** 龙息 and 龙突. */
export function drawDragon(cam: number): void { breath(cam); drill(cam); }
/** Out of the shield's face, wider and wider; the tongues at its end come and go. */
function breath(cam: number): void {
  const h = mine('dragonBreath'), M = h?.move!.multi; if (!h || !M) return; const t = h.mt - M.from + 0.03, over = h.mt - M.to; if (t <= 0) { ember(h, cam, clamp(1 + t / 0.12, 0, 1)); return; } if (over > 0.1) return;
  const x0 = 21 - breathBack(h), wall = h.face > 0 ? ROOM.w - h.x : h.x, far = Math.min(M.box[1], wall) * clamp(t / 0.09, 0.25, 1), from = over > 0 ? x0 + (far - x0) * (over / 0.1) : x0, y = Math.round(h.y - h.z - 23), T = Math.floor(game.atime * 24);
  for (const [c, wide, len] of [[RED, 1, 1], [FIRE, 0.76, 0.95], [LAMP, 0.5, 0.84], [STAR, 0.26, 0.66]] as const) for (let d = from; d < x0 + (far - x0) * len; d += 3) {
    const q = (d - x0) / (far - x0), n = Math.sin(d * 0.21 - T * 1.7) * 0.6 + Math.sin(d * 0.47 + T * 2.3) * 0.4, half = (4 + 12 * bigOf(h) * q ** 0.8) * wide * (1 + 0.18 * n) * (q > 0.86 ? 1 - (q - 0.86) * 4.5 : 1), lift = -3 * q * q; if (half < 1) continue;
    g.globalAlpha = 0.34 + 0.4 * (1 - q); /* whoever stands in it, and a wind-up, is seen through it */ const top = Math.round(y + lift - half), deep = Math.round(half * 2); px(Math.round(h.x - cam + h.face * d) - (h.face > 0 ? 0 : 3), top, 3, deep, c);
  }
  for (let i = 0; i < 8; i++) { const q = (T * 0.11 + i * 0.29) % 1; g.globalAlpha = 0.6 * (1 - q); px(Math.round(h.x - cam - h.face * ((i % 2 ? 14 : -4) + 16 * q)), Math.round(h.y - 1 - 6 * q), 3, 2, '#8a7a78'); } // off his heels
  g.globalAlpha = 1; for (let i = 0; i < 5; i++) { const q = (T * 0.13 + i * 0.37) % 1, s = i % 2 ? 1 : -1; px(Math.round(h.x - cam + h.face * (x0 + q * (far - x0))), Math.round(y + s * (6 + 13 * q)), 3, 2, i % 3 ? FIRE : LAMP); } // what it throws off
}
/** How far its fire has pushed him back where he is drawn, px; he himself has not moved. */
export function breathBack(h: Hero): number { const M = h.move?.multi; if (h.state !== 'move' || h.mkey !== 'dragonBreath' || !M) return 0; return h.mt < M.from ? 0 : h.mt < M.to ? 6 * Math.min(1, (h.mt - M.from) / 0.2) : 6 * clamp(1 - (h.mt - M.to) / 0.1, 0, 1); }
/** Before it: the scale in the shield begins to burn. */
function ember(h: Hero, cam: number, k: number): void { if (k <= 0) return; const r = Math.round(2 + 4 * k), x = Math.round(h.x - cam + h.face * 14), y = Math.round(h.y - h.z - 12); px(x - r, y - r, r * 2, r * 2, RED); px(x - r + 1, y - r + 1, r * 2 - 2, r * 2 - 2, FIRE); if (r > 3) px(x - 1, y - 1, 3, 3, STAR); }
/** Lines turning about the line the sword goes along, closing on its point; rings of them left on the way. */
function drill(cam: number): void {
  const h = mine('dragonRush'), lu = h?.move!.lunge, end = h?.move!.hits?.[0].t; if (!h || !lu || end === undefined || !h.move!.rush /* (龙盾击: render/pet.ts, BACKLOG 324) */) return; const t = h.mt; if (t < lu[0] - 0.02 || t > end + 0.14) return;
  const fade = t > end ? 1 - (t - end) / 0.14 : 1, y = h.y - h.z - 21, tip = 48, back = -Math.min(64, (t - lu[0]) * lu[2]), spin = game.atime * 34;
  for (let s = 0; s < 3; s++) for (let d = back; d < tip; d += 2) {
    const q = (tip - d) / (tip - back || 1), r = 15 * Math.min(1, ((tip - d) / 44) ** 0.8), a = d * 0.16 - spin + (s * Math.PI * 2) / 3, near = Math.cos(a) > 0, w = near ? 3 : 2;
    g.globalAlpha = fade * (near ? 1 : 0.45) * (1 - 0.7 * Math.max(0, q - 0.4)); px(Math.round(h.x - cam + h.face * d) - 1, Math.round(y + Math.sin(a) * r), w, w - 1, near ? (q < 0.35 ? STAR : GOLD) : s ? FIRE : RED);
  }
  if (t >= end) { // the last blow goes back along the way he came: a line of light, splitting
    const x1 = rushFrom(h), lo = Math.min(x1, h.x) - cam, n = Math.abs(h.x - x1), u = (t - end) / 0.14; g.globalAlpha = fade; px(Math.round(lo), Math.round(y) - 1, Math.round(n), u < 0.5 ? 3 : 1, STAR); g.globalAlpha = fade * 0.7;
    for (let i = 0; i < n; i += 9) { const r = 3 + 9 * u + ((i * 7) % 5); px(Math.round(lo + i), Math.round(y - r), 6, 2, GOLD); px(Math.round(lo + i + 4), Math.round(y + r), 6, 2, FIRE); }
  }
  g.globalAlpha = fade; const x = Math.round(h.x - cam + h.face * tip); px(x - 3, Math.round(y) - 1, 7, 3, STAR); px(x - 1, Math.round(y) - 3, 3, 7, GOLD); g.globalAlpha = 1;
}
