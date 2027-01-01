// Projectiles and area attacks: sword wave, ground slam, imp bombs and 星骸魔像 rocks, 火枪劫匪 bullets, boss shock ring,
// 大工头's rolling ore cart.
import { atkOf } from './afflict';
import { mergedFrom } from './numMerge';
import { strikable } from './props';
import { boonDmg } from './boons';
import { boonHeavy } from './boonHits';
import { random } from './rng';
import { G, inert, LAMP_ORANGE, ROOM } from './consts';
import { game, W, sfx } from './state';
import { rnd, clamp } from './util';
import { arcFx, burst, dbgPush, dust, shake, stop } from './fx';
import { hitTarget } from './combat';
import { strikeSpots, type Spot } from './choice';
import { setFxOf } from './setMoves';
import { aimOf, throwAt } from './face';
import type { AttackData, BossAttack, Burst, SlamSpec, WaveSpec } from './data';
import { noteBurst } from './setForms';
import { blastZone, inEllipse, inLane, rollerPath, shotLane, smashX } from './zones';
import { moveTag } from './stats';
import { lampMeets, ringDist } from './tide';
import { STAR } from './draw';
import { updateOrb, updateRewind } from './mobs5';
import { inkSplash, updateChain } from './mobs6';
import { shotAt, updateGrenade } from './grenade';
import { shellBlow } from './heavy';
import { homeStep, turnHome } from './pistolGear';
import { snipeTrail } from './twin';
import { updateMortar } from './barrage';
import { guardStops } from './ironGuard';
import { updateBolt } from './mage';
import { updateKnife } from './knives';
import { updateArrows } from './traps';
import { updateBall, updateDart } from './element';
import { doorOn, sendBack, updateBack } from './portal';
import { shieldman } from './shieldman';
import { flungBack, lobbedBack, sendsBack } from './gift';
import { driftShot } from './drift';
import { hangs } from './still';
import { updateRain, updateWall, wallStops } from './weather';
import { updatePit, updateSlit, updateStar } from './arcane';
import { comesBack, strikeWith, turnBack, volleyOver } from './ammo';
import { bigOf, bigWave } from './pace';
import { isElite, statusOf } from './status';
import type { Actor, BombProj, CartProj, Facing, Mon, RingProj, ShotProj, WaveLook, WaveProj } from './types';

/** The hero move that spawned a projectile, for damage stats. */
const srcKey = (e: object): string => (e === W.hero && W.hero.mkey) || 'other';
/** The hero move number a projectile came from (a story prop counts one hit per move, BACKLOG 26). */
const castOf = (e: object): number => (e === W.hero ? W.hero.cast : -1);

