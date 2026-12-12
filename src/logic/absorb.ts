// Absorbing a star core (BACKLOG 24, docs/CLASS.md M2 怎么落地): which skills the hero knows, and the short scene after
// the first win over a boss that teaches one. Once the boss-down slow-mo is over and the room is clear, the core flies out of the weak spot,
// circles the hero once and sinks into the chest (the hero cannot move meanwhile); then the skill card shows, a training
// post stands up in the boss room, and the first cast of the new skill runs in slow motion.
import { ROOM, inert } from './consts';
import { game, W, save, sfx } from './state';
import { clamp } from './util';
import { inp } from './input';
import { burst, dust } from './fx';
import { bossOf } from './rooms';
import { bossSpeaking } from './bossEnd';
import { branchSkill, isBranchKey, SKILL_KEYS, skillSpec } from './branch';
import { lvOk } from './level';
import type { SkillKey } from './data';
import type { Hero, Mon, Pos } from './types';

/**
 * The absorb scene: waiting (`on` false), then running for `t` s; the core starts at the boss's weak spot (x0, y0, z0)
 * where it fell. `rest`: the core was knocked out of a yielding boss's keg hoop and lies on the floor there while he runs off.
 */
export interface Absorb { key: SkillKey; t: number; on: boolean; x0: number; y0: number; z0: number; rest?: boolean }

/**
 * The hero's level is high enough for skill `k` (BACKLOG 61: below its `lv` it is not cast, its key is greyed, the bots
 * never press it). The 修炼场 looks at it too since its 设等级 (BACKLOG 72); only its 学会全部技能 switch lifts it.
 */
export const lvPass = (k: SkillKey): boolean => !!game.dojo?.hero.learnAll || lvOk(k);
/** Skill `k` is known and the level is high enough for it. */
export const knows = (k: SkillKey): boolean => learned(k) && lvPass(k);
/**
 * Skill `k` is learned, whatever the level (the key shows, greyed while the level is too low). A base skill: no boss teaches it (挑天斩, 弧光斩), or the dungeon whose boss teaches it has been
 * cleared (the save keeps first clears in order), or it was absorbed in this run (the clear is saved at the door).
 * A branch skill (BACKLOG 44, SPEC M3 3.): never before changing class or while it has no effect fields yet; then by its
 * `from`: `class` at once, `foreman` / `baul` after the first clear of that boss's dungeon (or absorbed this run), `ch2`
 * not in M3. The 修炼场 switch 学会全部技能 knows them all (BACKLOG 41).
 */
export function learned(k: SkillKey): boolean {
  const D = W.D, all = !!game.dojo?.hero.learnAll;
  if (isBranchKey(k)) {
    const b = branchSkill(k); if (!b || !skillSpec(k)) return false;
    if (all || b.from === 'class') return true;
    if (b.from === 'ch2') return false;
    const i = D.dungeons.findIndex((g) => g.boss === b.from);
    return (i >= 0 && i < save.cleared) || game.learned === k;
  }
  if (all) return true;
  let taught = false;
  for (let i = 0; i < D.dungeons.length; i++) {
    if (D.bosses[D.dungeons[i].boss]?.skill !== k) continue;
    taught = true; if (i < save.cleared) return true;
  }
  return !taught || game.learned === k;
}
export const knownSkills = (): SkillKey[] => SKILL_KEYS.filter(knows);
/** Skills learned, usable or not (the HUD and the touch pad show a key for each). */
export const learnedSkills = (): SkillKey[] => SKILL_KEYS.filter(learned);

/** A boss died: on the first clear of a boss that teaches a skill not yet known, the absorb scene is queued. */
export function bossDown(e: Mon): void {
  // a branch key plays only once the current branch's skill on it has its effect (BACKLOG 44): never before changing class
  const k = bossOf(e).skill;
  if (!k || !skillSpec(k) || game.dojo || game.dungeon < save.cleared || learned(k)) return; // none in the 修炼场 (BACKLOG 55)
  const weak = bossOf(e).weak, x0 = clamp(e.x + e.face * weak[0], 20, ROOM.w - 20);
  // a yielding boss runs off with his keg: the core drops out of its hoop onto the floor and waits there (BACKLOG 29)
  if (e.end === 'yield') { game.absorb = { key: k, t: 0, on: false, x0, y0: e.y, z0: W.D.absorb.rest, rest: true }; burst(x0, e.y, e.z + weak[1], 8, '#ffd36b', 70, 0.4, 2); return; }
  game.absorb = { key: k, t: 0, on: false, x0, y0: e.y, z0: e.z + weak[1] - (e.end === 'kneel' ? W.D.props.kneelDrop : 0) }; // a kneeling boss's lamp is lower
}

/** The hero cannot act: the star core is flying in. */
/** The hero cannot act: the star core is flying in, or the 0.8 s change of outfit after picking a master (BACKLOG 49b). */
export const heroLocked = (): boolean => !!game.absorb?.on || (game.train?.lock ?? 0) > 0;

