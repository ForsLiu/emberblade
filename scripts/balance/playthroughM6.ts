// BACKLOG 170 (SPEC M6 11., 验收“平衡”): 天洞 as the end of a first playthrough (playthrough.ts `chapter3`: the walking bot with a
// person's reactions, 12 people lit, its own three most used skills copied) and the minutes of the whole main line, for
// `npm run balance -- playthrough --branch all` and, with `--rogue`, the 巡井 route's own 天洞.
import { CLS } from '../cls';
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { FLOOR_MIN } from './wellTable';
import { fellOut, type Playthrough, type Row } from './playthrough';

type Runs = { branch: BranchId; runs: Playthrough[] }[];
const mean = (xs: number[]): number => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : NaN);
const f = (x: number, k = 1): string => (Number.isFinite(x) ? x.toFixed(k) : '—');
const range = (xs: number[], k = 2): string => (xs.length ? `${f(mean(xs), k)}（${f(Math.min(...xs), k)}–${f(Math.max(...xs), k)}）` : '—');
/** 终幕's town and story (师父的话, the ending's words, the credits), in minutes. */
export const HOLE_MIN = 5;
const holes = (p: Playthrough): Row[] => p.rows3;
const boss = (r: Row, f: 'starts' | 'hits' | 'interrupts', k = ''): number => Object.entries(r.bossMoves).filter(([t]) => t.startsWith(`shadow.${k}`)).reduce((a, [, m]) => a + m[f], 0);
/** Estimated 终幕 (minutes): × 1.3 and a minute a run (a 巡井 half a minute a floor), the town and the story. */
export const estimate3 = (p: Playthrough): number => [...p.rows3, ...p.grind3].reduce((a, r) => a + (r.time * 1.3) / 60 + (r.d < 0 ? FLOOR_MIN * r.floor : 1), 0) + HOLE_MIN;

/** `before`: per branch and seed, the estimated minutes of chapters 1 and 2 (null: not worked out, the 巡井 route). */
export function m6Table(rs: Runs, seeds: number[], before: number[][] | null): void {
  const out = [`\n终幕《天洞》（${before ? '重打路线' : '巡井路线'}；“真人反应”的走位机器人，不保血）`, '| 派 | 进之前因等级多跑（平均 / 最多） | 进去时等级 | 打完等级 | 单次通关(秒) | 含陨落(秒) | 首领那一间 / 其中在打(秒) | 陨落 | 受到伤害 ÷ 最大生命 | 影子起手 / 打中 / 被打断（每趟） | 没通关 | 估算终幕(分钟) |' + (before ? ' 估算整条主线(分钟) |' : ''), '|---|---|---|---|---|---|---|---|---|---|---|---|' + (before ? '---|' : '')];
  rs.forEach(({ branch, runs }, b) => {
    const h = runs.flatMap(holes), won = h.filter((r) => r.ok), n = runs.map((p) => p.grind3.length), est = runs.map(estimate3);
    out.push(`| ${DEFAULT_DATA.branches[branch].name} | ${f(mean(n))} / ${Math.max(...n)} | ${range(h.map((r) => r.lv0))} | ${range(won.map((r) => r.lv))} | ${f(mean(won.map((r) => r.clearTime)))} | ${f(mean(h.map((r) => r.time)))} | ${f(mean(won.map((r) => r.bossTime)))} / ${f(mean(won.map((r) => r.fightTime)))} | ${f(mean(h.map((r) => r.falls)), 2)} | ${f(mean(h.map((r) => r.dmgTaken / r.maxHp)), 2)} | ${f(mean(h.map((r) => boss(r, 'starts'))))} / ${f(mean(h.map((r) => boss(r, 'hits'))))} / ${f(mean(h.map((r) => boss(r, 'interrupts'))))} | ${seeds.length - won.length} | ${range(est, 1)} |${before ? ` ${range(est.map((x, i) => x + before[b][i]), 1)} |` : ''}`);
  });
  console.log(out.join('\n'));
  if (before) rs.forEach(({ runs }, b) => { totals.set(rs[b].branch, mean(runs.map((p, i) => estimate3(p) + before[b][i]))); });
}
const totals = new Map<BranchId, number>();

