// BACKLOG 107 (SPEC M4 5.): 王道关 and 雷纳德. He only blocks and pushes (盾推, 盾冲, 圣灯照路, 盾墙 in rage). The first
// time his HP drops under half he stops for 3 s holding out his hand (d6.hand): no moves, no super armor, the lantern
// dark; striking him then saves reynard_waited false, holding back true; rage comes after. Beaten on a first clear he
// kneels and gives up (d6.lose), the star core flies out of the lantern (this branch's Lv20 skill), then he stands
// where he is and never attacks; the first time the hero walks past him he says d6.waited or d6.struck. A replay is a
// star shade: no hand, no words.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { statusOf } from '../../src/logic/status';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { learned } from '../../src/logic/absorb';
import { setBot, bot } from '../../src/logic/bot';
import type { BranchId } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const KING = 5;
function fresh(cleared = KING, branch: BranchId = 'blood'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, branch, lv: 20, finished: true, started: true });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: KING, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(107); resetRun();
}
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const R = () => W.D.bosses.reynard;

/** The boss room as on a visit: 雷纳德 has landed. */
function bossRoom(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  return b;
}
/** 雷纳德 standing at (x, y), idle, cooldown held, the room's waves done. */
function reynard(x = 560, y = 222, face = -1): Mon {
  resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'reynard'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; return b;
}
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; b.cdir = b.face; }
/** The hero strikes him once (a light hit). */
const strike = (b: Mon): boolean => { W.hero!.cast++; return hitTarget(W.hero!, b, { mult: 0.01 }, W.hero!.x); }; // a move of the hero's own (a new Hero.cast)
/** Brings his HP just under half: the hand is due. */
const half = (b: Mon): void => { b.hp = b.maxHp * 0.49; };
const keyed = (k: string): boolean => game.talk.some((t) => t.key === k);
/** Knocks him out with one hit. */
function fell(b: Mon): void { b.hp = 1; expect(strike(b)).toBe(true); expect(b.dead).toBe(true); }

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); setBot(false); bot.story = true; });

describe('the data (SPEC M4 敌人总表, 数据改动)', () => {
  // firstExp: BACKLOG 139 (the first two rooms back to before 120, Q127)
  it('王道关 after 黄铜大厅, 雷纳德 Lv24 5400 / 120, four moves from the shield and the lantern, the hand at half, staying after he gives up', () => {
    const d = W.D.dungeons[KING], B = R();
    expect([d.name, d.chapter, d.boss, d.lv, d.firstExp, d.drops?.tiers, d.need]).toEqual(['王道关', 2, 'reynard', 20, 18500, [20, 25], { ch1End: true, branch: true }]);
    expect(d.rooms.map((r) => r.length)).toEqual([3, 3, 1]);
    expect([B.lv, B.hp, B.atk, B.card, B.end, B.stay, B.body, B.weak, B.parts]).toEqual([24, 5400, 120, true, 'yield', true, [20, 62], [12, 30], { 塔盾: 44, 圣灯: 8 }]);
    expect(Object.entries(B.attacks).map(([k, a]) => [k, a.do, a.part, a.wind, a.rageWind, !!a.rage, !!a.sig])).toEqual([
      ['shove', 'box', '塔盾', 0.5, 0.45, false, false], ['charge', 'dash', '塔盾', 0.9, 0.85, false, false],
      ['lamp', 'beam', '圣灯', 1.1, 1.0, false, true], ['wall', 'dash', '塔盾', 0.9, 0.9, true, false]]);
    expect(B.skill).toEqual({ blood: 'bloodRush', rune: 'requiem', saint: 'rift', cannon: 'gatling', clock: 'bees', pistol: 'gunDance', element: 'iceWall', summon: 'thunderbird', chrono: 'portal', raven: 'linkChain', venom: 'acid', hunter: 'blastTrap', paladin: 'aegis' /* BACKLOG 330 */, judge: 'burnSin' /* 331 */, dragon: 'wingForm' /* 332 */ }); // BACKLOG 214–216, 259
    expect([B.enter, B.endLines, B.passLines, B.pauses]).toEqual([['d6.block', 'd6.reply'], ['d6.lose'], { waited: 'd6.waited', struck: 'd6.struck' }, [{ at: 0.5, time: 3, grace: 0.5, after: 0.6, line: 'd6.hand', pose: 'hand', flag: 'reynard_waited' }]]);
  });

  it('entering the boss room on a first clear: d6.block, then the hero\'s d6.reply', () => {
    bossRoom();
    expect(game.talk.slice(0, 2).map((t) => [t.key, t.ent === W.hero])).toEqual([['d6.block', false], ['d6.reply', true]]);
  });
});

