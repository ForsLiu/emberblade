// The 魔法师's 16 skills as 你的影子 does them (BACKLOG 270, docs/ART.md 你的影子学魔法师的招): its long staff, its open hand, what
// flies off them, what comes down on the circles before they go off and what is left of them after. All night ink with a cold
// cyan edge, told apart by shape alone: fire is points licking up, ice straight ridges, lightning a broken line, the well
// rings turning inward. Every reach is read from bosses.json (logic/boss.ts): what is drawn is what hits.
import type { BossAttack } from '../logic/data';
import { ROOM } from '../logic/consts';
import { wellZone } from '../logic/pluck';
import { moveOf } from '../logic/shadowCopy';
import { game } from '../logic/state';
import type { CartProj, Mon, OrbProj } from '../logic/types';
import { clamp } from '../logic/util';
import { ell, g, px, setShades, shadesNow, tinted } from './gfx';
import type { Pose } from './heroSprite';
import { BODY, DEEP, left, LIT } from './shadowGuns';
import { CYAN, CYAN_L, INK, inked, SMOKE } from './shadowInk';

/** Which way round it holds the staff (HeroLook `rifle`; 1 to 4 and -1 are guns): 5 the crystal ahead, 6 the butt ahead (大横斩, 气浪), 7 idle at its side while the hand works: the crystal gone dull (BACKLOG 272). */
export const staffFor = (mv: string): number => (mv === 'mow' || mv === 'gust' ? 6 : HANDS.has(mv) ? 7 : 5);
/** The long staff (sprite units along the arm, about 37 long: 110 px): wood of ink, a crystal split down the middle, cold cyan; `kind`: staffFor. */
export function inkStaff(kind: number): void {
  const wood = '#b9aec6', light = '#ffffff', dark = '#2a2834', was = shadesNow(), dull = kind === 7, edge = (x: number, y: number, w: number, h: number, q = CYAN): void => { const c = dull ? (q === CYAN ? SMOKE : LIT) : q; if (!tinted()) setShades(null); px(x, y, w, h, c); setShades(was); };
  const crystal = (x: number, f: number): void => { // two halves of it, a dark split between, the point ahead
    px(x - (f < 0 ? 3 : 0), -3, 3, 6, dark); edge(x + f * 3 - (f < 0 ? 3 : 0), -4, 3, 3); edge(x + f * 3 - (f < 0 ? 3 : 0), 1, 3, 3); edge(x + f * 6 - (f < 0 ? 2 : 0), -3, 2, 2, CYAN_L); edge(x + f * 6 - (f < 0 ? 2 : 0), 1, 2, 2);
  };
  // held at a third of the way up: any farther out its end went through the floor whenever the arm was down
  if (kind === 6) { px(-7, -1, 34, 2, wood); px(-7, -1, 34, 1, light); px(26, -2, 4, 4, dark); edge(30, -2, 1, 4); edge(25, -2, 1, 4); crystal(-6, -1); return; }
  px(-13, -1, 35, 2, wood); px(-13, -1, 35, 1, light); px(2, -1, 5, 2, dark); edge(-14, -1, 1, 2); crystal(21, 1);
}

/** Its hand does these five, not the staff (bosses.json part 影手). */
const HANDS = new Set(['salamander', 'thunderbird', 'stoneGolem', 'chord', 'gravity']);
/** What a copied 魔法师 skill adds to the pose (shadowMoves.ts copyPose). */
export function staffCopyPose(e: Mon, p: Pose, struck: boolean): void {
  const k = e.mv, j = Math.floor(e.st * 26) % 2;
  if (k === 'iceWolf' && !struck) { p.legA = 9; p.legB = -9; } // down on its haunches before the spring
  if (!struck) return;
  if (k === 'ray') p.lean -= j; else if (k === 'stormCloud') p.arm += Math.sin(e.st * 9) * 0.25;
}

