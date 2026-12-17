// 统领降临 (BACKLOG 115, SPEC M4 12., docs/CLASS.md 灵阵师的觉醒技): 灵阵师's 觉醒技 on the shared frame (logic/awake.ts).
// In its state 亡骑统领沃伦 floats `behind` px behind the hero. He is not an actor: he takes no hits, blocks nobody, has no
// outline and statusOf never meets him (docs/PILLARS.md), like 亡骑召唤's knight. He answers the hero's skills:
// - a circle laid (rune.ts lay): 魂爆 on every enemy on screen, carrying that circle's ailment (冰 `burst.slow` layers);
// - 镇魂斩 (rune.ts blowUp): `redetonate.delay` s later every circle it blew goes off again (× `redetonate.mult`);
// - 降灵 (possess.ts): he takes the same kind until the next one; his 魂爆 and 亡灵版本 then slow, burn or poison too;
// - 亡骑召唤 (knight.ts): `knights` more knights;
// - the skills in `echo.skills`: `echo.delay` s after each of their hits, the 亡灵版本 (裂骨斩's 血怒 low-HP factor as the
//   hero's hit had it, review 115): the same hit from where he is, the
//   way the hero faced, boxes × `echo.scale`, × `echo.mult` (裂骨斩's costs the hero nothing; 拔刀术's goes by the hero's
//   charge, its cut being the one cut; 夺血's catches the enemy nearest the hero's catch, only the damage);
// - a 完美格挡 (combat.ts): he strikes the enemy that struck (`riposte`).
// All his hits are the hero's (the damage module, stats) under the 觉醒技's key. The 解放 全军冲锋: rows of ghost riders ride
// across the screen from the edge behind the hero; each row strikes each enemy once.
// Every number comes from data/skills.json (`awaken.lord`, `unleash.charge`).
import { fxRandom } from './rng';
import { inert, ROOM, VW } from './consts';
import { clamp } from './util';
import { game, W, sfx } from './state';
import { boxHit, hitTarget } from './combat';
import { mergedFrom } from './numMerge';
import { afflict } from './afflict';
import { awakeNow, awakeTally, recordReact, type Awake } from './awake';
import { skillSpec } from './branch';
import { inEllipse, type Ellipse } from './zones';
import { CIRCLE_COL } from './rune';
import { SLAM_HIT, SLAM_WAVE, spawnWaveP } from './projectiles';
import { lowHpMult } from './blood';
import { bigOf } from './pace';
import { statusOf } from './status';
import { shake } from './fx';
import type { Ailment, Box, Burst, HitSpec, SkillKey, SkillSpec, SlamSpec, WaveSpec } from './data';
import type { Hero, Mon, WaveLook } from './types';

export type Lord = NonNullable<NonNullable<SkillSpec['awaken']>['lord']>;
export type Charge = NonNullable<NonNullable<SkillSpec['unleash']>['charge']>;
type Kind = 'ice' | 'fire' | 'plague';

/** His colour (docs/ART.md 亡骑统领沃伦: 幽蓝白). */
export const LORD_COL = '#bcd7ff';
/** Looks only: the fx stream, so they never change a seeded run. */
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** 统领降临's data while its state is on (null in no state, or in another branch's). */
export function lordNow(): Lord | null { const a = awakeNow(); return a ? skillSpec(a.key)?.awaken?.lord ?? null : null; }

/** Where he is, the state he came with (a new one: he rises again, no 降灵 kind), the kind he carries, the looks' clocks. */
const L = { x: 0, y: 0, face: 1, state: null as Awake | null, kinds: [] as Kind[], raiseAt: -Infinity, swingAt: -Infinity, leftAt: -Infinity, lx: 0, ly: 0, reacted: -1 };
/** Things waiting to happen (seconds left): his 亡灵版本, the second blow of 镇魂斩. */
const Q: { left: number; run: (h: Hero) => void }[] = [];
/** 全军冲锋 riding: the hero move it came from, seconds in, which way, the hero's row, where the riders start, who each row struck. */
const C = { cast: -1, t: 0, on: false, k: '' as SkillKey, dir: 1, y: 0, x0: 0, len: 0, hit: [] as Set<Mon>[] };
/** A 完美格挡's riposte swing (docs/ART.md 格挡, M5): drawn a size bigger and held this long before it fades (game s). */
export const BIG_HOLD = 0.15, BIG_R = 1.35;
/** What render/commander.ts draws: his big ghost-blue swings, the second blows (game time each one happened). */
/** His numbers merge under this source (BACKLOG 126, docs/ART.md 合并的数字). */
export const SRC = 'lord';
const look = { swings: [] as { x: number; y: number; face: number; r: number; at: number; big?: boolean }[], blows: [] as { x: number; y: number; r: number; at: number }[], flashAt: -Infinity };
/** The `once` hits of one hero move's 亡灵版本 (旋刃 strikes each enemy once a tick, like the hero's). */
const onceOf = new Map<number, Set<Mon>>();

