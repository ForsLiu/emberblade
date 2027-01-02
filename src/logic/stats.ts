// Per-run statistics for playtesting (window.__game.stats()). Counters are reset by resetRun().
// The trip counters (falls, things forgotten, people lit, boss interrupts, gear picked up) run from leaving 落星镇 to the
// result: 再来 keeps them (BACKLOG 36), so the recap can tell the whole trip.
import { tierName, TXT } from './text';
import { game, W, save } from './state';
import { inert } from './consts';
import { isSkillKey, skillSpec } from './branch';
import { classMoves } from './heroClass';
import { dojoBreak, dojoCost, dojoHit, dojoMoved, termRow, TERM_KEYS, type TermKey } from './dojoStats';
import { rageTier } from './blood';
import { byMachine } from './machines';
import { byPast } from './past';
import type { DmgTerms } from './damage';
import { gearWentOff } from './gearHud';
import type { Mon } from './types';
import type { AmmoId, ShapeId, WeaponId, Way } from './data';
import type { CircleKind } from './rune';

/** Stats key of the move a boss is doing: `bossId.moveKey` ('' for a non-boss or no move); `.echo` after it for its 慢半拍 (BACKLOG 165). */
export const moveTag = (e: Mon): string => (e.bid && e.mv ? `${e.bid}.${e.mv}${e.ghost ? '.echo' : ''}` : '');

/** Per boss move (key `bossId.moveKey`): wind-ups started, hits on the hero, wind-ups interrupted (BACKLOG 23). */
export interface BossMoveStats { starts: number; hits: number; interrupts: number }
/** Counted from leaving 落星镇 to the result; 再来 keeps them. `forgot`: text.forgotten indices, in fall order; `loot`: equipment ids. */
/** BACKLOG 61: the level on leaving, EXP from kills and from first clears, and the game time (`stats.t`) of each level up. */
/** BACKLOG 85: the skills learned (id, how, the game time, the room, and whether at the result). */
interface Trip { deaths: number; bossInterrupts: number; /** BACKLOG 160: interrupts by the boss's name (a 百星井 run meets several) */ broke: Record<string, number>; litWho: string[]; forgot: number[]; loot: number[]; lv0: number; expKill: number; expFirst: number; lvAt: number[]; learned: Learned[] }
const newTrip = (): Trip => ({ deaths: 0, bossInterrupts: 0, broke: {}, litWho: [], forgot: [], loot: [], lv0: save.lv, expKill: 0, expFirst: 0, lvAt: [], learned: [] });
/** How a skill was learned (BACKLOG 85). */
export type LearnHow = 'level' | 'core' | 'master' | 'lake';
/** One skill learned on this trip: `room` is the room index (0-based) in the dungeon, `result` true when learned at the result. */
export interface Learned { k: string; how: LearnHow; t: number; room: number; result: boolean }
let trip: Trip = newTrip();
/** BACKLOG 68: HP taken off by each way (`cost`: the hero's own HP paid; the other four are on monsters and add up to dmgDealt). */
export type WayStats = Record<Way, number>;
const noWays = (): WayStats => ({ direct: 0, dot: 0, pct: 0, cost: 0, transfer: 0 });
interface Tally { lockT: number; maxLock: number; seed: number; combos: ComboStats; jumps: number; uses: Record<string, number>; dmg: Record<string, number>; drops: Record<string, number>; boss: Record<string, BossMoveStats>; ways: WayStats; dodged: number; direct: DirectStats; guard: GuardStats; gear: Record<string, GearStats>; epics: EpicStats; lamps: string[] }
/** BACKLOG 73: direct hits with formula terms, the crits among them and the sums of their terms (dojoStats.termRow). */
export interface DirectStats { hits: number; crits: number; sum: Record<TermKey, number> }
const noDirect = (): DirectStats => ({ hits: 0, crits: 0, sum: Object.fromEntries(TERM_KEYS.map((k) => [k, 0])) as Record<TermKey, number> });
const tally: Tally = { lockT: 0, maxLock: 0, seed: 0, combos: { n: 0, len: 0 }, jumps: 0, uses: {}, dmg: {}, drops: {}, boss: {}, ways: noWays(), dodged: 0, direct: noDirect(), guard: { perfect: 0, held: 0 }, gear: {}, epics: { drops: 0, pity: 0, boss: 0 }, lamps: [] };
/**
 * Branch counters. BACKLOG 46 (logic/blood.ts): seconds in 血怒, HP healed by 饮血 and 饮血突进, HP paid by 血祭.
 * BACKLOG 47 (logic/rune.ts): circles laid, detonations (镇魂斩 casts that blew up at least one circle).
 * BACKLOG 91 (logic/possess.ts): 降灵 casts by the circle kind taken, seconds a 降灵 buff was on, freezes and breaks put on.
 * BACKLOG 48, 92 (logic/saint.ts, logic/swap.ts): seconds each weapon was in hand, 换剑 picks, the most 连斩心得 stacks.
 */
