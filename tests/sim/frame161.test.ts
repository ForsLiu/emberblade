// BACKLOG 161 (SPEC M6 1.): `__game.speed(n)` runs n times the fixed steps per drawn frame while the auto-fighter plays, so a
// seed plays out identically at any speed; every e2e file is in exactly one CI shard.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { resetRun } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { runFrame, speed, SPEED_MAX } from '../../src/logic/frame';
import { runStats } from '../../src/logic/stats';
import { fixSeed } from '../../src/logic/rng';

const guard0 = bot.guard, writeSave0 = hooks.writeSave;
function fresh(seed: number): void {
  setBot(false); speed(1);
  fixSeed(seed);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  hooks.writeSave = () => {};
  game.mode = 'play'; game.frozen = true; runFrame(1); game.frozen = false; // drops the last test's leftover part of a step
  resetRun();
}
beforeEach(() => fresh(161));
afterEach(() => { setBot(false); bot.guard = guard0; hooks.writeSave = writeSave0; speed(1); fixSeed(null); });

/** Clears 黑泥洼 at speed `n`, a drawn frame each `dt` s; what the run came to. */
function clear(n: number, dt: number) {
  fresh(161); game.mode = 'play'; bot.guard = false; setBot(true, 'fast'); speed(n);
  let frames = 0;
  while (game.mode === 'play' && frames < 60 * 600) { runFrame(dt); frames++; }
  return { frames, out: JSON.parse(JSON.stringify({ mode: game.mode, stats: runStats(), loot: game.loot, bag: save.bag, gold: save.gold, exp: save.exp, lv: save.lv, hp: W.hero!.hp })) };
}

describe('speed', () => {
  it('the same seed at speed 1 and 4 (and 6 on slow frames): drops, hits taken, game time, every number of the run the same', () => {
    const a = clear(1, STEP), b = clear(4, STEP), c = clear(SPEED_MAX, 0.04);
    expect(a.out.mode).toBe('result');
    expect(a.out.loot.length).toBeGreaterThan(0);
    expect(a.out.stats.dmgTaken).toBeGreaterThan(0);
    expect(a.out.stats.time).toBeGreaterThan(5);
    expect(b.out).toEqual(a.out);
    expect(c.out).toEqual(a.out);
    expect(b.frames).toBeLessThan(a.frames / 3.5);
  });

  it('counts only while the auto-fighter plays, and stops at the step its part ends', () => {
    game.mode = 'play'; speed(4);
    expect(runFrame(STEP * 1.01)).toBe(1); // real keys: speed 1
    setBot(true, 'fast');
    expect(runFrame(STEP)).toBe(4);
    game.mode = 'result';
    expect(runFrame(STEP)).toBeLessThanOrEqual(1);
  });

  it('a faster frame ends at the step a room changes, the door opens or the boss falls: a check once per frame misses none', () => {
    fresh(161); setBot(true, 'fast'); speed(SPEED_MAX);
    const seen: string[] = []; let door = 0, fell = 0, multi = 0;
    for (let i = 0; i < 60 * 600 && game.mode === 'play'; i++) {
      const was = [game.room, game.doorOpen] as const, steps = runFrame(0.1), key = `${game.room}`;
      if (steps > 1) multi++;
      if (seen[seen.length - 1] !== key) seen.push(key);
      if (game.doorOpen && !was[1]) { door++; expect(game.room).toBe(was[0]); }
      if (game.boss?.dead && !fell) { fell++; expect(game.mode).toBe('play'); }
    }
    expect(seen).toEqual(W.D.dungeons[0].rooms.map((_, i) => String(i)));
    expect(door).toBeGreaterThanOrEqual(seen.length - 1);
    expect(fell).toBe(1); expect(multi).toBeGreaterThan(10);
  });

  it('switched off after a frame that ended early: the steps it left over are not run', () => {
    fresh(161); setBot(true, 'fast'); speed(SPEED_MAX);
    let n = 0;
    for (let i = 0; i < 60 * 600 && !game.doorOpen; i++) n = runFrame(0.1);
    expect(n).toBeLessThan(30); // ended at the door
    setBot(false);
    expect(runFrame(STEP * 1.01)).toBe(1);
  });

  it('a long stall drops its backlog: 5 steps a frame at speed 1, 5 n at n', () => {
    game.mode = 'play';
    expect(runFrame(10)).toBe(5);
    setBot(true, 'fast'); speed(4);
    expect(runFrame(10)).toBe(20);
  });

  it('takes whole numbers 1 to 6 only', () => {
    for (const n of [0, 7, 1.5, NaN]) expect(() => speed(n)).toThrow();
    expect(speed()).toBe(1);
  });
});

describe('CI shards', () => {
  it('every *.spec.ts is in exactly one of the nine, and ci.yml runs them all; the simulated fights in quarters', () => {
    const shards = JSON.parse(fs.readFileSync('tests/e2e/shards.json', 'utf8')) as Record<string, string[]>;
    const files = (fs.readdirSync('tests/e2e', { recursive: true }) as string[]).filter((f) => f.endsWith('.spec.ts'));
    expect(Object.keys(shards)).toEqual(['1', '2', '3', '4', '5', '6', '7', '8', '9']);
    expect(Object.values(shards).flat().sort()).toEqual(files.sort());
    const ci = fs.readFileSync('.github/workflows/ci.yml', 'utf8');
    expect(ci).toContain('shard: [1, 2, 3, 4, 5, 6, 7, 8, 9]');
    expect(ci).toContain('npm run e2e:shard -- ${{ matrix.shard }}');
    // BACKLOG 311: all four quarters, each on a shard of its own
    expect([...ci.matchAll(/- \{ shard: (\d), sim: (\S+) \}/g)].map((m) => [m[1], m[2]])).toEqual([['2', '1/4'], ['3', '2/4'], ['8', '3/4'], ['9', '4/4']]);
    expect(ci).toMatch(/&& matrix\.sim\n +run: npm run check:sim -- --shard=\$\{\{ matrix\.sim \}\}\n/);
  });
});
