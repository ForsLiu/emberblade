// BACKLOG 228 (SPEC M8 验收 平衡 · 全程 and 三派玩法明显不同): the 枪手's own lines on top of M4's and M6's, for
// `npm run balance -- playthrough --cls gunner --branch all`, next to the 剑士's three branches on the same seeds (balance.mjs plays them).
// - each branch's core shows in every dungeon of chapter 2 and the replays: the heat, the machines, the kinds of bullet;
// - the branches differ pairwise, the 枪手's among themselves and each from each of the 剑士's: how often each skill is used (total
//   variation) and, among themselves, the three biggest sources of damage;
// - chapter 2 takes about as long as the 剑士's, 天洞 too.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import type { Playthrough, Row } from './playthrough';

export type M8Runs = { branch: BranchId; runs: Playthrough[] }[];
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN), sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0);
const name = (b: BranchId): string => DEFAULT_DATA.branches[b].name;
/** Every dungeon after 拜师 up to the end of chapter 2: its replays, first clears and runs for a level. */
export const rowsOf = (runs: Playthrough[]): Row[] => runs.flatMap((p) => [...p.replays, ...p.rows2, ...p.grind2, ...p.lakeGrind, ...p.after]);
const chapterMin = (runs: Playthrough[]): number => mean(runs.map((p) => sum([...p.rows2, ...p.grind2, ...p.lakeGrind, ...p.after].map((r) => r.time)) / 60));
const holeSec = (runs: Playthrough[]): number => mean(runs.flatMap((p) => p.rows3.filter((r) => r.ok).map((r) => r.clearTime)));

/** How often each skill is used, as shares of all of them. */
function uses(rows: Row[]): Record<string, number> {
  const by: Record<string, number> = {}; for (const r of rows) for (const [k, m] of Object.entries(r.moves)) if (DEFAULT_DATA.skills[k] && m.uses) by[k] = (by[k] ?? 0) + m.uses;
  const all = sum(Object.values(by)); return Object.fromEntries(Object.entries(by).map(([k, n]) => [k, n / Math.max(1, all)]));
}
const apart = (p: Record<string, number>, q: Record<string, number>): number => sum([...new Set([...Object.keys(p), ...Object.keys(q)])].map((k) => Math.abs((p[k] ?? 0) - (q[k] ?? 0)))) / 2;
function top3(rows: Row[]): string[] {
  const by: Record<string, number> = {}; for (const r of rows) for (const [k, m] of Object.entries(r.moves)) { const own = k.replace(/\.unleash$/, ''); by[own] = (by[own] ?? 0) + m.dmg; } // a 解放 with its 觉醒技
  return Object.entries(by).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k]) => k);
}
const label = (rows: Row[], k: string): string => rows.find((r) => r.moves[k])?.moves[k].name ?? k;

/** Prints the tables; returns what fails, one line each. `sword`: the 剑士's branches on the same seeds (none: not compared). */
export function m8Checks(rs: M8Runs, sword: M8Runs, main: (b: BranchId, runs: Playthrough[]) => number[]): string[] {
  const bad: string[] = [], out: string[] = [];
  const atLeast = (what: string, x: number, lo: number): void => { if (!(x >= lo)) bad.push(`${what} ${x.toFixed(2)}，要 ≥ ${lo}`); };
  out.push('\n枪手三派的核心（拜师以后到觉醒后那一趟，每座平均）', '| 派 | 热量 ≥ 50 的时间 | 排热 | 过热 | 机械伤害占比 | 场上机械 | 上发条 | 齐射 | 换弹 | 用过几种 | 贴近伤害占比 | 伤害最高的三个来源 |', '|---|---|---|---|---|---|---|---|---|---|---|---|');
  for (const { branch: b, runs } of rs) {
    const l = rowsOf(runs), m = (f: (r: Row) => number): number => mean(l.map(f)), S = (f: (r: Row) => number): number => sum(l.map(f)), all = S((r) => r.dmgDealt), pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
    const hot = S((r) => r.branch.heatT) / S((r) => r.time), vents = m((r) => r.branch.vents), mach = S((r) => r.branch.machineDmg) / all, out_ = S((r) => r.branch.machines * r.branch.machineT) / Math.max(1, S((r) => r.branch.machineT)), winds = m((r) => r.branch.winds), swaps = m((r) => r.branch.ammoSwaps), kinds = m((r) => Object.values(r.branch.ammoT).filter((t) => t > 0).length), near = S((r) => r.branch.nearDmg) / all;
    out.push(`| ${name(b)} | ${pct(hot)} | ${vents.toFixed(1)} | ${m((r) => r.branch.overheats).toFixed(1)} | ${pct(mach)} | ${out_.toFixed(2)} | ${winds.toFixed(1)} | ${m((r) => r.branch.rallies).toFixed(1)} | ${swaps.toFixed(1)} | ${kinds.toFixed(1)} | ${pct(near)} | ${top3(l).map((k) => label(l, k)).join('、')} |`);
    if (b === 'cannon') { atLeast(`${name(b)} 热量 ≥ 50 的时间占比`, hot, 0.3); atLeast(`${name(b)} 每座排热`, vents, 6); }
    if (b === 'clock') { atLeast(`${name(b)} 机械打出的伤害占比`, mach, 0.4); atLeast(`${name(b)} 场上平均机械`, out_, 2); atLeast(`${name(b)} 每座上发条`, winds, 6); }
    if (b === 'pistol') { atLeast(`${name(b)} 每座换弹`, swaps, 10); atLeast(`${name(b)} 用过几种子弹`, kinds, 4); atLeast(`${name(b)} 90 像素以内的伤害占比`, near, 0.4); }
  }
  console.log(out.join('\n'));
  return [...bad, ...besideOthers('枪手', rs, sword, [], main)];
}