/** A broken line down from (x0, y0) to (x1, y1), `w` thick; `seed` which one. */
function bolt(x0: number, y0: number, x1: number, y1: number, w: number, seed: number): void {
  const n = 6, pts: [number, number][] = []; for (let i = 0; i <= n; i++) { const u = i / n, off = i % n ? (i % 2 ? 1 : -1) * (7 + (seed * 5 + i * 3) % 6) : 0; pts.push([x0 + (x1 - x0) * u + off, y0 + (y1 - y0) * u]); }
  g.lineJoin = 'miter'; g.lineCap = 'butt'; for (const [q, c] of [[w + 4, CYAN], [w + 1.5, INK], [Math.max(1, w * 0.3), CYAN_L]] as const) { g.strokeStyle = c; g.lineWidth = q; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); }
}
/** A tongue of fire standing at x, `h` tall, `w` wide, its tip leaning by `s`. */
function tongue(x: number, h: number, w: number, s: number): void {
  inked(() => { g.moveTo(x - w, 2); g.quadraticCurveTo(x - w * 1.3, -h * 0.45, x + s, -h); g.quadraticCurveTo(x + w * 0.2, -h * 0.55, x + w * 0.9, -h * 0.5); g.quadraticCurveTo(x + w * 1.3, -h * 0.2, x + w, 2); }, BODY);
  g.fillStyle = DEEP; g.beginPath(); g.ellipse(x, -h * 0.16, w * 0.45, h * 0.15, 0, 0, Math.PI * 2); g.fill();
}
/** A ridge of ice from (x, y) up `h`, leaning by `s`: one straight lit face, one dark. */
function ridge(x: number, y: number, w: number, h: number, s: number): void {
  inked(() => { g.moveTo(x - w, y); g.lineTo(x - w * 0.6 + s, y - h * 0.8); g.lineTo(x + s, y - h); g.lineTo(x + w * 0.7 + s, y - h * 0.7); g.lineTo(x + w, y); }, BODY);
  g.fillStyle = LIT; g.beginPath(); g.moveTo(x - w * 0.8, y); g.lineTo(x - w * 0.6 + s, y - h * 0.8); g.lineTo(x + s, y - h); g.lineTo(x - w * 0.1, y); g.closePath(); g.fill();
}

/** Its free hand held out ahead, at its feet facing right, open or shut; `low`: the arm from the side, under the hollow in its chest, which has to be seen to light up (BACKLOG 272). */
export function palm(x1: number, y1: number, open: boolean, low = false): void {
  const x0 = low ? 21 : 10, y0 = low ? -46 : -66, mx = (x0 + x1) / 2, my = Math.max(y0, y1) + 8, line = (w: number, c: string): void => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); };
  line(13, CYAN); line(10, BODY); const a = Math.atan2(y1 - my, x1 - mx);
  for (const [w, c] of [[6, CYAN], [3.5, BODY]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = -2; i <= 2; i++) { const q = a + i * (open ? 0.42 : 0.18), r = open ? 17 : 11; g.moveTo(x1, y1); g.lineTo(x1 + Math.cos(q) * r, y1 + Math.sin(q) * r); } g.stroke(); }
  ell(x1, y1, 7, 7, BODY); ell(x1 - 1, y1 - 2, 3, 2, LIT);
}
/** The hand's part of a move, over the body: raised through the wind-up, then where it does it. */
export function staffHand(e: Mon, A: BossAttack): void {
  if (!HANDS.has(e.mv) || (e.state !== 'wind' && e.state !== 'act' && !(e.state === 'recover' && e.st < 0.25))) return;
  const wind = e.state === 'wind', u = wind ? clamp(e.st / ((e.phase === 2 ? A.rageWind ?? A.wind : A.wind) * 0.6), 0, 1) : 1, k = e.mv;
  if (k === 'salamander') palm(36 + 8 * u, wind ? -48 + 10 * u : -20, !wind, wind); // laid on the floor: it crawls off the palm
  else if (k === 'thunderbird') palm(30 + 6 * u, wind ? -60 - 42 * u : -84, true, wind);
  else if (k === 'stoneGolem') palm(40, wind ? -58 - 36 * u : -46, false, wind);
  else if (k === 'chord') palm(wind ? 42 - 6 * u : 48, wind ? -44 + 9 * u : -56, !wind, wind);
  else palm(42 + 6 * u, wind ? -50 : -62, wind ? u > 0.5 : e.st < (A.drag?.time ?? 0), wind);
}

