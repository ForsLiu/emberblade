import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save } from '../../src/logic/state';
import { rating, resetRun } from '../../src/logic/flow';
import { boxHit, hitTarget, makeMon } from '../../src/logic/combat';
import { curEquip, forgeInfo, forgeOnce, heroAtk } from '../../src/logic/loot';
import { overrideRandom } from '../../src/logic/rng';
import type { MonKind } from '../../src/logic/consts';
import type { Box } from '../../src/logic/data';

function fresh(): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, { gold: 0, lv: 0, equip: 0, bag: [0], best: '', mute: false });
  Object.assign(game, { god: false, showBoxes: false });
  resetRun();
}
/** A monster that can be hit right away (spawning monsters are invulnerable). */
function ready(kind: MonKind, x: number): ReturnType<typeof makeMon> {
  const m = makeMon(kind, x, W.hero!.y); m.state = 'idle'; m.inv = 0; W.ents.push(m); return m;
}

beforeEach(() => {
  fresh();
  overrideRandom(() => 0.5); // damage roll ×1.00, no crit, no drops beyond gold
});
afterEach(() => { overrideRandom(null); });

describe('attack power and forging', () => {
  it('heroAtk applies weapon and enhance bonuses', () => {
    expect(heroAtk()).toBeCloseTo(60 * 1.05, 9);
    save.equip = 3; save.lv = 2;
    expect(heroAtk()).toBeCloseTo(60 * 1.35 * 1.14, 9);
  });

  it('curEquip clamps the slot and falls back to an unnamed placeholder', () => {
    save.equip = 99;
    expect(curEquip().name).toBe('流星雨');
    W.D.equipment = [];
    expect(curEquip()).toEqual({ name: '', tier: 0, atk: 0 });
  });

  it('forgeInfo follows the rate table and cost per level', () => {
    expect(forgeInfo()).toEqual({ rate: 1, cost: 150 });
    save.lv = 5; expect(forgeInfo()).toEqual({ rate: 0.7, cost: 900 });
    save.lv = 12; expect(forgeInfo()).toEqual({ max: true });
  });

  it('forgeOnce spends gold and succeeds, fails, or drops a level', () => {
    save.gold = 100;
    expect(forgeOnce()).toBeNull();
    expect(save.gold).toBe(100);

    save.gold = 1000;
    expect(forgeOnce()).toBe('强化成功！现在是 +1，攻击加成 7%');
    expect([save.lv, save.gold]).toEqual([1, 850]);

    overrideRandom(() => 0.95);
    save.lv = 3; save.gold = 1000;
    expect(forgeOnce()).toBe('强化失败，等级不变');
    expect(save.lv).toBe(3);

    save.lv = 5; save.gold = 1000;
    expect(forgeOnce()).toBe('强化失败，等级掉到 +4');
    expect([save.lv, save.gold]).toEqual([4, 100]);
  });
});

describe('boxHit', () => {
  const box: Box = [0, 44, 15, 0, 42];
  const at = (x: number, y = 200, z = 0, face = 1) => ({ x, y, z, face });

  it('reaches from the near to the far edge in the facing direction', () => {
    const m = ready('skeleton', 150); m.y = 200; // half width 8
    expect(boxHit(at(100), box, m)).toBe(true);
    m.x = 153; expect(boxHit(at(100), box, m)).toBe(false);
    m.x = 60; expect(boxHit(at(100, 200, 0, -1), box, m)).toBe(true);
    expect(boxHit(at(100), box, m)).toBe(false);
  });

  it('checks depth (wider for the boss) and height (lower for downed targets)', () => {
    const m = ready('skeleton', 120);
    m.y = 215; expect(boxHit(at(100), box, m)).toBe(true);
    m.y = 216; expect(boxHit(at(100), box, m)).toBe(false);
    const b = ready('boss', 120); b.y = 223; expect(boxHit(at(100), box, b)).toBe(true);
    const air: Box = [-4, 40, 16, -30, 40];
    m.y = 200; expect(boxHit(at(100, 200, 60), air, m)).toBe(true);
    m.state = 'down'; expect(boxHit(at(100, 200, 60), air, m)).toBe(false);
  });
});

