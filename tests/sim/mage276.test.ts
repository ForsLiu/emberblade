// BACKLOG 276: what the bots do with the gear and the 残光 of a 魔法师. In 共鸣核心 with 立约人 5 件 they put one of each kind out before a third of any (the net counts the kinds);
// with 归巢 they go on calling when their share is held; with 连冲 they run in at a crowd and strike on from the run. Without the 残光: none of it.
import { afterEach, beforeEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, keys, press, tap } from '../../src/logic/input';
import { rating, startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { bondOf, heldShare } from '../../src/logic/bond';
import { netNow } from '../../src/logic/resonate';
import { placeNew } from '../../src/logic/skillbar';
import { mageAttacks, magePick } from '../../src/logic/mageBot';
import { boons as state } from '../../src/logic/boons';
import type { Mon } from '../../src/logic/types';

const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
function fresh(b: BranchId, set = '', boons: string[] = []): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); hooks.writeSave = () => {}; fixSeed(276); startDojo('town', true); setClass('mage'); setBranch(b); W.ents = []; W.nums = []; W.projs = [];
  W.D.equipment.flatMap((q, i) => (set && q.set === set ? [i] : [])).forEach((i) => { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[i].slot] = save.bag.length - 1; });
  setHeroLv(40); setHeroSw({ learnAll: true }); steps(1); Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6 }); for (const k in h().cds) h().cds[k] = 0; state.dojo = [...boons]; state.tally = {};
}
beforeEach(() => overrideRandom(() => 0.5));
afterEach(() => { keys.ArrowRight = keys.ArrowLeft = false; tap.runDir = 0; state.dojo = []; overrideRandom(null); fixSeed(null); endDojo(); inp.pad = null; W.D = clone(DEFAULT_DATA); });
function mon(dx: number): Mon { const m = makeMon('skeleton', h().x + dx, h().y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9 }); W.ents.push(m); return m; }
const cast = (k: SkillKey): void => { h().cds[k] = 0; h().mp = h().maxMp; press(k); steps(50); };
const only = (...ks: string[]): void => { ks.forEach((k) => placeNew(k as SkillKey)); for (const k of Object.keys(W.D.skills)) h().cds[k] = ks.includes(k) ? 0 : 99; h().mp = h().maxMp; };

it('立约人 5 件 in 共鸣核心: a kind that is not out before more of one that is', () => {
  fresh('summon', 'covenant'); mon(60); cast('resonate'); expect(netNow()).toBeTruthy(); cast('thunderbird'); expect(bondOf('thunderbird').length).toBeGreaterThan(0);
  only('thunderbird', 'salamander'); expect(magePick(h())).toBe('salamander'); cast('salamander'); only('thunderbird', 'salamander', 'iceWolf'); expect(magePick(h())).toBe('iceWolf'); cast('iceWolf'); only('thunderbird'); expect(magePick(h())).toBe('thunderbird');
});
it('归巢: it goes on calling once its share is held; without it, it does not', () => {
  for (const on of [true, false]) { fresh('summon', '', on ? ['homing'] : []); mon(60); for (const k of ['salamander', 'salamander', 'iceWolf', 'iceWolf'] as const) cast(k); expect(heldShare()).toBeGreaterThanOrEqual(W.D.branches.summon.bot!.bond!.held - 1e-9); only('salamander'); expect(magePick(h()) === 'salamander').toBe(on); }
});
it('连冲: it runs in and strikes on from the run; without it, it never does', () => {
  for (const on of [true, false]) {
    fresh('element', '', on ? ['dashChain'] : []); const m = mon(180); for (const k of Object.keys(W.D.skills)) h().cds[k] = 999; let dashes = 0, was = -1;
    const steer = (dx: number, dy: number, run = false): void => { inp.ax = Math.sign(dx); inp.ay = Math.abs(dy) > 2 ? Math.sign(dy) : 0; inp.run = run; }, act = (a: Parameters<typeof press>[0], dir: number): void => { inp.ax = dir; press(a); };
    for (let i = 0; i < 180; i++) { Object.assign(inp, { ax: 0, ay: 0, run: false }); inp.held.atk = false; mageAttacks(h(), m, steer, act); keys.ArrowRight = inp.ax > 0; keys.ArrowLeft = inp.ax < 0; tap.runDir = inp.run ? Math.sign(inp.ax) : 0; /* the keys a player would hold: a step reads them */ steps(1); Object.assign(m, { x: 580, y: 222, state: 'idle', cd: 99 }); if (h().mkey === 'dash' && h().cast !== was) { was = h().cast; dashes++; } } if (on) expect(dashes).toBeGreaterThan(1); else expect(dashes).toBe(0);
  }
});
it('百星井: a run home is lettered by the 魔法师\'s own lines, closer than the 剑士\'s', () => {
  const R = DEFAULT_DATA.well.rank, mine = R.byCls.mage; mine.time.forEach((v, i) => expect(v).toBeLessThan(R.time[i])); mine.hurt.forEach((v, i) => expect(v).toBeLessThan(R.hurt[i]));
  const letter = (cls: string): string => { fresh('element'); save.cls = cls as typeof save.cls; const was = game.well; game.well = { end: 'home', d: 5, start: 1 } as unknown as typeof game.well; game.stats.t = 62 * 5; const r = rating(); game.well = was; return r ?? ''; };
  expect(letter('swordsman')).toBe('SS'); expect(letter('mage')).toBe('S');
});
