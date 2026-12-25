// BACKLOG 111 (SPEC M4 7.): 审判庭地牢, 维克多 and 夜罚者, 玛格 on the 刑台, the sealed chapel and the king. 维克多's moves:
// 横斩 (`box`), 锁链 (`chain`: an aim band, a hit drags the hero to 40 px in front of him), 处刑斩 (his signature: `marks`
// from the `floor` with `safeBack`: he turns where he stands to face 玛格 while she is bound, otherwise the hero; the whole
// floor is hit except the 90 px behind him; the first interrupt lets 玛格 go), and in rage he changes into 夜罚者 once
// (`form`: 0.8 s of super armor, d8.full) and adds 夜翼俯冲 (`dash`) and 罪匣开 (`ring`). The chapel (room 3) has no waves
// and no hint at all; three hits light the king on his throne (d8.king, d8.sorry).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM, ROOM_EDGE } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, enterRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { safeSpan } from '../../src/logic/victor';
import { statusOf } from '../../src/logic/status';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { learned } from '../../src/logic/absorb';
import { setBot, bot } from '../../src/logic/bot';
import { walkCfg } from '../../src/logic/walkBot';
import { propsInRoom } from '../../src/logic/props';
import { fixFlags } from '../../src/logic/flags';
import { lakeOpen, lakeShown } from '../../src/logic/lake';
import { townView, guideKey } from '../../src/logic/town';
import { townLayers } from '../../src/logic/townSound';
import { shotLane } from '../../src/logic/zones';
import type { BranchId } from '../../src/logic/data';
import type { ChainProj, Mon } from '../../src/logic/types';

const CRYPT = 7;
function fresh(cleared = CRYPT, branch: BranchId = 'blood'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, branch, lv: 30, finished: true, started: true });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: CRYPT, dojo: null, train: null });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(111); resetRun(); game.dungeon = CRYPT;
}
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const V = () => W.D.bosses.victor;
const keyed = (k: string): boolean => game.talk.some((t) => t.key === k);

/** The boss room as on a visit: 维克多 has landed. */
function bossRoom(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  return b;
}
/** 维克多 standing at (x, y), idle, cooldown held, the room's waves done (props of the room kept). */
function victor(x = 520, y = 222, face = 1): Mon {
  W.ents = W.ents.filter((e) => e.kind === 'prop'); W.projs = []; game.wave = 99;
  const b = makeMon('boss', x, y, 'victor'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; return b;
}
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; b.cdir = b.face; }
const strike = (b: Mon, mult = 0.01): boolean => hitTarget(W.hero!, b, { mult }, W.hero!.x);
const heavy = (b: Mon): boolean => hitTarget(W.hero!, b, W.D.moves.atk3.hits![0], W.hero!.x);
function fell(b: Mon): void { b.hp = 1; expect(strike(b)).toBe(true); expect(b.dead).toBe(true); }
const mag = (): Mon | undefined => propsInRoom().find((e) => e.prop!.kind === 'captive' && e.prop!.who === 'mag');

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); setBot(false); bot.story = true; });

