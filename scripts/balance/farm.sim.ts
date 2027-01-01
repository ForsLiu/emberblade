// BACKLOG 129 (SPEC M5 4.), `npm run balance -- farm` part one: the drop simulation (no fighting). Each dungeon × each
// difficulty × each branch runs FARM_RUNS times (default 20000, fixed seed): every monster, elite and boss in its rooms
// (data/dungeons.json) drops through the real `dropLoot` (the run's table, 高一档, pieces not had first, a branch's own) and
// the run ends through the real 保底 (`endPity`). The hero picks up every 神器 and 史诗 (only those are kept: they are
// what "not had first" looks at). Prints the table for reports/15-balance.md "M5 掉落".
// Checks, where the dungeon can drop a 史诗: the longest stretch with none is exactly `pity` (never more), and the mean
// 史诗 per run is within 5% of the Markov chain over the 保底 count worked out from the tables.
import { it, expect } from 'vitest';
import { clone, DEFAULT_DATA, DIFF_IDS, type BranchId, type DiffId } from '../../src/logic/data';
import { W, save, newSave, game, hooks } from '../../src/logic/state';
import { makeMon } from '../../src/logic/combat';
import { dropLoot } from '../../src/logic/loot';
import { endPity, epicHere } from '../../src/logic/pity';
import { resetStats, epicTally } from '../../src/logic/stats';
import { fixSeed } from '../../src/logic/rng';
import { readyDungeons } from '../../src/logic/chapter';
import type { Mon } from '../../src/logic/types';
import { BRANCHES, CLS } from '../cls';

const RUNS = Number(process.env.FARM_RUNS || 20000), GRADES = ['普通', '高级', '稀有', '神器', '史诗'], EPIC = 4;
const DIFF_NAME: Record<DiffId, string> = { normal: '普通', adventure: '冒险', king: '王者' };
const BR_NAME: Record<BranchId, string> = { blood: '血刃', rune: '灵阵师', saint: '剑圣', cannon: '重炮手', clock: '发条师', pistol: '双枪客', element: '元素师', summon: '召唤师', chrono: '奇术师', raven: '影舞者', venom: '毒牙', hunter: '猎人', paladin: '圣骑士', judge: '惩戒骑士', dragon: '龙骑士' };

interface Row { dungeon: string; diff: DiffId; branch: BranchId; epicRun: boolean; epics: number; want: number; artifacts: number; grades: number[]; longest: number; pity: number }

/** Every monster in a dungeon's rooms (kind and count; props and unknown kinds left out). */
function roster(i: number): [string, number][] {
  const out = new Map<string, number>();
  for (const room of DEFAULT_DATA.dungeons[i].rooms) for (const wave of room) for (const [k, n] of wave as [string, number][]) {
    if (k !== 'boss' && !(k in DEFAULT_DATA.monsters)) continue;
    out.set(k, (out.get(k) ?? 0) + n);
  }
  return [...out];
}
const share4 = (g: readonly number[]): number => g[EPIC] / g.reduce((a, b) => a + b, 0);

/**
 * The Markov chain over the 保底 count (SPEC M5 4.): q the chance a run drops at least one 史诗 on its own, e its mean
 * 史诗 on its own, b the chance the boss's first piece is a 史诗, P0 the chance no monster or elite dropped one before the
 * boss fell. States 0..pity−1 drop naturally; state `pity` turns the boss's first piece into a 史诗 only when none dropped
 * before it (e + P0 × (1 − b)); every state with a 史诗 goes back to 0. Mean 史诗 per run over the stationary states.
 */
function markov(i: number, d: DiffId, p: number): number {
  const T = DEFAULT_DATA.drops.equip[d], each: number[] = [], before: number[] = [];
  for (const [k, n] of roster(i)) {
    const elite = k !== 'boss' && !!DEFAULT_DATA.monsters[k as keyof typeof DEFAULT_DATA.monsters]?.elite;
    const r = k === 'boss' ? T.boss : elite ? T.elite : T.mob;
    for (let j = 0; j < n; j++) for (let c = 0; c < (r.count ?? 1); c++) { const x = (r.count === undefined ? r.chance ?? 0 : 1) * share4(r.grades); each.push(x); if (k !== 'boss') before.push(x); }
  }
  const e = each.reduce((a, b) => a + b, 0), q = 1 - each.reduce((a, b) => a * (1 - b), 1), b = share4(T.boss.grades), p0 = before.reduce((a, c) => a * (1 - c), 1);
  const pi = Array.from({ length: p + 1 }, (_, k) => (1 - q) ** k), z = pi.reduce((a, c) => a + c, 0);
  return pi.reduce((s, w, k) => s + (w / z) * (k < p ? e : e + p0 * (1 - b)), 0);
}