function begin(a: Absorb, h: Hero): void {
  a.on = true; a.t = 0;
  if (h.state === 'move') { h.move = null; h.mkey = null; h.state = h.z > 0 ? 'jump' : 'idle'; h.st = 0; }
  h.vx = 0; h.vy = 0; h.jvx = 0; h.jvy = 0;
}

/** The training post: stands `gap` px in front of the hero (inside the room, clear of the door). */
function spawnDummy(h: Hero, make: (x: number, y: number) => Mon): void {
  const x = clamp(h.x + h.face * W.D.absorb.dummy.gap, 60, ROOM.w - 120), e = make(x, h.y);
  e.face = x > h.x ? -1 : 1; W.ents.push(e); dust(x, h.y, 12);
}

/** Advances the absorb scene and the skill card; `make` builds the training post (combat.makeMon, passed in to keep imports one-way). */
export function updateAbsorb(dt: number, make: (x: number, y: number) => Mon): void {
  const A = W.D.absorb, h = W.hero;
  if (game.card) { game.card.t += dt; if (game.card.t >= A.card) game.card = null; }
  const a = game.absorb; if (!a || !h) return;
  // it waits for the boss-down slow-mo, for a lit boss to kneel, light up and say its lines (logic/bossEnd.ts), for the rest of the room to fall and for enemy bombs and rings to go: the hero is never locked while something can hit him
  if (!a.on) { if (game.slow > 0 || bossSpeaking() || h.dead || W.ents.some((e) => !e.dead && !inert(e.kind)) || W.projs.some((p) => p.k !== 'wave' && p.k !== 'gwave')) return; begin(a, h); sfx('skill'); }
  a.t += dt;
  // a short white-gold trail behind the core, in game time
  const p = corePos(); if (p && Math.floor(a.t * 20) !== Math.floor((a.t - dt) * 20)) W.parts.push({ t: 'spark', x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 10, life: 0.25, max: 0.25, size: 1, col: '#ffd36b' });
  if (a.t < A.lock) return;
  const c = chest(h);
  burst(c.x, c.y, c.z, 14, '#fff6d8', 110, 0.4, 2); burst(c.x, c.y, c.z, 8, '#ffd36b', 80, 0.4, 2);
  h.flash = 0.18; // the hero lights up as the core sinks in
  game.absorb = null; game.learned = a.key; game.trial = a.key; game.card = { key: a.key, t: 0 };
  inp.buf = null; sfx('clear');
  spawnDummy(h, make);
}

/** The mark on the hero's chest the core sinks into. */
const chest = (h: Hero): Pos => ({ x: h.x + h.face * 2, y: h.y, z: h.z + h.h * 0.6 });

/** Where the star core is now (`s`: its size factor), or null outside the scene. */
export function corePos(): (Pos & { s: number }) | null {
  const a = game.absorb, h = W.hero; if (!a || !h) return null;
  if (!a.on) return a.rest ? { x: a.x0, y: a.y0, z: a.z0 + Math.sin(game.atime * 4) * 1.5, s: 1 } : null; // lying on the floor, bobbing a little
  const A = W.D.absorb, c = chest(h), R = A.orbitR, th0 = a.x0 >= h.x ? 0 : Math.PI;
  const orbit = (th: number): Pos => ({ x: h.x + Math.cos(th) * R, y: h.y + Math.sin(th) * R * 0.4, z: c.z });
  const lerp = (p: Pos, q: Pos, u: number): Pos => ({ x: p.x + (q.x - p.x) * u, y: p.y + (q.y - p.y) * u, z: p.z + (q.z - p.z) * u });
  const t = a.t, o = orbit(th0);
  if (t < A.fly) { const u = t / A.fly, e = 1 - (1 - u) ** 2, p = lerp({ x: a.x0, y: a.y0, z: a.z0 }, o, e); return { ...p, z: p.z + Math.sin(Math.PI * u) * 24, s: 1 }; }
  if (t < A.fly + A.orbit) return { ...orbit(th0 + Math.PI * 2 * (t - A.fly) / A.orbit), s: 1 };
  const rest = Math.max(1e-6, A.lock - A.fly - A.orbit), u = clamp((t - A.fly - A.orbit) / rest, 0, 1);
  return { ...lerp(o, c, u * u), s: 1 - u * 0.7 };
}

/** A skill was cast: the first cast of the skill just learned plays in slow motion for the whole move. */
export function skillCast(k: SkillKey): void { if (game.trial === k) { game.trial = null; game.trialSlow = k; } }

/** Time scale from the first-cast slow motion (1 when off); ends when the hero leaves that move. */
export function trialScale(): number {
  const k = game.trialSlow; if (!k) return 1;
  if (W.hero?.mkey !== k) { game.trialSlow = null; return 1; }
  return W.D.absorb.slow;
}