describe('the data (SPEC M4 敌人总表, 数据改动)', () => {
  it('审判庭地牢 after 星塔: four rooms, the third with no waves; the king on his throne in room 3, 玛格 on the scaffold in room 4', () => {
    const d = W.D.dungeons[CRYPT], B = V();
    expect([d.name, d.chapter, d.boss, d.lv, d.firstExp, d.drops?.tiers, d.need]).toEqual(['审判庭地牢', 2, 'victor', 30, 7500, [30, 35], undefined]);
    expect(d.rooms.map((r) => r.length)).toEqual([3, 3, 0, 1]);
    expect(d.props).toEqual([
      { room: 2, kind: 'statue', who: 'king', x: 600, throne: true, lines: ['d8.king', 'd8.sorry'] },
      { room: 3, kind: 'captive', who: 'mag', x: 820, scaffold: true, line: 'd8.mag' }]);
    expect([B.lv, B.hp, B.atk, B.card, B.end, B.body, B.weak, B.parts, B.captives]).toEqual([34, 9000, 165, true, 'yield', [22, 64], [-14, 40], { 行刑大剑: 76, 锁链: 150, 罪匣: 18, 翼: 64 }, ['mag']]);
    expect(Object.entries(B.attacks).map(([k, a]) => [k, a.kind, a.do, a.part, a.wind, a.rageWind, !!a.rage, !!a.sig])).toEqual([
      ['cleave', 'sweep', 'box', '行刑大剑', 0.7, 0.65, false, false], ['chain', 'line', 'chain', '锁链', 0.9, 0.85, false, false],
      ['execute', 'screen', 'marks', '行刑大剑', 2.0, 1.8, false, true], ['dive', 'line', 'dash', '翼', 0.9, 0.9, true, false],
      ['burst', 'screen', 'ring', '罪匣', 1.3, 1.3, true, false]]);
    const E = B.attacks.execute;
    expect([E.from, E.safeBack, E.faceProp, E.frees, E.hit?.mult, E.hit?.knock, E.hit?.lift]).toEqual(['floor', 90, 'captive', true, 1.8, 200, 220]);
    expect([B.attacks.chain.reach, B.attacks.chain.pullTo]).toEqual([150, 40]);
    expect(B.form).toEqual({ time: 0.8, body: [30, 80], line: 'd8.full' });
    expect(B.armor).toContain('form');
    expect(B.skill).toEqual({ blood: 'guillotine', rune: 'plagueCircle', saint: 'wheel', cannon: 'starCannon', clock: 'overload', pistol: 'deadeye' }); // BACKLOG 214–216
    expect([B.enter, B.endLines]).toEqual(['d8.rule', ['d8.yield']]);
  });

  it('entering the boss room on a first clear: d8.rule; 玛格 bound on the scaffold at x 820', () => {
    const b = bossRoom();
    expect(keyed('d8.rule')).toBe(true); expect(b.shade).toBe(false);
    const m = mag()!; expect([m.x, m.state, m.z]).toEqual([820, 'idle', W.D.props.deck]);
  });
});

describe('锁链 (chain)', () => {
  it('the aim band from the first frame of the wind-up; the chain flies after it and hits inside the band at 0.97, not at 1.03', () => {
    const A = V().attacks.chain;
    for (const [dy, dx, hit] of [[0.97, 0.5, true], [1.03, 0.5, false], [0, 0.97, true], [0, 1.03, false]] as const) {
      fresh(); const b = victor(400, 222, 1), h = W.hero!; game.god = true;
      const L = shotLane(b, A);
      h.x = b.x + (L.x1 - b.x) * dx + (dx === 0.97 ? 0 : 0); h.y = 222 + A.half! * dy;
      if (dx !== 0.5) { h.x = L.x0 + (L.x1 - L.x0) * dx; h.y = 222; }
      start(b, 'chain'); tick(STEP);
      const w = bossWarning(b); expect(w && 'lane' in w ? w.lane : null).toEqual(L);
      expect(W.projs.some((p) => p.k === 'chain')).toBe(false);
      const hp0 = h.hp; game.god = false; h.maxHp = 1e9; h.hp = 1e9;
      run(1.4, () => (W.projs.some((p) => p.k === 'chain') ? false : false));
      expect(h.hp < 1e9, `dy ${dy} dx ${dx}`).toBe(hit); void hp0;
    }
  });

  it('a hit drags the hero to 40 px in front of his body, without locking more than the hit\'s stun', () => {
    const b = victor(400, 222, 1), h = W.hero!; h.x = 520; h.y = 222; h.maxHp = 1e9; h.hp = 1e9;
    start(b, 'chain');
    run(1.6, () => !W.projs.some((p) => p.k === 'chain') && b.state !== 'wind');
    expect(h.x).toBeCloseTo(b.x + b.w / 2 + 40, 0);
    expect(runStats().maxLock).toBe(0);
  });

  it('a hero already closer than that is not dragged in; the chain is gone when he falls', () => {
    const b = victor(400, 222, 1), h = W.hero!; h.x = 470; h.y = 222; h.maxHp = 1e9; h.hp = 1e9;
    start(b, 'chain'); run(1.2, () => W.projs.some((p) => p.k === 'chain' && (p as ChainProj).hitHero));
    expect(h.x).toBeGreaterThanOrEqual(470 - 1);
    fresh(); const b2 = victor(400, 222, 1); W.hero!.x = 540; start(b2, 'chain'); run(0.95);
    expect(W.projs.some((p) => p.k === 'chain')).toBe(true);
    fell(b2); run(0.5); expect(W.projs.some((p) => p.k === 'chain')).toBe(false);
  });
});

