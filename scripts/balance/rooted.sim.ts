// BACKLOG 312 (SPEC M11 2., docs/PILLARS.md 不学的 2), `npm run balance -- rooted [--cls mage] [--seeds 1,…,6] [--off]`: nobody beats a boss by standing still. Every branch before 奥古斯丁,
// at Lv 40, and every class of no branch before chapter 1's first three bosses: never a step, turned to him, 普攻 held, each skill as it is ready. `--off`: without 被看准, to compare with (no checks).
// Each class and branch is a part of its own (balance.mjs plays them side by side).
import fs from 'node:fs';
import path from 'node:path';
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type DiffId, type Equip } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { inp, press, type Action } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBot } from '../../src/logic/bot';
import { fixSave } from '../../src/logic/gear';
import { botWear } from '../../src/logic/botGear';
import { barSkills, tidyBar } from '../../src/logic/skillbar';
import { awakeKey, awakeNow } from '../../src/logic/awake';
import { branchTally } from '../../src/logic/stats';
import { STORY } from '../../src/logic/story';
import { BRANCHES, CLS } from '../cls';

type Gear = 'adv' | 'rare' | 'own';
interface Cell { cls: string; b: string; what: string; won: number; tie: number; time: number; left: number; struck: number; eyed: number; most: number }
const EQ = DEFAULT_DATA.equipment as Equip[], GEAR: Record<Gear, string> = { adv: '高级', rare: '稀有', own: '穿齐专属' };
const SEEDS = (process.env.SEEDS || '1,2,3,4,5,6').split(',').map(Number), OFF = !!process.env.OFF;
/** [difficulty, gear, with the 觉醒, the most each branch may win of six, the most all together, a share]; no numbers: only written down. */
const RUNS: [DiffId, Gear, boolean, number?, number?][] = [['normal', 'adv', false, 1, 0.05], ['normal', 'adv', true, 3, 0.15], ['adventure', 'rare', false, 1], ['adventure', 'rare', true, 1], ['king', 'own', true, 2, 0.1], ['normal', 'rare', false], ['normal', 'rare', true], ['normal', 'own', false], ['normal', 'own', true]];
const label = ([d, g, a]: (typeof RUNS)[number]): string => `${DEFAULT_DATA.difficulty[d].name} ${GEAR[g]}${a ? ' 开觉醒' : ''}`;
/** [boss, level, the most a class may win of six]. 巴克 is down before he can look: only written down. */
const EARLY: [string, number, number?][] = [['hawk', 3, 3], ['buck', 6], ['harold', 10, 1]];

/** The save: Lv `lv` before dungeon `n` is cleared (after it: 冒险, 王者), what `gear` says worn at +0. */
function ready(b: BranchId | null, lv: number, n: number, gear: Gear | null): void {
  setBot(false); hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); if (OFF) W.D.hero.eyed.after = 1e9; if (process.env.AFTER) W.D.hero.eyed.after = Number(process.env.AFTER); if (process.env.PER) W.D.hero.eyed.per = Number(process.env.PER);
  Object.assign(save, newSave(CLS), { started: true, lv, cleared: n, branch: b }); save.flags.seen = Object.keys(STORY.lines); save.flags.awakened = lv >= 38;
  if (gear) {
    const own = (q: Equip): boolean => q.lv === lv && (!q.cls || q.cls === CLS), tier = gear === 'adv' ? 1 : 2;
    EQ.forEach((q, id) => { if ((own(q) && q.tier === tier && !q.branch && !q.set) || (gear === 'own' && ((q.tier === 4 && q.branch === b) || (q.set && DEFAULT_DATA.sets[q.set]?.branch === b)))) save.bag.push({ ...save.bag[0], id }); });
    botWear();
  } else { if (process.env.EG !== '0') EQ.forEach((q, id) => { if (q.lv <= lv && q.tier <= Number(process.env.EG ?? 1) - 1 && (!q.cls || q.cls === CLS) && !q.branch) save.bag.push({ ...save.bag[0], id }); }); botWear(); }
  fixSave(); tidyBar();
}

