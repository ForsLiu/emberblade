// The 刺客's 17 skills as 你的影子 does them (BACKLOG 304, docs/ART.md 你的影子学刺客的招): the 匕首, the chain and the bow in its hands,
// what it throws, what comes down on the circles before they go off and what is left of them after. All night ink with a cold
// cyan edge, told apart by shape alone: a chain is rings one through the next, sand loose dots, a bottle breaks into three-cornered
// shards, a trap is two rows of teeth, an arrow has feathers. Every reach is read from bosses.json (logic/boss.ts): what is drawn is what hits.
import { sunk } from '../logic/boss';
import type { BossAttack } from '../logic/data';
import { ROOM } from '../logic/consts';
import { moveOf } from '../logic/shadowCopy';
import { game, save } from '../logic/state';
import type { CartProj, ChainProj, Mon } from '../logic/types';
import { clamp } from '../logic/util';
import { ell, g, px, setShades, shadesNow, tinted, hang } from './gfx';
import { limb } from './figure';
import type { Pose } from './heroSprite';
import { BODY, DEEP, left, LIT } from './shadowGuns';
import { CYAN, CYAN_L, INK, inked, SMOKE } from './shadowInk';

/** What is in its hand (HeroLook `rifle`; under 9 the guns and staffs): 9 a 匕首, the other hand at work, 10 one in each, 11 the 匕首 with the chain wound on the wrist, 12 the chain swung out straight (大横斩),
 * 13 a 猎人's bow struck with its end, 14 the same at arm's length (大横斩), 15 and up the bow held to shoot, its string drawn `kind - 15` px. */
