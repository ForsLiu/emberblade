// The 枪手's 18 skills as 你的影子 does them (BACKLOG 225, docs/ART.md 你的影子学枪手的招): its long gun, what comes out of the
// muzzle, what falls or stands on the circles before they go off and what is left of them after. Night ink with a cold cyan
// edge, never lamp orange or star white. Every reach is read from bosses.json (logic/boss.ts): what is drawn is what hits.
import type { BossAttack } from '../logic/data';
import { ROOM } from '../logic/consts';
import { moveOf } from '../logic/shadowCopy';
import { game, W } from '../logic/state';
import type { CartProj, Mon, OrbProj } from '../logic/types';
import { clamp } from '../logic/util';
import { ell, g, px, setShades, shadesNow, tinted } from './gfx';
import type { Pose } from './heroSprite';
import { CYAN, CYAN_L, INK, inked, SMOKE } from './shadowInk';

/** Muzzle of the long gun held level: px ahead of the feet, px up. */
const TIP = 68, UP = 72;
/** The long gun (sprite units along the arm, 40 long: 120 px), the hand at its middle, its butt edged cold cyan; `flip`: held by the barrel, the butt out (大横斩). */
export function inkRifle(flip: boolean): void {
  const wood = '#6a5f74', iron = '#a9a4b4', was = shadesNow(), edge = (x: number, y: number, w: number, h: number): void => { if (!tinted()) setShades(null); px(x, y, w, h, CYAN); setShades(was); };
  if (flip) { px(4, -1, 20, 2, iron); px(22, -2, 8, 4, iron); px(28, -3, 10, 6, wood); edge(38, -4, 1, 8); edge(29, -4, 9, 1); return; }
  px(-16, -1, 13, 5, wood); edge(-17, -2, 1, 7); edge(-16, 4, 8, 1); px(-4, -2, 14, 4, iron); px(0, 2, 2, 3, wood); px(9, -1, 14, 2, iron); px(12, -3, 1, 2, iron); px(20, -2, 3, 4, iron);
}

/** What a gunner's copied skill adds to the pose (shadowMoves.ts copyPose): the kick's leg, the gun shaken by its fire, down at the floor from the air. */
export function gunCopyPose(e: Mon, p: Pose, struck: boolean): void {
  const k = e.mv, j = Math.floor(e.st * 26) % 2;
  if (k === 'hover' && e.z > 0) { p.arm = 0.95 - 0.12 * j; p.legA = 5; p.legB = -4; p.liftA = 6; }
  if (!struck) return;
  if (k === 'kick') { p.legA = 21; p.liftA = 30; p.legB = -3; }
  else if (k === 'spinKick') { p.spin = true; p.legA = 17; p.liftA = 12; p.legB = 0; }
  else if (k === 'gunDance') { p.spin = true; p.legA = j ? 6 : -6; p.legB = -p.legA; }
  else if (k === 'fanfire' || k === 'gatling' || k === 'flamer') { p.arm -= 0.05 * j; p.lean -= j; }
}

