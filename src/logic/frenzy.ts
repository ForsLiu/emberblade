// 暴走 (BACKLOG 90, SPEC M3.6 7.): 血刃's signature skill. The hero pays HP (logic/blood.ts payHp, like any `hp` skill),
// roars and drags the enemies around them in (an elite half as far, a boss not at all) for a light hit, in armor the
// whole move. From the roar, for a while: HP runs out every `tick` s (down to 1, a 代价 counted as 暴走's), defense is
// down, "deal more" and the three speeds are up. 信仰 lengthens it and makes the gains stronger (docs/GROWTH.md; the
// drain and the defense cut only last longer). It is a buff, not a passive: it works for every skill (SPEC M3.6 6.).
// Every number comes from data/skills.json `pull` and `buff`.
import { fxRandom } from './rng';
import { inert } from './consts';
import { game, W, sfx } from './state';
import { hitTarget } from './combat';
import { strikeSpots } from './choice';
import { faithPower, faithTime } from './damage';
import { heroStats } from './heroStats';
import { skillSpec } from './branch';
import { rangeK } from './pace';
import { statusOf } from './status';
import { tierOf } from './afflict';
import { payCost } from './ways';
import { shake } from './fx';
import { branchTally, recordSetFx } from './stats';
import { setBonus } from './sets';
import { linkedAll } from './bloodLink';
import { boonBleed } from './boonBranch';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

const BLOOD = '#b3202a';
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** What 暴走 gives at 信仰 `fai` (the fight, the HUD and the skill info read it). */
export interface FrenzyBuff { time: number; dmg: number; aspd: number; cspd: number; ms: number; def: number; drain: number; tick: number }
/** Skill data `s`'s 暴走 buff at 信仰 `fai`: time × faithTime; the gains × faithPower; the drain and defense cut as they are. */
export function frenzyOf(s: Pick<SkillSpec, 'buff'> | undefined, fai = heroStats().fai): FrenzyBuff | null {
  const b = s?.buff; if (!b || b.drain === undefined) return null;
  const p = faithPower(fai);
  return { time: faithTime(b.time, fai), dmg: (b.dmg ?? 0) * p, aspd: (b.aspd ?? 0) * p, cspd: (b.cspd ?? 0) * p, ms: (b.ms ?? 0) * p, def: b.def ?? 0, drain: b.drain, tick: b.tick! }; // the schema wants `tick` with `drain`
}

/**
 * The buff on now: what one layer gives, the layers' seconds left (血誓部 3 件 stacks them, BACKLOG 135; else one), time
 * since the last drain tick; `cast`: the hero move whose roar has gone off.
 */
const F = { on: null as FrenzyBuff | null, layers: [] as number[], acc: 0, cast: -1, k: '' as SkillKey, bleed: 0 };

/** Enemies being dragged in: from where to where, seconds so far and how long the slide takes. */
const slides: { m: Mon; from: number; to: number; t: number; dur: number }[] = [];

/** A new run, the 修炼场's 一键复位, a branch change, walking away from 乌尔夫 in the 训练场: no buff, nobody dragged. */
export function resetFrenzy(): void { Object.assign(F, { on: null, layers: [], acc: 0, cast: -1, k: '', bleed: 0 }); slides.length = 0; defCut = new WeakSet(); }
/** 血誓部 5 件: the tied enemies whose defense has gone down (stats().gear counts each once, BACKLOG 140). */
let defCut = new WeakSet<object>();

/** 血誓部 (BACKLOG 135, data/sets.json `bloodOath`): 3 件's stacking (`per` more effect per extra layer, each layer `life` × as long), or null. */
const stackOf = (): { per: number; life: number } | null => (setBonus('bloodOath').stack as { per: number; life: number } | undefined) ?? null;
/** The layers on now (0: off). */
export const frenzyStacks = (): number => (F.on ? F.layers.length : 0);
/** What the layers multiply 暴走's gains, drain and defense cut by: 1 + per × (layers − 1) (1 without 血誓部 3 件). */
export const stackK = (n = frenzyStacks()): number => 1 + (stackOf()?.per ?? 0) * Math.max(0, n - 1);
/** One layer's time for a buff of `time` s: × `life` with 血誓部 3 件 (the skill info reads it too). */
export const layerTime = (time: number): number => time * (stackOf()?.life ?? 1);

