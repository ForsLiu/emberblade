// BACKLOG 106 (SPEC M4 4., docs/ART.md 小怪的招式): 夜蝠, 石像鬼 and 晨曦卫兵 — their data, the bat flying at chest height
// yet hit like a ground monster, the gargoyle's horn charge hitting exactly its aim band, the guard's two moves and how it
// gives up. Categories, wind-up minimums, `noretreat` and the 挑天斩 launch cover them through the shared tests
// (attacks.test.ts, noretreat.test.ts, bandits.test.ts), which walk every kind in data/monsters.json.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { flyLift } from '../../src/logic/fx';
import { fixSeed } from '../../src/logic/rng';
import { hornPath } from '../../src/logic/zones';
import type { Mon } from '../../src/logic/types';

beforeEach(() => {
  fixSeed(11);
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands (dodging: dodge.test.ts)
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, bot: false });
  for (const k in inp.held) inp.held[k] = false;
  resetRun(); game.wave = 99; // no waves: only the monsters a test adds
});
afterEach(() => { fixSeed(null); });

function run(sec: number, done: () => boolean = () => false): number { let t = 0; for (; t < sec && !done(); t += STEP) tick(STEP); return t; }
function mon(kind: MonKind, x: number, y = 222): Mon { const m = makeMon(kind, x, y); m.state = 'idle'; m.inv = 0; m.cd = 99; W.ents.push(m); return m; }

describe('data (SPEC M4 敌人总表, docs/ART.md 小怪)', () => {
  it('names, sizes, the living guard and the flying bat', () => {
    const M = DEFAULT_DATA.monsters;
    expect([M.bat.name, M.gargoyle.name, M.guard.name]).toEqual(['夜蝠', '石像鬼', '晨曦卫兵']);
    expect([M.bat.body, M.gargoyle.body, M.guard.body]).toEqual([[12, 8], [24, 30], [16, 40]]);
    expect([M.bat.living, M.gargoyle.living, M.guard.living]).toEqual([undefined, undefined, true]);
    expect([M.bat.fly, M.gargoyle.fly, M.guard.fly]).toEqual([20, undefined, undefined]);
    // no super armor on ordinary monsters; every one can be launched
    for (const k of ['bat', 'gargoyle', 'guard'] as const) { expect(M[k].armor, k).toBeUndefined(); expect(M[k].elite, k).toBeUndefined(); expect(M[k].lm, k).toBeGreaterThan(0); }
  });

  it('the moves and categories from the table: bite, claw, horn (a line with an aim band), spear, shove (pushes far, hurts little)', () => {
    const M = DEFAULT_DATA.monsters;
    expect([M.bat.attacks.bite.kind, M.gargoyle.attacks.claw.kind, M.gargoyle.attacks.horn.kind, M.guard.attacks.spear.kind, M.guard.attacks.shove.kind])
      .toEqual(['melee', 'melee', 'line', 'melee', 'melee']);
    const S = M.guard.attacks.shove.hit, P = M.guard.attacks.spear.hit;
    expect(S.knock ?? 0).toBeGreaterThan(P.knock ?? 0);
    expect(S.mult ?? 1).toBeLessThan(P.mult ?? 1);
    expect(M.gargoyle.attacks.horn.wind).toBeGreaterThanOrEqual(0.8); // 远程直线: from the band first drawn to the hit
  });
});

