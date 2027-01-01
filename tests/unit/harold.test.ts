// BACKLOG 30: 铁笼匠哈罗德. The `beam` executor (the strip it covers drawn from the start of the wind-up, hits exactly
// inside it); 铁栏 is `marks` from the hero's feet; 共鸣环 is the shock ring without a jump; on a first clear he is lit
// (d3.lit, rescued.harold), a blueprint drops and speaks (d3.plan) when the hero walks up, and he walks out; no skill.
// The lock pillar in his room breaks to three hits once the room is clear, can be left alone, and waits for the next
// visit. A replay is a star shade, with no blueprint.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM, inert } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { bossWarning } from '../../src/logic/boss';
import { propHit, propsInRoom } from '../../src/logic/props';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { storyLine } from '../../src/logic/story';
import { beamLane, inLane, ringZone } from '../../src/logic/zones';
import type { Mon } from '../../src/logic/types';

function fresh(cleared = 2, dungeon = 2): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(42); resetRun();
}
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const HAROLD = () => W.D.bosses.harold.attacks;

/** 哈罗德 standing at (x, y) facing `face`, idle, cooldown held; the room's waves are done. */
function harold(x = 560, y = 222, face = -1): Mon {
  resetRun(); game.wave = 99;
  const b = makeMon('boss', x, y, 'harold'); b.state = 'idle'; b.inv = 0; b.cd = 99; b.face = face; W.ents.push(b); game.boss = b; return b;
}
/** Starts move `mv` the way the AI does (a beam is aimed the way he faces). */
function start(b: Mon, mv: string, rage = false): void { b.phase = rage ? 2 : 1; go(b, 'wind'); b.mv = mv; b.cdir = b.face; }

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); });

describe('beam: 调音光束', () => {
  it('the strip is drawn from the first frame of the wind-up to its end, runs from him to the wall, and he does not turn to follow the hero', () => {
    const A = HAROLD().beam, b = harold(560, 222, -1), h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    start(b, 'beam');
    let w = bossWarning(b);
    expect(w && 'lane' in w && w.lane).toEqual({ x0: 560 - A.range!, x1: 560, y: 222, depth: A.half });
    // the hero runs round behind him: the strip stays where it was
    let t = 0; run(3, () => { t += STEP; h.x = 700; if (b.state === 'recover') return true; w = bossWarning(b); expect(w && 'lane' in w && w.lane.x1).toBe(560); });
    expect(t).toBeGreaterThanOrEqual(A.wind + (A.active ?? 0) - STEP);
    // capped by the wall
    const c = harold(300, 222, -1); start(c, 'beam'); w = bossWarning(c);
    expect(w && 'lane' in w && w.lane.x0).toBe(0);
  });

  it('hits inside the strip (0.97), misses just outside (1.03): across it, at its far end, behind him; jumping does not help', () => {
    const A = HAROLD().beam, half = A.half!, len = A.range!;
    // boss at x 100 facing right, so the 520 px strip ends inside the room, at 620
    for (const [fx, oy, z, hit] of [[0.5, 0.97, 0, true], [0.5, 1.03, 0, false], [0.5, -0.97, 0, true], [0.5, -1.03, 0, false], [0.97, 0, 0, true], [1.03, 0, 0, false], [-0.03, 0, 0, false], [0.5, 0, 40, true]] as const) {
      const b = harold(100, 222, 1), h = W.hero!;
      const hx = b.x + fx * len, hy = b.y + oy * half, hp0 = h.hp;
      expect(inLane(beamLane(b, A), hx, hy), `strip at (${fx}, ${oy})`).toBe(hit);
      start(b, 'beam');
      run(3, () => { h.x = hx; h.y = hy; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; return b.state === 'recover'; });
      expect(h.hp < hp0, `beam at (${fx}, ${oy}), z ${z}`).toBe(hit);
      if (hit) expect(runStats().bossMoves['harold.beam'].hits).toBeGreaterThan(0);
    }
  });

  it('it fires only after the whole wind-up (rage too), and shows as firing while it hits', () => {
    for (const rage of [false, true]) {
      const A = HAROLD().beam, b = harold(560, 222, -1), h = W.hero!; h.x = 300; h.y = 222; game.god = true;
      start(b, 'beam', rage);
      const t = run(3, () => b.state === 'act');
      expect(t).toBeGreaterThanOrEqual((rage ? A.rageWind! : A.wind) - STEP / 2);
      const w = bossWarning(b); expect(w && 'lane' in w && w.fire).toBe(true);
    }
  });
});

