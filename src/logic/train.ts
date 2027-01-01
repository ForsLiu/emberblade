// 训练场 (BACKLOG 49, SPEC M3 8.; SPEC M3.6 5., BACKLOG 89): after the first clear of 灰烬林 the hero walks into the
// guild's back yard: a room with no monsters, 乌尔夫, 莫甘 and 凯瑟琳 (the 枪手's: 奥托, 吉莉 and 杰西, BACKLOG 210; the 魔法师's: 伊莎贝拉, 卢恩 and 赛勒斯, 255; the 刺客's: 渡鸦夫人, 多萝西 and 艾薇, 290, logic/trainKnife.ts; the 骑士's: 雷纳德, 维克多 and 罗兰, 326, logic/trainKnight.ts) standing left of a training post each, a wooden door
// on the right and, while 拜师 cannot happen yet, a board by the door that says when it can. Walking up to a master
// (within `near` px along the room) tries that branch: the skill the master teaches is put in the first empty slot of the
// skill bar for a while (over Alt when the bar is full) and can be cast whatever the level (cooldown × `cd`, no MP, no
// HP); the branch's passives work; trying 乌尔夫 drops the hero to `hp` of max HP so 血怒 shows at once. Walking away
// puts everything back (full HP, circles gone, the plain sword in hand). The first time near a master they say their
// line; the first time their skill is cast beside them (伊莎贝拉: a reaction goes off, 赛勒斯: a book is settled), why they came. 拜师 needs level `pick.lv` and the first clear of
// the dungeon whose boss is `pick.after` (黄铜大厅): until then the door just leads back to 落星镇; after it the door opens
// the 拜师 panel (hooks.showPick, mode 'pick'). Picking (after one confirm) saves the branch, tidies the skill bar,
// changes the outfit (0.8 s locked), the master and the hero speak and the skill card says what was learned; the door
// then leads on (`then`: the gate scene after 黄铜大厅's first clear, else 落星镇).
// The trial branch is put in `save.branch` while near a master (everything that reads the branch just works), and is
// never written: writeSave saves the branch the hero came in with (`real`).
import { game, testOn, W, save, hooks, writeSave, sfx, type Save } from './state';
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
import { setBox } from './sins';
import { resetBlood } from './blood';
import { heatNow, setHeat } from './heat';
import { standTurrets } from './machines';
import { lendSpirits } from './spirits';
import { afflict, delFx } from './afflict';
import { marked } from './reaction';
import { branchTally } from './stats';
import { knifeOff, knifeTrial, knifeTry, preyBit, preyTick, setPrey } from './trainKnife';
import { knightDeed, knightOff, knightTick, knightTrial, knightTry, knightYard } from './trainKnight';
import { branchData, setBranch, skillIds, skillSpec } from './branch';
import { barNow, barPages, tidyAfterChange } from './skillbar';
import { mastersOf, type ClassMasters } from './classes';
import { myBranches } from './heroClass';
import type { BranchId, SkillKey } from './data';
import type { Mon } from './types';
import { lastCh1 } from './chapter';

/**
 * The 训练场 in progress: the branch the hero came in with, the master being tried (people.json id) or null; where the
 * door leads once a master is picked or 拜师 cannot happen yet (`then`).
 */
export interface TrainRun { real: BranchId | null; near: string | null; done: boolean; lock: number; then: 'town' | 'gate'; /** 奥托's heat is held up: no 排热冲击 yet since walking up (BACKLOG 210) */ hot: boolean; /** BACKLOG 255: how often what the master waits to see (`deeds`) had been done; s until 伊莎贝拉's posts are cold again */ seen: number; cold: number; /** 罗兰 has said his word: then the panel for 火花's name (BACKLOG 326) */ naming: boolean }

export const trainData = (): Train => STORY.train;
/** The masters of the hero's class, and the keys of their lines (data/classes.json, BACKLOG 201); a class without any has no 训练场. */
export const myMasters = (): ClassMasters | undefined => mastersOf(save.cls);

/** The branch of the hero's class whose master is people.json id `who`, or null. */
export const masterBranch = (who: string): BranchId | null => myBranches().find((b) => W.D.branches[b]?.master === who) ?? null;

/** Index into `dungeons` after whose first clear the 训练场 comes (灰烬林). */
export const trainAfter = (): number => W.D.dungeons.findIndex((d) => d.boss === trainData().after);

/** The save has cleared 灰烬林 and has no branch yet (old saves too): 落星镇 shows the 训练场 button. */
export const needsTraining = (s: Save = save): boolean => !s.branch && !!mastersOf(s.cls) && trainAfter() >= 0 && s.cleared > trainAfter();