/** A new run, the 修炼场's 一键复位, a branch change: no 统领, nothing waiting, no charge. */
export function resetLord(): void {
  Q.length = 0; onceOf.clear(); Object.assign(L, { state: null, kinds: [], raiseAt: -Infinity, swingAt: -Infinity, reacted: -1 }); Object.assign(C, { cast: -1, on: false, hit: [] });
  look.swings.length = 0; look.blows.length = 0; look.flashAt = -Infinity;
}

/** Enemies he can strike: living, fighting, not a prop, not invincible (the trial post too). */
const struckable = (m: Mon): boolean => !m.dead && !m.remove && !(inert(m.kind) && m.kind !== 'dummy') && m.state !== 'spawn' && statusOf(m) !== 'inv';
/** On screen now (the 魂爆's "全屏"). */
const onScreen = (m: Mon): boolean => m.x >= game.camX && m.x <= game.camX + VW;
/** The 觉醒技's key his hits count under (stats, the 修炼场's table: "统领"). */
const key = (): SkillKey => awakeNow()?.key ?? 'commander';

/** One of his hits on `m` (the hero's damage, his place for the knockback); `carry`: his 降灵 kind goes on too. */
function strike(h: Hero, m: Mon, spec: HitSpec, x: number, k: SkillKey, cast: number, carry: boolean): boolean {
  // 合并的数字 (BACKLOG 126): his 魂爆, 亡灵版本, 回敬 and re-blown circles on one enemy show as one number
  if (!mergedFrom(SRC, () => hitTarget(h, m, spec, x, k, cast))) return false;
  if (carry) for (const kd of L.kinds) if (!m.dead) afflict(m, kd === 'ice' ? 'slow' : kd === 'fire' ? 'burn' : 'poison', k);
  return true;
}
/** A reaction from hero skill `src` (once a cast): counted in stats().awake.reacts. */
function react(h: Hero, src: string): void { if (L.reacted === h.cast) return; L.reacted = h.cast; recordReact(src); }

/** `src` is a skill he answers with a 亡灵版本, and the state is on: its data. */
function echoOf(src: string | null): Lord | null {
  const o = lordNow(); return o && src && o.echo.skills.includes(src) ? o : null;
}
/** Queues a 亡灵版本 of hero skill `src` (`run` from his place `delay` s on, the way the hero faces now). */
function echo(h: Hero, src: string, o: Lord, run: (h: Hero, x: number, y: number, face: number, k: SkillKey, cast: number) => void): void {
  react(h, src);
  const face = h.face, k = key(), cast = h.cast;
  Q.push({ left: o.echo.delay, run: (hh) => { if (!lordNow()) return; L.swingAt = game.atime; awakeTally().echoes++; run(hh, L.x, L.y, face, k, cast); } });
}
/** A box × `s` (reach, depth, height; where it starts too). */
const scaleBox = (b: Box, s: number): Box => [b[0] * s, b[1] * s, b[2] * s, b[3], b[4] * s];

