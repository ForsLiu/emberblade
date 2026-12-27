// BACKLOG 258 (SPEC M9 12.): the 魔法师 open to everybody, and the rules the first gate changed. The numbers: tests/sim/mage258.test.ts, `balance:ch1 --cls mage`.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { canPick } from '../../src/logic/classes';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo, setAttrs, setClass, setHeroLv, clearPosts } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { setBranch } from '../../src/logic/branch';
import { spiritsOut } from '../../src/logic/spirits';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import type { Mon } from '../../src/logic/types';

const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.99); steps(2); Object.assign(h(), { x: 420, y: 222, face: 1 });
});
afterEach(() => { endDojo(); overrideRandom(null); inp.held.atk = false; inp.buf = null; inp.pad = null; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
function foe(dx: number, kind: Mon['kind'] = 'skeleton'): Mon { const m = makeMon(kind, h().x + dx, h().y, kind === 'boss' ? 'hawk' : undefined); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e6, maxHp: 1e6 }); W.ents.push(m); return m; }
/** 普攻 number `n` of the chain lands on `m`: what became of it. */
function struck(m: Mon, n: 1 | 3): string { W.projs = []; if (n === 1) press('atk'); else inp.held.atk = true; const hp = m.hp; let last = hp; for (let i = 0; i < 240; i++) { steps(1); if (n === 3 && h().mkey === 'atk3') inp.held.atk = false; if (m.hp < last) { last = m.hp; if (n === 1 || W.projs.length === 0 && h().mkey === 'atk3') break; } } expect(m.hp).toBeLessThan(hp); return m.state; }

describe('飞弹', () => {
  it('a small one takes HP and moves them a little, no more: a 骷髅兵 on its feet and a boss go on with what they do; the big one staggers', () => {
    const m = foe(60); m.state = 'wind'; const mx = m.x; expect(struck(m, 1)).toBe('wind'); expect(m.x - mx).toBeCloseTo(DEFAULT_DATA.moves.mage.nudge.mob, 0); W.ents = []; steps(60);
    const b = foe(70, 'boss'), x = b.x; expect(struck(b, 1)).not.toBe('flinch'); steps(10); expect(b.x).toBeGreaterThan(x); expect(b.x - x).toBeLessThan(12); W.ents = []; steps(60);
    const n = foe(60); expect(struck(n, 3)).toBe('hurt');
  });
  it('one in the air is kept up by it', () => { const m = foe(60); Object.assign(m, { state: 'air', z: 40, vz: 0 }); press('atk'); let up = false; for (let i = 0; i < 30; i++) { steps(1); up ||= m.vz > 0; } expect(up).toBe(true); });
  it('a skill pressed too early to go off does not hold 普攻 back while the key is held', () => { h().cds.gust = 9; inp.buf = 'gust'; inp.bufT = game.atime - 5; inp.held.atk = true; steps(10); expect(h().mkey).toBe('atk1'); });
});
describe('替身', () => {
  /** Changes places with a 精灵 160 px ahead; one enemy `dx` px from where he sets off: which way he faces after. */
  const after = (dx: number): number => { setBranch('summon'); h().mp = h().maxMp; press('salamander'); steps(60); const q = spiritsOut()[0], m = foe(dx); Object.assign(q, { x: h().x + 160, y: h().y }); h().cds.trade = 0; press('trade'); steps(14); expect(m.hp).toBeLessThan(m.maxHp); return h().face; };
  it('round to whom he went through', () => { expect(after(80)).toBe(-1); });
  it('one just beyond where he lands is struck too, and still in front of him', () => { expect(after(175)).toBe(1); });
});
describe('open', () => { it('to everybody', () => { expect(canPick('mage')).toBe(true); expect([canPick('assassin', true), canPick('knight', true)]).toEqual([false, false]); }); });