/** `look`: 剑气斩's by weapon (BACKLOG 93); a wave that reaches up (`top`, 裂空波) is drawn tall. */
/** How far off its row and how high a wave reaches (data `depth` / `top`; the hitbox overlay draws the same). */
/** Skill range (BACKLOG 67): both grow with the wave's `big` (the hero's move's range factor when it was made); so does its look. */
export const waveDepth = (p: WaveProj): number => (p.h.depth ?? (p.k === 'wave' ? 18 : 22)) * (p.big ?? 1);
export const waveTop = (p: WaveProj): number => (p.h.top ?? (p.k === 'wave' ? 16 + 18 : 14)) * (p.big ?? 1);
/** `src` (BACKLOG 87): the skill it counts as when it is not the move running (剑气斩 flying out of 拔刀术's sheath). */
/** `o` (BACKLOG 93): `dy` px off the row it starts on and `vy` px/s it drifts (双刀); `push` carries the enemies it hits (巨剑). */
export function spawnWaveP(e: Facing, w0: WaveSpec, look?: WaveLook, src?: string, o: { dy?: number; vy?: number; push?: { elite: number; boss: number }; merge?: string; burst?: Burst; boon?: string; extra?: true } = {}): void {
  const lk = look ?? (w0.pierce === false ? 'line' : w0.top ? 'tall' : undefined), big = bigOf(e), w = bigWave(w0, big), low = lk === 'line' || lk === 'needle' || lk === 'beam';
  W.projs.push({ isProj: true, k: 'wave', x: e.x + e.face * 16, y: e.y + (o.dy ?? 0), z: low ? 8 : 16, vx: e.face * w.speed, face: e.face, life: w.range / w.speed, h: w, hit: new Set(), t: 0, src: src ?? srcKey(e), cast: castOf(e), big,
    ...(lk ? { look: lk } : {}), ...(o.vy ? { vy: o.vy } : {}), ...(o.push ? { push: o.push, carried: new Set<Mon>() } : {}), ...(o.merge ? { merge: o.merge } : {}), ...(o.burst ? { burst: o.burst } : {}), ...(o.boon ? { boon: o.boon } : {}), ...(o.extra ? { extra: o.extra } : {}) });
  const his = e === W.hero && (W.hero.mkey === 'arc' || W.hero.mkey === 'rift') && !o.boon; // 弧光斩, 裂空波 (and what splits off them) leave the sword's own light (render/swordTrail.ts, BACKLOG 239, 240)
  if (!low && lk !== 'wide' && !his) arcFx(e.x + e.face * 6, e.y, e.z + 22, e.face, (lk === 'tall' ? 34 : 24) * big, 1.0, -0.7, '#ffcf8a');
  sfx('skill');
}
/** A ground slam's own hit and its shock waves' (坠星斩; 统领降临's 亡灵版本 of it reads the same, BACKLOG 115). */
export const SLAM_HIT = { knock: 80, stun: 0.6, stop: 0.1 }, SLAM_WAVE = { knock: 70, lift: 150, stun: 0.5 };
/** A ground slam; `s` is already at the hero's skill range (logic/pace.ts bigMove), the ring and shock waves grow with it. */
export function doSlam(e: Actor, s: SlamSpec): void {
  const big = bigOf(e);
  shake(6); sfx('slam'); stop(0.08); dust(e.x, e.y, 14);
  // `front` (断头台, BACKLOG 94): only 0 to `range` px in front is struck; its look is 血刃's crack (logic/guillotine.ts), not the ring
  if (!s.front) W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 6, vr: 260 * big, life: 0.35, max: 0.35, col: '#ffb347' });
  const lo = s.front && e.face < 0 ? e.x - s.range : s.front ? e.x : e.x - s.range, hi = s.front && e.face > 0 ? e.x + s.range : s.front ? e.x : e.x + s.range;
  dbgPush(lo, hi, e.y, s.depth, 0, 30, 0, 0.25);
  for (const m of W.ents) if (!m.dead && m.x >= lo && m.x <= hi && Math.abs(m.x - e.x) < s.range && Math.abs(m.y - e.y) < s.depth && m.z < 30) hitTarget(e, m, { ...SLAM_HIT, mult: s.mult, lift: s.lift, heavy: s.heavy }, e.x);
  if (e === W.hero) strikeSpots((p) => p.z < 30 && p.x >= lo && p.x <= hi && Math.abs(p.y - e.y) < s.depth, { heavy: s.heavy, cast: W.hero.cast, key: srcKey(e), own: !setFxOf(W.hero.move) }); // BACKLOG 166b
  if (s.wave) for (const d of [-1, 1]) W.projs.push({ isProj: true, k: 'gwave', x: e.x + d * 20, y: e.y, z: 0, vx: d * s.wave.speed, face: d, life: s.wave.range / s.wave.speed, h: { ...SLAM_WAVE, mult: s.wave.mult }, hit: new Set(), t: 0, src: srcKey(e), cast: castOf(e), big });
}
/** Imp throw: the bomb flies `delay` s to a spot near the hero; its blast area shows on the ground from the moment it leaves the hand. */
export function throwBomb(e: Mon, A: AttackData): void {
  const h = throwAt(e), j = A.jitter ?? [0, 0];
  lobTo(e, A, h.x + rnd(-j[0], j[0]), h.y + rnd(-j[1], j[1]), 20); sfx('swing');
}
/** One thrown bomb or keg from `z0` px up, landing at (tx, ty) (kept inside the room) exactly `delay` s later. */
function lobTo(e: Mon, A: AttackData, x: number, y: number, z0: number, keg?: { tag: string; ball?: boolean }): void {
  const T = A.delay ?? 0, tx = clamp(x, 20, ROOM.w - 20), ty = clamp(y, ROOM.top, ROOM.bot);
  W.projs.push({ isProj: true, k: 'bomb', x: e.x + e.face * 4, y: e.y, z: z0, vx: (tx - e.x) / T, vy: (ty - e.y) / T, vz: (0.5 * G * T * T - z0) / T, tx, ty, t: 0, T, atk: atkOf(e), lv: e.lv, A, by: e, ...(keg ? { keg: true, tag: keg.tag, ...(keg.ball ? { ball: true } : {}) } : {}) });
}
/**
 * Boss `lob` (BACKLOG 29): `count` powder kegs thrown at once, their landing spots `spread` px apart in a row centred on the
 * hero (one aim jitter for the whole row); every blast circle shows from the moment they leave the hand.
 */