/** Index into `dungeons` whose first clear 拜师 needs (黄铜大厅). */
export const pickAfter = (): number => W.D.dungeons.findIndex((d) => d.boss === trainData().pick.after);
/** 黄铜大厅 has been cleared and no master picked: 玛格 says 拜师 is next (`town.pick` at the level, `town.lv` below it). */
export const pickWaits = (s: Save = save): boolean => !(s === save && game.train?.near ? game.train.real : s.branch) /* one being tried is not one's own (BACKLOG 271) */ && !!mastersOf(s.cls) && pickAfter() >= 0 && s.cleared > pickAfter();
/** 拜师 can happen now (SPEC M3.6 5.): no branch yet, 黄铜大厅 cleared and level `pick.lv` reached. */
export const canPick = (s: Save = save): boolean => pickWaits(s) && s.lv >= trainData().pick.lv;

/** The run whose result shows is 灰烬林's first clear: its 回落星镇 leads to the 训练场 (only that once; later from 落星镇). */
export const trainNext = (): boolean => game.dungeon === trainAfter() && game.first && needsTraining();

/**
 * Where the result's 回落星镇 leads (ui/overlays.ts): after the first clear of the last dungeon (黄铜大厅) the gate scene,
 * through the 训练场 first when 拜师 can happen now (SPEC M3.6 5.: Lv 20 → 训练场 → 拜师 → 镇门, Lv 19 → 镇门);
 * after 灰烬林's first clear the 训练场 (BACKLOG 49); else 落星镇.
 */
export const resultNext = (): 'trainGate' | 'gate' | 'train' | 'town' =>
  (game.dungeon === lastCh1() && !save.finished ? (canPick() ? 'trainGate' : 'gate') : trainNext() ? 'train' : 'town');

/**
 * Builds the yard: each master of the hero's class and their post; `make` builds a bare entity of a kind. On arriving,
 * one of them says that 拜师 has to wait, or that it is time (剑士: 凯瑟琳 `m36.wait`, 乌尔夫 `m36.ready`); each once.
 */
export function setupTrain(make: (kind: 'prop' | 'post', x: number, y: number) => Mon, then: 'town' | 'gate' = 'town'): TrainRun {
  const T = trainData(), M = myMasters(), P = W.D.props.people;
  let id = 1; setPrey(null); knightYard();
  for (const [who, [x, y]] of Object.entries(M?.at ?? {})) {
    const m = make('prop', x, y), [w, h] = P[who];
    Object.assign(m, { w, h, face: 1, state: 'idle', inv: 0 });
    m.prop = { kind: 'master', who, flag: '', line: '', hits: 0, casts: [], side: -1, t: 0 };
    W.ents.push(m);
    const b = masterBranch(who), C = b ? W.D.branches[b]?.core : undefined, post = (px: number, py: number, hp: number | null = null): Mon => { const e = plainPost(make('post', px, py), id++, px, py, hp); W.ents.push(e); return e; };
    if (C?.hunt) { setPrey(post(x + T.prey.at, y, T.prey.hp), x); continue; } // 艾薇 has one, that comes walking (BACKLOG 290)
    const two = [post(x + T.post, y)]; if (C?.react || C?.back || C?.venom || C?.sins) two.push(post(x + T.post + T.two.post[0], y + T.two.post[1])); if (C?.holy) post(x - T.strike.left, y); if (C?.back) for (const e of two) e.post!.face = true; // 伊莎贝拉 has two: one reaction sets off the next; 渡鸦夫人, 多萝西 and 维克多 too; 雷纳德's are on either side of him: whoever kneels down beside him is in reach of one
  }
  const run: TrainRun = { real: save.branch, near: null, done: false, lock: 0, then, hot: false, seen: 0, cold: 0, naming: false };
  game.train = run;
  run.naming = !!run.real && !!W.D.branches[run.real]?.core?.shapes && save.flags.seen.includes(`${M?.keys}.pick.roland`) && !save.flags.seen.includes('m3.reply'); // started over before she had her name (BACKLOG 326)
  banner(TXT.bannerTrain);
  if (!save.branch && M) { const k = canPick() ? M.ready : M.wait, m = masterEnt(STORY.lines[k]?.[0]); if (m) sayOnce(k, m); }
  return run;
}

const masterEnt = (who: string): Mon | undefined => W.ents.find((e) => e.prop?.kind === 'master' && e.prop.who === who && !e.remove);

