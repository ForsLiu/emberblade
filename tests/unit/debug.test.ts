// Seeded runs replay exactly, the auto-fight bot clears the room, and stats() matches what actually happened.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, skipToRoom, skipToWave, tick } from '../../src/logic/flow';
import { rooms, roomWaves } from '../../src/logic/rooms';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed, getSeed, makeRng, random, seedRun, setFxSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false });
  for (const k in inp.held) inp.held[k] = false;
  Object.assign(bot, { guard: true, skillRate: 0.05 });
}

interface Observed { uses: Record<string, number>; monsters: Set<Mon>; eqDrops: number; grog: number; ticks: number; hurt: number; combo: number }
/** Starts a run with `seed`, lets the bot play until the result screen (or a time limit), and records what it saw. */
function playRoom(seed: number, maxSec = 600): Observed {
  fresh(); fixSeed(seed); resetRun(); nextWave(); setBot(true);
  const o: Observed = { uses: {}, monsters: new Set(), eqDrops: 0, grog: 0, ticks: 0, hurt: 0, combo: 0 };
  const seenItems = new Set<object>(), seenNums = new Set<object>();
  hooks.moveStarted = (k) => { o.uses[k] = (o.uses[k] || 0) + 1; };
  let bossWas = '';
  for (; o.ticks < 60 * maxSec && game.mode === 'play'; o.ticks++) {
    tick(STEP);
    for (const e of W.ents) if (e.kind !== 'dummy') o.monsters.add(e); // the training post (BACKLOG 24) is not a monster
    for (const n of W.nums) if (!seenNums.has(n)) { seenNums.add(n); if (n.kind === 'hurt') o.hurt += Number(n.v); }
    o.combo = Math.max(o.combo, game.combo);
    for (const it of W.items) if (!seenItems.has(it)) { seenItems.add(it); if (it.k === 'eq') o.eqDrops++; }
    const bs = game.boss?.state ?? ''; if (bs === 'interrupted' && bossWas !== 'interrupted') o.grog++; bossWas = bs;
  }
  setBot(false); hooks.moveStarted = () => {};
  return o;
}

beforeEach(fresh);
afterEach(() => { fixSeed(null); setBot(false); });

describe('rng', () => {
  it('the same seed gives the same numbers; another seed does not', () => {
    const a = makeRng(5), b = makeRng(5), c = makeRng(6);
    const sa = Array.from({ length: 5 }, a), sb = Array.from({ length: 5 }, b), sc = Array.from({ length: 5 }, c);
    expect(sa).toEqual(sb); expect(sa).not.toEqual(sc);
    expect(sa.every((v) => v >= 0 && v < 1)).toBe(true);
  });

  it('a fixed seed restarts the game stream at every run; without one each run gets a new seed', () => {
    fixSeed(9); seedRun(); const first = [random(), random()]; seedRun();
    expect([random(), random()]).toEqual(first);
    expect(getSeed()).toBe(9);
    fixSeed(null); setFxSeed(1); const s1 = seedRun(), s2 = seedRun();
    expect(s1).not.toBe(s2);
  });
});

describe('auto-fight with a fixed seed', () => {
  it('clears every room of the dungeon and walks into the last door, the same way every time', () => {
    const a = playRoom(1234), sa = runStats(), endA = { gold: save.gold, hp: W.hero!.hp, x: W.hero!.x, mode: game.mode, best: save.best };
    const b = playRoom(1234), sb = runStats(), endB = { gold: save.gold, hp: W.hero!.hp, x: W.hero!.x, mode: game.mode, best: save.best };
    expect(endA.mode).toBe('result');
    expect(b.ticks).toBe(a.ticks);
    expect(sb).toEqual(sa);
    expect(endB).toEqual(endA);
    expect(sa.seed).toBe(1234);
  });

  it('a different seed plays out differently', () => {
    const a = playRoom(1234), sa = runStats();
    const b = playRoom(99), sb = runStats();
    expect([b.ticks, sb.dmgTaken, sb.dmgDealt]).not.toEqual([a.ticks, sa.dmgTaken, sa.dmgDealt]);
  });
});

describe('stats()', () => {
  it('matches what actually happened in the run', () => {
    const o = playRoom(777), s = runStats();
    expect(game.mode).toBe('result');
    // every hero move start is counted
    expect(Object.fromEntries(Object.entries(s.moves).filter(([, m]) => m.uses).map(([k, m]) => [k, m.uses]))).toEqual(o.uses);
    // all damage dealt adds up to the HP of every monster that spawned (all of them died)
    const totalHp = [...o.monsters].reduce((a, e) => a + e.maxHp, 0);
    expect([...o.monsters].every((e) => e.dead)).toBe(true);
    expect(s.dmgDealt).toBe(totalHp);
    expect(Object.values(s.moves).reduce((a, m) => a + m.share, 0)).toBeCloseTo(1, 9);
    expect(s.moves.other).toBeUndefined();
    // the rest
    expect(Object.values(s.drops).reduce((a, n) => a + n, 0)).toBe(o.eqDrops);
    expect(o.eqDrops).toBeGreaterThanOrEqual(1); // the boss always drops one
    expect(s.bossInterrupts).toBe(o.grog);
    // damage taken = the red numbers that popped over the hero; longest combo = highest combo counter seen
    expect(s.dmgTaken).toBe(o.hurt);
    expect(s.dmgTaken).toBeGreaterThan(0);
    expect(s.maxCombo).toBe(o.combo);
    expect(s.gold).toBe(save.gold);
    expect(s.deaths).toBe(0);
    expect(s.time).toBeGreaterThan(0);
    expect(s.time).toBeLessThanOrEqual(o.ticks * STEP + 1e-9);
  });

  it('counts a death, and resets for the next run', () => {
    fresh(); fixSeed(3); resetRun(); nextWave();
    W.hero!.hp = 1; W.hero!.inv = 0;
    const m = W.ents[0]; m.state = 'idle'; m.inv = 0;
    for (let i = 0; i < 60 * 60 && !W.hero!.dead; i++) { W.hero!.x = m.x - 10; W.hero!.y = m.y; tick(STEP); }
    expect(W.hero!.dead).toBe(true);
    expect(runStats()).toMatchObject({ deaths: 1, falls: 1, lit: 0 });
    resetRun();
    expect(runStats()).toMatchObject({ deaths: 0, falls: 0, lit: 0, dmgTaken: 0, dmgDealt: 0, moves: {}, drops: {} });
  });
});

describe('debug jumps', () => {
  it('skipToWave starts that wave; past the last one opens the door', () => {
    fixSeed(1); resetRun(); nextWave();
    skipToWave(roomWaves().length - 1);
    expect(W.ents.length).toBeGreaterThan(0);
    skipToWave(roomWaves().length);
    expect([game.room, game.cleared, game.doorOpen, W.ents.length]).toEqual([0, true, true, 0]);
  });

  it('skipToRoom moves into that room (clamped to the boss room) and starts its first wave', () => {
    fixSeed(1); resetRun(); nextWave();
    skipToRoom(99);
    expect(game.room).toBe(rooms().length - 1);
    expect(game.boss?.kind).toBe('boss');
  });
});
