// BACKLOG 138 (SPEC M5 11. 机器人怎么穿): the bots' dressing rule. Weapon: the highest-level 史诗 the hero can wear (a tie:
// this branch's own first), none → as before; 防具 and 首饰: the wearable set with the most pieces (at least 2) on whole,
// the other slots as before (item level, grade, enhance level). Another branch's pieces and pieces above the level are
// never picked. And 雷鸣 in hand: the bot charges 拔刀术 full.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA, type BranchId, type Slot } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { botPicks, botWear } from '../../src/logic/botGear';
import { setsNow } from '../../src/logic/sets';
import { drawWant } from '../../src/logic/branchBot';
import { boons } from '../../src/logic/boons';

const id = (name: string): number => { const i = W.D.equipment.findIndex((q) => q.name === name); expect(i, name).toBeGreaterThanOrEqual(0); return i; };
function bag(...names: (string | [string, number])[]): void {
  save.bag = names.map((n) => { const [name, lv] = typeof n === 'string' ? [n, 0] : n; return { id: id(name), lv, fails: 0, new: false, lock: false }; });
}
function fresh(b: BranchId | null, lv = 40): void {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, lv, branch: b }); hooks.writeSave = () => {};
}
const picked = (): Partial<Record<Slot, string>> => Object.fromEntries(Object.entries(botPicks()).map(([s, i]) => [s, W.D.equipment[save.bag[i].id].name]));

describe('bots wear: 史诗, the fullest set, the rest as before (SPEC M5 11.)', () => {
  beforeEach(() => fresh('blood'));
  it('the weapon: a 史诗 over any rare; the highest level; at the same level this branch\'s own', () => {
    bag('阶晶钢大剑', ['流星雨', 0], '雷鸣', '破绽');
    expect(picked().weapon).toBe('破绽');
    bag('阶晶钢大剑', '流星雨');
    expect(picked().weapon).toBe('流星雨'); // a Lv20 史诗 over a Lv40 rare
    bag('破绽', '饿狼', '千刃'); // 千刃 is 剑圣's: never
    expect(picked().weapon).toBe('饿狼');
    fresh('saint'); bag('饮血者', '千刃', '回旋');
    expect(picked().weapon).toBe('千刃');
  });
  it('no 史诗: as before (item level, grade, enhance level)', () => {
    bag(['罪铁大剑', 8], '阶晶钢大剑', ['阶晶钢大剑', 3]);
    expect(botPicks().weapon).toBe(2);
  });
  it('防具: the set with the most pieces goes on whole, the other slots as before', () => {
    bag('巡夜者的油布大衣', '巡夜者的绑腿', '巡夜者的风帽', '灰烬鳞甲', '灰烬裹腿', '阶晶钢胸甲', '阶晶钢护腿', '阶晶钢盔', '阶晶钢战靴', '阶晶钢护手');
    expect(picked()).toMatchObject({ top: '巡夜者的油布大衣', bottom: '巡夜者的绑腿', head: '巡夜者的风帽', shoes: '阶晶钢战靴', gloves: '阶晶钢护手' });
    botWear();
    expect(setsNow().nightwatch).toEqual({ n: 3, on: 3 });
  });
  it('a tie in pieces: the higher set; one piece alone is no set', () => {
    bag('巡夜者的油布大衣', '巡夜者的绑腿', '血誓部的骨盔', '血誓部的雪地靴', '晨曦祷甲', '阶晶钢胸甲', '阶晶钢护腿', '阶晶钢盔', '阶晶钢战靴');
    expect(picked()).toMatchObject({ head: '血誓部的骨盔', shoes: '血誓部的雪地靴', top: '阶晶钢胸甲', bottom: '阶晶钢护腿' });
    bag('晨曦祷甲', '阶晶钢胸甲');
    expect(picked().top).toBe('阶晶钢胸甲');
  });
  it('首饰 the same way; another branch\'s set and pieces above the level are not counted', () => {
    bag('狼牙手串', '头狼的牙坠', '剑冢的断剑环', '剑冢的魂灯坠', '剑冢的锈剑戒', '阶晶钢戒指');
    expect(picked()).toMatchObject({ bracelet: '狼牙手串', necklace: '头狼的牙坠', ring: '阶晶钢戒指' });
    fresh('blood', 39); bag('血誓部的骨盔', '血誓部的雪地靴', '血誓部的熊皮甲', '罪铁盔', '饿狼', '罪铁大剑');
    expect(picked()).toEqual({ head: '罪铁盔', weapon: '罪铁大剑' });
  });
  it('the five pieces of the branch\'s own set and three of its 首饰 all go on', () => {
    fresh('saint');
    bag('剑术院的练剑服', '剑术院的长裤', '剑术院的护额', '剑术院的软底靴', '剑术院的握剑手套', '白冠的剑穗手镯', '白冠的院徽', '白冠的剑戒', '剑匣', '阶晶钢大剑');
    botWear();
    expect(setsNow()).toMatchObject({ academy: { n: 5, on: 5 }, whiteCrown: { n: 3, on: 3 } });
    expect(W.D.equipment[save.bag[save.worn.weapon].id].name).toBe('剑匣');
  });
  it('雷鸣 in hand: the bots charge 拔刀术 full (epics.json `thunder.bot.full`); without it, just past the target', () => {
    fresh('saint'); bag('阶晶钢大剑', '雷鸣'); save.worn.weapon = 0;
    const plain = drawWant(60);
    expect(plain).toBe(60 + (W.D.skills.draw.bot as { over?: number }).over!);
    save.worn.weapon = 1; expect(drawWant(60)).toBe(Infinity);
    W.D.epics.thunder.bot!.full = false; expect(drawWant(60)).toBe(plain);
  });
  it('蓄锋 taken (BACKLOG 158): the bots hold 拔刀术 to the end, its lights are the point', () => {
    fresh('saint'); const plain = drawWant(60); expect(plain).not.toBe(Infinity);
    boons.dojo = ['edgeHold']; game.dojo ??= {} as NonNullable<typeof game.dojo>;
    try { expect(drawWant(60)).toBe(Infinity); } finally { boons.dojo = []; game.dojo = null; }
  });
});
