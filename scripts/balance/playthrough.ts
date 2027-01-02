// BACKLOG 15 / 38 / 53: one headless first playthrough with the real game loop, shared by `npm run balance -- playthrough`.
// A "player" = the walking bot (BACKLOG 23) with the HP guard OFF (real falls), who after each run wears the best piece
// per slot and forges the worn weapon whenever the smithy is open (Bruno lit) and gold allows. A fall means 再来.
// With a branch (BACKLOG 98, SPEC M3.6 12.): after 灰烬林 the player only visits the 训练场 (no 拜师); after the first clear
// of 黄铜大厅 (`train.pick.after`) they pick that master once at level `train.pick.lv` (below it: 黄铜大厅 again until it is,
// `pickGrind`), then play 发条矿场 and 黄铜大厅 once more (the replays measure how differently the branches play).
// BACKLOG 61: from Lv 1; when the next dungeon's entry level is not reached yet, the player replays the highest one they
// can enter until it is (`grind`, counted per dungeon in `lvReplays`).
// BACKLOG 73 (SPEC M3.5 15.): after each run the player also sells the unworn 普通 pieces (once 蒂莉's stall is open), breaks
// the other unworn ones down (史诗 and locked ones stay; once the smithy is open) and forges with materials before gold.
// BACKLOG 117 (SPEC M4 17.): with a branch, after the replays (BACKLOG 124: played on a copy of the save) the 第一章结尾 is seen (`finished`) and 第二章 is played in
// order (below an entry level: the highest dungeon that can be entered again, `grind2`); after the first clear of the
// dungeon the 镜湖 follows (审判庭地牢) the player replays it up to the 镜湖's level (`lakeGrind`), takes the 镜湖
// (格挡 and this branch's 觉醒技 learned, `awakened`) and plays that dungeon once more (`after`: compared with its first clear).
// BACKLOG 157 (SPEC M5.5 9., `--rogue`): chapter 2 again from the same save, where each replay for a level (an entry level
// or the 镜湖's) is one 巡井 instead (the walking bot down the well, taking 残光 by its likes); at each, the replay it stands
// for is played on a copy of the save and thrown away (`cmp`: the EXP of the two compared).
// BACKLOG 170 (SPEC M6 11.): chapter 2 cleared, 天洞 follows (`chapter3`; below its entry level 观星台 again first, or a 巡井):
// the bot reacts like a person there (`bot.react`, 格挡 by `dojo.json` farm.guard) and strikes the hollow at the end.
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type BranchId, type DiffId } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, startWell, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { forgeOnce, matDefault, matEnough, weaponLv, wornEntry } from '../../src/logic/gear';
import { breakOne, canLet, EPIC, SET_PIECE, sellOne, shopOpen } from '../../src/logic/shop';
import { tierName } from '../../src/logic/text';
import { botWear } from '../../src/logic/botGear';
import { forgeOpen } from '../../src/logic/props';
import { setBranch } from '../../src/logic/branch';
import { pickAfter, trainData } from '../../src/logic/train';
import { unlocked } from '../../src/logic/rooms';
import { runStats, type BranchStats, type DirectStats, type RunStats, type WayStats } from '../../src/logic/stats';
import { need } from '../../src/logic/level';
import { lastCh1 } from '../../src/logic/chapter';
import { lakeData } from '../../src/logic/lake';
import { newSkill } from '../../src/logic/learn';
import { frenzyStacks } from '../../src/logic/frenzy';
import { awakeKey, awakeStats, type AwakeStats } from '../../src/logic/awake';
import type { BossMoveStats, ComboStats } from '../../src/logic/stats';
import type { WellMode } from '../../src/logic/wellGen';
import { TXT } from '../../src/logic/text';
import { CLS } from '../cls';