describe('the outstretched hand (pauses)', () => {
  it('3 s with no moves and no super armor, the line d6.hand; rage only after; holding back saves reynard_waited true', () => {
    const b = reynard(), h = W.hero!; h.x = b.x - 50; h.y = b.y; b.cd = 0;
    half(b); tick(STEP);
    expect(b.state).toBe('pause'); expect(keyed('d6.hand')).toBe(true);
    let t = 0;
    run(3.5, () => {
      h.x = b.x - 50; h.y = b.y; // right in reach of 盾推
      if (b.state !== 'pause') return true;
      t += STEP;
      expect(statusOf(b)).toBeNull(); expect(b.mv).toBe(''); expect(b.phase).toBe(1);
    });
    expect(t).toBeGreaterThan(2.95); expect(t).toBeLessThan(3.05);
    expect(save.flags.reynard_waited).toBe(true);
    tick(STEP); expect(b.phase).toBe(2);
    expect(runStats().bossMoves).toEqual({});
    expect(runStats().maxLock, 'the hand locks nobody (SPEC M4 验收, BACKLOG 121)').toBe(0);
  });

  it('a hit in those 3 s saves reynard_waited false; the hand comes once only', () => {
    const b = reynard(), h = W.hero!; h.x = b.x - 50; h.y = b.y;
    half(b); tick(STEP); expect(b.state).toBe('pause');
    run(0.4); strike(b); // a combo still landing in the first 0.5 s (grace) does not count (QUESTIONS Q109)
    run(0.6); strike(b); expect(b.state).toBe('pause'); // a hit after it does; it does not end the hand, nor make him flinch
    run(2.5, () => b.state !== 'pause');
    expect(save.flags.reynard_waited).toBe(false);
    b.hp = b.maxHp * 0.3; b.cd = 99; run(1);
    expect(b.state).not.toBe('pause');
  });

  it('it waits for a move under way to end; falling in it counts as struck', () => {
    const b = reynard(), h = W.hero!; h.x = b.x - 50; h.y = b.y; game.god = true;
    start(b, 'shove'); half(b); tick(STEP); expect(b.state).toBe('wind');
    run(3, () => b.state === 'pause'); expect(b.state).toBe('pause');
    fell(b); expect(save.flags.reynard_waited).toBe(false);
  });

  it('a replay (star shade) and the 修炼场 have no hand; his rage comes at half as usual', () => {
    fresh(KING + 1);
    const b = reynard(); expect(b.shade).toBe(true);
    half(b); tick(STEP); expect(b.state).not.toBe('pause'); expect(b.phase).toBe(2);
    expect(keyed('d6.hand')).toBe(false); expect(save.flags.reynard_waited).toBeNull();
  });

  it('the bot holds back during the hand (bot.story), or strikes on (story off)', () => {
    for (const story of [true, false]) {
      fresh(); const b = reynard(), h = W.hero!; h.x = b.x - 40; h.y = b.y; game.god = true;
      bot.story = story; setBot(true, 'fast');
      half(b); b.hp = b.maxHp * 0.495;
      run(4, () => save.flags.reynard_waited !== null);
      expect(save.flags.reynard_waited, `story ${story}`).toBe(story);
      setBot(false);
    }
  });
});

