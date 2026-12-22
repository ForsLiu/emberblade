// BACKLOG 163 (SPEC M6 4.): 影子碎片 — where and when the 影子孩子 comes out, what it learns, how long it stays, the shard, and
// the two lines about it (奥娜's lake.shadow is in lake.test.ts, 皮普's town.shadow for older saves).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, W, save, newSave } from '../../src/logic/state';
import { enterRoom, nextWave, resetRun, skipToRoom, skipToWave, startDojo, startWell, tick } from '../../src/logic/flow';
import { go } from '../../src/logic/combat';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed, random } from '../../src/logic/rng';
import { inp, press } from '../../src/logic/input';
import { fixBar } from '../../src/logic/skillbar';
import { kidInfo, kidNow } from '../../src/logic/shadeKid';
import { arriveTown, guideKey, leaveTown, townView } from '../../src/logic/town';
import { dangerRects } from '../../src/logic/padFade';
import { runStats } from '../../src/logic/stats';
import { propHit } from '../../src/logic/props';
import { setFlags } from '../../src/logic/flags';
import type { SkillKey } from '../../src/logic/data';

const S = DEFAULT_DATA.props.shade, NINE = [1, 2, 3, 4, 5, 6, 7, 8, 9];
const hero = () => W.hero!;
const run = (sec: number, until?: () => boolean): void => { for (let i = 0; i < Math.round(sec / STEP); i++) { if (until?.()) return; tick(STEP); } };
/** Dungeon `dg`'s room `room` just cleared, a hero with 坠星斩, 挑天斩, 弧光斩, 旋刃 standing `off` px from the corner and facing it. */
function cleared(dg = 1, room = DEFAULT_DATA.dungeons[dg].shade!.room, off = 100): void {
  resetRun(); game.dungeon = dg; skipToRoom(room); skipToWave(99);
  Object.assign(hero(), { x: S.at[0] + off, face: -1 }); game.freeSkills = true; inp.ax = 0;
}
/** Casts `k` on the spot (standing where it stood, facing the way it faced) and lets the move end. */
function cast(k: SkillKey): boolean {
  const h = hero(), n = kidInfo()?.seen.length ?? 0, { x, face } = h;
  Object.assign(h, { state: 'idle', move: null, z: 0, vz: 0 }); h.cds[k] = 0; press(k); tick(STEP);
  const seen = (kidInfo()?.seen.length ?? 0) > n;
  Object.assign(h, { state: 'idle', move: null, mkey: null, z: 0, vz: 0, vx: 0, x, face });
  return seen;
}

beforeEach(() => {
  fixSeed(163); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, cleared: 10, lv: 40 }); fixBar(); leaveTown();
  Object.assign(game, { god: false, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, well: null, dungeon: 0, diff: 'normal' });
});
afterEach(() => { fixSeed(null); setBot(false); bot.shade = false; game.freeSkills = false; hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); });

describe('where the 影子孩子 comes out', () => {
  it('旧矿坑 to 观星台, one room each, before the boss room and with monsters; not 黑泥洼, not 天洞', () => {
    expect(DEFAULT_DATA.dungeons.flatMap((d, i) => (d.shade ? [i] : []))).toEqual(NINE);
    expect(new Set(NINE.map((i) => DEFAULT_DATA.dungeons[i].boss)).size).toBe(9);
    const D = clone(DEFAULT_DATA); D.dungeons[1].shade = { room: 2, side: 'left' };
    expect(dataIssues(D).join()).toMatch(/首领房以前/);
    D.dungeons[1].shade = { room: 9, side: 'left' }; expect(dataIssues(D).join()).toMatch(/首领房以前/);
  });
  for (const i of NINE) it(`${DEFAULT_DATA.dungeons[i].name}: in its room only, once the monsters are down and the door opens, in the corner far from the door`, () => {
    const d = DEFAULT_DATA.dungeons[i];
    resetRun(); game.dungeon = i;
    for (let r = 0; r < d.rooms.length - 1; r++) {
      if (!d.rooms[r].length) continue;
      skipToRoom(r); expect(kidNow()).toBeUndefined();
      for (let w = 1; w < d.rooms[r].length; w++) { skipToWave(w); expect(kidNow()).toBeUndefined(); }
      skipToWave(99);
      expect(game.doorOpen).toBe(true); expect(!!kidNow()).toBe(r === d.shade!.room);
      if (kidNow()) expect(kidNow()!.x).toBeLessThan(80);
    }
  });
  it('after a real fight too, on every difficulty', () => {
    for (const diff of ['normal', 'adventure', 'king'] as const) {
      resetRun(); game.diff = diff; game.dungeon = 1; game.room = 0; nextWave(); let n = 0;
      while (!game.cleared && n++ < 4000) { for (const e of W.ents) if (e.kind !== 'prop' && !e.dead) { e.hp = 0; e.dead = true; go(e, 'dead'); } tick(STEP); }
      expect(game.cleared).toBe(true); expect(kidNow()).toBeDefined();
    }
  });
  it('not once its shard is held; another dungeon\'s still comes', () => {
    save.flags.shards = ['buck']; cleared(1); expect(kidNow()).toBeUndefined();
    cleared(2); expect(kidNow()).toBeDefined();
  });
  it('not in 百星井, not in the 修炼场', () => {
    startWell('rogue', 5);
    for (let r = 0; r < 3; r++) { enterRoom(r); nextWave(); skipToWave(99); expect(kidNow()).toBeUndefined(); }
    game.well = null; startDojo('town'); expect(kidNow()).toBeUndefined();
  });
  it('takes nothing from the game\'s random stream: a fixed seed plays out the same with and without it', () => {
    const next = (shards: string[]): number => { save.flags.shards = shards; cleared(1); return random(); };
    expect(next([])).toBe(next(['buck']));
  });
});