/** Swings and blasts out of its own hands, at its feet facing right, `k` 0 to 1 of the first moment; false: the common swing (shadowMoves.ts). */
export function gunSwing(e: Mon, A: BossAttack, k: number): boolean {
  const [lo, hi, depth, , top] = A.box!, t = game.atime;
  if (e.mv === 'scatter') { // a fan of shot, each with a cold head
    for (let i = -3; i <= 3; i++) {
      const x1 = TIP - 20 + (hi - TIP + 20) * k, y1 = -UP / 2 - 6 + i * 8 * k;
      g.lineCap = 'round'; for (const [w, c] of [[6, CYAN], [4, INK]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(TIP - 24, -UP / 2 - 6 + i); g.lineTo(x1 - 3, y1); g.stroke(); }
      ell(x1 - 3, y1, 2, 2, CYAN_L);
    }
    return true;
  }
  if (e.mv === 'flamer') { // tongues of ink rolling out to where it ends, growing
    for (const [d, c] of [[1.5, CYAN], [0, INK]] as const) for (let i = 0; i < 9; i++) { const u = (t * 2.2 + i / 9) % 1, r = 5 + 13 * u; ell(TIP - 26 + (hi - TIP + 26 - r) * u * k, -40 + Math.sin(i * 2.4 + t * 9) * 12 * u, r + d - 1.5, r * 0.8 + d - 1.5, c); }
    for (let i = 0; i < 4; i++) { const u = (t * 2.2 + i / 4) % 1; ell(TIP - 20 + (hi - TIP) * u * k, -42 + Math.sin(i * 2 + t * 9) * 8 * u, 3 + 4 * u, 2 + 3 * u, SMOKE); }
    return true;
  }
  if (e.mv === 'vent') { // hot breath along the floor, no higher than a jump clears
    const rx = hi * k;
    for (const [o, c] of [[1.5, CYAN], [0, INK]] as const) for (let i = 0; i < 24; i++) { const a = i * Math.PI / 12, r = 7 + (i * 5) % 4; ell(Math.cos(a) * (rx - r), Math.sin(a) * (depth - 5) * k - r, r + o, Math.min(r, top / 2) + o, c); }
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + t * 3; ell(Math.cos(a) * (rx - 14), Math.sin(a) * (depth - 7) * k - 9, 5, 3, SMOKE); }
    return true;
  }
  if (e.mv === 'gunDance') for (let i = 0; i < 8; i++) { // shot flying off all round, inside the ring
    const a = i * Math.PI / 4 + t * 5, u = (t * 3 + i * 0.37) % 1, x = Math.cos(a) * (50 + ((hi - lo) / 2 - 66) * u), y = -34 + Math.sin(a) * depth * 0.8 * u; bullet(x, y, Math.cos(a) * 14, Math.sin(a) * 5);
  }
  return false;
}
/** One shot, its head at x, y, its tail back along (dx, dy). */
function bullet(x: number, y: number, dx: number, dy: number): void { g.lineCap = 'round'; for (const [w, c] of [[5, CYAN], [3, INK]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x, y); g.stroke(); } ell(x, y, 1.5, 1.5, CYAN_L); }

/** The four long shots, over the strip they hit (shadowInk.ts drawRifts): 快枪 six in a row, 加特林 a hail, 致命一枪 one hair-thin line, 星光炮 a beam as thick as its strip. */
export function gunLine(b: Mon, cam: number): void {
  if (!['fanfire', 'gatling', 'deadeye', 'starCannon'].includes(b.mv) || b.state !== 'act') return;
  const A = moveOf(b, b.mv)!, d = b.cdir, x0 = b.x - cam + d * TIP, wall = (d > 0 ? ROOM.w : 0) - cam, y = b.y - UP / 2 - 6, len = Math.abs(wall - x0), u = clamp(b.st / A.active!, 0, 1), half = A.half!;
  if (b.mv === 'fanfire') { for (let i = 0; i < 6; i++) { const v = u * 1.7 - i * 0.14; if (v > 0 && v < 1) bullet(x0 + d * len * v, y + (i % 2 ? 3 : -3), d * 26, 0); } return; }
  if (b.mv === 'gatling') { for (let i = 0; i < 16; i++) { const v = (b.st * 3.2 + i / 16) % 1; if (v < b.st * 3.2) bullet(x0 + d * len * v, y + ((i * 5) % 9 - 4) * half / 5, d * 18, 0); } return; }
  g.save(); const a = g.globalAlpha * (u < 0.6 ? 1 : (1 - u) / 0.4), bar = (h: number, c: string): void => px(Math.min(x0, wall), y - h / 2, len, h, c); g.globalAlpha = a;
  if (b.mv === 'deadeye') { bar(7, SMOKE); bar(5, CYAN); bar(2, CYAN_L); g.strokeStyle = CYAN; g.lineWidth = 2; for (const q of [0, 60, 130]) { g.beginPath(); g.ellipse(x0 + d * (q + 10), y, 3, 11 - q * 0.04 + u * 6, 0, 0, Math.PI * 2); g.stroke(); } }
  else { const h = half * 2; bar(h + 6, SMOKE); bar(h + 2, CYAN); bar(h - 1, INK); for (let i = 0; i < 9; i++) px(Math.min(x0, wall) + (i * 131 + b.st * 900) % len, y - h / 2 + 4 + (i * 11) % (h - 8), 40, 1, CYAN_L); inked(() => { for (let i = 0; i < 8; i++) { const q = i % 2 ? 9 : h * 0.9, r = i * Math.PI / 4; g.lineTo(x0 + Math.cos(r) * q, y + Math.sin(r) * q); } }); }
  g.restore();
}