/** SPEC M6 验收“平衡” playthrough: every seed Lv 41.3–42.8 after 天洞 and the branches' mean 41.8–42.4; a clear ≤ 360 s, the boss's room ≤ 200 s, falls ≤ 1.5 (means per branch); the slowest branch ≤ 1.3 × the fastest; the main line 90–240 min. What fails, one line each. */
export function m6Checks(rs: Runs, seeds: number[], tag: string): string[] {
  const bad: string[] = [], lvs: number[] = [], times: number[] = [];
  const inside = (what: string, x: number, lo: number, hi: number): void => { if (!(x >= lo && x <= hi)) bad.push(`${tag} ${what} ${f(x, 2)}，要 ${lo}–${hi}`); };
  for (const { branch, runs: every } of rs) {
    // a seed that fell out of chapter 2 has no 天洞 (how many may: checkCh2, BACKLOG 232)
    const kept = every.map((p, i) => ({ p, seed: seeds[i] })).filter(({ p }) => !fellOut(p.rows2)), runs = kept.map((k) => k.p), seedOf = kept.map((k) => k.seed);
    const B = DEFAULT_DATA.branches[branch].name, h = runs.flatMap(holes), won = h.filter((r) => r.ok);
    runs.forEach((p, i) => inside(`${B} 种子 ${seedOf[i]} 打完天洞的等级`, p.rows3.find((r) => r.ok)?.lv ?? NaN, 41.3, 42.8));
    // BACKLOG 190 (SPEC M7 验收·影子和时长): counted from 拜师 on, at least two of the three it takes are the branch's own: every one of
    // the seeds 1 to 3 (the SPEC's), and nine trips in ten over all of them (seeds 1–20: 59 of 60, a 血刃 who kept to 通用 skills)
    const own = runs.map((p) => p.rows3.map((r) => r.copies.filter((k) => DEFAULT_DATA.skills[k].school === branch).length)[0] ?? 0);
    runs.forEach((p, i) => { console.log(`${tag} ${B} 种子 ${seedOf[i]} 影子学的：${(p.rows3[0]?.copies ?? []).map((k) => DEFAULT_DATA.skills[k].name).join('、')}`); if (seedOf[i] <= 3) inside(`${B} 种子 ${seedOf[i]} 影子学的本派技能`, own[i], 2, 3); });
    inside(`${B} 影子学到至少两招本派的趟数占比`, mean(own.map((n) => (n >= 2 ? 1 : 0))), 0.9, 1);
    lvs.push(mean(won.map((r) => r.lv))); times.push(mean(won.map((r) => r.clearTime)));
    inside(`${B} 天洞单次通关(秒)`, mean(won.map((r) => r.clearTime)), 0, 360);
    inside(`${B} 影子那一间(秒)`, mean(won.map((r) => r.bossTime)), 0, 200);
    inside(`${B} 天洞陨落`, mean(h.map((r) => r.falls)), 0, 1.5);
    if (tag === '重打路线' && !DEFAULT_DATA.skills[DEFAULT_DATA.branches[branch].sig].cls) /* the 枪手's and the 魔法师's next to the 剑士's: playthroughM8.ts */ inside(`${B} 估算整条主线(分钟)`, totals.get(branch) ?? NaN, 90, 240);
  }
  if (rs.length > 1) {
    inside('三派打完天洞的平均等级', mean(lvs), 41.8, 42.4);
    const k = Math.max(...times) / Math.min(...times); console.log(`${tag} 天洞用时最慢 / 最快 ${k.toFixed(2)}`); if (CLS !== 'gunner') inside('天洞用时最慢 / 最快', k, 1, 1.3); // (the 枪手's: forty.ts, BACKLOG 314)
  }
  return bad;
}