/**
 * What every class after the 剑士 is held to (the 魔法师 too, BACKLOG 274): apart from each branch of the classes before it (`sword`, `others`), minutes next
 * to the 剑士's, no boss that falls at once. `who`: its name.
 */
export function besideOthers(who: string, rs: M8Runs, sword: M8Runs, others: M8Runs, main: (b: BranchId, runs: Playthrough[]) => number[]): string[] {
  const bad: string[] = [], out: string[] = [];
  const atLeast = (what: string, x: number, lo: number): void => { if (!(x >= lo)) bad.push(`${what} ${x.toFixed(2)}，要 ≥ ${lo}`); };
  const inside = (what: string, x: number, lo: number, hi: number): void => { if (!(x >= lo && x <= hi)) bad.push(`${what} ${x.toFixed(2)}，要 ${lo}–${hi}`); };
  const every = [...rs, ...sword, ...others].map(({ branch, runs }) => { const l = rowsOf(runs); return { b: branch, use: uses(l), top: top3(l) }; });
  out.push('\n技能使用次数分布的总变差（两两比）', `| | ${every.map((x) => name(x.b)).join(' | ')} |`, `|---|${every.map(() => '---|').join('')}`);
  rs.forEach((_, i) => out.push(`| ${name(every[i].b)} | ${every.map((x, j) => (i === j ? '—' : apart(every[i].use, x.use).toFixed(2))).join(' | ')} |`));
  rs.forEach((_, i) => every.forEach((x, j) => {
    if (j <= i) return; atLeast(`${name(every[i].b)} 和 ${name(x.b)} 的技能使用总变差`, apart(every[i].use, x.use), 0.4);
    if (j < rs.length && every[i].top.every((k) => x.top.includes(k))) bad.push(`${name(every[i].b)} 和 ${name(x.b)} 伤害最高的三个来源一样`);
  }));
  if (sword.length) {
    const g = mean(rs.map((r) => chapterMin(r.runs))), s = mean(sword.map((r) => chapterMin(r.runs))), g3 = mean(rs.map((r) => holeSec(r.runs))), s3 = mean(sword.map((r) => holeSec(r.runs)));
    out.push(`\n第二章地下城时间，三派平均：${who} ${g.toFixed(1)} 分钟，剑士 ${s.toFixed(1)} 分钟，${(g / s).toFixed(2)} 倍；天洞单次通关：${who} ${g3.toFixed(0)} 秒，剑士 ${s3.toFixed(0)} 秒，${(g3 / s3).toFixed(2)} 倍`);
    // (AI 代答, QUESTIONS Q205, BACKLOG 242: 0.75 until the 枪手 fell less; the floor is each branch's own now)
    inside(`${who}和剑士的第二章用时比`, g / s, 0.7, 1.25);
    // (AI 代答, QUESTIONS Q203: the 剑士's own floors in minutes became these)
    for (const { branch, runs } of rs) atLeast(`${name(branch)} 第二章用时 ÷ 剑士平均`, chapterMin(runs) / s, 0.7);
    const line = (xs: M8Runs): number[] => xs.map((r) => mean(main(r.branch, r.runs))), sl = mean(line(sword)), gl = line(rs);
    out.push(`整条主线估算：${rs.map((r, i) => `${name(r.branch)} ${gl[i].toFixed(1)}`).join('，')} 分钟，剑士平均 ${sl.toFixed(1)} 分钟`);
    rs.forEach((r, i) => atLeast(`${name(r.branch)} 整条主线 ÷ 剑士平均`, gl[i] / sl, 0.85));
  }
  // no boss of chapter 2 falls at once
  for (const d of [...new Set(rs.flatMap((r) => r.runs.flatMap((p) => p.rows2.map((x) => x.d))))]) {
    const t = mean(rs.map((r) => mean(r.runs.flatMap((p) => p.rows2.filter((x) => x.d === d && x.ok).map((x) => x.fightTime))))), boss = DEFAULT_DATA.bosses[DEFAULT_DATA.dungeons[d].boss].name;
    out.push(`${boss} 在打的时间，三派平均 ${t.toFixed(1)} 秒`); atLeast(`${boss} 在打的秒数`, t, 15);
  }
  console.log(out.join('\n'));
  return bad;
}
