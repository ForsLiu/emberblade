// BACKLOG 100 (SPEC M3.6 验收 “修炼场”): with 学会全部技能 each branch's ten skills (the four common ones, its two basic ones,
// its signature skill and its three chapter-2 skills) are on the bar laid out by 整理, and each casts from its key; the
// other branches' four basic skills are in the skill page, and one dragged onto a slot casts from that key too; after
// the branch's own 修炼场 sequence (data/dojo.json `seq`) the stats have a row for every skill of it.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { BRANCH_IDS, clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { setBranch, skillSpec } from '../../src/logic/branch';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { barNow, dropSkill, keyAction, tidyLayout } from '../../src/logic/skillbar';
import { knows, learned } from '../../src/logic/absorb';
import { chargeNow } from '../../src/logic/draw';
import { swapOpen } from '../../src/logic/swap';
import { startRun } from '../../src/logic/dojoRun';
import { moveName, runStats } from '../../src/logic/stats';
import type { DojoStats } from '../../src/logic/dojoStats';

const S = DEFAULT_DATA.skills, B = DEFAULT_DATA.skillbar;
const seqOf = (b: BranchId): string[] => (DEFAULT_DATA.dojo.seq as Record<string, string>)[b].split(',').map((x) => x.trim());
/** Branch `b`'s twelve skills in the default order: the four common ones and 格挡 (BACKLOG 112), then its own (basic, signature, chapter 2, 觉醒技 since BACKLOG 113). */
const tenOf = (b: BranchId): SkillKey[] => B.order.filter((k) => (S[k].school === 'common' && S[k].cls !== 'gunner' && S[k].cls !== 'mage' && S[k].cls !== 'assassin' && S[k].cls !== 'knight') || S[k].school === b);
/** The other branches' basic skills (a level's or a star core's): kept in the skill page. */
/** Learned by a level or a chapter 1 star core (the chapter 2 cores teach by branch, SPEC M4 2.). */
const basicFrom = (k: SkillKey): boolean => { const f = S[k].from; return 'level' in f || ('core' in f && DEFAULT_DATA.dungeons.find((g) => g.boss === f.core)?.chapter === 1); };
const othersBasic = (b: BranchId): SkillKey[] => B.order.filter((k) => S[k].cls !== 'gunner' && S[k].cls !== 'mage' && S[k].cls !== 'assassin' && S[k].cls !== 'knight' && S[k].school !== 'common' && S[k].school !== b && basicFrom(k));

function fresh(b: BranchId): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, cleared: 5, lv: 20, branch: b });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(100); startDojo('town', true); setBranch(b);
}
beforeEach(() => fresh('blood'));
afterEach(() => { endDojo(); fixSeed(null); });

/** Presses the key of slot `i` as ui/controls.ts does (full MP, no cooldowns); what it started (a move, a charge, 换剑's panel). */
function slot(i: number): string | null {
  const h = W.hero!; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1;
  const a = keyAction(B.keys[i][0]); if (a) press(a); tick(STEP);
  const got = h.mkey ?? chargeNow()?.k ?? (swapOpen() ? 'swap' : h.state === 'guard' ? 'guard' : null);
  if (swapOpen()) press('swap'); // shut the panel again
  for (let i2 = 0; i2 < 120 && (h.mkey || chargeNow() || swapOpen() || h.state === 'guard'); i2++) tick(STEP); // play it out
  return got;
}

