// BACKLOG 280 (SPEC M10 3.): 时停 on the same enemy again holds him for less and less, 时差 slows whoever has been in it for long less and less; what the
// two do for the hero, and to a boss, is as ever.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { booksNow, bookOf, halted, resetLedger } from '../../src/logic/ledger';
import { stillNow } from '../../src/logic/still';
import { placeNew } from '../../src/logic/skillbar';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { setHeroSw, clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { hitTarget, go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { mpCap } from '../../src/logic/bond';
import { driftClock, driftNow, driftOn, resetDrift } from '../../src/logic/drift';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, D = S.drift.drift!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, y, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { game.freeze = game.slow = 0; h().mp = mpCap(h()); h().cds[k] = 0; press(k); steps(1); expect(h().mkey).toBe(k); };
const at = (x: number, y = 222, face = 1): void => { Object.assign(h(), { x, y, face, vx: 0, vy: 0 }); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(30); save.branch = 'chrono'; setBranch('chrono'); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); at(300); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

const K = S.halt.halt!, A = K.again!, F = D.fade!;
/** 时停 on all in front, till every book of it is closed; how long each of `l` stood still, s. */
const halt = (...l: Mon[]): number[] => { until(free, 2); at(300); cast('halt'); until(() => booksNow().length > 0, 0.5); const n = l.map(() => 0); for (let i = 0; i < 300 && booksNow().length; i++) { l.forEach((m, k) => { if (halted(m)) n[k]++; }); steps(1); } return n.map((v) => v / 60); };
/** 时差 laid at (x, 222), nobody else's circle about. */
const circle = (x = 300): void => { until(free, 1); at(x); cast('drift'); until(() => !!driftNow(), 0.5); };
const still = (m: Mon, x: number): void => { Object.assign(m, { x, y: 222, vx: 0 }); };
/** `s` seconds on, `m` kept at `x`. */
const stay = (s: number, m: Mon, x: number): void => { for (let i = 0; i < Math.round(s * 60); i++) { still(m, x); steps(1); } still(m, x); };

describe('时停: the same enemy again', () => {
  it('five times running: each 0.6 of the last, a small one and an elite; a boss never; 8 s without: all of it again', () => {
    expect(A).toEqual({ k: 0.6, reset: 8 }); const m = foe(340), e = foe(360, 222, 'golem'), b = foe(380, 222, 'boss');
    for (let n = 0; n < 5; n++) { const [x, y, z] = halt(m, e, b); expect(Math.abs(x - K.stop * A.k ** n), `${n}`).toBeLessThanOrEqual(0.034); expect(Math.abs(y - K.stop * K.elite * A.k ** n), `${n}`).toBeLessThanOrEqual(0.034); expect(z).toBe(0); }
    steps(60 * A.reset); const [x, y] = halt(m, e); expect(x).toBeCloseTo(K.stop, 1); expect(y).toBeCloseTo(K.stop * K.elite, 1);
  });
  it('each on his own; a little under 8 s is not enough', () => {
    const m = foe(340); halt(m); const o = foe(360); let [x, y] = halt(m, o); expect(x).toBeCloseTo(K.stop * A.k, 1); expect(y).toBeCloseTo(K.stop, 1);
    until(free, 1); steps(60 * (A.reset - 3)); [x, y] = halt(m, o); expect(x).toBeCloseTo(K.stop * A.k ** 2, 1); expect(y).toBeCloseTo(K.stop * A.k, 1);
  });
  it('the book is as ever: as long, all in it, × `more`', () => {
    const paid = (n: number): number => { const m = foe(340); for (let i = 1; i < n; i++) halt(m); until(free, 1); at(300); cast('halt'); until(() => !!bookOf(m), 0.5); expect(bookOf(m)!.of).toBe(K.book); hitTarget(h(), m, { mult: 1, stun: 0.1, knock: 0, stop: 0 }, h().x, 'atk1'); const sum = bookOf(m)!.sum, was = m.hp; expect(sum).toBeGreaterThan(0); let t = 0; while (bookOf(m) && t < 300) { steps(1); t++; } expect(t / 60).toBeCloseTo(K.book, 1); expect(was - m.hp).toBe(Math.round(sum * K.more)); m.remove = true; steps(1); return sum; };
    expect(paid(4)).toBe(paid(1));
  });
  it('终焉时刻 holds one stopped many times as long as anybody', () => {
    const m = foe(340), o = foe(360); for (let i = 0; i < 4; i++) halt(m); setHeroSw({ learnAll: true, noCd: true, infMp: true }); placeNew('corridor'); until(free, 1); press('corridor'); steps(1); until(free, 2); press('corridor'); until(() => !!stillNow(), 2); let n = 0; while (stillNow() && n < 600) { expect(halted(m)).toBe(true); expect(halted(o)).toBe(true); n++; steps(1); } expect(n / 60).toBeCloseTo(S.corridor.unleash!.still!.time, 0);
  });
});

describe('时差: long in the circle', () => {
  it('half as fast for 3 s, less and less slow till 8 s, then 0.8; an elite too; a boss and what flies as ever', () => {
    expect(F).toEqual({ after: 3, by: 8, to: 0.8, reset: 8 }); circle(); W.D.skills.drift.drift!.time = 99; circle(); const m = foe(340), e = foe(330, 222, 'golem'), b = foe(260, 222, 'boss'), all = (): number[] => [m, e, b].map(driftClock); let t = 0;
    for (const s of [1, 2.9, 5.5, 8, 12]) { while (t < s - 1e-6) { still(m, 340); still(e, 330); still(b, 260); steps(1); t += STEP; } const k = D.foe + (F.to - D.foe) * Math.min(1, Math.max(0, (s - F.after) / (F.by - F.after))); const [x, y, z] = all(); expect(x, `${s}`).toBeCloseTo(k, 2); expect(y).toBeCloseTo(k, 2); expect(z).toBe(D.boss); }
    const o = foe(350); expect(driftClock(o)).toBe(D.foe); expect(driftNow()).not.toBeNull();
  });
  it('one circle after another counts on; out of it a while too; 8 s out of it, anew', () => {
    const m = foe(340); m.foe = { act: false } as Mon['foe']; circle(); stay(5.5, m, 340); expect(driftClock(m)).toBeCloseTo(0.65, 1); circle(); stay(0.1, m, 340); const k = driftClock(m); expect(k).toBeGreaterThan(0.64);
    stay(4, m, 700); expect(driftClock(m)).toBe(1); circle(); stay(0.05, m, 340); expect(driftClock(m)).toBeGreaterThanOrEqual(k); stay(F.reset + 0.1, m, 700); circle(); still(m, 340); expect(driftClock(m)).toBe(D.foe);
  });
  it('一键复位: 时差 and 时停 both count anew on the same post', () => {
    const m = foe(340); circle(); stay(6, m, 340); expect(driftClock(m)).toBeGreaterThan(0.6); resetDrift(); circle(); still(m, 340); expect(driftClock(m)).toBe(D.foe); // (what 一键复位 calls, the posts being the same ones after it)
    resetDrift(); expect(halt(m)[0]).toBeCloseTo(K.stop, 1); expect(halt(m)[0]).toBeCloseTo(K.stop * A.k, 1); resetLedger(); expect(halt(m)[0]).toBeCloseTo(K.stop, 1);
  });
  it('the hero in it is as quick as ever, however long they have been', () => { W.D.skills.drift.drift!.time = 99; circle(); const m = foe(340); until(free, 1); stay(9, m, 340); h().cds.gust = 5; stay(1, m, 340); expect(h().cds.gust).toBeCloseTo(3, 1); expect(driftOn()!.past).toBe(D.past); expect(driftOn()!.cast).toBe(D.cast); });
});

it('both say so, in the words of docs/STORY.md; without the numbers they do not, and nothing is less', () => {
  const t = (k: string): string[] => skillInfo(k as never, 'chrono')!.lines.map((l) => l.text), less = '刚停过的敌人，再停的时间短一截。', slow = '待在圈里 3 秒以后，敌人慢得越来越少。', story = fs.readFileSync('docs/STORY.md', 'utf8');
  expect(t('halt')).toContain(less); expect(t('drift')).toContain(slow); expect(story).toContain(less); expect(story).toContain(slow.replace('3', '{秒}'));
  delete W.D.skills.halt.halt!.again; delete W.D.skills.drift.drift!.fade; expect(t('halt')).not.toContain(less); expect(t('drift')).not.toContain(slow); const m = foe(340); halt(m); expect(halt(m)[0]).toBeCloseTo(K.stop, 1);
});
