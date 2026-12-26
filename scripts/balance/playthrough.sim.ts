// BACKLOG 15 / 38 / 53 / 98: simulates first playthroughs headless with the real game loop and prints the balance table.
// The player is described in playthrough.ts. Targets (SPEC "M3.5 验收·平衡", "M3.6 验收·平衡"): a single clear averages
// ≤ 230 s per dungeon; falls roughly rise, 黄铜大厅 ≤ 1.0; estimated first playthrough (dungeon time incl. falls × 1.3 +
// 1 min per dungeon + 8 min + 3 min 训练场) within 30–60 min; level 20.0–21 after 黄铜大厅 (a level more for each fall in it); the base skills used before 拜师.
// With a branch, SPEC M3.6's "三派玩法明显不同" is checked on the replays of 发条矿场 and 黄铜大厅 after 拜师; with
// `--branch all` also the cross-branch checks (top three damage sources differ pairwise; slowest branch ≤ 1.3 × the fastest there).
// BACKLOG 120 (SPEC M4 验收·平衡): chapter 2 through 星阶 and 观星台, every line of it asserted (checkCh2, checkAwake, crossCh2).
// BACKLOG 139 (SPEC M5 验收·平衡): the M5 lines on top (playthroughM5.ts: 史诗 by 观星台, 完美格挡, 剑域 opens).
// BACKLOG 170 (SPEC M6 验收·平衡): 天洞 after chapter 2 and the whole main line's minutes (playthroughM6.ts).
// BACKLOG 157 (`--rogue`): chapter 2 once more with a 巡井 for each replay for a level (playthroughRogue.ts, printed only).
// BACKLOG 228 (SPEC M8 验收): `--cls gunner`: its own lines (playthroughM8.ts), next to the 剑士's three branches (`--alone` leaves those out).
// Run: npm run balance -- playthrough [--branch blood|rune|saint|all] [--cls gunner] [--seeds 1,2,3] [--rogue] (default seeds 1–20; BOT=fast for the old auto-fighter; ROWS=1 for every row)
import fs from 'node:fs';
import path from 'node:path';
import { deserialize, serialize } from 'node:v8';
import { expect, it } from 'vitest';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { save, W } from '../../src/logic/state';
import { nextWave, resetRun } from '../../src/logic/flow';
import { isBranchId, setBranch } from '../../src/logic/branch';
import { CH1, CH2, LAKE_AFTER, LAKE_MIN, loadSave, playthrough, REPLAY, rogueChapter2, TOWN_MIN, type Playthrough, type Row, fellOut } from './playthrough';
import { rogueRouteChecks, rogueTable } from './playthroughRogue';
import { lakeData } from '../../src/logic/lake';
import { bossFights, hurtTable, moveShares } from './bossFights';
import { checkM5, m5Table } from './playthroughM5';
import { estimate3, m6Checks, m6Table } from './playthroughM6';
import { m8Checks } from './playthroughM8';
import { classOf } from '../../src/logic/classes';
import { BRANCHES, CLS } from '../cls';

const E = process.env;
const seeds = (E.SEEDS || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number);
/** The chapter 1 checks (M3.5, M3.6) run over chapter 1's dungeons; chapter 2 has its own (BACKLOG 117). */
const nD = CH1.length;
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const avgOf = (xs: Row[], f: (r: Row) => number): number => mean(xs.map(f));
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

function branches(): (BranchId | null)[] {
  const b = E.BRANCH;
  if (!b) return [null];
  if (b === 'all') return BRANCHES.length ? [...BRANCHES] : [null]; // a class with no branch made yet (BACKLOG 201) plays without a master
  if (!isBranchId(b) || !BRANCHES.includes(b)) throw new Error(`--branch ${b}: ${BRANCHES.join(' / ')} / all`);
  return [b];
}

/** Damage by move name over rows, highest first. */
function sources(rows: Row[]): [string, number][] {
  const by: Record<string, number> = {};
  for (const r of rows) for (const m of Object.values(r.moves)) by[m.name] = (by[m.name] || 0) + m.dmg;
  return Object.entries(by).sort((a, b) => b[1] - a[1]);
}

/** `grind`: the replays for entry levels (BACKLOG 61); `pickGrind`: 黄铜大厅 again for the 拜师 level, `pickLv` per seed (BACKLOG 98). */
interface Result { branch: BranchId | null; all: Row[]; replays: Row[]; grind: Row[]; pickGrind: Row[]; pickLv: number[];
  /** BACKLOG 117: chapter 2's first clears, its entry-level replays, the replays before the 镜湖, the level there (per seed), the replay after it. */
  rows2: Row[]; grind2: Row[]; lakeGrind: Row[]; lakeLv: number[]; after: Row[];
  /** 天洞 (BACKLOG 228). */
  rows3: Row[] }

function firstTable(res: Result): void {
  const { branch, all } = res, label = branch ? DEFAULT_DATA.branches[branch].name : '不转职';
  if (E.ROWS) {
    console.log('| 种子 | 地下城 | 进入次数 | 陨落（第几间） | 用时含陨落(秒) | 通关那次(秒) | 首领房 | 受到伤害 | 打断 | 最大生命 | 金币 | 穿着 |');
    console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
    for (const r of all) console.log(`| ${r.seed} | ${r.dungeon} | ${r.attempts} | ${r.falls}${r.falls ? ` (${r.fallRooms.map((x) => x + 1).join(',')})` : ''} | ${r.time.toFixed(0)} | ${r.clearTime.toFixed(0)} | ${r.bossTime.toFixed(0)} | ${r.dmgTaken} | ${r.interrupts} | ${r.maxHp} | ${r.gold} | ${r.gear} |`);
  }
  console.log(`\n${label}（首通）：${seeds.length} 个种子，${E.BOT === 'fast' ? '快速机器人' : '走位机器人'}，不保血`);
  console.log('| 地下城 | 单次通关用时(秒) | 含陨落用时(秒) | 陨落 | 陨落在第 1/2/3 间 | 受到伤害 | 首领房(秒) | 打断首领 | 没通关的种子 | 进之前因等级重打 | 首通后等级 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|');
  for (let d = 0; d < nD; d++) {
    const rs = all.filter((r) => r.d === d), won = rs.filter((r) => r.ok);
    if (!rs.length) continue;
    const f = (xs: Row[], g: (r: Row) => number) => avgOf(xs, g).toFixed(1);
    const fr = [0, 1, 2].map((k) => rs.reduce((a, r) => a + r.fallRooms.filter((x) => x === k).length, 0)).join(' / ');
    console.log(`| ${DEFAULT_DATA.dungeons[d].name} | ${f(won, (r) => r.clearTime)} | ${f(rs, (r) => r.time)} | ${f(rs, (r) => r.falls)} | ${fr} | ${f(rs, (r) => r.dmgTaken)} | ${f(won, (r) => r.bossTime)} | ${f(won, (r) => r.interrupts)} | ${rs.length - won.length} | ${f(rs, (r) => r.lvReplays)}（最多 ${Math.max(...rs.map((r) => r.lvReplays))}） | ${avgOf(won, (r) => r.lv).toFixed(2)} |`);
  }
}

