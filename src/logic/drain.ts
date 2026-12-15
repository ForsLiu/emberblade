// 夺血 (BACKLOG 88, SPEC M3.6 4.): the hero grabs the nearest enemy in front; caught, it is held (lifted, unless it is a
// boss or an elite in its armor: those keep going) and struck three times, each mouthful healing a share of max HP; the
// hero is invincible from the catch to the throw, then strength is up for a while (信仰 lengthens and strengthens it,
// docs/GROWTH.md). Nobody caught: the move stops short and only a short cooldown runs. Any branch can do this; every number
// comes from data/skills.json `grab` and `buff`.
import { inert } from './consts';
import { game, W, sfx } from './state';
import { boxHit, hitTarget, lastHit } from './combat';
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
import { branchTally } from './stats';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

export type Grab = NonNullable<SkillSpec['grab']>;

/** The grab now: the enemy held (or null), whether it is lifted, the hero move number it belongs to, its x offset, mouthfuls taken. */
const G = { m: null as Mon | null, lifted: false, cast: -1, dx: 0, sips: 0, k: '' as SkillKey, sipAt: -1 };
/** 夺血's strength buff: seconds left, the share it adds (after 信仰), the seconds it started with. */
const B = { left: 0, str: 0, time: 0 };

/** A new run, the 修炼场's 一键复位, a branch change: nothing held, no buff. */
export function resetDrain(): void { letGo(false); Object.assign(G, { m: null, lifted: false, cast: -1, dx: 0, sips: 0, k: '', sipAt: -1 }); Object.assign(B, { left: 0, str: 0, time: 0 }); }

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
export function grabNow(): { m: Mon; lifted: boolean; sips: number; sipAt: number } | null {
  return G.m && !G.m.dead && W.hero?.cast === G.cast && W.hero.mkey === G.k ? { m: G.m, lifted: G.lifted, sips: G.sips, sipAt: G.sipAt } : null;
}

/** The nearest enemy in the grab box in front of the hero (not dead, not a prop, not invincible, not behind; the trial post counts). */
function nearest(h: Hero, g: Grab): Mon | null {
  let best: Mon | null = null, bd = Infinity;
  for (const m of W.ents) {
    // in the box and not behind the hero (a body straddling the hero's x would otherwise be grabbed from behind)
    if (m.dead || (inert(m.kind) && m.kind !== 'dummy') || statusOf(m) === 'inv' || !boxHit(h, g.box, m) || (m.x - h.x) * h.face < 0) continue;
    const d = Math.abs(m.x - h.x); if (d < bd) { bd = d; best = m; }
  }
  return best;
}

/** Holds a lifted enemy where it was caught, `lift` px up (drawn), hit-stunned, not moving. */
function hold(h: Hero, g: Grab): void {
  const m = G.m!; if (!G.lifted) return;
  m.state = 'hurt'; m.stun = Math.max(m.stun, g.holdStun); m.vx = 0; m.vy = 0; m.x = h.x + h.face * G.dx; m.held = g.lift;
}

/** Lets the held enemy go; `toss`: thrown forward with the grab's `throw` (else it is only put down). */
function letGo(toss: boolean, g?: Grab, h?: Hero): void {
  const m = G.m; G.m = null; if (!m) return;
  m.held = 0;
  if (toss && g && h && G.lifted && !m.dead) { m.state = 'hurt'; m.st = 0; m.stun = g.throw.stun; m.vx = h.face * g.throw.knock * (m.km || 1); m.face = -h.face; }
}

/** The buff goes on (or starts again from full) when the grab is done. */
function buffUp(s: SkillSpec): void {
  const b = buffOf(s); if (!b.time) return;
  Object.assign(B, { left: b.time, str: b.str, time: b.time });
}

/**
 * Per step of the hero's move `t` s in (logic/hero.ts moveStep): the reach at `grab.t`, a whiff stopping short, the held
 * enemy's mouthfuls, the invincibility while holding, the throw at the end of the window.
 */
export function drainMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, g = s?.grab; if (!s || !g || !k || !h.move) return;
  if (G.cast !== h.cast) {
    if (t < g.t) return;
    letGo(false); G.cast = h.cast; G.k = k; G.sips = 0; G.sipAt = -1;
    const m = nearest(h, g);
    if (!m) {
      // nobody caught: the move stops short, only the short cooldown runs (训练场's cut applies too)
      h.move = { ...h.move, dur: g.whiff.dur, cancel: Math.min(h.move.cancel, g.whiff.dur) }; h.cds[k] = whiffCd(k, g);
      unCast(k); // a whiff is not the first try: the trial post and the slow motion wait for a real catch (playtest 88)
      return;
    }
    G.m = m; G.lifted = liftable(m); G.dx = Math.max(g.minDx, Math.abs(m.x - h.x)); branchTally.drains++; sfx('heavy');
  }
  const m = G.m; if (!m) return;
  if (m.dead || !W.ents.includes(m)) { letGo(false); buffUp(s); return; }
  if (t >= g.inv[0] && t <= g.inv[1]) h.inv = Math.max(h.inv, 0.03);
  hold(h, g);
  while (G.sips < g.ticks.length && t >= g.ticks[G.sips]) {
    G.sips++;
    // 血星 (BACKLOG 114): the mouthful goes into the star and heals × drainHeal
    if (hitTarget(h, m, { ...g.sip, mult: g.mult }, h.x, k)) { healHero(h, sipHeal(h, g) * starSip(k, lastHit.dmg)); G.sipAt = game.atime; }
    echoSip(h, k, m, { ...g.sip, mult: g.mult }); // 统领降临 (BACKLOG 115): he takes a mouthful from the enemy nearest this one
    if (m.dead) { letGo(false); buffUp(s); return; }
    hold(h, g);
  }
  if (t >= g.inv[1]) { letGo(true, g, h); buffUp(s); }
}

/** Each frame: the buff runs down; a grab whose move ended some other way lets go. */
export function drainTick(h: Hero, dt: number): void {
  if (B.left > 0) B.left = Math.max(0, B.left - dt);
  if (G.m && (h.cast !== G.cast || h.mkey !== G.k || h.state !== 'move')) letGo(false);
}
