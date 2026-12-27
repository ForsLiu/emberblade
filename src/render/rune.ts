// 灵阵师's floor and HUD looks (BACKLOG 47, docs/ART.md 剑士分支的技能特效): the circles (a ghost-blue rune ring, the
// kind's sign in the middle, a see-through ghost face floating in it, blinking the last seconds), the pillars of light
// 镇魂斩 sends up, and the small rings on the HUD (one per circle out). 降灵 (BACKLOG 91): the circle taken in and the
// buff's HUD icon.
import { CIRCLE_COL, circleHud, circles, type Circle, type CircleKind } from '../logic/rune';
import { possessBuff, tookNow } from '../logic/possess';
import { tombStacks } from '../logic/runeSets';
import { dbg, W, game, save } from '../logic/state';
import { clamp } from '../logic/util';
import type { PillarFx } from '../logic/types';
import { g } from './gfx';
import { cx, S } from './screen';
import { stamp } from './stamp';

const GHOST = '#bcd7ff', INK = '#0b0d18';

function ellipse(x: number, y: number, rx: number, ry: number): void { g.beginPath(); g.ellipse(x, y, Math.max(0.5, rx), Math.max(0.5, ry), 0, 0, Math.PI * 2); }

/** The kind's sign in the middle: an ice crystal, a flame, or poison bubbles. */
function sign(c: Circle, x: number, y: number): void {
  const col = CIRCLE_COL[c.kind]; g.strokeStyle = col; g.fillStyle = col; g.lineWidth = 1;
  if (c.kind === 'ice') {
    g.beginPath(); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; g.moveTo(x - Math.cos(a) * 9, y - Math.sin(a) * 3.5); g.lineTo(x + Math.cos(a) * 9, y + Math.sin(a) * 3.5); } g.stroke();
  } else if (c.kind === 'fire') {
    g.beginPath(); g.moveTo(x - 6, y + 2); g.quadraticCurveTo(x - 4, y - 4, x, y - 2); g.quadraticCurveTo(x + 4, y - 5, x + 6, y + 2); g.closePath(); g.fill();
  } else {
    // 毒纹 (as big as the other two, playtest 95): a ring of poison bubbles round a big one, and a curling vine between them
    g.beginPath(); g.moveTo(x - 9, y + 1); g.quadraticCurveTo(x - 5, y - 4, x, y); g.quadraticCurveTo(x + 5, y + 4, x + 9, y - 1); g.stroke();
    for (const [dx, dy, r] of [[0, -1, 3], [-7, -2, 2], [6, -3, 1.8], [-3, 3, 1.5], [7, 2, 1.5], [-9, 2, 1]] as const) { ellipse(x + dx, y + dy, r, r * 0.7); g.fill(); }
  }
}

/** A see-through ghost face floating over the circle, bobbing. */
function face(x: number, y: number, t: number): void {
  const fy = y - 12 + Math.sin(t * 2.4) * 1.5;
  g.globalAlpha *= 0.45; g.fillStyle = GHOST; ellipse(x, fy, 4, 5); g.fill();
  g.fillRect(x - 4, fy, 8, 5); for (let i = 0; i < 3; i++) g.fillRect(x - 4 + i * 3, fy + 5, 2, 2);
  g.fillStyle = INK; g.fillRect(x - 2.5, fy - 1, 1.5, 2); g.fillRect(x + 1, fy - 1, 1.5, 2); g.fillRect(x - 1, fy + 2.5, 2, 1);
}