/** A hit of the hero's move (`hits`, or a `multi` tick: `once` strikes each enemy once a cast): his bigger, later one. */
export function echoBox(h: Hero, src: string | null, hit: HitSpec & { box: Box }, multi: boolean, once = false): void {
  const o = echoOf(src); if (!o) return;
  const box = scaleBox(hit.box, o.echo.scale), spec = { ...hit, mult: (hit.mult ?? 1) * o.echo.mult * lowHpMult(src), ...(multi ? { stop: 0.025 } : {}) };
  const set = once ? onceOf.get(h.cast) ?? new Set<Mon>() : undefined; if (set) { onceOf.clear(); onceOf.set(h.cast, set); }
  echo(h, src!, o, (hh, x, y, face, k, cast) => {
    look.swings.push({ x, y, face, r: box[1], at: game.atime });
    for (const m of W.ents) if (struckable(m) && !set?.has(m) && boxHit({ x, y, z: 0, face }, box, m) && strike(hh, m, spec, x, k, cast, true)) set?.add(m);
  });
}
/** 坠星斩's landing: his slam around him (reach and depth × scale), and its shock waves. */
export function echoSlam(h: Hero, src: string | null, s: SlamSpec): void {
  const o = echoOf(src); if (!o) return;
  const r = s.range * o.echo.scale, d = s.depth * o.echo.scale, spec = { ...SLAM_HIT, mult: s.mult * o.echo.mult * lowHpMult(src), lift: s.lift, heavy: s.heavy };
  echo(h, src!, o, (hh, x, y, face, k, cast) => {
    look.swings.push({ x, y, face, r, at: game.atime }); W.parts.push({ t: 'ringfx', x, y, z: 0, r: 6, vr: 300, life: 0.35, max: 0.35, col: LORD_COL }); shake(4);
    for (const m of W.ents) if (struckable(m) && Math.abs(m.x - x) < r && Math.abs(m.y - y) < d && m.z < 30) strike(hh, m, spec, x, k, cast, true);
    if (s.wave) for (const dir of [-1, 1]) W.projs.push({ isProj: true, k: 'gwave', x: x + dir * 20, y, z: 0, vx: dir * s.wave.speed, face: dir, life: s.wave.range / s.wave.speed, h: { ...SLAM_WAVE, mult: s.wave.mult * o.echo.mult * lowHpMult(src) }, hit: new Set(), t: 0, src: k, cast, big: o.echo.scale, merge: SRC });
  });
}
/** 巡夜者 5 件's stomp ring (BACKLOG 131): his, around him (radius × scale, depth × `depth` of it), at once. */
export function echoRing(h: Hero, src: string | null, r0: number, depth: number, hit: HitSpec): void {
  const o = echoOf(src); if (!o) return;
  const r = r0 * o.echo.scale, d = r * depth, spec = { ...hit, mult: (hit.mult ?? 1) * o.echo.mult * lowHpMult(src) };
  echo(h, src!, o, (hh, x, y, face, k, cast) => {
    look.swings.push({ x, y, face, r, at: game.atime }); W.parts.push({ t: 'ringfx', x, y, z: 0, r: 6, vr: (r - 6) / 0.3, life: 0.3, max: 0.3, col: LORD_COL }); shake(4); // drawn out to the radius it strikes
    for (const m of W.ents) if (struckable(m) && m.z < 30 && ((m.x - x) / r) ** 2 + ((m.y - y) / d) ** 2 <= 1) strike(hh, m, spec, x, k, cast, true);
  });
}
/** A wave (弧光斩, 剑气斩, 光剑's 拔刀术 beam): his, taller and deeper, from where he is. */
/** `fan` (黄铜 5 件, BACKLOG 132): this wave of the fan drifts `vy` px/s (× scale) and bursts (radius × scale, × his mult). */
export function echoWave(h: Hero, src: string | null, w: WaveSpec & { depth?: number; top?: number }, look0?: WaveLook, fan?: { vy: number; burst: Burst }): void {
  const o = echoOf(src); if (!o) return;
  const big = bigOf(h), sc = o.echo.scale, lk = look0 ?? (w.pierce === false ? 'line' : undefined), m = o.echo.mult * lowHpMult(src);
  const spec = { ...w, mult: (w.mult ?? 1) * m, range: w.range * big, depth: (w.depth ?? 18) * big * sc, top: (w.top ?? 34) * big * sc };
  const ex = fan ? { vy: fan.vy * sc, burst: { ...fan.burst, r: fan.burst.r * big * sc, top: fan.burst.top * big * sc, mult: fan.burst.mult * m } } : {};
  echo(h, src!, o, (_h, x, y, face, k) => { spawnWaveP({ x: x - face * 16, y, z: 0, face }, spec, lk, k, { merge: SRC, ...ex }); });
}
/**
 * 拔刀术's cut (at its charge: `cut.mult`) over the dash from `from` to where the hero is: he dashes along behind, so his
 * cut runs from `behind` px behind where the dash began, × scale as long (and deep).
 */