const WAY_NAMES: [keyof Row['ways'], string][] = [['direct', '直接伤害'], ['dot', '持续掉血'], ['pct', '百分比掉血'], ['transfer', '转嫁'], ['cost', '代价（自己付的）']];
const TERM_NAMES: [keyof Row['direct']['sum'], string][] = [['mult', '倍率'], ['atk', '攻击'], ['main', '主属性加成'], ['crit', '暴击（不暴击算 1）'], ['up', '1 + 增伤'], ['def', '防御系数']];

/** BACKLOG 73 (SPEC M3.5 15.): levels before and after each first clear, replays, seconds per level, worn gear, damage make-up. */
function growthTable(res: Result): void {
  const { branch, all, grind } = res, label = branch ? DEFAULT_DATA.branches[branch].name : '不转职';
  console.log(`\n${label}（M3.5 养成，首通）：`);
  console.log('| 地下城 | 进入等级 | 重打前等级 | 首通前等级 | 首通后等级（最低–最高） | 因等级重打（最多） | 升一级平均秒数 | 装备平均档位 | 平均品级 | 武器强化 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|');
  for (let d = 0; d < nD; d++) {
    const rs = all.filter((r) => r.d === d && r.ok); if (!rs.length) continue;
    const lvs = rs.map((r) => r.lv), secs = mean(rs.map((r) => (r.pre.time + r.time) / Math.max(1e-9, r.lv - r.pre.lv)));
    const f = (g: (r: Row) => number, k = 2) => avgOf(rs, g).toFixed(k);
    console.log(`| ${DEFAULT_DATA.dungeons[d].name} | ${DEFAULT_DATA.dungeons[d].lv} | ${f((r) => r.pre.lv)} | ${f((r) => r.lv0)} | ${f((r) => r.lv)}（${Math.min(...lvs).toFixed(2)}–${Math.max(...lvs).toFixed(2)}） | ${f((r) => r.lvReplays, 1)}（${Math.max(...rs.map((r) => r.lvReplays))}） | ${secs.toFixed(0)} | ${f((r) => r.gearLv, 1)} | ${f((r) => r.gearTier)} | +${f((r) => r.enh, 1)} |`);
  }
  const rows = [...all, ...grind], tot = (k: keyof Row['ways']) => rows.reduce((a, r) => a + r.ways[k], 0), dealt = rows.reduce((a, r) => a + r.dmgDealt, 0);
  console.log(`掉血方式（首通和重打合计，占造成的伤害）：${WAY_NAMES.map(([k, n]) => `${n} ${pct(tot(k) / dealt)}`).join('，')}`);
  const hits = rows.reduce((a, r) => a + r.direct.hits, 0), crits = rows.reduce((a, r) => a + r.direct.crits, 0);
  console.log(`直接伤害每一项的平均值（${hits} 下，暴击 ${pct(crits / hits)}）：${TERM_NAMES.map(([k, n]) => `${n} ${(rows.reduce((a, r) => a + r.direct.sum[k], 0) / hits).toFixed(3)}`).join('，')}`);
}

/** SPEC "M3.5 验收·平衡": replays for levels, the level after 黄铜大厅, the margin after each first clear. */
function checkGrowth(res: Result): void {
  const { all, branch } = res, tag = branch ? DEFAULT_DATA.branches[branch].name + ' ' : '', last = nD - 1;
  for (const [i, s] of seeds.entries()) {
    const rs = all.filter((r) => r.seed === s);
    for (const r of rs) expect.soft(r.lvReplays, `${tag}seed ${s} ${r.dungeon}: at most 1 replay for its entry level`).toBeLessThanOrEqual(1);
    // SPEC M3.6 验收·平衡: every seed is at level 20.0 to 21 after the first clear of 黄铜大厅, a level more for each fall in it
    // (the rooms played again give EXP, BACKLOG 232); 拜师 the same
    const hall = rs.find((r) => r.d === last), end = hall?.lv ?? NaN, top = 21 + (hall?.falls ?? 0), pick = res.pickLv[i];
    expect.soft(end, `${tag}seed ${s}: level after 黄铜大厅 ≥ 20`).toBeGreaterThanOrEqual(20);
    expect.soft(end, `${tag}seed ${s}: level after 黄铜大厅 ≤ ${top}`).toBeLessThanOrEqual(top);
    if (branch) { expect.soft(pick, `${tag}seed ${s}: 拜师 at level ≥ 20`).toBeGreaterThanOrEqual(20); expect.soft(pick, `${tag}seed ${s}: 拜师 at level ≤ ${top}`).toBeLessThanOrEqual(top); }
  }
  const reps = mean(seeds.map((s) => all.filter((r) => r.seed === s).reduce((a, r) => a + r.lvReplays, 0)));
  const ends = all.filter((r) => r.d === last).map((r) => r.lv);
  console.log(`${tag}因等级重打整章平均 ${reps.toFixed(2)} 次；打完黄铜大厅平均 ${mean(ends).toFixed(2)} 级（${Math.min(...ends).toFixed(2)}–${Math.max(...ends).toFixed(2)}）`);
  expect.soft(mean(ends), `${tag}level after 黄铜大厅 ≤ 20.8 on average`).toBeLessThanOrEqual(20.8);
  expect.soft(reps, `${tag}replays for levels ≤ 2 per playthrough on average`).toBeLessThanOrEqual(2);
  // every first clear (but the one before the planned replay) leaves the next dungeon's entry level ≥ 0.1 behind
  for (let d = 0; d < last; d++) {
    const nx = DEFAULT_DATA.dungeons[d + 1], after = all.filter((r) => r.d === d && r.ok).map((r) => r.lv - nx.lv);
    const planned = mean(all.filter((r) => r.d === d + 1).map((r) => r.lvReplays)) >= 0.5;
    console.log(`${tag}${DEFAULT_DATA.dungeons[d].name} 首通后离 ${nx.name}（${nx.lv} 级）：平均 ${mean(after).toFixed(2)}，最少 ${Math.min(...after).toFixed(2)}${planned ? '（要重打的那一座）' : ''}`);
    if (!planned) expect.soft(mean(after), `${tag}${DEFAULT_DATA.dungeons[d].name}: ≥ 0.1 level of margin over ${nx.name}'s entry level`).toBeGreaterThanOrEqual(0.1);
  }
}

/** Estimated first playthrough per seed (minutes). */
function estimates(res: Result): number[] {
  const extra = nD + 8 + 3; // the 训练场 counts 3 minutes (SPEC M3.6; every playthrough passes it now)
  // replays for entry levels count too (BACKLOG 61), and 黄铜大厅 again for the 拜师 level (BACKLOG 98): their dungeon time and a minute in 落星镇 each
  return seeds.map((s) => { const g = [...res.grind, ...res.pickGrind].filter((r) => r.seed === s); return [...res.all.filter((r) => r.seed === s), ...g].reduce((a, r) => a + r.time, 0) * 1.3 / 60 + extra + g.length; });
}

