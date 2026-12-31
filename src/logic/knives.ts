// 刺客's 普攻 (BACKLOG 282, SPEC M10 5., docs/CLASS.md 飞刀): with somebody in his face the 匕首, else a 飞刀 off the belt. One that strikes sticks in whoever it struck; 拧刀 draws out all
// that stick in the ones it strikes, each once more. Not drawn out it is back on the belt by itself, a while after it was thrown. And 坠刺: down onto somebody and over to their other side.
// The state machine is logic/hero.ts, which asks here; numbers are `moves.assassin`. Any other class: nothing.
import { game, save, sfx, W } from './state';
import { strikeWay } from './back';
import { inert, ROOM } from './consts';
import { rnd } from './util';
import { burst, dbgPush, dust, shake } from './fx';
import { boxHit, hitTarget, meleeHits } from './combat';
import { boonLand } from './boonHits';
import { mergedFrom } from './numMerge';
import { strikable } from './props';
import { choiceLit, spotOf, strikeSpots } from './choice';
import { ENDINGS } from './endings';
import { roomX } from './physics';
import { bigOf } from './pace';
import { resetSmoke } from './smoke';
import { resetKnifeSets } from './knifeSets';
import { isPillar } from './setForms';
import { resetShade } from './shade';
import { resetTraps } from './traps';
import { twinBlow, twinSticks, twinThrow } from './twinShade';
import { resetHunterArts } from './hunterArts';
import { resetChase } from './chase';
import { resetHunterGear } from './hunterGear';
import { brandStep, huntCore, mark, resetHunt } from './hunt';
import { COAT, coat, pullCoat, resetVenom, seepEvery } from './venom';
import { branchTally } from './stats';
import type { GameData, KnifeSpec, MeleeHit, MoveSpec } from './data';
import type { WeaponMove } from './saint';
import type { Hero, KnifeProj, Mon } from './types';

const STAR = '#fff6d8', GOLD = '#ffd36b', IRON = '#b9c0cc', VENOM = '#b6e04a';
/** The number the 飞刀 of one pull make together (logic/numMerge.ts), and their row in the counts. */
export const PULL = 'pull';
/** … and what is driven in (扎深, BACKLOG 289). */
export const PIN = 'pin';
/** Where a 飞刀 leaves his hand: px in front and up. */
const HAND = { x: 12, z: 24 };
/** The sound of one drawn out after another, s apart; so many of them are heard. */
const RING = 0.045, RINGS = 8;

/** One 飞刀 not on the belt: how long until it is back (`own`; one a skill threw is gone then), and whom it sticks in. */
export interface Out { left: number; on: Mon | null; own: boolean; /** 箭雨's (BACKLOG 285), a 猎人's (289) */ arrow?: true; /** s since a layer of poison last seeped out of it (毒牙, BACKLOG 288) */ seep?: number }
const S = { out: [] as Out[], pull: [] as { m: Mon; back: number }[], ring: { left: 0, n: 0, t: 0 }, landed: new WeakMap<Mon, number>() };

/** The 刺客's moves; null for any other class. */
export const knife = (): GameData['moves']['assassin'] | null => (save.cls === 'assassin' ? W.D.moves.assassin : null);
/** A new run, a new room, 一键复位, another class: all on the belt, nothing sticks in anybody. */
export function resetKnives(): void { S.out = []; S.pull = []; S.ring = { left: 0, n: 0, t: 0 }; S.landed = new WeakMap(); D.cast = -1; }
/** Another room: the belt full, the smoke left behind. */
export function knivesLeave(): void { resetKnives(); resetSmoke(); resetShade(); resetTraps(); resetVenom(); resetHunt(); resetHunterArts(); resetKnifeSets(); resetChase(); resetHunterGear(); }
/** What he throws from: the belt; a 猎人 the quiver (BACKLOG 289). */
export const pouch = (): { n: number; back: number } => { const A = W.D.moves.assassin; return huntCore() ? A.quiver : A.belt; };
const left = (): number => { const A = knife(); return A ? pouch().n - S.out.filter((o) => o.own).length : 0; };
/** The belt (the HUD, the bots, the tests): how many are on it, of how many; how many stick in somebody (`own`: of the belt's); how far the next one is on its way back (0 to 1). Null for other classes. */
export function beltNow(): { left: number; n: number; stuck: number; own: number; next: number } | null {
  if (!knife()) return null; const own = S.out.filter((o) => o.own), P = pouch();
  return { left: P.n - own.length, n: P.n, stuck: S.out.filter((o) => o.on).length, own: own.filter((o) => o.on).length, next: own.length ? 1 - Math.min(...own.map((o) => o.left)) / P.back : 0 };
}
/** How many stick in `m`. */
export const stuckIn = (m: Mon): number => { let n = 0; for (const o of S.out) if (o.on === m) n++; return n; };
/** Of each that sticks in `m`, the oldest first: whether it is an arrow (the drawing). */
export const arrowsIn = (m: Mon): boolean[] => S.out.filter((o) => o.on === m).map((o) => !!o.arrow);
/** How many times one has stuck in `m` (the drawing: a new one). */
export const landedOn = (m: Mon): number => S.landed.get(m) ?? 0;
/** Seconds left of each that sticks in `m`, the oldest first (the tests). */
export const leftIn = (m: Mon): number[] => S.out.filter((o) => o.on === m).map((o) => o.left);

