// BACKLOG 109 (SPEC M4 6.): 星塔, 赛勒斯 and 艾米. 赛勒斯's moves: 星弹 (a slow magic orb along his row, `orb`), 时针
// (`marks` at the hero's feet and either side), 倒转 (`rewind`, his signature: the hourglass engine turns through a 1.2 s
// wind-up; uninterrupted he gets back the HP lost in the last 6 s and never moves; the first time, d7.rewind;
// interrupted, nothing comes back), 星环 in rage (`ring`). Beaten on a first clear he sits down in his spilt sand (d7.yield,
// the hero's d7.reply), the core flies out of the engine (this branch's Lv25 skill); he stays sitting. 艾米's grey statue
// stands in room 2: three hits light her (d7.amy), she walks out; passing her by is fine, she is there next time.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { hpAgo } from '../../src/logic/rewind';
import { orbTouches } from '../../src/logic/mobs5';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { learned } from '../../src/logic/absorb';
import { wearBest } from '../../scripts/balance/playthrough';
import { setBot, bot } from '../../src/logic/bot';
import { propsInRoom } from '../../src/logic/props';
import { townView, guideKey } from '../../src/logic/town';
import { inEllipse } from '../../src/logic/zones';
import type { BranchId } from '../../src/logic/data';
import type { Mon, OrbProj } from '../../src/logic/types';

const TOWER = 6;
function fresh(cleared = TOWER, branch: BranchId = 'blood'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, branch, lv: 25, finished: true, started: true });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: TOWER, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(109); resetRun(); game.dungeon = TOWER;
}
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const C = () => W.D.bosses.cyrus;
const keyed = (k: string): boolean => game.talk.some((t) => t.key === k);
const hurt = (hp0: number): boolean => W.hero!.hp < hp0;

/** The boss room as on a visit: 赛勒斯 has landed. */
function bossRoom(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  return b;
}
/** 赛勒斯 standing at (x, y), idle, cooldown held, the room's waves done. */
function cyrus(x = 560, y = 222, face = -1): Mon {
  resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'cyrus'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; return b;
}
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; b.cdir = b.face; }
/** A light hit from the hero (`mult` of its attack). */
const strike = (b: Mon, mult = 0.01): boolean => hitTarget(W.hero!, b, { mult }, W.hero!.x);
/** A heavy hit (the third chain hit). */
const heavy = (b: Mon): boolean => hitTarget(W.hero!, b, W.D.moves.atk3.hits![0], W.hero!.x);
function fell(b: Mon): void { b.hp = 1; expect(strike(b)).toBe(true); expect(b.dead).toBe(true); }
/** Keeps the hero out of everything (far left, god mode). */
const away = (): void => { const h = W.hero!; h.x = 60; h.y = 222; game.god = true; };

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); setBot(false); bot.story = true; });

describe('the data (SPEC M4 敌人总表, 数据改动)', () => {
  it('星塔 after 王道关, 赛勒斯 Lv29 9900 / 140 (BACKLOG 120, 170), four moves from the hand, the clock and the hourglass engine', () => {
    const d = W.D.dungeons[TOWER], B = C();
    expect([d.name, d.chapter, d.boss, d.lv, d.firstExp, d.drops?.tiers, d.need]).toEqual(['星塔', 2, 'cyrus', 25, 4000, [25, 30], undefined]);
    expect(d.props).toEqual([{ room: 1, kind: 'statue', who: 'amy', x: 640, line: 'd7.amy' }]);
    expect(d.rooms.map((r) => r.length)).toEqual([3, 3, 1]);
    expect([B.lv, B.hp, B.atk, B.card, B.end, B.sit, B.body, B.weak, B.parts]).toEqual([29, 9900, 140, true, 'yield', true, [20, 62], [-30, 44], { 手: 30, 沙漏引擎: 40, 天文钟: 0 }]);
    expect(Object.entries(B.attacks).map(([k, a]) => [k, a.kind, a.do, a.part, a.wind, a.rageWind, !!a.rage, !!a.sig])).toEqual([
      ['orb', 'projectile', 'orb', '手', 0.6, 0.5, false, false], ['hands', 'area', 'marks', '天文钟', 0.6, 0.5, false, false],
      ['rewind', 'self', 'rewind', '沙漏引擎', 1.2, 1.2, false, true], ['ring', 'screen', 'ring', '沙漏引擎', 1.3, 1.3, true, false]]);
    expect(B.attacks.rewind.back).toBe(6);
    expect(B.skill).toEqual({ blood: 'bloodLink', rune: 'deathKnight', saint: 'flurry', cannon: 'mortar', clock: 'ironGuard', pistol: 'twinRun', element: 'stormCloud', summon: 'stoneGolem', chrono: 'turnBack', raven: 'decoy', venom: 'numbDart', hunter: 'campfire', paladin: 'sanctum' /* BACKLOG 330 */, judge: 'dread' /* 331 */, dragon: 'mountForm' /* 333 */ }); // BACKLOG 214–216
    expect([B.enter, B.endLines, B.rewindLine]).toEqual(['d7.engine', ['d7.yield', 'd7.reply'], 'd7.rewind']);
  });

  it('entering the boss room on a first clear: d7.engine', () => {
    bossRoom();
    expect(game.talk[0]?.key).toBe('d7.engine');
  });
});

