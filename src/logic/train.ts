// 训练场 (BACKLOG 49, SPEC M3 8., docs/STORY.md 转职「三位师父」): after the first clear of 灰烬林 the hero walks into the
// guild's back yard instead of the menu: a room with no monsters, 乌尔夫, 莫甘 and 凯瑟琳 standing left of a training post
// each, a wooden door on the right. Walking up to a master (within `near` px along the room) tries that branch: its Q and W
// can be cast (cooldown × `cd`, no MP, no HP), its core passives work; trying 乌尔夫 drops the hero to `hp` of max HP so
// 血怒 shows at once. Walking away puts everything back (full HP, circles gone, 大剑 in hand). The first time near a master
// they say their line; the first time a trial skill hits their post, why they came. Walking into the door goes back to
// 落星镇 (hooks.trainDone) once a master is picked; before that it opens the 拜师 panel (BACKLOG 49b: hooks.showPick, mode
// 'pick'). Picking (after one confirm) saves the branch, changes the outfit (0.8 s locked), the master and the hero speak
// and the skill card lists what was learned; trying stops (the hero now has their own branch).
// The trial branch is put in `save.branch` while near a master (everything that reads the branch just works), and is
// never written: writeSave saves the branch the hero came in with (`real`).
import { game, W, save, hooks, writeSave, sfx, type Save } from './state';
import { STORY, type Train } from './story';
import { sayOnce } from './bubbles';
import { banner, burst } from './fx';
import { learned } from './absorb';
import { masterSkills } from './learn';
import { inp, releaseAll } from './input';
import { TXT } from './text';
import { ROOM } from './consts';
import { plainPost } from './dojo';
import { resetRune } from './rune';
import { syncHero } from './heroStats';
import { resetSaint } from './saint';
import { resetBlood } from './blood';
import { isBranchKey, setBranch, skillIds, skillSpec } from './branch';
import { tidyAfterChange } from './skillbar';
import { BRANCH_IDS, type BranchId, type SkillKey } from './data';
import type { Mon } from './types';

/** The 训练场 in progress: the branch the hero came in with, the master being tried (people.json id) or null. */
export interface TrainRun { real: BranchId | null; near: string | null; done: boolean; lock: number }

export const trainData = (): Train => STORY.train;

/** The branch whose master is people.json id `who`, or null. */
export const masterBranch = (who: string): BranchId | null => BRANCH_IDS.find((b) => W.D.branches[b]?.master === who) ?? null;

/** Index into `dungeons` after whose first clear the 训练场 comes (灰烬林). */
export const trainAfter = (): number => W.D.dungeons.findIndex((d) => d.boss === trainData().after);

/** The save has cleared 灰烬林 and has no branch yet (old saves too): 落星镇 shows 训练场 and 玛格 sends the hero there. */
export const needsTraining = (s: Save = save): boolean => !s.branch && trainAfter() >= 0 && s.cleared > trainAfter();

/** The run that just ended was 灰烬林 and no master has been picked yet: its result leads to the 训练场, not the menu. */
export const trainNext = (): boolean => game.dungeon === trainAfter() && needsTraining();

/** Builds the yard: a master and their post for each entry in `train.masters`; `make` builds a bare entity of a kind. */
export function setupTrain(make: (kind: 'prop' | 'post', x: number, y: number) => Mon): TrainRun {
  const T = trainData(), P = W.D.props.people;
  let id = 1;
  for (const [who, [x, y]] of Object.entries(T.masters)) {
    const m = make('prop', x, y), [w, h] = P[who];
    Object.assign(m, { w, h, face: 1, state: 'idle', inv: 0 });
    m.prop = { kind: 'master', who, flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 };
    W.ents.push(m);
    W.ents.push(plainPost(make('post', x + T.post, y), id++, x + T.post, y));
  }
  const run: TrainRun = { real: save.branch, near: null, done: false, lock: 0 };
  game.train = run;
  banner(TXT.bannerTrain);
  return run;
}

const masterEnt = (who: string): Mon | undefined => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who && !e.remove);

/** The master the hero is near (within `near` px along the room, the nearest one), or null. */
export function nearMaster(x: number): string | null {
  const T = trainData(); let best: string | null = null, d = T.near;
  for (const [who, [mx]] of Object.entries(T.masters)) { const dx = Math.abs(x - mx); if (dx <= d) { d = dx; best = who; } }
  return best;
}

