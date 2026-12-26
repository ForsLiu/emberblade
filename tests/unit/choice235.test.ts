// BACKLOG 235: every choice says what it does. 换剑's and 换弹's options (logic/optionInfo.ts): the few words and the numbers of the
// info are the data's, by the functions the fight reads; pointing at a cell (logic/swap.ts); 难度, 残光, the 拜师 cards, the forge.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { AMMO, clone, DEFAULT_DATA, WEAPONS, type AmmoId, type BranchId, type WeaponId } from '../../src/logic/data';
import { game, hooks, save, newSave, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { STEP } from '../../src/logic/consts';
import { inp, press } from '../../src/logic/input';
import { swapReal, closeSwap, letGo, pickNow, pickWeapon, pointed, pointDir, pointKey, pointMouse, swapOpen, unpoint } from '../../src/logic/swap';
import { chainOf, optionBlocks, optionInfo, panelInfo } from '../../src/logic/optionInfo';
import { setWeapon, weaponMove } from '../../src/logic/saint';
import { setAmmo } from '../../src/logic/ammo';
import { chargeOf, cutOf, slashWaves } from '../../src/logic/blade';
import { heroPctCap, keyDmg } from '../../src/logic/damage';
import { heroStats } from '../../src/logic/heroStats';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { boonLines, boons } from '../../src/logic/boons';
import { diffEffect } from '../../src/logic/difficulty';
import { forgeGain } from '../../src/logic/gear';
import { TXT } from '../../src/logic/text';

const S = DEFAULT_DATA.branches.saint.core!.weapons!, A = DEFAULT_DATA.branches.pistol.core!.ammo!;
const text = (id: WeaponId | AmmoId, mine = true): string => optionInfo(id, mine).lines.map((l) => l.text).join('\n');
function fresh(b: BranchId): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; closeSwap(); boons.dojo = [];
  Object.assign(save, newSave(b === 'pistol' ? 'gunner' : 'swordsman'), { started: true, lv: 40 }); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b);
  W.ents.length = 0; Object.assign(W.hero!, { x: 300, y: 224, face: 1 }); inp.buf = null; inp.held = {}; inp.pad = null;
}
/** Wears the first piece for each of `want`. */
const wear = (want: (q: (typeof DEFAULT_DATA.equipment)[number]) => boolean, n = 9): void => {
  DEFAULT_DATA.equipment.map((q, id) => ({ q, id })).filter(({ q }) => want(q)).slice(0, n).forEach(({ q, id }) => { save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; });
};
function open(k: 'swap' | 'ammo'): void { if (!save.bar.includes(k)) save.bar[13] = k; Object.assign(W.hero!, { state: 'idle', move: null, mkey: null }); W.hero!.cds[k] = 0; press(k); tick(STEP); expect(swapOpen()).toBe(true); }