function checkFirst(res: Result): void {
  const { all, branch } = res, tag = branch ? DEFAULT_DATA.branches[branch].name + ' ' : '';
  const inside = seeds.map((s) => all.filter((r) => r.seed === s).reduce((a, r) => a + r.time, 0) / 60), est = estimates(res);
  console.log(`地下城里合计平均 ${mean(inside).toFixed(1)} 分钟；估算首通（× 1.3 + 每座 1 分钟 + 8 分钟 + 训练场 3 分钟）平均 ${mean(est).toFixed(1)} 分钟（最短 ${Math.min(...est).toFixed(1)}，最长 ${Math.max(...est).toFixed(1)}）`);
  // BACKLOG 39: the SPEC targets are checked, not only printed
  const per = (d: number) => all.filter((r) => r.d === d);
  for (let d = 0; d < nD; d++) {
    const rs = per(d), won = rs.filter((r) => r.ok), name = tag + DEFAULT_DATA.dungeons[d].name;
    expect.soft(won.length, `${name}: every seed clears it`).toBe(seeds.length);
    expect.soft(avgOf(won, (r) => r.clearTime), `${name}: single clear ≤ 230 s`).toBeLessThanOrEqual(230);
    expect.soft(Math.max(...rs.map((r) => r.lvReplays)), `${name}: its entry level is reached by replays (BACKLOG 61)`).toBeLessThan(6);
  }
  const falls = (d: number) => avgOf(per(d), (r) => r.falls);
  expect.soft(falls(nD - 1), tag + '黄铜大厅: falls ≤ 1.0').toBeLessThanOrEqual(1);
  expect.soft(falls(nD - 1), tag + 'falls roughly rise: the last dungeon not easier than the first').toBeGreaterThanOrEqual(falls(0));
  expect.soft(mean(est), tag + 'estimated first playthrough ≥ 30 min').toBeGreaterThanOrEqual(30);
  expect.soft(mean(est), tag + 'estimated first playthrough ≤ 60 min').toBeLessThanOrEqual(60);
}

/** The six base skills (SPEC M3.6: two per branch, learned by level or star core before 拜师). */
const CH1_BOSSES = CH1.map((i) => DEFAULT_DATA.dungeons[i].boss);
const BASE = Object.keys(DEFAULT_DATA.skills).filter((k) => { const f = DEFAULT_DATA.skills[k].from; return DEFAULT_DATA.skills[k].cls === CLS && DEFAULT_DATA.skills[k].school !== 'common' && ('level' in f || ('core' in f && CH1_BOSSES.includes(f.core))); });
/** The base skills learned by a level (cleave, iceCircle, draw) or a star core before 黄铜大厅 (drain, fireCircle): each seed uses them (SPEC M3.6 验收·平衡). */
const BASE_USED = BASE.filter((k) => { const f = DEFAULT_DATA.skills[k].from; return 'level' in f || ('core' in f && DEFAULT_DATA.dungeons.findIndex((d) => d.boss === f.core) < nD - 1); });
const preRows = (res: Result, s?: number): Row[] => [...res.all, ...res.grind, ...res.pickGrind].filter((r) => s === undefined || r.seed === s);

/** BACKLOG 98: each base skill's uses and damage before 拜师 (first clears and every replay before it). */
function baseTable(res: Result): void {
  const rows = preRows(res), dealt = rows.reduce((a, r) => a + r.dmgDealt, 0);
  console.log(`\n${res.branch ? DEFAULT_DATA.branches[res.branch].name : '不转职'}（拜师以前，每个种子平均）：`);
  console.log('| 基础技能 | 学会 | 次数 | 伤害 | 占全部伤害 | 用到的种子 |\n|---|---|---|---|---|---|');
  for (const k of BASE) {
    const S = DEFAULT_DATA.skills[k], uses = rows.reduce((a, r) => a + (r.moves[k]?.uses ?? 0), 0), dmg = rows.reduce((a, r) => a + (r.moves[k]?.dmg ?? 0), 0);
    const used = seeds.filter((s) => preRows(res, s).some((r) => (r.moves[k]?.uses ?? 0) > 0)).length;
    console.log(`| ${S.name} | ${JSON.stringify(S.from)} | ${(uses / seeds.length).toFixed(1)} | ${(dmg / seeds.length).toFixed(0)} | ${pct(dmg / dealt)} | ${used} / ${seeds.length} |`);
  }
  if (res.branch) {
    const lvs = res.pickLv.filter(Number.isFinite);
    console.log(`拜师时的等级：平均 ${mean(lvs).toFixed(2)}（${Math.min(...lvs).toFixed(2)}–${Math.max(...lvs).toFixed(2)}）；为拜师重打黄铜大厅 ${res.pickGrind.length} 次（${seeds.length} 个种子合计）`);
  }
}
function checkBase(res: Result): void {
  const tag = res.branch ? DEFAULT_DATA.branches[res.branch].name + ' ' : '';
  for (const s of seeds) for (const k of BASE_USED) expect.soft(preRows(res, s).reduce((a, r) => a + (r.moves[k]?.uses ?? 0), 0), `${tag}seed ${s}: ${DEFAULT_DATA.skills[k].name} used before 拜师`).toBeGreaterThan(0);
}

/** This branch's skills (two base skills and the signature skill: the 第二章 ones are not learned in play) as a share of all hero damage (SPEC M3.6 验收·平衡). */
const ownShare = (b: BranchId) => (r: Row): number => (r.dmgDealt ? Object.keys(DEFAULT_DATA.skills).filter((k) => DEFAULT_DATA.skills[k].school === b).reduce((a, k) => a + (r.moves[k]?.dmg ?? 0), 0) / r.dmgDealt : 0);
const possessN = (r: Row): number => r.branch.possess.ice + r.branch.possess.fire + r.branch.possess.plague;
const heldKinds = (r: Row): number => Object.values(r.branch.weapons).filter((t) => t > 0).length;