/** Stops trying a master: back to the real branch, full HP, circles gone, 大剑 in hand, branch cooldowns cleared. */
function leave(r: TrainRun): void {
  const h = W.hero; r.near = null;
  save.branch = r.real; resetRune(); resetSaint(); resetBlood(); syncHero();
  // lines of the master walked away from that have not come up yet are dropped (the next master speaks at once)
  // a dropped line never showed, so it is not 'seen': it can come up again next time (playtest 49)
  const drop = game.talk.filter((b, i) => i > 0 && (b.ent as Mon).prop?.kind === 'master');
  game.talk = game.talk.filter((b) => !drop.includes(b));
  for (const b of drop) save.flags.seen = save.flags.seen.filter((k) => k !== b.key);
  if (h) { h.hp = h.maxHp; for (const k of skillIds()) if (isBranchKey(k)) h.cds[k] = 0; }
}
/** Starts trying master `who`: their branch in hand (乌尔夫: HP down to `hp`); their line the first time. */
function enter(r: TrainRun, who: string): void {
  const b = masterBranch(who), h = W.hero; if (!b || !h) return;
  r.near = who; save.branch = b; resetSaint(); resetBlood(); syncHero();
  for (const k of skillIds()) if (isBranchKey(k)) h.cds[k] = 0;
  if (b === 'blood') h.hp = Math.max(1, Math.round(h.maxHp * trainData().hp));
  const m = masterEnt(who); if (m) sayOnce(`m3.${who}`, m);
}

/** One step of the 训练场 (flow.update calls it): masters face the hero, trying follows the hero, the door leads out. */
export function updateTrain(dt = 0): void {
  const r = game.train, h = W.hero; if (!r || !h || r.done) return;
  if (r.lock > 0) r.lock = Math.max(0, r.lock - dt);
  for (const e of W.ents) if (e.prop?.kind === 'master') e.face = h.x >= e.x ? 1 : -1;
  // a move in progress keeps the branch it was cast with (拔刀术 dashes up to 200 px, its cut comes after; 饮血突进 too)
  // once a master is picked the hero has their own branch: nobody else's skills to try
  const who = h.dead || r.real ? null : h.state === 'move' ? r.near : nearMaster(h.x);
  if (who !== r.near) { if (r.near) leave(r); if (who) enter(r, who); }
  if (h.x < ROOM.w - 60 || h.dead || r.lock > 0) return;
  if (r.real) {
    // the master's and the hero's lines after picking are said before leaving (they are one-time lines; playtest 49b)
    if (game.talk.some((b) => b.key.startsWith('m3.pick.') || b.key === 'm3.reply')) return;
    r.done = true; endTrain(); hooks.trainDone(); return;
  }
  // no master yet: the 拜师 panel; the run waits, held keys are let go (a key still down does not walk back into the door)
  if (r.near) leave(r);
  stop(h); game.mode = 'pick'; hooks.showPick();
}

function stop(h: NonNullable<typeof W.hero>): void {
  Object.assign(h, { vx: 0, vy: 0, jvx: 0, jvy: 0 });
  inp.buf = null; releaseAll();
}
/** Puts the hero `back` px left of the door, facing the yard. */
function stepBack(h: NonNullable<typeof W.hero>): void {
  stop(h); h.x = ROOM.w - 60 - trainData().back; h.face = -1;
  // a trial move that ran into the door does not finish without its branch (review 49b)
  if (h.state === 'move') { h.move = null; h.mkey = null; h.state = 'idle'; h.st = 0; }
}

/** 再试试: closes the 拜师 panel; the hero steps back left of the door and can go on trying. */
export function pickBack(): void {
  const h = W.hero; if (!game.train || game.mode !== 'pick' || !h) return;
  stepBack(h); game.mode = 'play';
}

/** The skills of branch `b` its master teaches, known with `b` in the save (BACKLOG 83: by id; BACKLOG 85: not the ones a level or a star core teaches). */
const branchLearned = (b: BranchId): SkillKey[] => skillIds().filter((k) => { const s = skillSpec(k); return s?.school === b && 'master' in s.from && learned(k); });