/** Swings out of its own hands, at its feet facing right, `k` 0 to 1 of the first moment; false: the common swing (shadowMoves.ts). */
export function staffSwing(e: Mon, A: BossAttack, k: number): boolean {
  const [lo, hi, depth, , top] = A.box!, t = game.atime;
  if (e.mv === 'gust') { // the butt up off the floor, the wind a curl of three lines going up with it
    for (let i = 0; i < 3; i++) { const x = hi * (0.45 + 0.2 * i), h = top * (0.95 - 0.2 * i) * k; for (const [w, c] of [[9 - i * 2, CYAN], [6 - i * 2, INK]] as const) { g.strokeStyle = c; g.lineWidth = Math.max(1, w); g.lineCap = 'round'; g.beginPath(); g.moveTo(14 + i * 6, -2); g.quadraticCurveTo(x + 14, -h * 0.15, Math.min(x + 6, hi - 6), -h * 0.65); g.quadraticCurveTo(x + 4, -h, x - 16, -h * 0.94); g.stroke(); } }
    for (let i = 0; i < 6; i++) { const u = (t * 3 + i / 6) % 1; ell(hi * (0.3 + 0.1 * i), -8 - u * top * 0.7 * k, 2.5 * (1 - u) + 1, 2.5 * (1 - u) + 1, i % 2 ? CYAN_L : LIT); }
    return true;
  }
  if (e.mv === 'chord') { // threads pulled tight all at once, low over the floor, ringing
    g.lineCap = 'butt'; for (let i = 0; i < 7; i++) {
      const y = (i - 3) * depth * 0.28 - top * 0.45, amp = (1 - k * 0.6) * 5, wave = (x: number): number => y + Math.sin(x * 0.12 + t * 60 + i * 2) * amp * Math.sin(Math.PI * (x - lo) / (hi - lo));
      for (const [w, c] of [[4, i % 2 ? CYAN : LIT], [1.5, i % 2 ? CYAN_L : INK]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let x = lo * k; x <= hi * k; x += 11) if (x === lo * k) g.moveTo(x, wave(x)); else g.lineTo(x, wave(x)); g.stroke(); }
    }
    for (const x of [lo, hi]) for (const y of [-depth * 0.8, 0, depth * 0.8]) { const X = x * k * 0.97, Y = y - top * 0.45; inked(() => { g.moveTo(X - 5, Y); g.lineTo(X, Y - 5); g.lineTo(X + 5, Y); g.lineTo(X, Y + 5); }, LIT); } // the knots they are tied to
    return true;
  }
  return false;
}

/** 冰狼, over the shadow as it springs: a wolf's head of ink as big as its chest, jaws open, ears back. */
export function wolfHead(e: Mon): void {
  if (e.mv !== 'iceWolf' || (e.state !== 'act' && e.state !== 'wind')) return;
  const act = e.state === 'act', u = act ? 1 : clamp(e.st / 0.5, 0, 1), jaw = act ? 9 + 2 * Math.sin(e.st * 30) : 4, a = g.globalAlpha; g.globalAlpha = a * (act ? 1 : u * 0.8);
  g.save(); g.translate(act ? 20 : 47, act ? -50 : -16); // held at its waist first: the hollow in its chest has to be seen to light up (BACKLOG 272)
  inked(() => { g.moveTo(4, 6); g.lineTo(26, 8 + jaw); g.lineTo(22, 13 + jaw); g.lineTo(0, 17); }, DEEP); // the lower jaw
  inked(() => { g.moveTo(-26, 14); g.lineTo(-34, 2); g.lineTo(-24, 0); g.lineTo(-32, -14); g.lineTo(-14, -9); g.lineTo(-20, -28); g.lineTo(-1, -13); g.lineTo(12, -9); g.lineTo(30, -1); g.lineTo(30, 5); g.lineTo(6, 8); g.lineTo(-4, 18); }, BODY); // ruff, ear, brow, muzzle: straight ridges, it is ice
  g.fillStyle = LIT; g.beginPath(); g.moveTo(-18, -24); g.lineTo(-3, -12); g.lineTo(12, -8); g.lineTo(28, -1); g.lineTo(4, -3); g.lineTo(-12, -6); g.closePath(); g.fill();
  for (const x of [12, 18, 24]) { g.fillStyle = CYAN_L; g.beginPath(); g.moveTo(x - 2, 6); g.lineTo(x + 2, 6); g.lineTo(x, 12); g.closePath(); g.fill(); }
  px(2, -5, 5, 2, CYAN_L); px(29, -1, 3, 3, INK); g.restore(); g.globalAlpha = a;
}
/** Behind 冰狼's run, facing right, `gone` px of it: the marks of its claws, three short cuts of ice a bound, raked back (BACKLOG 272: standing splinters were 冰墙's). */
export function wolfTrail(gone: number): void {
  for (let i = 0; i < 6; i++) { const x = -26 - i * 38; if (-x > gone + 10) break; for (let j = -1; j <= 1; j++) for (const [w, c] of [[5, CYAN], [2.5, LIT]] as const) { const X = x + j * 3, Y = j * 6 + (i % 2) * 4 - 2, l = 20 - i * 2; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'butt'; g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(X - l * 0.5, Y - 6, X - l, Y - 3); g.stroke(); } }
}

