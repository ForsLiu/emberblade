// BACKLOG 169 (SPEC M6 10., 验收 “终章的装备和随机池”; docs/CLASS.md 终章里的神器和史诗): 神器 and 史诗 grow with the hero from Lv40,
// the line for a skill not on the bar, 探底's second elite and grade tables, the 10th floor's chest, 天洞 in the well.
import fs from 'node:fs';
import { createHash } from 'node:crypto';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, dataIssues, type Equip } from '../../src/logic/data';
import { W, game, hooks, newSave, save } from '../../src/logic/state';
import { gearLv, heroStats, itemStats, syncHero } from '../../src/logic/heroStats';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { botPicks } from '../../src/logic/botGear';
import { breakYield, sellPrice } from '../../src/logic/shop';
import { canWear, compareWear } from '../../src/logic/bag';
import { gearInfo } from '../../src/logic/gearInfo';
import { placeNew } from '../../src/logic/skillbar';
import { setBranch } from '../../src/logic/branch';
import { fill, TXT } from '../../src/logic/text';
import { moreElites, wellFloor, wellLevel, wellPool } from '../../src/logic/wellGen';
import { chestMats, chestNow } from '../../src/logic/abyss';
import { propHit } from '../../src/logic/props';
import { hitTarget } from '../../src/logic/combat';
import { rooms } from '../../src/logic/rooms';
import { skipToWave, startWell, tick } from '../../src/logic/flow';
import { wellStats } from '../../src/logic/wellEnd';
import { setBot } from '../../src/logic/bot';

const D = DEFAULT_DATA, E = D.equipment as Equip[], M6 = fs.readFileSync('docs/STORY.md', 'utf8').split('## M6 用的文案')[1].split('\n## ')[0];
const CH3 = JSON.parse(fs.readFileSync('tests/fixtures/ch3start.json', 'utf8')) as Record<string, unknown>;
const id = (n: string): number => { const i = E.findIndex((q) => q.name === n); expect(i, n).toBeGreaterThanOrEqual(0); return i; };
const entry = (i: number, lv = 0): (typeof save.bag)[number] => ({ id: i, lv, fails: 0, new: false, lock: false });

beforeEach(() => {
  W.D = clone(D); hooks.writeSave = () => {}; hooks.showResult = () => {}; setBot(false); fixSeed(169);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(CH3), { over: true, cleared: 11 }); fixSave();
  Object.assign(game, { god: false, dojo: null, train: null, well: null, diff: 'normal' });
});
afterEach(() => { fixSeed(null); game.well = null; game.mode = 'title'; });