describe('夜蝠 (flies at chest height, hit like a ground monster)', () => {
  it('夜蝠飞着也能被普攻打中: drawn 20 px up, the hero\'s plain attack still hits it', () => {
    const h = W.hero!; h.x = 300; h.y = 222; h.face = 1;
    const b = mon('bat', 322); b.hp = b.maxHp = 1e6;
    expect(flyLift(b)).toBe(W.D.monsters.bat.fly);
    expect(b.z).toBe(0);
    press('atk');
    run(0.4, () => b.hp < b.maxHp);
    expect(b.hp).toBeLessThan(b.maxHp);
  });

  it('knocked down it lies on the floor; getting up it rises back to its flying height', () => {
    const b = mon('bat', 400);
    go(b, 'down'); expect(flyLift(b)).toBe(0);
    go(b, 'getup'); expect(flyLift(b)).toBe(0); b.st = 0.15; expect(flyLift(b)).toBeCloseTo(10, 6); b.st = 0.3; expect(flyLift(b)).toBe(20);
    expect(flyLift(mon('skeleton', 500))).toBe(0);
  });

  it('a group of four flies up and each bites the hero (the bite reaches the chest)', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const bs = [mon('bat', 380, 214), mon('bat', 400, 226), mon('bat', 220, 218), mon('bat', 200, 230)];
    for (const b of bs) b.cd = 0;
    const bit = new Set<Mon>(), taken0 = game.stats.dmgTaken;
    for (let i = 0; i < 6 * 60; i++) { tick(STEP); for (const b of bs) if (b.state === 'bite') bit.add(b); }
    expect(bit.size).toBe(4);
    expect(game.stats.dmgTaken).toBeGreaterThan(taken0);
  });
});

describe('石像鬼 角冲: the aim band is exactly where the charge hits', () => {
  const H = () => W.D.monsters.gargoyle.attacks.horn;
  /** A gargoyle at x 300 facing right starts the horn now. */
  function startHorn(x = 300, dir = 1): Mon { const m = mon('gargoyle', x); m.face = dir; go(m, 'wind'); m.mv = 'horn'; m.cdir = dir; m.cx = m.x; return m; }
  function charge(x: number, y: number, z = 0): boolean {
    const m = startHorn(), h = W.hero!; h.x = x; h.y = y; h.z = z; const hp0 = h.hp;
    run(H().wind + 1.2, () => { h.x = x; h.y = y; h.z = z; h.vx = 0; h.vy = 0; if (z) h.vz = 0; return m.state === 'idle'; });
    return h.hp < hp0;
  }
  const lane = () => { const m = makeMon('gargoyle', 300, 222); m.cdir = 1; m.cx = 300; return hornPath(m, H()).lane; };

  it('the band runs from where it stands to where the horn tip ends up, `depth` either side', () => {
    expect(lane()).toEqual({ x0: 300, x1: 300 + (H().reach ?? 0) + (H().half ?? 0), y: 222, depth: H().depth });
    // stops short of the wall
    const m = makeMon('gargoyle', 1000, 222); m.cdir = 1; m.cx = 1000;
    expect(hornPath(m, H()).end).toBeLessThanOrEqual(1040 - 14);
  });

  it('inside 0.97 × the band it hits, outside 1.03 × it misses (across, past the end, behind); a jump over the stone body clears it', () => {
    const L = lane(), len = L.x1 - L.x0, mid = 400;
    for (const [x, y, z, hit] of [
      [mid, 222 + L.depth * 0.97, 0, true], [mid, 222 - L.depth * 0.97, 0, true], [mid, 222 + L.depth * 1.03, 0, false], [mid, 222 - L.depth * 1.03, 0, false],
      [L.x0 + len * 0.97, 222, 0, true], [L.x0 + len * 1.03, 222, 0, false], [L.x0 - len * 0.03, 222, 0, false],
      [mid, 222, 40, false],
    ] as const) {
      resetRun(); game.wave = 99;
      expect(charge(x, y, z), `hero at ${x}, ${y}, z ${z}`).toBe(hit);
    }
  });

  it('the band shows from the first frame of the wind-up, does not follow the hero, and the hit comes only after the whole wind-up', () => {
    const m = startHorn(), h = W.hero!; h.x = 330; h.y = 222; const hp0 = h.hp;
    const lane0 = hornPath(m, H()).lane;
    h.x = 200; h.y = 240; run(0.3);
    expect(hornPath(m, H()).lane).toEqual(lane0);
    h.x = 330; h.y = 222;
    const t = run(2, () => h.hp < hp0);
    expect(h.hp).toBeLessThan(hp0);
    expect(0.3 + t).toBeGreaterThanOrEqual(H().wind - STEP / 2);
  });

  it('the charge stops at the end of its band and hits once', () => {
    const m = startHorn(), h = W.hero!; h.x = 400; h.y = 222; const hp0 = h.hp;
    run(H().wind + 1.2, () => m.state === 'recover');
    expect(m.x).toBeCloseTo(hornPath(m, H()).end, 3);
    expect(hp0 - h.hp).toBeGreaterThan(0);
    const once = hp0 - h.hp; run(1);
    expect(hp0 - h.hp).toBe(once);
  });

  it('it charges on its own from afar and rakes with the claw up close', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const far = mon('gargoyle', 420); far.cd = 0; tick(STEP);
    expect([far.state, far.mv, far.cdir]).toEqual(['wind', 'horn', -1]);
    resetRun(); game.wave = 99; game.god = true;
    const near = mon('gargoyle', 330); near.cd = 0; W.hero!.x = 300; W.hero!.y = 222; tick(STEP);
    expect([near.state, near.mv]).toEqual(['wind', 'claw']);
  });

  it('a gargoyle standing just past its claw\'s reach steps in (no dead zone) and claws', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const g = mon('gargoyle', 342); g.cd = 0;
    let clawed = false; for (let i = 0; i < 3 * 60 && !clawed; i++) { tick(STEP); clawed = g.state === 'claw'; }
    expect(clawed).toBe(true);
  });

  it('it drops stone chips when hit (docs/ART.md 被打时掉石屑)', () => {
    const g = mon('gargoyle', 330); g.hp = g.maxHp = 1e6; W.parts = [];
    hitTarget(W.hero!, g, { mult: 1 }, W.hero!.x);
    expect(W.parts.filter((p) => p.t === 'spark' && ['#6a6870', '#8a8890', '#4e4c56'].includes(p.col)).length).toBeGreaterThan(3);
  });
});