describe('修炼场, 学会全部技能 (SPEC M3.6 验收)', () => {
  for (const b of BRANCH_IDS.filter((x) => x !== 'cannon' && x !== 'clock' && x !== 'pistol' && x !== 'element' && x !== 'summon' && x !== 'chrono' && x !== 'raven' && x !== 'venom' && x !== 'hunter' && x !== 'paladin' && x !== 'judge' && x !== 'dragon' /* three of his seven so far: tests/sim/holy321.test.ts */)) { // (猎人: tests/sim/hunt289.test.ts) (毒牙: tests/sim/venom288.test.ts) (影舞者 has three of his seven so far: tests/sim/raven287.test.ts) (the 魔法师's have three of their seven so far: tests/sim/mage252.test.ts, mage253.test.ts, mage254.test.ts) the 剑士's three; the 枪手's have three of their seven so far (BACKLOG 207–209, tests/unit/gunner207.test.ts, tests/sim/gunner208.test.ts and gunner209.test.ts)
    it(`${b}: the twelve skills on the bar by 整理 (格挡 since BACKLOG 112, the 觉醒技 since 113), each casts from its key; the other branches' basic ones in the skill page`, () => {
      fresh(b);
      const ten = tenOf(b);
      expect(ten).toHaveLength(12);
      expect(ten.filter((k) => S[k].school === b).map((k) => (basicFrom(k) ? 'basic' : 'master' in S[k].from ? 'sig' : 'awaken' in S[k].from ? 'awake' : 'ch2')).sort())
        .toEqual(['awake', 'basic', 'basic', 'ch2', 'ch2', 'ch2', 'sig']);
      expect(DEFAULT_DATA.branches[b].sig).toBe(ten.find((k) => 'master' in S[k].from));
      expect(save.bar).toEqual([...ten, ...Array(2).fill(null)]); expect(barNow()).toEqual(tidyLayout());
      // each one casts from its slot's key (降灵 takes the circle laid by the 冰魂阵 before it: 冰魂阵 is cast first)
      if (b === 'rune') expect(slot(ten.indexOf('iceCircle'))).toBe('iceCircle');
      ten.forEach((k, i) => expect(slot(i), `${k} on ${B.labels[i]}`).toBe(k));
      // the other branches' four basic ones: learned (学会全部技能 and the levels), not on the bar, not cast
      const others = othersBasic(b);
      expect(others).toHaveLength(4);
      for (const k of others) { expect(learned(k), k).toBe(true); expect(knows(k), k).toBe(true); expect(save.bar, k).not.toContain(k); }
      // one dragged onto an empty slot (Ctrl) casts from it; another dragged over one of the twelve (Y) casts there and the
      // skill it pushed off goes to the skill page (Y holds the 觉醒技 since BACKLOG 113, so Ctrl is the first empty one)
      const Y = B.labels.indexOf('Y'), C = B.labels.indexOf('Ctrl'), [o1, o2] = others;
      expect(dropSkill(o1, -1, C)).toBe(true); expect(slot(C), `${o1} on Ctrl`).toBe(o1);
      expect(dropSkill(o2, -1, Y)).toBe(true); expect(slot(Y), `${o2} on Y`).toBe(o2);
      expect(barNow().filter(Boolean)).toHaveLength(13);
    });

    it(`${b}: after its 修炼场 sequence the stats have a row for every skill of it`, () => {
      fresh(b); setHeroLv(DEFAULT_DATA.dojo.seqLv); setHeroSw({ noCd: false, infMp: true });
      const seq = seqOf(b), ids = [...new Set(seq.map((s) => s.split(':')[0]).filter((s): s is SkillKey => s in S))];
      expect(ids.length).toBeGreaterThanOrEqual(10);
      let out: DojoStats | null = null;
      startRun({ seq, seconds: 60, post: 'boss' }, (s) => { out = s; });
      for (let i = 0; i < 60 * 6 * 60 && !out; i++) tick(STEP); // the 修炼场 clock stops in hit-stop: as pace.test, room to spare
      expect(out).not.toBeNull();
      const used = runStats().moves;
      for (const k of ids) {
        // every skill was cast (降灵, 换剑 too); every one that hurts has a damage row in the 修炼场 stats
        expect(used[k]?.uses ?? 0, `${b}: ${k} cast`).toBeGreaterThan(0);
        if (skillSpec(k)!.ways.length) expect(out!.moves[k]?.dmg ?? 0, `${b}: ${k} damage row`).toBeGreaterThan(0);
        else expect(out!.moves[k], `${b}: ${k} deals none`).toBeUndefined();
      }
      expect(out!.moves.atk1?.hits ?? 0).toBeGreaterThan(0);
    });

    it(`${b}: after its 觉醒 sequence (seqAwake) and 格挡, the stats have a row for 格挡, the 觉醒技 and its 解放 apart (SPEC M4 验收, BACKLOG 121)`, () => {
      fresh(b); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setHeroSw({ noCd: false, infMp: true });
      const seq = [...(DEFAULT_DATA.dojo.seqAwake as Record<string, string>)[b].split(',').map((x) => x.trim()), 'guard'];
      const k = seq.find((x) => x in S && S[x as SkillKey].awaken) as SkillKey;
      expect(k, `${b}: seqAwake has the 觉醒技`).toBeTruthy();
      let out: DojoStats | null = null;
      startRun({ seq, seconds: 60, post: 'boss' }, (s) => { out = s; });
      for (let i = 0; i < 60 * 6 * 60 && !out; i++) tick(STEP);
      expect(out).not.toBeNull();
      const used = runStats().moves;
      for (const r of ['guard', k, `${k}.unleash`]) expect(used[r]?.uses ?? 0, `${b}: ${r} used`).toBeGreaterThan(0);
      // the 修炼场 table: 格挡 has its row (no damage of its own), the state and the 解放 each a damage row of their own
      expect(out!.moves.guard, `${b}: 格挡 row`).toEqual({ hits: 0, dmg: 0, share: 0 });
      expect(out!.moves[k]?.dmg ?? 0, `${b}: ${k} damage row`).toBeGreaterThan(0);
      expect(out!.moves[`${k}.unleash`]?.dmg ?? 0, `${b}: ${k}.unleash damage row`).toBeGreaterThan(0);
      // stats().moves has the same two rows (BACKLOG 244; one, under the 觉醒技, before)
      for (const r of [k, `${k}.unleash`]) expect(used[r].dmg, `${b}: ${r}`).toBe(out!.moves[r].dmg);
      expect(moveName(`${k}.unleash`)).toBe(S[k].unleash!.name);
    });
  }
});
