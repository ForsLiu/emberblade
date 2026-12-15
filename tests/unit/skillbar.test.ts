// BACKLOG 83 (SPEC M3.6 1.): skills by id on a 14-slot skill bar. 整理 lays out a new character, an old save and every
// 转职; a new skill goes into the first empty slot (a full bar keeps it in the skill page); the 14 keys press their slots,
// an empty slot or a skill off the bar does nothing, and the bots only press what is on the bar; stats count by id.
import { chargeNow } from '../../src/logic/draw';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, inert } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, dataIssues, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, type Save } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { dojoStats } from '../../src/logic/dojoStats';
import { fixSave } from '../../src/logic/gear';
import { runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import { BAR_N, barNow, dropSkill, keyAction, tidyLayout } from '../../src/logic/skillbar';
import { emptyRoster, newInSlot, roster, useSlot } from '../../src/logic/roster';
import { writeSaveToStorage } from '../../src/ui/persist';
import type { Mon } from '../../src/logic/types';

const B = DEFAULT_DATA.skillbar;
const nulls = (n: number): null[] => Array(n).fill(null);

function fresh(o: Partial<Save> = {}): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { lv: 20 }, o); fixSave();
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: o.cleared ?? 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(83); resetRun();
}
/** Presses key code `code` the way ui/controls.ts does, with full MP and no cooldowns; returns the move one step later. */
function key(code: string): string | null {
  const h = W.hero!; h.mp = h.maxMp; for (const k in h.cds) h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null;
  const a = keyAction(code); if (a) press(a); tick(STEP); return h.mkey ?? chargeNow()?.k ?? null; // 拔刀术 charges first (BACKLOG 87)
}
function beatBoss(): void {
  skipToRoom(rooms().length - 1);
  const b = game.boss!;
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  W.hero!.x = b.x - 40; W.hero!.y = b.y; W.hero!.inv = 99;
  const fin = (m: Mon): void => { for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP); m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x); };
  fin(b); for (const m of W.ents) if (!m.dead && !inert(m.kind)) fin(m);
  // until the core sinks in (the card is up then)
  for (let i = 0; i < 60 * 12 && !game.learned; i++) tick(STEP);
}

beforeEach(() => fresh());
afterEach(() => { endDojo(); fixSeed(null); setBot(false); });

describe('data/skillbar.json', () => {
  it('14 slots, every key code once, the rows and pages cover the 14 slots, `order` names every skill once', () => {
    expect(B.keys).toHaveLength(BAR_N); expect(B.labels).toHaveLength(BAR_N);
    const codes = B.keys.flat(); expect(new Set(codes).size).toBe(codes.length);
    expect(B.keys[12]).toEqual(['ControlLeft', 'ControlRight']); expect(B.keys[13]).toEqual(['AltLeft']); // AltRight is AltGr on many keyboards
    expect(B.labels).toEqual(['A', 'S', 'D', 'F', 'G', 'H', 'Q', 'W', 'E', 'R', 'T', 'Y', 'Ctrl', 'Alt']);
    for (const g of [B.rows, B.pages]) expect(g.flat().sort((a, b) => a - b)).toEqual([...Array(BAR_N).keys()]);
    expect([...B.order].sort()).toEqual(Object.keys(DEFAULT_DATA.skills).sort());
    expect(new Set(B.order).size).toBe(B.order.length);
  });

  it('a missing, unknown or doubled skill in `order` is reported', () => {
    const d = clone(DEFAULT_DATA); d.skillbar.order = [...d.skillbar.order.slice(1), 'kick', 'arc'];
    const s = dataIssues(d).join('\n');
    expect(s).toContain('少了技能 "rise"'); expect(s).toContain('"kick" 不存在'); expect(s).toContain('"arc" 写了两次');
  });
});

