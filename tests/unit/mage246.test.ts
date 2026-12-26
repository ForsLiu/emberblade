// BACKLOG 246 (SPEC M9 4.): nothing asks "a 枪手, or else a 剑士" any more; a 法杖 gives 魔法攻击 and 智力 as a sword gives 物理攻击 and 力量,
// and the magic side of the damage formula mirrors the physical one term by term; the 魔法师 is an empty shell the 修炼场 can put on.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { CLASS_RULES, classRules, classType } from '../../src/logic/classRules';
import { game, newSave, save, W } from '../../src/logic/state';
import { learnedSkills } from '../../src/logic/absorb';
import { makeMon } from '../../src/logic/combat';
import { heroDot, heroPctCap, heroTerms, keyDmg, directDmg } from '../../src/logic/damage';
import { endDojo, setAttrs, setClass } from '../../src/logic/dojo';
import { fixSave, forgeGain } from '../../src/logic/gear';
import { classStats, heroStats, itemStats } from '../../src/logic/heroStats';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { startDojo, tick } from '../../src/logic/flow';
import { bot, setBot } from '../../src/logic/bot';
import { ADD_KEYS } from '../../src/ui/dojoHero';
import { fill, TXT } from '../../src/logic/text';

const E = DEFAULT_DATA.equipment as Equip[];
const run = (s: number): void => { for (let i = 0; i < s / STEP; i++) tick(STEP); };
/** A sword of E as a 法杖 would be, at the end of the live table. */
const wand = (q: Equip): Equip => ({ ...clone(q), name: q.name + '杖', cls: 'mage' });
function fresh(cls: string): void { endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(cls), { started: true }); fixSave(); }
/** A 魔法师 with a 法杖 as strong as the first sword. */
function mage(): void { fresh('mage'); W.D.equipment.push(wand(E[0])); save.bag = [{ id: W.D.equipment.length - 1, lv: 0, fails: 0, new: false, lock: false }]; save.worn.weapon = 0; }

beforeEach(() => fresh('swordsman'));
afterEach(() => { overrideRandom(null); setBot(false, 'fast'); bot.guard = true; endDojo(); game.mode = 'title'; Object.assign(inp, { ax: 0, ay: 0, buf: null }); });

describe('by class, and told when one is missing', () => {
  it('every class with numbers is in the table; any other throws instead of playing as the 剑士', () => {
    expect(Object.keys(CLASS_RULES)).toEqual(Object.keys(DEFAULT_DATA.growth.cls));
    for (const c of CLASSES.filter((x) => !CLASS_RULES[x.id])) expect(() => classRules(c.id), c.id).toThrow(c.id);
    expect(() => classRules('toString')).toThrow(); expect(() => classStats(10, 'knight', null)).toThrow('knight');
  });
  it('src/ compares no class with a literal and has no "a 枪手, or else"', () => {
    const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : [`${d}/${f.name}`]));
    // the 枪手's own files: what they ask is only whether their own rules are on, and nobody else gets anything instead
    const own = ['src/logic/gunner.ts', 'src/logic/gunBot.ts', 'src/logic/saveVersion.ts', 'src/render/epicGuns.ts', 'src/render/gunFire.ts'];
    for (const f of files('src').filter((x) => !own.includes(x))) {
      const t = fs.readFileSync(f, 'utf8');
      expect(/(?<!typeof )\bcls\s*[!=]==?\s*['"]\w+['"]/.exec(t)?.[0], f).toBeUndefined();
      // hero.ts: what a 枪手 does besides (a stale press let go, no skill off the floor, the shots' light); nothing in its place for anyone else
      expect(t.match(/isGunner\(\)/g)?.length ?? 0, f).toBe(f === 'src/logic/hero.ts' ? 3 : 0);
    }
  });
});