/** Each frame: the dragged enemies slide on toward where the roar pulls them (eased out), held in place while they do. */
function slideStep(dt: number): void {
  for (let i = slides.length - 1; i >= 0; i--) {
    const s = slides[i]; s.t = Math.min(s.dur, s.t + dt);
    const k = s.t / s.dur, e = 1 - (1 - k) * (1 - k);
    if (!s.m.dead) { s.m.x = s.from + (s.to - s.from) * e; s.m.vx = 0; }
    if (s.t >= s.dur || s.m.dead) slides.splice(i, 1);
  }
}

/** The buff on now with its layers counted in (null when off). */
function live(): FrenzyBuff | null {
  const f = F.on; if (!f || !F.layers.length) return null;
  const k = stackK(); return k === 1 ? f : { ...f, dmg: f.dmg * k, aspd: f.aspd * k, cspd: f.cspd * k, ms: f.ms * k, def: f.def * k, drain: f.drain * k };
}
/** Seconds until 暴走 ends: the longest layer's. */
const leftNow = (): number => Math.max(0, ...F.layers);
/** 暴走's "deal more" (added to 血怒's and the others', damage.heroUp). */
export const frenzyUp = (): number => live()?.dmg ?? 0;
/** 暴走's three speeds (added in pace.heroSpeeds). */
export const frenzySpd = (): { aspd: number; cspd: number; ms: number } => { const f = live(); return { aspd: f?.aspd ?? 0, cspd: f?.cspd ?? 0, ms: f?.ms ?? 0 }; };
/** The share of the hero's defense 暴走 takes off (damage.defOf). */
export const frenzyDef = (): number => live()?.def ?? 0;
/** The buff for state(), the HUD and the stats: seconds left and what it gives (null when off). */
export const frenzyBuff = (): (FrenzyBuff & { left: number; n: number }) | null => { const f = live(); return f ? { ...f, left: leftNow(), n: F.layers.length } : null; };
/**
 * 血誓部 5 件 (BACKLOG 135): the share of enemy `m`'s defense 暴走 takes off while 鲜血链接 ties it: as much as the hero's
 * own cut now (layers counted), at most all of it; 0 without the set, out of 暴走 or untied. damage.defOf reads it.
 */
export function linkDefCut(m: object): number {
  const d = frenzyDef(); if (!d || !setBonus('bloodOath').linkDef) return 0;
  return linkedAll().includes(m as Mon) ? Math.min(1, d) : 0;
}

/** HP one drain tick takes at the hero's max HP now. */
export const frenzyTickHp = (h: Hero, f: Pick<FrenzyBuff, 'drain'>): number => h.maxHp * f.drain;

/**
 * Enemies the roar reaches: within `range` px ahead or behind, `depth` px of the row, both × skill range `big`
 * (docs/GROWTH.md: the reach grows, the drag distance does not); not dead, props, or invincible.
 */
function inReach(h: Hero, p: NonNullable<SkillSpec['pull']>, big: number): Mon[] {
  return W.ents.filter((m) => !m.dead && !(inert(m.kind) && m.kind !== 'dummy') && statusOf(m) !== 'inv' && Math.abs(m.x - h.x) <= p.range * big && Math.abs(m.y - h.y) <= p.depth * big);
}

/** How far toward the hero enemy `m` is dragged: a mob in full, an elite × `elite`, a boss × `boss` (修炼场 posts by size; trial posts never). */
const pullK = (m: Mon, p: NonNullable<SkillSpec['pull']>): number => {
  if (m.kind === 'dummy') return 0;
  const t = tierOf(m); return t === 'boss' ? p.boss : t === 'elite' ? p.elite : 1;
};

