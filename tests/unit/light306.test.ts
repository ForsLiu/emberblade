// BACKLOG 306 (docs/ART.md 首领受击的反馈), by real presses: a 魔法师's 飞弹 jolt the picture of a boss at arm's length as from afar; not when somebody before him takes them or they do nothing to him.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { press } from '../../src/logic/input';
import type { Mon } from '../../src/logic/types';
import type { MonKind } from '../../src/logic/consts';
import { jolt } from '../../src/render/twitch';

const foe = (kind: MonKind, dx: number, id?: string): Mon => { const m = makeMon(kind, 300 + dx, 222, id as never); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e8, maxHp: 1e8, foe: { act: false } }); W.ents.push(m); return m; };
beforeEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('mage'); setHeroLv(20); for (const e of posts()) e.remove = true; tick(STEP); Object.assign(W.hero!, { x: 300, y: 222, face: 1 }); });
afterEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); });
/** One press of 普攻: the frames his picture stood off his place, the HP he lost. */
function shot(b: Mon): { off: number; lost: number } { const hp = b.hp; const off = new Set<number>(); /* (the clock stands in a hit-stop) */ jolt(b); press('atk'); for (let i = 0; i < 60; i++) { tick(STEP); if (jolt(b)) off.add(game.atime); } return { off: off.size, lost: hp - b.hp }; }

describe('a 飞弹 on a boss', () => {
  it.each([['hawk', 26], ['hawk', 40], ['hawk', 60], ['hawk', 150], ['selene', 26], ['selene', 36], ['selene', 120]] as const)('%s, %i px off: he is struck, and seen to be', (id, dx) => { const s = shot(foe('boss', dx, id)); expect(s.lost).toBeGreaterThan(0); expect(s.off).toBe(2); });
  it('somebody before him takes it: nothing', () => { const b = foe('boss', 90, 'hawk'); foe('skeleton', 60); expect(shot(b)).toEqual({ off: 0, lost: 0 }); });
  it('he is 无敌: nothing', () => { const b = foe('boss', 60, 'hawk'); b.inv = 99; expect(shot(b)).toEqual({ off: 0, lost: 0 }); });
});