const MAX_TICKS = 60 * 900;
/** Estimated chapter 2 (SPEC M4 验收·平衡): 落星镇 and the story, and the 镜湖, in minutes (BACKLOG 120). */
export const TOWN_MIN = 8, LAKE_MIN = 3;
/** A run down the well may take longer (BACKLOG 157: 巡井's five floors). */
const WELL_TICKS = 60 * 1800;
/** The 神器 grade's name, as `stats().drops` keys end in it ("Lv30 神器"). */
const ARTIFACT_NAME = tierName(SET_PIECE);
/** The dungeon after which the 训练场 opens (灰烬林: `train.after` is its boss); no 拜师 there yet (SPEC M3.6 5.). */
export const TRAIN_AFTER = DEFAULT_DATA.dungeons.findIndex((d) => d.boss === trainData().after);
/** Chapter 1's dungeons (黑泥洼 … 黄铜大厅) and chapter 2's, by index (BACKLOG 117). */
export const CH1 = DEFAULT_DATA.dungeons.map((_, i) => i).filter((i) => DEFAULT_DATA.dungeons[i].chapter === 1);
export const CH2 = DEFAULT_DATA.dungeons.map((_, i) => i).filter((i) => DEFAULT_DATA.dungeons[i].chapter === 2);
/** 终幕's dungeon (天洞, BACKLOG 170). */
export const CH3 = DEFAULT_DATA.dungeons.map((_, i) => i).filter((i) => DEFAULT_DATA.dungeons[i].chapter === 3);
/** The dungeons played again after 拜师: the chapter 1 ones after the 训练场 opens (发条矿场, 黄铜大厅). */
export const REPLAY = CH1.filter((i) => i > TRAIN_AFTER);
/** The chapter 2 dungeon the 镜湖 follows: the last one before the first that needs `awakened` (审判庭地牢). */
export const LAKE_AFTER = ((): number => { const n = CH2.findIndex((i) => DEFAULT_DATA.dungeons[i].need?.awakened); return n < 0 ? CH2[CH2.length - 1] : CH2[n - 1]; })();

/** Every slot by the bots' rule (SPEC M5 11., logic/botGear): a 史诗 weapon, the set with the most pieces, the rest by item level, grade, enhance level (SPEC M3.5 15.). */
export const wearBest = (): void => botWear();
/** Unworn pieces: 普通 sold (蒂莉's stall open), the rest broken down (smithy open); 史诗 and locked ones stay. */
function clearBag(): void {
  for (let i = save.bag.length - 1; i >= 0; i--) {
    const q = W.D.equipment[save.bag[i].id];
    if (!canLet(i) || q.tier === EPIC) continue;
    if (q.tier === 0) { if (shopOpen()) sellOne(i); } else if (forgeOpen()) breakOne(i);
  }
}
/** 能强化就强化 (the worn weapon): materials first (the lowest grade there is enough of), then gold; failures never lose a level. */
function forgeAll(): void {
  while (forgeOpen()) {
    const t = matDefault(weaponLv());
    if (forgeOnce(matEnough(weaponLv(), t) ? t : undefined) === null) break;
  }
}
export function bestGear(): void { wearBest(); clearBag(); forgeAll(); }