/** Fallen, gone, or stopped to speak: what stuck in them is back at once. */
const lets = (m: Mon): boolean => !!m.dead || !!m.remove || m.state === 'pause';
export function knifeTick(dt: number): void {
  const every = seepEvery(), seeps = new Map<Mon, number>(); if (S.out.length) { for (const o of S.out) { o.left -= dt; if (every && o.on && !o.arrow && !lets(o.on) && (o.seep = (o.seep ?? 0) + dt) >= every - 1e-9) { o.seep -= every; seeps.set(o.on, (seeps.get(o.on) ?? 0) + 1); } } for (const [m, n] of seeps) coat(m, n, COAT); S.out = S.out.filter((o) => o.left > 0 && !(o.on && lets(o.on))); }
  const r = S.ring; if (r.left > 0 && (r.t -= dt) <= 0) { sfx('pull', { step: r.n++ }); r.left--; r.t = RING; }
}

/** Somebody he can strike is in his face, the way he is about to turn; or the hollow of 你的影子 kneeling, once it can be struck (BACKLOG 304: else no 拧刀 ever comes there). */
function close(h: Hero, A: GameData['moves']['assassin']): boolean {
  const at = { x: h.x, y: h.y, z: h.z, face: strikeWay(h) || h.face };
  return W.ents.some((m) => !m.dead && !m.remove && m.state !== 'spawn' && strikable(m) && boxHit(at, A.near, m)) || (choiceLit() && boxHit(at, A.near, spotOf(game.choice!, 'hollow')));
}
type Atk = 'atk1' | 'atk2' | 'atk3';
const FAR = { atk1: 'far1', atk2: 'far2', atk3: 'far3' } as const, BOW = { atk1: 'bow1', atk2: 'bow2', atk3: 'bow3' } as const;
/** Which of the three the next press is: nobody near and the belt empty, 快刺 again, whatever came before. */
export function knifeKey<T extends Atk | null>(h: Hero, key: T): T | 'atk1' { const A = knife(); return key && A && left() <= 0 && !close(h, A) ? 'atk1' : key; }
/** 普攻 `key` as a 刺客 does it: the 匕首 on whoever is near; else a 飞刀 (a 猎人: an arrow), walking on; none left: 快刺 with a rush ahead. Null for any other class. */
export function knifeAttack(h: Hero, key: Atk): MoveSpec | null {
  const A = knife(); if (!A) return null; if (close(h, A)) return A[key];
  return left() > 0 ? ({ ...A[huntCore() ? BOW[key] : FAR[key]], walk: A.moveAtk * W.D.hero.walk } as WeaponMove) : { ...A.atk1, lunge: A.empty, stopNear: undefined };
}