export function knifeFor(mv: string, e: Mon): number {
  if (save.branch !== 'hunter') return mv === 'mow' ? 12 : mv === 'hookChain' || mv === 'linkChain' ? 11 : HANDS.has(mv) ? 9 : 10;
  if (mv === '') return REST; if (HANDS.has(mv)) return REST + 1;
  if (mv === 'mow') return 14; if (mv === 'jabs' || mv === 'rend' || mv === 'fang' || mv === 'knifeFan' || e.state === 'dead') return 13;
  const A = moveOf(e, mv), w = A ? (e.phase === 2 ? A.rageWind ?? A.wind : A.wind) : 1;
  return 15 + (SHOTS.has(mv) && e.state === 'wind' ? Math.round((mv === 'fullDraw' ? 13 : 8) * clamp(e.st / (w * 0.75), 0, 1)) : 0);
}
/** A 猎人's bow while he does nothing with it (BACKLOG 305c): upright in the hand, unstrung; across the body it was two stripes on it. */
const REST = 40;
const SHOTS = new Set(['arrowRain', 'brand', 'fullDraw']);
/** From the shoulder to the point of the 匕首, sprite px: with the arm straight and the body leaning 8 px into it that is 84 px ahead (bosses.json 影匕); the bow's and the chain's of 大横斩 longer. */
const POINT = 21, LONG = 38;
/** Half of the bow (110 px from end to end). */
const LIMB = 18;
/** A blade `l` long along +x from `x`: straight along the back, the edge coming up to the point, one cold line down it; a 毒牙's bent like a claw, a hump on its back (BACKLOG 305c). */
function inkBlade(x: number, l: number): void {
  const was = shadesNow(), iron = '#d9d4e4', claw = save.branch === 'venom'; for (let i = 0; i < l; i++) { const h = i > l - 3 ? 1 : i > l - 6 ? 2 : claw ? 4 : 3, y = claw ? Math.round(4 * (i / l) ** 2 - 3 * Math.sin((i / l) * Math.PI)) : 0; px(x + i, y - 1, 1, h + (claw ? 1 : 0), iron); if (!tinted()) setShades(null); px(x + i, y + h - (claw ? 0 : 1), 1, 1, i === l - 1 ? CYAN_L : CYAN); setShades(was); }
}
/** The other hand's 匕首, held low behind it, its point back and down (heroSprite.ts turns it). */
/** A 影舞者's shadow, at each wrist: a length of chain hanging straight down (BACKLOG 305c: with its blades alone it was a 毒牙's). */
function dangle(x: number, n: number): void {
  if (save.branch === 'venom') return; const [fx, fy] = hang(), was = shadesNow();
  for (let i = 0; i < n; i++) { const X = Math.round(x + fx * (3 + i * 3)), Y = Math.round(fy * (3 + i * 3)); if (i % 2) px(X, Y, 1, 2, '#d9d4e4'); else { px(X - 1, Y - 1, 3, 3, '#d9d4e4'); if (!tinted()) setShades(null); px(X, Y, 1, 1, INK); px(X - 1, Y + 1, 2, 1, CYAN); setShades(was); } }
}
export function inkOff(): void { dangle(-2, 3); px(-3, -1, 4, 2, '#6a5f74'); px(1, -3, 1, 6, '#2a2834'); inkBlade(2, 10); }
export function inkKnife(kind: number): void {
  const iron = '#d9d4e4', wood = '#6a5f74', dark = '#2a2834', was = shadesNow(), edge = (x: number, y: number, w: number, h: number, c = CYAN): void => { if (!tinted()) setShades(null); px(x, y, w, h, c); setShades(was); };
  if (kind <= 12) {
    if (kind === 12) { // a link seen flat, one on its edge through it, by turns, all of it sagging: straight and all alike it was an arm with windows (BACKLOG 305c)
      const sag = (x: number): number => Math.round(4 * Math.sin(((x - 9) / (LONG - 14)) * Math.PI)); for (let x = 9; x < LONG - 7; x += 7) { const y = sag(x + 2); px(x + 1, y - 2, 3, 1, iron); px(x + 1, y + 1, 3, 1, iron); px(x, y - 1, 1, 2, iron); px(x + 4, y - 1, 1, 2, iron); edge(x + 1, y + 1, 3, 1); px(x + 3, sag(x + 5) - 1, 5, 1, wood); } inkBlade(LONG - 7, 7); return;
    }
    if (kind === 11) for (let i = 0; i < 3; i++) { px(1 + i * 3, -3, 2, 6, iron); edge(1 + i * 3, 3, 2, 1); }
    px(6, -1, 4, 2, wood); px(10, -3, 1, 6, dark); inkBlade(11, POINT - 11); if (kind === 10) dangle(5, 5); return;
  }
  if (kind >= REST) { const [fx, fy] = hang(); g.save(); g.translate(kind > REST ? 20 : 12, 0); /* held out behind while the other hand is busy */ g.rotate(Math.atan2(fy, fx) - Math.PI / 2); inkBow(4, 0, 0, false, false); g.restore(); return; }
  const along = kind < 15, at = kind === 14 ? LONG - LIMB : along ? POINT - LIMB : 9, pull = along ? 0 : kind - 15, bend = 4 + pull * 0.35;
  inkBow(bend, at, pull, along, true);
}
/** The bow, its middle `at` px along +x: stretched out along the arm, no string to be seen (with one it was a long hoop, BACKLOG 305c), or across it, the string drawn `pull`. */
function inkBow(bend: number, at: number, pull: number, along: boolean, strung: boolean): void {
  const iron = '#d9d4e4', wood = '#6a5f74', dark = '#2a2834', was = shadesNow(), edge = (x: number, y: number, w: number, h: number, c = CYAN): void => { if (!tinted()) setShades(null); px(x, y, w, h, c); setShades(was); };
  // `u` along the bow from its middle
  const dot = (u: number, v: number, w: number, h: number, c: string, cold = false): void => { const [x, y, a, b] = along ? [at + u, v, w, h] : [at + v, u, h, w]; if (cold) edge(x, y, a, b, c); else px(x, y, a, b, c); };
  const wide = (u: number): number => Math.round(bend * (1 - (u / 14) ** 2));
  for (let u = -14; u <= 14; u++) { dot(u, wide(u), 1, 3, Math.abs(u) < 3 ? dark : wood); dot(u, wide(u) + 3, 1, 1, CYAN, true); }
  for (const s of [-1, 1]) { dot(s > 0 ? 14 : -LIMB, -1, 4, 3, iron); dot(s > 0 ? LIMB - 1 : -LIMB, -2, 1, 1, CYAN_L, true); } // a blade bound to each end
  if (along || !strung) return;
  for (let i = 0; i <= 14; i++) { const v = -pull * (1 - i / 14); dot(i, v, 1, 1, CYAN, true); dot(-i, v, 1, 1, CYAN, true); }
  if (pull > 0) { px(at - pull, -1, pull + 13, 2, iron); edge(at + 13, -2, 2, 4); edge(at + 15, -1, 2, 2, CYAN_L); px(at - pull, -2, 4, 4, wood); }
}