/** SPEC "M3.6 验收·平衡" for one branch, on the replays after 拜师 (BACKLOG 98: replaces M3's Q / W share, 血怒 time and 饮血 checks: the skills they counted are gone). */
function checkReplays(res: Result): void {
  const b = res.branch!, B = DEFAULT_DATA.branches[b], rp = res.replays, own = ownShare(b);
  console.log(`\n${B.name}（拜师以后再打一次）：`);
  console.log('| 地下城 | 用时(秒) | 单次通关(秒) | 陨落 | 本派技能伤害占比（最低） | 付的生命 / 最大生命 | 血怒里的伤害占比 | 暴走(秒) | 法阵 | 降灵 | 降灵增益(秒) | 换剑 | 握过的兵器 | 最高连斩 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const d of REPLAY) {
    const rs = rp.filter((r) => r.d === d), f = (g: (r: Row) => number, k = 1) => avgOf(rs, g).toFixed(k);
    console.log(`| ${DEFAULT_DATA.dungeons[d].name} | ${f((r) => r.time)} | ${f((r) => r.clearTime)} | ${f((r) => r.falls)} | ${pct(avgOf(rs, own))}（${pct(Math.min(...rs.map(own)))}） | ${f((r) => r.branch.hpSpent / r.maxHp, 2)} | ${pct(avgOf(rs, (r) => r.branch.rageDmg / Math.max(1, r.dmgDealt)))} | ${f((r) => r.branch.frenzyT)} | ${f((r) => r.branch.circles)} | ${f(possessN)} | ${f((r) => r.branch.possessT)} | ${f((r) => r.branch.swaps)} | ${f(heldKinds)} | ${f((r) => r.branch.maxChain)} |`);
  }
  const top = sources(rp), tot = top.reduce((a, x) => a + x[1], 0);
  console.log(`伤害来源：${top.slice(0, 6).map(([n, v]) => `${n} ${pct(v / tot)}`).join('，')}`);
  expect.soft(rp.length, `${B.name}: every seed picks and replays both dungeons`).toBe(seeds.length * REPLAY.length);
  // 血怒 over both replays together (BACKLOG 103, Q101 1.): the second 发条矿场 is short and spends little time below half HP
  if (b === 'blood') {
    const rage = rp.reduce((a, r) => a + r.branch.rageDmg, 0) / Math.max(1, rp.reduce((a, r) => a + r.dmgDealt, 0));
    console.log(`血怒里的伤害（两座合计）：${pct(rage)}`);
    expect.soft(rage, `${B.name}: damage in 血怒 ≥ 15% over both replays`).toBeGreaterThanOrEqual(0.15);
  }
  for (const d of REPLAY) {
    const rs = rp.filter((r) => r.d === d), name = `${B.name} ${DEFAULT_DATA.dungeons[d].name}`;
    if (CLS !== 'gunner') /* its own lines: playthroughM8.ts */ expect.soft(avgOf(rs, own), `${name}: this branch's skills ≥ 20% of the damage`).toBeGreaterThanOrEqual(0.2);
    if (b === 'blood') {
      expect.soft(avgOf(rs, (r) => r.branch.hpSpent / r.maxHp), `${name}: HP paid ≥ 1 × max HP`).toBeGreaterThanOrEqual(1);
    }
    if (b === 'rune') {
      expect.soft(avgOf(rs, (r) => r.branch.circles), `${name}: ≥ 8 circles`).toBeGreaterThanOrEqual(8);
      expect.soft(avgOf(rs, possessN), `${name}: ≥ 4 降灵`).toBeGreaterThanOrEqual(4);
    }
    if (b === 'saint') {
      expect.soft(avgOf(rs, (r) => r.branch.swaps), `${name}: ≥ 6 换剑`).toBeGreaterThanOrEqual(6);
      expect.soft(avgOf(rs, heldKinds), `${name}: ≥ 3 weapons held`).toBeGreaterThanOrEqual(3);
      expect.soft(avgOf(rs, (r) => r.branch.maxChain), `${name}: 连斩 ≥ 4`).toBeGreaterThanOrEqual(4);
    }
  }
}

function checkCross(rs: Result[]): void {
  const top3 = rs.map((r) => new Set(sources(r.replays).slice(0, 3).map((x) => x[0])));
  for (let i = 0; i < rs.length; i++) for (let j = i + 1; j < rs.length; j++) {
    const same = [...top3[i]].every((n) => top3[j].has(n)) && top3[i].size === top3[j].size;
    expect.soft(same, `top three damage sources of ${rs[i].branch} and ${rs[j].branch} differ`).toBe(false);
  }
  // the first clears are played before 拜师 now (SPEC M3.6), so the branches are compared on the replays after it
  console.log('\n三派对比（拜师以后再打那一次的单次通关平均秒数）：');
  for (const d of REPLAY) {
    const t = rs.map((r) => avgOf(r.replays.filter((x) => x.d === d && x.ok), (x) => x.clearTime));
    console.log(`${DEFAULT_DATA.dungeons[d].name}：${rs.map((r, i) => `${DEFAULT_DATA.branches[r.branch!].name} ${t[i].toFixed(1)}`).join('，')}；最慢 / 最快 ${(Math.max(...t) / Math.min(...t)).toFixed(2)}`);
    expect.soft(Math.max(...t) / Math.min(...t), `${DEFAULT_DATA.dungeons[d].name}: slowest branch ≤ 1.3 × the fastest`).toBeLessThanOrEqual(1.3);
  }
}

/** BACKLOG 117 / 120 (SPEC M4 17.): every chapter 2 run of a seed: first clears, entry-level replays, the replays before the 镜湖, the one after it. */
const ch2Rows = (res: Result, s?: number): Row[] => [...res.rows2, ...res.grind2, ...res.lakeGrind, ...res.after].filter((r) => s === undefined || r.seed === s);
/**
 * Estimated chapter 2 per seed (minutes), the M3.5 way (SPEC M3.5 验收·平衡): dungeon time incl. replays and falls × 1.3,
 * 1 minute per run, 落星镇 and the story 8 minutes, the 镜湖 3 minutes (SPEC M4 验收·平衡; BACKLOG 120).
 */
const estimate2 = (res: Result): number[] => seeds.map((s) => { const xs = ch2Rows(res, s); return xs.reduce((a, r) => a + r.time, 0) * 1.3 / 60 + xs.length + TOWN_MIN + LAKE_MIN; });
/** The level (+ share of the bar) after the last chapter 2 dungeon's first clear (观星台), per seed (NaN: not cleared). */
const LAST2 = CH2[CH2.length - 1];
const endLv = (res: Result): number[] => seeds.map((s) => res.rows2.find((r) => r.seed === s && r.d === LAST2 && r.ok)?.lv ?? NaN);
/** Damage dealt in 血怒 over every chapter 2 run (血刃). */
const rage2 = (res: Result): number => { const rows = ch2Rows(res); return rows.reduce((a, r) => a + r.branch.rageDmg, 0) / Math.max(1, rows.reduce((a, r) => a + r.dmgDealt, 0)); };
/** Chapter 2 bosses' wind-ups by move over every run of their dungeon (all seeds): share of all its wind-ups, with `freq`. */
function bossShares(res: Result, d: number): { move: string; share: number; freq: number; starts: number; hits: number; interrupts: number }[] {
  const bid = DEFAULT_DATA.dungeons[d].boss, atk = DEFAULT_DATA.bosses[bid].attacks, rows = ch2Rows(res).filter((r) => r.d === d);
  const tot = (k: string, f: 'starts' | 'hits' | 'interrupts'): number => rows.reduce((a, r) => a + (r.bossMoves[`${bid}.${k}`]?.[f] ?? 0), 0);
  const all = Object.keys(atk).reduce((a, k) => a + tot(k, 'starts'), 0);
  return Object.keys(atk).map((k) => ({ move: k, share: all ? tot(k, 'starts') / all : 0, freq: atk[k].freq, starts: tot(k, 'starts'), hits: tot(k, 'hits'), interrupts: tot(k, 'interrupts') }));
}

