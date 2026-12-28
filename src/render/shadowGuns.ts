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
/** The body of what it throws and sets down: night ink a few shades up from the dark of 天洞 behind it, its lit side, its shaded one (playtest 225). */
export const BODY = '#2f3b6c', LIT = '#5d6fb0', DEEP = '#1a2142';
/** Which gun a move takes: 1 the long gun, -1 held by its barrel (大横斩), and 重炮手's own: 2 the nozzle, 3 the cannon on the shoulder, 4 six barrels. */
export const rifleFor = (mv: string): number => (mv === 'sweep' ? -1 : mv === 'flamer' ? 2 : mv === 'bigShot' || mv === 'starCannon' ? 3 : mv === 'gatling' ? 4 : 1);
/** The long gun (sprite units along the arm, 40 long: 120 px), the hand at its middle, its butt edged cold cyan, a cold light down the barrel; `kind`: rifleFor. */
export function inkRifle(kind: number): void {
  const wood = '#6a5f74', iron = '#d9d4e4', dark = '#2a2834', was = shadesNow(), edge = (x: number, y: number, w: number, h: number, c = CYAN): void => { if (!tinted()) setShades(null); px(x, y, w, h, c); setShades(was); };
  if (kind < 0) { px(4, -1, 20, 2, iron); px(22, -2, 8, 4, iron); px(28, -3, 10, 6, wood); edge(38, -4, 1, 8); edge(29, -4, 9, 1); return; }
  if (kind === 2) { px(-4, 0, 9, 7, wood); edge(-4, 7, 9, 1); px(5, 0, 7, 3, iron); px(12, -2, 4, 7, dark); edge(16, -3, 1, 9); edge(5, -1, 7, 1); return; } // a tank under the arm, a short pipe, a wide bell
  if (kind === 3) { px(-5, -5, 21, 9, iron); px(-5, 0, 21, 4, wood); px(3, -6, 2, 11, dark); px(11, -6, 2, 11, dark); px(16, -7, 5, 13, wood); edge(21, -7, 1, 13); edge(-5, -6, 21, 1); edge(-6, -5, 1, 9); return; }
  if (kind === 4) { px(-3, -3, 9, 9, wood); px(6, -4, 16, 10, dark); for (let i = 0; i < 3; i++) px(6, -3 + i * 3, 17, 2, (i + Math.floor(game.atime * 30)) % 3 ? iron : wood); edge(10, -4, 1, 10); edge(19, -4, 1, 10); edge(-4, -3, 1, 9); return; }
  px(-17, -2, 8, 7, wood); px(-10, -1, 7, 4, wood); edge(-18, -3, 2, 9); edge(-17, 5, 8, 1); edge(-17, -3, 7, 1); // the butt, deep, its plate cold
  px(-4, -2, 12, 4, iron); px(0, 2, 2, 3, wood); px(8, -1, 15, 1, iron); px(8, 0, 15, 1, dark); edge(8, -2, 15, 1); px(12, -4, 1, 2, iron); px(21, -2, 2, 4, iron); edge(23, -2, 1, 4);
}

