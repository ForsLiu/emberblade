// BACKLOG 157 (SPEC M5.5 9.): the walking bot down 百星井 — it takes the 残光 it likes best (`well.bot.boons`), stands in
// the lamp's light the full second before going home, knocks the 旧矿灯's chest three times, and leaves 捞星 for each of
// `well.bot.dig`'s three reasons (its last floor, its HP, the 夜雾 the floor used) and only then; the same seed twice
// gives the same floors, monsters and drops (equipment ids in order) on each way down.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { STEP } from '../../src/logic/consts';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { bot, setBot } from '../../src/logic/bot';
import { skipToWave, startWell, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { shards } from '../../src/logic/boons';
import { chestNow } from '../../src/logic/abyss';
import { fogFor } from '../../src/logic/dig';
import { inLight } from '../../src/logic/well';
import { boonPick, digLeave, wellBotPlan } from '../../src/logic/wellBot';
import type { WellMode } from '../../src/logic/wellGen';
import { wellRun } from '../../scripts/balance/wellRun';

const CH1 = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')) as Record<string, unknown>;
const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const B = DEFAULT_DATA.well.bot;

function load(from: Record<string, unknown>): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(from));
  fixSave();
  for (const k in inp.held) inp.held[k] = false;
}
beforeEach(() => { hooks.writeSave = () => {}; hooks.showResult = () => {}; hooks.showGameOver = () => {}; setBot(false); fixSeed(13); });
afterEach(() => { setBot(false, 'fast'); bot.guard = true; fixSeed(null); game.well = null; game.mode = 'title'; });

/** The floor's last room cleared, no monsters left (the lamp, the cage, the shards or the chest up). */
function clearFloor(): void { game.room = rooms().length - 1; game.wave = -1; skipToWave(99); W.ents = W.ents.filter((e) => e.kind === 'prop'); }
/** The walking bot on (HP guard off) until `done` or `max` seconds; returns the steps taken. */
function botUntil(done: () => boolean, max = 30): number {
  bot.guard = false; setBot(true, 'walk');
  let n = 0; while (!done() && n < max * 60) { tick(STEP); n++; }
  return n;
}

describe('残光: the bot takes the one it likes best', () => {
  it('first of `bot.boons[branch]` among those offered; a branch with no list takes the first offered', () => {
    expect(boonPick(['shatter', 'burst', 'chaseLight'], 'blood')).toBe('burst');
    expect(boonPick(['heavyLand', 'bleedOut', 'chaseLight'], 'blood')).toBe('bleedOut');
    expect(boonPick(['starTail', 'circleEye', 'riposte'], 'rune')).toBe('circleEye');
    expect(boonPick(['shatter', 'heavyLand', 'chaseLight'], 'saint')).toBe('chaseLight');
    expect(boonPick(['shatter', 'burst'], null)).toBe('shatter');
    expect(boonPick([], 'blood')).toBeNull();
  });

  it('in a run it walks up, hits that one in, the other two sink', () => {
    load(CH1); startWell('rogue', 21, 1, true); clearFloor();
    const offered = shards().map((e) => e.prop!.who), want = boonPick(offered, 'blood')!;
    botUntil(() => game.well!.boons.length > 0);
    expect(game.well!.boons).toEqual([want]);
    expect(B.boons.blood.filter((id) => offered.includes(id))[0]).toBe(want);
    expect(shards().filter((e) => e.prop!.who !== want).every((e) => e.state === 'sink')).toBe(true);
  });

  it('the likes decide: listing only the last one offered takes that one', () => {
    load(CH1); startWell('rogue', 21, 1, true); clearFloor();
    const offered = shards().map((e) => e.prop!.who);
    W.D.well.bot.boons.blood = [offered[2]];
    botUntil(() => game.well!.boons.length > 0);
    expect(game.well!.boons).toEqual([offered[2]]);
  });

  it('coming from the right it still turns and hits (no stepping back and forth by the shard)', () => {
    load(CH1);
    for (const k of [0, 1, 2]) {
      startWell('rogue', 21, 1, true); clearFloor();
      const offered = shards().map((e) => e.prop!.who);
      W.D.well.bot.boons.blood = [offered[k]];
      Object.assign(W.hero!, { x: 800, y: 230, face: -1, vx: 0, vy: 0, state: 'idle' });
      const n = botUntil(() => game.well!.boons.length > 0, 10);
      expect(game.well!.boons, `shard ${k}`).toEqual([offered[k]]); expect(n).toBeLessThan(6 * 60);
      setBot(false);
    }
  });

  it('then walks into the 井口 (巡井 floors 1–4) and goes down', () => {
    load(CH1); startWell('rogue', 21, 1, true); clearFloor();
    botUntil(() => game.well!.d === 2);
    expect(game.well!.d).toBe(2); expect(game.well!.boons).toHaveLength(1);
  });
});

describe('井灯: the bot stands in the light the full second', () => {
  it('巡井 floor 5: home only after `dig.lamp` s standing in the light, never walking through', () => {
    load(CH1); startWell('rogue', 21, 5, true); clearFloor();
    let inside = 0, most = 0;
    botUntil(() => {
      const h = W.hero!; inside = inLight(h.x, h.y, h.z) ? inside + 1 : 0; most = Math.max(most, inside);
      return game.mode !== 'play';
    });
    expect(game.mode).toBe('result'); expect(game.well!.end).toBe('home');
    expect(most).toBeGreaterThanOrEqual(Math.round(DEFAULT_DATA.well.dig.lamp * 60) - 1);
  });
});