/** `frenzyT`, `rageDmg` (BACKLOG 90): seconds 暴走 was on; damage dealt (any way) while in either tier of 血怒. `linked` (BACKLOG 94): HP 鲜血链接 moved onto the tied enemy. `summons` (BACKLOG 95): 亡骑召唤 casts that went off. */
/** `stored`, `draws` (BACKLOG 87): 剑气斩 pressed into 拔刀术's sheath; how many 拔刀术 were let go and their mean seconds held (any branch). */
/** `struck`, `eyedHits`, `eyedMax` (BACKLOG 312, every class): blows taken; those taken while 被看准; the most one of them was raised by. */
export interface BranchStats { struck: number; /** 冲锋 into a wall with somebody on the shield (BACKLOG 315) */ walls: number; /** 举盾 (BACKLOG 316): 完美, held; what 还礼 added; what was sent back */ perfects: number; blocks: number; giftDmg: number; gifts: number; thrownBack: number; /** what flew at him and 守护 burnt up (BACKLOG 334) */ burnt: number; /** 圣骑士 (BACKLOG 321, logic/holy.ts): beats of 祈祷; stages of 圣能 times the s they were on with an enemy up (÷ `fightT`: how many on the average); times they were all blown out */ beats: number; stageT: number; snuffed: number; /** (BACKLOG 330) HP 圣光护盾 took in his place; times a 圣域 lit up, what that gave back */ warded: number; glows: number; glowHealed: number; /** 惩戒骑士 (BACKLOG 322, logic/sins.ts): blows of 惩戒, each struck counted; how many 罪状 those had in all (÷ `punishes`: on the average); 长夜 drawn */ punishes: number; sins: number; drawn: number; /** 龙骑士 (BACKLOG 324, logic/shapes.ts, pet.ts): s in each shape with an enemy up; what 火花's own blows took (changes: `swaps`) */ formT: Record<ShapeId, number>; petDmg: number; /** 夜罚者 (BACKLOG 323, logic/night.ts): times he changed; s of it with an enemy up (÷ `fightT`); what he dealt by blows; times the lid flew open */ nights: number; nightT: number; nightDmg: number; opens: number; eyedHits: number; eyedMax: number; rageT: number; healed: number; hpSpent: number; circles: number; detonated: number; possess: Record<CircleKind, number>; possessT: number; freezes: number; breaks: number; weapons: Record<WeaponId, number>; swaps: number; maxChain: number; stored: number; draws: { n: number; avg: number }; drains: number; frenzyT: number; rageDmg: number; linked: number; summons: number; /** 枪手 (BACKLOG 202, logic/gunner.ts): 装弹 finished, 弹巢 filled by a 后跳 or 前滚翻, 枪托 swung. */ reloads: number; rollLoads: number; butts: number; /** 魔法师 (BACKLOG 247, logic/crystal.ts): 水晶 filled, by a blow gone through (擦过去) of those, skills it paid for, blows it halved. */ crystals: number; grazes: number; freeCasts: number; shields: number; /** 刺客 (BACKLOG 282): 飞刀 thrown and drawn out again, enemies left staring. */ thrown: number; pulled: number; stared: number; /** 影舞者 (BACKLOG 287): 背刺 landed and the HP they took, jumps back to an 影印. */ backHits: number; backDmg: number; jumps: number; /** 毒牙 (BACKLOG 288, logic/venom.ts): 引爆 that went off in somebody, in how many and how many sorts of 异常 they had on all together (kinds ÷ snapped: the mean); how often all five were on one; the HP 异常 took tick by tick (what a 引爆 settles: `settleDmg`). */ detonates: number; snapped: number; kinds: number; fulls: number; dotDmg: number; /** 猎人 (BACKLOG 289): traps that shut on somebody and the HP they took, the HP taken off the 猎物, arrows driven in. */ traps: number; trapDmg: number; preyDmg: number; pinned: number; /** 元素师 (BACKLOG 252, logic/reaction.ts): 反应 of each kind, casts with two or more, marks put on somebody without it. */ reacts: { steam: number; shatter: number; overload: number }; chains: number; primes: number; /** 召唤师 (BACKLOG 253, logic/bond.ts): 精灵 out and MP they hold, on the average over the time of a fight (runStats works them out of the sums `spiritT`, `heldT`); blows of a line, of a sweeping one, their HP; 替身. */ spirits: number; held: number; spiritT: number; heldT: number; lineHits: number; sweepHits: number; lineDmg: number; trades: number; /** 奇术师 (BACKLOG 254, logic/past.ts, logic/ledger.ts): 旧我 that did their skill again; books settled and the HP they took. */ echoes: number; echoDmg: number; settles: number; settleDmg: number; /** seconds somebody stood still, each counted */ haltT: number; /** Seconds the hero stayed where they were in a fight (BACKLOG 213, any class; logic/hero.ts), of `fightT` seconds with an enemy up. */ still: number; /** … of it with nobody as near as a 匕首 reaches (BACKLOG 293) */ stillOff: number; fightT: number; /** 重炮手 (BACKLOG 207, logic/heat.ts): seconds half hot or more, 过热, 排热冲击 let out and the heat they let out in all. */ heatT: number; overheats: number; vents: number; ventHeat: number; /** 发条师 (BACKLOG 208, logic/machines.ts): `machines` out on average over `machineT` s, springs wound, 齐射, what the machines dealt. */ machines: number; machineT: number; winds: number; rallies: number; machineDmg: number; /** 双枪客 (BACKLOG 209, logic/ammo.ts): 换弹 picked, seconds each kind was in, what was dealt from close by. */ ammoSwaps: number; ammoT: Record<AmmoId, number>; nearDmg: number }
const noBranch = (): BranchStats => ({ struck: 0, walls: 0, perfects: 0, blocks: 0, giftDmg: 0, gifts: 0, thrownBack: 0, burnt: 0, beats: 0, stageT: 0, snuffed: 0, warded: 0, glows: 0, glowHealed: 0, punishes: 0, sins: 0, drawn: 0, formT: { free: 0, ward: 0, drill: 0, wing: 0, mount: 0 }, petDmg: 0, nights: 0, nightT: 0, nightDmg: 0, opens: 0, eyedHits: 0, eyedMax: 0, rageT: 0, healed: 0, hpSpent: 0, circles: 0, detonated: 0, possess: { ice: 0, fire: 0, plague: 0 }, possessT: 0, freezes: 0, breaks: 0, weapons: { great: 0, tachi: 0, dual: 0, light: 0 }, swaps: 0, maxChain: 0, stored: 0, draws: { n: 0, avg: 0 }, drains: 0, frenzyT: 0, rageDmg: 0, linked: 0, summons: 0, reloads: 0, rollLoads: 0, butts: 0, crystals: 0, grazes: 0, freeCasts: 0, shields: 0, thrown: 0, pulled: 0, stared: 0, backHits: 0, backDmg: 0, jumps: 0, detonates: 0, snapped: 0, kinds: 0, fulls: 0, dotDmg: 0, traps: 0, trapDmg: 0, preyDmg: 0, pinned: 0, reacts: { steam: 0, shatter: 0, overload: 0 }, chains: 0, primes: 0, spirits: 0, held: 0, spiritT: 0, heldT: 0, lineHits: 0, sweepHits: 0, lineDmg: 0, trades: 0, echoes: 0, echoDmg: 0, settles: 0, settleDmg: 0, haltT: 0, still: 0, stillOff: 0, fightT: 0, heatT: 0, overheats: 0, vents: 0, ventHeat: 0, machines: 0, machineT: 0, winds: 0, rallies: 0, machineDmg: 0, ammoSwaps: 0, ammoT: { fire: 0, glue: 0, burst: 0, pierce: 0, bounce: 0 }, nearDmg: 0 });
export const branchTally: BranchStats = noBranch();
/** Where the hero was a step ago, for `still`. */
const was = { x: 0, y: 0, z: 0 };
/** An enemy is up. */
export const fighting = (): boolean => W.ents.some((m) => !m.dead && m.state !== 'spawn' && !inert(m.kind));
/** Somebody is as near as a 匕首 reaches. */
const inFace = (h: { x: number; y: number }): boolean => { const [, to, deep] = W.D.moves.assassin.near; return W.ents.some((m) => !m.dead && m.state !== 'spawn' && !inert(m.kind) && Math.abs(m.x - h.x) - m.w / 2 <= to && Math.abs(m.y - h.y) <= deep); };
/** Each step with an enemy up: whether the hero moved at all (stats().branch.still of `fightT`, BACKLOG 213: a gun is not a turret). */
export function trackStill(h: { x: number; y: number; z: number }, dt: number): void {
  if (fighting()) { branchTally.fightT += dt; if (Math.abs(h.x - was.x) + Math.abs(h.y - was.y) + Math.abs(h.z - was.z) < 0.05) { branchTally.still += dt; if (!inFace(h)) branchTally.stillOff += dt; } }
  was.x = h.x; was.y = h.y; was.z = h.z;
}
/** Display name of move key `k` for stats().moves: a skill (a branch key: the current branch's), a move, or the key itself. */
export const moveName = (k: string): string => (k === 'gift' ? TXT.status.gift.name : k.endsWith('.unleash') ? skillSpec(k.slice(0, -8))?.unleash?.name : isSkillKey(k) ? skillSpec(k)?.name : (classMoves() as unknown as Record<string, { name: string } | undefined>)[k]?.name) ?? k;

