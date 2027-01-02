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
import { skillIds, skillSpec } from './branch';
import { classSkill } from './heroClass';
import { heroLv, lvOk } from './level';
import { newSkill } from './learn';
import { coreSkill } from './chapter';
import type { SkillKey, SkillSpec } from './data';
import type { Hero, Mon, Pos } from './types';

/**
 * The absorb scene: waiting (`on` false), then running for `t` s; the core starts at the boss's weak spot (x0, y0, z0)
 * where it fell. `rest`: the core was knocked out of a yielding boss's keg hoop and lies on the floor there while he runs off.
 */
export interface Absorb { key: SkillKey; t: number; on: boolean; x0: number; y0: number; z0: number; rest?: boolean }

/**
 * The hero's level is high enough for skill `k` (BACKLOG 61: below its `lv` it is not cast, its key is greyed, the bots
 * never press it). The 修炼场 looks at it too since its 设等级 (BACKLOG 72); only its 学会全部技能 switch lifts it. The
 * skill a master lends in the 训练场 can be tried at any level (SPEC M3.6 5.: it needs Lv 20 once taught).
 */
export const lvPass = (k: SkillKey): boolean => !!game.dojo?.hero.learnAll || lvOk(k) || (!!game.train?.near && 'master' in (skillSpec(k)?.from ?? {}));
/** Skill `k` is known and the level is high enough for it. */
export const knows = (k: SkillKey): boolean => learned(k) && lvPass(k);
/**
 * Skill `k` is learned, whatever the level (BACKLOG 83: by its `from`; BACKLOG 85). 开局 at once; a level once it is
 * reached; a star core once the dungeon whose boss holds it has been cleared (the save keeps first clears in order) or it
 * was absorbed in this run (the clear is saved at the door) — these two whatever the branch, except a chapter 2 core
 * whose `skill` is by branch: only the current branch's (SPEC M4 2.). A master's once that branch is picked (the 训练场
 * lends a master's branch by putting it in the save for a while); another branch's master skill never, another class's skill never (BACKLOG 201). The 修炼场 switch 学会全部技能 knows them all (BACKLOG 41). A skill with no effect yet: never.
 */
export function learned(k: SkillKey): boolean {
  const s = skillSpec(k); if (!s || !classSkill(k) || !hasEffect(s)) return false;
  const f = s.from, all = !!game.dojo?.hero.learnAll;
  if ('start' in f) return true;
  // 格挡: entering the 镜湖 teaches it, kept once awake (BACKLOG 113); this branch's 觉醒技: the 镜湖's first 完美格挡
  if ('lake' in f) return lakeTaught();
  if ('awaken' in f) return s.school === save.branch && (all || save.flags.awakened || (!!game.lake && game.lake.phase !== 'fight'));
  // a level or a star core teaches it whatever the branch (SPEC M3.6 3.: no 转职 needed, any branch)
  if ('level' in f) return all || heroLv() >= f.level;
  if ('core' in f) {
    // SPEC M4 2.: a chapter 2 core teaches this branch's skill, a chapter 1 one this class's (学会全部技能 too); after a test-stage 转职 the new branch's one
    const B = W.D.bosses[f.core];
    if (B && typeof B.skill === 'object' && B.skill && coreSkill(B, save.branch) !== k) return false;
    if (s.school !== 'common' && !B && s.school !== save.branch) return false; // its boss is not in the data yet: this branch's only
    if (all) return true;
    const i = W.D.dungeons.findIndex((g) => g.boss === f.core);
    return (i >= 0 && i < save.cleared) || game.learned === k;
  }
  if (s.school !== 'common' && s.school !== save.branch) return false;
  return all || 'master' in f;
}
/** What the 镜湖 teaches (格挡; of a 骑士's 举盾 only the slow-down, BACKLOG 316) is known: on entering it, and for good once awake. */
export const lakeTaught = (): boolean => !!game.dojo?.hero.learnAll || save.flags.awakened || !!game.lake;
/**
 * Skill `s` does something: a hit, a multi-hit, a wave, a slam, a circle, a detonation or a dash cut. Until its effect
 * is made (BACKLOG 86–88: 夺血, 炎魂阵, 剑气斩) a skill is not learned, and its boss's star core is not absorbed (BACKLOG 44).
 */