/** How long 空间切割's cut takes to close, s, thinner and fainter: it no longer hits (BACKLOG 272: 0.2 s was too short to be seen). */
const SHUT = 0.35;
/** Its two lines, over the strip they hit (shadowInk.ts drawRifts): 扫光 a steady shaft with light running down it, 空间切割 a cut that opens a moment after it is drawn. */
export function staffLine(b: Mon, cam: number): void {
  const past = b.mv === 'slit' && b.state === 'recover' ? b.st / SHUT : 0; if ((b.mv !== 'ray' && b.mv !== 'slit') || (b.state !== 'act' && !(past > 0 && past < 1))) return;
  const A = moveOf(b, b.mv)!, d = b.cdir, x0 = b.x - cam + d * 86, wall = (d > 0 ? ROOM.w : 0) - cam, len = Math.max(0, (wall - x0) * d), u = clamp(b.st / A.active!, 0, 1), a = g.globalAlpha;
  if (b.mv === 'ray') { // the staff's crystal pours it out, held low so that it goes through the hero and not over his head (playtest 270): flat-ended, no wider than its strip
    const h = A.half! * 2 * Math.min(1, b.st / 0.08) * (u > 0.9 ? (1 - u) * 10 : 1), y = b.y - 28, bar = (q: number, c: string): void => px(Math.min(x0, wall), y - q / 2, len, q, c);
    bar(h + 4, SMOKE); bar(h, CYAN); bar(h * 0.8, BODY); bar(h * 0.4, LIT); bar(h * 0.12, CYAN_L);
    for (let i = 0; i < 12; i++) px(x0 + d * ((i * 97 + b.st * 700) % Math.max(1, len)) - 12, y - h * 0.32 + (i * 7) % Math.max(1, Math.floor(h * 0.64)), 24, 1, CYAN_L);
    for (let i = 0; i < 6; i++) { const q = i * Math.PI / 3 + b.st * 3; g.strokeStyle = i % 2 ? CYAN_L : CYAN; g.lineWidth = 2; g.beginPath(); g.moveTo(x0 + Math.cos(q) * 7, y + Math.sin(q) * 7); g.lineTo(x0 + Math.cos(q) * 20, y + Math.sin(q) * 20); g.stroke(); }
    ell(x0, y, 8, h * 0.55, CYAN); ell(x0, y, 5, h * 0.35, CYAN_L); return;
  }
  // the air cut like paper: two torn lips drawn apart, nothing between them
  const y = b.y - 34, gap = past ? 7 * (1 - past) ** 2 : 13 * Math.min(1, u * 4 + 0.3), lip = (s: number, q: number): void => { for (let i = 0; i <= 26; i++) { const v = i / 26; g.lineTo(x0 + d * len * v, y + s * (gap * Math.sin(Math.PI * Math.min(1, v * 1.02)) ** 0.4 * (0.72 + 0.28 * ((i * 7) % 5) / 4) + q)); } };
  const hole = (q: number, c: string): void => { g.fillStyle = c; g.beginPath(); lip(-1, q); for (let i = 26; i >= 0; i--) { const v = i / 26; g.lineTo(x0 + d * len * v, y + gap * Math.sin(Math.PI * Math.min(1, v * 1.02)) ** 0.4 * (0.72 + 0.28 * ((i * 3) % 5) / 4) + q); } g.closePath(); g.fill(); };
  g.globalAlpha = a * (past ? 0.7 * (1 - past) : 1); hole(3.5, LIT); hole(2, CYAN_L); hole(0, '#04050a');
  for (let i = 0; i < 9; i++) px(x0 + d * len * (i + 0.5) / 9 - 1, y - gap * 0.5 + (i * 5) % Math.max(1, Math.floor(gap)), 2, 1, CYAN_L); g.globalAlpha = a; // a few grains of light in the gap: it is torn, not 天洞's stripes
}

/** 引力井 on the floor at the spot it drags to: rings turning inward from as far as it drags, the pit in the middle; it falls in on itself as the drag ends. */
function well(b: Mon, A: BossAttack, cam: number): void {
  const z = wellZone(b, A.drag!); if (!z || (b.state !== 'wind' && b.state !== 'act')) return;
  const T = A.drag!.time, wind = b.state === 'wind', u = wind ? clamp(b.st / (b.phase === 2 ? A.rageWind ?? A.wind : A.wind), 0, 1) : 1, shut = wind || b.ghost && !b.st ? 0 : clamp((b.st - T + 0.18) / 0.18, 0, 1), x = z.x - cam, y = z.y, r = 34 * u * (1 - shut * 0.8), q = z.ry / z.rx, t = game.atime;
  g.lineCap = 'round'; for (let i = 0; i < 9; i++) { // arcs on their way in, each thinner the farther out it still is
    const v = (t * (wind ? 0.35 : 0.9) + i / 9) % 1, R = z.rx * (1 - v) * u * (1 - shut) + r, a = i * 2.4 + v * 5; g.lineWidth = 1 + 3 * v; g.strokeStyle = i % 3 ? CYAN : LIT; g.beginPath(); g.ellipse(x, y, R, R * q, 0, a, a + 1.1 + v); g.stroke();
  }
  ell(x, y, r + 3, (r + 3) * 0.42, CYAN); ell(x, y, r, r * 0.42, DEEP); ell(x, y + 1, r * 0.72, r * 0.28, INK); ell(x, y + 1, r * 0.4, r * 0.14, '#04050a');
}

