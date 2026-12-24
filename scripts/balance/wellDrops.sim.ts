// BACKLOG 157 (SPEC M5.5 9.), `npm run balance -- well` part three.
// 1. The drop simulation (no fighting): every floor of 捞星 (1–`DIG_TOP`) and 探底 (1–`ABYSS_TOP`) from the 已通关 save
//    (Lv40) and of 巡井 (1–5) from the save right after 拜师 (tests/fixtures/ch1end.json, Lv20), as 血刃 (the branch only
//    changes which branch piece comes, never how many of a grade: the floor's drop stream is the same), `WELL_DROPS`
//    passes (default 20000, fixed seeds): each pass, every monster, elite and boss of the floor's rooms drops through the
//    real `dropLoot` (the floor's table and item levels, its drop stream, the well's 史诗保底 on a counted 星影 boss);
//    the 神器 and 史诗 not had yet go into the backpack (what "not had first" looks at). Per floor: equipment by grade, 史诗 and
//    materials per pass; the longest run of counted bosses with no 史诗 (counted from the drops). Next to it, 王者
//    星阶's 史诗 per run the same way (the dungeons' drop and 保底, `endPity`).
// 2. The same seed twice (SPEC M5.5 9.): one run of each way down, twice with one seed — the floors as built, the
//    monsters as they came and the equipment dropped (ids in order) must be the same.
// Checks (BACKLOG 158): 捞星 from floor 7 on, 史诗 a floor ≥ 王者星阶's a run; the longest run of counted bosses without a 史诗
// is `well.pity`; the same-seed comparison must hold.
import { expect, it } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { W, save, newSave, game, hooks } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { makeMon } from '../../src/logic/combat';
import { dropLoot } from '../../src/logic/loot';
import { endPity } from '../../src/logic/pity';
import { epicTally, resetStats } from '../../src/logic/stats';
import { fixSeed, makeRng } from '../../src/logic/rng';
import { startWell } from '../../src/logic/flow';
import { epicBoss } from '../../src/logic/wellEnd';
import { tierName } from '../../src/logic/text';
import type { WellMode } from '../../src/logic/wellGen';
import type { MonKind } from '../../src/logic/consts';
import { loadSave } from './playthrough';
import { dress } from './outfit';
import { wellRun } from './wellRun';
import { CLS } from '../cls';

const PASSES = Number(process.env.WELL_DROPS || 20000), DIG_TOP = 12, ABYSS_TOP = 15, EPIC = 4;
const CH1 = fs.readFileSync('tests/fixtures/ch1end.json', 'utf8'), CH2 = fs.readFileSync('tests/fixtures/ch2end.json', 'utf8');
const GRADES = [0, 1, 2, 3, 4].map((t) => tierName(t));
const BR = (b: BranchId): string => DEFAULT_DATA.branches[b].name;
const NAME: Record<WellMode, string> = { rogue: '巡井', dig: '捞星', abyss: '探底' };

function fresh(json: string, b: BranchId): void {
  W.D = clone(DEFAULT_DATA); loadSave(JSON.stringify({ ...newSave(CLS), ...JSON.parse(json), cls: CLS })); fixSave(); setBranch(b);
}
interface FloorDrops { mode: WellMode; d: number; lv: number; tiers: string; table: string; boss: boolean; per: number[]; epics: number; mats: number; pity: number }

/** `PASSES` passes over floor `d` of way `mode` (the save loaded already); `had` the 神器 and 史诗 names kept so far. */
function floorDrops(mode: WellMode, d: number, seed: number, had: Set<string>): FloorDrops {
  startWell(mode, seed, d);
  const r = game.well!, E = W.D.equipment, grades = [0, 0, 0, 0, 0];
  r.drops = makeRng(seed * 7919 + d); game.room = r.floor.rooms.length - 1; // the boss's numbers are its room's
  const mons = r.floor.rooms.flatMap((room) => room.waves.flatMap((w) => w.flatMap(([k, n]) => Array.from({ length: n }, () => (k === 'boss' ? makeMon('boss', 100, 220, room.boss!.id) : makeMon(k as MonKind, 100, 220))))));
  let epics = 0, mats = 0, pity = 0, since = 0; // `since`: counted bosses in a row without a 史诗, from the drops themselves (not the save's own count, BACKLOG 159)
  const down = (): number => W.items.filter((it) => it.k === 'eq' && E[it.v].tier === EPIC).length;
  save.pity.well = 0;
  for (let i = 0; i < PASSES; i++) {
    resetStats(seed, true); W.items = []; r.epicSince = 0; r.mats = [0, 0, 0, 0, 0];
    for (const m of mons) {
      dropLoot(m);
      if (m.kind === 'boss' && epicBoss(r)) { since = down() ? 0 : since + 1; pity = Math.max(pity, since); }
    }
    for (const it of W.items) {
      if (it.k !== 'eq') continue;
      const q = E[it.v]; grades[q.tier]++;
      if (q.tier === EPIC) epics++;
      if (q.tier >= 3 && !had.has(q.name)) { had.add(q.name); save.bag.push({ id: it.v, lv: 0, fails: 0, new: true, lock: false }); }
    }
    mats += r.mats.reduce((a, n) => a + n, 0);
  }
  const L = r.floor.level;
  return { mode, d, lv: L.lv, tiers: L.tiers.join('/'), table: L.drops, boss: r.floor.rooms.some((x) => x.kind === 'boss'), per: grades.map((g) => g / PASSES), epics: epics / PASSES, mats: mats / PASSES, pity };
}

