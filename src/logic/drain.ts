// 夺血 (BACKLOG 88, SPEC M3.6 4.): the hero grabs the nearest enemy in front; caught, it is held (lifted, unless it is a
// boss or an elite in its armor: those keep going) and struck three times, each mouthful healing a share of max HP; the
// hero is invincible from the catch to the throw, then strength is up for a while (信仰 lengthens and strengthens it,
// docs/GROWTH.md). Nobody caught: the move stops short and only a short cooldown runs. Any branch can do this; every number
// comes from data/skills.json `grab` and `buff`.
// 饿狼 (BACKLOG 135, data/epics.json `hungryWolf`): one grab catches the nearest `grab` in the box (its depth × `depth`);
// each mouthful strikes and heals for each, and the strength buff is × how many were caught, a boss counting as `boss`
// (BACKLOG 145, SPEC M5.5 1e: a lone boss is worth grabbing too).
import { inert } from './consts';
import { game, W, sfx } from './state';
import { boxHit, hitTarget, lastHit } from './combat';
import { strikeSpots } from './choice';
import { starSip } from './bloodStar';
import { echoSip } from './commander';
import { faithPower, faithTime } from './damage';
import { heroStats } from './heroStats';
import { healHero } from './blood';
import { skillSpec } from './branch';
import { cdOf } from './pace';
import { statusOf } from './status';
import { trialCd } from './train';
import { unCast } from './absorb';
import { branchTally, recordEpicFx } from './stats';
import { epicNow } from './sets';
import { turnTo } from './face';
import type { SkillKey, SkillSpec, Wolf } from './data';
import type { Hero, Mon } from './types';

export type Grab = NonNullable<SkillSpec['grab']>;

/** One enemy held: whether it is lifted, its x offset from the hero. */
interface Held { m: Mon; lifted: boolean; dx: number }
/** The grab now: the enemies held ([] none), how many were caught (饿狼: a boss as `boss`), the hero move number it belongs to, mouthfuls taken. */
const G = { ms: [] as Held[], n: 0, cast: -1, sips: 0, k: '' as SkillKey, sipAt: -1 };
/** 夺血's strength buff: seconds left, the share it adds (after 信仰), the seconds it started with. */
const B = { left: 0, str: 0, time: 0 };

/** A new run, the 修炼场's 一键复位, a branch change: nothing held, no buff. */
export function resetDrain(): void { letGo(false); Object.assign(G, { ms: [], n: 0, cast: -1, sips: 0, k: '', sipAt: -1 }); Object.assign(B, { left: 0, str: 0, time: 0 }); }

/** 饿狼's data when it is the worn 史诗 and changes skill `k` (null otherwise). */
const wolf = (k: string): Wolf | null => {
  const e = epicNow() === 'hungryWolf' ? W.D.epics.hungryWolf : undefined; return e && e.skills.includes(k) ? e : null;
};
/** How many one grab of skill `k` catches (1; 饿狼 `grab`) and its box's depth × (1; 饿狼 `depth`); the bot reads it too. */
export const grabReach = (k: string): { n: number; depth: number } => { const w = wolf(k); return { n: w?.grab ?? 1, depth: w?.depth ?? 1 }; };
/** A boss, or a boss-size 修炼场 post (the trial's stand-in for one, as 雷鸣's 雷印 reads it). */
const bossLike = (m: Mon): boolean => m.kind === 'boss' || (m.kind === 'post' && m.post?.size === 'boss');
/** How many enemies `ms` count as for skill `k`'s grab: one each; with 饿狼 a boss counts `boss` (BACKLOG 145). The bot reads it too. */
export const grabCount = (k: string, ms: Mon[]): number => { const w = wolf(k); return ms.reduce((n, m) => n + (w && bossLike(m) ? w.boss : 1), 0); };

/** Whether enemy `m` can be lifted: not a boss, not a 修炼场 post or the trial post, not in its armor (an elite's wind-up). */
const liftable = (m: Mon): boolean => m.kind !== 'boss' && m.kind !== 'post' && m.kind !== 'dummy' && statusOf(m) !== 'armor';

/** The share strength is up by now (0 when the buff is off); damage.heroMain multiplies strength by 1 + this. */
export const drainStrUp = (): number => (B.left > 0 ? B.str : 0);
/** The buff for state() and the HUD: seconds left (null when off). */
export const drainBuff = (): { left: number; str: number; time: number } | null => (B.left > 0 ? { ...B } : null);
/** The buff skill data `s` gives at 信仰 `fai`: how long and how much (the skill info reads the same). */
export const buffOf = (s: { buff?: { str?: number; time: number } }, fai = heroStats().fai): { str: number; time: number } =>
  s.buff?.str ? { str: s.buff.str * faithPower(fai), time: faithTime(s.buff.time, fai) } : { str: 0, time: 0 };

/** HP one mouthful heals at the hero's max HP now (the fight and the skill info read it). */
export const sipHeal = (h: Hero, g: Grab): number => h.maxHp * g.heal;
/** The cooldown after catching nobody (训练场's cut too; the fight and the skill info read it). */
export const whiffCd = (k: SkillKey, g: Grab): number => cdOf(g.whiff.cd * trialCd(k));

/** What render/blood.ts draws: the held enemy, lifted or not, and when the last mouthful was taken (game time). */
export function grabNow(): { m: Mon; ms: { m: Mon; lifted: boolean }[]; lifted: boolean; sips: number; sipAt: number } | null {
  const ms = G.ms.filter((x) => !x.m.dead);
  return ms.length && W.hero?.cast === G.cast && W.hero.mkey === G.k ? { m: ms[0].m, ms: ms.map((x) => ({ m: x.m, lifted: x.lifted })), lifted: ms[0].lifted, sips: G.sips, sipAt: G.sipAt } : null;
}

