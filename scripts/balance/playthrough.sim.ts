// BACKLOG 15 / 38 / 53 / 98: simulates first playthroughs headless with the real game loop and prints the balance table.
// The player is described in playthrough.ts. Targets (SPEC "M3.5 验收·平衡", "M3.6 验收·平衡"): a single clear averages
// ≤ 230 s per dungeon; falls roughly rise, 黄铜大厅 ≤ 1.0; estimated first playthrough (dungeon time incl. falls × 1.3 +
// 1 min per dungeon + 8 min + 3 min 训练场) within 30–60 min; level 20.0–21 after 黄铜大厅; the base skills used before 拜师.
// With a branch, SPEC M3.6's "三派玩法明显不同" is checked on the replays of 发条矿场 and 黄铜大厅 after 拜师; with
// `--branch all` also the cross-branch checks (top three damage sources differ pairwise; slowest branch ≤ 1.3 × the fastest there).
// Run: npm run balance -- playthrough [--branch blood|rune|saint|all] [--seeds 1,2,3] (default seeds 1–20; BOT=fast for the old auto-fighter; ROWS=1 for every row)
import { expect, it } from 'vitest';
import { BRANCH_IDS, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { isBranchId } from '../../src/logic/branch';
import { directDmg, monTerms } from '../../src/logic/damage';
import { playthrough, REPLAY, type Row } from './playthrough';

const E = process.env;
const seeds = (E.SEEDS || Array.from({ length: 20 }, (_, i) => i + 1).join(',')).split(',').map(Number);
const nD = DEFAULT_DATA.dungeons.length;
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const avgOf = (xs: Row[], f: (r: Row) => number): number => mean(xs.map(f));
const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

function branches(): (BranchId | null)[] {
  const b = E.BRANCH;
  if (!b) return [null];
  if (b === 'all') return [...BRANCH_IDS];
  if (!isBranchId(b)) throw new Error(`--branch ${b}: ${BRANCH_IDS.join(' / ')} / all`);
  return [b];
}

/** Damage by move name over rows, highest first. */
function sources(rows: Row[]): [string, number][] {
  const by: Record<string, number> = {};
  for (const r of rows) for (const m of Object.values(r.moves)) by[m.name] = (by[m.name] || 0) + m.dmg;
  return Object.entries(by).sort((a, b) => b[1] - a[1]);
}

/** `grind`: the replays for entry levels (BACKLOG 61); `pickGrind`: 黄铜大厅 again for the 拜师 level, `pickLv` per seed (BACKLOG 98). */
interface Result { branch: BranchId | null; all: Row[]; replays: Row[]; grind: Row[]; pickGrind: Row[]; pickLv: number[] }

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
  for (const s of seeds) {
    const rs = all.filter((r) => r.seed === s);
    for (const r of rs) expect.soft(r.lvReplays, `${tag}seed ${s} ${r.dungeon}: at most 1 replay for its entry level`).toBeLessThanOrEqual(1);
    // SPEC M3.6 验收·平衡: every seed is at level 20.0 to 21 after the first clear of 黄铜大厅 (was 19–21 in M3.5)
    const end = rs.find((r) => r.d === last)?.lv ?? NaN;
    expect.soft(end, `${tag}seed ${s}: level after 黄铜大厅 ≥ 20`).toBeGreaterThanOrEqual(20);
    expect.soft(end, `${tag}seed ${s}: level after 黄铜大厅 ≤ 21`).toBeLessThanOrEqual(21);
  }
  const reps = mean(seeds.map((s) => all.filter((r) => r.seed === s).reduce((a, r) => a + r.lvReplays, 0)));
  const ends = all.filter((r) => r.d === last).map((r) => r.lv);
  console.log(`${tag}因等级重打整章平均 ${reps.toFixed(2)} 次；打完黄铜大厅平均 ${mean(ends).toFixed(2)} 级（${Math.min(...ends).toFixed(2)}–${Math.max(...ends).toFixed(2)}）`);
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
const BASE = Object.keys(DEFAULT_DATA.skills).filter((k) => { const f = DEFAULT_DATA.skills[k].from; return DEFAULT_DATA.skills[k].school !== 'common' && ('level' in f || 'core' in f); });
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
  if (!res.branch) return;
  res.pickLv.forEach((lv, i) => {
    expect.soft(lv, `${tag}seed ${seeds[i]}: 拜师 at level ≥ 20`).toBeGreaterThanOrEqual(20);
    expect.soft(lv, `${tag}seed ${seeds[i]}: 拜师 at level ≤ 21`).toBeLessThanOrEqual(21);
  });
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
    expect.soft(avgOf(rs, own), `${name}: this branch's skills ≥ 20% of the damage`).toBeGreaterThanOrEqual(0.2);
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

/**
 * Each boss's hardest move taken standing still (one hit by the damage formula × shells whose circle covers the hero) against the
 * hero's average max HP after clearing that dungeon, per branch (BACKLOG 53; M2 report: 鲍尔 双炮齐射 25 %).
 */
const shellsOn = (n = 1, spread = 0, radius = Infinity): number => Array.from({ length: n }, (_, i) => Math.abs((i - (n - 1) / 2) * spread)).filter((x) => x < radius).length;
function hurtTable(rs: Result[]): void {
  console.log('\n| 首领 | 最疼的一招 | 一次伤害 | ' + rs.map((r) => (r.branch ? DEFAULT_DATA.branches[r.branch].name : '不转职') + ' 最大生命 / 占比').join(' | ') + ' |');
  console.log('|---|---|---|' + rs.map(() => '---|').join(''));
  for (let d = 0; d < nD; d++) {
    const bid = DEFAULT_DATA.dungeons[d].boss, B = DEFAULT_DATA.bosses[bid];
    const [move, dmg] = Object.entries(B.attacks).map(([k, a]) => [k, directDmg(monTerms({ team: 1, atk: B.atk, lv: B.lv, mag: a.mag }, a.hit?.mult ?? 1)) * shellsOn(a.count, a.spread, a.radius)] as const).sort((a, b) => b[1] - a[1])[0];
    const cells = rs.map((r) => { const hp = avgOf(r.all.filter((x) => x.d === d), (x) => x.maxHp); return `${hp.toFixed(0)} / ${pct(dmg / hp)}${dmg / hp > 0.3 ? '（超过 30%）' : ''}`; });
    console.log(`| ${B.name} | ${move} | ${dmg.toFixed(0)} | ${cells.join(' | ')} |`);
  }
}

it('first playthrough table', () => {
  const results: Result[] = branches().map((branch) => {
    const runs = seeds.map((s) => playthrough(s, branch));
    return { branch, all: runs.flatMap((r) => r.rows), replays: runs.flatMap((r) => r.replays), grind: runs.flatMap((r) => r.grind), pickGrind: runs.flatMap((r) => r.pickGrind), pickLv: runs.map((r) => r.pickLv) };
  });
  for (const r of results) { firstTable(r); growthTable(r); baseTable(r); if (r.branch) checkReplays(r); }
  hurtTable(results);
  for (const r of results) { checkFirst(r); checkGrowth(r); checkBase(r); }
  if (results.length > 1) checkCross(results);
});