export function lobKegs(e: Mon, A: BossAttack): void {
  const h = aimOf(e), j = A.jitter ?? [0, 0], n = A.count ?? 1, cx = h.x + rnd(-j[0], j[0]), cy = h.y + rnd(-j[1], j[1]), tag = moveTag(e);
  // 鲍尔's 小炮 (BACKLOG 34) fire cannonballs from the throne's barrels instead of throwing kegs
  const ball = A.part === '小炮';
  for (let i = 0; i < n; i++) lobTo(e, A, cx + (i - (n - 1) / 2) * (A.spread ?? 0), cy, ball ? 40 : 30, { tag, ball });
  sfx(ball ? 'boom' : 'swing');
}
/** Imp close-range move: a bomb slammed down `dist` px in front of it, exploding after `delay` s (BACKLOG 18). */
export function smashBomb(e: Mon, A: AttackData): void {
  const tx = smashX(e, A);
  W.projs.push({ isProj: true, k: 'bomb', x: tx, y: e.y, z: 0, vx: 0, vy: 0, vz: 0, tx, ty: e.y, t: 0, T: A.delay ?? 0, atk: atkOf(e), lv: e.lv, fuse: true, A }); sfx('slam'); dust(tx, e.y, 4);
}
/** A boss shock ring from its feet; its colour is the move's `col` (哈罗德's cold cyan 共鸣环), fire otherwise; 夜潮 (BACKLOG 166) starts from nothing, so its middle is hit like the rest. */
export function bossRing(e: Mon, A: BossAttack): RingProj {
  const ring: RingProj = { isProj: true, k: 'ring', x: e.x, y: e.y, r: A.timed ? 0 : 10, hitHero: false, atk: atkOf(e), lv: e.lv, t: 0, A, tag: moveTag(e), owner: e };
  W.projs.push(ring); shake(7); sfx(A.timed ? 'tideOut' : 'slam'); dust(e.x, e.y, 14);
  W.parts.push({ t: 'ringfx', x: e.x, y: e.y, z: 0, r: 8, vr: 300, life: 0.3, max: 0.3, col: A.col ?? LAMP_ORANGE });
  return ring;
}
/** 火枪劫匪 fires (BACKLOG 31): a bullet leaves the muzzle along the strip it aimed (`cdir` locked when it took aim), with an orange flash. */
export function fireShot(e: Mon, A: AttackData): void {
  const x = e.x + e.cdir * e.w / 2;
  W.projs.push({ isProj: true, k: 'shot', from: e.x, x, y: e.y, vx: e.cdir * (A.speed ?? 0), lane: shotLane(e, A), atk: atkOf(e), lv: e.lv, t: 0, A, hitHero: false });
  for (let i = 0; i < 6; i++) W.parts.push({ t: 'spark', x, y: e.y, z: 22, vx: e.cdir * rnd(40, 120), vz: rnd(-20, 30), life: 0.15, max: 0.15, size: 2, col: random() < 0.5 ? '#ffb347' : LAMP_ORANGE, g: 0 });
  for (let i = 0; i < 4; i++) W.parts.push({ t: 'smoke', x: x + e.cdir * rnd(2, 10), y: e.y, z: rnd(18, 26), vx: e.cdir * rnd(5, 20), vz: rnd(5, 15), life: 0.5, max: 0.5, size: rnd(2, 4), col: '#3b3340' });
  shake(2); sfx('boom');
}
/** The bullet hits the hero once if it passes them while they stand inside its strip (the same check as the aim line); it stops at the strip's end. */
function updateShot(p: ShotProj, dt: number): void {
  const hero = W.hero, L = p.lane, x0 = p.x, out = p.from ?? x0; p.from = undefined;
  p.x = clamp(p.x + p.vx * dt, L.x0, L.x1);
  if (guardStops(x0, p.x, L.y, L.depth, 21) || wallStops(x0, p.x, L.y, 21)) { p.dead = true; return; } // 铁卫 (BACKLOG 215)
  const door = doorOn(out, p.x, L.y); if (door !== null) p.x = door; // 传送门 (BACKLOG 261): whoever stands at it is not struck
  if (!p.hitHero && hero && !hero.dead && (door === null || Math.abs(hero.x - door) > hero.w / 2) && inLane(L, hero.x, hero.y) && hero.x >= Math.min(x0, p.x) && hero.x <= Math.max(x0, p.x)) {
    p.hitHero = true; if (sendsBack(hero)) { p.dead = true; flungBack(hero, p, 21, 'shot', { team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag }); return; } // 举盾 (BACKLOG 316)
    hitTarget({ team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag }, hero, p.A.hit, p.x - Math.sign(p.vx) * 40);
  }
  if (door !== null) { p.dead = true; if (!p.hitHero) sendBack(door, L.y, 21, p.vx, 'shot'); }
  if (p.x <= L.x0 || p.x >= L.x1) p.dead = true;
}
/** Boss `roller` (BACKLOG 33): an empty ore cart is pushed out from behind the boss along the strip it aimed. */
export function rollCart(e: Mon, A: BossAttack): void {
  const r = rollerPath(e, A);
  W.projs.push({ isProj: true, k: 'cart', x: r.from, y: e.y, vx: Math.sign(r.to - r.from) * (A.speed ?? 0), to: r.to, lane: r.lane, atk: atkOf(e), lv: e.lv, t: 0, A, tag: moveTag(e), hitHero: false });
  dust(r.from, e.y, 6); sfx('slam');
}
/** The cart hits the hero once when its box ([lo, hi] along, `top` px high) passes them inside its strip; it stops with a crash at the wall. */
function updateCart(p: CartProj, dt: number): void {
  const hero = W.hero, box = p.A.box ?? [0, 0, 0, 0, 0], half = Math.max(-box[0], box[1]), x0 = p.x;
  p.x = p.vx > 0 ? Math.min(p.to, p.x + p.vx * dt) : Math.max(p.to, p.x + p.vx * dt);
  if (!p.hitHero && hero && !hero.dead && inLane(p.lane, hero.x, hero.y) && hero.z < box[4]
    && hero.x >= Math.min(x0, p.x) - half && hero.x <= Math.max(x0, p.x) + half) {
    p.hitHero = true; hitTarget({ team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag, tag: p.tag }, hero, p.A.hit, p.x - Math.sign(p.vx) * 40);
  }
  if (random() < 0.4) W.parts.push({ t: 'spark', x: p.x - Math.sign(p.vx) * 12, y: p.y, z: 1, vx: -Math.sign(p.vx) * rnd(20, 60), vz: rnd(20, 60), life: 0.2, max: 0.2, size: 1, col: '#ffb347', g: 300 });
  if (p.x === p.to) { p.dead = true; shake(4); sfx('slam'); dust(p.x, p.y, 10); }
}
function explode(p: BombProj): void {
  const hero = W.hero, z = blastZone(p.tx, p.ty, p.A); // the marker was drawn at the landing point
  if (!p.fuse && hero && !hero.dead && inEllipse(z, hero.x, hero.y) && hero.z < (p.A.top ?? 0) && sendsBack(hero)) { lobbedBack(hero, p); return; } // 举盾 (BACKLOG 316)
  shake(3); sfx('boom');
  // 夜魇's ink pool (BACKLOG 110) splashes ink; 星骸魔像's rock bursts into grey-brown grit, not fire
  if (p.pool) inkSplash(p.x, p.y);
  else if (p.rock) { for (let i = 0; i < 14; i++) W.parts.push({ t: 'spark', x: p.x, y: p.y, z: 4, vx: rnd(-90, 90), vz: rnd(40, 160), life: 0.5, max: 0.5, size: rnd(2, 3), col: random() < 0.5 ? '#6e665c' : '#4a443e', g: 500 }); dust(p.x, p.y, 10); }
  else for (let i = 0; i < 14; i++) W.parts.push({ t: 'spark', x: p.x, y: p.y, z: 4, vx: rnd(-90, 90), vz: rnd(40, 160), life: 0.4, max: 0.4, size: rnd(2, 3), col: random() < 0.5 ? '#ffb347' : '#ff5a2a', g: 400 });
  for (let i = 0; i < 8; i++) W.parts.push({ t: 'smoke', x: p.x + rnd(-10, 10), y: p.y, z: rnd(2, 14), vx: rnd(-20, 20), vz: rnd(10, 30), life: 0.7, max: 0.7, size: rnd(4, 7), col: '#3b3340' });
  W.parts.push({ t: 'ringfx', x: p.x, y: p.y, z: 0, r: 4, vr: 160, life: 0.22, max: 0.22, col: p.pool ? '#5fd0e0' : '#ffb347' });
  dbgPush(z.x - z.rx, z.x + z.rx, z.y, z.ry, 0, p.A.top ?? 0, 1, 0.25);
  if (hero && !hero.dead && inEllipse(z, hero.x, hero.y) && hero.z < (p.A.top ?? 0)) hitTarget({ team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag, tag: p.tag }, hero, p.A.hit, p.fuse || !shieldman() ? p.x : hero.x - Math.sign(p.vx) * hero.w * 2 /* wherever about him it comes down, it came from where it was thrown (BACKLOG 316) */);
}
/** The ring hits the hero once, where it crosses them (within `band` of its edge), unless they are `top` px up in a jump. */
function updateRing(p: RingProj): void {
  const hero = W.hero, A = p.A;
  if (!p.hitHero && hero && !hero.dead && hero.z < (A.top ?? 0)) { const d = ringDist(p, hero); if (Math.abs(d - p.r) < (A.band ?? 0)) { p.hitHero = true; hitTarget({ team: 1, atk: p.atk, lv: p.lv, mag: p.A.mag, tag: p.tag }, hero, A.hit, p.x); } }
}

