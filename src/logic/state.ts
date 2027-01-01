// Shared mutable game state. Logic modules read and write it; the browser layer plugs in through `hooks`.
import { clone, DEFAULT_DATA, type GameData } from './data';
import { classOf, fixCls } from './classes';
import type { DbgBox, Hero, Item, Mon, Num, Part, Proj } from './types';
import type { Absorb } from './absorb';
import type { Bubble } from './bubbles';
import type { BranchId, DiffId, SfxName, SfxOpts, SkillKey, Slot } from './data';
import type { GateRun } from './gate';
import type { DojoRun } from './dojo';
import type { TrainRun } from './train';
import type { LakeRun } from './lake';
import type { YardRun } from './gunYard';
import type { WellRun, WellSave } from './well';
import type { ChoiceRun } from './choice';

/** `sign`: the ending card 《招牌》 is up after sitting in 鲍尔's seat (BACKLOG 34); the run waits. */
/** `pick`: the 拜师 panel is up after walking into the 训练场 door with no master yet (BACKLOG 49b); the run waits. */
export type Mode = 'title' | 'play' | 'pause' | 'result' | 'over' | 'sign' | 'pick';
/** What the frame-data bar shows for the hero's current or last move. */
export interface FrameInfo { name: string; dur: number; cancel: number; hits: number[]; multi: [number, number] | null; mt: number; live: boolean;
  /** Invincible window and whether the whole move has super armor (the status row under the timeline). */
  inv: [number, number] | null; armor: boolean | [number, number] }

export type Backdrop = 'demo' | 'town' | 'sky';

export interface Game {
  mode: Mode;
  /** Real time; `atime` is game time (stops for slow-mo, freeze and hit-stop). */
  time: number;
  /** Hit-stop left, slow-motion left, screen shake strength, white flash left. */
  freeze: number; slow: number; shake: number; flashT: number;
  camX: number;
  /** Index into `dungeons` of the current (or last) run. */
  dungeon: number;
  /** Room index in the current dungeon, then wave index in that room. */
  room: number;
  wave: number; waveDelay: number; cleared: boolean; doorOpen: boolean;
  /** Countdown from the hero's death to the game-over screen. */
  overT: number;
  combo: number; comboT: number; comboPop: number;
  /** Monster whose HP bar is shown. */
  focus: Mon | null; boss: Mon | null;
  /** `boss`: the boss's own ("首领来袭", "狂暴了！"), which numbers and pickup lines give way to (BACKLOG 182). */
  banner: { text: string; t: number; boss?: boolean } | null;
  msgs: { text: string; col: string; t: number }[];
  stats: { t: number; dmgTaken: number; maxCombo: number; gold: number; /** BACKLOG 146: the lowest HP / max HP this run. */ low: number };
  /** Equipment picked up in this run (indices into `equipment`, in pickup order); the result screen lists them. */
  loot: number[];
  lastNote: number;
  /** BACKLOG 24: the star core scene, the skill card on screen, the skill absorbed this run, its first cast still to come, that cast playing slowed. */
  absorb: Absorb | null; card: { key: SkillKey; t: number; keys?: SkillKey[]; full?: boolean; /** real seconds shown (the fade-in, SPEC M5 1d) */ rt?: number } | null; learned: SkillKey | null; trialSlow: SkillKey | null;
  /** BACKLOG 25: speech bubbles, the first one on screen and the rest queued. */
  talk: Bubble[];
  /** BACKLOG 34: the hero's HP and MP on entering the current room (回到落座之前 puts them back). */
  roomStart: { hp: number; mp: number } | null;
  /** BACKLOG 37: the gate scene 「请帖」 in progress (no waves, no door), or null in a dungeon. */
  gate: GateRun | null;
  /** BACKLOG 41: the 修炼场 (dev mode) in progress, or null. */
  dojo: DojoRun | null;
  /** BACKLOG 49: the 训练场 in progress (the three masters, trying their branches), or null. */
  train: TrainRun | null;
  /** 镜湖 (BACKLOG 113, logic/lake.ts). */
  lake: LakeRun | null;
  /** 「玛格教开枪」 (BACKLOG 203, logic/gunYard.ts) or 「温蒂的课」 (248, logic/wandYard.ts), 「独眼凯的活儿」 (283, logic/knifeYard.ts), 「戈德温的盾」 (317, logic/shieldYard.ts) in progress, or null. */
  yard: YardRun | null;
  /** 百星井 (BACKLOG 148, logic/well.ts): a run down the well, or null in a dungeon and everywhere else. */
  well: WellRun | null;
  /** The result showing now is a first clear (SPEC M3.6 5.: only 灰烬林's first clear leads to the 训练场). */
  first: boolean;
  /** The difficulty of this run (SPEC M5 2., logic/difficulty.ts): set by startGame; every other room (修炼场, 训练场, 镜湖, the gate) is 普通. */
  diff: DiffId;
  /** 观星台 (BACKLOG 119, logic/staff.ts): the 摘星杖 was picked up ('taken'), and its line is over and the chapter ends ('done'). */
  staff: 'taken' | 'done' | null;
  /** 天洞 (BACKLOG 166b, logic/choice.ts): 你的影子 is beaten and kneels, the three spots, the ending's show; null before. */
  choice: ChoiceRun | null;
  /** What is drawn behind the menus (BACKLOG 27): the title's picture (BACKLOG 183b), the 落星镇 picture, or a quiet night sky. */
  backdrop: Backdrop;
  /** The ending whose last picture stands in for the night sky behind its words, the result and the credits (BACKLOG 167). */
  skyEnd: Exclude<EndingId, 'sign'> | null;
  // Dev tools
  showBoxes: boolean; slowmo: boolean; frozen: boolean; stepN: number; god: boolean; freeSkills: boolean; followMove: boolean;
  lastMove: FrameInfo | null;
  atime: number;
}