describe('倒转 (rewind)', () => {
  it('uninterrupted, the HP lost in the 6 s before it comes back (all of it), and he does not move', () => {
    const b = cyrus(); away();
    run(1); strike(b, 2); run(2); strike(b, 2); run(1);
    const before = b.maxHp; expect(b.hp).toBeLessThan(before);
    start(b, 'rewind');
    run(0.2); strike(b, 1); // a light hit during the wind-up is wound back too
    run(0.95); const x = b.x, y = b.y; // its push is over: from here on he must not move
    run(0.3, () => b.state !== 'wind');
    expect(b.state).toBe('recover');
    expect(b.hp).toBe(before);
    expect([b.x, b.y]).toEqual([x, y]);
    expect(b.rewinds).toBe(1);
  });

  it('only the last 6 s come back: a wound older than that stays', () => {
    const b = cyrus(); away();
    strike(b, 2); const after1 = b.hp; run(7);
    strike(b, 2); expect(b.hp).toBeLessThan(after1);
    start(b, 'rewind'); run(1.5, () => b.state === 'recover');
    expect(b.hp).toBe(after1);
  });

  it('a heavy hit in the wind-up interrupts it: nothing comes back, the sand spills', () => {
    const b = cyrus(), h = W.hero!; game.god = true;
    h.x = b.x - 40; h.y = b.y; strike(b, 2); run(1);
    b.brkCd = 0; start(b, 'rewind'); run(0.5);
    const hp = b.hp, parts = W.parts.length;
    heavy(b); expect(b.state).toBe('interrupted');
    run(0.05); expect(W.parts.length).toBeGreaterThan(parts);
    run(2); expect(b.hp).toBeLessThanOrEqual(hp); expect(b.rewinds ?? 0).toBe(0);
    expect(keyed('d7.rewind')).toBe(false);
  });

  it('the first rewind that comes off says d7.rewind, once; a star shade says nothing', () => {
    let b = cyrus(); away();
    strike(b, 2); start(b, 'rewind'); run(1.5);
    expect(keyed('d7.rewind')).toBe(true);
    game.talk = []; strike(b, 2); b.state = 'idle'; start(b, 'rewind'); run(1.5);
    expect(b.rewinds).toBe(2); expect(keyed('d7.rewind')).toBe(false);
    fresh(TOWER + 1); b = cyrus(); away(); expect(b.shade).toBe(true);
    strike(b, 2); start(b, 'rewind'); run(1.5);
    expect(b.rewinds).toBe(1); expect(keyed('d7.rewind')).toBe(false);
  });

  it('he only turns the hourglass with something to wind back; it shows no ground warning and hurts no one', () => {
    const b = cyrus(), h = W.hero!; h.x = b.x - 200; h.y = b.y; b.cd = 0;
    // full HP: never picks it
    for (let i = 0; i < 40; i++) { b.state = 'idle'; b.cd = 0; tick(STEP); expect(b.mv).not.toBe('rewind'); b.mv = ''; }
    expect(hpAgo(b, 6)).toBe(b.hp);
    start(b, 'rewind'); expect(bossWarning(b)).toBeNull();
    const hp0 = h.hp; run(1.5); expect(hurt(hp0)).toBe(false);
  });
});

