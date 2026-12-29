// BACKLOG 281b (SPEC M10 4.): going past an enemy leaves it staring, `behind`, the 刺客's three rules about turning; the 刺客 is an empty shell in the 修炼场.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { addPost, endDojo, posts, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { boxHit, go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave, wornEquip } from '../../src/logic/gear';
import { heroStats } from '../../src/logic/heroStats';
import { learnedSkills } from '../../src/logic/absorb';
import { extraHit } from '../../src/logic/extraHit';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { behind, stares } from '../../src/logic/back';
import { setBot } from '../../src/logic/bot';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const run = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!;
const T = DEFAULT_DATA.moves.assassin.turn;
function hall(cls = 'assassin', lv = 20): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass(cls); setHeroLv(lv);
  for (const e of posts()) e.remove = true; steps(1); h().x = 300;
}
/** One standing `dx` px from the hero, facing him, with nothing to start for a while. */
function foe(kind: MonKind, dx = 34, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7 }); W.ents.push(m); return m;
}
/** 前滚翻 the way he faces, until his hands are free. */
const roll = (): void => { h().backCd = 0; press('roll'); steps(1); expect(h().mkey).toBe('roll'); until(() => h().mkey !== 'roll' || h().mt >= h().move!.cancel); };
/** How long `m` keeps its back to him from now on, s. */
const backFor = (m: Mon): number => { let n = 0; while (behind(m, h()) && n < 300) { tick(STEP); n++; } return n * STEP; };
const BLOW = { mult: 0.1, knock: 20, stun: 0.3, stop: 0 };