/** BACKLOG 117 / 120 (SPEC M4 17.): chapter 2: levels around each first clear, replays, times, falls, boss rooms, interrupts. */
function ch2Table(res: Result): void {
  const B = DEFAULT_DATA.branches[res.branch!];
  if (E.ROWS) {
    console.log(`\n${B.name}（第二章每一趟，照打的顺序）：\n| 种子 | 地下城 | 哪一趟 | 进入次数 | 陨落（第几间） | 用时含陨落(秒) | 之前等级 | 之后等级 |\n|---|---|---|---|---|---|---|---|`);
    const kind = (r: Row): string => (res.rows2.includes(r) ? '首通' : res.grind2.includes(r) ? '因等级重打' : res.lakeGrind.includes(r) ? '镜湖前重打' : '觉醒后再打');
    for (const s of seeds) for (const r of ch2Rows(res, s).sort((a, b) => a.lv0 - b.lv0)) console.log(`| ${s} | ${r.dungeon} | ${kind(r)} | ${r.attempts} | ${r.falls}${r.falls ? ` (${r.fallRooms.map((x) => x + 1).join(',')})` : ''} | ${r.time.toFixed(0)} | ${r.lv0.toFixed(2)} | ${r.lv.toFixed(2)} |`);
  }
  console.log(`\n${B.name}（第二章首通）：`);
  console.log('| 地下城 | 进入等级 | 重打前等级 | 首通前等级 | 首通后等级（最低–最高） | 因等级重打（最多） | 单次通关(秒) | 含陨落(秒) | 陨落 | 首领房 / 其中在打(秒) | 打断首领 | 没通关的种子 |');
  console.log('|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const d of CH2) {
    const rs = res.rows2.filter((r) => r.d === d), won = rs.filter((r) => r.ok); if (!rs.length) continue;
    const f = (xs: Row[], g: (r: Row) => number, k = 1) => avgOf(xs, g).toFixed(k), lvs = won.map((r) => r.lv);
    console.log(`| ${DEFAULT_DATA.dungeons[d].name} | ${DEFAULT_DATA.dungeons[d].lv} | ${f(rs, (r) => r.pre.lv, 2)} | ${f(rs, (r) => r.lv0, 2)} | ${f(won, (r) => r.lv, 2)}（${Math.min(...lvs).toFixed(2)}–${Math.max(...lvs).toFixed(2)}） | ${f(rs, (r) => r.lvReplays)}（${Math.max(...rs.map((r) => r.lvReplays))}） | ${f(won, (r) => r.clearTime)} | ${f(rs, (r) => r.time)} | ${f(rs, (r) => r.falls, 2)} | ${f(won, (r) => r.bossTime)} / ${f(won, (r) => r.fightTime)} | ${f(won, (r) => r.interrupts)} | ${rs.length - won.length} |`);
  }
  const lvs = res.lakeLv.filter(Number.isFinite), per = seeds.map((s) => res.grind2.filter((r) => r.seed === s).length + res.lakeGrind.filter((r) => r.seed === s).length);
  console.log(`镜湖：为 Lv${lakeData().lv} 重打${DEFAULT_DATA.dungeons[LAKE_AFTER].name} ${res.lakeGrind.length} 次（${seeds.length} 个种子合计，最多 ${Math.max(0, ...seeds.map((s) => res.lakeGrind.filter((r) => r.seed === s).length))}）；觉醒时等级平均 ${mean(lvs).toFixed(2)}（${Math.min(...lvs).toFixed(2)}–${Math.max(...lvs).toFixed(2)}）；第二章因等级重打（含镜湖前）平均 ${mean(per).toFixed(2)} 次`);
  const ends = endLv(res);
  console.log(`打完${DEFAULT_DATA.dungeons[LAST2].name}：平均 ${mean(ends).toFixed(2)} 级（${Math.min(...ends).toFixed(2)}–${Math.max(...ends).toFixed(2)}）`);
  if (res.branch === 'blood') console.log(`血刃第二章在血怒里打出的伤害：${pct(rage2(res))}`);
  const est = estimate2(res), inside = seeds.map((s) => ch2Rows(res, s).reduce((a, r) => a + r.time, 0) / 60);
  console.log(`第二章地下城里合计平均 ${mean(inside).toFixed(1)} 分钟、${(ch2Rows(res).length / seeds.length).toFixed(1)} 趟；估算第二章首通（× 1.3 + 每趟 1 分钟 + 落星镇和剧情 ${TOWN_MIN} 分钟 + 镜湖 ${LAKE_MIN} 分钟）平均 ${mean(est).toFixed(1)} 分钟（${Math.min(...est).toFixed(1)}–${Math.max(...est).toFixed(1)}）`);
  console.log('第二章各趟里首领每招的比例（这一派的机器人；只记录，门槛照 freq 的定义看走位机器人的首领房 20 场）：\n| 首领 | 招式 | 占前摇 | freq | 打中主角 | 被打断 |\n|---|---|---|---|---|---|');
  for (const d of CH2) for (const m of bossShares(res, d)) console.log(`| ${DEFAULT_DATA.bosses[DEFAULT_DATA.dungeons[d].boss].name} | ${m.move} | ${pct(m.share)} | ${pct(m.freq)} | ${m.hits} | ${m.interrupts} |`);
}

