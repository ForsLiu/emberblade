// BACKLOG 34: 黄铜大厅 and “黄铜亲王”鲍尔. On a first clear he waits seated at the far end of the long table and never
// attacks until struck (d5.fight, or d5.again after sitting); standing in the seat for 1 s is sitting down: 《招牌》 shows
// (mode 'sign', sat_down saved) and 回到落座之前 restarts the boss room with the HP and MP the hero came in with. 炮火覆盖
// covers the floor leaving two gaps 64 wide, all spots drawn from the first frame. Beaten on a first clear he gives in on
// his throne (d5.yield), drives off right (d5.leave), then 托比 steps out from behind the table (d5.toby, d5.feed);
// rescued.toby; no skill. A replay has no seat and a star shade that fights at once.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { beforeSeat, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon, START_X } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { propsInRoom, seatProgress } from '../../src/logic/props';
import { fixSeed, random, setSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { storyLine } from '../../src/logic/story';
import { inEllipse } from '../../src/logic/zones';
import { gaps, markZone, placeMarks } from '../../src/logic/marks';
import type { Mon } from '../../src/logic/types';

function fresh(cleared = 4): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 4 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(42); resetRun();
}
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };

/** The boss room as on a visit: the boss has arrived (seated on a first clear, landed on a replay). */
function bossRoom(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  return b;
}
const seat = (): Mon | undefined => propsInRoom().find((e) => e.prop!.kind === 'seat');
/** Stands the hero still in the seat for `sec` s. */
function sitFor(sec: number): void {
  const s = seat()!, h = W.hero!;
  run(sec, () => { h.x = s.x; h.y = s.y; h.vx = 0; h.vy = 0; return game.mode !== 'play'; });
}
/** 鲍尔 standing at (x, y), awake, cooldown held. */
function baul(x = 560, y = 222, face = -1): Mon {
  resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'baul'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; return b;
}

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); });

describe('the seat (上座)', () => {
  it('on a first clear he sits at the far end of the table, says d5.offer and never attacks until struck', () => {
    const b = bossRoom(), h = W.hero!;
    expect(b.state).toBe('seated');
    expect(b.x).toBe(560 + W.D.props.host); expect(b.z).toBe(0);
    expect(seat()?.x).toBe(560);
    expect(game.talk[0]).toMatchObject({ key: 'd5.offer', who: 'baul', ent: b });
    h.x = b.x - 40; h.y = b.y;
    run(12, () => { h.x = b.x - 40; expect(['seated']).toContain(b.state); });
    expect(runStats().bossMoves).toEqual({});
  });

  it('standing in the seat under 1 s does nothing; a full second is sitting down: 《招牌》 and sat_down', () => {
    bossRoom();
    sitFor(0.9); W.hero!.x = 400; run(0.2);
    expect(game.mode).toBe('play'); expect(save.flags.sat_down).toBe(false);
    sitFor(1.2);
    expect(game.mode).toBe('sign'); expect(save.flags.sat_down).toBe(true);
    // the run waits under the card
    const t = game.stats.t; run(1); expect(game.stats.t).toBe(t);
  });

  it('the progress ring fills from 0 to 1 with the time stood in the seat, and empties on stepping out (BACKLOG 54)', () => {
    bossRoom(); const s = seat()!;
    expect(seatProgress(s)).toBe(0);
    for (const sec of [0.25, 0.5, 0.75]) { sitFor(0.25); expect(seatProgress(s)).toBeCloseTo(sec / W.D.props.sit, 1); }
    W.hero!.x = 400; run(0.1); expect(seatProgress(s)).toBe(0);
    sitFor(W.D.props.sit + 0.1); expect(game.mode).toBe('sign'); expect(seatProgress(s)).toBe(0);
  });

  it('回到落座之前: back at the entrance with the HP and MP of entering the room, the boss seated again, sat_down kept', () => {
    const b0 = bossRoom(), h = W.hero!;
    const start = clone(game.roomStart!);
    h.hp = Math.round(h.hp * 0.4); h.mp = 0;
    sitFor(1.2); expect(game.mode).toBe('sign');
    beforeSeat();
    expect(game.mode).toBe('play');
    expect([h.x, h.hp, h.mp]).toEqual([START_X, start.hp, start.mp]);
    expect(W.ents.includes(b0)).toBe(false);
    run(3, () => !!game.boss && game.boss.state === 'seated');
    expect(game.boss!.state).toBe('seated');
    expect(seat()?.state).toBe('idle');
    expect(save.flags.sat_down).toBe(true);
    // a second time, with MP regained meanwhile: still back to the values of first entering the room
    run(2); h.mp = h.maxMp; h.hp = 1;
    sitFor(1.2); expect(game.mode).toBe('sign');
    beforeSeat();
    expect([h.hp, h.mp]).toEqual([start.hp, start.mp]);
  });

  it('striking him starts the fight with d5.fight; after sitting it is d5.again; the seat stops counting once the fight is on', () => {
    let b = bossRoom(); const h = W.hero!;
    h.x = b.x - 40; h.y = b.y; hitTarget(h, b, { mult: 0.01 }, h.x);
    expect(b.state).not.toBe('seated');
    expect(game.talk.some((t) => t.key === 'd5.fight' && t.ent === b)).toBe(true);
    expect(game.talk.some((t) => t.key === 'd5.offer')).toBe(false);
    game.god = true; sitFor(1.5); expect(game.mode).toBe('play'); expect(save.flags.sat_down).toBe(false);
    // the second visit after sitting
    fresh(); b = bossRoom(); sitFor(1.2); beforeSeat();
    run(3, () => game.boss?.state === 'seated'); b = game.boss!;
    W.hero!.x = b.x - 40; W.hero!.y = b.y; hitTarget(W.hero!, b, { mult: 0.01 }, W.hero!.x);
    expect(game.talk.some((t) => t.key === 'd5.again' && t.ent === b)).toBe(true);
  });

  it('a replay has no seat and a star shade that does not sit', () => {
    fresh(5);
    const b = bossRoom();
    expect(seat()).toBeUndefined();
    expect(b.shade).toBe(true); expect(b.state).not.toBe('seated');
    expect(game.talk.length).toBe(0);
  });
});

