// BACKLOG 141 (SPEC M5.5 1a): the HUD's gear row and the name tag over the hero.
// - Each cell's count, lit counts and dimming are the equipment info's set block (same functions), for all ten sets.
// - A set with only 1 piece worn is not drawn; another branch's own or a piece above the hero's level dims the cell.
// - Tags: once per source per view.fxTag.gap s, two sources each their own, again after the gap; they fade out.
// - Only what stats().gear records lights a cell: a 2-piece cooldown cut does not.
// - Narrow views (portrait) drop the names.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SET_TIERS, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { heroWeapon } from '../../src/logic/saint';
import { setBranch } from '../../src/logic/branch';
import { gearInfo } from '../../src/logic/gearInfo';
import { cellLabel, cellFlash, gearCells, gearHudNow, gearTags, gearWentOff, resetGearHud } from '../../src/logic/gearHud';
import { recordEpicFx, recordGear, recordSetFx, runStats } from '../../src/logic/stats';
import { fill, TXT } from '../../src/logic/text';

const SETS = DEFAULT_DATA.sets;
const piecesOf = (set: string): number[] => DEFAULT_DATA.equipment.map((q, i) => (q.set === set ? i : -1)).filter((i) => i >= 0);
function wear(ids: number[]): void {
  for (const i of ids) { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[i].slot] = save.bag.length - 1; }
}
function fresh(b: BranchId | null = 'saint', lv = 40): void {
  endDojo();
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, cleared: 8, lv });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.buf = null;
  hooks.writeSave = () => {};
  fixSeed(141); startDojo('town', true); setBranch(b);
  W.ents = []; W.nums = []; W.projs = [];
  setHeroLv(lv); setHeroSw({ learnAll: true });
  resetGearHud();
}
afterEach(() => { fixSeed(null); endDojo(); });

describe('cells: the equipment info set block, same functions', () => {
  for (const [id, s] of Object.entries(SETS)) {
    for (const k of [2, SET_TIERS[s.kind].at(-1)!]) {
      it(`${s.name} × ${k}`, () => {
        fresh(s.branch ?? 'saint');
        const ids = piecesOf(id).slice(0, k); expect(ids.length).toBe(k); wear(ids);
        const cells = gearCells().filter((c) => c.id === id); expect(cells.length).toBe(1);
        const c = cells[0], info = gearInfo(W.D.equipment[ids[0]]);
        // the set block's head carries the count, then one line per piece count, lit or not
        expect(info.lines[0].text).toBe(fill(TXT.gear.setHead, { 套装名: s.name, 件数: c.n, 总件数: c.total }));
        expect(c.tiers).toEqual([...SET_TIERS[s.kind]]);
        expect(c.lit).toEqual(c.tiers.filter((_, i) => info.lines[1 + i].on));
        expect(c.n).toBe(k); expect(c.dim).toBe(false); expect(c.kind).toBe(s.kind);
        expect(cellLabel(c, false)).toBe(fill(TXT.gear.hudSet, { 套装名: s.name, 件数: k, 总件数: c.total }));
      });
    }
  }
  it('armor set, accessory set, 史诗 from left to right; at most three', () => {
    fresh('saint');
    const epic = DEFAULT_DATA.equipment.findIndex((q) => q.tier === 4 && q.slot === 'weapon' && q.branch === 'saint');
    wear([...piecesOf('whiteCrown'), epic, ...piecesOf('academy')]);
    expect(gearCells().map((c) => c.kind)).toEqual(['armor', 'acc', 'epic']);
    expect(gearHudNow().map((c) => c.id)).toEqual(['academy', 'whiteCrown', 'epic']);
    const e = gearCells()[2]; expect(e.dim).toBe(false);
    expect(cellLabel(e, false)).toBe(fill(TXT.gear.hudEpic, { 装备名: W.D.equipment[epic].name }));
  });
});