/**
 * The nearest `n` enemies in the grab box in front of the hero, its depth × `depth` (not dead, not a prop, not invincible,
 * not behind; the trial post counts), nearest first.
 */
function nearest(h: Hero, g: Grab, n = 1, depth = 1): Mon[] {
  const box: Grab['box'] = [g.box[0], g.box[1], g.box[2] * depth, g.box[3], g.box[4]];
  // in the box and not behind the hero (a body straddling the hero's x would otherwise be grabbed from behind)
  return W.ents.filter((m) => !(m.dead || (inert(m.kind) && m.kind !== 'dummy') || statusOf(m) === 'inv' || !boxHit(h, box, m) || (m.x - h.x) * h.face < 0))
    .sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x)).slice(0, n);
}

/** Holds the lifted enemies where they were caught, `lift` px up (drawn), hit-stunned, not moving. */
function hold(h: Hero, g: Grab): void {
  for (const x of G.ms) {
    const m = x.m; if (!x.lifted || m.dead) continue;
    m.state = 'hurt'; m.stun = Math.max(m.stun, g.holdStun); m.vx = 0; m.vy = 0; m.x = h.x + h.face * x.dx; m.held = g.lift;
  }
}

/** Lets the held enemies go; `toss`: thrown forward with the grab's `throw` (else they are only put down). */
function letGo(toss: boolean, g?: Grab, h?: Hero): void {
  const ms = G.ms; G.ms = [];
  for (const { m, lifted } of ms) {
    m.held = 0;
    if (toss && g && h && lifted && !m.dead) { m.state = 'hurt'; m.st = 0; m.stun = g.throw.stun; m.vx = h.face * g.throw.knock * (m.km || 1); turnTo(m, -h.face, 'hit'); }
  }
}

/** The buff goes on (or starts again from full) when the grab is done: × the enemies caught (饿狼, BACKLOG 135). */
function buffUp(s: SkillSpec): void {
  const b = buffOf(s); if (!b.time) return;
  Object.assign(B, { left: b.time, str: b.str * Math.max(1, G.n), time: b.time });
}

/**
 * Per step of the hero's move `t` s in (logic/hero.ts moveStep): the reach at `grab.t`, a whiff stopping short, the held
 * enemy's mouthfuls, the invincibility while holding, the throw at the end of the window.
 */
export function drainMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, g = s?.grab; if (!s || !g || !k || !h.move) return;
  if (G.cast !== h.cast) {
    if (t < g.t) return;
    letGo(false); G.cast = h.cast; G.k = k; G.sips = 0; G.sipAt = -1; G.n = 0;
    const r = grabReach(k), got = nearest(h, g, r.n, r.depth);
    if (!got.length) {
      strikeSpots((q) => boxHit(h, [g.box[0], g.box[1], g.box[2] * r.depth, g.box[3], g.box[4]], q) && (q.x - h.x) * h.face >= 0, { cast: h.cast, key: k }); // BACKLOG 166b: its hand cannot be held, only knocked on
      // nobody caught: the move stops short, only the short cooldown runs (训练场's cut applies too)
      h.move = { ...h.move, dur: g.whiff.dur, cancel: Math.min(h.move.cancel, g.whiff.dur) }; h.cds[k] = whiffCd(k, g);
      unCast(k); // a whiff is not the first try: the trial post and the slow motion wait for a real catch (playtest 88)
      return;
    }
    G.ms = got.map((m) => ({ m, lifted: liftable(m), dx: Math.max(g.minDx, Math.abs(m.x - h.x)) })); G.n = grabCount(k, got); branchTally.drains++; sfx('heavy');
    if (G.n > 1 && wolf(k)) recordEpicFx(W.D.equipment.find((q) => q.fx === 'hungryWolf')?.name ?? 'hungryWolf');
  }
  if (!G.ms.length) return;
  // one that fell (or left the room) is let go; all gone: the grab is over
  G.ms = G.ms.filter((x) => { const ok = !x.m.dead && W.ents.includes(x.m); if (!ok) x.m.held = 0; return ok; });
  if (!G.ms.length) { buffUp(s); return; }
  if (t >= g.inv[0] && t <= g.inv[1]) h.inv = Math.max(h.inv, 0.03);
  hold(h, g);
  while (G.sips < g.ticks.length && t >= g.ticks[G.sips]) {
    G.sips++;
    for (const { m } of G.ms) {
      if (m.dead) continue;
      // 血星 (BACKLOG 114): the mouthful goes into the star and heals × drainHeal
      if (hitTarget(h, m, { ...g.sip, mult: g.mult }, h.x, k)) { healHero(h, sipHeal(h, g) * starSip(k, lastHit.dmg)); G.sipAt = game.atime; }
      echoSip(h, k, m, { ...g.sip, mult: g.mult }); // 统领降临 (BACKLOG 115): he takes a mouthful from the enemy nearest this one
    }
    G.ms = G.ms.filter((x) => { if (x.m.dead) x.m.held = 0; return !x.m.dead; });
    if (!G.ms.length) { buffUp(s); return; }
    hold(h, g);
  }
  if (t >= g.inv[1]) { letGo(true, g, h); buffUp(s); }
}

/** Each frame: the buff runs down; a grab whose move ended some other way lets go. */
export function drainTick(h: Hero, dt: number): void {
  if (B.left > 0) B.left = Math.max(0, B.left - dt);
  if (G.ms.length && (h.cast !== G.cast || h.mkey !== G.k || h.state !== 'move')) letGo(false);
}