describe('炮火覆盖 (marks from the floor)', () => {
  it('covers the floor leaving two gaps at least 64 wide, all drawn from the first frame; inside a gap is safe, on a spot it hits', () => {
    const A = W.D.bosses.baul.attacks.barrage;
    for (const seed of [1, 2, 3, 4, 5]) {
      fixSeed(seed); const b = baul(), h = W.hero!; game.god = true;
      b.phase = 2; go(b, 'wind'); b.mv = 'barrage'; tick(STEP);
      const w = bossWarning(b), marks = w && 'marks' in w ? w.marks : [];
      expect(marks.length).toBe(b.mk.length); expect(marks.length).toBeGreaterThan(10);
      // walking the floor along the middle, the stretches covered by no spot
      const mid = (ROOM.top + ROOM.bot) / 2, free: [number, number][] = [];
      let from = -1;
      for (let x = 20; x <= ROOM.w - 20; x++) {
        const hit = b.mk.some((m) => inEllipse(markZone(m, A), x, mid));
        if (!hit && from < 0) from = x; if (hit && from >= 0) { free.push([from, x]); from = -1; }
      }
      if (from >= 0) free.push([from, ROOM.w - 20]);
      const wide = free.filter(([a, c]) => c - a >= A.safeW!);
      expect(wide.length, `seed ${seed}`).toBeGreaterThanOrEqual(2);
      // stand in the middle of a gap through the whole move: never hit
      const [a, c] = wide[0]; h.x = (a + c) / 2; h.y = mid;
      run(4, () => { h.x = (a + c) / 2; h.y = mid; return b.state === 'recover'; });
      expect(game.stats.dmgTaken, `seed ${seed}`).toBe(0);
    }
    // standing on a spot: hit
    fixSeed(9); const b = baul(), h = W.hero!; game.god = true;
    b.phase = 2; go(b, 'wind'); b.mv = 'barrage'; tick(STEP);
    const m = b.mk[Math.floor(b.mk.length / 2)];
    h.x = m.x; h.y = m.y;
    run(4, () => { if (h.state === 'idle' || h.state === 'walk') { h.x = m.x; h.y = m.y; } return b.state === 'recover'; });
    expect(game.stats.dmgTaken).toBeGreaterThan(0);
  });
});

