// BACKLOG 138 (SPEC M5 验收“装备的平衡”): the equipment table of `npm run balance -- dojo`. The sequence bot (the same
// loop as dojo.sim.ts) at data/dojo.json `gear.lv`, the weapon at +`gear.plus`, `gear.seconds` on the boss-size post (on
// `gear.crowd` small posts for `seqCrowd`), fixed seed, real cooldowns. The base (底子) is 同档稀有: every slot the Lv40
// rare, the weapon the rare of the same item level as the 史诗 it is set against.
// Checks: each 史诗 on its sequence (`gear.epics`; a 通用 one on every branch, a branch's own on that branch) deals 15 % to
// 80 % more per second than its base; each 5 件 防具 set (on `seqCrowd`): its skill's mean damage per cast (the skill's own
// and what the set adds under its name) at least 1.3 × with 3 pieces, the whole sequence at most 1.6 × per second without
// the set; each branch in its own two sets (5 + 3) and one of its own 史诗 on `seqAwake` (each branch's stronger one side by
// side, and each branch's weaker one): the highest at most 1.25 × the lowest.
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { BRANCH_IDS, clone, DEFAULT_DATA, SET_SLOTS, SLOTS, type BranchId, type Equip, type Slot } from '../../src/logic/data';
import { W, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, setGear, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { setBranch } from '../../src/logic/branch';
import { runStats } from '../../src/logic/stats';
import { setsNow, epicNow } from '../../src/logic/sets';

type SeqKey = 'seq' | 'seqAwake' | 'seqDraw' | 'seqBreak' | 'seqCrowd';
const G = DEFAULT_DATA.dojo.gear, EQ = DEFAULT_DATA.equipment as Equip[], BR: Record<BranchId, string> = { blood: '血刃', rune: '灵阵师', saint: '剑圣' };
const seqOf = (k: SeqKey, b: BranchId): string[] => (DEFAULT_DATA.dojo[k] as Record<BranchId, string>)[b].split(',').map((s) => s.trim()).filter(Boolean);
const rare = (slot: Slot, lv: number): number => { const i = EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === lv); if (i < 0) throw new Error(`no rare ${slot} Lv${lv}`); return i; };
const epicId = (fx: string): number => EQ.findIndex((q) => q.tier === 4 && q.fx === fx);
const setPieces = (set: string): number[] => EQ.map((q, i) => (q.set === set ? i : -1)).filter((i) => i >= 0);

interface Gear { weapon?: number; weaponLv?: number; pieces?: number[] }
interface Out { dps: number; total: number; moves: Record<string, { dmg: number }>; uses: Record<string, number>; interrupts: number; sets: string; epic: string | null }

function run(b: BranchId, seqKey: SeqKey, g: Gear): Out {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); hooks.writeSave = () => {};
  fixSeed(Number(process.env.SEED ?? 1)); startDojo('title', true); setHeroLv(G.lv); setBranch(b);
  for (const slot of SLOTS) setGear(slot, rare(slot, G.lv));
  setGear('weapon', g.weapon ?? rare('weapon', g.weaponLv ?? G.lv));
  for (const i of g.pieces ?? []) setGear(EQ[i].slot, i);
  setLv(G.plus);
  const crowd = seqKey === 'seqCrowd';
  let done = false;
  startRun({ seq: seqOf(seqKey, b), seconds: G.seconds, post: crowd ? 'mob' : 'boss', posts: crowd ? G.crowd : 1, hitBack: seqKey === 'seqBreak' }, () => { done = true; });
  const uses0 = { ...runStats().moves };
  for (let i = 0; i < G.seconds * 600 && !done; i++) tick(STEP);
  expect(done).toBe(true);
  const x = dojoExport(), st = runStats(), sets = Object.entries(setsNow()).map(([k, v]) => `${W.D.sets[k].name}${v.on}`).join(' '), epic = epicNow();
  const uses = Object.fromEntries(Object.entries(st.moves).map(([k, m]) => [k, m.uses - (uses0[k]?.uses ?? 0)]));
  fixSeed(null); setBranch(null);
  return { dps: x.dps, total: x.total, moves: x.moves, uses, interrupts: x.interrupts, sets, epic };
}
const pct = (a: number, b: number): string => `${a >= b ? '+' : ''}${((a / b - 1) * 100).toFixed(1)}%`;