describe('整理', () => {
  it('a new character: A 挑天斩, S 弧光斩, the rest empty', () => {
    fresh({ lv: 1 });
    expect(save.bar).toEqual(['rise', 'arc', ...nulls(12)]);
  });

  it('old M3.5 saves: a 血刃 Lv13 with three first clears, and one with five and no branch', () => {
    const old = (o: Partial<Save>): void => { Object.assign(save, newSave(), o); delete (save as Partial<Save>).bar; fixSave(); };
    old({ branch: 'blood', cleared: 3, lv: 13 });
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'frenzy', ...nulls(7)]); // 夺血 from 灰烬林's star core (BACKLOG 88)
    old({ branch: null, cleared: 5, lv: 20 });
    expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'iceCircle', 'fireCircle', 'draw', 'slash', ...nulls(4)]); // before 转职: the basic ones the levels and star cores taught (BACKLOG 85–88)
    expect(save.fresh).toEqual([]);
    // a save from before BACKLOG 85 (a bar, no `fresh`): its layout stays, what the levels taught goes into the empty slots
    Object.assign(save, newSave(), { branch: null, cleared: 2, lv: 7, bar: ['arc', null, 'rise', ...nulls(10), 'spin'] }); delete (save as Partial<Save>).fresh; fixSave();
    expect(save.bar).toEqual(['arc', 'meteor', 'rise', 'cleave', 'iceCircle', ...nulls(8), 'spin']); expect(save.fresh).toEqual([]);
    // one with `fresh` keeps its bar as it is (a skill taken off stays off)
    Object.assign(save, newSave(), { branch: null, cleared: 2, lv: 7, bar: ['arc', ...nulls(13)], fresh: ['cleave', 'kick', 'cleave'] }); fixSave();
    expect(save.bar).toEqual(['arc', ...nulls(13)]); expect(save.fresh).toEqual(['cleave']);
    // junk is cleaned, a good bar kept as it is
    Object.assign(save, { bar: ['arc', 'kick', 'arc', ...nulls(11)] }); fixSave();
    expect(save.bar).toEqual(['arc', null, null, ...nulls(11)]);
  });

  it('every 转职 lays the bar out again, the other branch\'s skills come off', () => {
    fresh({ cleared: 2 }); save.bar = [null, null, null, 'arc', 'rise', ...nulls(9)];
    setBranch('rune'); expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'iceCircle', 'possess', ...nulls(8)]); // 莫甘 teaches 降灵 (BACKLOG 91)
    setBranch('saint'); expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'draw', 'swap', ...nulls(8)]); // 凯瑟琳 teaches 换剑 (BACKLOG 92)
  });
});

describe('the 14 keys', () => {
  it('each key presses its slot, both Ctrl keys and the left Alt included; the right Alt does nothing', () => {
    fresh({ branch: 'blood', cleared: 5 });
    const ids: SkillKey[] = ['rise', 'meteor', 'spin', 'arc', 'cleave', 'frenzy'];
    B.keys.forEach((codes, i) => {
      for (const code of codes) {
        const bar = nulls(BAR_N) as (SkillKey | null)[], k = ids[i % ids.length]; bar[i] = k; save.bar = bar;
        expect(key(code), code).toBe(k);
      }
    });
    save.bar = [...nulls(13), 'arc']; expect(key('AltRight')).toBeNull();
  });

  it('裂骨斩 moved to H: H casts it, its old key G does nothing; an empty slot does nothing', () => {
    fresh({ branch: 'blood', cleared: 5 });
    expect(key('KeyG')).toBe('cleave');
    save.bar = ['rise', 'meteor', 'spin', 'arc', null, 'cleave', ...nulls(8)];
    expect(key('KeyH')).toBe('cleave');
    const mp = W.hero!.maxMp; expect(key('KeyG')).toBeNull(); expect(W.hero!.mp).toBe(mp);
    expect(key('KeyQ')).toBeNull();
  });

  it('a skill learned but off the bar cannot be cast, not even by its id', () => {
    fresh({ branch: 'blood', cleared: 5 }); save.bar = ['rise', ...nulls(13)];
    const h = W.hero!; h.mp = h.maxMp; h.state = 'idle'; press('arc'); tick(STEP);
    expect(h.mkey).toBeNull();
  });
});

describe('the skill page (BACKLOG 84)', () => {
  it('dragging into a slot, between slots and out of the bar', () => {
    fresh({ branch: 'blood', cleared: 5 });
    expect(save.bar.slice(0, 7)).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'frenzy']); // 夺血 since BACKLOG 88
    // slot to slot: the two swap; the new key casts it, the old one casts what came there
    expect(dropSkill('cleave', 4, 7)).toBe(true);
    expect(save.bar[7]).toBe('cleave'); expect(save.bar[4]).toBeNull();
    expect(key('KeyW')).toBe('cleave'); expect(key('KeyG')).toBeNull();
    expect(dropSkill('rise', 0, 7)).toBe(true);
    expect(save.bar[0]).toBe('cleave'); expect(save.bar[7]).toBe('rise');
    // out of the bar: that slot is empty and the skill cannot be cast
    expect(dropSkill('rise', 7, null)).toBe(true);
    expect(save.bar.includes('rise')).toBe(false); expect(key('KeyW')).toBeNull();
    // from the list into a slot: the one there goes back to the skill page
    expect(dropSkill('rise', -1, 0)).toBe(true);
    expect(save.bar[0]).toBe('rise'); expect(save.bar.includes('cleave')).toBe(false);
    // from the list, a skill already on the bar moves (swaps) instead of showing twice
    expect(dropSkill('arc', -1, 13)).toBe(true);
    expect(save.bar[13]).toBe('arc'); expect(save.bar[3]).toBeNull(); expect(key('AltLeft')).toBe('arc');
    // from the list dropped outside the slots: nothing
    expect(dropSkill('cleave', -1, null)).toBe(false);
  });
  it('a skill not learned cannot be dragged in (another master\'s); another branch\'s basic one the levels taught can (BACKLOG 85)', () => {
    fresh({ branch: 'blood', cleared: 5 });
    const before = [...save.bar];
    expect(dropSkill('requiem', -1, 12)).toBe(false);
    expect(save.bar).toEqual(before);
    expect(dropSkill('iceCircle', -1, 12)).toBe(true); expect(key('ControlLeft')).toBe('iceCircle');
    save.bar = before;
    expect(save.bar).toEqual(before);
  });
});