describe('星弹 (orb)', () => {
  it('flies along his row; hits only inside the orb\'s radius (0.97 / 1.03, in depth and ahead), once', () => {
    const A = C().attacks.orb, r = A.radius!;
    for (const [dy, hit] of [[0.97 * r, true], [1.03 * r, false]] as const) {
      const b = cyrus(560, 222, -1), h = W.hero!; h.x = 300; h.y = 222 + dy; h.z = 0;
      const hp0 = h.hp; start(b, 'orb');
      run(3, () => { h.x = 300; h.y = 222 + dy; h.vx = 0; h.vy = 0; return !W.projs.some((p) => p.k === 'orb') && b.state !== 'wind'; });
      expect(hurt(hp0), `dy ${dy.toFixed(1)}`).toBe(hit);
    }
    const p = { x: 300, y: 222, A } as unknown as OrbProj, hw = 14;
    expect(orbTouches(p, 300 + 0.97 * (r + hw / 2), 222, 0, hw)).toBe(true);
    expect(orbTouches(p, 300 + 1.03 * (r + hw / 2), 222, 0, hw)).toBe(false);
  });

  it('the orb leaves his hand (`muzzle`) when the wind-up ends, aimed the way he faced when it began', () => {
    const b = cyrus(560, 222, -1), h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    start(b, 'orb');
    const t = run(2, () => W.projs.some((p) => p.k === 'orb'));
    expect(t).toBeGreaterThanOrEqual(C().attacks.orb.wind - STEP / 2);
    const o = W.projs.find((p) => p.k === 'orb') as OrbProj; expect(o.vx).toBeLessThan(0);
    // from his raised palm, where render/cyrus.ts draws it (bosses.json `muzzle`)
    const [mx, mz] = C().attacks.orb.muzzle!; expect(o.z).toBe(mz); expect(Math.abs(o.x - (b.x - mx))).toBeLessThanOrEqual(C().attacks.orb.speed! * STEP + 0.01); // at most one frame of flight
  });
});

describe('时针 (hands)', () => {
  it('three spots at the hero\'s feet and 50 px either side, from the first frame of the wind-up; hit at 0.97, missed at 1.03', () => {
    const A = C().attacks.hands;
    for (const [k, hit] of [[0.97, true], [1.03, false]] as const) {
      const b = cyrus(560, 222, -1), h = W.hero!; h.x = 300; h.y = 222;
      start(b, 'hands'); tick(STEP);
      const w = bossWarning(b); if (!w || !('marks' in w)) throw new Error('no marks');
      expect(w.marks.map((m) => m.z.x)).toEqual([300, 250, 350]);
      const z = w.marks[0].z, hx = z.x + k * z.rx, hp0 = h.hp;
      expect(inEllipse(z, hx, z.y)).toBe(hit);
      // stand between the spots so only the middle one can reach
      run(3, () => { h.x = hx; h.y = z.y; h.vx = 0; h.vy = 0; h.z = 0; return b.state === 'recover'; });
      expect(hurt(hp0), `at ${k}`).toBe(hit);
      expect([z.rx, z.ry]).toEqual([A.radius, A.hitDepth]);
    }
  });
});

describe('the bot interrupts 倒转 first', () => {
  for (const style of ['fast', 'walk'] as const) {
    it(`${style}: a rewind wind-up in reach is interrupted`, () => {
      let tries = 0, broke = 0;
      for (let i = 0; i < 6; i++) {
        fresh(); const b = cyrus(400, 222, -1), h = W.hero!; h.x = 360; h.y = 222; game.god = true;
        h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0;
        setBot(true, style);
        strike(b, 2); b.brkCd = 0; start(b, 'rewind'); tries++;
        run(1.3, () => b.state !== 'wind');
        if (b.state === 'interrupted') broke++;
        setBot(false);
      }
      expect(broke, `${broke}/${tries}`).toBeGreaterThanOrEqual(tries - 1);
    });
  }
});

