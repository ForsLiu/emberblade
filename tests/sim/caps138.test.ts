// BACKLOG 138, SPEC M5 验收“三速、范围、伤害的上限”: each branch on its `seqAwake` in its own two sets (防具套 5 件, 首饰套
// 3 件) and each of its own two 史诗, then with each of the four 通用 防具套 5 件 in place of its own and each of the four 通用 史诗 in place
// of its own (paired: the i-th set with the i-th 史诗), at speeds and 技能范围 +300 % and +1000 % for 60 s (no cooldowns,
// unlimited mana, as the M3.6 and M4 checks in pace.test.ts): no errors, no move landing fewer hits than at 0 %, and the
// numbers add up (the total is the sum of the moves, the hits are the direct hits, the ways add up, no crit). One exception:
// 剑圣's 万剑齐发 with 白冠 (see below).
import { describe, it, expect } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SLOTS, type BranchId, type Equip, type Slot } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSeed } from '../../src/logic/rng';
import { setAttrs, setGear, setHeroLv, setHeroSw, setLv } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { setsNow, epicNow } from '../../src/logic/sets';
import { startRun } from '../../src/logic/dojoRun';
import { boons } from '../../src/logic/boons';
import type { DojoStats } from '../../src/logic/dojoStats';

const EQ = DEFAULT_DATA.equipment as Equip[], G = DEFAULT_DATA.dojo.gear;
const ids = (f: (q: Equip) => boolean): number[] => EQ.map((q, i) => (f(q) ? i : -1)).filter((i) => i >= 0);
const setIds = (set: string): number[] => ids((q) => q.set === set);
const rare = (slot: Slot, lv = G.lv): number => ids((q) => q.slot === slot && q.tier === 2 && q.lv === lv)[0];
const GEN_SETS = Object.keys(DEFAULT_DATA.sets).filter((k) => DEFAULT_DATA.sets[k].kind === 'armor' && !DEFAULT_DATA.sets[k].branch);
const GEN_EPICS = ids((q) => q.tier === 4 && !q.branch && q.cls === 'swordsman'); // (the 枪手's four: BACKLOG 212)
const seqOf = (b: BranchId): string[] => (DEFAULT_DATA.dojo.seqAwake as Record<string, string>)[b].split(',').map((x) => x.trim());

function bot(b: BranchId, gear: number[], all: number, lv = G.lv, on: string[] = [], seq = seqOf(b)): DojoStats {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, branch: b, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false; inp.buf = null; hooks.writeSave = () => {};
  fixSeed(67); startDojo('town', true); setBranch(b); setHeroLv(lv);
  for (const slot of SLOTS) setGear(slot, rare(slot, lv));
  for (const i of gear) setGear(EQ[i].slot, i);
  setLv(G.plus);
  setAttrs({ aspd: all, cspd: all, ms: all, range: all, crit: -10 }); setHeroSw({ noCd: true, infMp: true });
  let out: DojoStats | null = null;
  startRun({ seq, seconds: 60, post: 'boss' }, (s) => { out = s; });
  boons.dojo = [...on]; boons.tally = {};
  for (let i = 0; i < 60 * 6 * 60 && !out; i++) tick(STEP);
  expect(out).not.toBeNull();
  return out!;
}

describe('M5 gear, very fast: speeds and range +300 % and +1000 % for 60 s, every branch (SPEC M5 验收)', () => {
  expect(GEN_SETS).toHaveLength(4); expect(GEN_EPICS).toHaveLength(4);
  for (const b of ['blood', 'rune', 'saint'] as const) {
    const ownSets = Object.keys(DEFAULT_DATA.sets).filter((k) => DEFAULT_DATA.sets[k].branch === b);
    const ownArmor = ownSets.find((k) => DEFAULT_DATA.sets[k].kind === 'armor')!, ownAcc = ownSets.find((k) => DEFAULT_DATA.sets[k].kind === 'acc')!;
    const kits: [string, number[]][] = ids((q) => q.tier === 4 && q.branch === b).map((e) => [`${b}: own sets and ${EQ[e].name}`, [...setIds(ownArmor), ...setIds(ownAcc), e]]);
    GEN_SETS.forEach((s, i) => kits.push([`${b}: ${DEFAULT_DATA.sets[s].name} 5 件 and ${EQ[GEN_EPICS[i]].name}`, [...setIds(s), ...setIds(ownAcc), GEN_EPICS[i]]]));
    for (const [name, gear] of kits) {
      it(`${name}: no errors, as many hits per move, the numbers add up`, () => {
        const base = bot(b, gear, 0);
        // the kit is on: the armor set at 5, the accessory set at 3, the 史诗 working
        const sets = setsNow(), armor = gear.map((i) => EQ[i].set).find((s) => s && DEFAULT_DATA.sets[s].kind === 'armor')!;
        expect(sets[armor]?.on, `${name}: armor set`).toBe(5); expect(sets[ownAcc]?.on, `${name}: 首饰套`).toBe(3);
        expect(epicNow(), `${name}: 史诗`).toBe(EQ[gear[gear.length - 1]].fx);
        for (const all of [3, 10]) {
          const s = bot(b, gear, all);
          expect(s.total).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
          for (const [k, m] of Object.entries(base.moves)) {
            // 万剑齐发 sends what the state stored: with 白冠 2 件 the 换剑 volley is held to once every `swapGap` s of game time
            // (SPEC M5 10.), so faster, the sequence lets go sooner with a sword or two fewer stored (QUESTIONS Q140)
            if (k === 'swordField.unleash' && b === 'saint') { expect(s.moves[k]?.hits ?? 0, `${name}: ${k} at +${all * 100}%`).toBeGreaterThanOrEqual(Math.floor(m.hits * 0.9)); continue; }
            expect(s.moves[k]?.hits ?? 0, `${name}: ${k} at +${all * 100}%`).toBeGreaterThanOrEqual(m.hits);
          }
          expect(s.total).toBeGreaterThan(base.total);
          expect(s.direct.hits).toBe(Object.values(s.moves).reduce((a, m) => a + m.hits, 0));
          expect([s.direct.crits, s.direct.avg.crit]).toEqual([0, 1]);
          const w = s.ways, three = w.direct.dmg + w.dot.dmg + w.pct.dmg;
          expect(three).toBeLessThanOrEqual(s.total); expect(s.total).toBeLessThanOrEqual(three + w.other.dmg);
        }
      }, 20_000); // three 60 s fights each: at ~5 s on a CI runner the default 5 s budget is too tight (BACKLOG 140)
    }
  }
});