/** Clears the per-attempt counters; the trip counters too unless `keepTrip` (再来 after a fall, 重新开始). */
export function resetStats(seed: number, keepTrip = false): void {
  Object.assign(tally, { lockT: 0, maxLock: 0, seed, combos: { n: 0, len: 0 }, jumps: 0, uses: {}, dmg: {}, drops: {}, boss: {}, ways: noWays(), dodged: 0, direct: noDirect(), guard: { perfect: 0, held: 0 }, gear: {}, epics: { drops: 0, pity: 0, boss: 0 }, lamps: [] });
  Object.assign(branchTally, noBranch());
  if (!keepTrip) trip = newTrip();
}
const bossMove = (k: string): BossMoveStats => (tally.boss[k] ??= { starts: 0, hits: 0, interrupts: 0 });
/** Boss move `k` (`bossId.moveKey`) started its wind-up / hit the hero / was interrupted. */
export function recordBossStart(k: string): void { bossMove(k).starts++; }
export function recordBossHit(k: string): void { bossMove(k).hits++; }
export function recordBossInterrupt(k: string): void { bossMove(k).interrupts++; }
/** Someone in 落星镇 held up their lamp to a 夜潮 (BACKLOG 166), stopped by it or interrupted (171). */
export function recordLamp(who: string): void { tally.lamps.push(who); }
/** Each step: whether a scene keeps the hero from acting (BACKLOG 24); the longest unbroken stretch is `maxLock`. */
export function trackLock(locked: boolean, dt: number): void {
  if (!locked) { tally.lockT = 0; return; }
  tally.lockT += dt; tally.maxLock = Math.max(tally.maxLock, tally.lockT);
}
/** Skill `k` was learned (BACKLOG 85). */
export function recordLearn(k: string, how: LearnHow, result: boolean): void { trip.learned.push({ k, how, t: game.stats.t, room: game.room, result }); }
/** Person `who` was lit or freed (BACKLOG 26). */
export function recordLit(who: string): void { trip.litWho.push(who); }
/** A fall made the hero forget thing `i` (text.forgotten index). */
export function recordForgot(i: number): void { trip.forgot.push(i); }
/** Equipment `id` was picked up. */
export function recordLoot(id: number): void { trip.loot.push(id); }
/** The hero jumped. */
export function recordJump(): void { tally.jumps++; }
/** The hero started move `key` (atk1, A, back, …). */
export function recordUse(key: string): void { tally.uses[key] = (tally.uses[key] || 0) + 1; }
/** The hero's move `key` took `hp` off a monster by `way` (in the 修炼场 the damage stats count it too, BACKLOG 42). */
/** `terms`: a direct hit's formula terms (the 修炼场 averages them, BACKLOG 72). */
/** `row`: where it is counted when that is not `key`: a 解放's hits (`觉醒技.unleash`), in the 修炼场 (BACKLOG 121) and in stats().moves (BACKLOG 244). */
export function recordDmg(key: string, hp: number, way: Exclude<Way, 'cost'> = 'direct', terms?: DmgTerms, row = key): void {
  tally.dmg[row] = (tally.dmg[row] || 0) + hp; tally.ways[way] += hp; dojoHit(row, hp, way, terms);
  if (rageTier()) branchTally.rageDmg += hp;
  if (byPast(key)) branchTally.echoDmg += hp; // 奇术师 (BACKLOG 254)
  if (byMachine(key)) branchTally.machineDmg += hp; // 发条师 (BACKLOG 208)
  if (way === 'direct' && terms) { const d = tally.direct, r = termRow(terms); d.hits++; if (terms.crit > 1) d.crits++; for (const k of TERM_KEYS) d.sum[k] += r[k]; }
}
/** `hp` of what blow `key` has just taken came off the shield (还礼, BACKLOG 316): that much of it is counted under 还礼, and is no blow of its own. */
export function recordGift(key: string, hp: number): void { branchTally.giftDmg += hp; tally.dmg[key] = (tally.dmg[key] || 0) - hp; tally.dmg.gift = (tally.dmg.gift || 0) + hp; dojoMoved(key, 'gift', hp); }
/** A 背刺 has landed (BACKLOG 287): the HP it took. */
export function recordBack(hp: number): void { branchTally.backHits++; branchTally.backDmg += hp; }
/** A 神器 set's or 史诗's effect (BACKLOG 128, stats().gear): hits landed and the HP they took, under its name. */
export interface GearStats { n: number; dmg: number }
/** 跟出来的伤害 (logic/extraHit.ts): one hit of set or 史诗 `name` (its damage itself goes through recordDmg under that name). */
/** Each one also lights its cell of the HUD's gear row (BACKLOG 141, logic/gearHud.ts). */
export function recordGear(name: string, hp: number): void { const g = (tally.gear[name] ??= { n: 0, dmg: 0 }); g.n++; g.dmg += hp; gearWentOff(name); }
/** BACKLOG 140 (SPEC M5 验收 e2e): a 史诗's effect that is no extra hit went off (千刃's split, 饿狼's catch), under its name. */
export function recordEpicFx(name: string): void { recordGear(name, 0); }
/** BACKLOG 140: set `id`'s `n`-piece effect went off, under `{set name}（n 件）` (stats().gear, no HP). */
export function recordSetFx(id: string, n: number): void { const s = W.D.sets[id]; if (s) recordGear(`${s.name}（${n} 件）`, 0); }
/** 格挡 (BACKLOG 112): 完美格挡 (a hit in the first window) and hits blocked from in front while held. */
export interface GuardStats { perfect: number; held: number }
/** A 完美格挡 (`perfect`) or a held block. */
export function recordGuard(perfect: boolean): void { tally.guard[perfect ? 'perfect' : 'held']++; }
/** BACKLOG 117 (SPEC M4 17.): the chains of 2 hits or more that ended (the combo counter ran out) and their hits summed. */
export interface ComboStats { n: number; len: number }
/** A chain of `hits` hero hits ended (flow.update, when the combo counter runs out); single hits are not a chain. */
export function recordComboEnd(hits: number): void { if (hits >= 2) { tally.combos.n++; tally.combos.len += hits; } }
/** The ended chains plus the one going on now (when it has 2 hits or more). */
function combosNow(): ComboStats { const c = { ...tally.combos }; if (game.combo >= 2) { c.n++; c.len += game.combo; } return c; }

