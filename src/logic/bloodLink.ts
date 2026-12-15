// 鲜血链接 (BACKLOG 94, SPEC M3.6 10.): a 血刃 skill (修炼场 only in M3.6). At `link.t` s it ties a blood line to the nearest
// enemy in front (bosses too) for `link.time` s; casting again ties a new one and starts the time over. While tied,
// `link.share` of the HP the hero loses — monster hits (combat.hitTarget), HP paid for skills and 暴走's drain (ways.payCost)
// — goes onto the tied enemy as 转嫁 (a fixed number: no defense, no crit, no "deal more"; counted under 鲜血链接) and the
// hero loses that much less. It snaps when the enemy falls or the time runs out. Every number comes from data/skills.json `link`.
import { fxRandom } from './rng';
import { inert } from './consts';
import { game, W, sfx } from './state';
import { skillSpec } from './branch';
import { rangeK } from './pace';
import { statusOf } from './status';
import { transfer } from './ways';
import { branchTally } from './stats';
import { starNow, starStore } from './bloodStar';
import { recordReact } from './awake';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon } from './types';

const BLOOD = '#b3202a';
const rnd = (a: number, b: number): number => a + fxRandom() * (b - a);

/** The tie now: the enemy, seconds left, the skill that made it; `cast` the hero move whose link has gone off. */
const L = { e: null as Mon | null, left: 0, k: '' as SkillKey, cast: -1 };
/** A line that just snapped (render/blood.ts lets its two halves fall): where its ends were and when (game time). */
const snap = { at: -Infinity, x0: 0, y0: 0, z0: 0, x1: 0, y1: 0, z1: 0 };
/** Blood-red motes running along the line from the hero to the enemy (game time each one set off). */
const motes: number[] = [];

/** A new run, the 修炼场's 一键复位, a branch change: nothing tied. */
export function resetLink(): void { Object.assign(L, { e: null, left: 0, k: '', cast: -1 }); snap.at = -Infinity; motes.length = 0; }

/** The share of a loss the link moves now: `link.share`, 血星's `linkShare` in its state (BACKLOG 114; the skill info reads it too). */
export const shareNow = (p: { share: number }): number => starNow()?.linkShare ?? p.share;

/** The enemy tied now (null when none). */
export const linked = (): Mon | null => (L.e && !L.e.dead && L.left > 0 ? L.e : null);
/** The tie for state() and the HUD: the enemy and seconds left. */
export const linkNow = (): { e: Mon; left: number } | null => { const e = linked(); return e ? { e, left: L.left } : null; };
/** For render/blood.ts: the line that last snapped and the motes on the line now (their age in s). */
export const linkSnap = (): typeof snap & { age: number } => ({ ...snap, age: game.atime - snap.at });
export const linkMotes = (): number[] => motes.map((t) => game.atime - t);
/** Seconds a mote takes from the hero's chest to the enemy's. */
export const MOTE_T = 0.35;

/** Cuts the line (the enemy fell, the time ran out, a new one is tied): it breaks in the middle and falls. */
function breakLink(h: Hero | null = W.hero): void {
  const e = L.e; L.e = null; L.left = 0; motes.length = 0;
  if (e && h) Object.assign(snap, { at: game.atime, x0: h.x, y0: h.y, z0: h.z + 24, x1: e.x, y1: e.y, z1: e.z + e.h * 0.55 });
}

/** Enemies the link can reach: from 0 to `range` px in front, `depth` px of the row (both × skill range); living, not a prop or an invincible one. */
function inReach(h: Hero, p: NonNullable<SkillSpec['link']>, big: number): Mon[] {
  return W.ents.filter((m) => !m.dead && !inert(m.kind) && m.state !== 'spawn' && statusOf(m) !== 'inv'
    && (m.x - h.x) * h.face >= 0 && (m.x - h.x) * h.face <= p.range * big && Math.abs(m.y - h.y) <= p.depth * big);
}

/** Per step of the hero's move `t` s in (logic/hero.ts moveStep): at `link.t` the nearest one in reach is tied (nobody in reach: nothing). */
export function linkMove(h: Hero, t: number): void {
  const k = h.mkey as SkillKey | null, s = k ? skillSpec(k) : undefined, p = s?.link; if (!s || !p || !k || L.cast === h.cast || t < p.t) return;
  L.cast = h.cast;
  const near = inReach(h, p, rangeK(k)).sort((a, b) => Math.abs(a.x - h.x) - Math.abs(b.x - h.x))[0]; if (!near) return;
  if (L.e && L.e !== near) breakLink(h);
  L.e = near; L.left = p.time; L.k = k; motes.length = 0;
  sfx('hit');
  for (let i = 0; i < 4; i++) W.parts.push({ t: 'ember', x: near.x + rnd(-4, 4), y: near.y, z: near.z + near.h * 0.55 + rnd(-4, 4), vx: rnd(-10, 10), vz: rnd(10, 30), life: 0.35, max: 0.35, size: 2, col: BLOOD });
}

/** Each frame: the time runs down; the line snaps when it is out or the enemy has fallen. */
export function linkTick(dt: number): void {
  while (motes.length && game.atime - motes[0] > MOTE_T) motes.shift();
  if (!L.e) return;
  L.left -= dt;
  if (L.e.dead || L.e.hp <= 0 || L.left <= 0) breakLink();
}

/**
 * The hero is about to lose `v` HP (a hit, a cost, 暴走's drain): while tied, `share` of it (rounded; under 1 none) goes
 * onto the enemy as 转嫁 under 鲜血链接. Returns the HP moved; the caller takes only the rest off the hero. Nothing while
 * the enemy is invincible.
 */
export function linkShare(v: number): number {
  const e = linked(), p = skillSpec(L.k)?.link; if (!e || !p || v <= 0 || statusOf(e) === 'inv') return 0;
  const part = Math.round(v * shareNow(p)); if (part < 1) return 0;
  transfer(e, part, L.k); branchTally.linked += part;
  if (starNow()) { starStore(part); recordReact(L.k); } // 血星 (BACKLOG 114): what was moved goes into the star
  motes.push(game.atime);
  if (e.dead || e.hp <= 0) breakLink();
  return part;
}