/** What a gunner's copied skill adds to the pose (shadowMoves.ts copyPose): the kick's leg, the gun shaken by its fire, down at the floor from the air. */
export function gunCopyPose(e: Mon, p: Pose, struck: boolean): void {
  const k = e.mv, j = Math.floor(e.st * 26) % 2;
  if (k === 'hover' && e.z > 0) { p.arm = 0.95 - 0.12 * j; p.legA = 5; p.legB = -4; p.liftA = 6; }
  if (!struck) return;
  if (k === 'bigShot' || k === 'starCannon') { p.arm = 0.3; p.lean = -2; } // level with the ball it lets go
  else if (k === 'flamer') { p.arm = 0.85; p.lean = 4; } // the bell held down at the floor (BACKLOG 273)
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
  if (e.mv === 'flamer') { inkFlames(hi, depth, k); return true; }
  if (e.mv === 'vent') { // hot breath rolling out along the floor, one low bank of it, no higher than a jump clears
    const rx = hi * k, ry = (depth - 5) * k, puffs = (o: number, c: string): void => { for (let i = 0; i < 30; i++) { const a = i * Math.PI / 15, r = 9 + (i * 5) % 4; ell(Math.cos(a) * (rx - 12), Math.sin(a) * ry - Math.min(r, top / 2), r * 1.25 + o, Math.min(r, top / 2) + o, c); } };
    puffs(1.5, CYAN); puffs(0, BODY); for (let i = 0; i < 30; i++) { const a = i * Math.PI / 15 + 0.05 * Math.sin(i * 7), r = 9 + (i * 5) % 4; g.strokeStyle = LIT; g.lineWidth = 2 + i % 2; g.beginPath(); g.ellipse(Math.cos(a) * (rx - 12), Math.sin(a) * ry - Math.min(r, top / 2) + 1, r * (0.6 + (i * 3 % 5) * 0.12), Math.min(r, top / 2) * 0.62, 0, Math.PI * 1.1 + (i % 3) * 0.3, Math.PI * 1.75); g.stroke(); } // the lit crest of each roll
    g.lineCap = 'round'; g.strokeStyle = CYAN_L; g.lineWidth = 1.5; for (let i = 0; i < 14; i++) { const a = i * Math.PI / 7 + 0.2, u = (t * 4 + i * 0.3) % 1, c = Math.cos(a), s1 = Math.sin(a), r = 0.25 + 0.5 * u; g.beginPath(); g.moveTo(c * rx * r, s1 * ry * r - 4); g.lineTo(c * rx * (r + 0.16), s1 * ry * (r + 0.16) - 4); g.stroke(); } // streaks from the butt outward
    return true;
  }
  if (e.mv === 'gunDance') for (let i = 0; i < 8; i++) { // shot flying off all round, inside the ring
    const a = i * Math.PI / 4 + t * 5, u = (t * 3 + i * 0.37) % 1, x = Math.cos(a) * (50 + ((hi - lo) / 2 - 66) * u), y = -34 + Math.sin(a) * depth * 0.8 * u; bullet(x, y, Math.cos(a) * 14, Math.sin(a) * 5);
  }
  return false;
}
/** 火焰喷射器 (BACKLOG 273, docs/ART.md 影子的喷火重画): nothing comes flying out of the bell. A row of ink fires shoots up out of the floor, one clump after another from near to far, three points
 * in each licking up half a beat apart, the farthest clump the tallest; as far as it hits, `hi` ahead and `depth` either way. The floor between them stays bare: fires, no cloud. */