/** The hero dodged a monster hit (BACKLOG 69). */
export function recordDodge(): void { tally.dodged++; }
/** The hero paid `hp` of their own for a skill (代价, BACKLOG 68): not damage dealt, only `ways.cost`. */
export function recordCost(hp: number): void { tally.ways.cost += hp; dojoCost(hp); }
/** A heavy hit interrupted a wind-up (any boss, elite or boss-size post; only the 修炼场 counts these, BACKLOG 42). */
export function recordBreak(): void { dojoBreak(); }
export function recordDeath(): void { trip.deaths++; }
/** EXP gained from a kill or a first clear (BACKLOG 61). */
export function recordExp(src: 'kill' | 'first', n: number): void { if (src === 'kill') trip.expKill += n; else trip.expFirst += n; }
/** The hero went up a level (BACKLOG 61). */
export function recordLvUp(): void { trip.lvAt.push(Math.round(game.stats.t * 100) / 100); }
/** A heavy hit interrupted a boss wind-up (BACKLOG 16). */
export function recordInterrupt(name = ''): void { trip.bossInterrupts++; if (name) trip.broke[name] = (trip.broke[name] ?? 0) + 1; }
/** An equipment item of `tier` dropped. */
/** An equipment drop, counted by item level and grade: "Lv5 高级" (BACKLOG 65). */
/** SPEC M5 4. (stats().epics): 史诗 dropped this run, and how many of them the 保底 gave; `boss`: pieces the last boss dropped (BACKLOG 140). */
export interface EpicStats { drops: number; pity: number; boss: number }
/** A 史诗 dropped (`pity`: the 保底 gave it). */
export function recordEpic(pity: boolean): void { tally.epics.drops++; if (pity) tally.epics.pity++; }
/** A boss dropped `n` pieces of equipment. */
export function recordBossLoot(n: number): void { tally.epics.boss = n; }
/** This run's 史诗 so far. */
export const epicTally = (): EpicStats => ({ ...tally.epics });
export function recordDrop(lv: number, tier: number): void { const k = `Lv${lv} ${tierName(tier) || tier}`; tally.drops[k] = (tally.drops[k] || 0) + 1; }

