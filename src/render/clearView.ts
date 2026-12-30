// 画面让路 (BACKLOG 249b, docs/ART.md 画面让路): however much of the hero's own is on the screen, the hero's head, the boss and the
// lines of a warning stay in sight. One way for all of it: what must be seen is kept as it was before anything of the hero's
// own went over it, and laid down again on top. Where nothing covers it the picture is the same as without. Looks only: nothing
// here knows of hits, damage or how many there are. The numbers behind it: data/view.json `clear`.
import { VH, VW } from '../logic/consts';
import { bossOf } from '../logic/rooms';
import { dbg, game, W } from '../logic/state';
import { isElite, statusOf } from '../logic/status';
import type { Hero, Mon } from '../logic/types';
import { stampPicture } from './figure';
import { buf, drawTo, frameCtx, g } from './gfx';
import { ringOf, statusColor } from './outline';
import { drawWarningLines } from './warnings';

const canvas = (w: number, h: number): CanvasRenderingContext2D => { const c = document.createElement('canvas'); c.width = w; c.height = h; return frameCtx(c, false); };
/** An empty canvas (or that part of one), ready to be drawn on. */
function wipe(c: CanvasRenderingContext2D, x = 0, y = 0, w = c.canvas.width, h = c.canvas.height): void { c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.clearRect(x, y, w, h); }
/** Lays `c` (that part of it) on the world buffer pixel for pixel, `alpha` solid. */
function lay(c: CanvasRenderingContext2D, alpha: number, sx: number, sy: number, w: number, h: number, x: number, y: number): void { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalAlpha = alpha; g.drawImage(c.canvas, sx, sy, w, h, x, y, w, h); g.restore(); }