describe('what is drawn and dimmed', () => {
  it('a set with only 1 piece worn is not drawn', () => {
    fresh('saint'); wear(piecesOf('nightwatch').slice(0, 1)); wear(piecesOf('whiteCrown').slice(0, 1));
    expect(gearCells()).toEqual([]);
  });
  it("another branch's own pieces: the cell dims, nothing lit", () => {
    fresh('blood'); wear(piecesOf('academy'));
    const c = gearCells()[0]; expect(c.id).toBe('academy'); expect(c.dim).toBe(true); expect(c.lit).toEqual([]); expect(c.n).toBe(0);
    expect(gearInfo(W.D.equipment[piecesOf('academy')[0]]).lines[0].text).toContain('（0/5）');
  });
  it("pieces above the hero's level dim; a 史诗 of another branch dims", () => {
    fresh('saint', 30); wear(piecesOf('academy'));
    expect(gearCells()[0].dim).toBe(true);
    fresh('blood');
    wear([DEFAULT_DATA.equipment.findIndex((q) => q.tier === 4 && q.slot === 'weapon' && q.branch === 'saint')]);
    const e = gearCells().find((c) => c.kind === 'epic')!; expect(e.dim).toBe(true);
  });
});

describe('going off: the flash and the name tag', () => {
  const gap = DEFAULT_DATA.view.fxTag.gap, life = DEFAULT_DATA.view.fxTag.life, flash = DEFAULT_DATA.view.chipFlash;
  beforeEach(() => { fresh('saint'); wear(piecesOf('academy')); wear(piecesOf('whiteCrown')); });
  it('stats().gear records it and the cell lights for view.chipFlash s', () => {
    game.atime = 10; recordSetFx('academy', 5);
    expect(runStats().gear['剑术院（5 件）']?.n).toBe(1);
    const c = () => gearCells().find((x) => x.id === 'academy')!;
    expect(c().at).toBe(10); expect(cellFlash(c())).toBe(1);
    game.atime = 10 + flash / 2; expect(cellFlash(c())).toBeCloseTo(0.5);
    game.atime = 10 + flash + 0.01; expect(cellFlash(c())).toBe(0);
    expect(gearHudNow().find((x) => x.id === 'whiteCrown')!.at).toBeNull();
  });
  it('one tag per source per gap; another source its own; again after the gap', () => {
    game.atime = 5; recordSetFx('academy', 5);
    expect(gearTags().map((t) => t.text)).toEqual([fill(TXT.gear.tagSet, { 套装名: '剑术院', 件数: 5 })]);
    game.atime = 5 + gap - 0.1; recordSetFx('academy', 5); recordGear('剑术院', 100);
    expect(gearTags().length).toBe(0); // the first faded (life < gap) and no new one came
    game.atime = 5.2; resetGearHud(); recordSetFx('academy', 5); game.atime = 5.4; recordSetFx('academy', 5); recordSetFx('whiteCrown', 3);
    expect(gearTags().map((t) => t.text)).toEqual([fill(TXT.gear.tagSet, { 套装名: '剑术院', 件数: 5 }), fill(TXT.gear.tagSet, { 套装名: '白冠', 件数: 3 })]);
    game.atime = 5.2 + gap + 0.01; recordSetFx('academy', 5);
    expect(gearTags().map((t) => t.text)).toEqual([fill(TXT.gear.tagSet, { 套装名: '剑术院', 件数: 5 })]);
  });
  it('tags fade after view.fxTag.life s; a 史诗 tag carries a star', () => {
    game.atime = 1; recordEpicFx('千刃');
    expect(gearTags()[0]).toMatchObject({ text: fill(TXT.gear.tagEpic, { 装备名: '千刃' }), star: true });
    game.atime = 1 + life + 0.01; expect(gearTags()).toEqual([]);
  });
  it('a cell flashes at most once per view.chipGap s (going off still counted each time)', () => {
    const cg = DEFAULT_DATA.view.chipGap, c = () => gearCells().find((x) => x.id === 'academy')!;
    game.atime = 20; recordSetFx('academy', 5); game.atime = 20 + cg / 2; recordSetFx('academy', 5);
    expect(c().at).toBe(20 + cg / 2); expect(c().flashAt).toBe(20); expect(runStats().gear['剑术院（5 件）'].n).toBe(2);
    game.atime = 20 + cg + 0.01; recordSetFx('academy', 5); expect(c().flashAt).toBe(20 + cg + 0.01);
  });
  it('at most view.fxTag.max tags up at once: the newest pushes the oldest out', () => {
    const max = DEFAULT_DATA.view.fxTag.max;
    game.atime = 30; recordSetFx('academy', 5); recordSetFx('whiteCrown', 3); recordEpicFx('千刃');
    expect(gearTags().length).toBe(Math.min(3, max)); expect(gearTags().at(-1)!.star).toBe(true);
  });
  it('a name not of a set or a 史诗 lights nothing', () => {
    game.atime = 1; gearWentOff('atk1'); expect(gearTags()).toEqual([]);
  });
});