/** One fight: [won, both fell in the same moment, s, the share of his HP left]. */
function stand(n: number, seed: number, diff: DiffId, awake: boolean, skills: boolean): [boolean, boolean, number, number] {
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null });
  fixSeed(seed); resetRun(); game.dungeon = n; game.diff = diff; game.god = false; game.freeSkills = false; skipToRoom(W.D.dungeons[n].rooms.length - 1);
  const h = W.hero!, ak = awakeKey(), all = skills ? [...(awake && ak ? [ak] : []), ...barSkills().filter((k) => k !== 'guard' && k !== ak)] : []; h.hp = h.maxHp; h.mp = h.maxMp; let i = 0;
  const down = (): boolean => !!game.boss && (game.boss.dead || !!game.boss.end);
  for (; i < 180 / STEP && !h.dead && !down(); i++) {
    if (game.boss) {
      const d = Math.sign(game.boss.x - h.x) || 1; inp.pad = null; inp.held.atk = true;
      // (the 解放 as the state runs out; the state itself before anything, then whatever else is ready, in the bar's order, over and over while a blow is still out, as a player leaning on the keys does; no 格挡, that is no standing still)
      const free = ['idle', 'walk'].includes(h.state); if (free && h.face !== d) inp.pad = { x: d, y: 0, run: false }; /* (flow.ts reads the keys anew each step: `ax` set here would be gone) */ else if (free || (h.state === 'move' && h.face === d && i % 6 === 0)) { { const a = awakeNow(), k = all.find((q) => (a && q === ak ? !a.released && a.left < 5 : (h.cds[q] ?? 0) <= 0 && h.mp >= W.D.skills[q].mp)); if (k) press(k as Action); } }
    }
    tick(STEP);
  }
  inp.held.atk = false; inp.pad = null; inp.buf = null; const b = game.boss; return [down() && !h.dead, down() && !!h.dead, i * STEP, b ? Math.max(0, b.hp) / b.maxHp : 1];
}
function cell(b: BranchId | null, what: string, n: number, diff: DiffId, awake: boolean, set: () => void): Cell {
  let struck = 0, eyed = 0, most = 0;
  const r = SEEDS.map((s) => { set(); const x = stand(n, s, diff, awake, !!b); struck += branchTally.struck; eyed += branchTally.eyedHits; most = Math.max(most, branchTally.eyedMax); return x; });
  const mean = (i: 2 | 3): number => r.reduce((a, x) => a + x[i], 0) / r.length;
  return { cls: CLS, b: b ?? '', what, won: r.filter((x) => x[0]).length, tie: r.filter((x) => x[1]).length, time: mean(2), left: mean(3), struck: struck / r.length, eyed: eyed / r.length, most };
}
const at = (bid: string): number => DEFAULT_DATA.dungeons.findIndex((d) => d.boss === bid), AUG = at('augustine');
const late = (b: BranchId): Cell[] => RUNS.filter((_, i) => !process.env.ONLY || process.env.ONLY.split(',').includes(String(i))).map((r) => cell(b, label(r), AUG, r[0], r[2], () => ready(b, 40, r[0] === 'normal' ? AUG : AUG + 1, r[1])));
const early = (): Cell[] => EARLY.map(([bid, lv]) => cell(null, bid, at(bid), 'normal', false, () => ready(null, lv, at(bid), null)));