export function echoCut(h: Hero, src: string | null, from: number, cut: HitSpec & { depth: number }): void {
  const o = echoOf(src); if (!o) return;
  const face = h.face, x0 = from - face * o.behind, len = Math.max(Math.abs(h.x - from), o.cutMin) * o.echo.scale, depth = cut.depth * o.echo.scale;
  const spec = { ...cut, mult: (cut.mult ?? 1) * o.echo.mult * lowHpMult(src) };
  echo(h, src!, o, (hh, x, y, _f, k, cast) => {
    look.swings.push({ x, y, face, r: 40, at: game.atime });
    W.parts.push({ t: 'streak', x: x0, y, z: 22, x1: x0 + face * len, life: 0.25, max: 0.25, col: LORD_COL });
    for (const m of W.ents) if (struckable(m) && (m.x - x0) * face >= -m.w / 2 && (m.x - x0) * face <= len + m.w / 2 && Math.abs(m.y - y) <= depth) strike(hh, m, spec, x0, k, cast, true);
  });
}
/** A mouthful of 夺血 on `m`: he takes one from the enemy nearest it (not `m`; on screen), only the damage, no heal. */
export function echoSip(h: Hero, src: string | null, m: Mon, sip: HitSpec): void {
  const o = echoOf(src); if (!o) return;
  const spec = { ...sip, mult: (sip.mult ?? 1) * o.echo.mult * lowHpMult(src) };
  echo(h, src!, o, (hh, x, _y, _f, k, cast) => {
    const t = W.ents.filter((e) => e !== m && struckable(e) && e.kind !== 'dummy' && onScreen(e)).sort((a, b) => Math.hypot(a.x - m.x, a.y - m.y) - Math.hypot(b.x - m.x, b.y - m.y))[0];
    if (!t) return;
    look.swings.push({ x, y: L.y, face: t.x >= x ? 1 : -1, r: 30, at: game.atime });
    strike(hh, t, spec, x, k, cast, true);
  });
}

/** A circle of kind `kind` laid by skill `src` (its ailment `status`): the 魂爆, on every enemy on screen. */
export function lordBurst(h: Hero, src: SkillKey, status: Ailment): void {
  const o = lordNow(); if (!o) return;
  react(h, src); L.raiseAt = look.flashAt = game.atime;
  const k = key(), n = status === 'slow' ? o.burst.slow : 1;
  let any = false;
  for (const m of W.ents.filter((e) => struckable(e) && onScreen(e))) {
    if (!strike(h, m, o.burst, L.x, k, h.cast, true)) continue;
    any = true;
    // a soul flame of the circle's colour rises off each one struck (docs/ART.md 统领降临)
    for (let i = 0; i < 12; i++) W.parts.push({ t: 'ember', x: m.x + rnd(-7, 7), y: m.y, z: m.z + rnd(4, m.h), vx: rnd(-8, 8), vz: rnd(30, 70), life: rnd(0.5, 0.9), max: 0.9, size: 3, col: burstCol(status) });
    if (m.dead) continue;
    for (let i = 0; i < n; i++) afflict(m, status, k);
  }
  if (any) awakeTally().bursts++; // a 魂爆 that struck nobody is not counted (playtest 115)
  sfx('heavy');
}
/** The soul flame's colour: the circle's (rune.ts CIRCLE_COL, read when it is laid: the two files import each other). */
const burstCol = (s: Ailment): string => CIRCLE_COL[s === 'slow' ? 'ice' : s === 'burn' ? 'fire' : 'plague'];

/** 镇魂斩 blew circles `zones` (their blast ellipses) with `d`: he blows each again `redetonate.delay` s later. */
export function lordRedetonate(h: Hero, src: SkillKey, zones: Ellipse[], d: HitSpec): void {
  const o = lordNow(); if (!o || !zones.length) return;
  react(h, src);
  const k = key(), cast = h.cast, spec = { ...d, mult: (d.mult ?? 1) * o.redetonate.mult };
  Q.push({ left: o.redetonate.delay, run: (hh) => {
    L.swingAt = game.atime;
    for (const z of zones) {
      look.blows.push({ x: z.x, y: z.y, r: z.rx, at: game.atime });
      W.parts.push({ t: 'pillar', x: z.x, y: z.y, z: 0, w: z.rx * 0.5, life: 0.45, max: 0.45, col: LORD_COL });
      for (const m of W.ents) if (struckable(m) && inEllipse(z, m.x, m.y)) strike(hh, m, spec, z.x, k, cast, false);
    }
    shake(4); sfx('slam');
  } });
}

/** 降灵 took circles: he carries the hero's buff kinds now (守墓人 5 件: all of them, BACKLOG 136) until the next one. */
export function lordPossess(kinds: Kind[]): void { if (!lordNow()) return; L.kinds = kinds.slice(); recordReact('possess'); }
/** 亡骑召唤 by skill `k`: how many more knights come (0 out of the state). */
export function lordKnights(k: string): number { const o = lordNow(); if (!o || !o.knights) return 0; recordReact(k); return o.knights; }
/** A 完美格挡 stopped a hit from `a`: he strikes it back. */
export function lordRiposte(a: object): void {
  const o = lordNow(), h = W.hero; if (!o || !h) return;
  const m = W.ents.find((e) => e === a); if (!m || !struckable(m)) return;
  L.swingAt = game.atime; look.swings.push({ x: L.x, y: L.y, face: m.x >= L.x ? 1 : -1, r: Math.abs(m.x - L.x), at: game.atime, big: true }); // a size bigger, held 0.15 s (SPEC M5 1a)
  strike(h, m, o.riposte, L.x, key(), h.cast, false); recordReact('guard');
}