/** The 飞刀 of the move under way whose time has come, as long as there are any. */
export function knivesOut(e: Hero, d: MoveSpec, t: number): void {
  d.knives?.forEach((s, i) => {
    const id = -1 - i; if (t < s.t || e.hitDone.has(id)) return; e.hitDone.add(id); if (left() <= 0) return;
    const out: Out = { left: pouch().back, on: null, own: true, ...(s.arrow ? { arrow: true as const } : {}) }, x = e.x + e.face * HAND.x; S.out.push(out); branchTally.thrown++;
    W.projs.push({ isProj: true, k: 'knife', x, y: e.y, z: e.z + HAND.z + (s.up ?? 0), face: e.face, from: e.x, thrown: e.x, to: e.x + e.face * s.range * bigOf(e), t: 0, h: s, src: e.mkey ?? 'other', cast: e.cast, out }); twinThrow(e, s, HAND); sfx(!s.arrow ? 'knife' : s.light ? 'bow' : 'bowBig');
  });
  brandStep(e, d, t, HAND, bigOf(e));
}
/** One step: straight on; in the first it meets it sticks. */
export function updateKnife(p: KnifeProj, dt: number): void {
  const s: KnifeSpec = p.h, x0 = p.from ?? p.x; p.from = undefined; p.x += p.face * s.speed * dt;
  const lo = Math.min(x0, p.x), hi = Math.max(x0, p.x); dbgPush(lo, hi, p.y, s.depth, 0, s.top, 0, 0.04);
  let hit: Mon | null = null, d0 = Infinity;
  for (const e of W.ents) {
    if (e.dead || e.remove || e.state === 'spawn' || !strikable(e) || e.x + e.w / 2 < lo || e.x - e.w / 2 > hi || Math.abs(e.y - p.y) >= s.depth || e.z >= s.top) continue;
    const d = Math.abs(e.x - x0); if (d < d0) { d0 = d; hit = e; }
  }
  if (hit) {
    // on their feet they are not staggered (BACKLOG 258's `light`); in the air it keeps them up
    p.dead = true; const m = hit; if (p.shade) { twinSticks(p, m); burst(p.x, p.y, p.z, 3, IRON, 60, 0.18, 2); return; } if (!hitTarget(W.hero!, m, m.z > 0 ? { ...s, light: undefined } : s, p.x - p.face * 40, p.src, p.cast)) return;
    burst(p.x, p.y, p.z, 3, STAR, 60, 0.18, 2); sfx('stick'); S.landed.set(m, landedOn(m) + 1);
    if (p.src === 'brand') mark(m); else if (!m.dead && !inert(m.kind) && S.out.includes(p.out)) p.out.on = m;
    return;
  }
  if (!p.shade && strikeSpots((q) => q.x + q.w / 2 >= lo && q.x - q.w / 2 <= hi && Math.abs(q.y - p.y) < s.depth && q.z <= s.top && Math.abs(q.x - p.thrown) - q.w / 2 <= ENDINGS.choice.near, { heavy: s.heavy, cast: p.cast, key: p.src })) { p.dead = true; burst(p.x, p.y, p.z, 5, STAR, 80, 0.3, 2); return; }
  if ((p.x - p.to) * p.face >= 0 || p.x < 4 || p.x > ROOM.w - 4) { p.dead = true; burst(p.x, p.y, p.z, 2, IRON, 30, 0.2, 1); }
}

/** A skill leaves `n` more in `m` (甩刀, BACKLOG 284; combat.hitTarget; `arrow`: 箭雨, logic/traps.ts): none of the belt's, gone by themselves after as long. */
export function stickIn(m: Mon, n: number, arrow = false): void { if (!knife() || inert(m.kind)) return; for (let i = 0; i < n; i++) S.out.push({ left: pouch().back, on: m, own: false, ...(arrow ? { arrow: true as const } : {}) }); S.landed.set(m, landedOn(m) + n); if (!arrow) sfx('stick'); }
/** A blow that draws them out has landed on `m` (combat.hitTarget). */
export function pullFrom(m: Mon, /** how much more, as a 背刺 */ back: number): void { if (knife()) S.pull.push({ m, back }); }
/** What it struck is all counted: out of each of them, every 飞刀 once more, one number for all of them; and they are back on the belt. */
export function pullOut(e: Hero): void {
  const A = knife(), on = S.pull, C = pullCoat(); S.pull = []; if (!A || !on.length) return; let n = 0;
  for (const { m, back } of on) {
    const k = stuckIn(m), shot = arrowsIn(m); if (!k) continue; S.out = S.out.filter((o) => o.on !== m); if (m.dead) continue; n += k;
    mergedFrom(PULL, () => { for (let i = 0; i < k && !m.dead; i++) hitTarget(e, m, { mult: (C ?? A.pull).mult, light: true, still: true, stop: 0, fromBack: back, ...(shot[i] ? { arrow: true as const } : {}) }, e.x, PULL, e.cast); });
    if (C) coat(m, k * C.coat, COAT); // (whoever fell of it: none)
    for (let i = 0; i < k; i++) W.parts.push({ t: 'spark', x: m.x, y: m.y, z: m.z + m.h * (0.3 + 0.5 * (i % 4) / 4), vx: -e.face * rnd(160, 300), vz: rnd(60, 200), life: 0.22, max: 0.22, size: 2, col: i % 2 ? STAR : IRON, g: 300 });
    if (C) for (let i = 0, q = Math.min(k * 2, 16); i < q; i++) { const u = q > 1 ? (i / (q - 1)) * 2 - 1 : 0; W.parts.push({ t: 'spark', x: m.x + u * m.w * 0.3, y: m.y, z: m.z + m.h * 0.6, vx: u * 110, vz: 230 - 70 * Math.abs(u) + (i % 3) * 25, life: 0.55, max: 0.55, size: 3 + (i % 2), col: VENOM, g: 620 }); } // (the poison wells up out of them, BACKLOG 313)
  }
  if (n) { branchTally.pulled += n; S.ring = { left: Math.min(n, RINGS), n: 0, t: RING }; shake(2); }
}