export const hasEffect = (s: SkillSpec): boolean => !!(s.teaches || s.swoop || s.orbit || s.gust || s.hits || s.blink || s.smoke || s.trap || s.fire || s.rainOf || s.hook || s.imprint || s.decoy || s.kill || s.acid || s.rend || s.snap || s.brand || s.star || s.pit || s.slit || s.ball || s.darts || s.strike || s.trade || s.chord || s.halt || s.wall || s.cloud || s.rain || s.portal || s.turn || s.drift || s.spirit || s.multi || s.wave || s.slam || s.circle || s.detonate || s.charge || s.grab || s.pull || s.absorb || s.panel || s.link || s.summon || s.turns || s.guard || s.awaken || s.lob || s.fan || s.shots || s.machine || s.ring || s.rally || s.hold || s.barrage || s.overload || s.maul || s.held || s.burst || s.pet || s.burrow || s.ward || s.ground || s.sinFire);
export const knownSkills = (): SkillKey[] => skillIds().filter(knows);
/** Skills learned, usable or not (the skill bar and the touch pad show a key for each one on the bar). */
export const learnedSkills = (): SkillKey[] => skillIds().filter(learned);

/** A boss died: on the first clear of a boss that teaches a skill not yet known, the absorb scene is queued. */
export function bossDown(e: Mon): void {
  const k = coreSkill(bossOf(e), save.branch) as SkillKey | null; // by branch in chapter 2 (SPEC M4 2.)
  const s = k ? skillSpec(k) : undefined;
  if (!k || !s || !hasEffect(s) || game.dojo || game.dungeon < save.cleared || learned(k)) return; // none in the 修炼场 (BACKLOG 55)
  const weak = bossOf(e).weak, x0 = clamp(e.x + e.face * weak[0], 20, ROOM.w - 20);
  // a yielding boss runs off with his keg: the core drops out of its hoop onto the floor and waits there (BACKLOG 29)
  if (e.end === 'yield') { game.absorb = { key: k, t: 0, on: false, x0, y0: e.y, z0: W.D.absorb.rest, rest: true }; burst(x0, e.y, e.z + weak[1], 8, '#ffd36b', 70, 0.4, 2); return; }
  // 赛勒斯 (BACKLOG 109): out of the cracked engine lying on the floor behind him
  if (e.end === 'sit') { game.absorb = { key: k, t: 0, on: false, x0, y0: e.y, z0: W.D.absorb.rest }; return; }
  game.absorb = { key: k, t: 0, on: false, x0, y0: e.y, z0: e.z + weak[1] - (e.end === 'kneel' || e.end === 'bow' ? W.D.props.kneelDrop : 0) }; // a kneeling boss's lamp is lower
}

/** The hero cannot act: the star core is flying in. */
/** The hero cannot act: the star core is flying in, or the 0.8 s change of outfit after picking a master (BACKLOG 49b). */
export const heroLocked = (): boolean => !!game.absorb?.on || (game.train?.lock ?? 0) > 0 || game.lake?.phase === 'show' || game.choice?.phase === 'show'; // 镜湖's awakening scene (BACKLOG 113); an ending's (BACKLOG 166b)

function begin(a: Absorb, h: Hero): void {
  a.on = true; a.t = 0;
  if (h.state === 'move') { h.move = null; h.mkey = null; h.state = h.z > 0 ? 'jump' : 'idle'; h.st = 0; }
  h.vx = 0; h.vy = 0; h.jvx = 0; h.jvy = 0;
}

/**
 * The training post: stands `gap` px in front of the hero (inside the room, clear of the door). One post a room (BACKLOG
 * 103): the star core's takes the place of the door's one (logic/learn.ts trialPost), which goes in a puff of dust.
 */