describe('处刑斩 (execute): the open strip (SPEC M4 7. 贴墙时的安全区)', () => {
  const A = () => V().attacks.execute;
  it('x 520 facing right: [430, 520]; x 40 facing right: [14, 104]; x 1000 facing left: [936, 1026]', () => {
    for (const [x, f, want] of [[520, 1, [430, 520]], [40, 1, [14, 104]], [1000, -1, [936, 1026]]] as const) {
      const b = victor(x, 222, f); expect(safeSpan(b, A())).toEqual(want);
    }
  });

  it('50 random spots × both faces: always 90 wide and inside [14, 1026]', () => {
    for (let i = 0; i < 50; i++) for (const f of [1, -1]) {
      const x = ROOM_EDGE + ((i * 7919) % 1000) / 1000 * (ROOM.w - 2 * ROOM_EDGE), b = victor(x, 222, f), [lo, hi] = safeSpan(b, A());
      expect(hi - lo).toBeCloseTo(90, 6); expect(lo).toBeGreaterThanOrEqual(ROOM_EDGE); expect(hi).toBeLessThanOrEqual(ROOM.w - ROOM_EDGE);
    }
  });

  it('inside the strip (5 px in from each end and the middle, top / middle / bottom of the floor) no hit; 5 px out a hit; against the wall on the strip side no hit', () => {
    // the 修炼场 rule for facing (no one bound): he faces the hero at the start, so the hero is put in front first, then moved
    for (const [x, f] of [[520, 1], [40, 1], [1000, -1]] as const) {
      const b0 = victor(x, 222, f), [lo, hi] = safeSpan(b0, A());
      const spots: [number, number, boolean][] = [];
      for (const y of [ROOM.top, 222, ROOM.bot]) spots.push([lo + 5, y, false], [hi - 5, y, false], [(lo + hi) / 2, y, false]);
      if (lo - 5 >= ROOM_EDGE) spots.push([lo - 5, 222, true]);
      if (hi + 5 <= ROOM.w - ROOM_EDGE) spots.push([hi + 5, 222, true]);
      if (lo === ROOM_EDGE) spots.push([ROOM_EDGE, 222, false]);
      if (hi === ROOM.w - ROOM_EDGE) spots.push([ROOM.w - ROOM_EDGE, 222, false]);
      for (const [hx, hy, hit] of spots) {
        fresh(); game.dojo = null; const b = victor(x, 222, f), h = W.hero!;
        h.x = x + f * 200; h.y = 222; start(b, 'execute'); tick(STEP); // faces the hero (in front)
        expect(b.face).toBe(f); expect(b.safe).toEqual([lo, hi]);
        h.x = hx; h.y = hy; h.maxHp = 1e9; h.hp = 1e9;
        run(2.2, () => { h.x = hx; h.y = hy; return b.state === 'recover'; });
        expect(h.hp < 1e9, `x ${x} hero ${hx},${hy}`).toBe(hit);
      }
    }
  });

  it('the far end of the strip at 0.97 / 1.03 of `safeBack` behind him: no hit inside, a hit outside (SPEC M4 验收 新执行器, BACKLOG 121)', () => {
    for (const [scale, hit] of [[0.97, false], [1.03, true]] as const) {
      fresh(); game.dojo = null; const x = 520, b = victor(x, 222, 1), h = W.hero!;
      h.x = x + 200; h.y = 222; start(b, 'execute'); tick(STEP);
      const hx = x - A().safeBack! * scale;
      h.x = hx; h.maxHp = 1e9; h.hp = 1e9;
      run(2.2, () => { h.x = hx; h.y = 222; return b.state === 'recover'; });
      expect(h.hp < 1e9, `${scale} × safeBack`).toBe(hit);
    }
  });

  it('the warning is the whole floor but the strip, from the first frame of the wind-up; jumping above `top` or invincibility also keeps the hero safe', () => {
    const b = victor(520, 222, 1), h = W.hero!; h.x = 800; h.y = 222;
    start(b, 'execute'); tick(STEP);
    const w = bossWarning(b); expect(w && 'floor' in w ? w.floor.safe : null).toEqual([430, 520]);
    h.inv = 5; h.maxHp = 1e9; h.hp = 1e9;
    run(2.2, () => b.state === 'recover'); expect(h.hp).toBe(1e9);
  });

  it('with 玛格 bound he faces her (the hero on the other side too); he never turns or walks through the wind-up', () => {
    const b0 = bossRoom(); b0.remove = true; W.ents = W.ents.filter((e) => e !== b0);
    const b = victor(520, 222, -1), h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    expect(mag()?.state).toBe('idle');
    start(b, 'execute'); tick(STEP); expect(b.face).toBe(1); expect(b.safe).toEqual([430, 520]);
    const x = b.x; run(2.5, () => { expect(b.face).toBe(1); h.x = 300 + 10 * Math.sin(game.atime); return b.state === 'recover'; });
    expect(b.x).toBe(x);
  });

  it('light hits through the wind-up push him back a little; the strip stays where it was set, he keeps facing, no interrupt', () => {
    const b = victor(520, 222, 1), h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    start(b, 'execute'); tick(STEP);
    const x0 = b.x, safe0 = [...b.safe!], f0 = b.face;
    h.x = b.x - 30; for (let i = 0; i < 5; i++) { strike(b); run(0.15); } // each light hit's hit-stop, then a few frames of push
    expect(b.x).not.toBe(x0); expect(b.safe).toEqual(safe0); expect(b.face).toBe(f0); expect(b.state).toBe('wind');
  });

  it('no one bound (the 修炼场, 玛格 rescued, or let go this fight): he faces the hero', () => {
    save.flags.rescued.mag = true; const b0 = bossRoom(); expect(mag()).toBeUndefined();
    W.ents = W.ents.filter((e) => e !== b0);
    const b = victor(520, 222, 1), h = W.hero!; h.x = 300; game.god = true;
    start(b, 'execute'); tick(STEP); expect(b.face).toBe(-1); expect(b.safe).toEqual([520, 610]);
  });
});

