// BACKLOG 174 (SPEC M6 14.): which key does what — the defaults, the player's own keys, swapping, keys that cannot be used,
// the names written on screen — and the settings kept with the characters, for the whole machine.
import { describe, it, expect, beforeEach } from 'vitest';
import { checkData, clone, DEFAULT_DATA } from '../../src/logic/data';
import { newSave, save, W } from '../../src/logic/state';
import { actName, actOf, codesOf, fillKeys, keyActs, keyName, ownKeys, rebind, resetKeys, slotLabel, usable, useKeys } from '../../src/logic/keys';
import { inp, keys, readAxes, releaseAll } from '../../src/logic/input';
import { keyAction, keyLabel, tidyBar } from '../../src/logic/skillbar';
import { panelKey } from '../../src/logic/panels';
import { pickKey, weaponAt } from '../../src/logic/swap';
import { emptyRoster, migrate, readRoster } from '../../src/logic/roster';
import { withVolumes } from '../../src/logic/mix';
import { TXT } from '../../src/logic/text';
import { roster, storeCurrent, useSlot } from '../../src/logic/roster';
import { endDojo } from '../../src/logic/dojo';
import { startDojo } from '../../src/logic/flow';
import { ROSTER_KEY, writeSettings } from '../../src/ui/persist';

beforeEach(() => { W.D = clone(DEFAULT_DATA); resetKeys(); releaseAll(); Object.assign(save, newSave(), { lv: 50, cleared: 5, branch: 'saint' }); tidyBar(); });

/** No key does two things, and every action has one. */
const sound = (): void => { const all = keyActs().flatMap(codesOf); expect(new Set(all).size).toBe(all.length); for (const a of keyActs()) expect(codesOf(a).length, a).toBeGreaterThan(0); };

describe('the default keys', () => {
  it('are those of data/keys.json and data/skillbar.json, each with a name; the slot names are the bar\'s labels', () => {
    expect(keyActs()).toHaveLength(26); sound();
    for (const a of keyActs()) { expect(actName(a)).toBeTruthy(); for (const c of codesOf(a)) expect(keyName(c), c).toBeTruthy(); }
    W.D.skillbar.labels.forEach((l, i) => { expect(slotLabel(i)).toBe(l); expect(keyName(W.D.skillbar.keys[i][0])).toBe(l); });
    expect(keyAction('ControlRight')).toBe(keyAction('ControlLeft'));
  });
  it('a data file giving one key to two actions is refused', () => {
    const d = clone(DEFAULT_DATA); expect(checkData(d)).toBeFalsy();
    d.keys.jump = ['KeyA']; expect(checkData(d)).toContain('KeyA');
  });
  it('the hints read as docs/STORY.md writes them', () => {
    expect(fillKeys(TXT.hudKeys)).toBe('方向键移动 · X 攻击 · 空格 跳 · C 前滚翻 · Z 后跳 · 双击方向奔跑 · I 装备 · K 技能');
    expect(fillKeys(TXT.skillsPanel.closeEquip)).toBe('再按 I 或 Esc 关上。');
    expect(fillKeys(TXT.skillsPanel.closeSkills)).toBe('再按 K 或 Esc 关上。');
    expect(TXT.skillsPanel.moves.map((m) => fillKeys(m.key))).toEqual(['X', '空格', 'C', 'Z']);
    expect(fillKeys(TXT.tip.flurryWalk)).toBe('能用方向键往前后走。');
  });
});