export const game: Game = { mode: 'title', time: 0, freeze: 0, slow: 0, shake: 0, flashT: 0, camX: 0, dungeon: 0, room: 0, wave: -1, waveDelay: 0, cleared: false, doorOpen: false, overT: 0, combo: 0, comboT: 0, comboPop: 0, focus: null, boss: null, banner: null, msgs: [], stats: { t: 0, dmgTaken: 0, maxCombo: 0, gold: 0, low: 1 }, loot: [], lastNote: 0, absorb: null, card: null, learned: null, trialSlow: null, talk: [], roomStart: null, gate: null, dojo: null, train: null, lake: null, yard: null, well: null, first: false, diff: 'normal', staff: null, choice: null, backdrop: 'demo', skyEnd: null, showBoxes: false, slowmo: false, frozen: false, stepN: 0, god: false, freeSkills: false, followMove: false, lastMove: null, atime: 0 };

/** The world: references that get replaced as a whole (new data, a new run, filtered lists). */
export interface World { D: GameData; hero: Hero | null; ents: Mon[]; projs: Proj[]; parts: Part[]; items: Item[]; nums: Num[] }
export const W: World = { D: clone(DEFAULT_DATA), hero: null, ents: [], projs: [], parts: [], items: [], nums: [] };

/** Attack boxes recorded for the hitbox overlay (only while it is on). */
/** `noOutline`: hides status outlines (e2e compares frames with and without them; the status itself is unchanged). `noHero`: the hero is not drawn, for the same (BACKLOG 185). `dev`: the page was opened with ?dev (BACKLOG 162: dungeons marked `soon` show). */
export const dbg: { boxes: DbgBox[]; noOutline?: boolean; noHero?: boolean; /** Outlines are painted the long way, over the whole picture: e2e compares the two (BACKLOG 188). */ wholeRing?: boolean; /** 画面让路 off: the picture as it was before it, for before and after (BACKLOG 249b). */ noClear?: boolean; dev?: boolean; /** Frames still to throw (`__game.fault`, BACKLOG 186). */ fault?: number } = { boxes: [] };
/** The test stage (BACKLOG 191, docs/CLASS.md 测试阶段): its switch in data/hero.json (off in what players get), or `?dev`. 转职 any time and the 修炼场's cheats ask only this. */
export const testOn = (): boolean => !!dbg.dev || W.D.hero.test;

/**
 * One owned piece: `id` indexes `equipment`; `lv` is its enhance level (only weapons are enhanced; the level stays with
 * that piece). `new`: not seen in the equipment panel yet; `lock`: kept from selling and breaking down (BACKLOG 66; a
 * loaded save always has both, see gear.ts fixSave).
 */
export interface BagEntry { id: number; lv: number; fails: number; new?: boolean; lock?: boolean }
/** Bag index worn in each of the nine slots (BACKLOG 63); -1 is empty (the weapon slot never is). */
export type Worn = Record<Slot, number>;
/** No slot worn. */
export const noWorn = (): Worn => ({ weapon: -1, top: -1, bottom: -1, head: -1, shoes: -1, gloves: -1, bracelet: -1, necklace: -1, ring: -1 });
/**
 * `bag` is every piece owned (duplicates allowed, no limit). A piece only leaves through gear.ts dropBag (selling and
 * breaking down, BACKLOG 70), which moves the `worn` indices of the pieces after it; worn pieces never leave.
 */