describe('晨曦卫兵 (spear, shield shove, a living person)', () => {
  it('shoves with the shield when the hero is right up close, thrusts the spear a little farther out', () => {
    const h = W.hero!; h.x = 300; h.y = 222; game.god = true;
    const a = mon('guard', 320); a.cd = 0; tick(STEP);
    expect([a.state, a.mv]).toEqual(['wind', 'shove']);
    resetRun(); game.wave = 99; game.god = true; W.hero!.x = 300; W.hero!.y = 222;
    const b = mon('guard', 350); b.cd = 0; tick(STEP);
    expect([b.state, b.mv]).toEqual(['wind', 'spear']);
  });

  it('the shove pushes the hero farther than the spear and hurts less', () => {
    const out: Record<string, { dmg: number; push: number }> = {};
    for (const mv of ['shove', 'spear'] as const) {
      resetRun(); game.wave = 99;
      const h = W.hero!; h.x = 300; h.y = 222; const hp0 = h.hp;
      const g = mon('guard', 320); g.face = -1; go(g, 'wind'); g.mv = mv;
      run(1.2);
      out[mv] = { dmg: hp0 - h.hp, push: 300 - h.x };
    }
    expect(out.shove.dmg).toBeGreaterThan(0); expect(out.spear.dmg).toBeGreaterThan(out.shove.dmg);
    expect(out.shove.push).toBeGreaterThan(out.spear.push);
  });

  it('晨曦卫兵认输后消失: at 0 HP it lands, kneels for yieldKneel s, then goes in gray-brown dust (no embers); gold still drops', () => {
    const h = W.hero!; h.x = 300; h.y = 222;
    const g = mon('guard', 330); g.hp = 1; W.items = []; W.parts = [];
    hitTarget(h, g, { mult: 1, knock: 80, stun: 0.3 }, h.x);
    expect([g.dead, g.state]).toEqual([true, 'dead']);
    expect(W.items.some((it) => it.k === 'gold')).toBe(true);
    run(2, () => g.end === 'yield');
    expect(g.end).toBe('yield');
    // kneeling: hits pass through and it no longer holds up the room
    expect(hitTarget(h, g, { mult: 1 }, h.x)).toBe(false);
    expect(W.ents.some((e) => !e.dead && e.team === 1)).toBe(false);
    W.parts = [];
    const t = run(2, () => !W.ents.includes(g));
    expect(W.ents.includes(g)).toBe(false);
    expect(t).toBeGreaterThanOrEqual(W.D.props.yieldKneel - STEP * 2);
    expect(W.parts.filter((p) => p.t === 'ember')).toEqual([]);
    expect(W.parts.filter((p) => p.t === 'dust').length).toBeGreaterThan(10);
  });
});
