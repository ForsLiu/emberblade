// BACKLOG 60: character slots. The old single save becomes character 1 unchanged; characters do not share progress,
// bag or flags; deleting removes only that one; a full roster has no empty slot; mute is global.
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { newSave, noWorn, save, W, type Save } from '../../src/logic/state';
import { cardLines, continueSlot, emptyRoster, filled, firstEmpty, newInSlot, readRoster, removeSlot, roster, slotCount, stamp, storeCurrent, useSlot } from '../../src/logic/roster';
import { loadSave, OLD_SAVE_KEY, ROSTER_KEY, writeSaveToStorage } from '../../src/ui/persist';

let store: Record<string, string> = {};
beforeEach(() => {
  store = {};
  (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
  roster.data = emptyRoster(); roster.cur = null; Object.assign(save, newSave());
});
afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

/** A save from before BACKLOG 60, well into the game. */
function oldSave(): Save {
  const { bar: _, fresh: _f, time: _t, timeEnd: _e, ...fresh } = newSave(); // no skill bar before BACKLOG 83, nothing fresh before BACKLOG 85, no play time before BACKLOG 190
  return { ...fresh as Save, gold: 1234, bag: [{ id: 0, lv: 3, fails: 1 }, { id: 4, lv: 0, fails: 0 }], worn: { ...noWorn(), weapon: 0, top: 1 }, cleared: 3, best: 'A', mute: true,
    forgot: [1, 4], forgotLog: [4, 1, 4], started: true, finished: false, name: '阿星', cls: 'swordsman', branch: 'rune',
    flags: { rescued: { hock: true, bruno: true, tilly: true, harold: true }, cage_broken: true, sat_down: false, invitation: null, seen: ['d1.hock', 'town.d3'] } as unknown as Save['flags'] }; // no M4 flags
}
/** Plays a new character in slot `i` up to 落星镇 with `edit` applied, and writes it. */
function make(i: number, edit: Partial<Save>): void { newInSlot(i); Object.assign(save, edit, { started: true }); writeSaveToStorage(); }

describe('old save', () => {
  it('becomes character 1 with every field the same, and the live save after loading', () => {
    const old = oldSave(); store[OLD_SAVE_KEY] = JSON.stringify(old);
    loadSave();
    expect(roster.cur).toBe(0);
    expect(roster.data.slots[0]).toEqual({ ...old, time: null, timeEnd: null }); // version 2 says no play time is known (BACKLOG 190)
    // the live save is repaired: every old piece gets new and lock false (BACKLOG 66)
    // and gets a skill bar (BACKLOG 83): 整理 lays out what a Lv1 灵阵师 with three first clears knows (冰魂阵 waits for Lv6, BACKLOG 85)
    const fixed = { ...old, bag: old.bag.map((b) => ({ ...b, new: false, lock: false })), bar: ['rise', 'meteor', 'spin', 'arc', 'possess', ...Array(9).fill(null)], fresh: [], flags: { ...old.flags, reynard_waited: null, augustine_heard: 0, awakened: false, shards: [], breaks: 0 }, over: false, time: null, timeEnd: null, endings: old.flags.sat_down ? ['sign'] : [], uses: {} }; // SPEC M6 3.: the 终幕 fields; SPEC M4 2.: no chapter 2 flags means not done yet; BACKLOG 85: nothing new to try; 莫甘 teaches 降灵 (BACKLOG 91)
    expect({ ...save }).toEqual(fixed);
    expect(roster.data.slots.slice(1).every((s) => s === null)).toBe(true);
    expect(roster.data.mute).toBe(true);
    expect(continueSlot()).toBe(0);
    // writing keeps it in slot 1 and does not touch the old key
    writeSaveToStorage();
    expect(JSON.parse(store[ROSTER_KEY]).slots[0]).toEqual(fixed);
    expect(JSON.parse(store[OLD_SAVE_KEY])).toEqual(old);
  });
  it('no save, or one never started, gives an empty roster and no 继续', () => {
    loadSave(); expect(roster.data.slots.every((s) => s === null)).toBe(true); expect(continueSlot()).toBeNull(); expect(roster.cur).toBeNull();
    store[OLD_SAVE_KEY] = JSON.stringify(newSave()); loadSave(); expect(roster.data.slots[0]).toBeNull();
  });
  it('a save from before `started` with only gold or gear still becomes character 1', () => {
    store[OLD_SAVE_KEY] = JSON.stringify({ gold: 50, cleared: 0 }); loadSave();
    expect(roster.cur).toBe(0); expect(save.gold).toBe(50); expect(continueSlot()).toBe(0);
    store[OLD_SAVE_KEY] = JSON.stringify({ gold: 0, cleared: 0, bag: [0, 1] }); loadSave();
    expect(roster.cur).toBe(0); expect(save.bag.length).toBe(2);
  });
  it('once the roster is stored, the old key is not read again', () => {
    store[ROSTER_KEY] = JSON.stringify(emptyRoster()); store[OLD_SAVE_KEY] = JSON.stringify(oldSave());
    loadSave(); expect(roster.data.slots[0]).toBeNull();
  });
});

describe('a save from BACKLOG 83–84 (a skill bar, no `fresh`)', () => {
  it('loaded through useSlot: its layout stays, what the levels taught (BACKLOG 85) goes into the empty slots, `fresh` empty', () => {
    const { fresh: _f, ...rest } = newSave();
    roster.data.slots[0] = { ...rest, cleared: 2, lv: 7, started: true, bar: ['arc', null, 'rise', ...Array(10).fill(null), 'spin'] } as Save;
    useSlot(0);
    expect(save.bar).toEqual(['arc', 'meteor', 'rise', 'cleave', 'iceCircle', ...Array(8).fill(null), 'spin']);
    expect(save.fresh).toEqual([]);
    // one that has `fresh` keeps its bar as it is (a skill taken off stays off)
    roster.data.slots[1] = { ...newSave(), cleared: 2, lv: 7, started: true, bar: ['arc', ...Array(13).fill(null)] };
    useSlot(1); expect(save.bar).toEqual(['arc', ...Array(13).fill(null)]);
  });
});

describe('characters', () => {
  it('two characters keep their own progress, bag, gold, flags and branch', () => {
    make(0, { name: '甲', gold: 50, cleared: 1, branch: 'blood', flags: { ...newSave().flags, rescued: { hock: true } } });
    make(1, { name: '乙', gold: 9, cleared: 4, branch: 'rune', bag: [{ id: 0, lv: 0, fails: 0 }, { id: 1, lv: 2, fails: 0 }] });
    expect(continueSlot()).toBe(1);
    loadSave(); // a reload goes to the last one played
    expect([save.name, save.gold, save.cleared, save.branch, save.bag.length]).toEqual(['乙', 9, 4, 'rune', 2]);
    expect(save.flags.rescued).toEqual({});
    useSlot(0); save.gold += 1; writeSaveToStorage();
    expect([save.name, save.gold, save.cleared, save.branch, save.bag.length]).toEqual(['甲', 51, 1, 'blood', 1]);
    expect(save.flags.rescued).toEqual({ hock: true });
    useSlot(1); expect([save.name, save.gold]).toEqual(['乙', 9]);
    expect(continueSlot()).toBe(0);
  });
  it('mute is global: set on one character, the other has it too', () => {
    make(0, { name: '甲' }); make(1, { name: '乙' });
    save.mute = true; writeSaveToStorage();
    useSlot(0); expect(save.mute).toBe(true);
  });
  it('a character still being made is not 继续, and its slot still reads as empty', () => {
    make(0, { name: '甲' });
    newInSlot(1); save.name = '乙'; writeSaveToStorage();
    expect(filled(roster.data, 1)).toBe(false); expect(continueSlot()).toBe(0); expect(firstEmpty()).toBe(1);
  });
  it('deleting removes only that one', () => {
    make(0, { name: '甲', gold: 1 }); make(1, { name: '乙', gold: 2 }); make(2, { name: '丙', gold: 3 });
    const keep = [roster.data.slots[0], roster.data.slots[2]].map((s) => JSON.stringify(s));
    removeSlot(1);
    expect(roster.data.slots[1]).toBeNull();
    expect([roster.data.slots[0], roster.data.slots[2]].map((s) => JSON.stringify(s))).toEqual(keep);
    // the live one was 丙: it stays; deleting the live one leaves a fresh save with no slot
    expect(save.name).toBe('丙');
    removeSlot(2); expect(roster.cur).toBeNull(); expect(save.name).toBe(''); expect(continueSlot()).toBeNull();
    expect(roster.data.slots[0]!.name).toBe('甲');
  });
  it(`6 slots (data): when all are taken there is no empty one`, () => {
    expect(slotCount()).toBe(W.D.hero.slots); expect(slotCount()).toBe(6);
    for (let i = 0; i < slotCount(); i++) { expect(firstEmpty()).toBe(i); make(i, { name: String(i) }); }
    expect(firstEmpty()).toBe(-1);
    removeSlot(3); expect(firstEmpty()).toBe(3);
  });
  it('stored junk reads as an empty roster padded to the slot count', () => {
    expect(readRoster('x')).toEqual(emptyRoster());
    const r = readRoster({ slots: [null, 5, oldSave()], at: [0, 'a', 7], last: 99, mute: 1 });
    expect(r.slots.length).toBe(6); expect(r.slots[1]).toBeNull(); expect(r.slots[2]!.name).toBe('阿星'); expect(r.at[1]).toBe(0); expect(r.at[2]).toBe(7); expect(r.last).toBeNull(); expect(r.mute).toBe(false);
  });
  it('storeCurrent with no character picked only keeps the mute setting', () => {
    save.mute = true; storeCurrent(5); expect(roster.data.mute).toBe(true); expect(roster.data.slots.every((s) => s === null)).toBe(true);
  });
  it('上次 moves only when the save changed', () => {
    make(0, { name: '甲' }); save.gold++; storeCurrent(1000); const t0 = roster.data.at[0];
    storeCurrent(2000); expect(roster.data.at[0]).toBe(1000);
    save.gold++; storeCurrent(3000); expect(roster.data.at[0]).toBe(3000); expect(t0).toBe(1000);
  });
  it('a started game with no slot (debug jumps) takes the first empty slot', () => {
    make(0, { name: '甲' }); useSlot(null); Object.assign(save, { started: true, name: '乙' }); storeCurrent(5);
    expect(roster.cur).toBe(1); expect(roster.data.slots[1]!.name).toBe('乙'); expect(roster.data.slots[0]!.name).toBe('甲');
  });
});

describe('card lines (docs/STORY.md M3·选择角色)', () => {
  it('class and branch (and the level, BACKLOG 61: an old save\'s from its first clears), progress, last played', () => {
    const at = new Date(2026, 11, 1, 9, 5).getTime();
    expect(stamp(at)).toBe('12-01 09:05');
    expect(cardLines({ ...newSave(), started: true }, at)).toEqual({ name: '诺瓦', cls: '剑士 · Lv 1', progress: '第一章 · 打通 0/5 座', played: '上次：12-01 09:05' });
    expect(cardLines({ ...oldSave(), lv: 14 }, at)).toMatchObject({ name: '阿星', cls: '剑士 · 灵阵师 · Lv 14', progress: '第一章 · 打通 3/5 座' });
    // a save from before BACKLOG 61 has no level: the card shows the one it will load with (from its first clears)
    const { lv: _lv, exp: _exp, ...pre } = oldSave();
    expect(cardLines(pre as Save, at).cls).toBe('剑士 · 灵阵师 · Lv 13');
    expect(cardLines({ ...pre, branch: 'blood', cleared: 5, finished: true } as Save, at)).toMatchObject({ cls: '剑士 · 血刃 · Lv 20', progress: '第二章 · 打通 0/5 座' }); // 王道关, 星塔, 审判庭地牢, 星阶, 观星台 in the data (BACKLOG 107, 109, 111, 118, 119)
  });
});