describe('炮火覆盖 always leaves a gap near the hero (BACKLOG 54)', () => {
  it('100 times (fixed seed, the hero anywhere): one gap centre within 80 px of the hero, inside the room, left open by every spot', () => {
    const A = W.D.bosses.baul.attacks.barrage, mid = (ROOM.top + ROOM.bot) / 2;
    expect(A.safeNear).toBe(80);
    fixSeed(54); const b = baul();
    for (let i = 0; i < 100; i++) {
      const hx = 20 + random() * (ROOM.w - 40);
      W.hero!.x = hx;
      const cs = gaps(A, hx);
      expect(cs.length).toBe(A.safe);
      const near = cs.filter((c) => Math.abs(c - hx) <= 80);
      expect(near.length, `hero ${hx}`).toBeGreaterThanOrEqual(1);
      for (const c of near) {
        expect(c - A.safeW! / 2).toBeGreaterThanOrEqual(0); expect(c + A.safeW! / 2).toBeLessThanOrEqual(ROOM.w);
      }
    }
    // and placed for real: the spots leave the gap near the hero open
    for (let i = 0; i < 20; i++) {
      W.hero!.x = 20 + random() * (ROOM.w - 40);
      setSeed(100 + i); const c = gaps(A, W.hero!.x)[0];
      setSeed(100 + i); const mk = placeMarks(b, A);
      for (let x = c - A.safeW! / 2 + 1; x <= c + A.safeW! / 2 - 1; x++) expect(mk.some((m) => inEllipse(markZone(m, A), x, mid)), `x ${x}`).toBe(false);
    }
  });
});

describe('no dead zone (PILLARS 怪物规则 1, playtest 34)', () => {
  it('awake and not raging, he still attacks a hero standing right next to him', () => {
    for (const d of [20, 35, 49]) {
      fixSeed(d); const b = baul(560, 222, -1), h = W.hero!; game.god = true; b.cd = 0.5; b.phase = 1;
      let started = false;
      run(8, () => { h.x = b.x - d; h.y = b.y; if (b.state === 'wind') started = true; return started; });
      expect(started, `${d} px`).toBe(true);
    }
  });
});

describe('双炮齐射 (lob)', () => {
  it('two cannonballs leave together after the wind-up, their landing circles 40 apart round the hero', () => {
    const b = baul(560, 222, -1), h = W.hero!; h.x = 360; h.y = 222; game.god = true;
    b.phase = 1; go(b, 'wind'); b.mv = 'volley';
    run(0.65); expect(W.projs.filter((p) => p.k === 'bomb').length).toBe(0);
    run(0.2);
    const balls = W.projs.filter((p) => p.k === 'bomb');
    expect(balls.length).toBe(2);
    expect(balls.every((p) => p.k === 'bomb' && p.ball && p.keg)).toBe(true);
    const xs = balls.map((p) => (p.k === 'bomb' ? p.tx : 0)).sort((a, c) => a - c);
    expect(xs[1] - xs[0]).toBeCloseTo(40, 5);
    expect(Math.abs((xs[0] + xs[1]) / 2 - 360)).toBeLessThanOrEqual(10);
  });
});

