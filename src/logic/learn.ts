// Learning a skill (BACKLOG 85, SPEC M3.6 3.): by level (the moment the hero reaches it, whatever the branch), from a
// star core (logic/absorb.ts) or from a master. A new skill goes into the first empty slot and into the save's `fresh`
// (learned, not cast yet): its first cast plays slow (logic/absorb.ts skillCast), and every room cleared while `fresh`
// still holds a skill puts up a training post left of the door. During play the skill card shows and nothing locks the
// hero; learned at the result (the first-clear EXP), the result panel lists it instead.
import { ROOM } from './consts';
import { game, save, W } from './state';
import { dust } from './fx';
import { hasEffect, knows } from './absorb';
import { skillIds, skillSpec } from './branch';
import { classSkill } from './heroClass';
import { inBar, placeNew } from './skillbar';
import { recordLearn, type LearnHow } from './stats';
import type { SkillKey } from './data';
import type { Mon } from './types';

/**
 * Skill `k` was just learned (`how`: by level, star core): it joins `fresh` and the first empty slot; in play the skill
 * card says so (学会：…, 按 … 试试, or that the bar was full). Nothing in the 修炼场 (its save is a copy).
 */
export function newSkill(k: SkillKey, how: LearnHow): void {
  if (game.dojo) return;
  if (!Array.isArray(save.fresh)) save.fresh = [];
  if (!save.fresh.includes(k)) save.fresh.push(k);
  const full = !skillSpec(k)?.teaches && !placeNew(k); // a full bar keeps it in the skill page (SPEC M3.6 1.)
  const atResult = game.mode === 'result' || !!game.choice?.end; // 天洞's first clear is counted as the ending's show begins (BACKLOG 167)
  recordLearn(k, how, atResult);
  if (!atResult) game.card = { key: k, t: 0, full };
}

/**
 * Skills `ks` were learned from a master (the 训练场 拜师, the test stage's 转职; the 整理 has put them on the bar and the
 * caller shows its own card): they join `fresh` like any new skill (SPEC M3.6 3.: every new skill gets a training post).
 */
export function masterSkills(ks: SkillKey[]): void {
  if (game.dojo) return;
  if (!Array.isArray(save.fresh)) save.fresh = [];
  for (const k of ks) { if (!save.fresh.includes(k)) save.fresh.push(k); recordLearn(k, 'master', false); }
}

/** The skills level `lv` teaches the hero's class (`from: { level }`; one with no effect yet teaches nothing). */
export const levelSkills = (lv: number): SkillKey[] =>
  skillIds().filter((k) => { const s = skillSpec(k); return !!s && classSkill(k) && 'level' in s.from && s.from.level === lv && hasEffect(s); });

/** The hero just reached level `lv`: every skill that level teaches is learned now. */
export function learnAtLevel(lv: number): void { for (const k of levelSkills(lv)) newSkill(k, 'level'); }

/**
 * A room was cleared (not in the 修炼场, 训练场 or the gate scene): while `fresh` holds a skill not cast yet (learned, on the bar), a training
 * post stands up `absorb.trial.gap` px left of the door (`make` is combat.makeMon('dummy'), passed in to keep imports one-way).
 */
export function trialPost(make: (x: number, y: number) => Mon): void {
  const T = W.D.absorb.trial;
  // only a skill that can be tried counts: learned, its level reached and on the bar (another master's after a test-stage 转职, or one taken
  // off the bar, would otherwise stay in `fresh` and put a post up after every room)
  if (!T.onClear || game.dojo || game.train || game.gate || !W.hero || !(save.fresh ?? []).some((k) => knows(k) && (inBar(k) || (!!skillSpec(k)?.teaches && inBar('shape'))))) return;
  if (W.ents.some((e) => e.kind === 'dummy' && !e.dead)) return; // one post is enough (a star core's may stand already)
  const x = ROOM.w - DOOR_X - T.gap, y = (ROOM.top + ROOM.bot) / 2, e = make(x, y);
  e.face = -1; W.ents.push(e); dust(x, y, 12);
}
/** The door's centre, px from the right end of the room (render/background.ts draws it there). */
const DOOR_X = 34;