describe('what it learns', () => {
  it('a skill within 160 px, facing it: seen at once, learned after it copied it; the same one twice counts once', () => {
    cleared(); expect(cast('rise')).toBe(true); expect(cast('rise')).toBe(false);
    expect(kidInfo()).toMatchObject({ learned: 0, seen: ['rise'] });
    run(S.delay - 0.1); expect(kidInfo()!.learned).toBe(0);
    run(S.act + 0.15); expect(kidInfo()!.learned).toBe(1);
  });
  it('not with the back turned, not from farther than 160', () => {
    cleared(); hero().face = 1; expect(cast('rise')).toBe(false);
    cleared(1, undefined, S.near + 5); expect(cast('rise')).toBe(false);
    cleared(1, undefined, S.near - 5); expect(cast('rise')).toBe(true);
  });
  it('剑气斩 put into the sheath while 拔刀术 charges counts as its own skill', () => {
    save.branch = 'saint'; fixBar(); cleared(); game.freeSkills = false;
    inp.held.draw = true; press('draw'); run(0.2); expect(hero().state).toBe('charge');
    press('slash'); run(0.1); inp.held.draw = false;
    expect(kidInfo()!.seen).toEqual(['draw', 'slash']);
  });
  it('a plain attack, a dash, a back-step, a skill still on cooldown teach nothing', () => {
    cleared(); const h = hero();
    for (const k of ['atk', 'back', 'roll', 'jump'] as const) { press(k); run(0.2); Object.assign(h, { state: 'idle', move: null, z: 0, vz: 0, x: 136, face: -1 }); }
    game.freeSkills = false; h.cds.rise = 3; press('rise'); run(0.1);
    expect(kidInfo()!.seen).toEqual([]);
  });
  it('the third learned: it runs into the hero\'s shadow in 0.6 s; the shard is kept and saved, no control lost, nothing on screen', () => {
    let saves = 0; hooks.writeSave = () => { saves++; };
    cleared(); game.msgs = []; game.banner = null; saves = 0;
    for (const k of ['rise', 'arc', 'spin'] as const) expect(cast(k)).toBe(true);
    expect(cast('meteor')).toBe(false); // three are enough
    run(3, () => kidInfo()?.phase === 'run'); expect(kidInfo()).toMatchObject({ phase: 'run', learned: 3 });
    expect(save.flags.shards).toEqual([]);
    let t = 0; while (kidNow() && t < 2) { tick(STEP); t += STEP; }
    expect(t).toBeGreaterThan(S.run - 0.05); expect(t).toBeLessThan(S.run + 0.05);
    expect(save.flags.shards).toEqual(['buck']); expect(saves).toBe(1);
    expect([game.msgs.length, game.talk.length, game.banner]).toEqual([0, 0, null]);
    expect(runStats().maxLock).toBe(0);
    skipToRoom(0); skipToWave(99); expect(kidNow()).toBeUndefined();
  });
  it('walking out of the door while it is on its way still counts', () => {
    cleared(); for (const k of ['rise', 'arc', 'spin'] as const) cast(k);
    enterRoom(1); expect(save.flags.shards).toEqual(['buck']);
    cleared(2); cast('rise'); cast('arc'); enterRoom(1); expect(save.flags.shards).toEqual(['buck']);
  });
  it('the joystick fades where it stands (phones: it comes out right there)', () => {
    cleared(); expect(dangerRects()).toEqual([{ x0: S.at[0] - 4, x1: S.at[0] + 4, y0: S.at[1] - 20, y1: S.at[1] }]);
  });
  it('it cannot be hit and does not hold up the door or the fight', () => {
    cleared(); const e = kidNow()!, hp = e.hp;
    expect(propHit(e, 99)).toBe(false); expect([e.hp, e.state]).toEqual([hp, 'idle']);
    hero().x = e.x + 4; hero().y = e.y; run(0.5); expect(hero().x).toBeCloseTo(e.x + 4, 5);
    expect(game.doorOpen).toBe(true);
  });
});