/** The master the hero is near (within `near` px along the room or their own range, the nearest one), or null; `cur`, being tried, is let go only past their second number (BACKLOG 271). */
export function nearMaster(x: number, cur: string | null = null): string | null {
  const T = trainData(); let best: string | null = null, d = Infinity;
  for (const [who, [mx]] of Object.entries(myMasters()?.at ?? {})) { const dx = Math.abs(x - mx), [on, off] = T.own[who] ?? [T.near, T.near]; if (dx <= (who === cur ? off : on) && dx <= d) { d = dx; best = who; } }
  return best;
}

/** The skills master `b` teaches (from: master), whether learned or not: the ones trying lends and resets. */
const masterKeys = (b: BranchId | null): SkillKey[] => skillIds().filter((k) => { const s = skillSpec(k); return !!s && s.school === b && 'master' in s.from; });

/** What the master being tried waits to see before saying why they came, when it is more than their skill going out: how often it has been done this run; null: the cast itself is it. */
const deeds = (): number | null => { const C = branchData()?.core, T = branchTally; return C?.react ? T.reacts.steam + T.reacts.shatter + T.reacts.overload : C?.past ? T.settles : C?.back ? T.jumps : C?.venom ? T.detonates : C?.hunt ? preyBit() : knightDeed(); };
/** Beside 伊莎贝拉 her two posts carry 减速 (or 雷击 would only leave its mark); a reaction uses it up, a moment later they are cold again. */
function keepCold(r: TrainRun, dt: number): void {
  if (!branchData()?.core?.react) return; r.cold = Math.max(0, r.cold - dt); if (r.cold > 0) return;
  for (const e of herPosts()) if (!marked(e, 'ice')) afflict(e, 'slow', 'strike');
}
/** The posts of the master being tried. */
const herPosts = (): Mon[] => { const T = trainData(), m = masterEnt(game.train?.near ?? ''); return m ? W.ents.filter((e) => e.kind === 'post' && e.post!.hx >= m.x - T.strike.left && e.post!.hx <= m.x + T.post + T.two.post[0]) : []; };

/** Stops trying a master: back to the real branch, full HP, circles gone, the plain sword in hand, the lent skills' cooldowns cleared. */
function leave(r: TrainRun): void {
  const h = W.hero, lent = masterKeys(save.branch);
  if (save.cls === 'assassin') knifeOff(herPosts()); if (save.cls === 'knight') knightOff(herPosts());
  if (branchData()?.core?.react) for (const e of herPosts()) for (const k of ['slow', 'freeze', 'shock', 'burn'] as const) delFx(e, k);
  r.near = null;
  save.branch = r.real; resetRune(); resetSaint(); resetBlood(); syncHero();
  // lines of the master walked away from that have not come up yet are dropped (the next master speaks at once)
  // a dropped line never showed, so it is not 'seen': it can come up again next time (playtest 49)
  // why they came stays: it answers a cast, and the lent skill may itself carry the hero away (饮血突进 dashes off; BACKLOG 89)
  const drop = game.talk.filter((b, i) => i > 0 && (b.ent as Mon).prop?.kind === 'master' && !b.key.endsWith('.why'));
  game.talk = game.talk.filter((b) => !drop.includes(b));
  for (const b of drop) save.flags.seen = save.flags.seen.filter((k) => k !== b.key);
  if (h) { h.hp = h.maxHp; for (const k of lent) h.cds[k] = 0; }
}
/** Starts trying master `who`: their branch in hand (乌尔夫: HP down to `hp`); their line the first time. */
function enter(r: TrainRun, who: string): void {
  const b = masterBranch(who), h = W.hero; if (!b || !h) return;
  r.near = who; save.branch = b; resetSaint(); resetBlood(); syncHero();
  for (const k of masterKeys(b)) h.cds[k] = 0;
  if (b === 'blood') h.hp = Math.max(1, Math.round(h.maxHp * trainData().hp));
  const m = masterEnt(who), C = branchData()?.core;
  r.hot = !!C?.heat; keepHot(r); // 奥托: hot already, or 排热冲击 would show nothing; 吉莉: two 炮台 there, or 齐射 has none to call (杰西: 燃烧弹 is what a reset loads)
  if (m && C?.legion !== undefined) standTurrets(h, trainData().turrets.map(([x, y]) => [m.x + x, m.y + y]));
  if (C?.bond) lendSpirits(h, trainData().spirits.skill, trainData().spirits.n); // 卢恩: two 火蜥蜴 about, or 替身 has none to change places with
  if (m && save.cls === 'assassin') { knifeTry(h, m); knifeTrial(h, m, herPosts(), 0, 0); } // BACKLOG 290
  if (save.cls === 'knight') { knightTry(h, herPosts()); knightTrial(herPosts(), 0); } // BACKLOG 326
  r.seen = deeds() ?? 0; r.cold = 0; keepCold(r, 0);
  if (m) sayOnce(`${myMasters()!.keys}.${who}`, m);
}
/** Beside 伊莎贝拉 a reaction, beside 赛勒斯 a book settled (渡鸦夫人: a jump back to the 影印; 多萝西: a 引爆; 艾薇: the 猎物 in a trap; 雷纳德: all of 圣能; 罗兰: 火花 in all her shapes): they say why they came. */
function watch(r: TrainRun, who: string, dt: number): void {
  if (save.cls === 'knight') knightTrial(herPosts(), dt);
  keepHot(r); const n = deeds(); if (n !== null && n > r.seen) { r.cold = trainData().two.again; why(who); } r.seen = n ?? 0; keepCold(r, dt);
  const h = W.hero, m = masterEnt(who); if (!h || !m || save.cls !== 'assassin') return; if (branchData()?.core?.venom) r.cold = Math.max(0, r.cold - dt); knifeTrial(h, m, herPosts(), r.cold, dt);
}
const why = (who: string): void => { const m = masterEnt(who); if (m) sayOnce(`${myMasters()!.keys}.${who}.why`, m); };
/** Beside 奥托 the heat does not fall under `heat` until the first 排热冲击 (locked by 过热 it runs its course). */
function keepHot(r: TrainRun): void { const H = heatNow(); if (r.hot && H && !H.lock && H.v <= trainData().heat) setHeat(trainData().heat); }