/** 扎深 (BACKLOG 289): whatever sticks in `m` goes in deep, each once more, one number for all; none of them is in it any more. How many. */
export function pinDeep(e: Hero, m: Mon, cast: number, /** 终猎: so much deeper (BACKLOG 299) */ k = 1): number {
  const A = knife(), shot = arrowsIn(m), n = shot.length; if (!A || !n || m.dead) return 0; S.out = S.out.filter((o) => o.on !== m); branchTally.pinned += n; pins.set(m, { at: game.atime, shot });
  mergedFrom(PIN, () => { for (const arrow of shot) if (!m.dead) hitTarget(e, m, { mult: A.pin.mult * k, light: true, still: true, stop: 0, trap: true, ...(arrow ? { arrow: true as const } : {}) }, e.x, PIN, cast); });
  sfx('pin'); shake(3); return n;
}
/** The last time that was done to somebody (the drawing). */
const pins = new WeakMap<Mon, { at: number; shot: boolean[] }>();
export const pinnedAt = (m: Mon): { at: number; shot: boolean[] } | undefined => pins.get(m);

/** 坠刺 under way: whose cast; once it has struck (`at`, of the move's clock), from where to where he goes over them, and whom. */
const D = { cast: -1, at: 0, x0: 0, z0: 0, x1: 0, top: 0, m: null as Mon | null };
/** Each step of a move with `dive`: from the moment its hit is live, down and ahead, its hit live until it lands; then over whoever it was, down on their other side, his face to them. */
export function diveStep(e: Hero, d: MoveSpec, t: number): void {
  const V = d.dive, H = d.hits?.[0]; if (!V || !H) return;
  if (D.cast === e.cast) {
    const u = Math.min(1, (t - D.at) / V.over), m = D.m!; e.vx = 0; e.vz = 0; e.x = D.x0 + (D.x1 - D.x0) * u; e.z = u < 1 ? Math.max(1, D.z0 * (1 - u) + (D.top - D.z0 * 0.5) * 4 * u * (1 - u)) : 0;
    if (u >= 1) { if (Math.abs(m.x - e.x) > 1) e.face = Math.sign(m.x - e.x); dust(e.x, e.y, 4); sfx('land'); if (e === W.hero) boonLand(e); /* 重落 (BACKLOG 292): he is set down, no fall of his own (logic/physics.ts) */ } return;
  }
  if (e.z <= 0 || t < H.t) return; e.vx = e.face * V.speed; e.vz = -V.fall; if (e.hitDone.has(0)) return; // (till then he goes on as he jumped, his knees drawn up)
  const on = W.ents.filter((m) => !m.dead && m.state !== 'spawn' && strikable(m) && boxHit(e, H.box, m)); if (!meleeHits(e, H, false)) return;
  twinBlow(e, H); /* 影缚 (BACKLOG 297) */ e.hitDone.add(0); sfx('stab'); const m = on.filter((q) => !inert(q.kind)).sort((a, b) => Math.abs(a.x - e.x) - Math.abs(b.x - e.x))[0]; if (!m) return;
  Object.assign(D, { cast: e.cast, at: t, x0: e.x, z0: e.z, x1: roomX(m.x + e.face * (m.w / 2 + V.past)), top: Math.max(e.z, m.z + m.h * 0.6) + V.hop, m }); e.move = { ...d, dur: t + V.over, cancel: t + V.over };
}

/** How far over them he is, 0 to 1 (the drawing); null: not on his way over anybody. */
export const diveOver = (h: Hero): number | null => (h.state === 'move' && h.move?.dive && D.cast === h.cast ? Math.min(1, (h.mt - D.at) / h.move.dive.over) : null);