/** Its other hand does these, not the 匕首 (bosses.json part 影手). */
const HANDS = new Set(['sand', 'acid', 'numbDart', 'beartrap', 'blastTrap']);
/** How far round 扫腿's leg is, 0 to 1: all the way as it strikes, both sides at once; out ahead from then on. */
const swept = (e: Mon): number => (e.state === 'act' ? clamp(e.st / (moveOf(e, 'sweep')?.hitAt ?? 0.05), 0, 1) : 1);
/** The wind of it on the floor, from its tail to the toes (radians, 0 ahead): before him and behind as it strikes, then the tail draws in till the move is over. */
export function sweepArc(e: Mon): [number, number] {
  const A = moveOf(e, 'sweep'), at = A?.hitAt ?? 0.05, u = e.state === 'act' ? clamp((e.st - at) / ((A?.active ?? 0.2) - at), 0, 1) : 1, a1 = Math.PI * 2 * swept(e); return [a1 - Math.min(a1, Math.PI * (1.5 - 0.6 * u)), a1];
}
/** What a copied 刺客 skill adds to the pose (shadowMoves.ts copyPose). */
export function knifeCopyPose(e: Mon, p: Pose, struck: boolean): void {
  const k = e.mv;
  if (k === 'fang' && !struck) { p.legA = 9; p.legB = -9; }
  if (k === 'slipBehind') p.sink = sunk(e);
  if (k === 'sweep' && !struck) { p.legA = -19; p.liftA = 5; p.legB = 5; } // coiled: the leg drawn far back, all its weight on the other (BACKLOG 305c)
  if (!struck) return;
  if (k === 'sweep') { p.legA = Math.round(21 * Math.cos(Math.PI * 2 * swept(e))); p.liftA = 2; p.legB = 0; } // the leg all the way round, low; it stays out ahead till he gets up
  else if (k === 'jabs') { const u = Math.abs(Math.sin(e.st * 26)); p.arm = 0.04 + 0.12 * Math.sin(e.st * 17); p.lean = 2 + 6 * u; }
  else if (k === 'fang') p.arm = 0.05;
}
/** Its other arm, in its own picture's big pixels and its body's colours: out of the shoulder (`y0`), down to the elbow, up to the hand at (x1, y1); the fingers spread or shut (playtest 304: a smooth pale tube was a hose, a third arm). */
function arm(y0: number, x1: number, y1: number, open: boolean): void {
  const B = 3, ax = 6, ay = y0 / B, hx = Math.round(x1 / B), hy = Math.round(y1 / B), ex = Math.round((ax + hx) / 2), ey = Math.round(Math.max(ay, hy) + 2), F = ['#46528a', '#35406e', '#232b4a'] as const, D = [INK, INK, INK] as const;
  g.save(); g.scale(B, B); limb(ax, ay, ex, ey, 6, 6, D); limb(ex, ey, hx - 1, hy, 6, 5, D); px(hx - 3, hy - 3, 6, 6, INK);
  limb(ax, ay, ex, ey, 4, 4, F); limb(ex, ey, hx - 1, hy, 4, 3, F); px(hx - 2, hy - 2, 4, 4, F[1]); px(hx - 2, hy - 2, 4, 1, F[0]);
  if (open) for (const [x, y, w, h] of [[2, -5, 1, 3], [3, -3, 3, 1], [3, -1, 4, 1], [3, 1, 3, 1], [-1, 2, 1, 2]]) { px(hx + x - 0.5, hy + y - 0.5, w + 1, h + 1, INK); px(hx + x, hy + y, w, h, F[0]); }
  else { for (let i = 0; i < 3; i++) px(hx + 2, hy - 2 + i * 2, 2, 1, F[0]); px(hx - 1, hy + 2, 3, 1, F[2]); }
  px(hx - 2, hy + 2, 3, 1, CYAN); g.restore();
}
/** The hand's part of a move, over the body: raised through the wind-up, then thrown open. */
export function knifeHand(e: Mon, A: BossAttack): void {
  if (!HANDS.has(e.mv) || (e.state !== 'wind' && e.state !== 'act' && !(e.state === 'recover' && e.st < 0.25)) || (e.state === 'act' && e.st > 0.5)) return;
  const wind = e.state === 'wind', u = wind ? clamp(e.st / ((e.phase === 2 ? A.rageWind ?? A.wind : A.wind) * 0.6), 0, 1) : 1, k = e.mv;
  if (k === 'sand') { arm(wind ? -52 : -60, wind ? 46 : 57, wind ? -38 : -56, !wind); if (wind) for (let i = 0; i < 5; i++) { const v = (e.st * 2 + i / 5) % 1; px(42 + i * 3, -30 + v * 24, 3, 3, i % 2 ? CYAN : LIT); } } // it runs through its fingers
  else if (k === 'acid') { arm(-58, wind ? 45 : 54, wind ? -52 - 38 * u : -48, !wind); if (wind) for (let i = -1; i <= 1; i++) bottle(46 + i * 12, -72 - 38 * u - (i ? 0 : 5), i * 0.35, 0.8); }
  else if (k === 'numbDart') { arm(wind ? -52 : -58, wind ? 48 - 6 * u : 57, wind ? -46 : -40, false); if (wind) needle(58 - 6 * u, -44, 30); }
  else if (k === 'beartrap') { arm(wind ? -57 : -45, wind ? 45 : 54, wind ? -50 - 14 * u : -27, !wind); if (wind) { g.save(); g.translate(48, -60 - 14 * u); jaws(17, 0.35); g.restore(); } }
  else arm(wind ? -42 : -36, wind ? 42 : 48, wind ? -45 + 24 * u : -9, !wind); // 爆炸陷阱: pressed into the floor
}