describe('giving up and staying (stay)', () => {
  it('on a first clear he kneels (d6.lose), the core comes out of the lantern; only absorbing locks the hero', () => {
    const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y;
    fell(b);
    expect(b.end).toBe('bow'); expect(keyed('d6.lose')).toBe(true);
    expect(game.absorb?.key).toBe('bloodRush'); expect(game.absorb?.rest).toBeUndefined();
    run(12, () => !!game.card);
    expect(game.card?.key).toBe('bloodRush'); expect(learned('bloodRush')).toBe(true);
    expect(runStats().maxLock).toBeGreaterThan(1.55); expect(runStats().maxLock).toBeLessThanOrEqual(1.7);
    run(1); expect(b.end).toBe('stay');
  });

  for (const [br, skill] of [['blood', 'bloodRush'], ['rune', 'requiem'], ['saint', 'rift']] as const) {
    it(`the first clear teaches ${br} its Lv20 skill (${skill})`, () => {
      fresh(KING, br); const b = bossRoom(); W.hero!.x = b.x - 60;
      expect(learned(skill)).toBe(false);
      fell(b); run(12, () => !!game.card);
      expect(game.card?.key).toBe(skill); expect(learned(skill)).toBe(true);
    });
  }

  it('standing, he stays where he is and never attacks; walking past him says d6.waited or d6.struck, once', () => {
    for (const waited of [true, false]) {
      fresh(); const b = bossRoom(), h = W.hero!; save.flags.reynard_waited = waited;
      h.x = b.x - 60; h.y = b.y; fell(b);
      run(12, () => b.end === 'stay'); expect(b.end).toBe('stay');
      const x = b.x, hp0 = h.hp; game.talk = [];
      run(4, () => { h.x = b.x - 20; h.y = b.y; });
      expect([b.x, h.hp, keyed('d6.waited'), keyed('d6.struck')]).toEqual([x, hp0, false, false]);
      h.x = b.x + 20; run(0.1);
      expect(keyed('d6.waited')).toBe(waited); expect(keyed('d6.struck')).toBe(!waited);
      game.talk = []; h.x = b.x - 20; run(0.1); h.x = b.x + 20; run(0.1);
      expect(game.talk.length).toBe(0);
    }
  });

  it('the door waits until his line is said: reaching it is walking past him too', () => {
    const b = bossRoom(), h = W.hero!; save.flags.reynard_waited = true;
    h.x = b.x - 60; h.y = b.y; fell(b);
    run(12, () => b.end === 'stay');
    // the hero already on his door side: walking into the door says the line first
    h.x = Math.max(b.x + 20, ROOM.w - 70); game.talk = [];
    let said = false;
    keys.ArrowRight = true;
    run(10, () => { if (keyed('d6.waited')) said = true; return game.mode !== 'play'; });
    keys.ArrowRight = false;
    expect(said).toBe(true); expect(game.mode).toBe('result');
  });
});

describe('warnings match the hits (盾冲, 盾墙, 圣灯照路)', () => {
  const hurt = (hp0: number) => W.hero!.hp < hp0;
  it('the dashes: hit at 0.97 of the warned lane, missed at 1.03 (length and depth)', () => {
    for (const [mv, rage] of [['charge', false], ['charge', true], ['wall', true]] as const) for (const [k, axis] of [[0.97, 'x'], [1.03, 'x'], [0.97, 'y'], [1.03, 'y']] as const) {
      const b = reynard(200, 222, 1), h = W.hero!, hw = h.w / 2; b.pn = 1; // past the hand
      if (rage) { b.phase = 2; b.hp = 1; }
      h.x = 700; h.y = 222; start(b, mv, rage); run(0.1);
      const L = bossWarning(b); if (!L || !('lane' in L)) throw new Error('no lane warned');
      const lane = L.lane, x0 = b.x, reach = lane.x1 - x0;
      const hx = axis === 'x' ? x0 + k * reach + hw : (x0 + lane.x1) / 2, hy = axis === 'x' ? lane.y : lane.y + k * lane.depth, hp0 = h.hp;
      run(4, () => { h.x = hx; h.y = hy; h.vx = 0; h.vy = 0; h.z = 0; return b.state === 'recover'; });
      expect(hurt(hp0), `${mv} rage=${rage} ${axis} at ${k}`).toBe(k < 1);
    }
  });
  it('圣灯照路: the strip from the first frame of the wind-up; hit at 0.97, missed at 1.03', () => {
    const A = R().attacks.lamp;
    for (const [fx, oy, hit] of [[0.5, 0.97, true], [0.5, 1.03, false], [0.97, 0, true], [1.03, 0, false]] as const) {
      const b = reynard(60, 222, 1), h = W.hero!; b.pn = 1;
      const hx = b.x + fx * A.range!, hy = b.y + oy * A.half!, hp0 = h.hp;
      start(b, 'lamp'); expect(bossWarning(b)).not.toBeNull();
      run(3, () => { h.x = hx; h.y = hy; h.vx = 0; h.vy = 0; return b.state === 'recover'; });
      expect(hurt(hp0), `lamp at (${fx}, ${oy})`).toBe(hit);
    }
  });
});