/** A picture laid once more a pixel off each corner takes in the status outline round it. */
const RING = [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const;

/** What is drawn in a list with the actors: them, items, whatever flies. */
type Thing = object & { x: number; y: number; z?: number; w?: number; h?: unknown };
/** About what a thing without a picture kept of it covers, in the coordinates of `g`: an item, a shot at the height of a muzzle, a cart, a post, a prop. */
function boxOf(o: Thing): [number, number, number, number] {
  const k = 'k' in o ? o.k : '', low = 'isItem' in o || 'isProj' in o, w = k === 'cart' ? 64 : low ? 22 : o.w ?? 16, h = k === 'cart' ? 44 : low ? 18 : typeof o.h === 'number' ? o.h + 4 : 20;
  return [Math.round(o.x - camX - w / 2) - 1, Math.round(o.y - (o.z ?? (k === 'shot' ? 18 : 0)) - h) + 3, w + 2, h];
}

// ---- 1. the hero's head and shoulders

/** The block that stays in sight, px. */
export const HEAD = { w: 22, h: 18 };
const clean = canvas(HEAD.w, HEAD.h), tmp = canvas(HEAD.w, HEAD.h);
/** Its upper left corner in the world buffer this frame; null: not drawn (a 闪现 under way). */
let head: { x: number; y: number } | null = null, kept = false;
/** From the sprite's own frame (render/heroSprite.ts `over`): the head's upper left there. */
export function noteHead(hx: number, hy: number): void {
  const m = g.getTransform?.(); if (!m || m.a === undefined) return; const u = hx + 3, v = hy + 5;
  head = { x: Math.round(m.a * u + m.c * v + m.e - HEAD.w / 2), y: Math.round(m.b * u + m.d * v + m.f - HEAD.h / 2) };
}
/** Before the hero is drawn. */
export function forgetHead(): void { head = null; kept = false; }
/** The hero has just been drawn: the head as it is now, what stands behind it with it. */
export function keepHead(): void { if (!head) return; kept = true; wipe(clean); clean.drawImage(buf, head.x, head.y, HEAD.w, HEAD.h, 0, 0, HEAD.w, HEAD.h); }
/** Somebody else, or a thing that is not the hero's own, has just been drawn in front of the hero: there it covers the head as it always did. */
export function overHead(o: Thing, h: Hero): void {
  if (!kept || !head || Math.abs(o.x - h.x) > ('kind' in o && o.kind === 'boss' ? 200 : 80)) return;
  wipe(tmp); const any = 'kind' in o && stampPicture(o, tmp, head.x, head.y); if (any && 'kind' in o && o.kind === 'boss') for (const [u, v] of RING) stampPicture(o, tmp, head.x + u, head.y + v);
  if (any) { tmp.globalCompositeOperation = 'source-in'; tmp.drawImage(buf, head.x, head.y, HEAD.w, HEAD.h, 0, 0, HEAD.w, HEAD.h); clean.drawImage(tmp.canvas, 0, 0); }
  else { // no picture kept: only where it is itself
    const [bx, by, bw, bh] = boxOf(o), oy = g.getTransform().f, x = Math.max(0, bx - head.x), y = Math.max(0, by + oy - head.y), w = Math.min(HEAD.w, bx + bw - head.x) - x, t = Math.min(HEAD.h, by + bh + oy - head.y) - y;
    if (w > 0 && t > 0) clean.drawImage(buf, head.x + x, head.y + y, w, t, x, y, w, t);
  }
}
/** Over everything of the hero's own: of all that lies on the head together at most `own` is left. */
export function showHead(h: Hero): void {
  if (!kept || !head) return;
  wipe(tmp); if (!stampPicture(h, tmp, head.x, head.y)) return;
  tmp.globalCompositeOperation = 'source-in'; tmp.drawImage(clean.canvas, 0, 0); lay(tmp, 1 - W.D.view.clear.own, 0, 0, HEAD.w, HEAD.h, head.x, head.y);
}
/** Crumbs, spent shells and sparks are not drawn at all there ((x, y) in the world buffer, `oy` its shake). */
export const onHead = (x: number, y: number): boolean => !dbg.noClear && kept && !!head && x > head.x - 2 && x < head.x + HEAD.w && y > head.y - 2 && y < head.y + HEAD.h;

// ---- 2. the boss

const edge = canvas(VW, VH), inner = canvas(VW, VH);
/** The part of the canvases the boss takes this frame. */
let part: { e: Mon; x: number; y: number; w: number; h: number } | null = null;
/** Half the width of its picture, how far up and down from its feet (你的影子's sword, render/outline.ts). */
const BIG = { x: 190, up: 230, down: 84 }, WEAK = 7;
export function forgetBoss(): void { part = null; }
/** One of the hero's big lights is up: white on white, a boss struck white would be lost in it. */
export const glare = (): boolean => W.parts.some((p) => p.t === 'beam' || p.t === 'pillar') || (W.hero?.state === 'move' && !!W.hero.move?.moveY && !!W.hero.move.multi);
/** The boss has just been drawn, its feet at (sx, sy): its outermost pixel all round, its status outline and its weak spot, as they are now. */
export function keepBoss(e: Mon, sx: number, sy: number): void {
  const m = g.getTransform(), X = Math.round(sx + m.e), Y = Math.round(sy + m.f), x = Math.max(0, X - BIG.x), y = Math.max(0, Y - BIG.up), w = Math.min(VW, X + BIG.x) - x, h = Math.min(VH, Y + BIG.down) - y; part = null; if (w <= 0 || h <= 0) return;
  wipe(edge, x, y, w, h); if (!stampPicture(e, edge, 0, 0)) return; const [wx, wy] = bossOf(e).weak;
  wipe(inner, x, y, w, h); inner.drawImage(edge.canvas, x, y, w, h, x, y, w, h); inner.globalCompositeOperation = 'destination-in';
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) inner.drawImage(edge.canvas, dx, dy);
  inner.globalCompositeOperation = 'destination-out'; inner.fillStyle = '#000'; inner.beginPath(); inner.ellipse(X + e.face * wx, Y - wy, WEAK, WEAK, 0, 0, Math.PI * 2); inner.fill();
  edge.globalCompositeOperation = 'destination-out'; edge.drawImage(inner.canvas, x, y, w, h, x, y, w, h); edge.globalCompositeOperation = 'source-over';
  const ring = ringOf(e); if (ring) edge.drawImage(ring, x, y, w, h, x, y, w, h);
  if (!(e.flash > 0.06 && glare())) { edge.globalCompositeOperation = 'source-in'; edge.drawImage(buf, x, y, w, h, x, y, w, h); } // (struck white in a glare: its own ink line instead)
  edge.globalCompositeOperation = 'destination-out'; part = { e, x, y, w, h };
}
/** Somebody or something that is not the hero's own light, a machine or a spirit was drawn in front of the boss: there nothing of it shows. */
export function overBoss(o: Thing): void {
  if (!part || Math.abs(o.x - part.e.x) > BIG.x + 60) return;
  if ('kind' in o && stampPicture(o, edge, 0, 0)) { if (o.kind === 'hero' && statusColor(statusOf(o as Hero))) for (const [u, v] of [...RING, [1, 0], [-1, 0], [0, 1], [0, -1]]) stampPicture(o, edge, u, v); return; } // the hero's own status outline with him
  const [x, y, w, h] = boxOf(o); edge.clearRect(x, y + g.getTransform().f, w, h);
}
/** Over every light of the hero's own. */
export function showBoss(): void { if (part) lay(edge, 1, part.x, part.y, part.w, part.h, part.x, part.y); }