/** 王者星阶: `PASSES` runs of its rooms' drops and the dungeons' 保底 (as farm.sim.ts), 史诗 per run. */
function kingSteps(b: BranchId): number {
  fresh(CH2, b);
  const i = DEFAULT_DATA.dungeons.findIndex((x) => x.name === '星阶');
  Object.assign(game, { well: null, dojo: null, train: null, dungeon: i, diff: 'king' });
  fixSeed(4242);
  const mons = DEFAULT_DATA.dungeons[i].rooms.flatMap((room) => room.flatMap((w) => (w as [string, number][]).filter(([k]) => k === 'boss' || k in DEFAULT_DATA.monsters).flatMap(([k, n]) => Array.from({ length: n }, () => makeMon(k as MonKind, 100, 220)))));
  let epics = 0;
  for (let r = 0; r < PASSES; r++) { resetStats(4242, true); W.items = []; for (const m of mons) dropLoot(m); epics += epicTally().drops; endPity(); }
  return epics / PASSES;
}

it('well: the drop simulation (no fighting)', () => {
  hooks.writeSave = () => {};
  const t0 = Date.now(), rows: { b: BranchId; f: FloorDrops }[] = [], ref: string[] = [];
  let king = 0;
  for (const b of ['blood'] as BranchId[]) {
    let had = new Set<string>();
    fresh(CH1, b); for (let d = 1; d <= 5; d++) rows.push({ b, f: floorDrops('rogue', d, 11, had) });
    for (const [m, top] of [['dig', DIG_TOP], ['abyss', ABYSS_TOP]] as const) { fresh(CH2, b); had = new Set(); for (let d = 1; d <= top; d++) rows.push({ b, f: floorDrops(m, d, 12, had) }); }
    king = kingSteps(b); ref.push(`${BR(b)} ${king.toFixed(3)}`);
  }
  fixSeed(null); setBranch(null); game.well = null;
  const out = [`\n掉落模拟（不打架；血刃，每层 ${PASSES} 次，固定种子；捡起没有的神器和史诗；巡井从拜完师的存档 Lv20，捞星、探底从已通关的存档 Lv40；${((Date.now() - t0) / 1000).toFixed(0)} 秒）`,
    `王者星阶一趟的史诗（含保底，同样的做法）：${ref.join('，')}`,
    `| 派 | 玩法 | 层 | 怪物等级 | 档位 | 品级表 | 首领层 | ${GRADES.join(' | ')} | 史诗/层 | 材料/层 | 最长连续不出史诗的星影首领 |`, '|---|---|---|---|---|---|---|' + GRADES.map(() => '---|').join('') + '---|---|---|'];
  for (const { b, f } of rows) out.push(`| ${BR(b)} | ${NAME[f.mode]} | ${f.d} | ${f.lv} | ${f.tiers} | ${f.table} | ${f.boss ? '是' : ''} | ${f.per.map((x) => x.toFixed(2)).join(' | ')} | ${f.epics.toFixed(3)} | ${f.mats.toFixed(2)} | ${f.boss ? f.pity : '—'} |`);
  console.log(out.join('\n'));
  for (const { f } of rows) {
    if (f.mode === 'dig' && f.d >= 7) expect.soft(f.epics, `捞星 第 ${f.d} 层 史诗/层 ≥ 王者星阶一趟`).toBeGreaterThanOrEqual(king);
    if (f.boss) expect.soft(f.pity, `${NAME[f.mode]} 第 ${f.d} 层：最长连续不出史诗的星影首领`).toBe(DEFAULT_DATA.well.pity);
  }
});

it('well: the same seed twice gives the same floors, monsters and drops (SPEC M5.5 9.)', () => {
  hooks.writeSave = () => {};
  const out = ['\n同一个种子跑两趟（血刃；巡井从拜完师的存档，捞星、探底从 Lv40 满装）', '| 玩法 | 种子 | 层（两趟） | 怪物（个） | 掉落（件） | 房间 | 怪物 | 掉落 | 结束 |', '|---|---|---|---|---|---|---|---|---|'];
  for (const m of ['rogue', 'dig', 'abyss'] as const) {
    const two = [0, 1].map(() => { if (m === 'rogue') fresh(CH1, 'blood'); else dress('blood', 'full'); return wellRun(m, 4001); });
    const [a, b] = two, same = (x: unknown, y: unknown): string => (JSON.stringify(x) === JSON.stringify(y) ? '一样' : '不一样');
    out.push(`| ${NAME[m]} | 4001 | ${a.d} / ${b.d} | ${a.trace.mons.length} | ${a.trace.drops.length} | ${same(a.trace.floors, b.trace.floors)} | ${same(a.trace.mons, b.trace.mons)} | ${same(a.trace.drops, b.trace.drops)} | ${a.end} / ${b.end} |`);
    expect(b.trace, `${NAME[m]}: the same seed twice`).toEqual(a.trace);
    expect([b.end, b.d, b.time]).toEqual([a.end, a.d, a.time]);
  }
  fixSeed(null); setBranch(null);
  console.log(out.join('\n'));
});