/** Seconds until each circle of `b` goes off; Infinity for the pale shadow still waiting its beat. */
const left = (b: Mon, A: BossAttack, at: number): number => (b.state === 'act' ? at - b.st : b.ghost ? Infinity : (b.phase === 2 ? A.rageWind ?? A.wind : A.wind) - b.st + at);
/** On its circles before they go off (shadowInk.ts drawInkBursts): shells coming down, 炮台 set up, machines wound tight. */
export function gunFalls(b: Mon, cam: number): void {
  if (!['grenade', 'mortar', 'turret', 'overload'].includes(b.mv)) return;
  const A = moveOf(b, b.mv)!;
  for (const m of b.mk) if (!m.done) {
    const s = left(b, A, m.at), x = m.x - cam, d = Math.sign(m.x - b.x) || b.face;
    if (b.mv === 'turret') turret(x, m.y, b.face, s);
    else if (b.mv === 'overload') cog(x, m.y - 16, 13 + (s < 0.35 ? Math.sin(s * 60) * 2 : 0), game.atime * (s < 0.35 ? 14 : 3));
    else if (s < 0.5) { const big = b.mv === 'mortar', y = m.y - s * (big ? 460 : 300), X = big ? x : x - d * s * 170; if (big) shell(X, y); else { ell(X, y - 7, 8, 8, CYAN); ell(X, y - 7, 6.5, 6.5, INK); px(X - 1, y - 18, 2, 5, SMOKE); px(X - 1, y - 20, 2, 2, CYAN_L); } }
  }
}
/** 滞空射击's shots (scene.ts), over everyone: three down to each circle in the last half second before it goes off, fire at the muzzle as each leaves. */
export function gunHover(cam: number): void {
  for (const e of W.ents) if (e.copies && !e.dead) for (const b of e.echo?.on ? [e, e.echo.g] : [e]) {
    if (b.mv !== 'hover' || b.state !== 'act') continue; const A = moveOf(b, 'hover')!;
    for (const m of b.mk) if (!m.done) for (let i = 0; i < 3; i++) {
      const v = (0.5 - left(b, A, m.at) - i * 0.13) / 0.24; if (v <= 0 || v >= 1) continue;
      const x0 = b.x - cam + b.face * 44, y0 = b.y - b.z - 34, x1 = m.x - cam + (i - 1) * 14, dx = x1 - x0, dy = m.y - y0, n = 16 / (Math.hypot(dx, dy) || 1);
      if (v < 0.3) star(x0, y0, 13); bullet(x0 + dx * v, y0 + dy * v, dx * n, dy * n);
    }
  }
}
/** Ink fire at a muzzle. */
function star(x: number, y: number, r: number): void { inked(() => { for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.35 : r, a = i * Math.PI / 4; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } }); }
/** A mortar shell, nose down, its fins up. */
function shell(x: number, y: number): void { inked(() => { g.moveTo(x, y); g.quadraticCurveTo(x + 9, y - 10, x + 6, y - 24); g.lineTo(x + 9, y - 32); g.lineTo(x - 9, y - 32); g.lineTo(x - 6, y - 24); g.quadraticCurveTo(x - 9, y - 10, x, y); }); px(x - 5, y - 20, 10, 2, SMOKE); }
/** A gun on three legs, 26 tall; it shakes just before it bursts. */
function turret(x: number, y: number, f: number, s: number): void {
  x += s < 0.3 ? Math.sin(s * 90) * 1.5 : 0; g.strokeStyle = CYAN; g.lineCap = 'round'; for (const [w, c] of [[4, CYAN], [2, INK]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const l of [-9, 1, 9]) { g.moveTo(x, y - 12); g.lineTo(x + l, y); } g.stroke(); }
  inked(() => g.rect(x - 9, y - 24, 18, 12)); inked(() => g.rect(f > 0 ? x + 9 : x - 23, y - 21, 14, 5)); px(x - 4, y - 21, 3, 3, CYAN_L);
}
/** A toothed wheel. */
function cog(x: number, y: number, r: number, a: number): void {
  inked(() => { for (let i = 0; i < 32; i++) { const q = a + i * Math.PI / 16, R = i % 4 < 2 ? r : r * 0.74; g.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R); } }); ell(x, y, r * 0.38, r * 0.38, CYAN); ell(x, y, r * 0.26, r * 0.26, SMOKE);
}

