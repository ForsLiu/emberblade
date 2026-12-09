// BACKLOG 11: 陨落 shows one forgotten small thing, never repeating until all are used; what was picked up is kept.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp } from '../../src/logic/input';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { dropItem, pickup } from '../../src/logic/loot';
import { fixSeed } from '../../src/logic/rng';
import { fixSave } from '../../src/logic/gear';
import { fixForgot, forgotLine, pickForgotten } from '../../src/logic/fall';
import { TXT } from '../../src/logic/text';

beforeEach(() => {
  fixSeed(3);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  for (const k in inp.held) inp.held[k] = false;
  resetRun();
});
afterEach(() => { fixSeed(null); });

/** Kills the hero and steps until the run ends. */
function fall(): void {
  hitTarget({ team: 1, atk: 999999 }, W.hero!, { mult: 1, knock: 100, lift: 200, stun: 1 }, W.hero!.x - 10);
  for (let i = 0; i < 600 && game.mode === 'play'; i++) tick(STEP);
}

describe('陨落 text', () => {
  it('the small things are exactly the list in docs/STORY.md', () => {
    const md = fs.readFileSync(new URL('../../docs/STORY.md', import.meta.url), 'utf8');
    const section = md.split('## 陨落时忘掉的小事')[1].split('\n## ')[0];
    const line = section.split('\n').find((l) => l.includes('／'))!.trim();
    expect(TXT.forgotten).toEqual(line.split('／'));
    expect(TXT.fallTitle).toBe('你陨落了。');
    expect(forgotLine(0)).toBe('这次你忘了：早饭吃的什么。');
  });

  it('never repeats one until every one has been used, then starts over', () => {
    const n = TXT.forgotten.length, seen = new Set<number>();
    for (let i = 0; i < n; i++) seen.add(pickForgotten());
    expect(seen.size).toBe(n);
    expect(save.forgot.length).toBe(n);
    const next = pickForgotten();
    expect(save.forgot).toEqual([next]);
  });

  it('fixSave cleans a broken list', () => {
    (save as { forgot: unknown }).forgot = [3, 3, -1, 99, 'x', 1.5, 5];
    fixSave();
    expect(save.forgot).toEqual([3, 5]);
    (save as { forgot: unknown }).forgot = 'bad';
    fixForgot();
    expect(save.forgot).toEqual([]);
    delete (save as { forgot?: unknown }).forgot;
    fixSave();
    expect(save.forgot).toEqual([]);
  });
});

describe('falling', () => {
  it('ends the run, records one small thing, and keeps the gold and equipment picked up', () => {
    game.dungeon = 1; resetRun(); game.dungeon = 1; nextWave();
    dropItem('eq', 2, W.hero!); pickup(W.items[W.items.length - 1]);
    dropItem('gold', 30, W.hero!); pickup(W.items[W.items.length - 1]);
    fall();
    expect(game.mode).toBe('over');
    expect(save.forgot.length).toBe(1);
    expect(save.bag.map((b) => b.id)).toEqual([0, 2]);
    expect(save.gold).toBe(30);
    expect(save.cleared, 'a fall does not unlock anything').toBe(0);
    // two falls in a row pick two different things
    resetRun(); nextWave(); fall();
    expect(new Set(save.forgot).size).toBe(2);
  });
});