it('rooted: nobody wins standing still', () => {
  const only = process.env.PART?.split(/[\\/]/).pop();
  if (only) { const b = only.split('-')[1]; fs.writeFileSync(process.env.PART!, JSON.stringify(b === 'early' ? early() : late(b as BranchId))); return; }
  const cs: Cell[] = process.env.PARTS ? fs.readdirSync(process.env.PARTS).flatMap((f) => JSON.parse(fs.readFileSync(path.join(process.env.PARTS!, f), 'utf8')) as Cell[]) : [...BRANCHES.flatMap(late), ...early()];
  const N = SEEDS.length, bad: string[] = [], ids = Object.keys(DEFAULT_DATA.branches).filter((b) => cs.some((c) => c.b === b)), find = (b: string, w: string): Cell => cs.find((c) => c.b === b && c.what === w)!;
  const out = [`\n站着不动打奥古斯丁${OFF ? '（没有“被看准”）' : ''}：Lv40，不走一步，朝着他，按住普攻，技能好了就放；每格 ${N} 场，写的是赢几场，“+”后面是和他同时倒下几场`, `| 派 | ${RUNS.map(label).join(' | ')} |`, `|---|${RUNS.map(() => '---|').join('')}`];
  const said = (c: Cell): string => `${c.won}${c.tie ? `+${c.tie}` : ''}`;
  for (const b of ids) out.push(`| ${DEFAULT_DATA.branches[b as BranchId].name} | ${RUNS.map((r) => said(find(b, label(r)))).join(' | ')} |`);
  const sums = RUNS.map((r) => cs.filter((c) => c.what === label(r)).reduce((a, c) => a + c.won, 0)); out.push(`| 合起来（各 ${N * ids.length} 场） | ${sums.join(' | ')} |`);
  RUNS.forEach((r, i) => {
    if (r[3] !== undefined) for (const b of ids) if (find(b, label(r)).won > (r[3] * N) / 6) bad.push(`${DEFAULT_DATA.branches[b as BranchId].name}，${label(r)}：站着赢 ${find(b, label(r)).won} 场 > ${(r[3] * N) / 6}`);
    if (r[4] !== undefined && sums[i] > r[4] * N * ids.length) bad.push(`${label(r)}：合起来赢 ${sums[i]} / ${N * ids.length} 场 > ${r[4] * 100}%`);
  });
  const mean = (l: Cell[], f: (c: Cell) => number): string => (l.reduce((a, c) => a + f(c), 0) / l.length).toFixed(1);
  out.push('\n| 条件 | 一场多久（秒） | 他还剩几成血 | 挨几下 | 其中被看准 | 最多多疼 |', '|---|---|---|---|---|---|');
  for (const r of RUNS) { const l = cs.filter((c) => c.what === label(r)); out.push(`| ${label(r)} | ${mean(l, (c) => c.time)} | ${(Number(mean(l, (c) => c.left * 1000)) / 10).toFixed(0)}% | ${mean(l, (c) => c.struck)} | ${mean(l, (c) => c.eyed)} | +${(Math.max(...l.map((c) => c.most)) * 100).toFixed(0)}% |`); }
  const cls = [...new Set(cs.map((c) => c.cls))].sort((a, b) => Object.keys(DEFAULT_DATA.growth.cls).indexOf(a) - Object.keys(DEFAULT_DATA.growth.cls).indexOf(b)), early0 = (c: string, bid: string): Cell => cs.find((q) => q.cls === c && !q.b && q.what === bid)!;
  out.push(`\n第一章，没转职，同级普通装，只按住普攻；每格 ${N} 场`, `| 首领 | ${cls.join(' | ')} |`, `|---|${cls.map(() => '---|').join('')}`);
  for (const [bid, lv, most] of EARLY) { out.push(`| ${DEFAULT_DATA.bosses[bid].name}（Lv${lv}） | ${cls.map((c) => said(early0(c, bid))).join(' | ')} |`); if (most !== undefined) for (const c of cls) if (early0(c, bid).won > (most * N) / 6) bad.push(`${c}，${DEFAULT_DATA.bosses[bid].name}：站着赢 ${early0(c, bid).won} 场 > ${(most * N) / 6}`); }
  console.log(out.join('\n')); if (bad.length) console.log(bad.join('\n'));
  if (!OFF) expect(bad).toEqual([]);
});