describe('giving up: sitting in the sand (sit)', () => {
  it('on a first clear he sits (d7.yield, then the hero\'s d7.reply), the core comes out after; only absorbing locks the hero; he stays sitting', () => {
    const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y;
    fell(b);
    expect(b.end).toBe('sit');
    expect(game.talk.map((t) => [t.key, t.ent === W.hero])).toEqual([['d7.yield', false], ['d7.reply', true]]);
    expect(game.absorb?.key).toBe('bloodLink'); expect(game.absorb?.on).toBe(false);
    run(12, () => !!game.card);
    expect(game.card?.key).toBe('bloodLink'); expect(learned('bloodLink')).toBe(true);
    expect(runStats().maxLock).toBeGreaterThan(1.55); expect(runStats().maxLock).toBeLessThanOrEqual(1.7);
    const x = b.x, hp0 = h.hp; run(4, () => { h.x = b.x - 20; h.y = b.y; });
    expect([b.end, b.x, !!b.remove, h.hp]).toEqual(['sit', x, false, hp0]);
  });

  for (const [br, skill] of [['blood', 'bloodLink'], ['rune', 'deathKnight'], ['saint', 'flurry']] as const) {
    it(`the first clear teaches ${br} its Lv25 skill (${skill})`, () => {
      fresh(TOWER, br); const b = bossRoom(); W.hero!.x = b.x - 60;
      expect(learned(skill)).toBe(false);
      fell(b); run(12, () => !!game.card);
      expect(game.card?.key).toBe(skill); expect(learned(skill)).toBe(true);
    });
  }

  it('the door takes the hero once the core is in: clearing 星塔 counts', () => {
    const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y; fell(b);
    run(12, () => !!game.card);
    h.x = ROOM.w - 70; keys.ArrowRight = true;
    run(10, () => game.mode !== 'play'); keys.ArrowRight = false;
    expect(game.mode).toBe('result'); expect(save.cleared).toBe(TOWER + 1);
  });

  it('a replay is a star shade: it shatters, no lines, no core', () => {
    fresh(TOWER + 1); const b = bossRoom(); expect(b.shade).toBe(true);
    expect(keyed('d7.engine')).toBe(false);
    fell(b); expect(b.end).toBe('shatter'); expect(game.absorb).toBeFalsy();
  });
});

describe('艾米 (room 2)', () => {
  const amy = (): Mon | undefined => propsInRoom().find((e) => e.prop!.kind === 'statue' && e.prop!.who === 'amy');
  it('her grey statue stands in room 2 at x 640; three hits light her (d7.amy) and she walks out left', () => {
    skipToRoom(1); const s = amy()!; expect(s.x).toBe(640);
    for (const m of W.ents) if (m.kind !== 'prop') { m.x = 1000; m.hp = 1e9; m.maxHp = 1e9; }
    Object.assign(W.hero!, { x: s.x - 24, y: s.y, face: 1 });
    for (const c of [1, 2]) hitTarget(W.hero!, s, { mult: 1 }, W.hero!.x, undefined, c);
    expect(save.flags.rescued.amy).toBeUndefined();
    hitTarget(W.hero!, s, { mult: 1 }, W.hero!.x, undefined, 3);
    expect(save.flags.rescued.amy).toBe(true);
    run(W.D.props.light + 0.1); expect(keyed('d7.amy')).toBe(true);
    const x = s.x; run(1); expect(s.x).toBeLessThan(x);
  });

  it('passing her by is fine (the room clears), and she is there again next time', () => {
    // BACKLOG 120: in the best +0 gear its level allows (星塔's monsters have 3–4 × the HP now; in the starting gear room 1 took about 290 s)
    save.bag = W.D.equipment.map((_, id) => ({ id, lv: 0, fails: 0 })); wearBest(); resetRun(); game.dungeon = TOWER;
    setBot(true, 'fast'); bot.story = false;
    skipToRoom(1);
    for (let i = 0; i < 60 * 180 && game.room === 1; i++) tick(STEP);
    expect(game.room).toBe(2); expect(save.flags.rescued.amy).toBeUndefined();
    setBot(false); fresh(); skipToRoom(1);
    expect(amy()?.state).toBe('idle');
  });
});

describe('落星镇 after 星塔 (SPEC M4 2., 6.)', () => {
  it('town.d7 from 皮普; 艾米 at the guild door when lit; 玛格 away (the beacon tower stands empty)', () => {
    Object.assign(save, { cleared: TOWER + 1 }); save.flags.rescued.amy = true;
    const v = townView(save);
    expect(guideKey(save)).toBe('town.d7'); expect([v.guide.key, v.guide.who]).toEqual(['town.d7', 'pip']);
    expect(v.people.map((p) => p.id)).toContain('amy'); expect(v.people.find((p) => p.id === 'amy')?.x).toBe(70);
    expect(v.people.map((p) => p.id)).not.toContain('mag');
    delete save.flags.rescued.amy;
    expect(townView(save).people.map((p) => p.id)).not.toContain('amy');
    Object.assign(save, { cleared: TOWER });
    expect(townView(save).people.map((p) => p.id)).toContain('mag'); expect(guideKey(save)).toBe('town.d6');
  });
});
