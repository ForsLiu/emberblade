// BACKLOG 08: equipment drops go into the bag; the run remembers what was picked up for the result screen.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, noWorn } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { dropItem, pickup } from '../../src/logic/loot';
import { fixSeed } from '../../src/logic/rng';
import { setBot } from '../../src/logic/bot';
import { runStats } from '../../src/logic/stats';
import type { Item } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(7);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
  resetRun();
});
afterEach(() => { fixSeed(null); setBot(false); });

const ids = (): number[] => save.bag.map((b) => b.id);
const eqItem = (v: number): Item => { dropItem('eq', v, W.hero!); return W.items[W.items.length - 1]; };

describe('picking up equipment', () => {
  it('puts it in the bag and the run loot, without wearing it or turning it into gold', () => {
    pickup(eqItem(3)); pickup(eqItem(1)); pickup(eqItem(1));
    expect(ids()).toEqual([0, 3, 1, 1]);
    expect(save.bag.every((b) => b.lv === 0)).toBe(true);
    expect(game.loot).toEqual([3, 1, 1]);
    expect(save.worn).toEqual({ ...noWorn(), weapon: 0 });
    expect(save.gold).toBe(0);
    expect(game.msgs.map((m) => m.text)).toEqual(['获得【史诗】流星雨，放进背包', '获得【高级】巡夜者长剑，放进背包', '获得【高级】巡夜者长剑，放进背包']);
  });

  it('a new run starts with empty run loot; the bag keeps everything', () => {
    pickup(eqItem(2));
    resetRun();
    expect(game.loot).toEqual([]);
    expect(ids()).toEqual([0, 2]);
  });

  it('after a whole dungeon, the bag grew by exactly the equipment dropped and picked up', () => {
    nextWave(); setBot(true);
    for (let i = 0; i < 60 * 600 && game.mode === 'play'; i++) tick(STEP);
    expect(game.mode).toBe('result');
    const dropped = Object.values(runStats().drops as Record<string, number>).reduce((t, n) => t + n, 0);
    expect(game.loot.length).toBe(dropped);
    expect(game.loot.length).toBeGreaterThanOrEqual(1); // the boss always drops one
    expect(ids()).toEqual([0, ...game.loot]);
    // Q62 (BACKLOG 97): no pickup line left to hide under the result panel, whose loot list names every piece
    expect(game.msgs).toEqual([]); expect(runStats().tripLoot).toEqual(game.loot);
  });

  it('gear left on the floor of the last room is picked up as the hero leaves: in the loot, no line under the panel (Q62)', () => {
    nextWave(); setBot(true);
    let left = false;
    for (let i = 0; i < 60 * 600 && game.mode === 'play'; i++) {
      if (!left && game.doorOpen && game.room === W.D.dungeons[game.dungeon].rooms.length - 1) { setBot(false); dropItem('eq', 3, W.hero!); left = true; W.hero!.x = 9999; }
      tick(STEP);
    }
    expect(left).toBe(true); expect(game.mode).toBe('result');
    expect(game.loot).toContain(3); expect(game.msgs).toEqual([]);
  });
});