describe('铁栏 and 共鸣环', () => {
  it('铁栏: three circles round the hero\'s feet when the wind-up starts, 44 apart; inside a circle is hit, between them is not', () => {
    const A = HAROLD().bars;
    for (const [dx, hit] of [[0, true], [A.radius! * 0.97, true], [22, false], [44, true]] as const) {
      const b = harold(560, 222, -1), h = W.hero!; h.x = 400; h.y = 222;
      start(b, 'bars'); tick(STEP);
      expect(b.mk.map((m) => m.x)).toEqual([400, 356, 444]);
      const hp0 = h.hp;
      run(3, () => { h.x = 400 + dx; h.y = 222; h.vx = 0; h.vy = 0; return b.state === 'recover'; });
      expect(h.hp < hp0, `bars, hero ${dx} px from the middle bar`).toBe(hit);
    }
  });

  it('共鸣环: rage only, no jump, the cold cyan ring goes out at the end of the wind-up; it can be jumped', () => {
    const A = HAROLD().ring;
    expect([A.rage, A.vz, A.col]).toEqual([true, undefined, '#5fd0e0']);
    for (const [sr, z, hit] of [[0.97, 0, true], [1.03, 0, false], [0.6, 40, false]] as const) {
      const b = harold(), h = W.hero!; start(b, 'ring', true);
      const R = ringZone(b.x, b.y, A), hx = R.x - sr * R.rx, hp0 = h.hp; let up = false, out = -1, t = 0;
      run(4, () => { t += STEP; h.x = hx; h.y = b.y; h.z = z; h.vz = 0; h.vx = 0; h.vy = 0; up ||= b.z > 0; if (out < 0 && W.projs.some((p) => p.k === 'ring')) out = t; return b.state === 'recover' && !W.projs.some((p) => p.k === 'ring'); });
      expect(up).toBe(false);
      expect(out).toBeGreaterThanOrEqual(A.rageWind! - STEP / 2);
      expect(h.hp < hp0, `ring at ${sr}, z ${z}`).toBe(hit);
    }
  });
});

/** Boss room of 灰烬林, 哈罗德 knocked out with one hit, the rest of the room too (not the lock pillar). */
function beatHarold(): Mon {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  for (const m of W.ents) {
    if (inert(m.kind)) continue;
    for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP);
    if (m === b) { W.hero!.x = b.x - 40; W.hero!.y = b.y; }
    m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x);
  }
  expect(b.dead).toBe(true);
  return b;
}
const plans = (): Mon[] => propsInRoom().filter((e) => e.prop!.kind === 'plan');
const lock = (): Mon | undefined => propsInRoom().find((e) => e.prop!.kind === 'lock');