describe('旧矿灯: the bot knocks the chest three times', () => {
  it('探底 floor 5: three knocks open it, one piece, then home at its last floor', () => {
    load(CH2); W.D.well.bot.abyss.maxFloor = 5;
    startWell('abyss', 21, 5, true); clearFloor();
    const c = chestNow()!; expect(c.state).toBe('idle');
    botUntil(() => c.state === 'open');
    expect(c.prop!.hits).toBe(DEFAULT_DATA.well.abyss.chest.hits);
    expect(game.well!.chests.map((x) => x.d)).toEqual([5]);
    botUntil(() => game.mode !== 'play');
    expect(game.well!.end).toBe('home'); expect(c.prop!.hits).toBe(3);
  });

  it('a 魔法师 knocks it from outside the light of the 井灯 and goes on down (BACKLOG 276)', () => {
    load(CH2); save.cls = 'mage'; fixSave(); setBranch('summon'); W.D.well.bot.abyss.maxFloor = 9; startWell('abyss', 21, 5, true); clearFloor();
    const c = chestNow()!; Object.assign(W.hero!, { x: 640, y: 222 }); botUntil(() => c.state === 'open'); expect(c.prop!.hits).toBe(DEFAULT_DATA.well.abyss.chest.hits);
    botUntil(() => game.well!.d > 5 || !!game.well!.end); expect([game.well!.d, game.well!.end]).toEqual([6, null]); setBranch(null);
  });

  it('探底 goes down below `bot.abyss.maxFloor`', () => {
    load(CH2); W.D.well.bot.abyss.maxFloor = 3;
    startWell('abyss', 21, 2, true); clearFloor();
    botUntil(() => game.well!.d === 3);
    expect(game.well!.d).toBe(3);
    clearFloor(); botUntil(() => game.mode !== 'play');
    expect(game.well!.end).toBe('home'); expect(game.well!.d).toBe(3);
  });
});

describe('捞星: when the bot leaves', () => {
  it('digLeave: its last floor, HP below `leaveHp`, the floor used more than `leaveFog` × the next floor’s 夜雾', () => {
    const lim = B.dig.leaveFog * fogFor(2);
    expect(digLeave(1, 1, 0)).toBeNull();
    expect(digLeave(B.dig.maxFloor.blood, 1, 0)).toBe('floor');
    for (const [b, hp] of Object.entries(B.dig.leaveHp)) { // by branch (BACKLOG 170): 血刃 pays HP for its skills, so it stays longer
      expect(digLeave(1, hp - 0.01, 0, W.D, b)).toBe('hp');
      expect(digLeave(1, hp, 0, W.D, b)).toBeNull();
    }
    expect(B.dig.leaveHp.blood).toBeLessThan(B.dig.leaveHp.rune);
    expect(digLeave(1, 1, lim + 0.5)).toBe('fog');
    expect(digLeave(1, 1, lim - 0.5)).toBeNull();
  });

  /** A 捞星 floor `d` cleared, `set` applied, the bot on until it goes home or down: which and why. */
  function dig(d: number, set: () => void): { end: string | null; d: number; why: string | null } {
    load(CH2); startWell('dig', 21, d, true); clearFloor(); set();
    const r = game.well!;
    botUntil(() => game.mode !== 'play' || r.d > d);
    return { end: r.end, d: r.d, why: wellBotPlan().why };
  }
  it('its last floor (`maxFloor`): home through the lamp', () => {
    expect(dig(B.dig.maxFloor.blood, () => {})).toEqual({ end: 'home', d: B.dig.maxFloor.blood, why: 'floor' });
  });
  it('HP below `leaveHp`: home through the lamp', () => {
    expect(dig(1, () => { const h = W.hero!; h.hp = Math.floor(h.maxHp * (B.dig.leaveHp[save.branch!] - 0.05)); })).toEqual({ end: 'home', d: 1, why: 'hp' });
  });
  it('the floor used more of the 夜雾 than `leaveFog` × the next floor’s: home through the lamp', () => {
    expect(dig(1, () => { game.well!.fog = fogFor(1) - B.dig.leaveFog * fogFor(2) - 2; })).toEqual({ end: 'home', d: 1, why: 'fog' });
  });
  it('none of them: down the 井口', () => {
    expect(dig(1, () => {})).toEqual({ end: null, d: 2, why: null });
  });
});

describe('the same seed twice', () => {
  const ways: [WellMode, Record<string, unknown>, () => void][] = [
    ['rogue', CH1, () => {}],
    ['dig', CH2, () => { W.D.well.bot.dig.maxFloor.blood = 3; }],
    ['abyss', CH2, () => { W.D.well.bot.abyss.maxFloor = 3; }],
  ];
  for (const [m, from, cap] of ways) it(`${m}: the same floors, monsters and drops (equipment ids in order)`, () => {
    const two = [0, 1].map(() => { load(from); cap(); return wellRun(m, 77, 1, true); });
    const [a, b] = two;
    expect(a.trace.floors.length).toBeGreaterThan(1); expect(a.trace.mons.length).toBeGreaterThan(0); expect(a.trace.drops.length).toBeGreaterThan(0);
    expect(b.trace.floors).toEqual(a.trace.floors);
    expect(b.trace.mons).toEqual(a.trace.mons);
    expect(b.trace.drops).toEqual(a.trace.drops);
    expect([b.end, b.d, b.time]).toEqual([a.end, a.d, a.time]);
  });
});