describe('conveniences are not going off', () => {
  it('巡夜者 2 件 (cooldown cut) through a whole 坠星斩: no cell lit, no tag', () => {
    fresh('saint'); wear(piecesOf('nightwatch').slice(0, 3));
    const h = W.hero!; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5; h.cds.meteor = 0;
    press('meteor'); for (let i = 0; i < 240; i++) tick(STEP);
    expect(runStats().moves.meteor?.uses).toBeGreaterThan(0);
    expect(gearHudNow()[0]).toMatchObject({ id: 'nightwatch', at: null }); expect(gearTags()).toEqual([]);
  });
  // every other set whose first tiers only cut a cooldown or charge, or widen a skill's reach (data/sets.json; BACKLOG 159)
  for (const [id, k] of [['nightwatch', 3], ['ash', 3], ['brass', 3], ['dawn', 3], ['bloodOath', 2], ['academy', 2], ['whiteCrown', 2]] as const) it(`${SETS[id].name} × ${k} through one ${SETS[id].skill}`, () => {
    fresh(SETS[id].branch ?? 'saint'); wear(piecesOf(id).slice(0, k)); const sk = SETS[id].skill as SkillKey;
    const h = W.hero!; h.hp = h.maxHp = 1e6; h.mp = h.maxMp = 1e5; h.cds[sk] = 0;
    const m = makeMon('skeleton', h.x + 40, h.y); m.hp = m.maxHp = 1e9; m.inv = 0; go(m, 'idle'); m.cd = 99; W.ents.push(m);
    if (sk === 'draw') inp.held.draw = true;
    press(sk); if (sk === 'swap') { for (let i = 0; i < 60 && !swapOpen(); i++) tick(STEP); pickWeapon('tachi'); tick(STEP); expect(heroWeapon()).toBe('tachi'); } // 2 件: no cooldown of its own
    for (let i = 0; i < 60; i++) tick(STEP);
    inp.held.draw = false; for (let i = 0; i < 180; i++) tick(STEP);
    if (sk !== 'swap') expect(h.cds[sk] > 0 || (runStats().moves[sk]?.uses ?? 0) > 0, 'the skill went off').toBe(true);
    expect(gearHudNow()[0]).toMatchObject({ id, at: null }); expect(gearTags()).toEqual([]);
  });
});

describe('dots', () => {
  it('only 灰烬 (a stone-grey mark) gets the dark gold empty dots', () => {
    expect(DEFAULT_DATA.view.goldDots).toEqual(['ash']);
    for (const id of DEFAULT_DATA.view.goldDots) expect(SETS[id]).toBeDefined();
  });
});

describe('narrow views', () => {
  it('drop the names: count only for a set, nothing for a 史诗', () => {
    fresh('saint');
    const epic = DEFAULT_DATA.equipment.findIndex((q) => q.tier === 4 && q.slot === 'weapon' && q.branch === 'saint');
    wear([...piecesOf('academy').slice(0, 3), epic]);
    const [s, e] = gearCells();
    expect(cellLabel(s, true)).toBe('3/5'); expect(cellLabel(e, true)).toBe('');
    expect(cellLabel(s, false)).toContain('剑术院');
  });
});