/** On its circles before they go off (shadowInk.ts drawInkBursts), and 引力井. */
export function staffFalls(b: Mon, cam: number): void {
  const A = moveOf(b, b.mv); if (!A) return; if (b.mv === 'gravity') { well(b, A, cam); return; }
  if (b.mv === 'stormCloud' && b.mk.length) { cloud(b, A, cam); return; }
  if (!['starcall', 'strike', 'fireRain', 'thunderbird', 'stoneGolem', 'iceWall'].includes(b.mv)) return;
  const f = Math.sign(b.face) || 1;
  for (const [i, m] of b.mk.entries()) if (!m.done) {
    const s = left(b, A, m.at), x = m.x - cam, y = m.y;
    if (b.mv === 'strike') { if (s < 0.45) for (let j = 0; j < 3; j++) { const v = Math.floor(s * 24 + j) % 4; if (v < 2) bolt(x + (j - 1) * 13, y - 22 - j * 5, x + (j - 1) * 6, y, 1, j + v); } } // it crackles on the floor
    else if (b.mv === 'iceWall') { if (s < 0.3) for (const o of [-14, 0, 14]) ridge(x + o, y, 5, 9 * (1 - s / 0.3), 0); }
    else if (s < 0.5 && b.mv === 'starcall') { const X = x - f * s * 200, Y = y - 10 - s * 380; for (const [w, c] of [[13, CYAN], [9, BODY], [3, LIT]] as const) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - f * 34, Y - 64); g.stroke(); } star(X, Y, 17, s * 7); }
    else if (s < 0.55 && b.mv === 'fireRain') meteor(x - f * s * 60, y - 12 - s * 400, 21);
    else if (s < 0.5 && b.mv === 'thunderbird') { const v = s / 0.5, zig = v > 0.66 ? 1 : v > 0.33 ? -1 : 0, X = x + zig * 46 * (v > 0.66 ? (v - 0.66) * 3 : v > 0.33 ? 1 : 0) * (i % 2 ? -1 : 1), Y = y - 16 - v * 170; bird(X, Y, i % 2 ? -1 : 1, v); }
    else if (s < 0.6 && b.mv === 'stoneGolem') fist(x, y - Math.max(0, s - 0.05) * 330 * (s < 0.25 ? 1 : 0.6 + 0.1 / s), i % 2 ? -1 : 1);
  }
}
/** 雷云: one low bank of ink over all five circles for as long as any is still to come. */
function cloud(b: Mon, A: BossAttack, cam: number): void {
  const on = b.mk.filter((m) => !m.done); if (!on.length || (b.ghost && b.state === 'wind')) return; const x0 = Math.min(...b.mk.map((m) => m.x)) - cam - 26, x1 = Math.max(...b.mk.map((m) => m.x)) - cam + 26, y = b.mk[0].y - 138, u = b.state === 'wind' ? clamp(b.st / 0.4, 0, 1) : 1, n = Math.max(3, Math.round((x1 - x0) / 26));
  for (const [o, c] of [[2, CYAN], [0, BODY]] as const) { g.fillStyle = c; g.beginPath(); for (let i = 0; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, r = (13 + (i * 5) % 8) * u + o; g.moveTo(x + r, y); g.ellipse(x, y - (i % 2) * 5 + Math.sin(game.atime * 2 + i) * 1.5, r * 1.25, r * 0.8, 0, 0, Math.PI * 2); } g.fill(); }
  g.fillStyle = DEEP; for (let i = 0; i < n; i++) { const x = x0 + (x1 - x0) * (i + 0.5) / n; g.beginPath(); g.ellipse(x, y + 5, 13 * u, 4 * u, 0, 0, Math.PI * 2); g.fill(); }
  for (const m of on) { const s = left(b, A, m.at); if (s < 0.3 && Math.floor(s * 30) % 2) bolt(m.x - cam, y + 8, m.x - cam + 3, y + 34, 1, Math.floor(s * 30)); } // it gathers where the next one comes down
}
/** A four-pointed star of ink, turned by `a`. */
function star(x: number, y: number, r: number, a: number): void { inked(() => { for (let i = 0; i < 8; i++) { const q = i % 2 ? r * 0.42 : r, w = a + i * Math.PI / 4; g.lineTo(x + Math.cos(w) * q, y + Math.sin(w) * q); } }, BODY); ell(x, y, r * 0.3, r * 0.3, CYAN_L); }
/** A ball of fire of ink coming down, its flames streaming up off it. */
function meteor(x: number, y: number, r: number): void {
  const t = game.atime * 20; inked(() => { g.moveTo(x - r, y); for (let i = 0; i < 5; i++) { const q = -r + (i + 0.5) * r * 0.4, h = r * (1.6 + ((i * 3) % 4) * 0.45) + Math.sin(t + i * 2) * 4; g.lineTo(x + q, y - h); g.lineTo(x + q + r * 0.2, y - r * 0.9); } g.lineTo(x + r, y); g.arc(x, y, r, 0, Math.PI); }, BODY);
  ell(x, y, r * 0.7, r * 0.65, DEEP); ell(x - r * 0.25, y + r * 0.2, r * 0.3, r * 0.2, LIT);
}
/** 雷鸟: beak down, wings two broken lines swept up. */
function bird(x: number, y: number, f: number, v: number): void {
  g.save(); g.translate(x, y); g.scale(f, 1); const flap = 10 * Math.sin(v * 14);
  for (const s of [-1, 1]) inked(() => { g.moveTo(s * 3, -12); g.lineTo(s * 17, -24 - flap); g.lineTo(s * 14, -30 - flap); g.lineTo(s * 36, -46 - flap); g.lineTo(s * 24, -26 - flap); g.lineTo(s * 28, -22 - flap); g.lineTo(s * 5, -2); }, LIT);
  inked(() => { g.moveTo(0, 14); g.lineTo(-7, -2); g.lineTo(-6, -20); g.lineTo(-10, -40); g.lineTo(0, -30); g.lineTo(10, -40); g.lineTo(6, -20); g.lineTo(7, -2); }, BODY); px(-4, -3, 3, 3, CYAN_L); px(1, -3, 3, 3, CYAN_L); g.restore();
}
/** 石魔像's fist: four knuckles standing out below, a thumb across them, cracked, its wrist broken rock with gaps between (BACKLOG 272: a square block on a square stub was a crate). */
function fist(x: number, y: number, f: number): void {
  g.save(); g.translate(x, y); g.scale(f, 1);
  for (const [X, Y, r] of [[13, -74, 4], [-9, -66, 5], [7, -58, 7], [-8, -53, 5]] as const) inked(() => { g.moveTo(X - r, Y + r * 0.3); g.lineTo(X - r * 0.3, Y - r); g.lineTo(X + r, Y - r * 0.5); g.lineTo(X + r * 0.7, Y + r * 0.8); g.lineTo(X - r * 0.4, Y + r); }, DEEP); // loose rock for a wrist: small, none over another (BACKLOG 273: two big ones were crates)
  inked(() => { g.moveTo(-31, -14); g.lineTo(-27, -34); g.lineTo(-15, -46); g.lineTo(16, -48); g.lineTo(28, -36); g.lineTo(31, -14); }, BODY); g.fillStyle = LIT; g.beginPath(); g.moveTo(-27, -34); g.lineTo(-15, -46); g.lineTo(16, -48); g.lineTo(21, -43); g.lineTo(-13, -39); g.closePath(); g.fill();
  for (let i = 0; i < 4; i++) { const X = -23 + i * 15.3, d = i === 1 || i === 2 ? 5 : 0; inked(() => { g.moveTo(X - 7, -20); g.lineTo(X - 6, -4 + d); g.lineTo(X - 2, 1 + d); g.lineTo(X + 3, 1 + d); g.lineTo(X + 7, -4 + d); g.lineTo(X + 7, -20); }, i % 2 ? '#3a4880' : BODY); px(X - 4, -18, 8, 3, LIT); } // the fingers, folded
  inked(() => { g.moveTo(-34, -30); g.lineTo(-24, -34); g.lineTo(-4, -24); g.lineTo(-6, -15); g.lineTo(-27, -17); }, LIT); // the thumb over them
  g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(12, -46); g.lineTo(8, -38); g.lineTo(15, -33); g.lineTo(11, -24); g.stroke(); g.restore();
}

