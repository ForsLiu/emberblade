// BACKLOG 76: the cooldown number on a skill key and the HP a skill paid in HP takes.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { resetRun } from '../../src/logic/flow';
import { cdText } from '../../src/logic/skillKey';
import { hpCost, payHp } from '../../src/logic/blood';
import { skillSpec } from '../../src/logic/branch';

describe('cdText', () => {
  it('whole seconds from 1 s up, one decimal rounded down below, nothing when ready', () => {
    expect([1.5, 1.0, 0.99, 0.05, 0].map(cdText)).toEqual(['2', '1', '0.9', '0.1', '']);
    expect([4.01, 0.5, 0.1, 0.19, -0.01].map(cdText)).toEqual(['5', '0.5', '0.1', '0.1', '']);
  });
});

describe('hpCost', () => {
  beforeEach(() => { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); resetRun(); });
  it('is the HP 裂骨斩 takes at the current max HP, the same number payHp takes; 0 for skills paid in MP', () => {
    save.branch = 'blood'; const h = W.hero!, s = skillSpec('cleave')!;
    expect(s.hp).toBeGreaterThan(0);
    expect(hpCost(h, 'cleave')).toBe(Math.round(h.maxHp * s.hp!));
    const before = h.hp; payHp(h, 'cleave'); expect(before - h.hp).toBe(hpCost(h, 'cleave'));
    h.maxHp = 2000; expect(hpCost(h, 'cleave')).toBe(Math.round(2000 * s.hp!));
    expect([hpCost(h, 'rise'), hpCost(h, 'bloodRush')]).toEqual([0, 0]);
    save.branch = 'rune'; expect(hpCost(h, 'iceCircle')).toBe(0);
  });
});