/** A ragged ball of ink thrown up, `h` tall. */
function boom(r: number, u: number, h: number): void {
  const v = Math.min(1, u * 5), a = g.globalAlpha; g.globalAlpha = a * (1 - Math.max(0, u - 0.5) * 2);
  inked(() => { for (let i = 0; i <= 14; i++) { const q = Math.PI + i / 14 * Math.PI, R = i % 2 ? 1 : 0.6; g.lineTo(Math.cos(q) * r * R * v, 2 + Math.sin(q) * h * R * v); } });
  for (let i = 0; i < 4; i++) ell((i - 1.5) * r * 0.45, -h * (0.25 + 0.5 * u) - (i % 2) * 6, 6 * (1 - u) + 2, 5 * (1 - u) + 2, SMOKE);
  g.globalAlpha = a;
}
/** What each of its circles leaves as it goes off (`r` its radius, `u` 0 to 1 of the time it stands), like BURST in shadowInk.ts. */
export const GUN_BURST: Record<string, (r: number, u: number) => void> = {
  grenade: (r, u) => boom(r, u, 38), mortar: (r, u) => boom(r * 0.7, u, 74),
  turret: (r, u) => { boom(r, u, 30); for (const s of [-1, 1]) px(s * r * u * 1.1 - 4, -16 - 40 * u + 60 * u * u, 8, 3, CYAN); },
  overload: (r, u) => { boom(r, u, 44); for (let i = 0; i < 3; i++) cog((i - 1) * r * 0.9 * u, -14 - (70 - (i % 2) * 24) * u + 60 * u * u, 7 * (1 - u) + 1, u * 9 + i); },
  hover: (r, u) => { for (let i = 0; i < 5; i++) { const x = (i - 2) * r * 0.4, h = (16 + (i * 7) % 13) * Math.min(1, u * 5) * (1 - Math.max(0, u - 0.5) * 2); inked(() => { g.moveTo(x - 4, 2); g.lineTo(x + (i - 2) * 3, -h); g.lineTo(x + 4, 2); }); } },
};

/** 加农炮: a big ball of ink, as wide as it hits, trailing smoke. */
export function inkBall(p: OrbProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, r = p.A.radius ?? 0, x = p.x - cam, y = p.y - p.z, a = g.globalAlpha;
  for (let i = 3; i >= 1; i--) { g.globalAlpha = a * (0.55 - i * 0.12); ell(x - d * i * 15, y + Math.sin(p.t * 9 + i) * 3, r * (1 - i * 0.2), r * (0.9 - i * 0.2), SMOKE); }
  g.globalAlpha = a; ell(x, y, r, r, CYAN); ell(x, y, r - 2, r - 2, INK); ell(x - d * r * 0.15, y - r * 0.35, r * 0.4, r * 0.22, SMOKE); g.strokeStyle = CYAN_L; g.lineWidth = 2; g.beginPath(); g.arc(x, y, r - 1, d > 0 ? -0.9 : Math.PI - 0.9, d > 0 ? 0.9 : Math.PI + 0.9); g.stroke();
}
/** 发条兵: a little soldier of ink at a run, 44 tall, the key in his back turning. */
export function inkSoldier(p: CartProj, cam: number): void {
  const s = Math.sin(p.t * 22), k = Math.cos(p.t * 11); g.save(); g.translate(p.x - cam, p.y - Math.abs(s) * 2); g.scale(Math.sign(p.vx) || 1, 1);
  for (const q of [s, -s]) inked(() => g.rect(-4 + q * 7, -10, 6, 10));
  inked(() => g.rect(-20, -23, 9, 2)); inked(() => g.ellipse(-20, -22, 3, 2 + 6 * Math.abs(k), 0, 0, Math.PI * 2));
  inked(() => g.rect(-11, -30, 21, 20)); inked(() => g.rect(-8, -39, 16, 10)); inked(() => { g.moveTo(-11, -38); g.quadraticCurveTo(0, -51, 11, -38); });
  px(3, -36, 3, 3, CYAN_L); inked(() => g.rect(8, -24, 10, 4)); g.restore();
}
/** Behind 双枪连射's run, `gone` px of it: shot going off the other way, two rows of short dashes. */
export function runTrail(gone: number): void { for (let i = 0; i < 9; i++) { const x = -26 - ((i * 34 + game.atime * 420) % 230); if (-x < gone) bullet(x, -44 + (i % 2) * 14, -16, 0); } }