/** The seeds the chapter 2 checks look at: all but those that fell out (playthrough.ts fellOut), and how many of a branch may. */
const through = (res: Result): number[] => seeds.filter((s) => !fellOut(res.rows2.filter((r) => r.seed === s)));
const MISS = Math.floor(seeds.length / 20);
/** SPEC "M4 验收·平衡", every chapter 2 line but 觉醒前后 (BACKLOG 117 up to the 觉醒; 120 the rest of the chapter). */
function checkCh2(res: Result): void {
  const tag = DEFAULT_DATA.branches[res.branch!].name + ' ';
  for (const s of seeds) {
    for (const r of res.rows2.filter((x) => x.seed === s)) expect.soft(r.lvReplays, `${tag}seed ${s} ${r.dungeon}: at most 1 replay for its entry level`).toBeLessThanOrEqual(1);
    expect.soft(res.lakeGrind.filter((r) => r.seed === s).length, `${tag}seed ${s}: at most 1 replay for the 镜湖's level`).toBeLessThanOrEqual(1);
  }
  // BACKLOG 124 (SPEC M5 1c): the replays after 拜师 run on a copy of the save, so chapter 2 starts at the 拜师 level
  seeds.forEach((s, i) => { const r = res.rows2.find((x) => x.seed === s && x.d === CH2[0]); if (r) expect.soft(r.pre.lv, `${tag}seed ${s}: ${r.dungeon} starts at the 拜师 level`).toBeCloseTo(res.pickLv[i], 9); });
  const per = seeds.map((s) => res.grind2.filter((r) => r.seed === s).length + res.lakeGrind.filter((r) => r.seed === s).length);
  expect.soft(mean(per), `${tag}chapter 2 replays for levels ≤ 2.5 per playthrough on average`).toBeLessThanOrEqual(2.5);
  for (const d of CH2) {
    const rs = res.rows2.filter((r) => r.d === d), won = rs.filter((r) => r.ok), name = tag + DEFAULT_DATA.dungeons[d].name;
    const maxFalls = d > LAKE_AFTER ? 1.5 : 1; // 星阶, 观星台: ≤ 1.5 (SPEC M4 验收·平衡)
    expect.soft(rs.length - won.length, `${name}: at most ${MISS} seeds do not clear it`).toBeLessThanOrEqual(MISS);
    expect.soft(avgOf(won, (r) => r.clearTime), `${name}: first clear ≤ 300 s on average`).toBeLessThanOrEqual(300);
    expect.soft(avgOf(rs, (r) => r.falls), `${name}: falls ≤ ${maxFalls} on average`).toBeLessThanOrEqual(maxFalls);
  }
  const done = through(res), lost = seeds.filter((s) => !done.includes(s));
  if (lost.length) console.log(`${tag}第二章倒满 8 次、没打通的种子：${lost.join('、')}`);
  expect.soft(lost.length, `${tag}at most ${MISS} seeds do not finish chapter 2 (${lost.join(', ')})`).toBeLessThanOrEqual(MISS);
  res.lakeLv.forEach((lv, i) => done.includes(seeds[i]) && expect.soft(lv, `${tag}seed ${seeds[i]}: 觉醒 at Lv${lakeData().lv}`).toBeGreaterThanOrEqual(lakeData().lv));
  endLv(res).forEach((lv, i) => {
    if (!done.includes(seeds[i])) return;
    expect.soft(lv, `${tag}seed ${seeds[i]}: level after ${DEFAULT_DATA.dungeons[LAST2].name} ≥ 39`).toBeGreaterThanOrEqual(39);
    expect.soft(lv, `${tag}seed ${seeds[i]}: level after ${DEFAULT_DATA.dungeons[LAST2].name} ≤ 41`).toBeLessThanOrEqual(41);
  });
  const est = est2(res);
  if (CLS !== 'gunner') /* against the 剑士's: playthroughM8.ts */ expect.soft(est, `${tag}estimated chapter 2 ≥ 40 min`).toBeGreaterThanOrEqual(40);
  expect.soft(est, `${tag}estimated chapter 2 ≤ 90 min`).toBeLessThanOrEqual(90);
  if (res.branch === 'blood') expect.soft(rage2(res), `${tag}chapter 2 damage in 血怒 ≥ 15%`).toBeGreaterThanOrEqual(0.15);
}

/** The estimated minutes of chapter 2, over the seeds that finished it. */
const est2 = (res: Result): number => { const done = through(res); return mean(estimate2(res).filter((_, i) => done.includes(seeds[i]))); };
/** Skill uses (every key of `skills.json`) as a distribution over the rows. */
function useDist(rows: Row[], all = false): Record<string, number> {
  const by: Record<string, number> = {};
  for (const r of rows) for (const [k, m] of Object.entries(r.moves)) if ((all || DEFAULT_DATA.skills[k]) && m.uses) by[k] = (by[k] ?? 0) + m.uses;
  const tot = Object.values(by).reduce((a, b) => a + b, 0);
  return Object.fromEntries(Object.entries(by).map(([k, v]) => [k, v / Math.max(1, tot)]));
}
/** The skills used while the 觉醒 was on, as a distribution. */
function reactDist(rows: Row[]): Record<string, number> {
  const by: Record<string, number> = {}; for (const r of rows) for (const [k, n] of Object.entries(r.awake.reacts)) if (DEFAULT_DATA.skills[k] && k !== 'guard') by[k] = (by[k] ?? 0) + n;
  const tot = Object.values(by).reduce((a, b) => a + b, 0); return Object.fromEntries(Object.entries(by).map(([k, n]) => [k, n / Math.max(1, tot)]));
}
/** Damage by source, as a distribution. */
const dmgDist = (rows: Row[]): Record<string, number> => { const l = sources(rows), all = l.reduce((a, x) => a + x[1], 0); return Object.fromEntries(l.map(([k, d]) => [k, d / Math.max(1, all)])); };
/** Total variation distance between two distributions. */
const tvd = (p: Record<string, number>, q: Record<string, number>): number => [...new Set([...Object.keys(p), ...Object.keys(q)])].reduce((a, k) => a + Math.abs((p[k] ?? 0) - (q[k] ?? 0)), 0) / 2;
const comboAvg = (rows: Row[]): number => { const n = rows.reduce((a, r) => a + r.combos.n, 0); return n ? rows.reduce((a, r) => a + r.combos.len, 0) / n : 0; };
const awakeShare = (rows: Row[], b: BranchId): number => {
  const k = Object.keys(DEFAULT_DATA.skills).find((x) => DEFAULT_DATA.skills[x].school === b && DEFAULT_DATA.skills[x].awaken)!;
  return rows.reduce((a, r) => a + (r.moves[k]?.dmg ?? 0), 0) / Math.max(1, rows.reduce((a, r) => a + r.dmgDealt, 0));
};
const hitsPerSec = (rows: Row[]): number => rows.reduce((a, r) => a + r.direct.hits, 0) / rows.reduce((a, r) => a + r.time, 0);
/** How far the mean chain length moved with the 觉醒 (share of the one before). */
const chainMoved = (res: Result): number => { const c0 = comboAvg(beforeRows(res)), c1 = comboAvg(res.after); return Math.abs(c1 - c0) / c0; };
const beforeRows = (res: Result): Row[] => res.rows2.filter((r) => r.d === LAKE_AFTER);