function rings(x: number, y: number, rx: number, ry: number): void {
  g.globalAlpha = 0.18; g.fillStyle = GHOST; ellipse(x, y, rx, ry); g.fill();
  g.globalAlpha = 0.9; g.strokeStyle = GHOST; g.lineWidth = 1.5; ellipse(x, y, rx, ry); g.stroke();
  g.lineWidth = 1; g.globalAlpha = 0.6; ellipse(x, y, rx * 0.72, ry * 0.72); g.stroke();
}
/** Every circle on the floor layer (drawn before the actors, so they stand over it). */
export function drawCircles(cam: number): void {
  if (!circles.length) return;
  const C = W.D.circles, t = game.atime;
  for (const c of circles) {
    if (C && c.life < C.blink && Math.floor(c.life * 8) % 2 === 0) continue; // the last seconds blink
    const x = Math.round(c.x - cam), y = Math.round(c.y), born = clamp((c.max - c.life) / 0.2, 0, 1), rx = c.rx * born, ry = c.ry * born;
    // full grown its rings and its sign stay as they are: one picture for all of the kind (BACKLOG 188)
    if (born === 1) { g.save(); g.translate(x, y); g.globalAlpha = 1; stamp(`circle ${c.kind} ${rx} ${ry}`, 'kept', [-rx - 2, -ry - 6, rx * 2 + 4, ry * 2 + 12], () => { rings(0, 0, rx, ry); g.globalAlpha = 0.85; sign(c, 0, 0); }); g.restore(); } else rings(x, y, rx, ry);
    // rune marks between the two rings, slowly turning
    g.globalAlpha = 0.9; g.fillStyle = GHOST;
    for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2 + t * 0.6; g.fillRect(Math.round(x + Math.cos(a) * rx * 0.86) - 1, Math.round(y + Math.sin(a) * ry * 0.86), 2, 1); }
    if (born < 1) { g.globalAlpha = 0.85; sign(c, x, y); }
    g.globalAlpha = born; face(x, y, t + c.x);
    g.globalAlpha = 1;
  }
}

/** The heart of a pillar once its first moment is over: with the light round it (half solid) no more than view.json `clear.after` (BACKLOG 249b). */
const heart = (): number => Math.max(0, 1 - (1 - W.D.view.clear.after) / 0.5);
/** A pillar of ghost-blue light shooting up from a blown-up circle, narrowing as it fades. */
export function drawPillar(p: PillarFx, cam: number): void {
  const k = clamp(p.life / p.max, 0, 1), w = p.w * k, x = p.x - cam, top = p.y - 120 * (p.tall ?? 1) * Math.min(1, (1 - k) * 4 + 0.3);
  g.globalAlpha = 0.5 * k; g.fillStyle = p.col; g.fillRect(x - w / 2, top, w, p.y - top);
  g.globalAlpha = (dbg.noClear || p.max - p.life < W.D.view.clear.core ? 0.9 : heart()) * k; g.fillRect(x - w / 6, top, w / 3, p.y - top);
  g.globalAlpha = 1;
}

/** HUD (BACKLOG 81): one small ghost-blue ring per circle on the ground, at most `hud` of them (only for a 灵阵师); returns
 * the count to write after the rings when there are more (else 0) and the x to write it at. */
export function drawCircleHud(x0: number, y0: number): { more: number; x: number } {
  if (save.branch !== 'rune') return { more: 0, x: x0 };
  const { rings, more } = circleHud();
  for (let i = 0; i < rings; i++) {
    const x = (x0 + i * 8) * S, y = y0 * S;
    cx.beginPath(); cx.ellipse(x, y, 3 * S, 2 * S, 0, 0, Math.PI * 2);
    cx.fillStyle = GHOST; cx.fill();
    cx.lineWidth = Math.max(1, S * 0.6); cx.strokeStyle = INK; cx.stroke();
  }
  return { more, x: x0 + rings * 8 - 2 };
}

/**
 * 降灵's take (BACKLOG 91, docs/ART.md 降灵): over the first 0.3 s the circle shrinks to a ball of light running along the
 * floor into the hero's feet; then, for 0.4 s, its ghost face goes once around the hero and fades into them.
 */