/** Swings out of its own hands, at its feet facing right, `k` 0 to 1 of the first moment; false: the common swing (shadowMoves.ts). */
export function knifeSwing(e: Mon, A: BossAttack, k: number): boolean {
  const [lo, hi, depth, , top] = A.box!, t = e.state === 'act' ? e.st : A.active ?? 0;
  if (e.mv === 'sweep') { // the leg's track low over the floor: thick by the foot, thinning to nothing behind it, streaks and not a ring
    const [a0, a1] = sweepArc(e), rx = (hi - lo) / 2 - 3, ry = depth * 0.8, n = 22, span = a1 - a0; // its head at the toes (BACKLOG 305c: a whole ring was a ripple on the floor)
    inked(() => { for (let i = 0; i <= n; i++) { const a = a1 - span * i / n; g.lineTo(Math.cos(a) * rx, Math.sin(a) * ry - top * 0.3); } for (let i = n; i >= 0; i--) { const a = a1 - span * i / n, q = 1 - 0.3 * (1 - i / n); g.lineTo(Math.cos(a) * rx * q, Math.sin(a) * ry * q - top * 0.3); } }, BODY);
    for (let i = 0; i < 7; i++) { const a = a1 - 0.12 - i * 0.2, q = 0.72 + (i % 3) * 0.12, s = 5 - i * 0.5; ell(Math.cos(a) * rx * q, Math.sin(a) * ry * q - 2 - (i % 3) * 3, s, s * 0.6, i % 2 ? SMOKE : LIT); } return true; // dust off the floor behind the foot
  }
  if (e.mv === 'jabs') { // three knives one over another, each with its guard and grip, thrust as far as it reaches and drawn back (BACKLOG 305c: slivers with no knife to them were speed lines)
    for (let i = 0; i < 3; i++) { const u = (t * 5 + i / 3) % 1, x1 = hi - 1 - (u < 0.55 ? 0 : 26 * Math.sin((u - 0.55) / 0.45 * Math.PI)); g.save(); g.translate(x1, -24 - i * 17); g.rotate(-Math.PI / 2 + (i - 1) * 0.07); blade(0, 0, 0, 30); g.restore(); }
    return true;
  }
  if (e.mv === 'linkChain') { // one length of chain sweeping the floor from its far side round to the near one
    const a1 = -1.25 + 1.5 * k, n = 13, y0 = -10; for (let j = 3; j >= 1; j--) { g.strokeStyle = j === 1 ? CYAN : SMOKE; g.lineWidth = 2; g.beginPath(); g.ellipse(0, y0, hi - 4 - j * 5, depth * 0.95 - j, 0, Math.max(-1.25, a1 - 0.9), a1 - 0.08); g.stroke(); }
    const pts: [number, number][] = []; for (let i = 0; i <= n; i++) { const u = i / n, a = a1 - 0.35 * (1 - u); pts.push([44 + (Math.cos(a) * (hi - 6) - 44) * u, y0 - 36 * (1 - u) ** 2 + Math.sin(a) * depth * 0.9 * u]); }
    links(pts, 5); const [x, y] = pts[n]; ell(x, y, 6, 5, CYAN); ell(x, y, 4.5, 3.5, LIT); return true;
  }
  if (e.mv === 'sand') { // a fan of loose dots, thinner the farther out: no cloud, no edge
    for (let i = 0; i < 46; i++) { const r = 0.25 + 0.75 * ((i * 29) % 46) / 46, a = (((i * 17) % 23) / 22 - 0.5) * 1.1, u = Math.min(1, k * (0.6 + 0.5 * ((i * 7) % 5) / 4)), x = 44 + (hi - 47) * r * u, y = -50 + a * (18 + 44 * r * u) + 14 * r * r * u, q = 4 - 2 * r; px(x - 1, y - 1, q + 2, q + 2, i % 9 ? SMOKE : CYAN); px(x, y, q, q, i % 3 ? BODY : LIT); /* (grains, not splinters of ice: BACKLOG 305d) */ }
    return true;
  }
  if (e.mv === 'rend') { // left, right: three claws' cuts one way, then three across them
    for (const s of [1, -1]) { const v = clamp(k * 2 - (s > 0 ? 0 : 1), 0, 1); if (!v) continue; for (let i = 0; i < 3; i++) { const x0 = 32 + i * 13, y0 = -top * (s > 0 ? 0.95 : 0.12), x1 = x0 + 24 * v, y1 = y0 + s * top * 0.78 * v, xm = Math.min(hi - 4, (x0 + x1) / 2 + 11), ym = (y0 + y1) / 2; inked(() => { g.moveTo(x0, y0); g.quadraticCurveTo(xm, ym, x1, y1); g.quadraticCurveTo(xm - 8, ym, x0, y0); }, s > 0 ? BODY : LIT); } }
    return true;
  }
  return false;
}