/** BACKLOG 117: the dungeon before the 镜湖, first clear vs once more after the 觉醒: skill uses, chains, the 觉醒技's share, stats().awake. */
function awakeTable(res: Result): void {
  const b = res.branch!, pre = beforeRows(res), post = res.after, p = useDist(pre), q = useDist(post);
  console.log(`\n${DEFAULT_DATA.branches[b].name}（${DEFAULT_DATA.dungeons[LAKE_AFTER].name}：首通 vs 觉醒后再打一次）：`);
  console.log('| | 单次通关(秒) | 陨落 | 首领房(秒) | 平均连段长度 | 连段数 | 每秒直接命中 | 觉醒反应伤害占比 |\n|---|---|---|---|---|---|---|---|');
  for (const [n, rs] of [['首通', pre], ['觉醒后', post]] as const) console.log(`| ${n} | ${avgOf(rs.filter((r) => r.ok), (r) => r.clearTime).toFixed(1)} | ${avgOf(rs, (r) => r.falls).toFixed(2)} | ${avgOf(rs.filter((r) => r.ok), (r) => r.bossTime).toFixed(1)} | ${comboAvg(rs).toFixed(2)} | ${avgOf(rs, (r) => r.combos.n).toFixed(1)} | ${(rs.reduce((a, r) => a + r.direct.hits, 0) / rs.reduce((a, r) => a + r.time, 0)).toFixed(2)} | ${pct(awakeShare(rs, b))} |`);
  const ks = [...new Set([...Object.keys(p), ...Object.keys(q)])].sort((x, y) => (q[y] ?? 0) + (p[y] ?? 0) - (q[x] ?? 0) - (p[x] ?? 0));
  console.log(`技能使用分布（首通 → 觉醒后）：${ks.map((k) => `${DEFAULT_DATA.skills[k].name} ${pct(p[k] ?? 0)} → ${pct(q[k] ?? 0)}`).join('，')}；总变差距离 ${tvd(p, q).toFixed(3)}（连普攻和跳跃一起算 ${tvd(useDist(pre, true), useDist(post, true)).toFixed(3)}）`);
  const n = Math.max(1, post.length), aw = post.map((r) => r.awake), sum = (f: (a: Row['awake']) => number) => (aw.reduce((x, a) => x + f(a), 0) / n).toFixed(1);
  console.log(`stats().awake（觉醒后那一趟，每个种子平均）：开启 ${sum((a) => a.opens)}，解放 ${sum((a) => a.releases)}，状态里 ${sum((a) => a.time)} 秒，血光 ${sum((a) => a.lights)}，血星坠的环 ${sum((a) => a.rings)}，魂爆 ${sum((a) => a.bursts)}，亡灵版本 ${sum((a) => a.echoes)}，冲锋命中 ${sum((a) => a.riders)}，飞剑 ${sum((a) => a.swords)}，万剑 ${sum((a) => a.volley)}`);
  const top = sources(post), tot = top.reduce((a, x) => a + x[1], 0);
  console.log(`觉醒后伤害来源：${top.slice(0, 6).map(([nm, v]) => `${nm} ${pct(v / tot)}`).join('，')}`);
}
/** SPEC "M4 验收·平衡" 觉醒前后: TV distance ≥ 0.25, mean chain length ≥ 15 % apart, the reactions ≥ 15 % of the damage after. */
function checkAwake(res: Result): void {
  const b = res.branch!, tag = DEFAULT_DATA.branches[b].name + ' ', pre = beforeRows(res), post = res.after;
  // BACKLOG 122: 完美格挡 in that trip, recorded here (BACKLOG 139: the three-branch average ≥ 1, playthroughM5.ts)
  console.log(`${tag}觉醒后那一趟${DEFAULT_DATA.dungeons[LAKE_AFTER].name}的完美格挡：${post.map((r) => r.guard.perfect).join(' ')}（平均 ${mean(post.map((r) => r.guard.perfect)).toFixed(2)}，格挡住 ${mean(post.map((r) => r.guard.held)).toFixed(2)}）`);
  for (const s of through(res)) expect.soft(post.filter((r) => r.seed === s).length, `${tag}seed ${s} replays ${DEFAULT_DATA.dungeons[LAKE_AFTER].name} after the 觉醒`).toBe(1);
  // the 枪手's 觉醒 changes what each skill does, hardly which ones are used (in the state 发条师 uses them as before): so where the damage
  // comes from is compared, not how often each is pressed (BACKLOG 228)
  if (CLS === 'gunner') { const d = tvd(dmgDist(pre), dmgDist(post)); console.log(`${tag}觉醒前后伤害来源的总变差 ${d.toFixed(3)}（觉醒状态里的技能使用和平时比 ${tvd(useDist(pre), reactDist(post)).toFixed(3)}，只记录）`); expect.soft(d, `${tag}damage sources move ≥ 0.25 (total variation)`).toBeGreaterThanOrEqual(0.25); }
  else expect.soft(tvd(useDist(pre), useDist(post)), `${tag}skill use distribution moves ≥ 0.25 (total variation)`).toBeGreaterThanOrEqual(0.25);
  // the chain length swings from run to run (剑圣 36% and 10%): that or the direct hits a second, and the chain length for two branches (crossCh2; BACKLOG 232)
  const h0 = hitsPerSec(pre), h1 = hitsPerSec(post);
  expect.soft(Math.max(chainMoved(res), Math.abs(h1 - h0) / h0), `${tag}mean chain length or direct hits a second differ ≥ 15% (${comboAvg(pre).toFixed(2)} → ${comboAvg(post).toFixed(2)}, ${h0.toFixed(2)} → ${h1.toFixed(2)})`).toBeGreaterThanOrEqual(0.15);
  expect.soft(awakeShare(post, b), `${tag}the 觉醒 reactions ≥ 15% of the damage after`).toBeGreaterThanOrEqual(0.15);
  if (b === 'blood') { // SPEC M5 1b: 血刃's 残血 still shows in 血星 (血怒 seconds in the state, 血怒's share of the damage)
    const { inState, rageDmg } = residue(post);
    console.log(`${tag}觉醒后那一趟${DEFAULT_DATA.dungeons[LAKE_AFTER].name}：血星状态里处在血怒 ${pct(inState)}（${mean(post.map((r) => r.awake.starRageT)).toFixed(1)} / ${mean(post.map((r) => r.awake.time)).toFixed(1)} 秒），血怒里打出的伤害 ${pct(rageDmg)}`);
    // QUESTIONS Q141 4: the share of 血星 seconds spent in 血怒 is only printed (it swings 5–18 % with gold, drops and the bot's drain line)
    expect.soft(rageDmg, `${tag}damage in 血怒 ≥ 10% of that trip`).toBeGreaterThanOrEqual(0.1);
  }
}
/** SPEC M5 1b: over the trips `rows`, seconds of 血怒 in 血星 ÷ seconds in 血星, and damage dealt in 血怒 ÷ all damage dealt. */
const residue = (rows: Row[]): { inState: number; rageDmg: number } => ({
  inState: rows.reduce((a, r) => a + r.awake.starRageT, 0) / Math.max(1e-9, rows.reduce((a, r) => a + r.awake.time, 0)),
  rageDmg: rows.reduce((a, r) => a + r.branch.rageDmg, 0) / Math.max(1, rows.reduce((a, r) => a + r.dmgDealt, 0)),
});
/**
 * SPEC M4 验收·平衡 "每个新首领每招比例不低于 freq", measured the way `freq` is defined (schema: the share of all wind-ups
 * the walking bot sees; SPEC M2, BACKLOG 118/119): 20 boss-room fights of the walking bot (`npm run balance -- bosses`)
 * per chapter 2 boss. The first clears above are printed alongside: there the branch bots fight from afar and the bosses'
 * close moves come up less (QUESTIONS Q122).
 */
function checkBossFreq(): void {
  console.log('\n第二章首领每招比例（走位机器人，首领房 20 场，`npm run balance -- bosses` 的做法）：\n| 首领 | 招式 | 占前摇 | freq |\n|---|---|---|---|');
  for (const d of CH2) {
    const bid = DEFAULT_DATA.dungeons[d].boss;
    const fights = bossFights(bid, 20, { guard: false }), shares = moveShares(bid, fights), A = DEFAULT_DATA.bosses[bid].attacks, seen = (k: string): number => fights.filter((x) => (x.moves[k]?.starts ?? 0) > 0).length;
    // against the 枪手, who beats them quicker and shoots from outside the arm's length: a move with a `reach` or of the second phase
    // comes up at all in 20 fights (the 剑士 holds them to their freq), the latter together as often as they should (BACKLOG 228)
    if (CLS === 'gunner') { const late = shares.filter((m) => A[m.move].rage), sum = (f: (m: (typeof late)[0]) => number): number => late.reduce((a, m) => a + f(m), 0); if (late.length) expect.soft(sum((m) => m.share), `${bid}: the second phase's moves together ≥ their freq`).toBeGreaterThanOrEqual(sum((m) => m.freq)); }
    for (const m of shares) {
      console.log(`| ${DEFAULT_DATA.bosses[bid].name} | ${m.move} | ${pct(m.share)} | ${pct(m.freq)} |`);
      const at = A[m.move]; if (CLS === 'gunner' && (at.rage || at.reach !== undefined)) { const n = 1; console.log(`（${m.move}：20 场里 ${seen(m.move)} 场出现）`); expect.soft(seen(m.move), `${bid}.${m.move}: seen in ≥ ${n} of 20 fights`).toBeGreaterThanOrEqual(n); continue; }
      expect.soft(m.share, `${bid}.${m.move} ≥ freq ${m.freq} (walking bot, 20 boss-room fights)`).toBeGreaterThanOrEqual(m.freq);
    }
  }
}