describe('处刑斩 and 玛格 (frees)', () => {
  it('the first interrupt lets 玛格 go (d8.mag, rescued.mag), she walks out left; the second lets no one go', () => {
    const b = bossRoom(), h = W.hero!; game.god = true;
    b.x = 520; b.cd = 99; b.state = 'idle'; h.x = 480; h.y = b.y;
    b.brkCd = 0; start(b, 'execute'); tick(STEP); expect(b.face).toBe(1);
    expect(heavy(b)).toBe(true); expect(b.state).toBe('interrupted');
    expect(save.flags.rescued.mag).toBe(true); expect(keyed('d8.mag')).toBe(true);
    const m = mag()!; expect(m.state).toBe('lit');
    run(1.5); expect(m.x).toBeLessThan(820);
    const talk = game.talk.length;
    b.brkCd = 0; b.state = 'idle'; start(b, 'execute'); tick(STEP);
    expect(b.face).toBe(h.x > b.x ? 1 : -1); // no one bound any more: toward the hero
    heavy(b); expect(b.state).toBe('interrupted'); expect(game.talk.length).toBeLessThanOrEqual(talk);
    expect(runStats().bossMoves['victor.execute']?.interrupts).toBe(2);
  });

  it('never interrupted, 玛格 is let go as he falls (BACKLOG 231: beating him fast must not shut the main story), after his own line', () => {
    const b = bossRoom(); W.hero!.x = b.x - 60; expect(save.flags.rescued.mag).toBeUndefined(); fell(b);
    expect(save.flags.rescued.mag).toBe(true); expect(mag()!.state).toBe('lit'); expect(keyed('d8.mag')).toBe(false);
    const said = game.talk.map((t) => t.key); expect(said).toContain('d8.magLate'); expect(said.indexOf('d8.magLate')).toBeGreaterThan(said.indexOf('d8.yield'));
    save.lv = 35; save.cleared = CRYPT + 1; expect(lakeShown()).toBe(true); expect(lakeOpen()).toBe(true);
    // a save from before: met as a star shade with her still bound, he lets her go all the same
    fresh(CRYPT + 1); const s = bossRoom(); expect(s.shade).toBe(true); expect(mag()?.state).toBe('idle');
    s.cd = 99; s.state = 'idle'; game.god = true; start(s, 'execute'); tick(STEP); expect(s.face).toBe(mag()!.x > s.x ? 1 : -1);
    fell(s); expect(save.flags.rescued.mag).toBe(true);
  });
  it('a save with 维克多 beaten and 玛格 still bound: she is back once it is read; one that has not got to him is left alone', () => {
    fresh(CRYPT + 1); save.lv = 36; fixFlags(); expect(save.flags.rescued.mag).toBe(true); expect(lakeOpen()).toBe(true);
    fresh(CRYPT); fixFlags(); expect(save.flags.rescued.mag).toBeUndefined();
  });
  it('let go before, she says nothing more as he falls', () => {
    const b = bossRoom(); game.god = true; b.brkCd = 0; b.state = 'idle'; start(b, 'execute'); tick(STEP); heavy(b); expect(save.flags.rescued.mag).toBe(true); fell(b); expect(keyed('d8.magLate')).toBe(false);
  });
});

