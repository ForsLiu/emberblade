// BACKLOG 170 (SPEC M6 11.): the walking bot against 你的影子 — 夜潮 interrupted, left to a lamp or rolled through, 弧光斩 walked out
// of, the 慢半拍 waited out — and its “真人反应” (`bot.react`): a warning is noticed 0.25 s after it shows, one in five never.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { ENDINGS } from '../../src/logic/endings';
import { game, W, save, newSave } from '../../src/logic/state';
import { bot, setBot } from '../../src/logic/bot';
import { go, makeMon } from '../../src/logic/combat';
import type { BossAttack } from '../../src/logic/data';
import { markZone, placeMarks } from '../../src/logic/marks';
import { inEllipse } from '../../src/logic/zones';
import { startChoice } from '../../src/logic/choice';
import { resetRun, tick } from '../../src/logic/flow';
import { inp } from '../../src/logic/input';
import { fixSeed, random, setSeed } from '../../src/logic/rng';
import { reactCfg, notices, noticesShot, reactLook, resetReactBot } from '../../src/logic/reactBot';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';
import { shadowTrip, SETS } from '../../scripts/balance/shadowRun';

const HOLE = 10;
beforeEach(() => {
  fixSeed(170); W.D = clone(DEFAULT_DATA); Object.assign(W.D.growth.dodge, { min: 1, max: 1 });
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' });
  Object.assign(game, { god: false, dojo: null, train: null, well: null, diff: 'normal' }); for (const k in inp.held) inp.held[k] = false;
});
afterEach(() => { setBot(false, 'fast'); Object.assign(bot, { guard: true, react: false, ending: null }); fixSeed(null); resetReactBot(); W.D = clone(DEFAULT_DATA); });

/** The shadow at 520 with only the moves the test starts, the bot at `x`, both with 1e6 HP. */
function duel(x: number, lamps = 0): Mon {
  save.flags.rescued = Object.fromEntries(ENDINGS.lamps.slice(0, lamps).map((w) => [w, true]));
  resetRun(); Object.assign(game, { dungeon: HOLE, wave: 99, talk: [] });
  const b = makeMon('boss', 520, 222, 'shadow'), h = W.hero!; Object.assign(b, { state: 'idle', st: 1, inv: 0, cd: 1e9, face: -1 });
  b.tide!.t = 1e9; b.hp = b.maxHp = 1e8; Object.assign(h, { x, y: 222 }); h.hp = h.maxHp = 1e6; W.ents.push(b); game.boss = b; bot.guard = false; setBot(true, 'walk'); return b;
}
const start = (b: Mon, mv: string): void => { go(b, 'wind'); b.mv = mv; b.cdir = b.face; };
const run = (sec: number, stop?: () => boolean): void => { for (let t = 0; t < sec; t += STEP) { tick(STEP); W.hero!.mp = W.hero!.maxMp; if (stop?.()) return; } };
const boss = (over: Partial<Mon>): Mon => ({ state: 'idle', st: 0, mv: '', ...over } as Mon);

describe('a person\'s reactions', () => {
  it('off: everything is noticed at once and nothing is drawn from the seeded stream', () => {
    setSeed(3); const want = random(); setSeed(3);
    reactLook(false, boss({ state: 'wind' })); expect([notices(), notices({}), noticesShot({})]).toEqual([true, true, true]);
    expect(random()).toBe(want);
  });
  it('on: 0.25 s after a warning shows, one in five never; every new wind-up is a new warning', () => {
    let got = 0; const N = 2000;
    for (let i = 0; i < N; i++) {
      const e = boss({ state: 'wind', st: 0, mv: 'sweep' }); game.atime = i * 10;
      reactLook(true, e); expect(notices()).toBe(false);
      game.atime += reactCfg.delay - 0.02; e.st = 0.23; reactLook(true, e); expect(notices()).toBe(false);
      game.atime += 0.03; e.st = 0.26; reactLook(true, e); const yes = notices(); if (yes) got++;
      game.atime += 5; expect(notices(), 'one let go by stays so').toBe(yes);
    }
    expect(got / N).toBeGreaterThan(1 - reactCfg.miss - 0.03); expect(got / N).toBeLessThan(1 - reactCfg.miss + 0.03);
    expect(reactCfg).toEqual({ delay: 0.25, miss: 0.2 });
  });
  it('what a wind-up threw is noticed, or not, with it', () => {
    let yes = 0;
    for (let i = 0; i < 200; i++) {
      const e = boss({ state: 'wind', mv: 'arc' }), shot = {}; game.atime = i * 10; reactLook(true, e); notices(); game.atime += 0.5; e.st = 0.5; reactLook(true, e); const saw = notices();
      Object.assign(e, { state: 'recover', st: 0 }); reactLook(true, e); expect(noticesShot(shot)).toBe(saw); if (saw) yes++;
    }
    expect(yes).toBeGreaterThan(0); expect(yes).toBeLessThan(200);
  });
  it('the same seed gives the same trip, and it is hit more than the bot that sees everything', () => {
    const trip = (seed: number, react: boolean) => shadowTrip('saint', SETS.saint.usual, 0, seed, react);
    expect(trip(3, true)).toEqual(trip(3, true)); expect(bot.react).toBe(false);
    const hurt = (react: boolean): number => [1, 2, 3].reduce((a, s) => a + trip(s, react).hurt, 0);
    expect(hurt(true)).toBeGreaterThan(hurt(false));
  }, 30000);
});