/** `cleared`: how many dungeons have been cleared in order (dungeon i is open when i <= cleared). */
export interface Save { gold: number; bag: BagEntry[]; worn: Worn; cleared: number; best: string; mute: boolean;
  /** Indices into text.forgotten already used this cycle, so falls do not repeat one until all are used. */
  forgot: number[];
  /** Every thing forgotten (text.forgotten indices) in the order of the falls, for 皮普的本子 (BACKLOG 35); a new game clears it. */
  forgotLog: number[];
  /** A game has been started (set on reaching 落星镇): the title shows 继续 and 新游戏 asks before overwriting. */
  started: boolean;
  /** The ending has been seen (BACKLOG 13): the last dungeon's result goes back to 落星镇 from now on. */
  finished: boolean;
  /** 已通关 (SPEC M4 2.): 观星台 cleared and the chapter 2 ending seen; M3.6 saves have none (not yet). */
  beat: boolean;
  /** 终幕 (SPEC M6 3.): `over` once any ending was reached; `endings` the ones seen, in order (《招牌》 once `sat_down`); `uses` how often each skill was cast (what 你的影子 learns). M5.5 saves have none (logic/ending.ts fixEnding). */
  over: boolean; endings: EndingId[]; uses: Record<SkillKey, number>;
  /** Story flags (BACKLOG 25). */
  flags: Flags;
  /** The name picked on 新游戏 (BACKLOG 36); '' means the default (people.json hero, 诺瓦). */
  name: string;
  /** What the 龙骑士 calls 火花 (BACKLOG 325), none when he never said. */
  pet?: string;
  /** The base class picked on 新游戏 (BACKLOG 43, classes.json id); old saves get the 剑士 (logic/classes.ts fixCls). */
  cls: string;
  /** The branch picked at 转职 (BACKLOG 44, docs/STORY.md 旗标 class.branch); null before it, and for old saves. */
  branch: BranchId | null;
  /** The hero's level and EXP into it (BACKLOG 61); old saves get a level from their first clears (logic/level.ts fixLevel). */
  lv: number; exp: number;
  /** Materials by grade (铁屑, 精铁, 星铁, 星晶, 星砂; BACKLOG 70), no cap. */
  mats: number[];
  /** 回购 (BACKLOG 70): the last pieces sold or broken down, newest first. */
  buyback: Sold[];
  /** The 14-slot skill bar (BACKLOG 83, logic/skillbar.ts): a skill id or null per slot; empty on a fresh or old save until fixSave lays it out. */
  bar: (SkillKey | null)[];
  /** Skills learned and not cast yet (BACKLOG 85): the first cast plays slow; each room cleared puts up a training post while any are left. */
  fresh: SkillKey[];
  /**
   * Difficulty (SPEC M5 2.): `cur` the tab picked on the select screen (kept for next time); `won[i]` 1 once dungeon i
   * has been cleared on 冒险, 2 on 王者 (a first clear is always 普通: `cleared` keeps those). M4 saves have none (fixDiff).
   */
  diff: DiffSave;
  /** 史诗保底 (SPEC M5 4., logic/pity.ts): per difficulty, runs in a row that could drop a 史诗 and dropped none; `well` (BACKLOG 149): 百星井's 星影 bosses in a row. M4, M5 saves: 0 (fixPity). */
  pity: Record<DiffId | 'well', number>;
  /** 百星井 (SPEC M5.5 4., logic/well.ts): runs started, the deepest 探底 floor, the deepest floor 捞星 got out of, 捞星 and 探底 open (BACKLOG 167). M5 saves: 0 (fixWell). */
  well: WellSave;
  /** 游玩时长 (BACKLOG 190, logic/playTime.ts): real seconds played, and what it was at the first ending (null: none yet); `time` null for a character from before, not counted from its start. */
  time: number | null; timeEnd: number | null }
/** Endings a save can have seen: 《招牌》, 《归天》, 《斩影》, 《新月》. */
export const ENDING_IDS = ['sign', 'star', 'cut', 'moon'] as const;
export type EndingId = (typeof ENDING_IDS)[number];
/** The difficulty part of the save (SPEC M5 2.). */
export interface DiffSave { cur: DiffId; won: Record<string, 1 | 2> }
/**
 * A piece sold or broken down (BACKLOG 70): the bag entry as it was (enhance level, fails, lock), the bag index it left
 * from (buying it back puts it there again), and what it fetched: `gold` (sold, `n` 0), or `mat` (grade) × `n` materials (broken down, `gold` 0).
 */
export interface Sold { e: BagEntry; at: number; gold: number; mat: number; n: number }
/**
 * docs/STORY.md 旗标一览: `rescued` people lit or freed (people.json ids), the D3 cage smashed, the D5 seat taken,
 * the invitation cut or kept, and the one-time lines already played (story.json keys). M4 (SPEC M4 2.): whether the hero
 * held back during 雷纳德's three seconds (null: not fought yet), how many of the 大主教's questions were waited out (0–3),
 * and the 镜湖 awakening. M6 (SPEC M6 3.): the 影子碎片 found (the ids of the bosses whose dungeons they were in) and how
 * many wind-ups the hero has interrupted.
 */