/** `name`: the move's or skill's name (a branch key: the current branch's skill, BACKLOG 46). */
export interface MoveStats { name: string; uses: number; dmg: number; share: number }
export interface RunStats {
  seed: number;
  /** Seconds of play in the room (stops when the room is cleared). */
  time: number;
  dmgTaken: number;
  /** BACKLOG 146 (SPEC M5.5 2.): HP enemies took off this run (the same number as dmgTaken: the hero's own costs and what 鲜血链接 moved are not in it); the lowest HP / max HP this run (0–1). */
  hurt: number; lowHp: number;
  deaths: number; maxCombo: number; bossInterrupts: number; broke: Record<string, number>;
  /** Hero falls (陨落) since leaving 落星镇 (再来 keeps them): the same count as deaths, under the setting's name. */
  falls: number;
  /** Things forgotten at those falls (text.forgotten), in order. */
  forgot: string[];
  /** Equipment ids picked up since leaving 落星镇, in order (`game.loot` is this attempt only). */
  tripLoot: number[];
  /** People lit back up (点亮) or freed since leaving 落星镇, and who (people.json ids, in order). */
  lit: number; litWho: string[];
  /** Hero damage dealt (HP actually removed from monsters). */
  dmgDealt: number;
  /** Per move key: times used, damage dealt and its share of all damage (0–1). */
  moves: Record<string, MoveStats>;
  /** Equipment drops counted by item level and grade ("Lv5 高级"). */
  drops: Record<string, number>;
  gold: number;
  /** Jumps taken by the hero. */
  jumps: number;
  /** Per boss move `bossId.moveKey`: wind-ups started, hits on the hero, interrupts. */
  bossMoves: Record<string, BossMoveStats>;
  /** Longest time (s) the hero could not act because of a scene (the star core); hit-stun, knock-downs and getting up do not count. */
  maxLock: number;
  /** Branch counters (BACKLOG 46). */
  branch: BranchStats;
  /** BACKLOG 61 (since leaving 落星镇): the level on leaving and now; EXP from kills and from the first clear; levels gained and the run time of each. */
  lv: { start: number; now: number }; expGain: { kill: number; first: number }; lvUps: number; lvAt: number[];
  /** BACKLOG 85 (since leaving 落星镇): the skills learned, in order. */
  learned: Learned[];
  /** BACKLOG 68: HP by way; direct + dot + pct + transfer = dmgDealt, `cost` is the hero's own HP paid. */
  ways: WayStats;
  /** Monster hits the hero dodged (BACKLOG 69). */
  dodged: number;
  /** 格挡 (BACKLOG 112): 完美格挡 and held blocks. */
  guard: GuardStats;
  /** BACKLOG 73: the hero's direct hits and the sums of their formula terms (the balance report averages them). */
  direct: DirectStats;
  /** BACKLOG 128: each set's or 史诗's effect, by its name: hits and damage (跟出来的伤害; the moves table has them too). */
  gear: Record<string, GearStats>;
  /** SPEC M5 4.: 史诗 dropped this run, `pity` of them from the 保底. */
  epics: EpicStats;
  /** BACKLOG 117: chains of 2 hits or more (ended ones and the one going on) and their mean length (0 with none). */
  combos: ComboStats; comboAvg: number;
  /** SPEC M6 (BACKLOG 165): 你的影子's moves; {} when it was not fought. */
  /** `broke`: wind-ups interrupted; `lamps` (夜潮 only, BACKLOG 166): whose lamps stopped one, in order. */
  shadow: Record<string, { starts: number; hits: number; echoHits: number; broke: number; lamps?: string[] }>;
}

