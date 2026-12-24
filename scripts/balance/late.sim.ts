// BACKLOG 170 (SPEC M6 11.), `npm run balance -- late [--branch blood] [--seeds 1,2]`: from a cleared 终幕 at Lv42 to Lv50 down the
// well. Per branch, per way (捞星 only, 探底 only) and per outfit to begin with (稀有: tests/fixtures/ch3start.json as it is;
// 满装: with the branch's own sets and 史诗, outfit.ts), the walking bot goes down again and again from floor 1; after each
// run it wears the best it has, sells and breaks the rest and forges, like a playthrough. A run's minutes (wellTable.ts
// `estimate`: bot time × 1.3 and half a minute a floor) are spread over the levels it climbed by its EXP. Prints minutes, falls,
// 史诗 per level and the 神器 sets that work at the end. Checks (SPEC M6 验收“平衡” late): `lateChecks`.
import { expect, it } from 'vitest';
import { DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { hooks, save, W } from '../../src/logic/state';
import { setBranch } from '../../src/logic/branch';
import { fixSeed } from '../../src/logic/rng';
import { need } from '../../src/logic/level';
import { bestGear } from './playthrough';
import { dress, OUT_NAME, OUTFITS, type Outfit } from './outfit';
import { wellRun } from './wellRun';
import { estimate } from './wellTable';
import { BRANCHES } from '../cls';

const FROM = 42, TO = DEFAULT_DATA.growth.maxLv, WAYS = ['dig', 'abyss'] as const, WAY_NAME = { dig: '捞星', abyss: '探底' };
/** Runs before giving up (the check fails: 50 not reached). */
const MAX_RUNS = 80;
const seeds = (process.env.SEEDS || '1,2').split(',').map(Number);
const brs = process.env.BRANCH && process.env.BRANCH !== 'all' ? [process.env.BRANCH as BranchId] : [...BRANCHES];
const mean = (xs: number[]): number => xs.reduce((a, b) => a + b, 0) / xs.length;

interface Climb { b: BranchId; o: Outfit; m: 'dig' | 'abyss'; mins: number[]; falls: number[]; epics: number[]; runs: number; sets: string; done: boolean }

function climb(b: BranchId, o: Outfit, m: 'dig' | 'abyss', seed: number): Climb {
  dress(b, o, 'ch3start');
  Object.assign(save, { lv: FROM, exp: 0, over: true, endings: ['cut'], cleared: DEFAULT_DATA.dungeons.length }); save.well.open = true;
  const c: Climb = { b, o, m, mins: Array(TO).fill(0), falls: Array(TO).fill(0), epics: Array(TO).fill(0), runs: 0, sets: '', done: false };
  while (save.lv < TO && c.runs < MAX_RUNS) {
    let l = save.lv, exp = save.exp;
    const r = wellRun(m, seed * 10000 + (m === 'dig' ? 2000 : 3000) + ++c.runs), min = estimate(r), all = Math.max(1, r.exp);
    if (r.end === 'fall' || r.end === 'fog') c.falls[l]++;
    c.epics[l] += r.epics;
    // the run's minutes go to the levels its EXP filled
    for (let left = r.exp; left > 0 && l < TO; l++) { const n = Math.min(left, need(l) - exp); c.mins[l] += (min * n) / all; left -= n; exp = 0; if (!left) break; }
    bestGear();
  }
  c.done = save.lv >= TO;
  const n: Record<string, number> = {}; for (const i of Object.values(save.worn)) { const s = i >= 0 && W.D.equipment[save.bag[i].id].set; if (s) n[s] = (n[s] ?? 0) + 1; }
  c.sets = Object.entries(n).filter(([, k]) => k >= 2).map(([s, k]) => W.D.sets[s].name + k).join(' ') || '—';
  return c;
}

/** Every branch's every way takes 1.5–4.5 h (its two outfits and the seeds together), 2–4 h on average; each level no quicker than the one before (10% allowed, every climb together). */
function lateChecks(cs: Climb[]): string[] {
  const bad: string[] = [], hours = (xs: Climb[]): number => mean(xs.map((c) => c.mins.reduce((a, x) => a + x, 0) / 60)), all: number[] = [];
  for (const c of cs) if (!c.done) bad.push(`${c.b} ${OUT_NAME[c.o]} ${WAY_NAME[c.m]}：${MAX_RUNS} 趟还没到 Lv${TO}`);
  for (const b of brs) for (const m of WAYS) { const h = hours(cs.filter((c) => c.b === b && c.m === m)); all.push(h); if (!(h >= 1.5 && h <= 4.5)) bad.push(`${DEFAULT_DATA.branches[b].name} ${WAY_NAME[m]} ${h.toFixed(2)} 小时，要 1.5–4.5`); }
  if (!(mean(all) >= 2 && mean(all) <= 4)) bad.push(`平均 ${mean(all).toFixed(2)} 小时，要 2–4`);
  const per = Array.from({ length: TO - FROM }, (_, i) => mean(cs.map((c) => c.mins[FROM + i])));
  console.log(`平均 ${mean(all).toFixed(2)} 小时；每一级平均（分钟）：${per.map((x, i) => `${FROM + i} 级 ${x.toFixed(1)}`).join('，')}`);
  per.forEach((x, i) => { if (i && x < per[i - 1] * 0.9) bad.push(`Lv${FROM + i} 用 ${x.toFixed(1)} 分钟，比上一级的 ${per[i - 1].toFixed(1)} 快了一成以上`); });
  return bad;
}

it('late: Lv42 to 50 down the well (SPEC M6 11.)', () => {
  hooks.writeSave = () => {};
  const cs: Climb[] = [];
  for (const b of brs) for (const o of OUTFITS) for (const m of WAYS) for (const s of seeds) cs.push(climb(b, o, m, s));
  fixSeed(null); setBranch(null);
  const lv = Array.from({ length: TO - FROM }, (_, i) => FROM + i), out = [`\n终幕以后 Lv${FROM} 练到 ${TO}（走位机器人，不保血；一格 = 种子 ${seeds.join('、')} 平均的分钟数）`, `| 派 | 起步装备 | 走法 | 小时 | 趟数 | ${lv.map((l) => `${l}→${l + 1}`).join(' | ')} | 陨落和被吞没 | 史诗 | 到 ${TO} 级穿的套装 |`, `|---|---|---|---|---|${lv.map(() => '---|').join('')}---|---|---|`];
  for (const b of brs) for (const o of OUTFITS) for (const m of WAYS) {
    const c = cs.filter((x) => x.b === b && x.o === o && x.m === m), sum = (f: (x: Climb) => number[]): number => mean(c.map((x) => f(x).reduce((a, y) => a + y, 0)));
    out.push(`| ${DEFAULT_DATA.branches[b].name} | ${OUT_NAME[o]} | ${WAY_NAME[m]} | ${(sum((x) => x.mins) / 60).toFixed(2)} | ${mean(c.map((x) => x.runs)).toFixed(1)} | ${lv.map((l) => mean(c.map((x) => x.mins[l])).toFixed(0)).join(' | ')} | ${sum((x) => x.falls).toFixed(1)} | ${sum((x) => x.epics).toFixed(1)} | ${c.map((x) => x.sets).join('；')} |`);
  }
  console.log(out.join('\n'));
  const bad = lateChecks(cs); if (bad.length) console.log(bad.join('\n'));
  expect(bad).toEqual([]);
});
