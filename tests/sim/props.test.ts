// BACKLOG 26: story props. Grey statues light after three hits (one per move), enemies cannot hit them, they never block
// the door, an unlit statue is there again next time; the forge opens once 布鲁诺 is lit; lock pillars, the seat and captives.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { forgeOnce } from '../../src/logic/gear';
import { freeCaptive, propsInRoom } from '../../src/logic/props';
import { curBubble } from '../../src/logic/bubbles';
import { storyLine } from '../../src/logic/story';
import type { Mon } from '../../src/logic/types';

function fresh(dungeon = 1, cleared = 1): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, lv: 20 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  Object.assign(bot, { guard: true, skillRate: 0.05, story: true });
  fixSeed(7); resetRun(); game.dungeon = dungeon;
}
const run = (sec: number, each?: () => void): void => { for (let i = 0; i < Math.round(sec * 60); i++) { tick(STEP); each?.(); } };
const statue = (): Mon | undefined => propsInRoom().find((e) => e.prop!.kind === 'statue');
/** Room 2 of 旧矿坑 with 布鲁诺's statue; the hero next to it, facing it, at its depth. */
function atStatue(): Mon {
  skipToRoom(1);
  const s = statue()!, h = W.hero!;
  expect(s).toBeDefined();
  Object.assign(h, { x: s.x - 24, y: s.y, face: 1 });
  return s;
}
/** One hit on `e` from hero move number `cast`. */
const knock = (e: Mon, cast: number): boolean => hitTarget(W.hero!, e, { mult: 1 }, W.hero!.x, undefined, cast);
/** Moves the monsters out of reach so only the statue is near the hero. */
const clearAround = (): void => { for (const m of W.ents) if (m.kind !== 'prop') { m.x = 1000; m.hp = 1e9; m.maxHp = 1e9; } };

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); setBot(false); });

describe('grey statues', () => {
  it('旧矿坑 room 2 has 布鲁诺 at x 620 and 灰烬林 room 2 has 蒂莉 at x 700', () => {
    expect(atStatue().prop!.who).toBe('bruno'); expect(statue()!.x).toBe(620);
    fresh(2, 2); skipToRoom(1); expect(statue()!.prop!.who).toBe('tilly'); expect(statue()!.x).toBe(700);
    fresh(1, 1); skipToRoom(0); expect(statue()).toBeUndefined();
  });

  it('statue.knock (BACKLOG 231): the first grey statue the hero comes near once the room is clear, once; not in a fight, not by the king on his throne', () => {
    const said = (): boolean => save.flags.seen.includes('statue.knock');
    atStatue(); game.god = true; clearAround(); run(0.5); expect(game.doorOpen).toBe(false); expect(said()).toBe(false);
    game.doorOpen = true; W.hero!.x = 200; run(0.2); expect(said()).toBe(false); atStatue(); game.doorOpen = true; clearAround(); game.talk = []; run(0.1); expect(said()).toBe(true); expect(curBubble()?.key).toBe('statue.knock');
    game.talk = []; run(1); expect(game.talk).toEqual([]);
    fresh(7, 7); skipToRoom(2); const k = statue()!; expect(k.prop!.who).toBe('king'); Object.assign(W.hero!, { x: k.x - 24, y: k.y }); run(2); expect(game.doorOpen).toBe(true); expect(said()).toBe(false);
  });

  it('two hits do not light it, the third does', () => {
    const s = atStatue();
    expect(knock(s, 101)).toBe(true); expect(knock(s, 102)).toBe(true);
    expect(s.state).toBe('idle'); expect(save.flags.rescued.bruno).toBeUndefined();
    expect(knock(s, 103)).toBe(true);
    expect(s.state).toBe('lit'); expect(save.flags.rescued.bruno).toBe(true);
    expect(runStats().lit).toBe(1); expect(runStats().litWho).toEqual(['bruno']);
    expect(knock(s, 104)).toBe(false); // lit: no more hits
    expect(s.hp).toBe(s.maxHp);
  });

  it('the real attack chain (横斩, 回斩, 重劈) lights it: three moves, three hits', () => {
    const s = atStatue(); clearAround(); W.hero!.x = s.x - 44; // the lunges carry the hero ~30 px forward
    press('atk'); run(0.15); press('atk'); run(0.25); press('atk'); run(0.6);
    expect(s.state === 'lit' || s.state === 'leave').toBe(true);
  });

  it('one move with many hits (旋刃) counts once; the same wave counts once', () => {
    save.cleared = 2; const s = atStatue(); clearAround();
    const h = W.hero!; h.mp = h.maxMp; press('spin'); run(1.2);
    expect(h.mkey === 'spin' || runStats().moves.spin?.uses === 1).toBe(true);
    expect(s.prop!.hits).toBe(1);
    // a sword wave (弧光斩) passing through counts one hit, for its own cast
    Object.assign(h, { x: s.x - 80, face: 1, state: 'idle', move: null, mkey: null }); h.cds.arc = 0; h.mp = h.maxMp; press('arc'); run(1.2);
    expect(s.prop!.hits).toBe(2);
  });

  it('enemies cannot hit it; it takes no damage', () => {
    const s = atStatue();
    expect(hitTarget({ team: 1, atk: 100 }, s, { mult: 1 }, s.x)).toBe(false);
    const mon = W.ents.find((e) => e.kind !== 'prop')!;
    expect(hitTarget(mon, s, { mult: 1, heavy: true }, mon.x)).toBe(false);
    expect(s.prop!.hits).toBe(0); expect(s.hp).toBe(s.maxHp);
  });

  it('once lit it stands, says its line (d2.bruno) and walks out to the left', () => {
    const s = atStatue(); clearAround();
    knock(s, 1); knock(s, 2); knock(s, 3);
    run(W.D.props.light + 0.1);
    expect(s.state).toBe('leave');
    const b = curBubble(); expect(b?.key).toBe('d2.bruno'); expect(b?.ent).toBe(s);
    expect(b?.text).toBe(storyLine('d2.bruno')!.text);
    const x = s.x; run(1); expect(s.x).toBeLessThan(x);
    run(30); expect(W.ents.includes(s)).toBe(false);
  });

  it('it never blocks the door: the room clears with the statue still grey, and it is there again next visit', () => {
    setBot(true, 'fast'); bot.story = false;
    skipToRoom(1);
    for (let i = 0; i < 60 * 120 && game.room === 1; i++) tick(STEP);
    expect(game.room).toBe(2); expect(save.flags.rescued.bruno).toBeUndefined(); expect(runStats().lit).toBe(0);
    // next visit: still grey
    setBot(false); fresh(1, 1); skipToRoom(1);
    expect(statue()?.state).toBe('idle');
  });

  it('the bots light grey statues after clearing a room (fast and walk)', () => {
    for (const style of ['fast', 'walk'] as const) {
      fresh(1, 1); setBot(true, style);
      skipToRoom(1);
      for (let i = 0; i < 60 * 180 && game.room === 1; i++) tick(STEP);
      expect(game.room, style).toBe(2); expect(save.flags.rescued.bruno, style).toBe(true);
      expect(runStats().litWho, style).toEqual(['bruno']);
    }
  });

  it('a lit statue is gone from later visits', () => {
    const s = atStatue(); knock(s, 1); knock(s, 2); knock(s, 3);
    fresh(1, 1); save.flags.rescued.bruno = true; skipToRoom(1);
    expect(statue()).toBeUndefined();
  });

  it('props are not foes: not in the monster list for clearing, not pushed around, no HP bar focus', () => {
    const s = atStatue(), x = s.x;
    knock(s, 1);
    expect(game.focus).not.toBe(s);
    run(1); expect(s.x).toBe(x);
  });
});

