// BACKLOG 313 (SPEC M11 3., docs/CLASS.md 淬毒): a 飞刀 a 毒牙 draws out deals less by itself and leaves the poison that was still on it, one layer each; nobody else's does.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { directDmg, heroTerms } from '../../src/logic/damage';
import { fixSave } from '../../src/logic/gear';
import { overrideRandom } from '../../src/logic/rng';
import { pullOut, stickIn, stuckIn } from '../../src/logic/knives';
import { afflict } from '../../src/logic/afflict';
import { inp, press, type Action } from '../../src/logic/input';
import { nestSpec } from '../../src/logic/nest';
import { coat, coatPer, coatTicks, layersOn, SORTS } from '../../src/logic/venom';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import type { Hero, Mon } from '../../src/logic/types';

const C = DEFAULT_DATA.branches.venom.core!.venom!, A = DEFAULT_DATA.moves.assassin, h = (): Hero => W.hero!, HP = 1e7;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
type B = 'venom' | 'raven' | 'hunter' | null;
function hall(b: B = 'venom'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); game.freeSkills = true; setHeroSw({ learnAll: true }); setBranch(b);
  for (const e of posts()) e.remove = true; run(STEP); Object.assign(h(), { x: 400, y: 222, face: 1 });
}
function foe(dx: number): Mon { const m = makeMon('skeleton', h().x + dx, h().y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, face: -1, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m; }
/** 拧刀's blow on `m`, and what it draws out. */
const twist = (m: Mon): void => { hitTarget(h(), m, { mult: 0.01, pull: true, stop: 0 }, h().x, 'atk3', h().cast); pullOut(h()); };
const blow = (m: Mon, mult: number): number => directDmg({ ...heroTerms(m, mult, 'pull'), crit: 1 });
const drawn = (): number => runStats().moves.pull?.dmg ?? 0;
beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.freeSkills = false; inp.buf = null; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('拔刀 as a 毒牙', () => {
  it('six drawn out: each its own blow at `pull.mult`, and a layer each that ticks on for as long as any', () => {
    expect(C.pull).toEqual({ mult: 0.4, coat: 1 }); const m = foe(30); stickIn(m, 6); const one = blow(m, C.pull.mult); twist(m);
    expect(stuckIn(m)).toBe(0); expect(layersOn(m)).toBe(6); expect(Math.abs(drawn() - 6 * one)).toBeLessThanOrEqual(6); const per = coatPer(C, m), hp = m.hp; run(coatTicks(C) * C.coat.tick + 0.1); expect(layersOn(m)).toBe(0);
    const slow = hp - m.hp; expect(Math.abs(slow - 6 * coatTicks(C) * per * (1 + C.five.up))).toBeLessThanOrEqual(coatTicks(C)); expect(runStats().moves.coat.dmg).toBe(slow);
  });
  it('nobody else has it: the plain blow, no poison', () => {
    for (const b of [null, 'raven', 'hunter'] as const) { hall(b); const m = foe(30); stickIn(m, 6); const one = blow(m, A.pull.mult); twist(m); expect(layersOn(m), `${b}`).toBe(0); expect(Math.abs(drawn() - 6 * one), `${b}`).toBeLessThanOrEqual(6); }
  });
  it('only whom they stuck in, once; whoever falls of it gets none', () => {
    const a = foe(30), b = foe(34); stickIn(a, 3); hitTarget(h(), b, { mult: 0.01, pull: true, stop: 0 }, h().x, 'atk3', h().cast); twist(a); expect([layersOn(a), layersOn(b)]).toEqual([3, 0]); twist(a); expect(layersOn(a)).toBe(3);
    const c = foe(38); stickIn(c, 4); c.hp = 2; hitTarget(h(), c, { mult: 0.0001, pull: true, stop: 0 }, h().x, 'atk3', h().cast); c.hp = 1; pullOut(h()); expect(c.dead).toBe(true); expect(layersOn(c)).toBe(0);
  });
  it('in 毒巢 no more than that either, and whoever stands by gets none of it', () => {
    if (!save.bar.includes('nest')) save.bar[0] = 'nest'; h().cds.nest = 0; h().mp = h().maxMp; press('nest' as Action); for (let i = 0; i < 180 && !nestSpec(); i++) tick(STEP); expect(nestSpec()).not.toBeNull(); run(1);
    const m = foe(30), by = foe(60); coat(m, 1, 'atk1'); for (const s of SORTS) if (s !== 'poison') afflict(m, s, 'fang', 60); stickIn(m, 6); const was = layersOn(m); twist(m); expect(layersOn(m) - was).toBe(6); expect(layersOn(by)).toBe(0);
  });
  it('left in, they seep as ever: no blow, a layer each every `seep` s', () => { const m = foe(200); stickIn(m, 2); run(C.coat.seep + 0.05); expect(layersOn(m)).toBe(2); expect(stuckIn(m)).toBe(2); expect(drawn()).toBe(0); });
  it('the words: 乱刺 of a 毒牙 says both, the others\' the one; 淬毒\'s first and third line', () => {
    const say = (): string => skillInfo('jabs')!.lines.map((l) => (typeof l === 'string' ? l : (l as { text: string }).text)).join('\n'); expect(say()).toContain('拔出插着的飞刀，每把再加 40%。'); expect(say()).toContain('每把再灌进 1 层毒。');
    expect(passiveInfo('venom', '淬毒')!.lines.map((l) => l.text)).toEqual(expect.arrayContaining(['飞刀打中叠毒，拧刀、甩刀、乱刺叠得更多。', '插着没拔的，往里渗毒；拔出来再灌一次。'])); hall('raven'); expect(say()).toContain('每把再加 100%。'); expect(say()).not.toContain('灌');
  });
});