function farm(i: number, d: DiffId, branch: BranchId): Row {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS), { started: true, cleared: readyDungeons(W.D).length, lv: 40, branch, bag: [] });
  Object.assign(game, { dojo: null, train: null, dungeon: i, diff: d });
  const seed = 1 + i * 100 + DIFF_IDS.indexOf(d) * 10 + BRANCHES.indexOf(branch);
  fixSeed(seed);
  const mons: [Mon, number][] = roster(i).map(([k, n]) => [makeMon(k as Parameters<typeof makeMon>[0], 100, 100), n]);
  const E = W.D.equipment, had = new Set<string>(), grades = [0, 0, 0, 0, 0], epicRun = epicHere();
  let epics = 0, artifacts = 0, streak = 0, longest = 0, pity = 0;
  for (let r = 0; r < RUNS; r++) {
    resetStats(seed, true); W.items = [];
    for (const [m, n] of mons) for (let j = 0; j < n; j++) dropLoot(m);
    let got = 0;
    for (const it of W.items) {
      if (it.k !== 'eq') continue;
      const q = E[it.v]; grades[q.tier]++;
      if (q.tier === EPIC) got++; else if (q.tier === 3) artifacts++;
      if (q.tier >= 3 && !had.has(q.name)) { had.add(q.name); save.bag.push({ id: it.v, lv: 0, fails: 0, new: true, lock: false }); }
    }
    expect(epicTally().drops).toBe(got);
    pity += epicTally().pity; epics += got;
    endPity();
    if (epicRun) { streak = got ? 0 : streak + 1; longest = Math.max(longest, streak); }
  }
  const tot = grades.reduce((a, b) => a + b, 0) || 1;
  return { dungeon: DEFAULT_DATA.dungeons[i].name, diff: d, branch, epicRun, epics: epics / RUNS, want: epicRun ? markov(i, d, DEFAULT_DATA.difficulty[d].pity) : 0, artifacts: artifacts / RUNS, grades: grades.map((g) => g / tot), longest, pity: pity / RUNS };
}

it('drop simulation (SPEC M5 4.)', () => {
  hooks.writeSave = () => {};
  const rows: Row[] = [], bad: string[] = [];
  for (let i = 0; i < readyDungeons(DEFAULT_DATA).length; i++) for (const d of DIFF_IDS) for (const b of BRANCHES) rows.push(farm(i, d, b));
  console.log(`\n每座 × 每档 × 每派 ${RUNS} 趟（固定种子；捡起所有神器和史诗）\n`);
  console.log('| 地下城 | 难度 | 派 | 史诗/趟 | 期望（马尔可夫） | 神器/趟 | ' + GRADES.join(' | ') + ' | 最长不出史诗 | 保底给的/趟 |');
  console.log('|---|---|---|---|---|---|' + GRADES.map(() => '---|').join('') + '---|---|');
  const pct = (x: number): string => `${(x * 100).toFixed(1)}%`;
  for (const r of rows) {
    const p = DEFAULT_DATA.difficulty[r.diff].pity;
    if (r.epicRun) {
      if (r.longest !== p) bad.push(`${r.dungeon} ${DIFF_NAME[r.diff]} ${BR_NAME[r.branch]}: 最长不出 ${r.longest} ≠ ${p}`);
      if (Math.abs(r.epics / r.want - 1) > 0.05) bad.push(`${r.dungeon} ${DIFF_NAME[r.diff]} ${BR_NAME[r.branch]}: 史诗/趟 ${r.epics.toFixed(3)} vs 期望 ${r.want.toFixed(3)}`);
    } else if (r.epics > 0) bad.push(`${r.dungeon} ${DIFF_NAME[r.diff]} ${BR_NAME[r.branch]}: 掉不出史诗的一趟掉了 ${r.epics}`);
    console.log(`| ${r.dungeon} | ${DIFF_NAME[r.diff]} | ${BR_NAME[r.branch]} | ${r.epics.toFixed(3)} | ${r.epicRun ? r.want.toFixed(3) : '—'} | ${r.artifacts.toFixed(2)} | ${r.grades.map(pct).join(' | ')} | ${r.epicRun ? r.longest : '—'} | ${r.pity.toFixed(3)} |`);
  }
  if (bad.length) console.log('\x1b[31m' + bad.join('\n') + '\x1b[0m');
  expect(bad).toEqual([]);
});