/**
 * 巨剑's 剑气斩 (BACKLOG 93): the enemies it hit go along with it (a small monster all the way, an elite `push.elite` of the
 * way, a boss `push.boss`), kept inside the room; posts and story props stay put, a dead one is let go.
 */
function carry(p: WaveProj, dx: number): void {
  for (const m of p.carried!) {
    if (m.dead || inert(m.kind) || m.kind === 'post') { p.carried!.delete(m); continue; }
    const k = m.kind === 'boss' ? p.push!.boss : isElite(m) ? p.push!.elite : 1;
    if (k > 0) m.x = clamp(m.x + dx * k, 20, ROOM.w - 20);
  }
}
/**
 * 黄铜 5 件's burst (BACKLOG 132): around the spot wave `p` struck `m` (radius × the wave's range factor), every enemy in it
 * is struck once (thrown outward from the spot: the one struck); no 百分比掉血. The skill's own hit: its key and cast.
 */
function waveBurst(p: WaveProj, m: Mon): void {
  const b = p.burst!, k = p.big ?? 1, r = b.r * k, top = b.top * k, x = m.x, y = m.y, spec = { mult: b.mult, knock: b.knock, stun: b.stun };
  shake(3); sfx('boom'); noteBurst(x, y, p.z, r);
  dbgPush(x - r, x + r, y, r, 0, top, 0, 0.25);
  for (const t of W.ents) {
    if (t.dead || t.remove || t.state === 'spawn' || statusOf(t) === 'inv' || t.z >= top || Math.hypot(t.x - x, t.y - y) > r + 1e-9) continue;
    // the one struck is thrown on the way the wave flew (from behind it, as the wave's own hit); the rest outward from it
    const hit = (): boolean => hitTarget(W.hero!, t, spec, t === m ? p.x - p.face * 40 : x, p.src, p.cast);
    if (p.merge) mergedFrom(p.merge, hit); else hit();
  }
}
/** One of the 枪手's bullets (logic/gunner.ts). */
export const isBullet = (p: WaveProj): boolean => p.look === 'bullet' || p.look === 'slug' || p.look === 'shell' || p.look === 'ball' || p.look === 'tracer' || p.look === 'snipe' || p.look === 'six' || p.look === 'home';
/** Whom a bullet meets first (BACKLOG 213): the nearest to where it set out, of two at the same distance the one nearer its row. */
function nearFirst(p: WaveProj): Mon[] {
  const o = p.from ?? p.x, d = (m: Mon): number => Math.max(0, (m.x - o) * p.face - m.w / 2);
  return W.ents.length < 2 ? W.ents : [...W.ents].sort((a, b) => d(a) - d(b) || Math.abs(a.y - p.y) - Math.abs(b.y - p.y));
}
/** 天洞's three spots (BACKLOG 166b) in the way of the hero's wave: each once, and once it has counted on its hand it decides nothing more. True: it ends there. */
function waveSpots(p: WaveProj): boolean {
  const on = (s: Spot): boolean => !p.hit.has(s) && Math.abs(s.x - p.x) < 14 + s.w / 2 && Math.abs(s.y - p.y) < waveDepth(p) && s.z < waveTop(p);
  const got: Spot[] = [];
  if (!strikeSpots((s) => { const y = on(s); if (y) got.push(s); return y; }, { heavy: p.h.heavy, cast: p.cast, key: p.src, own: !p.extra && !p.merge && !p.boon })) return false;
  for (const s of got) p.hit.add(s);
  return p.h.pierce === false || !!p.burst;
}
export function updateProjs(real: number): void {
  for (const p of W.projs) {
    if (hangs(p)) continue; // 终焉时刻 (BACKLOG 265)
    const dt = real * driftShot(p); p.t += dt; // 时差 (BACKLOG 261): an enemy's, slower inside it
    if (p.k === 'wave' || p.k === 'gwave') {
      if (p.k === 'wave' && p.look === 'home' && !homeStep(p)) continue; // 回头客 (BACKLOG 223)
      p.x += p.vx * dt; if (p.k === 'wave' && p.vy) p.y += p.vy * dt;
      if (p.k === 'wave' && p.carried) carry(p, p.vx * dt);
      // the 剑圣 weapons' white-gold waves (BACKLOG 93) shed star white-gold motes, not lamp-orange embers (docs/ART.md colours)
      const gun = p.k === 'wave' && isBullet(p); // the 枪手's (BACKLOG 202): its tail is drawn, no motes
      if (p.k === 'wave' && !gun && random() < 0.7) { const star = p.look === 'wide' || p.look === 'needle' || p.look === 'beam' || p.look === 'line' || (!!p.burst && !p.merge); // 黄铜 5 件's white-gold waves too (playtest 132)
        W.parts.push({ t: 'ember', x: p.x - p.face * rnd(4, 14), y: p.y, z: p.z + rnd(-8, 8), vx: -p.face * 20, vz: rnd(-10, 10), life: 0.3, max: 0.3, size: 2, col: star ? (random() < 0.5 ? STAR : '#ffe9b0') : random() < 0.5 ? '#ffb347' : '#ffe2b0' }); }
      if (p.k === 'gwave' && random() < 0.6) W.parts.push({ t: 'spark', x: p.x + rnd(-4, 4), y: p.y, z: 0, vx: 0, vz: rnd(60, 140), life: 0.25, max: 0.25, size: 2, col: '#ffb347', g: 300 });
      if (p.k === 'wave' && p.look === 'snipe') snipeTrail(p, p.vx * dt);
      if (gun && !(p.extra && p.look !== 'ball') /* 双弹舱's own shots leave it be (BACKLOG 220), and what his gear fires (223) */ && shotAt(p, waveDepth(p), waveTop(p))) { p.dead = true; shellBlow(p); continue; } // it sets off a 手雷 (BACKLOG 204)
      if (game.choice && waveSpots(p)) { p.dead = true; burst(p.x, p.y, p.z, 10, STAR, 90, 0.35, 2); }
      for (const m of gun ? nearFirst(p) : W.ents) {
        if (m.dead || p.hit.has(m) || (gun && !strikable(m))) continue;
        const from = p.k === 'wave' ? p.from : undefined, over = from === undefined ? Math.abs(m.x - p.x) < 14 + m.w / 2 : (m.x - from) * p.face + m.w / 2 >= 0 && (m.x - p.x) * p.face < 14 + m.w / 2;
        if (over && Math.abs(m.y - p.y) < waveDepth(p) && m.z < waveTop(p)) {
          p.hit.add(m);
          const C = p.close, hs = C && Math.abs(m.x - C.at) - m.w / 2 <= C.within * (p.big ?? 1) ? { ...p.h, mult: (p.h.mult ?? 1) * C.mult, heavy: C.heavy } : p.h; // 散弹's rule in its face, for its balls too (BACKLOG 211)
          const hp0 = m.hp, hit = (): boolean => (p.k === 'wave' && p.ammo ? strikeWith(p.ammo, m, p.hit.size > 1 ? { ...hs, stop: 0 } : hs /* 穿甲弹 stops the game only at the first */, p.x - p.face * 40, p.src, p.cast, p.full) : hitTarget(W.hero!, m, hs, p.x - p.face * 40, p.src, p.cast)); // the 统领's waves merge their numbers (BACKLOG 126)
          const got = p.merge ? mergedFrom(p.merge, hit) : hit(); if (got && p.carried) p.carried.add(m);
          if (got && gun && p.src === 'atk3') boonHeavy(W.hero!, p.cast, p.face); // 追光 on a 枪手's third (BACKLOG 212)
          if (got && p.k === 'wave' && p.ammo) volleyOver(comesBack(p.ammo) ? p.ammo.filter((a) => a !== 'bounce') : p.ammo, [m], p.h.mult ?? 1, p.src, p.cast, p.full); // 爆裂弹, 跳弹 (BACKLOG 209)
          if (p.boon) boonDmg(p.boon, Math.max(0, hp0 - Math.max(0, m.hp))); // 剑鸣 (BACKLOG 154): counted under the 残光
          // 剑气斩 (BACKLOG 87): gone at the first enemy, breaking into a few points of light
          if (p.h.pierce === false) { p.dead = true; burst(p.x, p.y, p.z, gun ? 3 : 10, STAR, 90, gun ? 0.2 : 0.35, 2); shellBlow(p, m); if (gun) turnHome(p, m); break; }
          // 黄铜 5 件 (BACKLOG 132): it bursts around where it struck and ends there
          if (p.burst) { p.dead = true; waveBurst(p, m); break; }
        }
      }
      if (gun) p.from = undefined;
      if (p.k === 'wave' && p.ammo && !p.dead && (p.t >= p.life || p.x < 4 || p.x > ROOM.w - 4) && turnBack(p)) { p.x = clamp(p.x, 4, ROOM.w - 4); continue; }
      if (p.t >= p.life || p.x < 4 || p.x > ROOM.w - 4) { if (gun && !p.dead) { shellBlow(p); turnHome(p); } p.dead = true; }
    } else if (p.k === 'bolt') updateBolt(p, dt); else if (p.k === 'knife') updateKnife(p, dt);
    else if (p.k === 'star') updateStar(p);
    else if (p.k === 'pit') updatePit(p, dt);
    else if (p.k === 'slit') updateSlit(p);
    else if (p.k === 'ball') updateBall(p, dt);
    else if (p.k === 'dart') updateDart(p, dt);
    else if (p.k === 'wall') updateWall(p, dt);
    else if (p.k === 'rain') updateRain(p);
    else if (p.k === 'arrows') updateArrows(p);
    else if (p.k === 'back') updateBack(p, dt);
    else if (p.k === 'grenade') updateGrenade(p);
    else if (p.k === 'mortar') updateMortar(p);
    else if (p.k === 'bomb' && p.fuse) {
      if (p.t >= p.T) { p.dead = true; explode(p); }
    } else if (p.k === 'bomb') {
      p.x += p.vx * dt; p.y += p.vy * dt; p.vz -= G * dt; p.z += p.vz * dt;
      if (p.z <= 0) { p.dead = true; explode(p); }
    } else if (p.k === 'shot') updateShot(p, dt);
    else if (p.k === 'cart') updateCart(p, dt);
    else if (p.k === 'orb') updateOrb(p, dt);
    else if (p.k === 'rewind') updateRewind(p);
    else if (p.k === 'chain') updateChain(p, dt);
    else if (p.k === 'ring') {
      const max = p.A.radius ?? 0; p.r = Math.min(max, p.r + (p.A.speed ?? 0) * dt);
      lampMeets(p); updateRing(p);
      if (p.r >= max) p.dead = true;
    }
  }
}
