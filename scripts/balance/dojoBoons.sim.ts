// BACKLOG 158 (SPEC M5.5 验收“平衡” 修炼场): each 残光 alone, on the sequence data/dojo.json `gear.boons` gives it (the same
// loop, level, gear and seconds as the equipment table: dojoGear.sim.ts's base, all Lv40 稀有, weapon +8), against the same
// sequence without it. A 通用 one on every branch, a branch's own on that branch. Check: at most +60 % damage a second (no
// 残光 stands far above the rest), 连冲 and 追光 not under their floor (BACKLOG 161b), and each one went off. Printed: the share, how often it went off.
// 迸光 needs kills: its posts have HP and stand up again at once. 碎星 only quickens cooldowns: its gain is in the skills cast.
import { expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type BranchId, type Equip } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { dojoExport, posts, setGear, setHeroLv, setLv } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { isSkillKey, setBranch } from '../../src/logic/branch';
import { boons } from '../../src/logic/boons';
import { go } from '../../src/logic/combat';
import { press } from '../../src/logic/input';
import { guardPerfect, startGuard } from '../../src/logic/guard';
import { learned } from '../../src/logic/absorb';
import { placeNew } from '../../src/logic/skillbar';
import { BRANCHES, CLS } from '../cls';

const G = DEFAULT_DATA.dojo.gear, EQ = DEFAULT_DATA.equipment as Equip[], MAX = 0.6;
/** SPEC M6 验收 (BACKLOG 161b): on one target 连冲 costs next to nothing and 追光 is worth taking. */
const LEAST: Record<string, number> = { dashChain: -0.05, chaseLight: 0.03 };
type Way = (typeof G.boons)[string];
/** The branch's sequence with the boon's own action put in (`add` after every `every` steps), without its `skip`, 拔刀术 held `hold` s. */
function steps(w: Way, b: BranchId): string[] {
  const base = ((DEFAULT_DATA.dojo[w.seq] as Partial<Record<BranchId, string>>)[b] ?? '').split(',').map((s) => s.trim()).filter((s) => s && s !== w.skip).map((s) => (w.hold && s.startsWith('draw:') ? `draw:${w.hold}` : s));
  if (!w.add) return base;
  const add = w.add.split(','), n = w.every ?? base.length;
  return base.flatMap((s, i) => ((i + 1) % n === 0 || (base.length < n && i === base.length - 1) ? [s, ...add] : [s]));
}
let next = 0, dashCast = -1;
/**
 * Between the sequence's steps, with the boon and without it alike: a 完美格挡 every `dojo.hitBack.every` s, whatever the hero is
 * doing on the ground (the most a person could get off a post swinging back; the sequence bot cannot time one itself);
 * 攻击 again once in each 冲刺斩's cancel window.
 */
function between(w: Way): void {
  const h = W.hero!, e = posts()[0];
  if (w.press === 'guard' && game.time >= next && ['idle', 'walk', 'run', 'move'].includes(h.state)) { next = game.time + DEFAULT_DATA.dojo.hitBack.every; h.face = e.x >= h.x ? 1 : -1; startGuard(h); guardPerfect(h); }
  if (w.press === 'chain' && h.mkey === 'dash' && h.cast !== dashCast && h.mt >= h.move!.cancel - 0.02) { dashCast = h.cast; press('atk'); }
}
function run(b: BranchId, w: Way, on: string[], seed = Number(process.env.SEED ?? 1)): { dps: number; n: number } {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(CLS), { started: true }); hooks.writeSave = () => {};
  fixSeed(seed); startDojo('title', true); setHeroLv(G.lv); setBranch(b);
  const seq = steps(w, b), crowd = w.seq === 'seqCrowd';
  for (const k of seq.map((s) => s.split(':')[0])) if (isSkillKey(k) && learned(k)) placeNew(k);
  for (const slot of SLOTS) setGear(slot, EQ.findIndex((q) => q.slot === slot && q.tier === 2 && q.lv === G.lv && (CLS !== 'mage' || !q.cls || q.cls === CLS) /* its own 法杖 (BACKLOG 274) */));
  setLv(G.plus);
  let done = false; next = 0; dashCast = -1;
  startRun({ seq, seconds: G.seconds, post: crowd ? 'mob' : 'boss', posts: crowd ? G.crowd : 1, gap: w.gap, hitBack: w.seq === 'seqBreak' }, () => { done = true; });
  boons.dojo = [...on]; boons.tally = {};
  if (w.hp) for (const e of posts()) { e.post!.hp = w.hp; e.hp = e.maxHp = w.hp; }
  for (let i = 0; i < G.seconds * 600 && !done; i++) {
    between(w);
    tick(STEP);
    if (w.hp) for (const e of posts()) if (e.dead) { e.dead = false; e.hp = e.maxHp; e.x = e.post!.hx; go(e, 'idle'); }
  }
  expect(done).toBe(true);
  const out = { dps: dojoExport().dps, n: on.length ? boons.tally[on[0]]?.n ?? 0 : 0 };
  fixSeed(null); setBranch(null); boons.dojo = [];
  return out;
}

