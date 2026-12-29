// BACKLOG 280 (SPEC M10 3., docs/CLASS.md 奇术师): 时停 and 时差 hold the same enemy less each time, and are as new once it has been let be; what they do for him, and to a boss, is as ever.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { aiK } from '../../src/logic/afflict';
import { heroSpeeds } from '../../src/logic/pace';
import { bookOf, booksNow, haltMove, halted, ledgerTick } from '../../src/logic/ledger';
import { driftClock, driftMove, driftNow, driftOn, driftTick } from '../../src/logic/drift';
import { stillMove, stillNow, stillTick } from '../../src/logic/still';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, H = S.halt.halt!, D = S.drift.drift!, sfx0 = hooks.sfx;
const h = () => W.hero!;
/** The world goes on for `s`, nothing in it but the two clocks. */
const wait = (s: number): void => { for (let i = 0; i < Math.round(s * 60); i++) { driftTick(h(), STEP); stillTick(h(), STEP); ledgerTick(h(), STEP); } };
function foe(x: number, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, 222, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const halt = (): void => { h().hitDone.clear(); haltMove(h(), S.halt, H.t); };
const lay = (): void => { h().hitDone.clear(); driftMove(h(), S.drift, D.t); };
const freeze = (): void => { h().hitDone.clear(); const U = S.corridor.unleash!; Object.assign(h(), { mkey: 'corridor', move: U }); stillMove(h(), U.still!.t); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = () => {}; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(35); save.branch = 'chrono'; setBranch('chrono'); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); tick(STEP); tick(STEP); Object.assign(h(), { x: 300, y: 222, face: 1 });
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('时停 on the same enemy', () => {
  it('five in a row: each `k` of the last, an elite just so from its half; a boss never stops; one who comes later starts anew', () => {
    const m = foe(350), e = foe(380, 'golem'), b = foe(400, 'boss');
    for (let i = 0; i < 5; i++) { halt(); expect(bookOf(m)!.stop).toBeCloseTo(H.stop * H.again.k ** i, 9); expect(bookOf(e)!.stop).toBeCloseTo(H.stop * H.elite * H.again.k ** i, 9); expect(bookOf(b)!.stop).toBe(0); wait(H.book + 1); expect(booksNow()).toEqual([]); }
    const late = foe(360); halt(); expect(bookOf(late)!.stop).toBe(H.stop); expect(bookOf(m)!.stop).toBeCloseTo(H.stop * H.again.k ** 5, 9);
  });
  it(`${H.again.reset} s let be, counted from when it moves again: as new; a little less: not`, () => {
    const m = foe(350); halt(); wait(H.stop + H.again.reset - 0.1); halt(); expect(bookOf(m)!.stop).toBeCloseTo(H.stop * H.again.k, 9);
    wait(H.stop * H.again.k + H.again.reset + 0.05); halt(); expect(bookOf(m)!.stop).toBe(H.stop);
  });
  it('stopped again while it still stands: never sooner free for it', () => { const m = foe(350); halt(); wait(0.1); halt(); expect(bookOf(m)!.stop).toBeCloseTo(H.stop - 0.1, 5); expect(halted(m)).toBe(true); });
  it('the book is as ever: as long, and all that is in it × `more`', () => {
    const m = foe(350); for (let i = 0; i < 3; i++) { halt(); wait(H.book + 0.1); }
    halt(); expect(bookOf(m)).toMatchObject({ left: H.book, of: H.book }); const was = m.hp; hitTarget(h(), m, { mult: 1, stun: 0.1, knock: 0, stop: 0 }, h().x, 'atk1'); const sum = bookOf(m)!.sum; expect(sum).toBeGreaterThan(0); expect(m.hp).toBe(was); wait(H.book + 0.1); expect(was - m.hp).toBe(Math.round(sum * H.more));
  });
});

describe('时差 on the same enemy', () => {
  const F = D.fade, half = D.foe + (F.to - D.foe) / 2, mid = (F.after + F.by) / 2;
  it('half its pace at first, then faster and faster up to `to`; an elite too; a boss as ever', () => {
    const m = foe(330), e = foe(350, 'golem'), b = foe(260, 'boss'); lay(); wait(F.after); for (const x of [m, e]) expect(aiK(x)).toBeCloseTo(D.foe, 6);
    wait(mid - F.after); for (const x of [m, e]) expect(aiK(x)).toBeCloseTo(half, 6);
    lay(); wait(F.by - mid); for (const x of [m, e]) expect(aiK(x)).toBeCloseTo(F.to, 6); wait(2); expect(aiK(m)).toBeCloseTo(F.to, 6); expect(aiK(b)).toBe(D.boss);
  });
  it('one circle after another counts on; out of it for less than `reset` s too; longer: as new', () => {
    const m = foe(330); lay(); wait(mid); m.x = 700; expect(driftClock(m)).toBe(1); wait(F.reset - 0.1); m.x = 330; lay(); expect(aiK(m)).toBeCloseTo(half, 6);
    m.x = 700; wait(F.reset + 0.1); m.x = 330; lay(); wait(1); expect(aiK(m)).toBe(D.foe);
  });
  it('the circle gone, the time out of it runs on', () => { const m = foe(330); lay(); wait(D.time + 0.1); expect(driftNow()).toBeNull(); lay(); expect(aiK(m)).toBeGreaterThan(D.foe); wait(D.time + 0.1); wait(F.reset); lay(); expect(aiK(m)).toBe(D.foe); });
  it('his cooldowns run `cd` times as fast in it, its own `own` times: no circle straight after another', () => { lay(); Object.assign(h().cds, { drift: 10, gust: 10 }); for (let i = 0; i < 60; i++) tick(STEP); expect(h().cds.drift).toBeCloseTo(10 - D.own, 1); expect(h().cds.gust).toBeCloseTo(10 - D.cd, 1); expect(D.own * D.time).toBeLessThan(S.drift.cd); });
  it('what it does for him stays: cooldowns, casting, his 旧我', () => { foe(330); const slow = heroSpeeds('gust').cspd; lay(); wait(D.time - 0.1); expect(driftOn()).toMatchObject({ cd: D.cd, cast: D.cast, past: D.past, shot: D.shot }); expect(heroSpeeds('gust').cspd - slow).toBeCloseTo(D.cast); });
});

it('终焉时刻 stops everybody as long as ever, a boss too, and counts neither way', () => {
  const m = foe(350), b = foe(380, 'boss'), F = D.fade, K = S.corridor.unleash!.still!; for (let i = 0; i < 4; i++) { halt(); wait(H.book + 0.1); }
  lay(); wait(F.after); freeze(); expect(stillNow()?.of).toBe(K.time); expect(halted(m) && halted(b)).toBe(true); wait(K.time - 0.1); expect(halted(m) && halted(b)).toBe(true); expect(driftClock(m)).toBeCloseTo(D.foe, 6); wait(0.2); expect(halted(m)).toBe(false);
});

it('the skills say so, with the seconds of the fight', () => {
  const t = (k: 'halt' | 'drift'): string[] => skillInfo(k, 'chrono')!.lines.map((l) => l.text);
  expect(t('halt')).toContain('刚停过的敌人，再停的时间短一截。'); expect(t('drift')).toContain(`待在圈里 ${D.fade.after} 秒以后，敌人慢得越来越少。`);
});