const CLUMPS = 4, NEAR = 36;
function inkFlames(hi: number, depth: number, k: number): void {
  const t = game.atime, gap = (hi - NEAR) / CLUMPS, all: { x: number; y: number; w: number; h: number; tip: number[]; s: number[] }[] = [];
  for (let i = 0; i < CLUMPS; i++) {
    const up = clamp(k * CLUMPS * 1.2 - i, 0, 1); if (!up) continue; const beat = (j: number): number => 0.85 + 0.15 * Math.sin(t * 15 + i * 1.7 + j * Math.PI * 2 / 3);
    all.push({ x: NEAR + gap * (i + 0.5), y: [0.75, -0.85, 0.9, -0.25][i] * depth, w: gap * 0.62, h: (34 + 40 * i / (CLUMPS - 1)) * up, tip: [0.62 * beat(0), beat(1), 0.7 * beat(2)], s: [0, 1, 2].map((j) => 4 * Math.sin(t * 11 + i * 2.1 + j * 1.9)) });
  }
  all.sort((a, b) => a.y - b.y);
  // one clump: a round foot on the floor, three points curling up out of it, soft hollows between; `f` its size (the hearts in it are the same shape, smaller)
  const clump = (q: (typeof all)[number], o: number, f: number): void => {
    const w = q.w * f + o, h = q.h * f + o, y = q.y - (1 - f) * 3, [a, b, c] = q.tip, [p, m, r] = q.s.map((v) => v * f); g.moveTo(q.x - w, y - 2);
    g.bezierCurveTo(q.x - w * 1.45, y - h * 0.3, q.x - w * 0.7 + p, y - h * 0.3, q.x - w * 1.05 + p, y - h * a); g.bezierCurveTo(q.x - w * 0.4 + p, y - h * a * 0.8, q.x - w * 0.6, y - h * 0.34, q.x - w * 0.34, y - h * 0.36);
    g.bezierCurveTo(q.x - w * 0.75, y - h * 0.62, q.x + w * 0.15 + m, y - h * 0.68, q.x - w * 0.12 + m * 1.6, y - h * b); g.bezierCurveTo(q.x + w * 0.62 + m, y - h * b * 0.76, q.x + w * 0.2, y - h * 0.5, q.x + w * 0.38, y - h * 0.36);
    g.bezierCurveTo(q.x + w * 0.75, y - h * 0.42, q.x + w * 0.55 + r, y - h * 0.55, q.x + w * 0.85 + r, y - h * c); g.bezierCurveTo(q.x + w * 1.3 + r, y - h * c * 0.7, q.x + w * 1.4, y - h * 0.2, q.x + w, y - 2); g.quadraticCurveTo(q.x, y + 4 * f + o, q.x - w, y - 2); g.closePath();
  };
  const a = g.globalAlpha; for (const q of all) { // each colour only where the next is not, the cold edge a line: whoever stands behind it is seen through it
    g.globalAlpha = a * 0.75; for (const [f, inner, c] of [[1, 0.66, BODY], [0.66, 0.4, LIT], [0.4, 0, DEEP]] as const) { g.fillStyle = c; g.beginPath(); clump(q, 0, f); if (inner) clump(q, 0, inner); g.fill('evenodd'); }
    g.globalAlpha = a; g.strokeStyle = CYAN; g.lineWidth = 1.6; g.lineJoin = 'round'; g.beginPath(); clump(q, 0.8, 1); g.stroke();
  }
  for (let i = 0; i < 9; i++) { const u = (t * 1.7 + i * 0.29) % 1, X = NEAR + (hi - NEAR) * ((i * 0.37 + 0.1) % 1); if ((X - NEAR) / (hi - NEAR) > k) continue; px(X + Math.sin(u * 7 + i) * 3, -26 - u * 52, u < 0.6 ? 3 : 2, u < 0.6 ? 3 : 2, i % 3 ? CYAN : CYAN_L); } // sparks torn off the points
  // the bell itself, over the arm that holds it: a short pipe opening wide at the floor, its rim cold, one lick of fire out of it (BACKLOG 275: three lines side by side were a claw)
  const m = Math.floor(t * 24) % 2; g.save(); g.translate(28, -42); g.rotate(-0.42);
  inked(() => { g.moveTo(-4, -8); g.lineTo(4, -8); g.lineTo(4, 8); g.quadraticCurveTo(5, 16, 12, 20); g.lineTo(-12, 20); g.quadraticCurveTo(-5, 16, -4, 8); g.closePath(); }, LIT);
  px(-5, 0, 10, 3, DEEP); px(-5, 7, 10, 2, DEEP); g.globalAlpha *= 0.9; ell(0, 25, 6, 8 + m * 2, CYAN); ell(0, 24, 3, 5 + m, CYAN_L); g.fillStyle = DEEP; ell(0, 20, 12, 4, CYAN); ell(0, 20, 9, 2.5, DEEP); g.restore();
}
/** One shot, its head at x, y, its tail back along (dx, dy). */
function bullet(x: number, y: number, dx: number, dy: number): void { g.lineCap = 'round'; for (const [w, c] of [[5, CYAN], [3, INK]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x - dx, y - dy); g.lineTo(x, y); g.stroke(); } ell(x, y, 1.5, 1.5, CYAN_L); }

/** The four long shots, over the strip they hit (shadowInk.ts drawRifts): 快枪 six in a row, 加特林 a hail, 致命一枪 one hair-thin line, 星光炮 a beam as thick as its strip. */
export function gunLine(b: Mon, cam: number): void {
  if (!['fanfire', 'gatling', 'deadeye', 'starCannon'].includes(b.mv) || b.state !== 'act') return;
  const A = moveOf(b, b.mv)!, d = b.cdir, x0 = b.x - cam + d * TIP, wall = (d > 0 ? ROOM.w : 0) - cam, y = b.y - UP / 2 - 6, len = Math.abs(wall - x0), u = clamp(b.st / A.active!, 0, 1), half = A.half!;
  if (b.mv === 'fanfire') { for (let i = 0; i < 6; i++) { const v = u * 1.7 - i * 0.14; if (v > 0 && v < 1) bullet(x0 + d * len * v, y + (i % 2 ? 3 : -3), d * 26, 0); } return; }
  if (b.mv === 'gatling') { // no gap in it: long threads over the whole strip, a fire at the barrels that never goes out, spent brass of ink pouring down
    const n = 34, X = x0 - d * 4; g.lineCap = 'butt'; for (const [c, w] of [[CYAN, 3], [CYAN_L, 1]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < n; i++) { const v = (b.st * 3.2 + i / n) % 1; if (v >= b.st * 3.2) continue; const q = X + d * len * v, z = y + ((i * 5) % 9 - 4) * half / 5; g.moveTo(q - d * Math.min(34, len * v), z); g.lineTo(q, z); } g.stroke(); }
    star(X + d * 6, y, 15 + (Math.floor(b.st * 30) % 2) * 6); ell(X + d * 6, y, 5, 5, CYAN_L);
    for (let i = 0; i < 12; i++) { const v = (b.st * 2.4 + i / 12) % 1; if (v < b.st * 2.4) { const q = x0 - d * (34 + 40 * v), z = y + 8 - 30 * v + 95 * v * v; px(q - 3, z - 1, 7, 4, CYAN); px(q - 2, z, 5, 2, BODY); } } return;
  }
  g.save(); const a = g.globalAlpha * (u < 0.6 ? 1 : (1 - u) / 0.4), bar = (h: number, c: string): void => px(Math.min(x0, wall), y - h / 2, len, h, c); g.globalAlpha = a;
  if (b.mv === 'deadeye') { bar(7, SMOKE); bar(5, CYAN); bar(2, CYAN_L); g.strokeStyle = CYAN; g.lineWidth = 2; for (const q of [0, 60, 130]) { g.beginPath(); g.ellipse(x0 + d * (q + 10), y, 3, 11 - q * 0.04 + u * 6, 0, 0, Math.PI * 2); g.stroke(); } }
  else { const h = half * 2; bar(h + 6, SMOKE); bar(h + 2, CYAN); bar(h - 1, BODY); bar(h * 0.5, LIT); bar(h * 0.16, CYAN_L); for (let i = 0; i < 9; i++) px(Math.min(x0, wall) + (i * 131 + b.st * 900) % len, y - h / 2 + 4 + (i * 11) % (h - 8), 40, 1, CYAN_L); inked(() => { for (let i = 0; i < 8; i++) { const q = i % 2 ? 9 : h * 0.9, r = i * Math.PI / 4; g.lineTo(x0 + Math.cos(r) * q, y + Math.sin(r) * q); } }, LIT); ell(x0, y, h * 0.24, h * 0.24, CYAN_L); }
  g.restore();
}