/** The branches the 残光 are made for: the 枪手's hang on their moves with BACKLOG 212 (their other sequences come then). */
const READY = BRANCHES.filter((b) => (DEFAULT_DATA.dojo.seqCrowd as Partial<Record<BranchId, string>>)[b]);
it.skipIf(!READY.length)('残光: each alone at most +60 % a second on its sequence (SPEC M5.5 验收“平衡”)', () => {
  console.log(`\n修炼场·残光（Lv${G.lv}，全身 Lv${G.lv} 稀有，武器 +${G.plus}，${G.seconds} 秒，种子 1；各在 data/dojo.json \`gear.boons\` 那条序列上，单独一团对不吸）`);
  console.log('| 残光 | 分支 | 序列 | 不吸每秒 | 吸了每秒 | 提高 | 触发次数 |\n|---|---|---|---|---|---|---|');
  for (const [id, B] of Object.entries(DEFAULT_DATA.well.boons)) {
    if (process.env.ONLY && !process.env.ONLY.split(',').includes(id)) continue; // `--only spareParts,tighten`: while tuning
    const w = G.boons[id]; expect(w, `${B.name}: a sequence in dojo.json gear.boons`).toBeDefined();
    for (const b of READY.filter((x) => (!B.branch || x === B.branch) && (DEFAULT_DATA.dojo[w.seq] as Partial<Record<BranchId, string>>)[x] /* the 魔法师 has no `seqBreak`, `seqDraw` (BACKLOG 269) */)) {
      const base = run(b, w, []), r = run(b, w, [id]), up = r.dps / base.dps - 1;
      console.log(`| ${B.name} | ${DEFAULT_DATA.branches[b].name} | ${w.seq}${w.add ? ` + ${w.add}` : ''}${w.hold ? `（按住 ${w.hold} 秒）` : ''} | ${base.dps.toFixed(1)} | ${r.dps.toFixed(1)} | ${up >= 0 ? '+' : ''}${(up * 100).toFixed(1)}% | ${r.n} |`);
      expect.soft(up, `${B.name} (${b})`).toBeLessThanOrEqual(MAX);
      if (id in LEAST) { // over seeds 1–3: one seed's crits alone move it by a few per cent
        const ups = [1, 2, 3].map((n) => run(b, w, [id], n).dps / run(b, w, [], n).dps - 1), mean = ups.reduce((a, x) => a + x, 0) / ups.length;
        console.log(`  ${B.name} ${DEFAULT_DATA.branches[b].name}，种子 1–3：${ups.map((x) => (x * 100).toFixed(1) + '%').join('、')}，平均 ${(mean * 100).toFixed(1)}%`);
        expect.soft(mean, `${B.name} (${b}) at least, seeds 1–3`).toBeGreaterThanOrEqual(LEAST[id]);
      }
      expect.soft(r.n, `${B.name} (${b}) went off`).toBeGreaterThan(0);
    }
  }
});