/** Ink and dust thrown out low along the floor. */
function chips(r: number, u: number, n: number, h: number): void { for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, x = q * r * (0.3 + 0.9 * u), y = -(h * (0.6 + ((i * 5) % 4) * 0.2)) * 4 * u * (1 - u), s = 6 * (1 - u) + 1; px(x - s / 2 - 1, y - s / 2 - 1, s + 2, s + 2, CYAN); px(x - s / 2, y - s / 2, s, s, i % 2 ? LIT : BODY); } }
const grow = (u: number): number => Math.min(1, u * 6) * (1 - Math.max(0, u - 0.6) / 0.4);
const thin = (u: number, f: () => void): void => { const a = g.globalAlpha; g.globalAlpha = a * (1 - Math.max(0, u - 0.4) / 0.6); f(); g.globalAlpha = a; };
/** What each of its circles leaves as it goes off (`r` its radius, `u` 0 to 1 of the time it stands), like BURST in shadowInk.ts. */
export const STAFF_BURST: Record<string, (r: number, u: number) => void> = {
  starcall: (r, u) => thin(u, () => { for (let i = 0; i < 8; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 8, R = r * Math.min(1, u * 6) * (i % 2 ? 0.75 : 1.15); inked(() => { g.moveTo(Math.cos(a - 0.14) * 8, Math.sin(a - 0.14) * 8); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a + 0.14) * 8, Math.sin(a + 0.14) * 8); }, BODY); } star(0, -6, 13 * (1 - u), u); }),
  strike: (r, u) => thin(u, () => { if (u < 0.6) bolt(6, -215, 0, 0, 7 * (1 - u), Math.floor(u * 9)); chips(r, u, 6, 20); }),
  iceWall: (r, u) => { const h = grow(u); ridge(-r * 0.55, 2, 9, 42 * h, -5); ridge(r * 0.55, 2, 9, 48 * h, 5); ridge(0, 4, 13, 82 * h, 0); },
  stormCloud: (r, u) => thin(u, () => { if (u < 0.5) { bolt(-4, -132, 0, 0, 4 * (1 - u), 2 + Math.floor(u * 9)); bolt(-2, -70, r * 0.7, -26, 1.5, 4); } chips(r, u, 5, 14); }),
  fireRain: (r, u) => { const h = grow(u); for (const [q, H] of [[-0.8, 34], [0.8, 38], [-0.4, 52], [0.42, 56], [0, 72]] as const) tongue(q * r, H * h + 1, 10, Math.sin(u * 14 + q * 5) * 6); },
  thunderbird: (r, u) => thin(u, () => { for (const s of [-1, 1]) bolt(s * r * Math.min(1, u * 5), -26, 0, 0, 3 * (1 - u), s + 3); chips(r, u, 6, 30); }),
  // 引力井 falls in and is thrown back out: a rim shutting, then ink standing up out of the middle
  gravity: (r, u) => { const v = Math.min(1, u * 5); thin(u, () => { g.lineWidth = 4 * (1 - u) + 1; for (const [q, c] of [[1.1, CYAN], [0.75, CYAN_L]] as const) { g.strokeStyle = c; g.beginPath(); g.ellipse(0, 0, r * q * v, r * q * v * 0.4, 0, 0, Math.PI * 2); g.stroke(); } }); const h = grow(u); for (const [q, H] of [[-0.7, 34], [0.7, 38], [-0.36, 58], [0.36, 62], [0, 84]] as const) inked(() => { g.moveTo(q * r - 8, 3); g.quadraticCurveTo(q * r * 0.8, -H * h * 0.4, q * r * 1.25, -H * h); g.quadraticCurveTo(q * r * 0.8 + 5, -H * h * 0.3, q * r + 8, 3); }, BODY); chips(r, u, 9, 40); },
  stoneGolem: (r, u) => { thin(u, () => fist(0, 0, 1)); chips(r, u, 9, 34); },
};