beforeEach(() => fresh('saint'));
afterEach(() => { closeSwap(); boons.dojo = []; endDojo(); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('the four weapons', () => {
  it('asked for a weapon, the fight\'s functions give what they give with it in hand', () => {
    const d = DEFAULT_DATA.skills, cut = d.draw.release!.cut!, w0 = d.slash.wave!;
    for (const id of WEAPONS) {
      setWeapon(id === 'great' ? 'dual' : 'great');
      const asked = [...(['atk1', 'atk2', 'atk3', 'dash'] as const).map((k) => weaponMove(k, W.D.moves[k], id)), chargeOf('draw', id), cutOf('draw', cut, 2.6, id), slashWaves('slash', w0, false, false, id)];
      setWeapon(id); expect(asked, id).toEqual([...(['atk1', 'atk2', 'atk3', 'dash'] as const).map((k) => weaponMove(k, W.D.moves[k])), chargeOf('draw'), cutOf('draw', cut, 2.6), slashWaves('slash', w0)]);
    }
  });
  it('普攻, 拔刀术 and 剑气斩: the numbers of the data', () => {
    expect(WEAPONS.map((id) => { const c = chainOf(id); return [id, c.n, Math.round(c.mult * 100)]; })).toEqual([['great', 3, 440], ['tachi', 3, 350], ['dual', 7, 365], ['light', 3, 355]]);
    const n = (m: number, k: string): number => keyDmg(m, k);
    expect(text('great')).toContain(`拔刀术：286%–572%（${n(2.6 * 1.1, 'draw')}–${n(5.2 * 1.1, 'draw')}）。`); expect(text('great')).toContain(`剑气斩：260%（${n(2.6, 'slash')}）。`);
    expect(text('tachi')).toContain('拔刀术：260%–520%'); expect(text('tachi')).toMatch(/拔刀术 0\.\d+ 秒蓄满，冲得远 30%。/); expect(text('tachi')).toContain('剑气斩：240%');
    expect(text('dual')).toContain(`拔刀术：4 刀，每刀 78%–156%（${n(2.6 * 0.3, 'draw')}–${n(5.2 * 0.3, 'draw')}）。`); expect(text('dual')).toContain(`剑气斩：2 道，每道 140%（${n(1.4, 'slash')}）。`);
    expect(text('light')).toContain('剑气斩：220%'); expect(text('light')).toContain('当前生命 2% 的掉血'); expect(text('light')).toContain(String(Math.round(heroPctCap('slash'))));
    W.D.branches.saint.core!.weapons!.great.slash!.mult = 9; expect(text('great')).toContain('剑气斩：900%'); // the data, not a copy
  });
  it('the few words say what the data does', () => {
    const c = Object.fromEntries(WEAPONS.map((id) => [id, chainOf(id)])), most = (f: (id: WeaponId) => number): WeaponId => [...WEAPONS].sort((a, b) => f(b) - f(a))[0];
    expect([S.great.atk!.heavy, S.great.draw!.heavy, S.great.slash!.heavy]).toEqual([true, true, true]); expect(most((id) => -c[id].time)).toBe('tachi'); expect(S.tachi.critStatus).toBe('bleed');
    expect(most((id) => c[id].n)).toBe('dual'); expect(S.dual.moveAtk).toBeGreaterThan(0); expect(most((id) => weaponMove('atk1', W.D.moves.atk1, id).hits![0].box[1])).toBe('light'); expect(S.light.pct).toBeGreaterThan(0);
    expect(most((id) => slashWaves('slash', DEFAULT_DATA.skills.slash.wave!, false, false, id)[0].w.speed)).toBe('tachi');
    for (const id of [...WEAPONS, ...AMMO]) { expect(TXT.pick.short[id], id).toBeTruthy(); expect(TXT.pick.short[id].length, id).toBeLessThanOrEqual(7); }
  });
  it('what is worn, taken in or on is written under the options it changes', () => {
    setWeapon('great'); expect(text('tachi')).not.toMatch(/白冠|剑匣|剑鸣|剑域/);
    wear((q) => q.set === 'whiteCrown'); expect(text('tachi')).toContain('白冠：换上后的第一招快 50%。'); expect(text('tachi')).toContain('白冠：巨剑的特色再留 5 秒。每一下还是重击。'); expect(text('great')).not.toContain('白冠');
    boons.dojo = ['swordCall']; expect(text('dual')).toMatch(/剑鸣：换上时射 2 道剑光，每道 70%/); expect(text('light')).toMatch(/剑鸣：换上时射 1 道剑光，每道 132%/);
    wear((q) => q.fx === 'swordCase'); expect(text('light')).toMatch(/剑匣：第一招带 1 把飞剑，每把 55%/);
    wear((q) => q.fx === 'thousand'); expect(text('great')).toContain('剑气斩：3 道，每道 88.4%'); expect(text('light')).toMatch(/拔刀术：3 道光，每道 88\.4%–176\.8%/); expect(text('dual')).toContain('剑气斩：2 道');
    expect(text('light', false)).not.toMatch(/白冠|剑鸣/);
  });
});

describe('the five bullets', () => {
  beforeEach(() => fresh('pistol'));
  it('what each does, by the data; 致命一枪 once learned', () => {
    expect(text('burst')).toContain(`旁边的敌人挨 35%（${keyDmg(A.burst.blast.mult!, 'atk1')}）。`); expect(text('pierce')).toContain('当前生命 0.5% 的掉血'); expect(text('bounce')).toContain('这一发的 70%');
    expect(text('glue')).toContain('首领黏不住，减速也只有一半。'); expect([DEFAULT_DATA.status.bind.boss, DEFAULT_DATA.status.slow.boss]).toEqual([0, 0.5]); expect(text('glue')).toContain('叠满 5 层');
    expect(text('fire')).toContain('致命一枪瞄满：灼烧 ×2。'); expect(text('burst')).toContain('炸得更大，120%'); expect(text('pierce')).toContain('掉血 2.5%'); expect(text('bounce')).toContain('连弹 5 次');
    for (const id of AMMO) expect(text(id), id).not.toMatch(/[{}]|NaN|undefined/);
  });
  it('荒野, 赌徒, 满膛 and 回头客 under the kinds they change', () => {
    setAmmo('fire'); wear((q) => q.set === 'frontier'); expect(text('glue')).toMatch(/荒野：换上时自动打一发，200%.*这一发一下就黏住。/); expect(text('fire')).not.toContain('荒野');
    boons.dojo = ['topUp']; expect(text('burst')).toMatch(/满膛：之后 6 发，每发多带一颗，60%/);
    wear((q) => q.fx === 'comeBack'); expect(text('fire')).toContain('回头客：飞回来再打一次，50%，照样灼烧。');
    fresh('pistol'); setAmmo('fire'); wear((q) => q.set === 'gambler'); expect(text('glue')).toContain('赌徒：换上后的第一发必定暴击。');
  });
});

describe('where it shows', () => {
  it('the skill info lists every option, the passives have numbers, on another branch\'s card too', () => {
    const b = skillInfo('swap')!.blocks!; expect(b.map((x) => x[0].text)).toEqual(['巨剑（手里这把）：每下都是重击', '太刀：快，暴击流血', '双刀：刀多，边走边砍', '光剑：够得远，带掉血']); expect(b[1].slice(1)).toEqual(optionInfo('tachi').lines);
    expect(skillInfo('draw')!.blocks).toBeUndefined(); save.branch = null; expect(optionBlocks('swap', false)[0][0].text).toBe('巨剑：每下都是重击'); expect(skillInfo('swap', 'saint')!.blocks).toHaveLength(4);
    const say = passiveInfo('saint', '兵器精通')!.lines.map((l) => l.text).join('\n'); expect(say).toContain('普攻伤害 +10%'); expect(say).toMatch(/拔刀术 0\.5 秒蓄满，暴击流血 4/); expect(say).toContain('一轮砍 7 下'); expect(say).toContain('带 2% 的掉血'); expect(say).not.toMatch(/[{}]/);
  });
  it('a key held points, let go it picks; the panel waits meanwhile; nothing else picks', () => {
    setWeapon('great'); open('swap'); expect(pointed()).toBeNull(); expect(pointKey('KeyA')).toBe(true); expect([pointed(), pickNow(), swapOpen()]).toEqual(['tachi', 'great', true]); expect(panelInfo('tachi').name).toBe('太刀');
    swapReal(30); expect(swapOpen()).toBe(true); pointKey('KeyD'); letGo('KeyA'); expect([pointed(), swapOpen()]).toEqual(['light', true]); letGo('KeyD'); expect([pickNow(), swapOpen(), pointed()]).toEqual(['light', false, null]);
    open('swap'); swapReal(30); expect(swapOpen()).toBe(false); open('swap'); pointKey('KeyW'); unpoint(); letGo('KeyW'); expect(pickNow()).toBe('light'); swapReal(30); expect(swapOpen()).toBe(false); // the window lost the keys
    open('swap'); pointMouse('dual'); swapReal(30); expect([pointed(), swapOpen()]).toEqual(['dual', true]); pointMouse(null); expect(pointed()).toBeNull(); pickWeapon('dual'); expect(pickNow()).toBe('dual');
    open('swap'); pointKey('KeyD'); W.hero!.state = 'hurt'; tick(STEP); expect(swapOpen(), 'struck').toBe(false); letGo('KeyD'); expect(pickNow()).toBe('dual'); W.hero!.state = 'idle';
    open('swap'); swapReal(1); pointMouse('tachi'); pointMouse(null); swapReal(0.5); expect(swapOpen(), 'between two cells').toBe(true); pointMouse('light'); pointMouse(null); swapReal(1.3); expect(swapOpen()).toBe(false);
    open('swap'); pointDir('up'); expect(pointed()).toBe('great'); letGo('pad'); expect(pickNow()).toBe('great'); expect(pointKey('KeyA')).toBe(false); // shut: an ordinary key
  });
  it('难度 says what it changes, by the data', () => {
    expect(diffEffect('normal')).toEqual(['怪物和金币照常。', '首领掉 2 件装备，史诗 5 趟保底。']); expect(diffEffect('adventure')).toEqual(['怪物等级 +2，生命 ×1.8，攻击 ×1.6。', '金币 ×1.5，装备有 10% 高一档。', '首领掉 2 件装备，史诗 4 趟保底。']);
    expect(diffEffect('king')).toEqual(['怪物等级 +4，生命 ×2.4，攻击 ×2.8。', '怪物出招的间隔短 25%。', '金币 ×2，装备有 25% 高一档。', '首领掉 3 件装备，史诗 3 趟保底。']);
  });
  it('every 残光 is written in full; its shares are the data\'s', () => {
    for (const cls of ['swordsman', 'gunner']) { save.cls = cls; for (const id of Object.keys(W.D.well.boons)) for (const l of boonLines(id)) expect(l, id).not.toMatch(/[{}]|NaN|undefined|\D0%/); }
    save.cls = 'swordsman'; expect(boonLines('swordCall')[0]).toBe('换剑时，射出新兵器的剑气斩，伤害是平时的 60%，双刀 50%。'); expect(boonLines('starTail')).toEqual(['后跳、翻滚时，原地留一颗星屑。', '0.5 秒后炸开，伤害 160%。']); expect(boonLines('edgeHold')[1]).toBe('每多按 0.5 秒，多带一道剑光，30% 的伤害。'); expect(boonLines('bleedOut')[1]).toBe('每压掉 1% 生命，这次暴走伤害 +0.5%。');
  });
  it('the forge says what one more level gives: what it is after it', () => {
    game.dojo && endDojo(); const [was, up] = forgeGain(); expect(was).toBe(Math.round(heroStats().patk)); expect(up).toBeGreaterThan(was); save.bag[save.worn.weapon].lv++; expect(Math.round(heroStats().patk)).toBe(up);
  });
});