function spawnDummy(h: Hero, make: (x: number, y: number) => Mon): void {
  for (let i = W.ents.length - 1; i >= 0; i--) { const m = W.ents[i]; if (m.kind === 'dummy' && !m.dead) { dust(m.x, m.y, 8); W.ents.splice(i, 1); if (game.focus === m) game.focus = null; } }
  const x = clamp(h.x + h.face * W.D.absorb.dummy.gap, 60, ROOM.w - 120), e = make(x, h.y);
  e.face = x > h.x ? -1 : 1; W.ents.push(e); dust(x, h.y, 12);
}

/** Advances the absorb scene and the skill card; `make` builds the training post (combat.makeMon, passed in to keep imports one-way). */
export function updateAbsorb(dt: number, make: (x: number, y: number) => Mon): void {
  const A = W.D.absorb, h = W.hero;
  if (game.card) { game.card.t += dt; if (game.card.t >= A.card) game.card = null; }
  const a = game.absorb; if (!a || !h) return;
  // it waits for the boss-down slow-mo, for a lit boss to kneel, light up and say its lines (logic/bossEnd.ts), for the rest of the room to fall and for enemy bombs and rings to go: the hero is never locked while something can hit him
  if (!a.on) { if (game.slow > 0 || bossSpeaking() || h.dead || (h.state === 'move' && h.move?.turn) /* 逆转 (BACKLOG 261): he gets there first */ || W.ents.some((e) => !e.dead && !inert(e.kind)) || W.projs.some((p) => !['wave', 'gwave', 'wall', 'rain', 'back'].includes(p.k))) return; begin(a, h); sfx('skill'); }
  a.t += dt;
  // a short white-gold trail behind the core, in game time
  const p = corePos(); if (p && Math.floor(a.t * 20) !== Math.floor((a.t - dt) * 20)) W.parts.push({ t: 'spark', x: p.x, y: p.y, z: p.z, vx: 0, vy: 0, vz: 10, life: 0.25, max: 0.25, size: 1, col: '#ffd36b' });
  if (a.t < A.lock) return;
  const c = chest(h);
  burst(c.x, c.y, c.z, 14, '#fff6d8', 110, 0.4, 2); burst(c.x, c.y, c.z, 8, '#ffd36b', 80, 0.4, 2);
  h.flash = 0.18; // the hero lights up as the core sinks in
  game.absorb = null; game.learned = a.key;
  newSkill(a.key, 'core'); // the skill card, the first empty slot, `fresh` (BACKLOG 85)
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

/**
 * A skill was cast: the first cast of a skill learned and not cast yet (`fresh`, BACKLOG 85) plays in slow motion for the
 * whole move, and it leaves `fresh` (no more training posts for it). Not in the 修炼场 (its save is a copy).
 */
export function skillCast(k: SkillKey): void {
  if (game.dojo || !save.fresh?.includes(k)) return;
  save.fresh = save.fresh.filter((x) => x !== k); game.trialSlow = k;
}

/** A first cast that did nothing (夺血 catching nobody, BACKLOG 88) does not count: back into `fresh`, the slow motion kept for the next. */
export function unCast(k: SkillKey): void {
  if (game.trialSlow !== k) return;
  game.trialSlow = null; if (!save.fresh.includes(k)) save.fresh.push(k);
}

/** Time scale from the first-cast slow motion (1 when off); ends when the hero leaves that move. */
export function trialScale(): number {
  const k = game.trialSlow; if (!k) return 1;
  if (W.hero?.mkey !== k) { game.trialSlow = null; return 1; }
  return W.D.absorb.slow;
}

/**
 * The learned-skill card's opacity: it fades in over view.json `cardIn` s of real time (`rt`, also in slow motion,
 * SPEC M5 1d) and out over its last 0.6 s of game time.
 */
export function cardAlpha(c: { t: number; rt?: number }): number {
  return clamp(Math.min((c.rt ?? 0) / W.D.view.cardIn, (W.D.absorb.card - c.t) / 0.6), 0, 1);
}