/** 火球: a ball of ink no bigger than it hits, five bent tongues of fire lapping back off it, each its own length and beat (BACKLOG 272: straight ones made a comet of water). */
export function inkFire(p: OrbProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, r = p.A.radius ?? 0, t = p.t * 18; g.save(); g.translate(p.x - cam, p.y - p.z); g.scale(d, 1);
  inked(() => {
    g.moveTo(0, -r); for (let i = 0; i < 5; i++) { // over the ball the tips lick up, as fire does whichever way it goes
      const y0 = -r + i * r * 0.4, y1 = y0 + r * 0.4, l = r * (1.35 + ((i * 3) % 4) * 0.35) + Math.sin(t + i * 2.2) * 6, tip = y0 - r * (0.75 - i * 0.1) + Math.cos(t * 0.8 + i) * 3;
      g.quadraticCurveTo(-l * 0.75, y0 + r * 0.2, -l, tip); g.quadraticCurveTo(-l * 0.7, y1 + r * 0.05, -r * 0.65, y1);
    } g.lineTo(0, r); g.arc(0, 0, r - 1, Math.PI / 2, -Math.PI / 2, true);
  }, BODY);
  g.fillStyle = DEEP; g.beginPath(); g.moveTo(r * 0.7, 0); g.quadraticCurveTo(r * 0.6, r * 0.75, -r * 0.1, r * 0.7); g.quadraticCurveTo(-r * 0.8, r * 0.5, -r * 1.3, -r * 0.35 + Math.sin(t) * 2); g.quadraticCurveTo(-r * 0.5, 0, -r * 0.2, -r * 0.7); g.quadraticCurveTo(r * 0.5, -r * 0.6, r * 0.7, 0); g.fill();
  for (const [x, y, l] of [[0.45, 0.45, 0.9], [0.1, 0.05, 1.15], [0.55, -0.15, 0.6]] as const) { g.fillStyle = LIT; g.beginPath(); g.moveTo(r * x, r * (y + 0.16)); g.quadraticCurveTo(r * (x - l * 0.6), r * (y + 0.12), r * (x - l), r * (y - 0.42) + Math.sin(t + x * 9) * 1.5); g.quadraticCurveTo(r * (x - l * 0.4), r * (y - 0.12), r * x, r * (y - 0.12)); g.fill(); } // three licks inside it: a shine made it glass, a ring an eye
  for (let i = 0; i < 4; i++) { const v = (p.t * 2 + i / 4) % 1, x = -r - v * 46, y = Math.sin(i * 3) * 9 - v * 26, q = 4 * (1 - v) + 1; g.fillStyle = i % 2 ? LIT : CYAN; g.beginPath(); g.moveTo(x - q * 0.6, y); g.lineTo(x, y - q * 1.6); g.lineTo(x + q * 0.6, y); g.closePath(); g.fill(); } g.restore();
}
/** 冰锥: three long awls flying point first one behind another low over the floor, as the hero's own do; the cuts they leave in it sink behind (BACKLOG 272: ridges standing up were 冰墙's, and 冰狼's). Over what they hit, no farther ahead. */
export function inkIce(p: CartProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, [, hi, , , top] = p.A.box!, gone = Math.abs(p.vx) * p.t; g.save(); g.translate(p.x - cam, p.y); g.scale(d, 1);
  for (let i = 0; i < 6; i++) { const back = 16 + i * 17 + (p.x * d % 17 + 17) % 17; if (back > gone + 20) continue; px(hi - back - 10, (i % 2) * 5 - 2, 14 - i, 2, i % 2 ? SMOKE : CYAN); }
  for (const [i, x, y] of [[2, -40, 0.72], [1, -20, 0.2], [0, 0, 0.46]] as const) { // the first ahead of the others, over and under it
    const X = hi + x, Y = -top * y - 4 + Math.sin(p.t * 30 + i * 2) * 0.8, l = 44, w = 6; if (l - x > gone + 60) continue;
    inked(() => { g.moveTo(X, Y); g.lineTo(X - l * 0.3, Y - w); g.lineTo(X - l, Y - w * 0.45); g.lineTo(X - l * 0.88, Y); g.lineTo(X - l, Y + w * 0.6); g.lineTo(X - l * 0.3, Y + w); }, BODY);
    g.fillStyle = LIT; g.beginPath(); g.moveTo(X, Y); g.lineTo(X - l * 0.3, Y - w); g.lineTo(X - l, Y - w * 0.45); g.lineTo(X - l * 0.88, Y); g.closePath(); g.fill(); px(X - l * 0.34, Y - 2, l * 0.3, 1, CYAN_L);
  } g.restore();
}
/** 火蜥蜴: a long low lizard of ink at a crawl, its tail a wave, points of fire all down its back. */
export function inkLizard(p: CartProj, cam: number): void {
  const t = p.t * 16, s = Math.sin(t); g.save(); g.translate(p.x - cam, p.y); g.scale(Math.sign(p.vx) || 1, 1);
  for (const [w, c] of [[9, CYAN], [6, BODY]] as const) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(-14, -9); for (let i = 1; i <= 6; i++) g.lineTo(-14 - i * 6, -9 + Math.sin(t * 0.7 - i * 0.9) * i * 0.9 - i * 0.6); g.stroke(); }
  for (const [x, q] of [[-12, s], [10, -s]] as const) for (const [w, c] of [[6, CYAN], [3.5, DEEP]] as const) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x, -8); g.lineTo(x + 6 * q + 3, -4); g.lineTo(x + 9 * q, 0); g.stroke(); }
  inked(() => { g.moveTo(-18, -8); for (let i = 0; i < 5; i++) { const x = -16 + i * 6.5; g.lineTo(x - 3, -25 - ((i * 3) % 4) * 2.5 - Math.sin(t + i * 1.9) * 2.5); g.lineTo(x + 3.5, -15); } g.lineTo(17, -16); g.lineTo(27, -11); g.lineTo(27, -7); g.lineTo(14, -4); g.lineTo(-14, -4); }, BODY);
  px(-14, -8, 28, 3, LIT); px(19, -13, 3, 3, CYAN_L); px(25, -8, 4, 1, CYAN); g.restore();
}