describe('hitTarget', () => {
  it('ignores spawning monsters', () => {
    const m = makeMon('slime', 120, 224);
    expect(hitTarget(W.hero!, m, { mult: 1 }, 90)).toBe(false);
    expect(m.hp).toBe(340);
  });

  it('deals damage, hitstun, knockback and hit-stop', () => {
    const m = ready('skeleton', 120);
    expect(hitTarget(W.hero!, m, DEFAULT_DATA.moves.atk1.hits![0], 90)).toBe(true);
    expect(m.hp).toBe(600 - 63);
    expect([m.state, m.stun, m.vx, m.face]).toEqual(['hurt', 0.32, 45, -1]);
    expect(game.freeze).toBe(0.055);
    expect([game.combo, game.focus]).toEqual([1, m]);
  });

  it('launches, and each juggle hit lifts less', () => {
    const m = ready('skeleton', 120), lift = DEFAULT_DATA.skills.A.hits![0];
    hitTarget(W.hero!, m, lift, 90);
    expect([m.state, m.juggle, m.vz, m.vx]).toEqual(['air', 1, 320, 35]);
    m.vz = 0; hitTarget(W.hero!, m, lift, 90);
    expect([m.juggle, m.vz]).toEqual([2, 320 * 0.8]);
    const s = ready('slime', 120); hitTarget(W.hero!, s, lift, 90);
    expect(s.vz).toBeCloseTo(320 * 1.15, 9);
  });

  it('boss: flinches when free, armor ignores, stagger leads to groggy with extra damage', () => {
    const b = ready('boss', 120);
    hitTarget(W.hero!, b, { mult: 1 }, 90);
    expect([b.state, b.vx, b.cd >= 0.5]).toEqual(['flinch', 20, true]);
    b.state = 'swingW'; b.armor = true; hitTarget(W.hero!, b, { mult: 1 }, 90);
    expect(b.state).toBe('swingW');
    b.stag = 1390; hitTarget(W.hero!, b, { mult: 1 }, 90);
    expect([b.state, b.armor, game.banner?.text]).toEqual(['groggy', false, '破韧！']);
    const hp = b.hp; hitTarget(W.hero!, b, { mult: 1 }, 90);
    expect(hp - b.hp).toBe(Math.round(63 * 1.3));
  });

  it('monster hits count as damage taken; god mode keeps 1 HP; a lethal hit starts game over', () => {
    const h = W.hero!;
    hitTarget({ team: 1, atk: 100 }, h, { mult: 1, knock: 10, stun: 0.1 }, h.x - 10);
    expect([h.hp, game.stats.dmgTaken, game.freeze]).toEqual([1400, 100, 0.08]);
    game.god = true; h.inv = 0;
    hitTarget({ team: 1, atk: 999999 }, h, { mult: 1 }, h.x - 10);
    expect([h.hp, !!h.dead]).toEqual([1, false]);
    game.god = false; h.inv = 0;
    hitTarget({ team: 1, atk: 999999 }, h, { mult: 1 }, h.x - 10);
    expect([h.dead, h.state, game.overT]).toEqual([true, 'dead', 1.6]);
  });

  it('killing a monster drops its gold', () => {
    const m = ready('skeleton', 120); m.hp = 1;
    hitTarget(W.hero!, m, { mult: 1 }, 90);
    expect(m.dead).toBe(true);
    expect(W.items.map((i) => [i.k, i.v])).toEqual([['gold', 8], ['gold', 8]]); // gold roll 15 split in two
  });
});

describe('rating', () => {
  it('rewards speed and combos, punishes damage taken', () => {
    Object.assign(game.stats, { t: 60, dmgTaken: 0, maxCombo: 50 });
    expect(rating()).toBe('SSS');
    Object.assign(game.stats, { t: 170, dmgTaken: 1500, maxCombo: 0 });
    expect(rating()).toBe('C');
  });
});