/** Rings one through the next along `pts`: one seen flat, one on its edge; `r` how long a link is. */
function links(pts: readonly [number, number][], r: number): void {
  const L: [number, number, number][] = []; let rest = 0;
  for (let i = 1; i < pts.length; i++) { const [x0, y0] = pts[i - 1], [x1, y1] = pts[i], d = Math.hypot(x1 - x0, y1 - y0), a = Math.atan2(y1 - y0, x1 - x0); for (; rest <= d; rest += r * 1.7) L.push([x0 + (x1 - x0) * rest / (d || 1), y0 + (y1 - y0) * rest / (d || 1), a]); rest -= d; }
  // one path a colour (BACKLOG 188): the flat ones are holes through, the others bars
  const path = (odd: boolean, rx: number, ry: number): void => { g.beginPath(); L.forEach(([x, y, a], i) => { if (!!(i % 2) !== odd) return; g.moveTo(x + Math.cos(a) * rx, y + Math.sin(a) * rx); g.ellipse(x, y, rx, ry, a, 0, Math.PI * 2); }); };
  for (const [w, c] of [[5, CYAN], [2.5, BODY]] as const) { g.strokeStyle = c; g.lineWidth = w; path(false, r, r * 0.62); g.stroke(); }
  g.fillStyle = CYAN; path(true, r + 1, 2.6); g.fill(); g.fillStyle = LIT; path(true, r, 1.5); g.fill();
}
/** 锁链钩: a chain dead straight along the row, a hook of two claws bent back at its end, shut once it has the hero. */
export function inkChain(p: ChainProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, x0 = p.owner.x + d * 46 - cam, x1 = p.x - cam, y1 = p.y - p.z, y0 = p.y - 66; if ((x1 - x0) * d > 4) links([[x0, y0], [x0 + (x1 - x0) * 0.25, y1 - (y1 - y0) * 0.2], [x1 - d * 8, y1]], 5);
  g.save(); g.translate(x1, y1); g.scale(d, 1); const o = p.drag > 0 ? 7 : 15;
  // a grapnel: the shank, and out of its head two flukes bent back towards the chain, barbed at the tip (two rings and a point were a pair of scissors, BACKLOG 305c)
  for (const s of [-1, 1]) inked(() => { g.moveTo(8, 0); g.quadraticCurveTo(12, s * o * 0.9, -6, s * (o + 2)); g.lineTo(-13, s * (o + 1)); g.lineTo(-7, s * (o - 4)); g.quadraticCurveTo(3, s * o * 0.6, 0, 0); }, LIT);
  inked(() => { g.moveTo(-16, -2.5); g.lineTo(6, -3.5); g.lineTo(12, 0); g.lineTo(6, 3.5); g.lineTo(-16, 2.5); }, BODY); g.restore();
}

/** An arrow along +x, its point at the origin, `l` long and `w` half thick: a head, a shaft, two feathers. */
function arrow(l: number, w: number): void {
  inked(() => { g.moveTo(0, 0); g.lineTo(-w * 3, -w * 1.5); g.lineTo(-w * 2.4, -w * 0.45); g.lineTo(-l + w * 3, -w * 0.45); g.lineTo(-l, -w * 1.6); g.lineTo(-l - w, -w * 1.6); g.lineTo(-l + w, 0); g.lineTo(-l - w, w * 1.6); g.lineTo(-l, w * 1.6); g.lineTo(-l + w * 3, w * 0.45); g.lineTo(-w * 2.4, w * 0.45); g.lineTo(-w * 3, w * 1.5); }, BODY);
  g.fillStyle = LIT; g.beginPath(); g.moveTo(0, 0); g.lineTo(-w * 3, -w * 1.5); g.lineTo(-w * 2.4, 0); g.closePath(); g.fill(); px(-l + w * 3, -1, l - w * 6, 1, CYAN_L);
}
/** 标记箭: one thick arrow, as high over the floor as it hits. */
export function inkArrow(p: CartProj, cam: number): void {
  const d = Math.sign(p.vx) || 1, [, hi, , lo, top] = p.A.box!, gone = Math.abs(p.vx) * p.t; g.save(); g.translate(p.x - cam, p.y - (lo + top) / 2); g.scale(d, 1);
  for (const y of [-7, 0, 7]) { const l = Math.min(gone, y ? 34 : 62); px(hi - 62 - l, y, l, y ? 1 : 2, y ? CYAN : SMOKE); }
  g.translate(hi, 0); arrow(58, 7); g.restore();
}
/** A thin needle along +x from (x, y), `l` long. */
function needle(x: number, y: number, l: number): void { px(x - 1, y - 2, l + 2, 5, CYAN); px(x, y - 1, l, 3, INK); px(x + l * 0.3, y, l * 0.7, 1, CYAN_L); px(x - 5, y - 3, 6, 7, CYAN); px(x - 4, y - 2, 4, 5, LIT); }