describe('神器 and 史诗 grow with the hero', () => {
  const high = E.filter((q) => q.tier >= 3), low = E.filter((q) => q.tier < 3);
  it('their own level at Lv39; the hero\'s step at 40, 45, 50; 稀有 and lower never', () => {
    expect(high.length).toBeGreaterThan(50);
    for (const q of high) {
      expect([1, 39].map((l) => gearLv(q, l)), q.name).toEqual([q.lv, q.lv]);
      expect([40, 44, 45, 49, 50].map((l) => gearLv(q, l)), q.name).toEqual([40, 40, 45, 45, 50]);
    }
    for (const q of low) for (const l of [39, 40, 45, 50]) expect(gearLv(q, l), q.name).toBe(q.lv);
    expect(gearLv({ ...high[0], lv: 50 }, 40)).toBe(50); // its own level when that is higher
    const bad = clone(D); bad.growth.grow.max = 30; expect(dataIssues(bad).length).toBeGreaterThan(0);
  });

  it('only the slot\'s formula grows: the fixed affix, the price, the materials and the level it needs stay', () => {
    for (const q of high) {
      const { affix, ...bare } = q, at45 = itemStats(q, 45) as Record<string, number>, plain = itemStats({ ...bare, lv: 45 }, 39) as Record<string, number>;
      for (const k of new Set([...Object.keys(at45), ...Object.keys(plain)])) expect(at45[k] ?? 0, `${q.name} ${k}`).toBeCloseTo((plain[k] ?? 0) + ((affix as Record<string, number> | undefined)?.[k] ?? 0), 2);
    }
    save.bag.push(entry(id('流星雨'))); const i = save.bag.length - 1, price = (): unknown[] => [sellPrice(i), breakYield(i), W.D.equipment[save.bag[i].id].lv];
    save.lv = 39; const was = price(); save.lv = 50; expect(price()).toEqual(was);
  });

  it('the fight, the panel\'s comparison and the stats all read it: 流星雨 worn at Lv45 is worth a Lv45 史诗', () => {
    const w = id('流星雨'), q = E[w], of = (lv: number): number => heroStats({ lv, cls: 'swordsman', branch: 'blood', gear: [{ id: w, lv: 0 }] }).patk;
    const [a, b] = D.growth.slots.weapon!.patk!;
    expect(of(39)).toBe(Math.round((a + b * q.lv) * D.growth.grades[4]) + (q.affix?.patk ?? 0)); expect(of(45)).toBe(Math.round((a + b * 45) * D.growth.grades[4]) + (q.affix?.patk ?? 0));
    save.lv = 45; save.bag.push(entry(w, save.bag[save.worn.weapon].lv)); const i = save.bag.length - 1, before = heroStats().patk, d = compareWear(i).patk ?? 0;
    save.worn.weapon = i; syncHero(); expect(heroStats().patk - before).toBeCloseTo(d, 6);
  });

  it('the bots weigh a grown piece by the level it counts as', () => {
    const old = E.findIndex((q) => q.slot === 'top' && q.set === 'nightwatch'), rare = E.findIndex((q) => q.slot === 'top' && q.tier === 2 && q.lv === 40);
    expect(E[old].tier).toBe(3); save.bag = [entry(0), entry(old), entry(rare)]; save.worn = { ...newSave().worn, weapon: 0 }; // one piece of a set: weighed like any other
    save.lv = 45; expect(botPicks().top).toBe(1); W.D.growth.grow.from = 99; expect(botPicks().top).toBe(2);
  });

  it('能穿 goes by it too: not for a weaker 普通 of a higher item level, but for an old 神器 that is stronger now', () => {
    const ash = E.findIndex((q) => q.set === 'ash' && q.slot === 'top'), of = (lv: number, tier: number): number => E.findIndex((q) => q.slot === 'top' && q.lv === lv && q.tier === tier);
    const on = (worn: number, inBag: number, lv: number): boolean => { save.lv = lv; save.bag = [entry(0), entry(worn), entry(inBag)]; save.worn = { ...newSave().worn, weapon: 0, top: 1 }; return canWear(2); };
    expect([on(ash, of(40, 0), 45), on(of(45, 2), ash, 45)]).toEqual([false, true]);
    expect([on(ash, of(35, 0), 39), on(of(35, 2), ash, 39)]).toEqual([true, false]); // as before under Lv40
  });
  it('words: STORY.md\'s, filled', () => {
    expect(M6).toContain(TXT.gear.grown); expect(M6).toContain(TXT.gear.offBar); expect(fill(TXT.gear.grown, { 等级: 45 })).toBe('（照 Lv 45 算）');
  });
});