describe('the end of the fight', () => {
  it('beaten on a first clear: d5.yield on his throne, drives off right with d5.leave, then 托比 steps out (d5.toby, d5.feed); rescued.toby; then 剑气斩\'s core (BACKLOG 87)', () => {
    const b = bossRoom(), h = W.hero!;
    h.x = b.x - 60; h.y = b.y;
    b.hp = 1; hitTarget(h, b, { mult: 1 }, h.x);
    expect(b.dead).toBe(true); expect(b.end).toBe('yield');
    expect(save.flags.rescued.toby).toBe(true);
    expect(runStats().litWho).toEqual(['toby']);
    expect(game.talk.some((t) => t.key === 'd5.yield' && t.ent === b)).toBe(true);
    let lastX = b.x, sawLeave = false;
    run(30, () => {
      h.x = 300;
      if (b.end === 'flee') { expect(b.x).toBeGreaterThanOrEqual(lastX); lastX = b.x; sawLeave ||= game.talk.some((t) => t.key === 'd5.leave' && t.ent === b); }
      return !W.ents.includes(b);
    });
    expect(sawLeave).toBe(true); expect(b.x).toBeGreaterThan(ROOM.w);
    const toby = propsInRoom().find((e) => e.prop!.who === 'toby');
    expect(toby).toBeDefined();
    // the hero is far left of the table: he steps out at its near end and speaks only once near the hero (playtest 34)
    expect(toby!.x).toBe(560 + W.D.props.table[0] + 10);
    expect(game.talk.length).toBe(0);
    run(20, () => { h.x = 300; return game.talk.length > 0; });
    expect(Math.abs(toby!.x - h.x)).toBeLessThan(W.D.props.sayNear + 1);
    expect(game.talk.map((t) => [t.key, t.who])).toEqual([['d5.toby', 'toby'], ['d5.feed', 'hero']]);
    expect(game.talk[1].ent).toBe(h);
    run(20, () => !W.ents.includes(toby!));
    expect(W.ents.includes(toby!)).toBe(false);
    // BACKLOG 87: 剑气斩 strikes now, so its core fell out of the boiler; the hero walked over it here and learned it
    expect(game.absorb).toBeNull(); expect(game.learned).toBe('slash');
    expect(runStats().maxLock).toBeLessThanOrEqual(1.6 + 1e-6); // only the star core flying in (1.6 s); the yield and 托比 lock nothing
    expect(game.doorOpen).toBe(true);
  });

  it('the door stays shut until d5.feed is said, even with the hero waiting at the door: 托比 walks up to the hero (BACKLOG 54, Q43)', () => {
    const b = bossRoom(), h = W.hero!;
    h.x = b.x - 60; h.y = b.y; b.hp = 1; hitTarget(h, b, { mult: 1 }, h.x);
    const doorX = ROOM.w - 40;
    let openedBeforeFeed = false, feedDone = false, saidFeed = false;
    run(60, () => {
      h.x = doorX; h.y = b.y; // pressing on toward the door the whole time
      const onFeed = game.talk[0]?.key === 'd5.feed';
      if (onFeed) saidFeed = true;
      if (saidFeed && !game.talk.some((t) => t.key === 'd5.feed')) feedDone = true;
      if (game.doorOpen && !feedDone) openedBeforeFeed = true;
      return game.doorOpen;
    });
    expect(saidFeed).toBe(true); expect(openedBeforeFeed).toBe(false); expect(game.doorOpen).toBe(true);
    run(0.1); expect(game.mode).toBe('result'); // and standing at the door, the result follows
  });

  it('their lines are in story.json by the right speakers; the data is the card', () => {
    const B = W.D.bosses.baul;
    expect([B.enter, B.wake, B.endLines, B.fleeLines, B.afterLines, B.rescues, B.skill, B.end, B.seat, B.card]).toEqual(['d5.offer', ['d5.fight', 'd5.again'], ['d5.yield'], ['d5.leave'], ['d5.toby', 'd5.feed'], 'toby', { swordsman: 'slash', gunner: 'hover', mage: 'slit', assassin: 'arrowRain', knight: 'dragonRush' }, 'yield', true, true]); // BACKLOG 85: 剑气斩 (absorbed once BACKLOG 87 gives it an effect)
    expect(['d5.offer', 'd5.fight', 'd5.again', 'd5.yield', 'd5.leave', 'd5.toby', 'd5.feed'].map((k) => storyLine(k)?.who)).toEqual(['baul', 'baul', 'baul', 'baul', 'baul', 'toby', 'hero']);
    expect(Object.keys(B.attacks)).toEqual(['volley', 'ram', 'barrage']);
    expect([B.attacks.volley.sig, B.attacks.barrage.rage, B.attacks.barrage.safe, B.attacks.barrage.safeW]).toEqual([true, true, 2, 64]);
  });
});
