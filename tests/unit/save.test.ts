// BACKLOG 12: the save knows whether a game was started (the title shows 继续); old saves get the flag from their progress.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';

beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); });
const old = (o: object): void => { Object.assign(save, newSave(), o); delete (save as { started?: boolean }).started; fixSave(); };

describe('save.started', () => {
  it('a fresh save has not started; the flag survives fixSave', () => {
    fixSave(); expect(save.started).toBe(false);
    save.started = true; fixSave(); expect(save.started).toBe(true);
  });
  it('an old save without the flag counts as started when it has any progress', () => {
    old({}); expect(save.started).toBe(false);
    old({ gold: 5 }); expect(save.started).toBe(true);
    old({ cleared: 1 }); expect(save.started).toBe(true);
    old({ bag: [{ id: 0, lv: 0 }, { id: 4, lv: 0 }] }); expect(save.started).toBe(true);
    Object.assign(save, { started: 'yes' }); save.gold = 0; save.cleared = 0; save.bag = [{ id: 0, lv: 0, fails: 0 }]; fixSave();
    expect(save.started, 'only true counts').toBe(false);
  });
});

describe('save.finished (BACKLOG 13)', () => {
  it('only true counts, and a finished save has started', () => {
    fixSave(); expect(save.finished).toBe(false);
    old({ finished: 1 }); expect(save.finished).toBe(false);
    old({ finished: true }); expect(save.finished).toBe(true); expect(save.started).toBe(true);
  });
});
