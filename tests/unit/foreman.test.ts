// BACKLOG 33: 发条矿场 and 大工头. The `roller` executor (an empty cart rolls from behind him along the strip drawn from the
// start of the wind-up, hitting exactly inside it); 冲压 is `frees`: interrupting its wind-up lets a captive go (芬恩, then
// 莉拉), interrupting anything else does not; 喷汽 is rage only, both sides. 莉拉 says d4.help from her cart when he
// arrives on a first clear; beating him without freeing them is fine, they wait for the next visit (a star shade). A
// first clear lights 格林, who climbs down from the cockpit (d4.grin) and walks out; the machine stays; no skill.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM, inert } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { propsInRoom } from '../../src/logic/props';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { storyLine } from '../../src/logic/story';
import { inLane, rollerPath } from '../../src/logic/zones';
import type { Mon } from '../../src/logic/types';

function fresh(cleared = 3): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 3 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(42); resetRun();
}
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const FOREMAN = () => W.D.bosses.foreman.attacks;

/** 大工头 standing at (x, y) facing `face`, idle, cooldown held; the room's waves are done (no captives: those come with the boss room). */
function foreman(x = 560, y = 222, face = -1): Mon {
  resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'foreman'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; return b;
}
/** Starts move `mv` the way the AI does (a cart is aimed the way he faces). */
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; b.cdir = b.face; }

/** The boss room as on a visit: the captives still held are in their carts, the boss has landed, its minions are gone. */
function bossRoom(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  W.ents = W.ents.filter((m) => m === b || m.kind === 'prop');
  b.cd = 99; b.inv = 0;
  return b;
}
const captives = (): Mon[] => propsInRoom().filter((e) => e.prop!.kind === 'captive');
const held = (): string[] => captives().filter((e) => e.state === 'idle').map((e) => e.prop!.who);
/** A heavy hit on the boss during move `mv`'s wind-up (interrupt cooldown cleared first). */
function breakMove(b: Mon, mv: string): void {
  const h = W.hero!; b.brkCd = 0; start(b, mv); h.x = b.x - 60; h.y = b.y;
  hitTarget(h, b, { mult: 0.01, heavy: true }, h.x);
}
/** Knocks everything in the room down (the boss last). */
function beat(b: Mon): void {
  W.hero!.x = b.x - 60; W.hero!.y = b.y;
  for (const m of W.ents) if (!inert(m.kind) && m !== b) { m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x); }
  b.hp = 1; hitTarget(W.hero!, b, { mult: 1 }, W.hero!.x);
  expect(b.dead).toBe(true);
}

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); });

describe('roller: 矿车', () => {
  it('the strip is drawn from the first frame of the wind-up, runs from behind him to the wall, and stays put when the hero moves', () => {
    const A = FOREMAN().cart, b = foreman(560, 222, -1), h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const half = Math.max(-A.box![0], A.box![1]);
    start(b, 'cart');
    const w = bossWarning(b);
    expect(w && 'lane' in w && w.lane).toEqual({ x0: 0, x1: 560 + b.w / 2 + half, y: 222, depth: A.box![2] });
    let t = 0; run(3, () => { t += STEP; h.x = 700; if (b.state === 'recover') return true; const v = bossWarning(b); expect(v && 'lane' in v && v.lane.x0).toBe(0); });
    // the cart leaves only after the whole wind-up, from behind him, and rolls the way the strip was aimed
    expect(t).toBeGreaterThanOrEqual(A.wind - STEP);
    const p = W.projs.find((q) => q.k === 'cart');
    expect(p && p.k === 'cart' && [p.lane.x0, Math.sign(p.vx)]).toEqual([0, -1]);
  });

  it('rage: the cart still leaves only after the whole (shorter) wind-up', () => {
    const A = FOREMAN().cart, b = foreman(560, 222, -1); W.hero!.x = 300; game.god = true;
    start(b, 'cart', true);
    const t = run(3, () => W.projs.some((p) => p.k === 'cart'));
    expect(t).toBeGreaterThanOrEqual(A.rageWind! - STEP / 2);
  });

  it('hits inside the strip (0.97), misses just outside (1.03): across it, at its far end; a jump over it is safe; it hits once', () => {
    const A = FOREMAN().cart, depth = A.box![2];
    for (const [hx, oy, z, hit] of [[300, 0.97, 0, true], [300, 1.03, 0, false], [300, -0.97, 0, true], [300, -1.03, 0, false], [200, 0, 0, true], [300, 0, A.box![4] + 4, false]] as const) {
      const b = foreman(560, 222, -1), h = W.hero!, hy = b.y + oy * depth, hp0 = h.hp;
      start(b, 'cart');
      expect(inLane(rollerPath(b, A).lane, hx, hy), `strip at (${hx}, ${oy})`).toBe(z === 0 ? hit : true);
      let hits = 0, last = h.hp;
      run(5, () => { b.cd = 99; h.x = hx; h.y = hy; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; h.hp = Math.max(h.hp, 1); h.dead = false; if (h.hp < last) hits++; last = h.hp; return b.state === 'idle' && !W.projs.some((p) => p.k === 'cart'); });
      expect(h.hp < hp0 || hits > 0, `cart at (${hx}, ${oy}), z ${z}`).toBe(hit);
      expect(hits).toBeLessThanOrEqual(1);
      if (hit) expect(runStats().bossMoves['foreman.cart'].hits).toBeGreaterThan(0);
    }
    // its far end: the strip stops at the wall, which is where the cart stops
    const b = foreman(560, 222, 1); start(b, 'cart'); const L = rollerPath(b, A).lane;
    expect(L.x1).toBe(ROOM.w);
    expect(inLane(L, ROOM.w * 1.03, 222)).toBe(false);
  });
});