describe('法杖 and the magic side', () => {
  it('a 法杖 gives as much 魔法攻击 and 智力 as a sword of the same level and grade 物理攻击 and 力量', () => {
    const plain = E.filter((q) => q.slot === 'weapon' && q.cls === 'swordsman' && !q.affix); expect(plain.length).toBeGreaterThan(3);
    for (const q of plain) for (const lv of [q.lv, 50]) { const a = itemStats(q, lv), b = itemStats(wand(q), lv); expect([b.matk, b.int, b.patk, b.str], q.name).toEqual([a.patk, a.str, undefined, undefined]); }
    expect(DEFAULT_DATA.growth.slots.staff.matk).toEqual(DEFAULT_DATA.growth.slots.weapon.patk); expect(DEFAULT_DATA.growth.slots.staff.int).toEqual(DEFAULT_DATA.growth.slots.weapon.str);
  });
  it('the same numbers the other way round give the same blow, tick, cap: attack, main stat, crit, defense, break', () => {
    // one hero with 物理 = 魔法; one skill twice, once of each kind
    startDojo('title'); setClass('mage'); const s0 = heroStats(); setAttrs({ patk: 100 - s0.patk, matk: 100 - s0.matk, str: 90 - s0.str, int: 90 - s0.int }); run(STEP);
    const s = heroStats(); expect([s.patk, s.matk, s.str, s.int].map(Math.round)).toEqual([100, 100, 90, 90]);
    Object.assign(W.D.skills, { asPhys: { ...clone(W.D.skills.rise), type: 'phys' }, asMag: { ...clone(W.D.skills.rise), type: 'mag' } });
    const m = makeMon('slime', 300, 220); Object.assign(m, { pdef: 80, mdef: 80 });
    for (const r of [0, 0.999]) { overrideRandom(() => r); expect(heroTerms(m, 2, 'asMag')).toEqual(heroTerms(m, 2, 'asPhys')); }
    const n = (k: string): number => directDmg(heroTerms(m, 2, k)), same = n('asPhys'); expect(same).toBeGreaterThan(50);
    const more = (k: string): number[] => [heroDot(m, 5, k), heroPctCap(k), keyDmg(2, k)], w = more('asPhys'); expect(more('asMag')).toEqual(w);
    // each side goes by its own stat and its own defense only
    m.mdef = 400; expect(n('asPhys')).toBe(same); expect(n('asMag')).toBeLessThan(same); m.mdef = 80;
    setAttrs({ matk: 200 - s0.matk }); run(STEP); expect(n('asPhys')).toBe(same); expect(n('asMag')).toBeGreaterThan(same * 1.9);
    expect(more('asPhys')).toEqual(w); more('asMag').forEach((v, i) => expect(v / w[i], `${i}`).toBeCloseTo(2, 1));
    // 智力 is the magic side's main stat, 力量 the physical one's
    setAttrs({ matk: 100 - s0.matk, int: 340 - s0.int }); run(STEP); const k = (1 + 340 / 250) / (1 + 90 / 250); expect([n('asPhys'), more('asPhys')]).toEqual([same, w]);
    expect(n('asMag') / same).toBeCloseTo(k, 1); more('asMag').forEach((v, i) => expect(v / w[i], `${i}`).toBeCloseTo(k, 1));
  });
  it('a blow that says neither (a set\'s, a 史诗\'s) is what the class deals', () => {
    const t = (): number => heroTerms(makeMon('slime', 300, 220), 1, '流星雨').atk;
    expect([classType(), t()]).toEqual(['phys', heroStats().patk]); fresh('gunner'); expect([classType(), t()]).toEqual(['phys', heroStats().patk]);
    mage(); expect([classType(), t()]).toEqual(['mag', heroStats().matk]); expect(t()).toBeGreaterThan(0);
  });
  it('the forge says which attack goes up, and by what it does', () => {
    const says = (): string => { const g = forgeGain(); return fill(TXT.forgeGain, { 攻击: TXT.statNames[g[2]], 旧: g[0], 新: g[1] }); };
    for (const cls of ['swordsman', 'gunner']) { fresh(cls); expect(says()).toMatch(/^成功：物理攻击 \d+ → \d+。$/); }
    mage(); const [was, up, k] = forgeGain(); expect(says()).toBe(`成功：魔法攻击 ${was} → ${up}。`); expect([k, was]).toEqual(['matk', Math.round(heroStats().matk)]); expect(up).toBeGreaterThan(was);
    save.bag[0].lv++; expect(Math.round(heroStats().matk)).toBe(up);
  });
});

describe('the 魔法师, an empty shell', () => {
  it('has the numbers of SPEC M9, cannot be picked, every door shut', () => {
    expect(classStats(1, 'mage', null)).toEqual({ str: 8, int: 20, agi: 10, fai: 12 }); expect(classStats(11, 'mage', null)).toEqual({ str: 18, int: 60, agi: 20, fai: 32 });
    const c = CLASSES.find((x) => x.id === 'mage')!; expect([c.open, c.branches, c.shut]).toEqual([false, [], ['train', 'well', 'ch2', 'lake']]);
    expect(ADD_KEYS).toContain('matk');
  });
  it('the 修炼场 puts it on: it stands, walks, strikes, jumps, rolls, is played by both bots; leaving brings the hero back', () => {
    for (const from of ['swordsman', 'gunner']) {
      fresh(from); startDojo('title', true); expect(setClass('mage')).toBe('mage'); expect([save.branch, learnedSkills()]).toEqual([null, ['guard']]); game.mode = 'play';
      run(0.5); const x = W.hero!.x; expect(W.hero!.state).toBe('idle'); inp.pad = { x: 1, y: 0, run: false }; run(0.5); inp.pad = null; expect(W.hero!.x).toBeGreaterThan(x + 20);
      for (const a of ['atk', 'jump', 'roll', 'back'] as Action[]) { press(a); run(1.2); expect(W.hero!.dead, a).toBeFalsy(); }
      for (const style of ['fast', 'walk'] as const) { setBot(true, style); run(8); setBot(false, style); }
      expect(save.cls).toBe('mage'); endDojo(); expect(save.cls).toBe(from);
    }
  });
});