export interface Row {
  seed: number; d: number; dungeon: string; attempts: number; /** Tries that ran out of time (counted in `falls` too). */ stuck: number; falls: number; fallRooms: number[]; time: number; clearTime: number;
  /** BACKLOG 120: of the boss room's seconds, those with the boss up and fighting (not yet beaten, not leaving or giving). */
  bossTime: number; fightTime: number; dmgTaken: number; interrupts: number; maxHp: number; gold: number; gear: string; ok: boolean;
  /** BACKLOG 61: the level (+ the share of the bar) after this run; for a first clear, the replays needed for its entry level before it. */
  lv: number; lvReplays: number;
  /** Summed over every attempt (BACKLOG 53): damage by move key and the branch counters. */
  moves: Record<string, { name: string; dmg: number; uses: number }>; dmgDealt: number; branch: BranchStats;
  /** BACKLOG 73: the level before this run; damage by way and direct-hit terms over every attempt; after the run, the worn pieces' average item level and grade and the weapon's enhance level. */
  /** BACKLOG 117: chains of 2 hits or more over every attempt; stats().awake summed (`opens`, `releases`, …). */
  combos: ComboStats; awake: AwakeStats;
  /** BACKLOG 120: the boss's wind-ups by `bid.move` over every attempt (SPEC M4 验收·平衡: each move's share ≥ its `freq`). */
  bossMoves: Record<string, BossMoveStats>;
  /** BACKLOG 122: 格挡 over every attempt (完美格挡 and held blocks). */
  guard: { perfect: number; held: number };
  /** BACKLOG 139: 史诗 dropped over every attempt (and of them the 保底's), 神器 dropped. */
  loot: { epics: number; pity: number; artifacts: number };
  /** BACKLOG 144: stats().gear's counts (set and 史诗 effects that went off, by name) over every attempt. */
  fx: Record<string, number>;
  /** BACKLOG 190: 天洞's last attempt: the three skills 你的影子 took. */
  copies: string[];
  /** BACKLOG 170 (Q148): seconds with 3 layers of 暴走 or more over every attempt. */
  frenzy3: number;
  /** BACKLOG 146: the lowest HP / max HP over every attempt (a fall: 0). */
  lowHp: number;
  /** BACKLOG 157: EXP gained over every attempt (levels counted); a run down the well: the floor it ended on (0: a dungeon). */
  exp: number; floor: number;
  lv0: number; /** For a first clear: the level before its entry-level replays and their dungeon seconds. */ pre: { lv: number; time: number }; ways: WayStats; direct: DirectStats; gearLv: number; gearTier: number; enh: number;
}

/** Called after every step of a run (BACKLOG 245: what `clock.sim.ts` counts); null: nothing. */
export const watch: { step: (() => void) | null } = { step: null };

interface Attempt { ok: boolean; /** Neither cleared nor fallen when the time ran out. */ stuck: boolean; ticks: number; boss: number; fight: number; room: number; s: RunStats; awake: AwakeStats; floor: number; frenzy3: number; copies: string[] }

function attempt(d: number, seed: number, diff: DiffId, well?: WellMode, react = false): Attempt {
  // every run gets its own seed: with one fixed seed a retry would replay the fall exactly
  fixSeed(seed);
  // BACKLOG 157: a run down the well from floor 1 (the well's floors from the same seed), only ever the walking bot
  if (well) { startWell(well, seed); setBot(true, 'walk'); } else { resetRun(); game.dungeon = d; game.diff = diff; nextWave(); setBot(true, process.env.BOT === 'fast' ? 'fast' : 'walk'); }
  const hole = !well && CH3.includes(d), G = W.D.skills.guard!.bot!, guard0 = { ...G }; // 天洞: a person's reactions and 格挡 (BACKLOG 170)
  bot.react = hole || react; bot.ending = hole ? 'cut' : null; if (hole) Object.assign(G, DEFAULT_DATA.dojo.farm.guard);
  let i = 0, boss = 0, fight = 0, frenzy3 = 0, copies: string[] = [];
  const fighting = (): boolean => W.ents.some((e) => e.kind === 'boss' && !e.dead && e.hp > 0 && !e.end), max = well ? WELL_TICKS : MAX_TICKS;
  // 观星台 (BACKLOG 119/120) has no result screen: the run is over once the 摘星杖 is taken and the chapter end begins (`staff: 'done'`)
  for (; i < max && game.mode === 'play' && game.staff !== 'done'; i++) { tick(STEP); watch.step?.(); if (frenzyStacks() >= 3) frenzy3++; if (hole && !copies.length) copies = [...(W.ents.find((e) => e.copies)?.copies ?? [])]; if (!well && game.room === W.D.dungeons[d].rooms.length - 1) { boss++; if (fighting()) fight++; } }
  setBot(false, 'fast'); bot.react = false; bot.ending = null; Object.assign(G, guard0);
  return { ok: game.mode === 'result' || game.staff === 'done', stuck: i >= max, ticks: i, boss, fight, room: game.room, s: runStats(), awake: awakeStats(), floor: game.well?.d ?? 0, frenzy3, copies };
}