/** One step of the 训练场 (flow.update calls it): masters face the hero, trying follows the hero, the door leads out. */
export function updateTrain(dt = 0): void {
  const r = game.train, h = W.hero; if (!r || !h || r.done) return;
  if (r.lock > 0) r.lock = Math.max(0, r.lock - dt); preyTick(); knightTick(dt);
  for (const e of W.ents) if (e.prop?.kind === 'master') e.face = h.x >= e.x ? 1 : -1;
  if (r.naming && r.lock <= 0 && !game.talk.some((b) => b.key.startsWith(`${myMasters()!.keys}.pick.`))) { r.naming = false; stop(h); game.mode = 'pick'; hooks.namePet(() => { game.mode = 'play'; sayOnce('m3.reply', h); }); return; }
  // a move in progress keeps the branch it was cast with (拔刀术 dashes up to 200 px, its cut comes after; 饮血突进 too)
  // once a master is picked the hero has their own branch: nobody else's skills to try
  const who = h.dead || r.real ? null : h.state === 'move' ? r.near : nearMaster(h.x, r.near);
  if (who !== r.near) { if (r.near) leave(r); if (who) enter(r, who); } else if (who) watch(r, who, dt);
  if (h.x < ROOM.w - 60 || h.dead || r.lock > 0) return;
  if (r.real || !canPick()) {
    // the master's and the hero's lines after picking are said before leaving (they are one-time lines; playtest 49b)
    if (r.naming || game.talk.some((b) => b.key.startsWith(`${myMasters()?.keys}.pick.`) || b.key === 'm3.reply')) return;
    // before 拜师 can happen the door just leads back to 落星镇 (SPEC M3.6 5.); after picking, on to where this visit leads
    r.done = true; const then = r.real ? r.then : 'town'; endTrain(); hooks.trainDone(then); return;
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

/** Names of the skills a branch teaches at 拜师 (the master's skills), for the panel. */
export const pickSkills = (b: BranchId): string[] => pickKeys(b).map((x) => x.name);
/** The keys and names of the skills picking branch `b` teaches (the 拜师 panel names each with its skill info, BACKLOG 77). */
export const pickKeys = (b: BranchId): { k: SkillKey; name: string }[] => {
  const keep = save.branch; save.branch = b;
  try { return branchLearned(b).map((k) => ({ k, name: skillSpec(k)?.name ?? '' })); } finally { save.branch = keep; }
};

/**
 * 就这样 on the confirm (SPEC M3 8.): the branch is saved; a ring of the branch colour bursts around the hero, who now
 * looks the part and cannot move for `lock` s; the master says `m3.pick.*` (its class's key), the hero `m3.reply`; the skill card lists
 * what was learned. What 你的影子 will learn is counted from here on (BACKLOG 190). Back in play left of the door: the door now leads to 落星镇. False when there is nothing to pick.
 */
export function pickMaster(b: BranchId): boolean {
  const r = game.train, h = W.hero, B = W.D.branches[b];
  if (!r || !h || r.real || game.mode !== 'pick' || !B || !myBranches().includes(b)) return false;
  if (r.near) leave(r);
  // the masters' lines still up or waiting go (the one picked speaks next; Q62: another master's line stayed up)
  game.talk = game.talk.filter((x) => (x.ent as Mon).prop?.kind !== 'master');
  r.real = b; save.branch = b; save.uses = {}; tidyAfterChange(); resetRune(); resetSaint(); resetBlood(); syncHero();
  h.hp = h.maxHp; for (const k of masterKeys(b)) h.cds[k] = 0;
  if (B.core?.sins) setBox(B.core.sins.box.max); // the card says to try it: full, or the key would do nothing (BACKLOG 326)
  stepBack(h); game.mode = 'play'; r.lock = trainData().lock;
  burst(h.x, h.y, h.h * 0.5, 26, B.col, 140, 0.5, 2); burst(h.x, h.y, h.h * 0.5, 10, '#fff6d8', 90, 0.4, 2);
  h.flash = 0.2;
  const m = masterEnt(B.master);
  if (m) sayOnce(`${myMasters()!.keys}.pick.${B.master}`, m);
  if (B.core?.shapes) r.naming = true; else sayOnce('m3.reply', h); // (with 火花: once she has her name)
  const keys = branchLearned(b);
  if (keys.length) game.card = { key: keys[0], keys, t: 0 };
  masterSkills(keys); // first cast slowed, a post after each clear until cast (BACKLOG 85)
  writeSave(); sfx('clear');
  return true;
}

/**
 * 转职 in 落星镇 (BACKLOG 79): in the test stage (`testOn`) the branch changes any time, back to none too, through
 * the same setBranch as the 修炼场 panel, and is saved. False outside it (then only the 训练场 picks, once),
 * in the 修炼场 or the 训练场, or when nothing changes.
 */
export function changeBranch(b: BranchId | null): boolean {
  if (!testOn() || game.dojo || game.train || save.branch === b || (b && !myBranches().includes(b))) return false;
  setBranch(b); save.uses = {}; resetRune(); resetBlood();
  if (b) masterSkills(branchLearned(b)); // the master's skill is new: into `fresh` (BACKLOG 85)
  writeSave(); sfx('equip');
  return true;
}

/** A trial skill is free: no MP, no HP (the cooldown is cut to `cd`). True while near a master, for the skill they teach. */
export const trialFree = (k: string): boolean => !!game.train?.near && masterKeys(save.branch).includes(k as SkillKey);
/**
 * The page of touch skill keys (`skillbar.pages`) holding a skill the master being tried lends, null when no master is
 * being tried nor just picked, or none of their skills is on the bar (M4: on touch the yard turns to that page and back, ui/controls.ts).
 */
export function trialPage(): number | null {
  if (!game.train?.near && !game.train?.real) return null; // (just picked: the page of what 学会 tells to try, BACKLOG 227)
  const bar = barNow(), pages = barPages();
  for (const k of masterKeys(save.branch)) {
    const s = bar.indexOf(k), p = s < 0 ? -1 : pages.findIndex((pg) => pg.includes(s));
    if (p >= 0) return p;
  }
  return null;
}
/** Cooldown factor for skill `k` (trial: `train.cd`, else 1). */
export const trialCd = (k: string): number => (trialFree(k) ? trainData().cd : 1);

/** The hero cast skill `k`: the first time the master being tried sees their own skill cast, they say why they came (SPEC M3.6 5.), unless they wait for what comes of it (`deeds`). */
export function trainCast(k: string): void {
  const r = game.train, who = r?.near; if (!who || !trialFree(k)) return;
  r.hot = false;
  if (deeds() === null) why(who);
}

/** Leaves the 训练场 (the door, a new run, the title, 落星镇): the real branch goes back into the save. */
export function endTrain(): void {
  const r = game.train; if (!r) return;
  if (r.near) leave(r);
  save.branch = r.real; game.train = null; syncHero();
}

/** The board by the door (拜师：打完黄铜大厅，到 Lv 20) stands while 拜师 cannot happen yet. */
export const signUp = (): boolean => !!game.train && !game.train.real && !canPick();

/** Plain snapshot for window.__game.state().train. */
export function trainInfo() {
  const r = game.train; if (!r) return null;
  return {
    near: r.near, branch: save.branch, real: r.real, done: r.done, lock: r.lock, picking: game.mode === 'pick', then: r.then,
    canPick: canPick(), sign: signUp(),
    masters: W.ents.filter((e) => e.prop?.kind === 'master').map((e) => ({ who: e.prop!.who, x: e.x, y: e.y, face: e.face })),
    posts: W.ents.filter((e) => e.kind === 'post').map((e) => ({ x: e.x, y: e.y, w: e.w, h: e.h })),
  };
}