describe('circles by the wall (playtest 170)', () => {
  it('standing still anywhere, no `hero` move of any boss hits more often than in the middle of the room; none is moved onto the hero', () => {
    const over = (h: number, A: BossAttack): number => { W.hero!.x = h; W.hero!.y = 222; return placeMarks(boss({ x: 520, y: 222, face: 1 }), A).filter((m) => inEllipse(markZone(m, A), h, 222)).length; };
    duel(300); let n = 0;
    for (const B of Object.values(W.D.bosses)) for (const A of [...Object.values(B.attacks), ...Object.values(B.copies ?? {})]) if (A.do === 'marks' && A.from === 'hero') {
      n++; const mid = over(520, A); for (let x = 14; x <= 1026; x += 4) expect(over(x, A), `${A.part} at ${x}`).toBe(mid);
    }
    expect(n).toBeGreaterThan(6);
  });
  it('one from the boss\'s own feet keeps at least its first circle, inside the room', () => {
    duel(1026); const A = W.D.bosses.shadow.copies!.fireCircle, m = placeMarks(boss({ x: 1010, y: 222, face: 1 }), A);
    expect(m.map((k) => k.x)).toEqual([1020]);
  });
});

describe('the walking bot and 你的影子', () => {
  it('goes in to interrupt 夜潮 while it is drawn in', () => {
    const b = duel(400); start(b, 'tide'); run(1.6, () => b.state !== 'wind'); expect(b.state).toBe('interrupted');
  });
  it('no lamp left: rolls through the ring unhurt; with one it plays on and the lamp stops it', () => {
    const b = duel(120); start(b, 'tide'); b.brkCd = 99; let rolled = false;
    run(6, () => { rolled ||= W.hero!.mkey === 'roll'; return b.state === 'idle' && !W.projs.length; }); // (`brkCd`: it cannot be interrupted)
    expect([rolled, runStats().dmgTaken]).toEqual([true, 0]);
    const c = duel(120, 1); start(c, 'tide'); c.brkCd = 99; rolled = false;
    run(6, () => { rolled ||= W.hero!.mkey === 'roll'; return c.tide!.used > 0; });
    expect([rolled, c.tide!.used, runStats().dmgTaken]).toEqual([false, 1, 0]);
  });
  it('steps out of 弧光斩\'s row and stays out until it is past', () => {
    for (const x of [260, 330, 380]) { const b = duel(x); b.brkCd = 99; start(b, 'arc'); run(4, () => b.state === 'idle' && !W.projs.some((p) => p.k === 'orb')); expect(runStats().dmgTaken, `from ${x}`).toBe(0); }
  });  it('lets go of 格挡 when it was held as the shadow fell: the three spots light up', () => {
    const b = duel(480), h = W.hero!; bot.ending = 'cut'; Object.assign(h, { state: 'guard', st: 0 }); inp.held.guard = true;
    startChoice(b); b.dead = true; b.state = 'dead'; run(4, () => !!game.choice?.end); expect([game.choice?.end, inp.held.guard]).toEqual(['cut', false]);
  });
});