describe('how long it stays', () => {
  it('8 s, then back into the corner, with nothing lost: it is there again next time', () => {
    cleared(); run(S.life - 0.1); expect(kidInfo()!.phase).toBe('watch');
    run(0.2); expect(kidInfo()!.phase).toBe('sink'); expect(cast('rise')).toBe(false);
    run(S.sink + 0.1); expect(kidNow()).toBeUndefined(); expect(save.flags.shards).toEqual([]);
    cleared(); expect(kidInfo()).toMatchObject({ phase: 'watch', learned: 0, seen: [] });
  });
  it('its seconds wait until the corner is on screen (the hero won the fight far from it), however long', () => {
    cleared(1, undefined, 700); game.camX = 500; run(20); expect(kidInfo()).toMatchObject({ phase: 'watch', left: S.life });
    hero().x = S.at[0] + 100; game.camX = 0; run(1); expect(kidInfo()!.left).toBeCloseTo(S.life - 1, 1);
    hero().x = 800; game.camX = 500; run(S.life); expect(kidNow()).toBeUndefined(); // seen once, they run on
  });
  it('each skill learned leaves at least 5 s; with more left it takes nothing away', () => {
    cleared(); cast('rise'); run(2, () => kidInfo()!.learned === 1); expect(kidInfo()!.left).toBeGreaterThan(S.refill + 1);
    cleared(); run(S.life - 1.5); cast('rise'); run(2, () => kidInfo()!.learned === 1); expect(kidInfo()!.left).toBeCloseTo(S.refill, 1);
  });
  it('a skill seen in the last moment is still copied', () => {
    cleared(); run(S.life - 0.1); cast('rise'); run(S.delay + S.act + 0.1);
    expect(kidInfo()).toMatchObject({ phase: 'watch', learned: 1 });
  });
  it('it copies the hero half a beat late', () => {
    cleared(); run(1); const h = hero(); h.cds.arc = 0; press('arc'); tick(STEP);
    const past = () => kidNow()!.prop!.kid!.past[0].h.mkey;
    expect(h.mkey).toBe('arc'); expect(past()).toBeNull();
    run(S.delay - 0.05); expect(past()).toBeNull(); run(0.1); expect(past()).toBe('arc');
  });
});

describe('the bots', () => {
  for (const style of ['fast', 'walk'] as const) it(`${style}: walks past it; with \`shade\` on it shows it three skills`, () => {
    cleared(); game.freeSkills = false; setBot(true, style); run(2.5); expect(kidInfo()?.seen ?? []).toEqual([]);
    cleared(1, undefined, 500); bot.shade = true; setBot(true, style); run(20, () => save.flags.shards.length > 0);
    expect(save.flags.shards).toEqual(['buck']);
  });
});

describe('the only words about it', () => {
  it('the 皮普 line for a hero awake without it, once, for that stay in town', () => {
    save.finished = true; save.branch = 'blood';
    arriveTown(save); expect(townView(save).guide.key).toBe(guideKey(save)); // not awake: nothing
    setFlags({ awakened: true });
    arriveTown(save); arriveTown(save); // also coming back from a panel
    expect(townView(save).guide).toMatchObject({ key: 'town.shadow', who: 'pip', text: '奥娜托我带话：影子学你，你就让它学完。' });
    resetRun(); arriveTown(save); expect(townView(save).guide.key).toBe(guideKey(save));
    expect(save.flags.seen.filter((k) => k === 'town.shadow')).toHaveLength(1);
  });
  it('a hero who heard 奥娜 is not told again', () => {
    save.finished = true; save.branch = 'blood'; setFlags({ awakened: true, seen: ['lake.shadow'] });
    arriveTown(save); expect(townView(save).guide.key).toBe(guideKey(save));
  });
});