/** Per step of the hero's move `t` s in (logic/hero.ts moveStep): 全军冲锋 sets off. */
export function lordMove(h: Hero, _t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, c = s?.unleash?.charge;
  if (!k || !c || h.move?.name !== s!.unleash!.name || C.cast === h.cast) return;
  const dir = h.face, len = VW + 2 * c.margin;
  Object.assign(C, { cast: h.cast, t: 0, on: true, k, dir, y: h.y, x0: dir > 0 ? game.camX - c.margin : game.camX + VW + c.margin, len, hit: c.rows.map(() => new Set<Mon>()) });
  L.swingAt = game.atime; sfx('roar');
}
/** Where the lead rider of the charge is now (px), or null when none rides. */
const leadX = (c: Charge): number | null => (C.on ? C.x0 + C.dir * C.len * Math.min(1, C.t / c.time) : null);

/** Each frame: he follows the hero; 亡灵版本 and second blows come when due; the charge rides on. */
export function lordTick(dt: number): void {
  const h = W.hero; if (!h) return;
  const a = awakeNow(), o = lordNow();
  if (o && a && L.state !== a) { Object.assign(L, { state: a, kinds: [], x: clamp(h.x - h.face * o.behind, 20, ROOM.w - 20), y: h.y, face: h.face }); }
  if (!o && L.state) { L.state = null; L.leftAt = game.atime; L.lx = L.x; L.ly = L.y; for (let i = 0; i < 16; i++) W.parts.push({ t: 'ember', x: L.x + rnd(-14, 14), y: L.y, z: rnd(10, 60), vx: rnd(-10, 10), vz: rnd(30, 70), life: rnd(0.8, 1.4), max: 1.4, size: 2, col: LORD_COL }); }
  if (o) {
    const gx = clamp(h.x - h.face * o.behind, 20, ROOM.w - 20), k = Math.min(1, dt * 8);
    L.x += (gx - L.x) * k; L.y += (h.y - L.y) * k; L.face = h.face;
  }
  for (const q of Q.slice()) { q.left -= dt; if (q.left > 1e-9) continue; Q.splice(Q.indexOf(q), 1); if (!h.dead) q.run(h); }
  const c = skillSpec(C.k)?.unleash?.charge;
  if (C.on && c) {
    C.t += dt;
    const x = leadX(c)!, k = C.k;
    c.rows.forEach((dy, i) => {
      for (const m of W.ents) {
        if (C.hit[i].has(m) || !struckable(m) || Math.abs(m.y - (C.y + dy)) > c.depth || (m.x - x) * C.dir > 0 || (m.x - C.x0) * C.dir < 0) continue;
        C.hit[i].add(m); if (hitTarget(h, m, c, x - C.dir * 40, k, C.cast)) awakeTally().riders++; // the hero's own 解放: a number a hit
      }
    });
    if (C.t >= c.time) C.on = false;
  }
  for (let i = look.swings.length - 1; i >= 0; i--) if (game.atime - look.swings[i].at > 0.4 + (look.swings[i].big ? BIG_HOLD : 0)) look.swings.splice(i, 1);
  while (look.blows.length && game.atime - look.blows[0].at > 0.5) look.blows.shift();
}

/** For render/commander.ts: where he is (null when gone), the state's seconds in, his clocks, the charge, the swings. */
export function lordLook(): {
  at: { x: number; y: number; face: number; age: number; kind: Kind | null; kinds: Kind[] } | null; gone: { x: number; y: number; age: number };
  raise: number; swing: number; flash: number; charge: { lead: number; dir: number; y: number; rows: number[]; riders: number; gap: number } | null;
  swings: typeof look.swings; blows: typeof look.blows;
} {
  const a = awakeNow(), on = !!lordNow() && !!a && L.state === a, c = skillSpec(C.k)?.unleash?.charge;
  return {
    at: on ? { x: L.x, y: L.y, face: L.face, age: a!.time - a!.left, kind: L.kinds[L.kinds.length - 1] ?? null, kinds: L.kinds } : null, gone: { x: L.lx, y: L.ly, age: game.atime - L.leftAt },
    raise: game.atime - L.raiseAt, swing: game.atime - L.swingAt, flash: game.atime - look.flashAt,
    charge: C.on && c ? { lead: leadX(c)!, dir: C.dir, y: C.y, rows: c.rows, riders: c.riders, gap: c.gap } : null,
    swings: look.swings, blows: look.blows,
  };
}