function addBranch(a: BranchStats, b: BranchStats): void {
  a.struck += b.struck; a.eyedHits += b.eyedHits; a.eyedMax = Math.max(a.eyedMax, b.eyedMax); // BACKLOG 312
  a.rageT += b.rageT; a.healed += b.healed; a.hpSpent += b.hpSpent; a.circles += b.circles; a.detonated += b.detonated;
  a.possessT += b.possessT; a.freezes += b.freezes; a.breaks += b.breaks; for (const k of Object.keys(a.possess) as (keyof BranchStats['possess'])[]) a.possess[k] += b.possess[k]; // BACKLOG 91
  a.swaps += b.swaps; // BACKLOG 92
  a.maxChain = Math.max(a.maxChain, b.maxChain);
  // BACKLOG 87: stored slashes add up; the mean charge is weighted by the draws
  a.stored += b.stored; a.drains += b.drains; // BACKLOG 88
  a.frenzyT += b.frenzyT; a.rageDmg += b.rageDmg; a.linked += b.linked; a.summons += b.summons; // BACKLOG 90, 94, 95
  for (const k of ['reloads', 'rollLoads', 'butts', 'still', 'stillOff', 'fightT', 'heatT', 'overheats', 'vents', 'ventHeat', 'winds', 'rallies', 'machineDmg', 'ammoSwaps', 'nearDmg', 'chains', 'primes', 'spiritT', 'heldT', 'lineHits', 'sweepHits', 'lineDmg', 'trades', 'echoes', 'echoDmg', 'settles', 'settleDmg', 'haltT', 'crystals', 'grazes', 'freeCasts', 'shields', 'thrown', 'pulled', 'stared', 'backHits', 'backDmg', 'jumps', 'detonates', 'snapped', 'kinds', 'fulls', 'dotDmg', 'walls', 'perfects', 'blocks', 'giftDmg', 'gifts', 'thrownBack', 'burnt', 'beats', 'stageT', 'snuffed', 'punishes', 'sins', 'drawn', 'petDmg', 'nights', 'nightT', 'nightDmg', 'opens', 'traps', 'trapDmg', 'preyDmg', 'pinned'] as const) a[k] += b[k]; for (const k of ['steam', 'shatter', 'overload'] as const) a.reacts[k] += b.reacts[k]; // 枪手 (BACKLOG 202, 207, 208, 209)
  for (const k of Object.keys(a.formT) as (keyof BranchStats['formT'])[]) a.formT[k] += b.formT[k]; // 龙骑士 (BACKLOG 324)
  for (const k of Object.keys(a.ammoT) as (keyof BranchStats['ammoT'])[]) a.ammoT[k] += b.ammoT[k];
  a.spirits = a.fightT ? a.spiritT / a.fightT : 0; a.held = a.fightT ? a.heldT / a.fightT : 0; // 召唤师 (BACKLOG 258)
  { const t = a.machineT + b.machineT; a.machines = t ? (a.machines * a.machineT + b.machines * b.machineT) / t : 0; a.machineT = t; }
   const n = a.draws.n + b.draws.n; a.draws.avg = n ? (a.draws.avg * a.draws.n + b.draws.avg * b.draws.n) / n : 0; a.draws.n = n;
  for (const k of Object.keys(a.weapons) as (keyof BranchStats['weapons'])[]) a.weapons[k] += b.weapons[k];
}

const noAwake = (): AwakeStats => ({ opens: 0, releases: 0, time: 0, reacts: {}, lights: 0, starMax: 0, rings: 0, bursts: 0, echoes: 0, riders: 0, swords: 0, volley: 0, starRageT: 0 });
function addAwake(a: AwakeStats, b: AwakeStats): void {
  for (const k of Object.keys(a) as (keyof AwakeStats)[]) {
    if (k === 'reacts') for (const [r, n] of Object.entries(b.reacts)) a.reacts[r] = (a.reacts[r] ?? 0) + n;
    else if (k === 'starMax') a.starMax = Math.max(a.starMax, b.starMax);
    else a[k] += b[k];
  }
}