describe('夜罚者 (form)', () => {
  it('rage changes him once: 0.8 s of super armor (not invincibility), no moves, d8.full; then the bigger body', () => {
    const b = bossRoom(), h = W.hero!; h.x = b.x - 300; game.god = true;
    b.hp = b.maxHp * 0.49; tick(STEP);
    expect([b.phase, b.state, b.form]).toEqual([2, 'form', true]);
    expect(statusOf(b)).toBe('armor'); expect(keyed('d8.full')).toBe(true);
    heavy(b); expect(b.state).toBe('form'); // a heavy hit does not interrupt it (only a wind-up can be)
    const t = run(2, () => b.state !== 'form');
    expect(t).toBeGreaterThanOrEqual(0.75); expect(t).toBeLessThan(1.0); // 0.8 s (and the hit-stop of that heavy hit)
    expect([b.w, b.h]).toEqual([30, 80]);
    b.hp = b.maxHp * 0.2; run(2); expect(game.talk.filter((t) => t.key === 'd8.full').length).toBeLessThanOrEqual(1);
    expect(b.state).not.toBe('form');
  });
});

describe('the chapel (room 3)', () => {
  const king = (): Mon | undefined => propsInRoom().find((e) => e.prop!.kind === 'statue' && e.prop!.who === 'king');
  it('no waves, the door open on entering; no bubble, no banner, nothing for a while', () => {
    enterRoom(2);
    expect([game.doorOpen, game.cleared]).toEqual([true, true]);
    expect(king()?.x).toBe(600); expect(king()?.prop?.throne).toBe(true);
    run(5);
    expect(game.talk).toEqual([]); expect(game.banner).toBeNull();
    expect(W.ents.filter((e) => e.kind !== 'prop')).toEqual([]);
  });

  it('three hits light the king: d8.king then d8.sorry, rescued.king; he walks out left', () => {
    enterRoom(2); const s = king()!;
    Object.assign(W.hero!, { x: s.x - 24, y: s.y, face: 1 });
    for (const c of [1, 2]) hitTarget(W.hero!, s, { mult: 1 }, W.hero!.x, undefined, c);
    expect(save.flags.rescued.king).toBeUndefined();
    hitTarget(W.hero!, s, { mult: 1 }, W.hero!.x, undefined, 3);
    expect(save.flags.rescued.king).toBe(true);
    run(W.D.props.light + 0.1);
    expect(game.talk.map((t) => t.key)).toEqual(['d8.king', 'd8.sorry']);
    const x = s.x; run(1); expect(s.x).toBeLessThan(x);
  });

  for (const style of ['fast', 'walk'] as const) {
    it(`${style} bot with story on: lights him and hears both his lines before the door`, () => {
      setBot(true, style); bot.story = true; enterRoom(2);
      const said: string[] = [];
      for (let i = 0; i < 60 * 40 && game.room === 2; i++) { tick(STEP); for (const t of game.talk) if (!said.includes(t.key)) said.push(t.key); }
      expect(game.room).toBe(3); expect(save.flags.rescued.king).toBe(true);
      expect(said).toEqual(['d8.king', 'd8.sorry']);
    });
  }

  it('walking by is fine, and he is there again next time', () => {
    setBot(true, 'walk'); bot.story = false;
    enterRoom(2);
    for (let i = 0; i < 60 * 30 && game.room === 2; i++) tick(STEP);
    expect(game.room).toBe(3); expect(save.flags.rescued.king).toBeUndefined();
    setBot(false); fresh(); enterRoom(2);
    expect(king()?.state).toBe('idle');
  });
});