beforeEach(() => hall());
afterEach(() => { endDojo(); overrideRandom(null); setBot(false); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('愣一下', () => {
  it('前滚翻 past a small one, an elite, a boss: each keeps its back to him its own time, counted from when his hands are free; then it turns', () => {
    expect([T.mob, T.elite, T.boss, T.gap]).toEqual([0.6, 0.45, 0.35, 2]);
    for (const [kind, s, bid] of [['skeleton', T.mob], ['golem', T.elite], ['boss', T.boss, 'hawk']] as const) {
      hall(); const m = foe(kind, 34, bid); steps(2); expect(m.face, kind).toBe(-1); expect(behind(m, h())).toBe(false);
      roll(); expect(h().x, kind).toBeGreaterThan(m.x + T.near); expect([stares(m), m.face, behind(m, h())], kind).toEqual([true, -1, true]);
      expect(Math.abs(backFor(m) - s), kind).toBeLessThanOrEqual(3 * STEP); expect([m.face, stares(m)], kind).toEqual([1, false]);
    }
  });
  it('the other classes: it turns as it always did', () => {
    for (const cls of ['swordsman', 'gunner', 'mage']) { hall(cls); const m = foe('skeleton'); roll(); steps(1); expect([m.stare, m.face], cls).toEqual([undefined, 1]); }
  });
  it('a small one and an elite start nothing meanwhile, a boss does; what is under way goes on', () => {
    for (const kind of ['skeleton', 'golem'] as const) {
      hall(); const m = foe(kind); roll(); m.cd = 0; while (stares(m)) { expect(['idle', 'walk'], kind).toContain(m.state); expect(m.vx).toBe(0); tick(STEP); } until(() => m.state === 'wind', 1); expect(m.face, kind).toBe(1);
    }
    hall(); const b = foe('boss', 34, 'hawk'); roll(); b.cd = 0; steps(1); expect([b.state, b.face]).toEqual(['wind', 1]); // it turns as it starts, staring or not
    hall(); const s = foe('skeleton'); s.cd = 0; steps(1); expect(s.state).toBe('wind'); roll(); expect(stares(s)).toBe(true); until(() => s.state === 'slash', 1); expect(s.face).toBe(-1); // cut the empty air
  });
  it('once in 2 s; walking past, or rolling past far off its row, does nothing', () => {
    const m = foe('skeleton'); roll(); until(() => !stares(m)); expect(m.stare!.gap).toBeGreaterThan(0.5); until(() => h().state === 'idle' && m.face === 1);
    h().face = -1; h().x = m.x + 34; roll(); steps(1); expect([stares(m), m.face]).toEqual([false, -1]);
    until(() => !m.stare); h().face = 1; h().x = m.x - 34; steps(2); roll(); expect(stares(m)).toBe(true);
    hall(); const w = foe('skeleton'); w.vx = 0; inp.pad = { x: 1, y: 0, run: true }; until(() => h().x > w.x + 20); expect([w.stare, w.face]).toEqual([undefined, 1]); inp.pad = null;
    hall(); const far = foe('skeleton'); far.y = h().y - T.row - 6; roll(); expect(far.stare).toBeUndefined();
  });
  it('struck out of the roll, it is counted from there; slowed, frozen or in the air it runs out all the same', () => {
    const m = foe('skeleton'); h().backCd = 0; press('roll'); until(() => stares(m)); Object.assign(h(), { state: 'hurt', stun: 2, move: null, mkey: null }); expect(Math.abs(backFor(m) - T.mob)).toBeLessThanOrEqual(3 * STEP);
    hall(); const a = foe('skeleton'); roll(); Object.assign(a, { state: 'air', vz: 250 }); run(T.mob + 0.05); expect(stares(a)).toBe(false);
  });
  it('a 修炼场 post by its size: the small one stares, its arm waits', () => {
    addPost({ hitBack: true }); const p = posts()[0]; p.cd = 0; h().x = p.x - 34; p.face = -1; p.cd = 9; roll(); expect(stares(p)).toBe(true); p.cd = 0; steps(5); expect(p.state).toBe('idle'); until(() => p.state === 'wind', 1); expect(p.face).toBe(1);
  });
});

describe('who turns it', () => {
  it('three blows from behind at once, all three from behind; the moment over, the next turns it', () => {
    const m = foe('skeleton'); roll(); let t = 0;
    for (const at of [0.06, 0.2, 0.44]) { run(at - t); t = at; h().x = m.x + 20; expect(behind(m, h()), `${at}`).toBe(true); expect(hitTarget(h(), m, BLOW, h().x, 'atk1')).toBe(true); expect([m.state, m.face], `${at}`).toEqual(['hurt', -1]); }
    until(() => !stares(m)); hitTarget(h(), m, BLOW, h().x, 'atk1'); expect([m.face, behind(m, h())]).toEqual([1, false]);
  });
  it('the reach of the three (SPEC M10) finds it where the roll leaves him', () => {
    const m = foe('skeleton'), depth = [14, 14, 16], reach = [42, 42, 46]; roll(); h().face = -1; let t = 0;
    for (const [i, at] of [0.06, 0.2, 0.44].entries()) { run(at - t); t = at; expect(boxHit(h(), [0, reach[i], depth[i], 0, 42], m)).toBe(true); expect(behind(m, h())).toBe(true); hitTarget(h(), m, BLOW, h().x, 'atk1'); }
  });
  it('only a blow of the hero\'s own hand does: what a set or a 残光 adds does not; for the others it does', () => {
    const name = Object.values(DEFAULT_DATA.sets)[0].name;
    for (const [cls, face] of [['assassin', -1], ['swordsman', 1]] as const) {
      hall(cls); const m = foe('skeleton'); m.foe = { kind: 'skeleton', act: false, repeat: null, id: 1, hx: m.x, hy: m.y }; m.face = -1; h().x = m.x + 30;
      extraHit(m, BLOW, h().x, name); expect(m.state).toBe('hurt'); expect(m.face, cls).toBe(face); hitTarget(h(), m, BLOW, h().x, 'atk1'); expect(m.face, cls).toBe(1);
    }
  });
});

describe('behind a boss', () => {
  /** `bid` with move `k` under way since `t` s, the hero in front. */
  const winding = (bid: string, k: string, dx: number): Mon => { const b = foe('boss', dx, bid); b.foe = { kind: bid, act: true, repeat: k, id: 1, hx: b.x, hy: b.y }; b.cd = 0; steps(1); expect([b.state, b.mv]).toEqual(['wind', k]); expect(behind(b, h())).toBe(false); return b; };
  const of = (d: string): [string, string][] => Object.entries(DEFAULT_DATA.bosses).flatMap(([id, B]) => Object.entries(B.attacks).filter(([, A]) => A.do === d && !A.timed).map(([k]): [string, string] => [id, k]));
  it('a move whose direction is set: rolled through in its wind-up, he is behind it at once and stays there', () => {
    const list = [...of('box'), ...of('beam'), ...of('chain')]; expect(list.length).toBeGreaterThan(10);
    for (const [id, k] of list) { hall(); const b = winding(id, k, 34), n = b.face; roll(); expect([b.state === 'idle', b.face, behind(b, h())], `${id}.${k}`).toEqual([false, n, true]); }
  });
  it('a charge turns with him all through its wind-up; only once it is off is he behind it', () => {
    const list = of('dash'); expect(list.length).toBeGreaterThan(0);
    for (const [id, k] of list) {
      hall(); const b = winding(id, k, 34); roll(); steps(1); if (b.state === 'wind') expect([b.face, behind(b, h())], `${id}.${k}`).toEqual([1, false]);
      until(() => b.state === 'act'); const f = b.face; h().x = b.x - f * 40; steps(1); expect([b.face, behind(b, h())], `${id}.${k}`).toEqual([f, true]);
    }
  });
});

describe('behind', () => {
  it('goes by the way it faces; right on top of it, by the side he was last clearly on; what flies comes from where it does not face', () => {
    const m = foe('skeleton', 60); m.foe = { kind: 'skeleton', act: false, repeat: null, id: 1, hx: m.x, hy: m.y }; steps(1); m.face = 1; expect(behind(m, h())).toBe(true); m.face = -1; expect(behind(m, h())).toBe(false);
    h().x = m.x - 10; steps(1); h().x = m.x + 2; expect(behind(m, h())).toBe(false); m.face = 1; expect(behind(m, h())).toBe(true); h().x = m.x + 10; expect(behind(m, h())).toBe(false);
    m.face = 1; expect([behind(m, { x: m.x - 50 }), behind(m, { x: m.x + 50 }), behind(m, { x: m.x + 1, face: 1 }), behind(m, { x: m.x - 1, face: -1 })]).toEqual([true, false, true, false]);
  });
  it('one that has turned to him on top of it does not have him behind it', () => { const m = foe('skeleton'); steps(1); h().x = m.x + 2; steps(1); expect([m.face, behind(m, h())]).toEqual([1, false]); });
});

describe('the 刺客\'s shell', () => {
  it('its own numbers, 独眼凯\'s old 匕首, 格挡 and his first two skills; it stands, walks, runs, jumps, rolls', () => {
    expect(DEFAULT_DATA.growth.cls.assassin).toEqual({ base: { str: 14, int: 8, agi: 22, fai: 8 }, perLv: { str: 2, int: 1, agi: 4, fai: 1 }, branch: { raven: { agi: 2 }, venom: { fai: 2 }, hunter: { str: 1 } } }); // SPEC M10 4., 287, 288, 289
    hall('assassin', 1); const s = heroStats(); expect([save.cls, save.branch, wornEquip('weapon')?.name, s.agi]).toEqual(['assassin', null, '独眼凯的旧匕首', 22]); expect(s.str).toBeGreaterThan(14); /* 14, and what the 匕首 gives (BACKLOG 283) */ expect(learnedSkills()).toEqual(['guard', 'sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'fang', 'beartrap', 'sand', 'arrowRain']); /* BACKLOG 284, 285 */
    run(0.3); const x = h().x; inp.pad = { x: 1, y: 0, run: false }; run(0.5); expect(h().state).toBe('walk'); expect(h().x).toBeGreaterThan(x); inp.pad.run = true; run(0.3); expect(h().state).toBe('run'); inp.pad = null; run(0.2); expect(h().state).toBe('idle'); // (普攻: knives282.test.ts)
    press('jump'); run(0.1); expect(h().state).toBe('jump'); run(1.5); press('back'); run(0.05); expect(h().mkey).toBe('back'); run(1);
    foe('skeleton', 60).cd = 0; for (const style of ['fast', 'walk'] as const) { setBot(true, style); run(3); }
  });
});