// BACKLOG 151 (SPEC M5.5 5. 验收): the same with the hero at Lv50 in the whole Lv50 稀有 set (+8), no set or 史诗
describe('Lv50 稀有, very fast: speeds and range +300 % and +1000 % for 60 s, every branch (BACKLOG 151)', () => {
  for (const b of ['blood', 'rune', 'saint'] as const) {
    it(`${b}: no errors, as many hits per move, the numbers add up`, () => {
      const base = bot(b, [], 0, 50);
      expect(SLOTS.map((s) => EQ[save.bag[save.worn[s]].id]).every((q) => q.lv === 50 && q.tier === 2)).toBe(true);
      expect(save.lv).toBe(50);
      for (const all of [3, 10]) {
        const s = bot(b, [], all, 50);
        expect(s.total).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
        for (const [k, m] of Object.entries(base.moves)) {
          // 万剑齐发 sends what the state stored when 解放 is pressed: at +1000 % the sequence gets to 解放 with one sword fewer
          // stored (57 → 56, 267 damage a sword both times; the Lv40 稀有 set without sets does the same, so it is the speed's
          // timing, not this gear; no 白冠 here, so not Q140's `swapGap`): at most one sword fewer (QUESTIONS Q155 第 5 条)
          const low = k === 'swordField.unleash' && b === 'saint' ? m.hits - 1 : m.hits;
          expect(s.moves[k]?.hits ?? 0, `${b}: ${k} at +${all * 100}%`).toBeGreaterThanOrEqual(low);
        }
        expect(s.total).toBeGreaterThan(base.total);
        expect(s.direct.hits).toBe(Object.values(s.moves).reduce((a, m) => a + m.hits, 0));
        expect([s.direct.crits, s.direct.avg.crit]).toEqual([0, 1]);
      }
    }, 20_000);
  }
});

// BACKLOG 159 (SPEC M5.5 验收“巡井和残光”): the same with four 残光 on, the branch's own two and two shared ones that this
// sequence sets off by itself (拔刀术 held for 蓄锋, as the 修炼场's 残光 table does)
describe('four 残光, very fast: speeds and range +300 % and +1000 % for 60 s, every branch (BACKLOG 159)', () => {
  const ON: Record<string, string[]> = { blood: ['bleedOut', 'bloodDebt'], rune: ['circleBack', 'circleEye'], saint: ['swordCall', 'edgeHold'] };
  const hold = G.boons.edgeHold.hold!;
  for (const b of ['blood', 'rune', 'saint'] as const) {
    it(`${b}: no errors, as many hits per move, every 残光 went off, the numbers add up`, () => {
      const on = [...ON[b], 'chaseLight', 'beads'], one = seqOf(b).map((s) => (s.startsWith('draw:') ? `draw:${hold}` : s));
      // 血债 goes off as a 鲜血链接 line snaps; with no cooldowns the loop would tie it again for ever, so it is cast in one loop of many
      const seq = b === 'blood' ? [...one, ...Array.from({ length: 40 }, () => one.filter((s) => s !== 'bloodLink')).flat()] : one;
      const base = bot(b, [], 0, G.lv, on, seq);
      for (const all of [0, 3, 10]) {
        const s = all ? bot(b, [], all, G.lv, on, seq) : base;
        for (const id of on) expect(boons.tally[id]?.n ?? 0, `${id} at +${all * 100}%`).toBeGreaterThan(0);
        for (const [k, m] of Object.entries(base.moves)) {
          const low = k === 'swordField.unleash' && b === 'saint' ? m.hits - 1 : m.hits; // one sword fewer stored, as in the Lv50 check above (QUESTIONS Q155 第 5 条)
          expect(s.moves[k]?.hits ?? 0, `${b}: ${k} at +${all * 100}%`).toBeGreaterThanOrEqual(low);
        }
        expect(s.total).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
        expect(s.direct.hits).toBe(Object.values(s.moves).reduce((a, m) => a + m.hits, 0));
        if (all) expect(s.total).toBeGreaterThan(base.total);
      }
      boons.dojo = [];
    }, 20_000);
  }
});