/** BACKLOG 139 (farm): the 难度, and whether a fall re-dresses (off: the gear stays as given); BACKLOG 157: a run down the well instead (`d` only labels it). */
/** `react`: a person's reactions to the bosses (BACKLOG 170; 天洞 always has them). */
export interface PlayOpt { react?: boolean; maxAttempts?: number; diff?: DiffId; regear?: boolean; well?: WellMode }
/** EXP the save holds, levels counted from Lv1 (BACKLOG 157: a run's EXP across a level up). */
const expTotal = (): number => { let n = save.exp; for (let l = 1; l < save.lv; l++) n += need(l); return n; };
/** Tries before a dungeon is given up. */
export const MAX_ATTEMPTS = 8;
/** Plays dungeon `d` until cleared (at most `maxAttempts` tries); `tag` keeps replay seeds apart from the first clear's. */
export function play(seed: number, d: number, tag: number, { maxAttempts = MAX_ATTEMPTS, diff = 'normal', regear = true, well, react }: PlayOpt = {}): Row {
  const gold0 = save.gold, exp0 = expTotal(), lv0 = save.lv + save.exp / need(save.lv), fallRooms: number[] = [];
  const ways: WayStats = { direct: 0, dot: 0, pct: 0, cost: 0, transfer: 0 }, direct: DirectStats = { hits: 0, crits: 0, sum: { mult: 0, atk: 0, main: 0, crit: 0, up: 0, def: 0 } };
  const moves: Row['moves'] = {}, branch: BranchStats = { struck: 0, walls: 0, perfects: 0, blocks: 0, giftDmg: 0, gifts: 0, thrownBack: 0, burnt: 0, beats: 0, stageT: 0, snuffed: 0, warded: 0, glows: 0, glowHealed: 0, punishes: 0, sins: 0, drawn: 0, formT: { free: 0, ward: 0, drill: 0, wing: 0, mount: 0 }, petDmg: 0, nights: 0, nightT: 0, nightDmg: 0, opens: 0, eyedHits: 0, eyedMax: 0, rageT: 0, healed: 0, hpSpent: 0, circles: 0, detonated: 0, possess: { ice: 0, fire: 0, plague: 0 }, possessT: 0, freezes: 0, breaks: 0, weapons: { great: 0, tachi: 0, dual: 0, light: 0 }, swaps: 0, maxChain: 0, stored: 0, draws: { n: 0, avg: 0 }, drains: 0, frenzyT: 0, rageDmg: 0, linked: 0, summons: 0, reloads: 0, rollLoads: 0, butts: 0, crystals: 0, grazes: 0, freeCasts: 0, shields: 0, thrown: 0, pulled: 0, stared: 0, backHits: 0, backDmg: 0, jumps: 0, detonates: 0, snapped: 0, kinds: 0, fulls: 0, dotDmg: 0, traps: 0, trapDmg: 0, preyDmg: 0, pinned: 0, still: 0, stillOff: 0, fightT: 0, heatT: 0, overheats: 0, vents: 0, ventHeat: 0, machines: 0, machineT: 0, winds: 0, rallies: 0, machineDmg: 0, ammoSwaps: 0, ammoT: { fire: 0, glue: 0, burst: 0, pierce: 0, bounce: 0 }, nearDmg: 0, reacts: { steam: 0, shatter: 0, overload: 0 }, chains: 0, primes: 0, spirits: 0, held: 0, spiritT: 0, heldT: 0, lineHits: 0, sweepHits: 0, lineDmg: 0, trades: 0, echoes: 0, echoDmg: 0, settles: 0, settleDmg: 0, haltT: 0 };
  let frenzy3 = 0, attempts = 0, stuck = 0, ticks = 0, dmg = 0, dealt = 0, lowHp = 1, last: Attempt | null = null;
  const combos: ComboStats = { n: 0, len: 0 }, awake = noAwake(), bossMoves: Row['bossMoves'] = {}, guard = { perfect: 0, held: 0 }, loot = { epics: 0, pity: 0, artifacts: 0 }, fx: Record<string, number> = {};
  while (!last?.ok && attempts < maxAttempts) {
    attempts++;
    last = attempt(d, seed * 1000 + d * 100 + tag + attempts, diff, well, react); frenzy3 += last.frenzy3 * STEP; ticks += last.ticks; dmg += last.s.dmgTaken; lowHp = Math.min(lowHp, last.ok ? last.s.lowHp : 0); dealt += last.s.dmgDealt;
    for (const [k, m] of Object.entries(last.s.moves)) { const o = (moves[k] ??= { name: m.name, dmg: 0, uses: 0 }); o.dmg += m.dmg; o.uses += m.uses; }
    for (const [k, m] of Object.entries(last.s.bossMoves)) { const o = (bossMoves[k] ??= { starts: 0, hits: 0, interrupts: 0 }); o.starts += m.starts; o.hits += m.hits; o.interrupts += m.interrupts; }
    addBranch(branch, last.s.branch); combos.n += last.s.combos.n; combos.len += last.s.combos.len; addAwake(awake, last.awake); guard.perfect += last.s.guard.perfect; guard.held += last.s.guard.held;
    loot.epics += last.s.epics.drops; loot.pity += last.s.epics.pity;
    for (const [k, g] of Object.entries(last.s.gear)) fx[k] = (fx[k] ?? 0) + g.n;
    for (const [k, n] of Object.entries(last.s.drops)) if (k.endsWith(ARTIFACT_NAME)) loot.artifacts += n;
    for (const k of Object.keys(ways) as (keyof WayStats)[]) ways[k] += last.s.ways[k];
    direct.hits += last.s.direct.hits; direct.crits += last.s.direct.crits;
    for (const k of Object.keys(direct.sum) as (keyof DirectStats['sum'])[]) direct.sum[k] += last.s.direct.sum[k];
    if (last.stuck) stuck++; if (!last.ok) { fallRooms.push(last.room); if (regear) bestGear(); }
  }
  const gear = SLOTS.map((sl) => { const b = save.bag[save.worn[sl]]; return b ? W.D.equipment[b.id].name + (sl === 'weapon' ? '+' + b.lv : '') : ''; }).filter(Boolean).join(' / ');
  const ok = !!last?.ok, worn = SLOTS.map((sl) => wornEntry(sl)).filter((b) => !!b).map((b) => W.D.equipment[b!.id]);
  const gearLv = worn.reduce((a, q) => a + q.lv, 0) / Math.max(1, worn.length), gearTier = worn.reduce((a, q) => a + q.tier, 0) / Math.max(1, worn.length);
  return { seed, d: well ? -1 : d, floor: last?.floor ?? 0, dungeon: well ? TXT.well.modes[well] : W.D.dungeons[d].name, attempts, stuck, falls: fallRooms.length, fallRooms, time: ticks * STEP, clearTime: ok ? last!.ticks * STEP : NaN,
    bossTime: ok ? last!.boss * STEP : NaN, fightTime: ok ? last!.fight * STEP : NaN, dmgTaken: dmg, interrupts: ok ? last!.s.bossInterrupts : 0, maxHp: W.hero!.maxHp, gold: save.gold - gold0, gear, ok,
    lv: save.lv + save.exp / need(save.lv), exp: expTotal() - exp0, lvReplays: 0, moves, dmgDealt: dealt, branch, copies: last?.copies ?? [], frenzy3, combos, awake, bossMoves, guard, loot, fx, lowHp, lv0, pre: { lv: lv0, time: 0 }, ways, direct, gearLv, gearTier, enh: weaponLv() };
}