/** What his own blow with a box looks and sounds like as it lands: 快刺 a thin line, 拧刀 a small cross and short lines torn out of it; 扫腿 a ring of dust along the floor. */
export function knifeFx(e: Hero, key: string | null, h: MeleeHit): void {
  const x = e.x + e.face * 26, z = e.z + 24, line = (dx: number, dz: number, vx: number, vz: number, col: string, size = 2): void => { W.parts.push({ t: 'spark', x: e.x + e.face * dx, y: e.y, z: e.z + dz, vx: e.face * vx, vz, life: 0.1, max: 0.1, size, col, g: 0 }); };
  if (key === 'sweep' && isPillar(e.move)) { dust(e.x, e.y, 6); sfx('sweep'); // 晨曦 5 件 (BACKLOG 291): the pillar is drawn on its own
  } else if (key === 'sweep') {
    for (let i = 0; i < 18; i++) { const a = (i / 18) * Math.PI * 2; W.parts.push({ t: 'dust', x: e.x + 4 + Math.cos(a) * 38, y: e.y + Math.sin(a) * 10, z: 2, vx: Math.cos(a) * 40, vz: rnd(8, 26), life: 0.4, max: 0.4, size: rnd(2, 4), col: '#6a5a62' }); }
    W.parts.push({ t: 'ringfx', x: e.x + 4, y: e.y, z: 0, r: 16, vr: 180, life: 0.16, max: 0.16, col: '#cfc8cc' }); shake(3); sfx('sweep');
  } else if (key === 'atk2') sfx('stab', { step: 1 }); // (its light is the blade's own: render/swordTrail.ts)
  else if (key === 'atk3' && h.heavy) {
    for (const [vx, vz] of [[90, 90], [-90, 90], [90, -90], [-90, -90]]) W.parts.push({ t: 'spark', x, y: e.y, z, vx, vz, life: 0.12, max: 0.12, size: 3, col: STAR, g: 0 });
    for (let i = 0; i < 4; i++) line(24 - i * 3, 22 + i * 3, -rnd(180, 320), rnd(20, 90), i % 2 ? GOLD : STAR); sfx('twist');
  } else if (key === 'knifeFan') { // (the fan itself: render/shade.ts)
    for (let i = 0; i < 10; i++) W.parts.push({ t: 'spark', x: e.x + e.face * (h.box[0] + (h.box[1] - h.box[0]) * ((i + 0.5) / 10)), y: e.y + rnd(-h.box[2], h.box[2]) * 0.8, z: rnd(1, 8), vx: rnd(-40, 40), vz: rnd(50, 130), life: 0.22, max: 0.22, size: 2, col: i % 3 ? STAR : IRON, g: 420 }); sfx('stick');
  } else if (key === 'jabs') { // the last of 乱刺: both hands out, all of it bursts
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; W.parts.push({ t: 'spark', x: x + Math.cos(a) * 6, y: e.y, z: z + Math.sin(a) * 6, vx: Math.cos(a) * 170, vz: Math.sin(a) * 150, life: 0.18, max: 0.18, size: i % 3 ? 2 : 3, col: i % 2 ? GOLD : STAR, g: 0 }); } sfx('twist');
  } else if (key === 'numbDart') sfx('puff'); else if (key === 'sand') sfx('sand'); // (the fan of it, 蛇吻's light: render/traps.ts)
  else if (key === 'fullDraw') { sfx('bowBig'); shake(3); } // (the line of it: render/hunterArts.ts)
  else if (key === 'slipBehind') { for (let i = 0; i < 6; i++) line(6 + i * 5, 24, 200, 0, i % 2 ? GOLD : STAR); sfx('stab');
  } else if (key === 'dash') { for (let i = 0; i < 7; i++) line(-14 + i * 6, 20, 260, 0, i % 2 ? GOLD : STAR); dust(e.x, e.y, 4); sfx('stab'); }
  else if (key !== 'air') { for (let i = 0; i < 4; i++) line(18 + i * 4, 25, 220, 0, i < 3 ? STAR : GOLD); sfx('stab'); } // (坠刺's: diveStep)
}
/** One of 乱刺's many: a short bright point, never twice at the same height. */
export function jabFx(e: Hero): void { const z = e.z + rnd(12, 36), x = e.x + e.face * rnd(20, 40); for (let i = 0; i < 3; i++) W.parts.push({ t: 'spark', x: x + e.face * i * 4, y: e.y, z, vx: e.face * 200, vz: 0, life: 0.07, max: 0.07, size: 2, col: i === 2 ? GOLD : STAR, g: 0 }); sfx('stab', { step: Math.floor(rnd(0, 2)) }); }
