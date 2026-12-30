// BACKLOG 307 (SPEC M10 验收 平衡 · 全程 and 三派玩法明显不同): the 刺客's three branches, for `npm run balance -- playthrough
// --cls assassin --branch all`: what each one's core has to show in every dungeon after 拜师. The lines shared with the 枪手 and the
// 魔法师 are playthroughM8.ts `besideOthers`.
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { rowsOf, type M8Runs } from './playthroughM8';
import { CH2, LAKE_AFTER, REPLAY, type Row } from './playthrough';

const sum = (xs: number[]): number => xs.reduce((a, b) => a + b, 0), pct = (x: number): string => `${(x * 100).toFixed(1)}%`;

/**
 * The trips before the 觉醒 and after it, and those a third and a fourth 异常 can be had in (QUESTIONS Q223: a line holds where it can be reached).
 * `lake`: 审判庭地牢 cleared first, and once more after the 觉醒.
 */
function trips(runs: M8Runs[number]['runs']): { before: Row[]; after: Row[]; grown: Row[]; lake: [Row[], Row[]] } {
  const all = (f: (p: (typeof runs)[number]) => Row[]): Row[] => runs.flatMap(f), late = (r: Row): boolean => r.d > LAKE_AFTER;
  return { before: all((p) => [...p.replays, ...p.grind2, ...p.lakeGrind, ...p.rows2.filter((r) => !late(r))]), after: all((p) => [...p.after, ...p.rows2.filter(late)]),
    grown: all((p) => [...p.grind2.filter((r) => r.d > CH2[0]), ...p.lakeGrind, ...p.after, ...p.rows2.filter((r) => r.d >= LAKE_AFTER)]), lake: [all((p) => p.rows2.filter((r) => r.d === LAKE_AFTER)), all((p) => p.after)] };
}
const share = (rs: Row[], f: (r: Row) => number): number => sum(rs.map(f)) / sum(rs.map((r) => r.dmgDealt));
/** Its own way of dealing, of a trip's damage. */
const SIGN: Record<string, { name: string; dmg: (r: Row) => number }> = { raven: { name: '背刺', dmg: (r) => r.branch.backDmg }, venom: { name: '引爆', dmg: (r) => r.moves.detonate?.dmg ?? 0 }, hunter: { name: '陷阱加扎深', dmg: (r) => r.branch.trapDmg + (r.moves.pin?.dmg ?? 0) } };

/** Prints the table; returns what fails, one line each. */
export function m10Core(rs: M8Runs): string[] {
  const bad: string[] = [], out: string[] = ['\n刺客三派的核心（拜师以后到觉醒后那一趟，每座平均）', '| 派 | 核心 |', '|---|---|'];
  const need = (what: string, x: number, lo: number): void => { if (!(x >= lo)) bad.push(`${what} ${x.toFixed(2)}，要 ≥ ${lo}`); };
  for (const { branch: b, runs } of rs) {
    const l = rowsOf(runs), n = DEFAULT_DATA.branches[b as BranchId].name, S = (f: (r: Row) => number): number => sum(l.map(f)), m = (f: (r: Row) => number): number => S(f) / l.length, all = S((r) => r.dmgDealt), T = trips(runs), sign = SIGN[b], more = share(T.lake[1], sign.dmg) - share(T.lake[0], sign.dmg);
    out.push(`| ${n} | 审判庭地牢觉醒后比首通，${sign.name}占伤害多 ${(more * 100).toFixed(1)} 个百分点 |`); need(`${n} 觉醒后${sign.name}占伤害多出来的`, more, 0.05);
    if (b === 'raven') {
      const hits = (rs: Row[]): number => sum(rs.map((r) => r.branch.backHits)) / sum(rs.map((r) => r.direct.hits)), early = share(T.before, sign.dmg), dmg = S((r) => r.branch.backDmg) / all, jumps = m((r) => r.branch.jumps);
      out.push(`| ${n} | 背刺占打中的 ${pct(hits(l))}（觉醒前 ${pct(hits(T.before))}，觉醒后 ${pct(hits(T.after))}），占伤害 ${pct(dmg)}（觉醒前 ${pct(early)}），跳影印 ${jumps.toFixed(1)} |`);
      need(`${n} 觉醒前背刺占打中的`, hits(T.before), 0.33); need(`${n} 觉醒后背刺占打中的`, hits(T.after), 0.4); need(`${n} 背刺占伤害`, dmg, 0.6); need(`${n} 觉醒前背刺占伤害`, early, 0.54); need(`${n} 每座跳影印`, jumps, 8);
    }
    if (b === 'venom') {
      const slow = S((r) => r.branch.dotDmg + sign.dmg(r)) / all, kinds = (rs: Row[]): number => sum(rs.map((r) => r.branch.kinds)) / sum(rs.map((r) => r.branch.snapped)), first = (d: number): Row[] => runs.flatMap((p) => p.rows2.filter((r) => r.d === d));
      const fulls = sum(T.after.map((r) => r.branch.fulls)) / T.after.length, few: [string, Row[], number][] = [...REPLAY.map((d): [string, Row[], number] => [`重打${DEFAULT_DATA.dungeons[d].name}`, runs.flatMap((p) => p.replays.filter((r) => r.d === d)), 1.6]), [`首通${DEFAULT_DATA.dungeons[CH2[0]].name}`, first(CH2[0]), 1.6], [`首通${DEFAULT_DATA.dungeons[CH2[1]].name}`, first(CH2[1]), 2.4]];
      out.push(`| ${n} | 持续掉血加引爆占伤害 ${pct(slow)}（引爆 ${pct(S(sign.dmg) / all)}），引爆 ${m((r) => r.branch.detonates).toFixed(1)} 次、平均 ${kinds(l).toFixed(2)} 种（打赢星塔以后 ${kinds(T.grown).toFixed(2)}，${few.map(([w, rs]) => `${w} ${kinds(rs).toFixed(2)}`).join('，')}），觉醒后每座凑满五种 ${fulls.toFixed(1)} |`);
      need(`${n} 持续掉血加引爆占伤害`, slow, 0.45); need(`${n} 打赢星塔以后引爆时平均几种`, kinds(T.grown), 3); for (const [w, rs, lo] of few) need(`${n} ${w}引爆时平均几种`, kinds(rs), lo); need(`${n} 觉醒后每座凑满五种`, fulls, 4);
    }
    if (b === 'hunter') {
      const traps = S((r) => r.branch.trapDmg + (r.moves.pin?.dmg ?? 0)) / all, trod = m((r) => r.branch.traps), prey = S((r) => r.branch.preyDmg) / all;
      out.push(`| ${n} | 陷阱加扎深占伤害 ${pct(traps)}（扎深 ${pct(S((r) => r.moves.pin?.dmg ?? 0) / all)}），踩响 ${trod.toFixed(1)}，猎物吃到 ${pct(prey)} |`);
      need(`${n} 陷阱加扎深占伤害`, traps, 0.3); need(`${n} 每座踩响`, trod, 14); need(`${n} 猎物吃到的伤害`, prey, 0.45);
    }
  }
  console.log(out.join('\n'));
  return bad;
}