/** Names of the skills a branch teaches now (Q, W; branch skills with no effect yet are not known), for the panel. */
export const pickSkills = (b: BranchId): string[] => pickKeys(b).map((x) => x.name);
/** The keys and names of the skills picking branch `b` teaches (the 拜师 panel names each with its skill info, BACKLOG 77). */
export const pickKeys = (b: BranchId): { k: SkillKey; name: string }[] => {
  const keep = save.branch; save.branch = b;
  try { return branchLearned(b).map((k) => ({ k, name: skillSpec(k)?.name ?? '' })); } finally { save.branch = keep; }
};

/**
 * 就这样 on the confirm (SPEC M3 8.): the branch is saved; a ring of the branch colour bursts around the hero, who now
 * looks the part and cannot move for `lock` s; the master says `m3.pick.*`, the hero `m3.reply`; the skill card lists
 * what was learned. Back in play left of the door: the door now leads to 落星镇. False when there is nothing to pick.
 */
export function pickMaster(b: BranchId): boolean {
  const r = game.train, h = W.hero, B = W.D.branches[b];
  if (!r || !h || r.real || game.mode !== 'pick' || !B) return false;
  if (r.near) leave(r);
  r.real = b; save.branch = b; tidyAfterChange(); resetRune(); resetSaint(); resetBlood(); syncHero();
  h.hp = h.maxHp; for (const k of skillIds()) if (isBranchKey(k)) h.cds[k] = 0;
  stepBack(h); game.mode = 'play'; r.lock = trainData().lock;
  burst(h.x, h.y, h.h * 0.5, 26, B.col, 140, 0.5, 2); burst(h.x, h.y, h.h * 0.5, 10, '#fff6d8', 90, 0.4, 2);
  h.flash = 0.2;
  const m = masterEnt(B.master);
  if (m) sayOnce(`m3.pick.${B.master}`, m);
  sayOnce('m3.reply', h);
  const keys = branchLearned(b);
  if (keys.length) game.card = { key: keys[0], keys, t: 0 };
  masterSkills(keys); // first cast slowed, a post after each clear until cast (BACKLOG 85)
  writeSave(); sfx('clear');
  return true;
}

/**
 * 转职 in 落星镇 (BACKLOG 79): in the test stage (`hero.test`) the branch changes any time, back to none too, through
 * the same setBranch as the 修炼场 panel, and is saved. False with the switch off (then only the 训练场 picks, once),
 * in the 修炼场 or the 训练场, or when nothing changes.
 */
export function changeBranch(b: BranchId | null): boolean {
  if (!W.D.hero.test || game.dojo || game.train || save.branch === b) return false;
  setBranch(b); resetRune(); resetBlood();
  if (b) masterSkills(branchLearned(b)); // the master's skill is new: into `fresh` (BACKLOG 85)
  writeSave(); sfx('equip');
  return true;
}

/** A trial skill is free: no MP, no HP (the cooldown is cut to `cd`). True while near a master, for branch keys. */
export const trialFree = (k: string): boolean => !!game.train?.near && isBranchKey(k);
/** Cooldown factor for skill `k` (trial: `train.cd`, else 1). */
export const trialCd = (k: string): number => (trialFree(k) ? trainData().cd : 1);

/** The hero's move `key` hit a training post: the first trial-skill hit makes the master say why they came. */
export function trainHit(key: string): void {
  const who = game.train?.near; if (!who || !isBranchKey(key)) return;
  const m = masterEnt(who); if (m) sayOnce(`m3.${who}.why`, m);
}

/** Leaves the 训练场 (the door, a new run, the title, 落星镇): the real branch goes back into the save. */
export function endTrain(): void {
  const r = game.train; if (!r) return;
  if (r.near) leave(r);
  save.branch = r.real; game.train = null; syncHero();
}

/** Plain snapshot for window.__game.state().train. */
export function trainInfo() {
  const r = game.train; if (!r) return null;
  return {
    near: r.near, branch: save.branch, real: r.real, done: r.done, lock: r.lock, picking: game.mode === 'pick',
    masters: W.ents.filter((e) => e.prop?.kind === 'master').map((e) => ({ who: e.prop!.who, x: e.x, y: e.y, face: e.face })),
    posts: W.ents.filter((e) => e.kind === 'post').map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h })),
  };
}