/** 你的影子's moves this run (BACKLOG 165), by move: wind-ups started, hits on the hero, hits by its 慢半拍, interrupts, the lamps spent on its 夜潮 (BACKLOG 166). */
function shadowMoves(): RunStats['shadow'] {
  const out: RunStats['shadow'] = {}, at = (bid: string, k: string) => (out[k] ??= { starts: 0, hits: 0, echoHits: 0, broke: 0, ...(W.D.bosses[bid].attacks[k]?.timed ? { lamps: [...tally.lamps] } : {}) });
  for (const [tag, m] of Object.entries(tally.boss)) {
    const [bid, k, echo] = tag.split('.'); if (!W.D.bosses[bid]?.copies) continue;
    const s = at(bid, k); if (echo) s.echoHits += m.hits; else { s.starts += m.starts; s.hits += m.hits; s.broke += m.interrupts; }
  }
  return out;
}

export function runStats(): RunStats {
  const total = Object.values(tally.dmg).reduce((a, b) => a + b, 0), moves: Record<string, MoveStats> = {};
  for (const k of new Set([...Object.keys(tally.uses), ...Object.keys(tally.dmg)])) {
    const dmg = tally.dmg[k] || 0;
    moves[k] = { name: moveName(k), uses: tally.uses[k] || 0, dmg, share: total ? dmg / total : 0 };
  }
  const s = game.stats, combos = combosNow();
  return { combos, comboAvg: combos.n ? combos.len / combos.n : 0, seed: tally.seed, time: s.t, dmgTaken: s.dmgTaken, hurt: s.dmgTaken, lowHp: s.low, deaths: trip.deaths, falls: trip.deaths, forgot: trip.forgot.map((i) => TXT.forgotten[i] ?? ''), tripLoot: [...trip.loot], lit: trip.litWho.length, litWho: [...trip.litWho], maxCombo: s.maxCombo, bossInterrupts: trip.bossInterrupts, broke: { ...trip.broke }, dmgDealt: total, moves, drops: { ...tally.drops }, gold: s.gold, jumps: tally.jumps, maxLock: tally.maxLock, branch: { ...branchTally, weapons: { ...branchTally.weapons }, possess: { ...branchTally.possess }, formT: { ...branchTally.formT }, reacts: { ...branchTally.reacts }, spirits: branchTally.fightT ? branchTally.spiritT / branchTally.fightT : 0, held: branchTally.fightT ? branchTally.heldT / branchTally.fightT : 0, draws: { ...branchTally.draws } },
    lv: { start: trip.lv0, now: save.lv }, expGain: { kill: trip.expKill, first: trip.expFirst }, lvUps: trip.lvAt.length, lvAt: [...trip.lvAt], learned: trip.learned.map((l) => ({ ...l })), ways: { ...tally.ways }, dodged: tally.dodged, guard: { ...tally.guard }, gear: Object.fromEntries(Object.entries(tally.gear).map(([k, v]) => [k, { ...v }])), epics: { ...tally.epics }, direct: { ...tally.direct, sum: { ...tally.direct.sum } },
    shadow: shadowMoves(), bossMoves: Object.fromEntries(Object.entries(tally.boss).map(([k, v]) => [k, { ...v }])) };
}