describe('the forge opens with 布鲁诺', () => {
  it('before 布鲁诺 is lit forgeOnce does nothing; after, it works', () => {
    save.gold = 100000;
    expect(forgeOnce()).toBeNull(); expect(save.gold).toBe(100000);
    const s = atStatue(); knock(s, 1); knock(s, 2); knock(s, 3);
    expect(forgeOnce()).not.toBeNull(); expect(save.gold).toBeLessThan(100000);
  });
});

describe('lock pillars, the seat and captives', () => {
  /** Puts one extra prop in 旧矿坑 room 1 (index 0) and enters it. */
  function withProp(p: Record<string, unknown>): Mon {
    W.D.dungeons[1].props = [{ room: 0, x: 300, ...p } as never];
    skipToRoom(0);
    return propsInRoom()[0];
  }

  it('a lock pillar breaks on the third hit and sets its flag', () => {
    const l = withProp({ kind: 'lock', flag: 'cage_broken' });
    game.doorOpen = true; // only once the room is clear (BACKLOG 30; the test for that is in harold.test.ts)
    knock(l, 1); knock(l, 2); expect(save.flags.cage_broken).toBe(false);
    knock(l, 3); expect(save.flags.cage_broken).toBe(true); expect(l.state).toBe('broken');
    fresh(1, 1); W.D.dungeons[1].props = [{ room: 0, x: 300, kind: 'lock', flag: 'cage_broken' }]; save.flags.cage_broken = true; skipToRoom(0);
    expect(propsInRoom()).toEqual([]);
  });

  it('standing in the seat for 1 s sets its flag; walking through does not', () => {
    const s = withProp({ kind: 'seat', flag: 'sat_down' }), h = W.hero!;
    clearAround();
    Object.assign(h, { x: s.x, y: s.y }); run(0.5);
    h.x = s.x + 60; run(0.2); expect(save.flags.sat_down).toBe(false);
    h.x = s.x; run(W.D.props.sit + 0.1);
    expect(save.flags.sat_down).toBe(true); expect(s.state).toBe('used');
  });

  it('a captive cannot be hit free; freeCaptive lets it go and rescues it', () => {
    const c = withProp({ kind: 'captive', who: 'finn' });
    expect(knock(c, 1)).toBe(false); expect(knock(c, 2)).toBe(false); expect(knock(c, 3)).toBe(false);
    expect(freeCaptive(c)).toBe(true); expect(save.flags.rescued.finn).toBe(true);
    run(0.1); expect(c.state).toBe('lit'); // hopping out of the cart (BACKLOG 33)
    run(W.D.props.hop); expect(c.state).toBe('leave');
    expect(freeCaptive(c)).toBe(false);
  });
});

describe('props data', () => {
  it('a prop in a room that does not exist, a stranger, or a lock without a flag is reported', () => {
    const d = clone(DEFAULT_DATA);
    d.dungeons[1].props = [{ room: 9, kind: 'statue', who: 'bruno', x: 1 }, { room: 0, kind: 'statue', who: 'nobody', x: 1 }, { room: 0, kind: 'lock', x: 1 }];
    const issues = dataIssues(d).join('\n');
    expect(issues).toMatch(/props\[0\]\.room 超出了房间数/);
    expect(issues).toMatch(/props\[1\]\.who 里的 "nobody"/);
    expect(issues).toMatch(/props\[2\] 的 lock 要写 flag/);
    expect(dataIssues(DEFAULT_DATA)).toEqual([]);
  });

  it('every prop line is in data/story.json and said by that person', () => {
    for (const g of DEFAULT_DATA.dungeons) for (const p of g.props ?? []) if (p.line) {
      const l = storyLine(p.line); expect(l, p.line).toBeTruthy(); expect(l!.who).toBe(p.who);
    }
  });
});