/** Most replays for one entry level before giving up (the sim reports it, the checks fail). */
export const MAX_GRIND = 6;
export interface Playthrough {
  rows: Row[]; replays: Row[]; grind: Row[];
  /** With a branch: 黄铜大厅 replayed to reach the 拜师 level, and the level (+ share of the bar) at 拜师 (NaN: never picked). */
  pickGrind: Row[]; pickLv: number;
  /** BACKLOG 117, with a branch: chapter 2's first clears and the replays for their entry levels; the replays of the dungeon
   * before the 镜湖 up to its level, the level at the 镜湖 (NaN: never), and that dungeon once more after it. */
  /** The level of the weapon in hand at the start of chapter 2 (首领补武器, BACKLOG 244). */
  weapon2: number;
  rows2: Row[]; grind2: Row[]; lakeGrind: Row[]; lakeLv: number; after: Row[];
  /** BACKLOG 170: 天洞's first clear and the runs for its entry level before it. */
  rows3: Row[]; grind3: Row[];
  /** BACKLOG 157: the save as chapter 2 starts (right after 拜师; '' when it never does); `--rogue`: each 巡井 and the replay it stood for (played on a copy). */
  ch2Save: string; cmp: { well: Row; replay: Row; goal: number }[];
}
/** BACKLOG 157: `rogue` plays a 巡井 for each replay for a level in chapter 2; `snap(d)` is told after each chapter 2 first clear (the gear sorted). */
export interface ThroughOpt { rogue?: boolean; snap?: (d: number) => void }
const lvNow = (): number => save.lv + save.exp / need(save.lv);
/** Puts the save back to `json` (a copy taken earlier). */
export function loadSave(json: string): void {
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, JSON.parse(json));
}
/**
 * A replay for a level: dungeon `at` again, or (`rogue`, BACKLOG 157) one 巡井 — with the replay it stands for played on a
 * copy of the save first and thrown away (`cmp`; `goal`: the dungeon whose entry level it is for, -1 the 镜湖's).
 */