export function drawTake(cam: number): void {
  const a = tookNow(), h = W.hero, RUN = 0.3, ROUND = 0.4; if (!h || a.age < 0 || a.age > RUN + ROUND) return;
  // 剑冢 3 件 (BACKLOG 136, docs/ART.md): no possession look (the soul fire goes onto the sword instead)
  if (a.all.length && tombStacks() > 0 && !possessBuff()) { if (a.age < RUN) for (const c of a.all) ball(c, h.x, h.y, a.age / RUN, cam); g.globalAlpha = 1; return; }
  // 守墓人 5 件: every circle runs in at once (a ball each)
  if (a.age < RUN) for (const c of a.all) ball(c, h.x, h.y, a.age / RUN, cam);
  else {
    const k = (a.age - RUN) / ROUND, ang = k * Math.PI * 2, x = h.x - cam + Math.cos(ang) * 16 * (1 - k * 0.5), y = h.y + 2 + Math.sin(ang) * 4 - 10 * k;
    g.globalAlpha = 1 - k * 0.6; face(x, y, game.atime);
  }
  g.globalAlpha = 1;
}
/** A taken circle shrunk to a ball of light, `k` (0–1) of the way along the floor to the hero's feet at (`hx`, `hy`). */
function ball(c: { x: number; y: number; kind: CircleKind }, hx: number, hy: number, k: number, cam: number): void {
  const e = k * k, x = c.x + (hx - c.x) * e - cam, y = c.y + (hy - c.y) * e, r = 10 * (1 - k) + 3;
  g.fillStyle = CIRCLE_COL[c.kind];
  g.globalAlpha = 0.35; ellipse(x, y, r * 1.6, r * 0.6); g.fill();
  g.globalAlpha = 0.9; ellipse(x, y - 2, r * 0.6, r * 0.5); g.fill();
}

/**
 * The HUD icon for 降灵 (docs/ART.md 主角身上的增益): a 7×7 see-through small ghost face in the kind's colour with its
 * sign (a snowflake, a flame, bubbles), night-blue edge, centred at (`x0`, `y0`); returns the whole seconds left, or null when off.
 */
export function drawPossessHud(x0: number, y0: number, b: { kind: CircleKind; left: number } | null = possessBuff()): number | null {
  if (!b) return null;
  const x = x0 * S, y = y0 * S, u = S, col = CIRCLE_COL[b.kind], NIGHT = '#141a33';
  cx.globalAlpha = 0.8; cx.beginPath(); cx.arc(x, y - 0.8 * u, 3 * u, Math.PI, 0); cx.lineTo(x + 3 * u, y + 2.4 * u);
  for (let i = 0; i < 3; i++) cx.lineTo(x + (2 - i * 2) * u, y + (i % 2 ? 3.4 : 2.4) * u);
  cx.lineTo(x - 3 * u, y + 2.4 * u); cx.closePath(); cx.fillStyle = col; cx.fill();
  cx.globalAlpha = 1; cx.lineWidth = Math.max(1, u * 0.6); cx.strokeStyle = NIGHT; cx.stroke();
  cx.fillStyle = NIGHT; cx.fillRect(x - 1.8 * u, y - 1.2 * u, 0.9 * u, 1.2 * u); cx.fillRect(x + 0.9 * u, y - 1.2 * u, 0.9 * u, 1.2 * u);
  kindMark(b.kind, x + 2.6 * u, y - 2.6 * u, u);
  return Math.ceil(b.left);
}
/** The kind's small mark at the icon's corner: a snowflake, a flame, two bubbles (night-blue edged so it reads on the face). */
function kindMark(kind: CircleKind, x: number, y: number, u: number): void {
  cx.fillStyle = CIRCLE_COL[kind]; cx.strokeStyle = '#141a33'; cx.lineWidth = Math.max(1, u * 0.4);
  if (kind === 'ice') { cx.beginPath(); for (let i = 0; i < 3; i++) { const a = (i * Math.PI) / 3; cx.moveTo(x - Math.cos(a) * 1.6 * u, y - Math.sin(a) * 1.6 * u); cx.lineTo(x + Math.cos(a) * 1.6 * u, y + Math.sin(a) * 1.6 * u); } cx.stroke(); cx.strokeStyle = CIRCLE_COL.ice; cx.lineWidth = Math.max(1, u * 0.25); cx.stroke(); }
  else if (kind === 'fire') { cx.beginPath(); cx.moveTo(x, y - 1.8 * u); cx.quadraticCurveTo(x + 1.5 * u, y, x, y + 1.4 * u); cx.quadraticCurveTo(x - 1.5 * u, y, x, y - 1.8 * u); cx.fill(); cx.stroke(); }
  else for (const [dx, dy, r] of [[-0.6, 0.4, 1], [0.9, -0.8, 0.7]] as const) { cx.beginPath(); cx.arc(x + dx * u, y + dy * u, r * u, 0, Math.PI * 2); cx.fill(); cx.stroke(); }
}