describe('changing a key', () => {
  it('a free key: the new one works, the old one (and the spare) does nothing', () => {
    expect(rebind('atk', 'Digit1')).toEqual({ swapped: null }); sound();
    expect(['Digit1', 'KeyX', 'KeyJ'].map(keyAction)).toEqual(['atk', null, null]);
    expect(ownKeys()).toEqual({ atk: 'Digit1' });
  });
  it('another action\'s key: the two swap', () => {
    const s0 = keyAction('KeyA'); expect(rebind('atk', 'KeyA')).toEqual({ swapped: 'slot0' }); sound();
    expect([keyAction('KeyA'), keyAction('KeyX')]).toEqual(['atk', s0]); expect(slotLabel(0)).toBe('X');
    expect(rebind('gear', 'ArrowLeft')).toEqual({ swapped: 'left' }); expect(actOf('KeyI')).toBe('left');
  });
  it('only another\'s spare: that one keeps its main key; giving it back restores the default', () => {
    expect(rebind('jump', 'KeyJ')).toEqual({ swapped: null }); sound();
    expect([keyAction('KeyJ'), keyAction('KeyX'), keyAction('Space')]).toEqual(['jump', 'atk', null]);
    rebind('jump', 'Space'); expect(ownKeys()).toEqual({}); expect(keyAction('KeyJ')).toBe('atk');
  });
  it('its own key again changes nothing; its own spare becomes its only key', () => {
    rebind('atk', 'KeyX'); expect(ownKeys()).toEqual({}); rebind('atk', 'KeyJ'); expect(codesOf('atk')).toEqual(['KeyJ']); expect(keyAction('KeyX')).toBeNull();
  });
  it('Esc, F1 to F12, Tab, the Windows key and unnamed keys are refused', () => {
    for (const c of ['Escape', 'Tab', 'MetaLeft', 'MetaRight', 'CapsLock', '', 'constructor', ...Array.from({ length: 12 }, (_, i) => `F${i + 1}`)]) { expect(usable(c), c).toBe(false); expect(rebind('atk', c), c).toBeNull(); }
    expect(ownKeys()).toEqual({});
  });
  it('any row of changes leaves every action with one key of its own', () => {
    const acts = keyActs(), codes = ['KeyJ', 'KeyL', 'Space', 'KeyA', 'ArrowUp', 'ControlRight', 'Digit3', 'KeyX', 'KeyZ', 'ShiftRight', 'KeyP'];
    for (let i = 0; i < 400; i++) { rebind(acts[(i * 7) % acts.length], codes[(i * 5 + (i >> 3)) % codes.length]); sound(); }
    const o = ownKeys(); useKeys(JSON.parse(JSON.stringify(o))); expect(ownKeys()).toEqual(o);
    resetKeys(); expect(keyAction('KeyX')).toBe('atk');
  });
  it('movement and the panel keys follow', () => {
    rebind('left', 'KeyB'); keys.KeyB = true; readAxes(); expect(inp.ax).toBe(-1); releaseAll(); keys.ArrowLeft = true; readAxes(); expect(inp.ax).toBe(0);
    rebind('gear', 'KeyO'); const c = { mode: 'play', ov: null, open: null } as const;
    expect(panelKey('KeyO', c)).toEqual({ do: 'open', id: 'equip', back: 'play' }); expect(panelKey('KeyI', c)).toBeNull();
  });
  it('the names written follow: the skill card, the hint, the panels, the walking line', () => {
    const k = save.bar[0]!; rebind('slot0', 'Digit1'); expect(keyLabel(k)).toBe('1');
    for (const [a, c] of [['up', 'KeyW'], ['left', 'KeyA'], ['down', 'KeyS'], ['right', 'KeyD'], ['gear', 'Numpad5'], ['atk', 'AltRight']] as const) rebind(a, c);
    expect(fillKeys(TXT.hudKeys)).toBe('W A S D 移动 · 右 Alt 攻击 · 空格 跳 · C 前滚翻 · Z 后跳 · 双击方向奔跑 · 小键盘 5 装备 · K 技能');
    expect(fillKeys(TXT.skillsPanel.closeEquip)).toBe('再按 小键盘 5 或 Esc 关上。'); expect(fillKeys(TXT.tip.flurryWalk)).toBe('能用 A D 往前后走。');
  });
});

describe('the 换剑 panel', () => {
  const four = (): string[] => (['great', 'tachi', 'dual', 'light'] as const).map(pickKey);
  it('W A S D and the move keys pick; a changed move key is written on its cell', () => {
    expect(four()).toEqual(['W', 'A', 'S', 'D']);
    rebind('left', 'KeyB'); expect(four()).toEqual(['W', 'B', 'S', 'D']);
    expect(['KeyB', 'KeyA', 'ArrowLeft', 'ArrowUp'].map(weaponAt)).toEqual(['tachi', 'tachi', null, 'great']);
  });
  it('the letter written always picks the weapon it is written on', () => {
    rebind('left', 'KeyD'); rebind('pause', 'KeyS');
    const code: Record<string, string> = { '→': 'ArrowRight', '↓': 'ArrowDown' };
    expect(four()).toEqual(['W', 'D', '↓', '→']);
    expect(four().map((n) => weaponAt(code[n] ?? `Key${n}`))).toEqual(['great', 'tachi', 'dual', 'light']);
    expect(weaponAt('KeyS')).toBeNull();
  });
});

describe('the stored settings', () => {
  it('rosters with only 静音 (and the single save before them) read as the defaults', () => {
    expect(readRoster({ slots: [], at: [], last: null, mute: true })).toEqual({ ...emptyRoster(), mute: true });
    expect(migrate({ gold: 5, mute: true }).settings).toEqual({ vol: {}, keys: {} });
    expect(withVolumes(W.D.sfx.mix.vol, {})).toEqual({ master: 8, music: 6, sfx: 8, ambient: 7 });
  });
  it('broken ones are tolerated: unknown actions, unusable keys, one key on two actions', () => {
    for (const settings of [5, null, [], { vol: 3, keys: 'x' }]) expect(readRoster({ settings }).settings).toEqual({ vol: {}, keys: {} });
    useKeys({ fly: 'KeyB', atk: 'Escape', jump: 7, roll: 'KeyV' }); expect(ownKeys()).toEqual({ roll: 'KeyV' });
    useKeys({ atk: 'KeyV', roll: 'KeyV' }); expect(ownKeys()).toEqual({}); useKeys(null); expect(ownKeys()).toEqual({});
  });
  it('written alone: no character is touched, in the middle of a run or in the 修炼场; what is set there stays after it', () => {
    const store: Record<string, string> = {}; (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    try {
      roster.data = readRoster({ slots: [{ ...newSave(), started: true, gold: 7 }], at: [1], last: 0 }); useSlot(0); storeCurrent(1);
      const slots = JSON.stringify(roster.data.slots); save.gold = 99; save.mute = true; roster.data.settings.vol = { music: 2 }; writeSettings();
      const r = JSON.parse(store[ROSTER_KEY]); expect(JSON.stringify(r.slots)).toBe(slots); expect([r.mute, r.settings]).toEqual([true, { vol: { music: 2 }, keys: {} }]);
      save.gold = 7; save.mute = false; startDojo('town'); save.gold = 1234; save.mute = true; writeSettings(); endDojo();
      expect([save.gold, save.mute]).toEqual([7, true]); expect(JSON.stringify(JSON.parse(store[ROSTER_KEY]).slots)).toBe(slots);
    } finally { delete (globalThis as { localStorage?: unknown }).localStorage; }
  });
});