function lvRun(seed: number, at: number, tag: number, out: Playthrough, rogue: boolean, goal: number): Row {
  if (!rogue) return play(seed, at, tag);
  const kept = JSON.stringify(save), replay = play(seed, at, tag);
  loadSave(kept);
  const well = play(seed, at, tag, { well: 'rogue', maxAttempts: 1 });
  out.cmp.push({ well, replay, goal });
  return well;
}
/** A first clear of `d`: below its entry level, the highest dungeon that can be entered first, until it is (BACKLOG 61). */
export function firstClear(seed: number, d: number, grind: Row[], out?: Playthrough, rogue = false): Row {
  let n = 0;
  const pre = { lv: lvNow(), time: 0 };
  while (save.lv < W.D.dungeons[d].lv && n < MAX_GRIND) {
    const at = W.D.dungeons.map((_, i) => i).filter(unlocked).pop() ?? 0;
    n++; const g = out ? lvRun(seed, at, 20 + n, out, rogue, d) : play(seed, at, 20 + n); grind.push(g); pre.time += g.time; bestGear();
  }
  const r = play(seed, d, 0); r.lvReplays = n; r.pre = pre;
  return r;
}
/**
 * Chapter 2 given up after MAX_ATTEMPTS real falls in one dungeon: what one seed in twenty of a branch may do (BACKLOG 232, e.g. at
 * Lv 21 with the first sword still in hand). Out of time, or short of a level after every replay, is no such thing and fails as ever.
 */
export const fellOut = (rows2: Row[]): boolean => { const r = rows2[rows2.length - 1]; return !!r && !r.ok && !r.stuck && r.falls >= MAX_ATTEMPTS; };
/** A playthrough's rows before any run. */
export const noThrough = (): Playthrough => ({ rows: [], replays: [], grind: [], pickGrind: [], pickLv: NaN, weapon2: NaN, rows2: [], grind2: [], lakeGrind: [], lakeLv: NaN, after: [], rows3: [], grind3: [], ch2Save: '', cmp: [] });
/**
 * Chapter 2 (BACKLOG 117) from the save as it is (right after 拜师, branch set), into `out`: each first clear (below its entry
 * level the highest dungeon again first, or a 巡井 with `rogue`), the 镜湖 after 审判庭地牢 and that dungeon once more.
 */
