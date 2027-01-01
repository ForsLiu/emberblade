// BACKLOG 23: the walking bot plays boss rooms with real inputs, replays exactly with a fixed seed, and makes every boss
// use all its moves; stats().bossMoves counts wind-ups, hits and interrupts per boss move.
import { describe, it, expect, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { bossRing } from '../../src/logic/projectiles';
import { hitTarget } from '../../src/logic/combat';
import { bossFight, bossFights, dungeonOf, moveShares } from '../../scripts/balance/bossFights';
import { withM1 } from '../unit/m1boss';
/** A long pure-compute simulation (no waiting): ~4 s on a GitHub runner, so vitest's 5 s default is too tight when the runner is slow (PR 101's CI). */
const SIM_MS = 20000;

afterEach(() => { setBot(false, 'fast'); bot.guard = true; fixSeed(null); });

describe('walking bot', () => {
  it('replays a boss room exactly with the same seed', () => {
    const a = bossFight('hawk', 31, { maxTime: 60 }), b = bossFight('hawk', 31, { maxTime: 60 });
    expect(a).toEqual(b);
    expect(a.moves.sweep?.starts).toBeGreaterThan(0);
    const c = bossFight('hawk', 32, { maxTime: 60 });
    expect(c).not.toEqual(a);
  });

  it('back-steps and jumps in a boss room', () => {
    const f = bossFights('hawk', 3, { maxTime: 120 });
    expect(f.reduce((s, x) => s + x.backs, 0)).toBeGreaterThan(0);
    expect(f.reduce((s, x) => s + x.jumps, 0)).toBeGreaterThan(0);
  });

  it('never teleports: outside hit reactions the hero moves at most at the fastest lunge speed', () => {
    W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); bot.guard = true;
    fixSeed(5); resetRun(); game.dungeon = dungeonOf('buck'); skipToRoom(W.D.dungeons[game.dungeon].rooms.length - 1); setBot(true, 'walk');
    const h = W.hero!, { gunner: _gun, mage: _mage, assassin: _knives, knight: _shield, ...moves } = W.D.moves, specs = [...Object.values(moves), ...Object.values(W.D.skills)];
    // the fastest lunge of any move (冲刺斩), or running, whichever is faster
    const maxV = Math.max(W.D.hero.run, ...specs.map((m) => Math.abs(m?.lunge?.[2] ?? 0)));
    let worst = 0;
    for (let i = 0; i < 60 * 60 && !game.cleared; i++) {
      const x0 = h.x, y0 = h.y, s0 = h.state; tick(STEP);
      if (['hurt', 'air', 'down', 'getup'].includes(s0) || ['hurt', 'air', 'down', 'getup'].includes(h.state)) continue;
      worst = Math.max(worst, Math.abs(h.x - x0), Math.abs(h.y - y0));
    }
    expect(worst).toBeGreaterThan(0);
    expect(worst).toBeLessThanOrEqual(maxV * STEP + 1e-6);
  });

  // (played three at a time, the same six seeds: all in one took over 20 s on a slow CI machine, BACKLOG 312)
  const m1: ReturnType<typeof bossFights> = [];
  it.each([[1], [1 + 3 * 7919]])('M1 shared moves: three fights from seed %i', (seed0) => { m1.push(...bossFights('m1', 3, { data: withM1(), seed0 })); expect(m1.length % 3).toBe(0); }, SIM_MS);
  it('M1 shared moves: charge and stomp each take at least 10% of the wind-ups', () => {
    // on the fixture boss that keeps them (every real boss has its own moves since BACKLOG 30; tests/unit/m1boss.ts);
    // six fights, not three: since BACKLOG 85 the Lv9 hero also casts 裂骨斩, 冰魂阵 and 拔刀术, and three fights were too few (stomp 9.3%, nine give 12.9%)
    expect(m1.map((f) => f.seed)).toEqual(Array.from({ length: 6 }, (_, i) => 1 + i * 7919)); const r = moveShares('m1', m1, withM1());
    expect(r.find((m) => m.move === 'charge')!.share).toBeGreaterThanOrEqual(0.1);
    expect(r.find((m) => m.move === 'stomp')!.share).toBeGreaterThanOrEqual(0.1);
  }, SIM_MS);

  // quick version of `npm run balance -- bosses`: 3 fights per boss, every move shows up at least once
  for (const bid of Object.keys(DEFAULT_DATA.bosses)) {
    it(`${bid}: every move is used in 3 fights`, () => {
      const r = moveShares(bid, bossFights(bid, 3, { guard: true, maxTime: 150 }));
      for (const m of r) expect(m.starts, `${bid}.${m.move}`).toBeGreaterThan(0);
    }, SIM_MS);
  }
});

describe('stats().bossMoves', () => {
  it('counts wind-ups, hits on the hero and interrupts per boss move, keyed bossId.move', () => {
    const f = bossFights('hawk', 2, { guard: true, maxTime: 120 });
    const s = runStats(); // the last fight's
    const keys = Object.keys(s.bossMoves);
    expect(keys.length).toBeGreaterThan(0);
    for (const k of keys) expect(k).toMatch(/^hawk\.(sweep|thrust|spin|fog)$/);
    const last = f[f.length - 1];
    expect(Object.values(last.moves).reduce((a, m) => a + m.interrupts, 0)).toBe(last.interrupts);
    expect(Object.values(last.moves).reduce((a, m) => a + m.starts, 0)).toBeGreaterThan(0);
    for (const m of Object.values(last.moves)) expect(m.interrupts).toBeLessThanOrEqual(m.starts);
  });

  it('a hit from a boss move, its ring and an interrupt are counted under that move', () => {
    // on the fixture boss with the M1 swing and stomp (tests/unit/m1boss.ts)
    W.D = withM1(); Object.assign(save, newSave()); fixSeed(9); W.D.growth.dodge.min = 1; // every monster hit lands: these tests are about the hit itself (dodging: dodge.test.ts, BACKLOG 69)
    resetRun();
    game.dungeon = dungeonOf('m1', W.D); skipToRoom(W.D.dungeons[game.dungeon].rooms.length - 1);
    const b = game.boss!, h = W.hero!;
    while (b.state === 'spawn') tick(STEP);
    for (const e of W.ents) if (e !== b) e.remove = true;
    // a swing next to the hero (m1)
    Object.assign(b, { x: h.x + 50, y: h.y, cd: 0, state: 'idle', st: 0 });
    let n = 0; while (b.state !== 'recover' && n++ < 200) { h.x = b.x - 50; h.y = b.y; tick(STEP); }
    expect(runStats().bossMoves['m1.swing']).toMatchObject({ starts: 1, hits: 1, interrupts: 0 });
    // the stomp's shock ring carries the move it came from
    while (h.state !== 'idle' || h.inv > 0) tick(STEP);
    b.mv = 'stomp'; b.cd = 99; Object.assign(h, { x: b.x - 100, y: b.y }); bossRing(b, W.D.bosses.m1.attacks.stomp);
    n = 0; while (W.projs.some((p) => p.k === 'ring') && n++ < 120) tick(STEP);
    expect(runStats().bossMoves['m1.stomp']).toMatchObject({ starts: 0, hits: 1 });
    // an interrupt is counted under the move being wound up
    Object.assign(b, { x: h.x + 40, y: h.y, state: 'wind', st: 0, mv: 'swing', brkCd: 0, jumped: false });
    hitTarget(h, b, { mult: 1, heavy: true }, h.x);
    expect(runStats().bossMoves['m1.swing'].interrupts).toBe(1);
  });
});
