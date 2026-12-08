// BACKLOG 08: equipment drops go into the bag; the run remembers what was picked up for the result screen.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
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
    expect(save.worn).toEqual({ weapon: 0, armor: -1, trinket: -1 });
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
  });
});