/** Seconds until each circle of `b` goes off; Infinity for the pale shadow still waiting its beat. */
export const left = (b: Mon, A: BossAttack, at: number): number => (b.state === 'act' ? at - b.st : b.ghost ? Infinity : (b.phase === 2 ? A.rageWind ?? A.wind : A.wind) - b.st + at);
/** On its circles before they go off (shadowInk.ts drawInkBursts): shells coming down, 炮台 set up, machines wound tight. */
export function gunFalls(b: Mon, cam: number): void {
  if (!['grenade', 'mortar', 'turret', 'overload'].includes(b.mv)) return;
  const A = moveOf(b, b.mv)!;
  for (const m of b.mk) if (!m.done) {
    const s = left(b, A, m.at), x = m.x - cam, d = Math.sign(m.x - b.x) || b.face;
    if (b.mv === 'turret') turret(x, m.y, b.face, s);
    else if (b.mv === 'overload') cog(x, m.y - 16, 13 + (s < 0.35 ? Math.sin(s * 60) * 2 : 0), game.atime * (s < 0.35 ? 14 : 3));
    else if (s < 0.5) { const big = b.mv === 'mortar', y = m.y - s * (big ? 460 : 300), X = big ? x : x - d * s * 170; if (big) shell(X, y); else grenade(X, y - 8, s, d); }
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
/** A fist of iron: a banded shell with a neck, a fuse spitting, smoke along the way it came. */
function grenade(x: number, y: number, s: number, d: number): void {
  g.lineCap = 'round'; for (const [w, c] of [[9, DEEP], [5, BODY], [2, LIT]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.lineTo(x - d * 24, y - 42); g.stroke(); }
  g.save(); g.translate(x, y); g.rotate(s * 9 * d); ell(0, 0, 10, 10, CYAN); ell(0, 0, 8.5, 8.5, BODY); ell(-2, -3, 4, 3, LIT); px(-8, 1, 17, 3, DEEP); px(-1, -8, 3, 16, DEEP); inked(() => g.rect(-3, -13, 6, 4), LIT); px(0, -18, 2, 5, CYAN); ell(1, -19, 3 + (Math.floor(s * 40) % 2), 3, CYAN_L); g.restore();
}
/** Ink fire at a muzzle. */
function star(x: number, y: number, r: number): void { inked(() => { for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.35 : r, a = i * Math.PI / 4; g.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } }); }
/** A mortar shell, nose down, its fins up. */
function shell(x: number, y: number): void { inked(() => { g.moveTo(x, y); g.quadraticCurveTo(x + 9, y - 10, x + 6, y - 24); g.lineTo(x + 9, y - 32); g.lineTo(x - 9, y - 32); g.lineTo(x - 6, y - 24); g.quadraticCurveTo(x - 9, y - 10, x, y); }, BODY); px(x - 5, y - 22, 3, 13, LIT); px(x - 6, y - 24, 12, 2, CYAN); }
/** A gun on three legs, 26 tall; it shakes just before it bursts. */
function turret(x: number, y: number, f: number, s: number): void {
  x += s < 0.3 ? Math.sin(s * 90) * 1.5 : 0; g.strokeStyle = CYAN; g.lineCap = 'round'; for (const [w, c] of [[6, CYAN], [3.5, BODY]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (const l of [-9, 1, 9]) { g.moveTo(x, y - 12); g.lineTo(x + l, y); } g.stroke(); }
  inked(() => g.rect(f > 0 ? x + 8 : x - 24, y - 22, 16, 6), LIT); inked(() => g.rect(x - 10, y - 25, 20, 13), BODY); px(x - 9, y - 24, 18, 3, LIT); px(x - 9, y - 15, 18, 2, DEEP); px(x + f * 4 - 2, y - 20, 4, 4, CYAN_L);
}
/** A toothed wheel. */
function cog(x: number, y: number, r: number, a: number): void {
  inked(() => { for (let i = 0; i < 32; i++) { const q = a + i * Math.PI / 16, R = i % 4 < 2 ? r : r * 0.74; g.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R); } }, BODY); ell(x, y, r * 0.55, r * 0.55, LIT); ell(x, y, r * 0.38, r * 0.38, CYAN); ell(x, y, r * 0.26, r * 0.26, DEEP);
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
  for (let i = 5; i >= 1; i--) { g.globalAlpha = a * (0.8 - i * 0.12); ell(x - d * (r * 0.5 + i * 11), y + Math.sin(p.t * 9 + i) * 4, r * (0.85 - i * 0.1), r * (0.75 - i * 0.1), i % 2 ? LIT : BODY); }
  g.globalAlpha = a; ell(x, y, r, r, CYAN); ell(x, y, r - 2, r - 2, DEEP); ell(x + d * 2, y - 3, r - 5, r - 6, BODY); ell(x + d * r * 0.2, y - r * 0.4, r * 0.42, r * 0.26, LIT); ell(x + d * r * 0.35, y - r * 0.5, r * 0.14, r * 0.1, CYAN_L); // iron, lit from ahead, a rivetted band round it
  g.save(); g.translate(x, y); g.rotate(p.t * 5 * d); g.strokeStyle = DEEP; g.lineWidth = 4; g.beginPath(); g.ellipse(0, 0, r - 3, r * 0.35, 0, 0, Math.PI); g.stroke(); for (const q of [0.25, 0.5, 0.75]) px(Math.cos(q * Math.PI) * (r - 3) - 1, Math.sin(q * Math.PI) * r * 0.35 - 1, 2, 2, CYAN); g.restore();
}
/** 发条兵: a little soldier of ink at a run, 44 tall, the key in his back turning. */
export function inkSoldier(p: CartProj, cam: number): void {
  const s = Math.sin(p.t * 22), k = Math.cos(p.t * 11); g.save(); g.translate(p.x - cam, p.y - Math.abs(s) * 2); g.scale(Math.sign(p.vx) || 1, 1);
  for (const q of [s, -s]) inked(() => g.rect(-4 + q * 7, -10, 7, 10), DEEP);
  inked(() => g.rect(-20, -23, 9, 2), LIT); inked(() => g.ellipse(-20, -22, 3, 2 + 6 * Math.abs(k), 0, 0, Math.PI * 2), LIT);
  inked(() => g.rect(-11, -30, 21, 20), BODY); px(-10, -29, 5, 18, LIT); px(-10, -14, 19, 2, DEEP); px(-10, -26, 19, 1, DEEP); inked(() => g.rect(-8, -39, 16, 10), DEEP); inked(() => { g.moveTo(-11, -38); g.quadraticCurveTo(0, -51, 11, -38); }, LIT);
  px(2, -36, 4, 4, CYAN_L); inked(() => g.rect(8, -24, 11, 5), BODY); g.restore();
}
/** Behind 双枪连射's run, `gone` px of it: shot going off the other way, two rows of short dashes; and the fire of the gun ahead. */
export function runTrail(gone: number): void { for (let i = 0; i < 9; i++) { const x = -26 - ((i * 34 + game.atime * 420) % 230); if (-x < gone) bullet(x, -44 + (i % 2) * 14, -16, 0); } const j = Math.floor(game.atime * 20) % 2; star(92, -64, j ? 20 : 13); ell(92, -64, 4, 4, CYAN_L); star(-24, -44, j ? 11 : 17); }