describe('the bots only press what is on the bar', () => {
  for (const style of ['fast', 'walk'] as const) it(`${style} bot: 弧光斩 and the branch skills taken off are never cast`, () => {
    fresh({ branch: 'blood', cleared: 5 }); save.bar = ['rise', 'meteor', ...nulls(12)];
    Object.assign(bot, { skillRate: 0.5 }); setBot(true, style);
    for (let i = 0; i < 60 * 40; i++) { tick(STEP); W.hero!.hp = W.hero!.maxHp; }
    const m = runStats().moves;
    expect((m.rise?.uses ?? 0) + (m.meteor?.uses ?? 0)).toBeGreaterThan(0);
    for (const k of ['spin', 'arc', 'cleave', 'bloodRush', 'frenzy']) expect(m[k]?.uses ?? 0, k).toBe(0);
  });
});

describe('learning a skill', () => {
  it('a star core puts the skill in the first empty slot; the card says which key', () => {
    fresh({ cleared: 0 }); save.bar = ['rise', null, 'arc', ...nulls(11)];
    beatBoss();
    expect(game.learned).toBe('meteor'); expect(save.bar.slice(0, 3)).toEqual(['rise', 'meteor', 'arc']);
    expect(game.card?.full).toBe(false);
  });

  it('a full bar keeps the new skill in the skill page and the card says so', () => {
    fresh({ cleared: 0 }); save.bar = ['rise', ...Array(BAR_N - 1).fill('arc')]; // no empty slot left
    beatBoss();
    expect(game.learned).toBe('meteor'); expect(save.bar).not.toContain('meteor'); expect(game.card?.full).toBe(true);
  });
});

describe('stats by skill id', () => {
  it('runStats().moves and the 修炼场 stats count skills by id', () => {
    fresh({ branch: 'saint', cleared: 5 });
    expect(key('KeyA')).toBe('rise'); for (let i = 0; i < 40; i++) tick(STEP);
    expect(Object.keys(runStats().moves)).toContain('rise');
    startDojo('title'); setHeroSw({ learnAll: true });
    expect(barNow()).toEqual(tidyLayout());
    // 拔刀术 (BACKLOG 87): held to a full charge, the dash reaches the post
    inp.held.draw = true; expect(key('KeyH')).toBe('draw'); for (let i = 0; i < 70; i++) tick(STEP); // H: 格挡 takes G after the common four since BACKLOG 112
    inp.held.draw = false; for (let i = 0; i < 40; i++) tick(STEP);
    expect(Object.keys(dojoStats().moves)).toContain('draw');
  });
});

describe('characters', () => {
  let store: Record<string, string> = {};
  beforeEach(() => {
    store = {};
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    roster.data = emptyRoster(); roster.cur = null;
  });
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

  it('each character keeps its own bar; the 修炼场 changes only its copy', () => {
    newInSlot(0); Object.assign(save, { started: true }); save.bar = ['arc', 'rise', ...nulls(12)]; writeSaveToStorage();
    newInSlot(1); Object.assign(save, { started: true, branch: 'blood', cleared: 5, lv: 13 }); setBranch('blood'); writeSaveToStorage();
    useSlot(0); expect(save.bar).toEqual(['arc', 'rise', ...nulls(12)]);
    useSlot(1); expect(save.bar).toEqual(['rise', 'meteor', 'spin', 'arc', 'cleave', 'drain', 'frenzy', ...nulls(7)]); // 夺血 since BACKLOG 88
    const kept = JSON.stringify(save.bar);
    startDojo('title'); save.bar = nulls(BAR_N); endDojo();
    expect(JSON.stringify(save.bar)).toBe(kept);
  });
});