/** Chapter 2 per branch: the dungeon minutes of every run; the slowest ≤ 1.3 × the fastest (SPEC M4 验收·平衡). */
function crossCh2(rs: Result[]): void {
  const t = rs.map((r) => mean(seeds.map((s) => ch2Rows(r, s).reduce((a, x) => a + x.time, 0) / 60)));
  console.log(`\n第二章地下城时间（分钟，全部趟数）：${rs.map((r, i) => `${DEFAULT_DATA.branches[r.branch!].name} ${t[i].toFixed(1)}`).join('，')}；最慢 / 最快 ${(Math.max(...t) / Math.min(...t)).toFixed(2)}`);
  if (rs.length === 3) {
    if (CLS !== 'gunner') expect.soft(mean(rs.map(est2)), 'estimated chapter 2 ≥ 43 min, three-branch average').toBeGreaterThanOrEqual(43);
    expect.soft(rs.filter((r) => chainMoved(r) >= 0.15).length, 'the 觉醒 moves the mean chain length ≥ 15% for two branches').toBeGreaterThanOrEqual(2);
    expect.soft(rs.reduce((a, r) => a + seeds.length - through(r).length, 0), 'at most 2 seeds of the three branches do not finish chapter 2').toBeLessThanOrEqual(2);
  }
  expect.soft(Math.max(...t) / Math.min(...t), 'chapter 2: slowest branch ≤ 1.3 × the fastest').toBeLessThanOrEqual(1.3);
}

const toResult = (branch: BranchId | null, runs: Playthrough[]): Result =>
  ({ branch, all: runs.flatMap((r) => r.rows), replays: runs.flatMap((r) => r.replays), grind: runs.flatMap((r) => r.grind), pickGrind: runs.flatMap((r) => r.pickGrind), pickLv: runs.map((r) => r.pickLv),
      rows2: runs.flatMap((r) => r.rows2), grind2: runs.flatMap((r) => r.grind2), lakeGrind: runs.flatMap((r) => r.lakeGrind), lakeLv: runs.map((r) => r.lakeLv), after: runs.flatMap((r) => r.after), rows3: runs.flatMap((r) => r.rows3) });
/** The estimated minutes of the whole main line, per seed. */
const mainMinutes = (branch: BranchId, runs: Playthrough[]): number[] => { const r = toResult(branch, runs), a = estimates(r), b = estimate2(r); return runs.map((p, i) => a[i] + b[i] + estimate3(p)); };

it('first playthrough table', () => {
  const rogue: { branch: BranchId; runs: Playthrough[] }[] = [], mains: typeof rogue = [];
  if (E.PART) { const b = branches()[0], run = playthrough(seeds[0], b); fs.writeFileSync(E.PART, serialize({ run, rogue: E.ROGUE && b ? rogueChapter2(seeds[0], run, b) : null, save: JSON.stringify(save) })); return; }
  /** One seed's playthrough: a part played already (balance.mjs, BACKLOG 228), or played now. */
  const part = (b: BranchId, s: number): { run: Playthrough; rogue: Playthrough; save: string } => deserialize(fs.readFileSync(path.join(E.PARTS!, `${b}-${s}`)));
  const results: Result[] = branches().map((branch) => {
    const runs = seeds.map((s) => (E.PARTS && branch ? part(branch, s).run : playthrough(s, branch)));
    if (branch) mains.push({ branch, runs });
    if (E.ROGUE && branch) rogue.push({ branch, runs: seeds.map((s, i) => (E.PARTS ? part(branch, s).rogue : rogueChapter2(s, runs[i], branch))) }); // BACKLOG 157: the 巡井 route
    return toResult(branch, runs);
  });
  // (the hardest blows are taken in what the last one played wears)
  if (E.PARTS && mains.length) { const b = mains[mains.length - 1].branch; W.D = clone(DEFAULT_DATA); loadSave(part(b, seeds[seeds.length - 1]).save); setBranch(null); resetRun(); nextWave(); }
  for (const r of results) { firstTable(r); growthTable(r); baseTable(r); if (r.branch) { checkReplays(r); ch2Table(r); awakeTable(r); } }
  hurtTable(results.map((r) => ({ branch: r.branch, rows: [...r.all, ...r.rows2, ...r.rows3] })));
  m5Table(results, seeds);
  if (rogue.length) { rogueTable(rogue, seeds); const bad = rogueRouteChecks(rogue, seeds); if (bad.length) console.log('\x1b[31m' + bad.join('\n') + '\x1b[0m'); expect.soft(bad).toEqual([]); } // BACKLOG 157, 158 (`--rogue`)
  for (const r of results) { checkFirst(r); checkGrowth(r); checkBase(r); if (r.branch) { checkCh2(r); checkAwake(r); } }
  if (results.length > 1) { checkCross(results); crossCh2(results); }
  if (CLS !== 'gunner') checkM5(results, seeds); // BACKLOG 139 (SPEC M8 holds the 枪手 to M4's and M6's lines)
  // BACKLOG 170: 天洞 and the whole main line (SPEC M6 验收·平衡)
  if (mains.length) { m6Table(mains, seeds, results.map((r) => estimates(r).map((x, i) => x + estimate2(r)[i]))); if (rogue.length) m6Table(rogue, seeds, null); const bad = [...m6Checks(mains, seeds, '重打路线'), ...m6Checks(rogue, seeds, '巡井路线')]; if (bad.length) console.log(bad.join('\n')); expect.soft(bad).toEqual([]); }
  // BACKLOG 228: the 枪手's own lines, and next to the 剑士 on the same seeds (balance.mjs has played them)
  if (CLS === 'gunner' && mains.length === BRANCHES.length) {
    const sword = classOf('swordsman').branches.filter((b) => E.PARTS && fs.existsSync(path.join(E.PARTS, `${b}-${seeds[0]}`))).map((b) => ({ branch: b, runs: seeds.map((s) => part(b, s).run) }));
    const bad = m8Checks(mains, sword, mainMinutes); if (bad.length) console.log(bad.join('\n')); expect.soft(bad).toEqual([]);
  }
  if (results.some((r) => r.branch)) checkBossFreq();
});