export interface Flags {
  rescued: Record<string, true>; cage_broken: boolean; sat_down: boolean; invitation: 'cut' | 'kept' | null; seen: string[]; /** visits to 落星镇 since someone left behind was last spoken of (BACKLOG 271); none until then */ visits?: number;
  reynard_waited: boolean | null; augustine_heard: number; awakened: boolean;
  shards: string[]; breaks: number;
}
/** A fresh save of class `cls` (else the first open one, the 剑士): only the weapon that class starts with, worn. */
export const newSave = (cls = fixCls(undefined)): Save => ({ gold: 0, bag: [{ id: classOf(cls).weapon ?? classOf(undefined).weapon ?? 0, lv: 0, fails: 0, new: false, lock: false }], worn: { ...noWorn(), weapon: 0 }, cleared: 0, best: '', mute: false, forgot: [], forgotLog: [], started: false, finished: false, beat: false, over: false, endings: [], uses: {}, name: '', pet: undefined, cls, branch: null, lv: 1, exp: 0, mats: [0, 0, 0, 0, 0], buyback: [], bar: [], fresh: [], diff: { cur: 'normal', won: {} }, pity: { normal: 0, adventure: 0, king: 0, well: 0 }, well: { runs: 0, best: 0, dig: 0, open: false }, time: 0, timeEnd: null, flags: { rescued: {}, cage_broken: false, sat_down: false, invitation: null, seen: [], reynard_waited: null, augustine_heard: 0, awakened: false, shards: [], breaks: 0 } });
export const save: Save = newSave();

export type { HeldName, SfxName, SfxOpts } from './data';

/** Side effects outside the simulation. No-ops by default so the logic runs in Node; main.ts wires the real ones. */
export const hooks = {
  sfx(_name: SfxName, _o?: SfxOpts): void {},
  writeSave(): void {},
  /** The hero started a move (the tuning panel can follow it). */
  moveStarted(_key: string): void {},
  showResult(_rank: string): void {},
  /** An ending of 天洞 was struck and its show is over (BACKLOG 167): its words, then the result. */
  showEnding(_rank: string): void {},
  showGameOver(): void {},
  /** The ending card 《招牌》 (BACKLOG 34). */
  showSign(): void {},
  /** The gate scene is over (BACKLOG 37): the chapter end lines, then 落星镇. */
  gateDone(): void {},
  /** The hero walked out of the 训练场's door (BACKLOG 49): back to 落星镇, or on to the gate scene after 黄铜大厅 (SPEC M3.6 5.). */
  trainDone(_then: 'town' | 'gate'): void {},
  /** The hero walked out of 「玛格教开枪」 (BACKLOG 203): on to 落星镇. */
  yardDone(): void {},
  /** The hero walked out of the 镜湖 (BACKLOG 113): back to 落星镇. */
  lakeDone(): void {},
  /** The 摘星杖 was taken and the hero's line is over (BACKLOG 119): 第二章结尾, then 落星镇. */
  staffDone(): void {},
  /** The 拜师 panel (BACKLOG 49b). */
  showPick(): void {},
  /** 罗兰 has given him 火花: a name for her (BACKLOG 326), then `done`. */
  namePet(done: () => void): void { done(); },
};

export const sfx = (n: SfxName, o?: SfxOpts): void => hooks.sfx(n, o);
/**
 * Saves, except in the 修炼场 (BACKLOG 41): it plays on a copy of the save that is dropped on leaving. In the 训练场
 * (BACKLOG 49) the branch being tried is never written: the save keeps the branch the hero came in with.
 */
export const writeSave = (): void => {
  if (game.dojo) return;
  // 捞星 (BACKLOG 155, SPEC M5.5 4.): the bag is never saved, so closing the page mid-run loses it — and a lost bag that held
  // a 史诗 sets the well's 史诗保底 back to `well.pity`: the save written while such a bag is out already says so
  const w = game.well, p = save.pity.well;
  const held = !!w && w.mode === 'dig' && !w.bagGone && w.bag.some((id) => W.D.equipment[id]?.tier === 4);
  if (held) save.pity.well = Math.max(p, W.D.well.pity);
  try { writeBranch(); } finally { save.pity.well = p; }
};
/** The 训练场 (BACKLOG 49): the save keeps the branch the hero came in with. */
function writeBranch(): void {
  const r = game.train, b = save.branch;
  if (!r || b === r.real) { hooks.writeSave(); return; }
  save.branch = r.real;
  try { hooks.writeSave(); } finally { save.branch = b; }
}