describe('giving up (yield) and the core', () => {
  for (const [br, skill] of [['blood', 'guillotine'], ['rune', 'plagueCircle'], ['saint', 'wheel']] as const) {
    it(`the first clear teaches ${br} its Lv30 skill (${skill}); d8.yield; only absorbing locks the hero (≤ 3 s)`, () => {
      fresh(CRYPT, br); const b = bossRoom(); W.hero!.x = b.x - 60;
      expect(learned(skill)).toBe(false);
      fell(b); expect(b.end).toBe('yield'); expect(keyed('d8.yield')).toBe(true);
      run(14, () => !!game.card);
      expect(game.card?.key).toBe(skill); expect(learned(skill)).toBe(true);
      expect(runStats().maxLock).toBeLessThanOrEqual(3);
    });
  }

  it('the door takes the hero once the core is in: clearing 审判庭地牢 counts', () => {
    const b = bossRoom(), h = W.hero!; h.x = b.x - 60; h.y = b.y; fell(b);
    run(14, () => !!game.card);
    h.x = ROOM.w - 70; keys.ArrowRight = true;
    run(10, () => game.mode !== 'play'); keys.ArrowRight = false;
    expect(game.mode).toBe('result'); expect(save.cleared).toBe(CRYPT + 1);
  });
});

describe('the walking bot breaks 处刑斩 from behind', () => {
  it('in most tries it gets into the strip and interrupts with a heavy hit', () => {
    let broke = 0, hit = 0;
    for (let i = 0; i < 6; i++) {
      fresh(); const b = victor(520, 222, 1), h = W.hero!; h.x = 700; h.y = 222; h.maxHp = 1e9; h.hp = 1e9;
      h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0;
      setBot(true, 'walk');
      b.brkCd = 0; start(b, 'execute');
      run(2.2, () => b.state !== 'wind');
      if (b.state === 'interrupted') broke++;
      if (h.hp < 1e9) hit++;
      setBot(false);
    }
    expect(broke, `${broke}/6, hit ${hit}`).toBeGreaterThanOrEqual(4);
  });
});

describe('the walking bot spares him while 玛格 is bound (BACKLOG 113 CI: he sometimes fell before 处刑斩 was broken)', () => {
  it('below walkCfg.spare of his HP, after a 处刑斩 it could not break, it waits for the next one: 玛格 is let go before he falls', () => {
    const out: string[] = [];
    for (const x of [200, 420, 700, 950]) {
      fresh(); const b = bossRoom(), h = W.hero!; h.maxHp = 1e9; h.hp = 1e9; h.x = x;
      b.hp = Math.floor(b.maxHp * 0.25); expect(0.25).toBeLessThan(walkCfg.spare);
      b.brkCd = 3; // the first 处刑斩 cannot be broken (the bot missed it): the fight goes on to the next one
      setBot(true, 'walk'); bot.story = true;
      run(120, () => !!save.flags.rescued.mag || b.dead);
      out.push(`${x}: ${save.flags.rescued.mag ? 'freed' : b.dead ? 'fell' : 'neither'}`);
      setBot(false);
    }
    expect(out.join(', ')).toBe('200: freed, 420: freed, 700: freed, 950: freed');
  });
  it('with 玛格 rescued it fights on as before', () => {
    fresh(); save.flags.rescued.mag = true; const b = bossRoom(), h = W.hero!; h.maxHp = 1e9; h.hp = 1e9;
    b.hp = Math.floor(b.maxHp * 0.1); const hp0 = b.hp;
    setBot(true, 'walk'); bot.story = true;
    run(30, () => b.dead); setBot(false);
    expect(b.hp).toBeLessThan(hp0);
  });
});

describe('落星镇 after 审判庭地牢 (SPEC M4 7.)', () => {
  it('玛格 back under the beacon (哼歌), the king on the bench by it (祷词) when lit', () => {
    Object.assign(save, { cleared: CRYPT + 1 }); save.flags.rescued.mag = true; save.flags.rescued.king = true;
    const v = townView(save), ids = v.people.map((p) => p.id);
    expect(ids).toContain('mag'); expect(v.people.find((p) => p.id === 'king')?.x).toBe(168);
    expect(townLayers(save.flags)).toEqual(expect.arrayContaining([10, 11]));
    delete save.flags.rescued.mag;
    expect(townView(save).people.map((p) => p.id)).not.toContain('mag');
    expect(guideKey(save)).toBe('town.d8NoMag');
  });
});