describe('{技能名}：不在技能栏', () => {
  const line = (q: Equip): string[] => gearInfo(q).lines.map((l) => l.text).filter((t) => t.includes('不在技能栏'));
  it('雷鸣 in 灵阵师\'s hands: there until 拔刀术 is on the bar', () => {
    setBranch('rune'); save.bar = save.bar.map((k) => (k === 'draw' ? null : k)) as typeof save.bar; const q = E[id('雷鸣')];
    expect(line(q)).toEqual(['拔刀术：不在技能栏']);
    const i = save.bar.findIndex((k) => !k); if (i < 0) save.bar[save.bar.length - 1] = 'draw'; else placeNew('draw');
    expect(save.bar).toContain('draw'); expect(line(q)).toEqual([]);
  });
  it('all thirty-four 史诗, nothing on the bar: the twenty that hang on a skill say so, the others do not; any one of its skills is enough', () => {
    const want: Record<string, string[]> = { thunder: ['draw'], hungryWolf: ['drain'], requiemBlade: ['iceCircle', 'fireCircle', 'plagueCircle'], sleepless: ['deathKnight', 'possess'], thousand: ['arc', 'slash', 'rift', 'draw'], swordCase: ['swap'], meteorRain: [], orbit: [], flaw: [], bloodDrinker: [], fireTrail: ['flamer'], pentThunder: ['bigShot', 'starCannon'], queenBee: ['windup', 'turret', 'bees', 'ironGuard'], clockHeart: ['rally'], sixShot: [], comeBack: [], threePhase: [], rod: [], chorusOrb: [], guideLamp: [], hourglass: ['turnBack'], seashell: [], shadowFang: [], darkAlley: ['shadowKill'], scorpion: [], medicineJar: ['detonate'], starChaser: ['fullDraw'], castNet: ['beartrap'], daybreak: ['pray'], matinBell: ['guard'], condemn: [], emptyBox: ['avatar'], dragonTooth: ['shape'], kindling: ['dragonBreath', 'dragonRush', 'dragonMight'] };
    expect(Object.keys(want).sort()).toEqual(Object.keys(D.epics).sort());
    for (const [fx, ks] of Object.entries(want)) {
      const q = E.find((x) => x.fx === fx)!; save.cls = q.cls!; setBranch(q.branch ?? 'blood'); const bar = (k?: string): void => { save.bar = Array.from({ length: 14 }, (_, i) => (i ? null : k ?? null)) as typeof save.bar; };
      bar(); expect(line(q), fx).toEqual(ks.length ? [`${(D.skills as Record<string, { name: string }>)[ks[0]].name}：不在技能栏`] : []);
      for (const k of ks) { bar(k); expect(line(q), `${fx} ${k}`).toEqual([]); }
    }
  });
  it('a skill not learned yet is not named: there is nothing to put back', () => {
    const night = E.find((q) => q.set === 'nightwatch')!; save.bar = Array.from({ length: 14 }, () => null) as typeof save.bar;
    expect(line(night)).toHaveLength(1); save.cleared = 0; expect(line(night)).toEqual([]);
  });
  it('a set by its own skill; 千刃 by any one of its four; none for a 史诗 that hangs on no skill, another branch\'s piece, or a 稀有', () => {
    setBranch('saint'); const night = E.find((q) => q.set === 'nightwatch')!, name = D.skills.meteor.name;
    const bar = (...ks: string[]): void => { save.bar = Array.from({ length: 14 }, (_, i) => ks[i] ?? null) as typeof save.bar; };
    bar('rise', 'arc'); expect(line(night)).toEqual([`${name}：不在技能栏`]);
    expect(line(E.find((q) => q.fx === 'thousand')!)).toEqual([]);
    bar('meteor'); expect(line(night)).toEqual([]); expect(line(E.find((q) => q.fx === 'thousand')!)).toHaveLength(1);
    expect(line(E.find((q) => q.fx === 'orbit')!)).toEqual([]); expect(line(E.find((q) => q.set === 'bloodOath')!)).toEqual([]); expect(line(E.find((q) => q.tier === 2)!)).toEqual([]);
  });
});

describe('探底 and 捞星', () => {
  const pool = (): ReturnType<typeof wellPool> => wellPool({ cleared: 11 }, D), elites = (mode: 'dig' | 'abyss', s: number, d: number): number => wellFloor(mode, s, d, { pool: pool(), lv: 42 }, D).rooms[2].waves[0].filter(([k]) => (D.monsters as Record<string, { elite?: boolean }>)[k]?.elite).reduce((a, [, n]) => a + n, 0);
  it('the second elite: 探底 a quarter more each floor from the 6th, always by the 10th; 捞星 always from the 6th', () => {
    expect([1, 5, 6, 7, 8, 9, 10, 40].map((d) => moreElites('abyss', d, D))).toEqual([0, 0, 0.25, 0.5, 0.75, 1, 1, 1]);
    expect([5, 6, 7].map((d) => moreElites('dig', d, D))).toEqual([0, 1, 1]); expect(moreElites('rogue', 5, D)).toBe(0);
    const share = (d: number): number => { let n = 0; for (let s = 1; s <= 600; s++) n += elites('abyss', s, d) - 1; return n / 600; };
    expect(share(5)).toBe(0); expect(Math.abs(share(7) - 0.5)).toBeLessThan(0.07); expect(Math.abs(share(8) - 0.75)).toBeLessThan(0.07); expect(share(10)).toBe(1);
    for (let s = 1; s <= 20; s++) { expect(elites('abyss', s, 7)).toBe(elites('abyss', s, 7)); expect(elites('dig', s, 7)).toBe(2); }
  });
  it('捞星\'s floors, and 探底\'s up to the 6th, are put together as before (a digest taken from the code before this change)', () => {
    const then = clone(D); then.bosses.cyrus.hp = 11000; then.well.deep.grow.atk = 0.1; // (赛勒斯's HP as it was then, 170: a floor carries its boss's numbers)
    const p = wellPool({ cleared: 10 }, then), digest = (mode: 'dig' | 'abyss', to: number): string => { const h = createHash('sha1'); for (let s = 1; s <= 40; s++) for (let d = 1; d <= to; d++) h.update(JSON.stringify(wellFloor(mode, s, d, { pool: p, lv: 42 }, then))); return h.digest('hex'); };
    expect([digest('dig', 12), digest('abyss', 6)]).toEqual(['a9d493492b3f537e10b587c8056d2e7002422a32', '57cd11884e9c948dd6611c6f50b9d3181ce36e0d']);
  });
  it('探底\'s grades from the 8th floor are 捞星\'s `dig` row', () => {
    expect([1, 3, 4, 7, 8, 30].map((d) => wellLevel('abyss', d, 0, D).drops)).toEqual(['adventure', 'adventure', 'king', 'king', 'dig', 'dig']);
  });
  it('the chest of every 10th floor gives a 星砂 too, into the store and the result', () => {
    expect([5, 10, 15, 20].map((d) => chestMats(d).map((m) => [m.grade, m.n]))).toEqual([[[3, 2]], [[3, 2], [4, 1]], [[3, 2]], [[3, 2], [4, 1]]]);
    startWell('abyss', 3, 10, true); game.room = rooms().length - 1; game.wave = -1; skipToWave(99);
    const was = [...save.mats]; for (const c of [1, 2, 3]) propHit(chestNow()!, c);
    expect(save.mats.map((n, g) => n - was[g])).toEqual([0, 0, 0, 2, 1]); expect(wellStats().at(-1)!.mats).toBe(3);
  });
});