// ---- 3. the lines of a warning

const floor = canvas(VW, VH);
/** Every warning's lines once more over the hero's own things, see-through; behind everybody, as on the floor. `all`: the actors drawn, the items and what enemies have in the air. */
export function showLines(cam: number, all: readonly Thing[]): void {
  const m = g.getTransform(); wipe(floor); floor.setTransform(m); let n = 0; drawTo(floor, () => { n = drawWarningLines(cam); }); if (!n) return;
  floor.setTransform(1, 0, 0, 1, 0, 0); floor.globalAlpha = 1; floor.globalCompositeOperation = 'destination-out';
  for (const o of all) { if (o.x - cam < -140 || o.x - cam > VW + 140 || ('kind' in o && stampPicture(o, floor, 0, 0))) continue; const [x, y, w, h] = boxOf(o); floor.clearRect(x, y + m.f, w, h); }
  lay(floor, W.D.view.clear.line, 0, 0, VW, VH, 0, 0);
}

// ---- a big light

const veil = canvas(VW, VH);
/** A big light, `age` s after it came up: solid at first, then no more than `after` of it all together. */
export function drawLight(age: number, paint: () => void): void {
  const C = W.D.view.clear; if (age < C.core || dbg.noClear || !g.getTransform?.()) { paint(); return; }
  wipe(veil); veil.setTransform(g.getTransform()); drawTo(veil, paint); lay(veil, C.after, 0, 0, VW, VH, 0, 0);
}

// ---- 4. a pile of one's own on a boss or an elite

/** One of a pile: where its feet are, how wide and high it is drawn. */
export interface Piled { x: number; y: number; z?: number }
/** What may be buried: a boss, an elite, a post standing in for either. */
const buried = (m: Mon): boolean => !m.dead && (m.kind === 'boss' || (m.kind === 'post' && m.post?.size !== 'mob') || isElite(m));
/** Of `all`, those that step back and how solid each is then: in front of an elite, or a post, all but the `near` nearest to it; in front of a boss all but the one nearest the hero, more (BACKLOG 306: six tenths of its body are to be seen), and a 石魔像 (`big`) even as the nearest. */
export function crowd<T extends Piled>(all: readonly T[], size: (q: T) => readonly [number, number], foes: readonly Mon[] = W.ents, big: (q: T) => boolean = () => false): Map<T, number> {
  const back = new Map<T, number>(), put = (q: T, k: number): void => { back.set(q, Math.min(k, back.get(q) ?? 1)); }, C = W.D.view.clear; if (dbg.noClear) return back; const far = (q: T, m: Piled): number => Math.abs(q.x - m.x) + Math.abs(q.y - m.y);
  for (const m of foes) {
    if (!buried(m)) continue;
    const on = all.filter((q) => { const [w, h] = size(q); return q.y > m.y && q.y - (q.z ?? 0) - h < m.y && q.y - (q.z ?? 0) > m.y - (m.z ?? 0) - m.h - 6 /* (one high over his head hides nothing of him) */ && Math.abs(q.x - m.x) < (m.w + w) / 2; });
    if (m.kind === 'boss' || (m.kind === 'post' && m.post?.size === 'boss')) { const h = W.hero ?? m; on.sort((a, b) => far(a, h) - far(b, h)).forEach((q, i) => { if (i >= C.boss.near) put(q, C.boss.own); else if (big(q)) put(q, C.boss.golem); }); continue; }
    on.sort((a, b) => far(a, m) - far(b, m)).slice(C.near).forEach((q) => put(q, C.own));
  }
  return back;
}
/** From as it is to stepped back, or the other way, in this long (s): two at the same distance do not flicker. */
const EASE = 0.15, eased = new WeakMap<object, { at: number; k: number }>();
/** How solid `q` is drawn now, stepping back to `back` or not (undefined). */
export function stepBack(q: object, back?: number): number {
  if (dbg.noClear) return 1;
  const to = back ?? 1, t = game.atime, l = eased.get(q), step = l ? Math.max(0, t - l.at) / EASE * (1 - Math.min(W.D.view.clear.own, back ?? 1)) : 1;
  const k = !l ? to : l.k < to ? Math.min(to, l.k + step) : Math.max(to, l.k - step); eased.set(q, { at: t, k }); return k;
}

let camX = 0;
/** A new picture, seen from `cam`. */
export function beginView(cam: number): void { camX = cam; forgetHead(); forgetBoss(); }