/** Per step of the hero's move `t` s in (logic/hero.ts moveStep): at `pull.t` the roar drags and hits, and the buff goes on. */
export function frenzyMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, p = s?.pull; if (!s || !p || !k || F.cast === h.cast || t < p.t) return;
  F.cast = h.cast; F.k = k;
  const big = rangeK(k);
  strikeSpots((q) => q.z <= 0 && Math.abs(q.x - h.x) <= p.range * big && Math.abs(q.y - h.y) <= p.depth * big, { cast: h.cast, key: k }); // BACKLOG 166b
  for (const m of inReach(h, p, big)) {
    const want = h.x + h.face * p.stop - m.x, step = Math.sign(want) * Math.min(Math.abs(want), p.dist * pullK(m, p));
    // one that is not dragged (a boss, the trial post) keeps going as it was: only the hit
    if (step !== 0) { m.vx = 0; m.vy = 0; } // dragged, not walking or sliding on
    if (step === 0) { /* nothing to slide */ } else if (p.slide > 0) slides.push({ m, from: m.x, to: m.x + step, t: 0, dur: p.slide }); else m.x += step; // slides in (docs/ART.md 暴走: 跟着往里滑)
    hitTarget(h, m, { mult: p.mult, stun: p.stun, knock: 0 }, m.x, k);
    for (let i = 0; i < 3; i++) W.parts.push({ t: 'ember', x: m.x + rnd(-4, 4), y: m.y, z: m.z + rnd(6, 20), vx: -Math.sign(step || m.x - h.x) * rnd(20, 50), vz: rnd(-5, 10), life: 0.3, max: 0.3, size: 2, col: BLOOD });
  }
  const b = frenzyOf(s); if (!b) return;
  // 暴走 already on: with 血誓部 3 件 one more layer, each on its own time; else the time starts over (血誓部 2 件 alone, BACKLOG 135)
  const t0 = layerTime(b.time), more = !!live() && !!stackOf();
  if (!live()) { F.acc = 0; F.bleed = 0; }
  F.bleed = Math.max(F.bleed, boonBleed(h)); // 放血 (BACKLOG 154): HP pressed down becomes this 暴走's "deal more" (layers count it too), until it ends; a later press does not add to it
  F.on = F.bleed ? { ...b, dmg: b.dmg + F.bleed } : b; F.layers = more ? [...F.layers, t0] : [t0]; roar.at = game.atime; roar.x = h.x; roar.y = h.y; roar.r = p.range * big;
  shake(3); sfx('heavy');
}

/** The roar's look (render/blood.ts): when (game time), where and how wide the ring that closes in starts. */
const roar = { at: -Infinity, x: 0, y: 0, r: 0 };
export const roarNow = (): { age: number; x: number; y: number; r: number } => ({ age: game.atime - roar.at, x: roar.x, y: roar.y, r: roar.r });

/**
 * Each frame: the buff runs down; every `tick` s it takes its HP (a 代价, never below 1, counted as 暴走's; none while a
 * master lends the skill in the 训练场: no HP is paid there); blood-red steam rises off the hero (docs/ART.md 暴走).
 */
export function frenzyTick(h: Hero, dt: number): void {
  if (slides.length) slideStep(dt);
  const f = live(); if (!f) return;
  const t = Math.min(dt, leftNow()); branchTally.frenzyT += t; F.acc += t;
  F.layers = F.layers.map((v) => v - dt);
  while (F.acc >= f.tick - 1e-9) {
    F.acc -= f.tick;
    if (h.dead || game.train) continue;
    const paid = payCost(h, frenzyTickHp(h, f)); branchTally.hpSpent += paid;
    if (paid > 0) W.parts.push({ t: 'ember', x: h.x + rnd(-5, 5), y: h.y, z: rnd(18, 30), vx: rnd(-8, 8), vz: rnd(-30, -10), life: 0.5, max: 0.5, size: 2, col: BLOOD });
  }
  F.layers = F.layers.filter((v) => v > 0); // a layer whose time is up falls off; the last one ends it
  if (!F.layers.length) { F.on = null; return; }
  // 血誓部 5 件 (docs/ART.md): the tied enemies whose defense goes down with the hero's steam a little too
  for (const m of linkedAll()) if (linkDefCut(m) > 0 && !defCut.has(m)) { defCut.add(m); recordSetFx('bloodOath', 5); }
  for (const m of linkedAll()) if (linkDefCut(m) > 0 && fxRandom() < 5 * dt) W.parts.push({ t: 'smoke', x: m.x + rnd(-5, 5), y: m.y + rnd(-2, 2), z: m.z + rnd(8, m.h), vx: rnd(-4, 4), vz: rnd(18, 30), life: 0.7, max: 0.7, size: 2, col: BLOOD });
  // thicker by a step for each layer (docs/ART.md 血誓部)
  // (a step thicker, not twice as thick, and kept below the head: playtest 135 saw it hide the hair at three layers)
  if (!h.dead && fxRandom() < 10 * (1 + 0.5 * (F.layers.length - 1)) * dt) W.parts.push({ t: 'smoke', x: h.x + rnd(-7, 7), y: h.y + rnd(-2, 2), z: rnd(10, F.layers.length > 1 ? 22 : 30), vx: rnd(-4, 4), vz: rnd(20, 34), life: 0.8, max: 0.8, size: 2, col: BLOOD });
}