/** How long 蓄力射击's light takes to go out, s. */
const SHUT = 0.25;
/** Its two lines, over the strip they hit (shadowInk.ts drawRifts): 蓄力射击 one great arrow through everything, 麻痹针 a needle on a hair of light. */
export function knifeLine(b: Mon, cam: number): void {
  if (b.mv !== 'numbDart' && b.mv !== 'fullDraw') return; const past = b.state === 'recover' ? b.st / SHUT : 0; if (b.state !== 'act' && !(past > 0 && past < 1)) return;
  const A = moveOf(b, b.mv)!, d = b.cdir, x0 = b.x - cam + d * 60, wall = (d > 0 ? ROOM.w : 0) - cam, len = Math.max(0, (wall - x0) * d), u = past ? 1 : clamp(b.st / A.active! * 1.1, 0, 1), a = g.globalAlpha, h = A.half!;
  g.save(); g.translate(x0, b.y - 30); g.scale(d, 1); const tip = Math.max(30, len * u);
  if (b.mv === 'numbDart') { g.globalAlpha = a * (1 - past); for (let x = tip - 74, i = 0; x > 0 && i < 40; x -= 26, i++) px(Math.max(0, x), -1 + (i % 2), Math.min(x + 18, 18), i % 2 ? 1 : 2, i % 2 ? CYAN : CYAN_L); g.globalAlpha = a; if (!past) { g.save(); g.translate(tip - 60, 0); g.scale(1.6, 1.6); needle(0, 0, 37); for (const s of [-1, 1]) inked(() => { g.moveTo(-4, 0); g.lineTo(-14, s * 7); g.lineTo(-8, 0); }, LIT); g.restore(); } } // a big needle with a tuft, broken streaks after it: one unbroken line was all there was to see (BACKLOG 305c)
  else { // the shaft as wide as its strip, torn at the tail, the head at its front
    g.globalAlpha = a * (1 - past); const w = h * (1 - past * 0.7);
    inked(() => { g.moveTo(0, 0); g.lineTo(-10, -w); for (let i = 0; i < 3; i++) { g.lineTo(18 + i * 16, -w * 0.9); g.lineTo(10 + i * 16, -w * 0.45); } g.lineTo(tip - 34, -w * 0.5); g.lineTo(tip - 40, -w); g.lineTo(tip, 0); g.lineTo(tip - 40, w); g.lineTo(tip - 34, w * 0.5); for (let i = 2; i >= 0; i--) { g.lineTo(10 + i * 16, w * 0.45); g.lineTo(18 + i * 16, w * 0.9); } g.lineTo(-10, w); }, BODY);
    px(20, -2, Math.max(0, tip - 50), 4, LIT); px(30, 0, Math.max(0, tip - 60), 1, CYAN_L);
    for (let i = 0; i < 6; i++) { const x = (i * 131 + b.st * 900) % Math.max(1, tip); px(x, (i % 2 ? -1 : 1) * w * 0.8, 26, 1, CYAN); }
  }
  g.restore(); g.globalAlpha = a;
}

/** Behind 蛇吻's run, facing right, `gone` px of it: one long body winding low over the floor, thin at the tail, scales down its back. */
export function fangTrail(gone: number): void {
  const n = 26, l = Math.min(gone + 20, 170), pts = Array.from({ length: n + 1 }, (_, i) => { const u = i / n; return [-6 - u * l, -16 + 13 * u + Math.sin(u * 11 - game.atime * 14) * 7 * u, 9 * (1 - u) + 1] as const; });
  for (const [o, c] of [[2, CYAN], [0, BODY]] as const) { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y, r], i) => (i ? g.lineTo(x, y - r - o) : g.moveTo(x, y - r - o))); for (let i = n; i >= 0; i--) g.lineTo(pts[i][0], pts[i][1] + pts[i][2] + o); g.closePath(); g.fill(); }
  for (let i = 2; i < n - 4; i += 3) { const [x, y, r] = pts[i]; inked(() => { g.moveTo(x - 4, y); g.lineTo(x, y - r * 0.6); g.lineTo(x + 4, y); g.lineTo(x, y + r * 0.6); }, LIT); }
}

/** The two rows of teeth of a trap lying on the floor, `r` half as wide; `shut` 0 flat open to 1 closed. */
function jaws(r: number, shut: number): void {
  const n = 5; for (const s of [-1, 1]) { const a = (1 - shut) * 1.35, tip = (i: number): [number, number] => { const u = i / n * 2 - 1, x = u * r, bow = Math.sqrt(Math.max(0, 1 - u * u)); return [x, s * bow * r * 0.42 * Math.sin(a) * 1.05 - bow * r * 0.8 * Math.cos(a)]; };
    inked(() => { g.moveTo(-r, 0); for (let i = 0; i <= n; i++) { const [x, y] = tip(i); g.lineTo(x, y); if (i < n) { const [q, v] = tip(i + 0.5); g.lineTo(q, v + (shut > 0.5 ? r * 0.28 : -s * r * 0.24)); } } g.lineTo(r, 0); g.lineTo(r * 0.6, s > 0 ? 3 : 1); g.lineTo(-r * 0.6, s > 0 ? 3 : 1); }, s < 0 ? BODY : LIT); }
  px(-r - 3, -2, 5, 5, CYAN_L); px(r - 2, -2, 5, 5, CYAN_L);
}
/** A bottle, its neck up, turned by `a`. */
function bottle(x: number, y: number, a: number, k = 1): void {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(k, k); inked(() => { g.moveTo(-3, -17); g.lineTo(3, -17); g.lineTo(3, -9); g.quadraticCurveTo(11, -4, 10, 5); g.quadraticCurveTo(8, 12, 0, 12); g.quadraticCurveTo(-8, 12, -10, 5); g.quadraticCurveTo(-11, -4, -3, -9); }, BODY);
  px(-4, -20, 8, 4, LIT); g.fillStyle = DEEP; g.beginPath(); g.ellipse(0, 5, 7, 5, 0, 0, Math.PI); g.fill(); px(-6, -2, 2, 7, CYAN_L); g.restore();
}
/** A 匕首 falling, its point down along `a` (0: straight down). */
function blade(x: number, y: number, a: number, l = 30): void {
  g.save(); g.translate(x, y); g.rotate(a); inked(() => { g.moveTo(0, 0); g.lineTo(-4, -8); g.lineTo(-3.5, -l); g.lineTo(3.5, -l); g.lineTo(4, -8); }, LIT); inked(() => { g.moveTo(-7, -l); g.lineTo(7, -l); g.lineTo(7, -l - 3); g.lineTo(2, -l - 3); g.lineTo(2, -l - 13); g.lineTo(-2, -l - 13); g.lineTo(-2, -l - 3); g.lineTo(-7, -l - 3); }, BODY); g.restore();
}

