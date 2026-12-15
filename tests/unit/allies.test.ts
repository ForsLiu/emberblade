// BACKLOG 121 (SPEC M4 验收“剧情事件”: 友方（玛格、国王、赛琳娜、艾米）不打怪、敌人打不到他们): each of the chapter 2
// friends, before and after the hero frees them, stands next to a monster for a while: the monster loses no HP, and a
// heavy enemy hit on the friend does not land and takes nothing off.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { freeCaptive, propsInRoom } from '../../src/logic/props';
import { rooms } from '../../src/logic/rooms';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const TOWER = 6, CRYPT = 7, STAIRS = 8;
function fresh(dungeon: number): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared: dungeon, branch: 'blood', lv: 38, finished: true, started: true });
  save.flags.awakened = true;
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(121); resetRun(); game.dungeon = dungeon;
}
afterEach(() => fixSeed(null));
beforeEach(() => fresh(TOWER));
const run = (sec: number): void => { for (let i = 0; i < Math.round(sec * 60); i++) tick(STEP); };
const who = (w: string): Mon => propsInRoom().find((e) => e.prop!.who === w)!;

/** Only `ally` and one sturdy skeleton beside it; the hero far off. Checks neither side can hurt the other for `sec` s. */
function sideBySide(ally: Mon, what: string, sec = 4): void {
  W.ents = W.ents.filter((e) => e === ally);
  const m = makeMon('skeleton', ally.x + 24, ally.y); m.maxHp = m.hp = 1e7; W.ents.push(m);
  const h = W.hero!; h.x = ally.x > 500 ? 60 : 900; h.y = ally.y;
  const hp0 = ally.hp;
  expect(hitTarget(m, ally, { mult: 1, heavy: true } as never, m.x), `${what}: an enemy hit does not land`).toBe(false);
  run(sec);
  expect(m.hp, `${what}: the monster lost nothing`).toBe(m.maxHp);
  expect(ally.hp, `${what}: took nothing`).toBe(hp0);
  // the event locks the hero no more than 3 s (SPEC M4 验收“每个事件 maxLock ≤ 3”; star cores only)
  expect(runStats().maxLock, `${what}: maxLock`).toBeLessThanOrEqual(3);
}
const knock = (e: Mon, cast: number): boolean => hitTarget(W.hero!, e, { mult: 1 } as never, W.hero!.x, undefined, cast);

describe('the chapter 2 friends never fight and cannot be hit (SPEC M4 验收)', () => {
  it('艾米 (星塔): grey and lit', () => {
    fresh(TOWER); skipToRoom(1);
    const a = who('amy'); expect(a).toBeDefined();
    sideBySide(a, '艾米 grey');
    fresh(TOWER); skipToRoom(1);
    const b = who('amy'); const h = W.hero!; Object.assign(h, { x: b.x - 24, y: b.y, face: 1 });
    knock(b, 901); knock(b, 902); knock(b, 903); expect(save.flags.rescued.amy).toBe(true);
    sideBySide(b, '艾米 lit', 1);
  });

  it('the king (审判庭地牢 chapel): grey and lit', () => {
    fresh(CRYPT); skipToRoom(2);
    const k = who('king'); expect(k).toBeDefined();
    sideBySide(k, 'king grey');
    fresh(CRYPT); skipToRoom(2);
    const k2 = who('king'); const h = W.hero!; Object.assign(h, { x: k2.x - 24, y: k2.y, face: 1 });
    knock(k2, 901); knock(k2, 902); knock(k2, 903); expect(save.flags.rescued.king).toBe(true);
    sideBySide(k2, 'king lit', 1);
  });

  it('玛格 (审判庭地牢 boss room): on the scaffold and let go', () => {
    fresh(CRYPT); skipToRoom(rooms().length - 1);
    const m = who('mag'); expect(m).toBeDefined();
    sideBySide(m, '玛格 bound');
    fresh(CRYPT); skipToRoom(rooms().length - 1);
    const m2 = who('mag'); expect(freeCaptive(m2)).toBe(true);
    sideBySide(m2, '玛格 free', 1);
  });

  it('赛琳娜 (星阶) once lit', () => {
    fresh(STAIRS); skipToRoom(rooms().length - 1);
    const b = game.boss!; for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
    const h = W.hero!; h.x = b.x - 60; h.y = b.y; b.hp = 1; hitTarget(h, b, { mult: 0.01 } as never, h.x);
    for (let i = 0; i < 120 && b.end !== 'lit'; i++) tick(STEP);
    expect(b.end).toBe('lit');
    sideBySide(b, '赛琳娜 lit', 1);
  });
});