describe('天洞 in the well once first-cleared', () => {
  it('its two rooms, 墨影 and 你的影子 are in the pool; not before', () => {
    const at = (n: number): ReturnType<typeof wellPool> => wellPool({ cleared: n }, D), hole = D.dungeons.length - 1;
    expect(at(11).rooms.filter((r) => r.dg === hole)).toHaveLength(2); expect(at(11).mobs).toContain('inkshade'); expect(at(11).bosses.map((b) => b.id)).toContain('shadow');
    expect(at(10).rooms.some((r) => r.dg === hole)).toBe(false); expect(at(10).mobs).not.toContain('inkshade'); expect(at(10).bosses.map((b) => b.id)).not.toContain('shadow');
  });
  it('a bot fights through a floor of its rooms and 墨影, and the floor is counted', () => {
    const p = wellPool(save, D), hole = D.dungeons.length - 1; let seed = 1; while (!wellFloor('abyss', seed, 1, { pool: p, lv: save.lv }, D).rooms.slice(0, 2).some((r) => r.dg === hole)) seed++;
    startWell('abyss', seed, 1); game.god = true; setBot(true, 'walk'); let ink = 0;
    for (let i = 0; i < 400 / STEP && game.well!.d === 1 && game.mode === 'play'; i++) { tick(STEP); ink = Math.max(ink, W.ents.filter((e) => e.kind === 'inkshade').length); }
    setBot(false, 'fast'); expect([game.mode, game.well!.d, ink > 0]).toEqual(['play', 2, true]); expect(wellStats()[0]).toMatchObject({ d: 1 }); expect(wellStats()[0].time).toBeGreaterThan(5);
  });
  it('your star shade on 探底\'s 3rd floor: no lamps, no last blow; beaten it shatters, the floor is done and counted', () => {
    const p = wellPool(save, D); let seed = 1; while (wellFloor('abyss', seed, 3, { pool: p, lv: save.lv }, D).rooms[2].boss?.id !== 'shadow') seed++;
    startWell('abyss', seed, 3); game.god = true; game.room = 1; game.wave = -1; skipToWave(99);
    const run = (s: number, until: () => boolean): void => { for (let i = 0; i < s / STEP && !until(); i++) tick(STEP); };
    Object.assign(W.hero!, { x: 9999 }); run(5, () => game.room === 2 && !!game.boss); expect(game.boss!.bid).toBe('shadow');
    const b = game.boss!; run(5, () => b.state !== 'spawn'); expect(b.hp).toBe(game.well!.floor.rooms[2].boss!.hp); expect(b.tide?.lamps ?? []).toEqual([]);
    Object.assign(b, { hp: 1, state: 'idle' }); hitTarget(W.hero!, b, { mult: 1 }, b.x - 20);
    run(6, () => game.cleared); expect([game.cleared, game.choice, save.endings]).toEqual([true, null, []]);
    expect(save.well.best).toBeGreaterThanOrEqual(3); expect(wellStats().at(-1)!.d).toBe(3);
  });
});