/** On its circles before they go off (shadowInk.ts drawInkBursts). */
export function knifeFalls(b: Mon, cam: number): void {
  const A = moveOf(b, b.mv); if (!A || !KNIFE_BURST[b.mv]) return; const f = Math.sign(b.face) || 1, hx = b.x - cam + f * 38, hy = b.y - 80;
  if (b.mv === 'slipBehind') { const k = sunk(b); if (k > 0) pool(b.x - cam, b.y, 34 * k); }
  for (const m of b.mk) if (!m.done) {
    const s = left(b, A, m.at), x = m.x - cam, y = m.y, u = 1 - s / 0.55; // (thrown: `u` 0 out of its hand, 1 down)
    if (b.mv === 'knifeFan') { if (s < 0.4) for (const o of [-20, 0, 20]) blade(x + o - f * s * 260, y - s * 520 + (o ? -3 : 3), -f * 0.46, 26); }
    else if (b.mv === 'acid') { if (u > 0) bottle(hx + (x - hx) * u, hy + (y - 10 - hy) * u - Math.sin(Math.PI * u) * 46, f * u * 9); }
    else if (b.mv === 'beartrap') { if (u > 0 && s > 0.2) { g.save(); g.translate(hx + (x - hx) * Math.min(1, u * 1.6), hy + (y - hy) * Math.min(1, u * 1.6) - Math.sin(Math.PI * Math.min(1, u * 1.6)) * 30); jaws(18, 0.15); g.restore(); } else if (u > 0) { g.save(); g.translate(x, y); jaws(22, 0); g.restore(); } }
    else if (b.mv === 'arrowRain') { if (s < 0.4) for (const o of [-13, 11]) { g.save(); g.translate(x + o - f * s * 90, y - s * 620 + (o > 0 ? 4 : -4)); g.rotate(Math.PI / 2 - f * 0.14); arrow(40, 4); g.restore(); } }
    else if (b.mv === 'shadowKill') { if (s < 0.4) { pool(x, y, A.radius! * 0.7 * (1 - s / 0.4)); if (s < 0.14) spike(x, y, 12, 26 * (1 - s / 0.14), 0); } }
    else if (b.mv === 'blastTrap') { if (b.state === 'act' || b.ghost) keg(x + (Math.sign(b.x - m.x) || 1) * 32 /* inside its circle, beside him who stands on the middle of it (BACKLOG 305c) */, y, s); }
    else if (b.mv === 'slipBehind' && s < 0.45) pool(x, y, A.radius! * (1 - s / 0.45));
  }
}
/** A pool of ink on the floor, a ripple running out over it. */
function pool(x: number, y: number, r: number): void { if (r < 2) return; const v = (game.atime * 1.6) % 1; ell(x, y, r + 2, r * 0.42 + 2, CYAN); ell(x, y, r, r * 0.42, INK); g.strokeStyle = LIT; g.lineWidth = 1; g.beginPath(); g.ellipse(x, y, r * v, r * 0.42 * v, 0, 0, Math.PI * 2); g.stroke(); }
/** 爆炸陷阱 lying there: a squat pot bound with two hoops, its fuse a cold spark running faster and faster. */
function keg(x: number, y: number, s: number): void {
  const on = Math.floor(8 / Math.max(0.12, s)) % 2; inked(() => { g.moveTo(x - 13, y + 2); g.quadraticCurveTo(x - 18, y - 11, x - 9, y - 19); g.lineTo(x + 9, y - 19); g.quadraticCurveTo(x + 18, y - 11, x + 13, y + 2); }, BODY);
  px(x - 15, y - 13, 30, 2, LIT); px(x - 14, y - 4, 28, 2, LIT); px(x - 5, y - 23, 10, 4, DEEP); for (let i = 0; i < 5; i++) px(x + 2 + i * 2, y - 25 - i * 2 + (i % 2), 2, 2, SMOKE); const q = 1 - clamp(s / 1.1, 0, 1); ell(x + 11 - q * 9, y - 33 + q * 8, on ? 4 : 2.5, on ? 4 : 2.5, CYAN); ell(x + 11 - q * 9, y - 33 + q * 8, 1.5, 1.5, CYAN_L);
}
/** A thorn of shadow up out of the floor, leaning by `s`, a lit face down its one side. */
function spike(x: number, y: number, w: number, h: number, s: number): void { inked(() => { g.moveTo(x - w, y + 2); g.quadraticCurveTo(x - w * 0.35, y - h * 0.4, x + s, y - h); g.quadraticCurveTo(x + w * 0.5, y - h * 0.35, x + w, y + 2); }, BODY); g.fillStyle = LIT; g.beginPath(); g.moveTo(x - w * 0.5, y); g.quadraticCurveTo(x - w * 0.15, y - h * 0.4, x + s, y - h); g.lineTo(x - w * 0.05, y); g.closePath(); g.fill(); }
const grow = (u: number): number => Math.min(1, u * 7) * (1 - Math.max(0, u - 0.6) / 0.4), thin = (u: number, f: () => void): void => { const a = g.globalAlpha; g.globalAlpha = a * (1 - Math.max(0, u - 0.4) / 0.6); f(); g.globalAlpha = a; };
/** Three-cornered bits flung up and out. */
function shards(r: number, u: number, n: number, h: number): void { for (let i = 0; i < n; i++) { const q = i / (n - 1) * 2 - 1, x = q * r * (0.25 + 0.95 * u), y = -h * (0.5 + ((i * 5) % 4) * 0.2) * 4 * u * (1 - u) - 3, s = 6 * (1 - u) + 2, a = i * 2 + u * 6; inked(() => { for (let j = 0; j < 3; j++) g.lineTo(x + Math.cos(a + j * 2.1) * s, y + Math.sin(a + j * 2.1) * s); }, i % 2 ? LIT : BODY); } }
/** What each of its circles leaves as it goes off (`r` its radius, `u` 0 to 1 of the time it stands), like BURST in shadowInk.ts. */
export const KNIFE_BURST: Record<string, (r: number, u: number) => void> = {
  knifeFan: (r, u) => thin(u, () => { for (const [q, a] of [[-0.62, -0.3], [0.62, 0.3], [0, 0]] as const) blade(q * r, 3 + (q ? -4 : 3), a + 0.1 * Math.sin(u * 40) * (1 - u), 24); }), // left standing in the floor, trembling
  slipBehind: (r, u) => thin(u, () => { for (const [w, c] of [[5, CYAN], [2, CYAN_L]] as const) { g.strokeStyle = c; g.lineWidth = w * (1 - u); g.beginPath(); g.ellipse(0, 0, r * (0.7 + 0.5 * u), r * 0.42 * (0.7 + 0.5 * u), 0, 0, Math.PI * 2); g.stroke(); } for (const q of [-1, 1]) spike(q * r * 0.85, 0, 7, 30 * grow(u), q * 8); }),
  shadowKill: (r, u) => { const h = grow(u); spike(-r * 0.6, 0, 8, 46 * h, -7); spike(r * 0.6, 0, 8, 52 * h, 7); spike(0, 3, 12, 92 * h, 0); },
  acid: (r, u) => thin(u, () => { pool(0, 0, r * 0.9 * Math.min(1, u * 6)); shards(r, u, 8, 34); }),
  beartrap: (r, u) => thin(u, () => { jaws(r * 0.9, Math.min(1, u * 9)); if (u < 0.3) for (const s of [-1, 1]) { g.strokeStyle = CYAN_L; g.lineWidth = 2; g.beginPath(); g.moveTo(s * 6, -r * 0.9); g.lineTo(s * 15, -r * 1.25); g.stroke(); } }),
  arrowRain: (r, u) => thin(u, () => { for (const [q, y, a] of [[-0.5, -3, 0.16], [0.45, 4, -0.05], [0.05, 0, 0.08]] as const) { g.save(); g.translate(q * r, y + 5); g.rotate(Math.PI / 2 + a); arrow(36, 4); g.restore(); } }),
  blastTrap: (r, u) => { thin(u, () => { for (let i = 0; i < 9; i++) { const a = Math.PI + (i + 0.5) * Math.PI / 9, R = r * Math.min(1, u * 6) * (i % 2 ? 0.8 : 1.2), w = 0.16; inked(() => { g.moveTo(Math.cos(a - w) * r * 0.25, Math.sin(a - w) * r * 0.25); g.lineTo(Math.cos(a) * R, Math.sin(a) * R); g.lineTo(Math.cos(a + w) * r * 0.25, Math.sin(a + w) * r * 0.25); }, i % 2 ? LIT : BODY); } }); shards(r, u, 9, 60); },
};