export function chapter2(seed: number, out: Playthrough, { rogue = false, snap }: ThroughOpt = {}): void {
  // 第一章结尾 (gate.ts): 第二章 opens
  if (save.cleared > lastCh1()) save.finished = true;
  out.weapon2 = W.D.equipment[save.bag[save.worn.weapon].id].lv;
  for (const d of CH2) {
    const r = firstClear(seed, d, out.grind2, out, rogue); out.rows2.push(r);
    if (!r.ok) break;
    bestGear(); snap?.(d);
    if (d !== LAKE_AFTER) continue;
    let k = 0;
    while (save.lv < lakeData().lv && k < MAX_GRIND) { k++; out.lakeGrind.push(lvRun(seed, d, 60 + k, out, rogue, -1)); bestGear(); }
    if (save.lv < lakeData().lv) break;
    // the 镜湖 (lake.ts): 格挡 and this branch's 觉醒技 learned, `awakened`
    out.lakeLv = lvNow(); newSkill('guard', 'lake'); const ak = awakeKey(); if (ak) newSkill(ak, 'lake'); save.flags.awakened = true;
    out.after.push(play(seed, d, 70)); bestGear();
  }
  // 终幕 (BACKLOG 170): 观星台 cleared, `beat` set by its own end (staff.ts)
  if (save.beat && out.rows2.length === CH2.length && out.rows2.every((r) => r.ok)) for (const d of CH3) { out.rows3.push(firstClear(seed, d, out.grind3, out, rogue)); bestGear(); }
}
/**
 * The first clears (`rows`), the replays for entry levels (`grind`, in order) and, with a branch, the replays of
 * 黄铜大厅 up to the 拜师 level (`pickGrind`) and of 发条矿场 and 黄铜大厅 after 拜师 (`replays`); then chapter 2 (BACKLOG 117).
 */
export function playthrough(seed: number, branch: BranchId | null = null, opt: ThroughOpt = {}): Playthrough {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS));
  for (const k in inp.held) inp.held[k] = false;
  bot.guard = false; setBranch(null);
  const out = noThrough(), { rows, replays, grind, pickGrind } = out;
  let ok = true;
  for (const d of CH1) {
    const r = firstClear(seed, d, grind); rows.push(r);
    if (!r.ok) { ok = false; break; }
    bestGear();
    if (branch && d === pickAfter()) {
      // 拜师 in the 训练场 at level `pick.lv`; below it, 黄铜大厅 again first (SPEC M3.6 5.)
      let k = 0;
      while (save.lv < trainData().pick.lv && k < MAX_GRIND) { k++; pickGrind.push(play(seed, d, 40 + k)); bestGear(); }
      if (save.lv >= trainData().pick.lv) { out.pickLv = lvNow(); setBranch(branch); save.uses = {}; /* 拜师 (BACKLOG 190) */ }
    }
  }
  if (ok && branch && save.branch === branch) {
    // BACKLOG 124 (SPEC M5 1c): the replays after 拜师 run on a copy of the save (only the M3.6 血刃 check reads them):
    // their experience, drops and levels do not carry over; chapter 2 starts right after 拜师, like `tests/fixtures/ch1end.json`
    const kept = JSON.stringify(save);
    for (const d of REPLAY) { replays.push(play(seed, d, 50)); bestGear(); }
    loadSave(kept); out.ch2Save = kept;
    chapter2(seed, out, opt);
  }
  bot.guard = true; fixSeed(null); setBranch(null);
  return out;
}
/**
 * BACKLOG 157 (`--rogue`): chapter 2 once more from the save `p` started it with, each replay for a level a 巡井 instead.
 * Returns the rows (the first clears, the 巡井, and the replays they stood for in `cmp`).
 */
export function rogueChapter2(seed: number, p: Playthrough, branch: BranchId): Playthrough {
  const out = noThrough();
  if (!p.ch2Save) return out;
  W.D = clone(DEFAULT_DATA); loadSave(p.ch2Save);
  for (const k in inp.held) inp.held[k] = false;
  bot.guard = false; setBranch(branch);
  out.pickLv = p.pickLv; out.ch2Save = p.ch2Save;
  chapter2(seed, out, { rogue: true });
  bot.guard = true; fixSeed(null); setBranch(null);
  return out;
}