describe('哈罗德: first clear', () => {
  it('is lit (rescued.harold, stats lit 1), says d3.lit, a blueprint drops; his star core teaches 夺血 (BACKLOG 88); he walks out right', () => {
    const b = beatHarold(), h = W.hero!;
    expect(b.end).toBe('kneel');
    run(4, () => b.end === 'lit');
    expect(b.end).toBe('lit');
    expect(save.flags.rescued.harold).toBe(true);
    expect(runStats().lit).toBe(1); expect(runStats().litWho).toEqual(['harold']);
    expect(game.talk[0]).toMatchObject({ key: 'd3.lit', who: 'harold', ent: b });
    expect(plans().length).toBe(1);
    expect(game.absorb?.key).toBe('drain'); // BACKLOG 88: 夺血 has an effect now, so the core flies from his tuning crystal (SPEC M3.6 3.)
    // the hero stays away from the blueprint: it says nothing yet; he walks out to the right
    h.x = 120; let lastX = b.x;
    // BACKLOG 88: he waits for his star core to fly (夺血 has an effect now) before walking out, so give him longer
    let card = '';
    run(30, () => { h.x = 120; if (game.card?.key) card = game.card.key; if (b.end === 'leave') { expect(b.x).toBeGreaterThanOrEqual(lastX); lastX = b.x; } });
    expect(W.ents.includes(b)).toBe(false); expect(b.x).toBeGreaterThan(ROOM.w);
    expect(save.flags.seen).not.toContain('d3.plan');
    expect(card).toBe('drain'); // the skill card for 夺血 showed
    expect(runStats().maxLock).toBeLessThanOrEqual(3);
  });

  it('the blueprint drops on his right (the way to the door); at any depth it speaks d3.plan over itself once the hero walks up to it, only once', () => {
    const b = beatHarold(); run(4, () => b.end === 'lit');
    const p = plans()[0], h = W.hero!;
    expect(p.x).toBeGreaterThan(b.x); // on his right, on the way to the door
    expect(Math.abs(p.x - h.x)).toBeGreaterThan(W.D.props.planNear);
    h.x = p.x - 200; h.y = p.y + 30; // a different depth still counts
    run(6); // d3.lit is said, the blueprint still quiet
    expect(save.flags.seen).not.toContain('d3.plan');
    keys.ArrowRight = true;
    run(4, () => game.talk.some((q) => q.key === 'd3.plan'));
    keys.ArrowRight = false;
    const q = game.talk.find((x) => x.key === 'd3.plan')!;
    expect(q).toMatchObject({ who: 'plan', ent: p });
    expect(q.text).toBe('《摘星仪式·第十二号笼》。盖着教会和星塔的印。日期是十二年前的冬至。');
    run(8); h.x = p.x - 200; run(0.5); h.x = p.x; run(0.5);
    expect(game.talk.some((x) => x.key === 'd3.plan')).toBe(false);
    expect(plans()).toEqual([p]); // it stays on the floor
  });

  it('his lines and the blueprint\'s are in story.json, by the right speakers', () => {
    const B = DEFAULT_DATA.bosses.harold;
    expect([B.enter, B.endLines, B.dropLine, B.skill, B.rescues]).toEqual(['d3.tune', ['d3.lit'], 'd3.plan', { swordsman: 'drain', gunner: 'flamer', mage: 'icicle', assassin: 'hookChain', knight: 'revive' }, 'harold']); // BACKLOG 85: 夺血 (absorbed once BACKLOG 88 gives it an effect)
    expect(['d3.tune', 'd3.lit', 'd3.plan'].map((k) => storyLine(k)?.who)).toEqual(['harold', 'harold', 'plan']);
  });
});

describe('the lock pillar in front of the cage', () => {
  it('is in the boss room at x 900; hits during the fight do not count; three hits once the room is clear set cage_broken', () => {
    skipToRoom(rooms().length - 1);
    let l = lock()!;
    expect([l.x, l.state]).toEqual([900, 'idle']);
    for (let i = 1; i <= 3; i++) expect(propHit(l, 100 + i)).toBe(false);
    expect([l.prop!.hits, save.flags.cage_broken]).toEqual([0, false]);
    beatHarold(); run(5, () => game.doorOpen);
    expect(game.doorOpen).toBe(true);
    l = lock()!;
    expect(propHit(l, 201)).toBe(true); expect(propHit(l, 201)).toBe(false); // one hit per move
    propHit(l, 202); expect(save.flags.cage_broken).toBe(false);
    propHit(l, 203); expect(save.flags.cage_broken).toBe(true); expect(l.state).toBe('broken');
  });

  it('leaving it alone still lets the hero out, and it is there again next time; once broken it is gone', () => {
    beatHarold(); run(12);
    const h = W.hero!; keys.ArrowRight = true;
    run(15, () => game.mode !== 'play');
    keys.ArrowRight = false;
    expect(game.mode).not.toBe('play'); // the result
    expect(save.flags.cage_broken).toBe(false);
    fresh(3); skipToRoom(rooms().length - 1);
    expect(lock()?.state).toBe('idle');
    save.flags.cage_broken = true; fresh(3); Object.assign(save.flags, { cage_broken: true }); skipToRoom(rooms().length - 1);
    expect(lock()).toBeUndefined();
    expect(h).toBeTruthy();
  });
});

describe('哈罗德: replay', () => {
  it('is a star shade that shatters: no lines, no lighting, no blueprint', () => {
    fresh(3);
    const b = beatHarold();
    expect([b.shade, b.end]).toEqual([true, 'shatter']);
    run(3);
    expect(W.ents.includes(b)).toBe(false);
    expect(game.talk.length).toBe(0);
    expect(plans()).toEqual([]);
    expect(save.flags.rescued.harold).toBeUndefined();
  });
});