it('装备的平衡: each 史诗 on its sequence 15 %–80 % over its base (同档稀有)', () => {
  console.log(`\n修炼场·史诗（Lv${G.lv}，全身 Lv${G.lv} 稀有，武器 +${G.plus}，底子是同等级的稀有武器，首领体型木桩（seqCrowd 是 ${G.crowd} 个小怪木桩），${G.seconds} 秒，种子 1）`);
  console.log('| 史诗 | 分支 | 序列 | 底子每秒 | 史诗每秒 | 比底子 | 史诗名下的伤害 | 打断 |\n|---|---|---|---|---|---|---|---|');
  const bases = new Map<string, Out>();
  for (const [fx, seqKey] of Object.entries(G.epics)) {
    const i = epicId(fx), q = EQ[i]; expect(i, fx).toBeGreaterThanOrEqual(0);
    for (const b of q.branch ? [q.branch as BranchId] : BRANCH_IDS) {
      const key = `${b}/${seqKey}/${q.lv}`;
      if (!bases.has(key)) bases.set(key, run(b, seqKey as SeqKey, { weaponLv: q.lv }));
      const base = bases.get(key)!, r = run(b, seqKey as SeqKey, { weapon: i });
      expect(r.epic, `${q.name} worn`).toBe(fx);
      const own = r.moves[q.name]?.dmg ?? 0, ratio = r.dps / base.dps;
      console.log(`| ${q.name} | ${BR[b]} | ${seqKey} | ${base.dps.toFixed(1)} | ${r.dps.toFixed(1)} | ${pct(r.dps, base.dps)} | ${own}（${((own / r.total) * 100).toFixed(1)}%） | ${base.interrupts} → ${r.interrupts} |`);
      expect.soft(ratio, `${q.name} (${b}, ${seqKey}) over its base`).toBeGreaterThanOrEqual(1.15);
      expect.soft(ratio, `${q.name} (${b}, ${seqKey}) over its base`).toBeLessThanOrEqual(1.8);
    }
  }
});

it('装备的平衡: each 5 件 set on seqCrowd: its skill ≥ 1.3 × per cast over 3 件, the sequence ≤ 1.6 × without', () => {
  console.log(`\n修炼场·防具套 5 件（seqCrowd：${G.crowd} 个小怪木桩，Lv${G.lv}，其余照上表）`);
  console.log('| 套装 | 分支 | 那一招 | 3 件每次施放 | 5 件每次施放 | 5 件 / 3 件 | 不穿每秒 | 5 件每秒 | 5 件 / 不穿 |\n|---|---|---|---|---|---|---|---|---|');
  for (const [id, s] of Object.entries(DEFAULT_DATA.sets)) {
    if (s.kind !== 'armor') continue;
    const pieces = setPieces(id), slots = SET_SLOTS.armor as readonly Slot[];
    expect(pieces.length, id).toBe(5);
    const three = pieces.filter((i) => slots.indexOf(EQ[i].slot) < 3);
    for (const b of s.branch ? [s.branch as BranchId] : BRANCH_IDS) {
      const none = run(b, 'seqCrowd', {}), r3 = run(b, 'seqCrowd', { pieces: three }), r5 = run(b, 'seqCrowd', { pieces });
      const per = (r: Out): number => ((r.moves[s.skill]?.dmg ?? 0) + (r.moves[s.name]?.dmg ?? 0)) / Math.max(1, r.uses[s.skill] ?? 0);
      const p3 = per(r3), p5 = per(r5), deals = p3 > 0 && !G.buffSets.includes(id);
      console.log(`| ${s.name} | ${BR[b]} | ${s.skill}（${r3.uses[s.skill] ?? 0} / ${r5.uses[s.skill] ?? 0} 次） | ${p3.toFixed(0)} | ${p5.toFixed(0)} | ${deals ? (p5 / p3).toFixed(3) : '—'} | ${none.dps.toFixed(1)} | ${r5.dps.toFixed(1)} | ${(r5.dps / none.dps).toFixed(3)} |`);
      // a set whose 5 件 changes what the skill does to the others, not its own hits (`buffSets`: 血誓部), the sequence check only
      if (deals) expect.soft(p5 / p3, `${s.name} (${b}): ${s.skill} per cast, 5 件 / 3 件`).toBeGreaterThanOrEqual(1.3);
      expect.soft(r5.dps / none.dps, `${s.name} (${b}): seqCrowd, 5 件 / none`).toBeLessThanOrEqual(1.6);
    }
  }
});

it('装备的平衡: each branch in its own two sets and one of its own 史诗 on seqAwake, the highest ≤ 1.25 × the lowest', () => {
  console.log(`\n修炼场·三派专属（seqAwake，首领体型木桩，防具套 5 件 + 首饰套 3 件 + 一把专属史诗，Lv${G.lv}）`);
  console.log('| 分支 | 套装 | 史诗 | 每秒伤害 |\n|---|---|---|---|');
  const rows: { b: BranchId; name: string; dps: number }[] = [];
  for (const b of BRANCH_IDS) {
    const own = Object.keys(DEFAULT_DATA.sets).filter((k) => DEFAULT_DATA.sets[k].branch === b).flatMap(setPieces);
    for (const i of EQ.map((q, j) => (q.tier === 4 && q.branch === b ? j : -1)).filter((j) => j >= 0)) {
      const r = run(b, 'seqAwake', { weapon: i, pieces: own });
      console.log(`| ${BR[b]} | ${r.sets} | ${EQ[i].name} | ${r.dps.toFixed(1)} |`);
      rows.push({ b, name: EQ[i].name, dps: r.dps });
    }
  }
  // whichever of its own two 史诗 each branch wears: the best of each branch side by side, and the worst
  for (const pick of [Math.max, Math.min]) {
    const per = BRANCH_IDS.map((b) => pick(...rows.filter((r) => r.b === b).map((r) => r.dps))), hi = Math.max(...per), lo = Math.min(...per), what = pick === Math.max ? '各派较强的一把' : '各派较弱的一把';
    console.log(`${what}：最高 / 最低 ${(hi / lo).toFixed(3)}`);
    expect.soft(hi / lo, `seqAwake in the own gear (${what}): highest ≤ 1.25 × lowest`).toBeLessThanOrEqual(1.25);
  }
});