describe('喷汽 and 冲压', () => {
  it('喷汽 is rage only and hits both sides; 冲压 hits in front', () => {
    const S = FOREMAN().steam;
    expect([S.rage, FOREMAN().stamp.sig, FOREMAN().stamp.frees]).toEqual([true, true, true]);
    for (const side of [-1, 1]) {
      const b = foreman(560, 222, -1), h = W.hero!; h.x = 560 + side * 80; h.y = 222; const hp0 = h.hp;
      start(b, 'steam', true);
      run(3, () => { h.x = 560 + side * 80; h.y = 222; return b.state === 'recover'; });
      expect(h.hp, `side ${side}`).toBeLessThan(hp0);
    }
  });
});

describe('打断救人', () => {
  it('interrupting 冲压 lets 芬恩 go, then 莉拉; interrupting the cart frees no one; with both out, 冲压 frees no one', () => {
    fresh(3);
    const b = bossRoom();
    expect(held()).toEqual(['finn', 'lyra']);
    breakMove(b, 'cart'); expect(b.state).toBe('interrupted'); expect(held()).toEqual(['finn', 'lyra']);
    breakMove(b, 'stamp'); expect(b.state).toBe('interrupted'); expect(held()).toEqual(['lyra']);
    expect(save.flags.rescued.finn).toBe(true); expect(save.flags.rescued.lyra).toBeUndefined();
    expect(game.talk.some((t) => t.key === 'd4.finn' && t.who === 'finn' && (t.ent as Mon).prop?.who === 'finn')).toBe(true);
    breakMove(b, 'stamp'); expect(held()).toEqual([]);
    expect(save.flags.rescued.lyra).toBe(true);
    expect(game.talk.some((t) => t.key === 'd4.lyra' && (t.ent as Mon).prop?.who === 'lyra')).toBe(true);
    breakMove(b, 'stamp'); expect(b.state).toBe('interrupted'); expect(held()).toEqual([]);
    expect(runStats().litWho).toEqual(['finn', 'lyra']);
  });

  it('a freed captive hops out and runs out of the room to the left, gone only once its line is said', () => {
    fresh(3);
    const b = bossRoom(), finn = captives().find((e) => e.prop!.who === 'finn')!;
    breakMove(b, 'stamp');
    expect(finn.state).toBe('lit');
    let lastX = finn.x;
    run(20, () => { b.state = 'interrupted'; b.st = 0; if (finn.state === 'leave') { expect(finn.x).toBeLessThanOrEqual(lastX); lastX = finn.x; } return !W.ents.includes(finn); });
    expect(W.ents.includes(finn)).toBe(false); expect(finn.x).toBeLessThan(0);
    expect(save.flags.seen).toEqual(expect.arrayContaining(['d4.help']));
    expect(game.talk.some((t) => t.ent === finn)).toBe(false);
  });

  it('莉拉 says d4.help from her cart when he arrives on a first clear; not on a replay', () => {
    fresh(3); bossRoom();
    const lyra = captives().find((e) => e.prop!.who === 'lyra');
    expect(game.talk[0]).toMatchObject({ key: 'd4.help', who: 'lyra', ent: lyra });
    fresh(4); bossRoom();
    expect(game.talk.length).toBe(0);
  });

  it('莉拉 tells a 枪手 to come closer, the second time they meet him and she is still bound: won or fallen, once; never the 剑士', () => {
    const keys = (): string[] => game.talk.map((t) => t.key), meet = (cleared: number, seen: string[], cls = 'gunner', free: string[] = []): string[] => { fresh(cleared); save.cls = cls as 'gunner'; save.flags.seen = [...seen]; for (const w of free) save.flags.rescued[w as 'lyra'] = true; resetRun(); bossRoom(); return keys(); };
    expect(meet(3, [])).toEqual(['d4.help']); expect(save.flags.seen).not.toContain('d4.gun');
    expect(meet(3, ['d4.help'])).toEqual(['d4.gun']); expect(meet(4, ['d4.help'])).toEqual(['d4.gun']); expect(game.talk[0].who).toBe('lyra'); expect(meet(4, ['d4.help'], 'gunner', ['finn'])).toEqual(['d4.gun']);
    expect(meet(4, ['d4.help', 'd4.gun'])).toEqual(['d4.help']); expect(meet(4, ['d4.help'], 'gunner', ['finn', 'lyra'])).toEqual([]); expect(meet(4, ['d4.help'], 'swordsman')).toEqual(['d4.help']); expect(meet(3, ['d4.help'], 'swordsman')).toEqual(['d4.help']); expect(meet(4, ['d4.help'], 'swordsman', ['finn', 'lyra'])).toEqual([]); // how to free her, as long as she is bound (BACKLOG 231)
  });

  it('beaten without freeing them: 格林 is lit and climbs out (d4.grin), the machine stays; next time (a star shade) they are still there and can be freed', () => {
    fresh(3);
    const b = bossRoom(), h = W.hero!;
    beat(b);
    expect(b.end).toBe('kneel');
    run(4, () => b.end === 'lit');
    expect(save.flags.rescued.grin).toBe(true);
    const grin = propsInRoom().find((e) => e.prop!.kind === 'pilot');
    expect(grin?.prop!.who).toBe('grin');
    expect(game.talk.find((t) => t.key === 'd4.grin')).toMatchObject({ who: 'grin', ent: grin });
    expect(held()).toEqual(['finn', 'lyra']);
    h.x = 600;
    run(20, () => { h.x = 600; });
    expect(W.ents.includes(grin!)).toBe(false);
    expect(W.ents.includes(b)).toBe(true); expect(b.end).toBe('lit');
    expect(game.absorb).toBeNull(); expect(game.card).toBeNull(); expect(game.learned).toBe('fireCircle'); // the star core taught 炎魂阵 (BACKLOG 86 gave it an effect)
    expect(save.flags.rescued.finn).toBeUndefined(); expect(save.flags.rescued.lyra).toBeUndefined();
    expect(runStats().maxLock).toBeLessThanOrEqual(3);
    // the next visit: a star shade, both still in their carts; freeing one there still counts
    const flags = clone(save.flags);
    fresh(4); save.flags = flags;
    const c = bossRoom();
    expect(c.shade).toBe(true);
    expect(held()).toEqual(['finn', 'lyra']);
    breakMove(c, 'stamp'); expect(save.flags.rescued.finn).toBe(true);
    beat(c); expect(c.end).toBe('shatter');
    // and the time after only 莉拉 is left
    const f2 = clone(save.flags); fresh(4); save.flags = f2; bossRoom();
    expect(held()).toEqual(['lyra']);
  });

  it('their lines are in story.json by the right speakers', () => {
    const B = W.D.bosses.foreman;
    expect([B.enter, B.endLines, B.captives, B.pilot, B.skill, B.rescues, B.end]).toEqual(['d4.help', ['d4.grin'], ['finn', 'lyra'], true, { swordsman: 'fireCircle', gunner: 'turret', mage: 'iceWolf', assassin: 'sand', knight: 'chains' }, 'grin', 'light']); // BACKLOG 85, 86: 炎魂阵
    expect(['d4.help', 'd4.finn', 'd4.lyra', 'd4.grin'].map((k) => storyLine(k)?.who)).toEqual(['lyra', 'finn', 'lyra', 'grin']);
    expect(W.D.dungeons[3].props).toEqual([
      { room: 2, kind: 'captive', who: 'finn', x: 120, line: 'd4.finn' },
      { room: 2, kind: 'captive', who: 'lyra', x: 170, line: 'd4.lyra' },
    ]);
  });
});
