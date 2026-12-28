// BACKLOG 246 (SPEC M9 4.): the three classes each have their own line where src/ used to ask "枪手, or else 剑士"; a 法杖 gives
// 魔法攻击 and 智力, and the magic side of damage.ts is the physical one's mirror; the 魔法师 is an empty shell in the 修炼场.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { atkType, CLASSES } from '../../src/logic/classes';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { atkKey, perClass, TRAITS } from '../../src/logic/heroClass';
import { game, newSave, save, W } from '../../src/logic/state';
import { addPost, endDojo, posts, setAttrs, setClass, setGear, setHeroLv } from '../../src/logic/dojo';
import { directDmg, heroPctCap, heroTerms, keyDmg, typeOf } from '../../src/logic/damage';
import { learnedSkills } from '../../src/logic/absorb';
import { branchPick } from '../../src/logic/branchBot';
import { afflict } from '../../src/logic/afflict';
import { setBot } from '../../src/logic/bot';
import { pickCopies } from '../../src/logic/shadowCopy';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave, forgeGain, weaponLv, wornEquip } from '../../src/logic/gear';
import { heroStats, itemStats } from '../../src/logic/heroStats';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import type { Mon } from '../../src/logic/types';
import { fill, TXT } from '../../src/logic/text';

const SWORD = 'swordsman';
const run = (s: number): void => { for (let i = 0; i < s / STEP; i++) tick(STEP); };
/** The 修炼场 as class `cls`, holding a weapon of its own class of the same tier and grade. */
function hall(cls: string, lv = 20): Mon {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true);
  setClass(cls); setHeroLv(lv); W.D.equipment.push({ name: 'x', slot: 'weapon', cls, lv: 20, tier: 2 }); setGear('weapon', W.D.equipment.length - 1);
  if (!posts().length) addPost(); return posts()[0];
}
beforeEach(() => { hall(SWORD); });
afterEach(() => { endDojo(); overrideRandom(null); setBot(false); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('by class', () => {
  it('a class a table does not name is an error, not the 剑士', () => {
    expect(perClass({ gunner: 1, mage: 2 }, 'mage')).toBe(2); expect(() => perClass({ swordsman: 1, gunner: 2 }, 'mage')).toThrow(/mage/);
    for (const c of CLASSES) expect(!!TRAITS[c.id], c.id).toBe(!!DEFAULT_DATA.growth.cls[c.id]); // whoever has numbers to play by
  });
  it('no place in src/ takes whoever is not the 枪手 for the 剑士', () => {
    const files = (d: string): string[] => fs.readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? files(`${d}/${f.name}`) : [`${d}/${f.name}`]));
    // "not a 枪手: …" other than leaving at once; "a 枪手: this, else that" (`: null`, `: undefined` are nothing for the others)
    const BAD = [/(!isGunner\(\)|cls !== 'gunner')(?![^;]*\) return( \{\})?;)/, /(isGunner\(\)|cls === 'gunner') \?(?![^;]*: (null|undefined)\b)/, /if \((isGunner\(\)|[\w.]+cls === 'gunner')\)[^;]*(;[^;]*)?\belse\b/, /if \((isGunner\(\)|[\w.]+cls === 'gunner')\) (\{[^}]*)?return/];
    const hits = (t: string): string[] => t.split('\n').filter((l) => BAD.some((r) => r.test(l)));
    for (const f of files('src')) expect(hits(fs.readFileSync(f, 'utf8')), f).toEqual([]);
    for (const old of ["if (!isGunner()) sfx(n);", "save.cls !== 'gunner' || nearShard() === e;", "const look = save.cls === 'gunner' ? 'gunner' : 'none';", "if (isGunner()) sfx('pop'); else sfx('hit');", '  if (isGunner()) return gunPick(h);', "if (isGunner()) { flames(cam); return; }"]) expect(hits(old), old).toHaveLength(1);
  });
});

describe('法杖 and 魔法攻击', () => {
  it('a 法杖 is a sword\'s mirror at every tier and grade: 魔法攻击 for 物理攻击, 智力 for 力量', () => {
    expect([atkType(SWORD), atkType('gunner'), atkType('mage'), atkType(undefined)]).toEqual(['phys', 'phys', 'mag', 'phys']);
    for (const lv of [1, 5, 20, 50]) for (const tier of [0, 1, 2, 3, 4]) {
      const at = (cls: string) => itemStats({ name: 'x', slot: 'weapon', cls, lv, tier }, 50), s = at(SWORD), m = at('mage');
      expect(m, `${lv}/${tier}`).toEqual({ matk: s.patk, int: s.str }); expect(at('gunner')).toEqual(s);
    }
    expect(DEFAULT_DATA.growth.cls.mage).toEqual({ base: { str: 8, int: 20, agi: 10, fai: 12 }, perLv: { str: 1, int: 4, agi: 1, fai: 2 }, branch: { element: { int: 1 }, summon: { fai: 2 }, chrono: { agi: 2 } } }); // SPEC M9 4.
  });
  it('every term of a magic hit is the physical one\'s: multiplier, attack, main stat, crit, deal more, defense', () => {
    overrideRandom(() => 0.99);
    const hit = (cls: string, o: { sure?: boolean; def?: number; up?: boolean } = {}) => {
      const t = hall(cls); overrideRandom(() => 0.99); W.D.moves.atk1.type = cls === 'mage' ? 'mag' : 'phys';
      Object.assign(t, cls === 'mage' ? { mdef: o.def ?? 0, pdef: 1e6 } : { pdef: o.def ?? 0, mdef: 1e6 });
      if (o.up) afflict(t, 'poison', 'x'); return heroTerms(t, 1.5, 'atk1', undefined, o.sure);
    };
    for (const o of [{}, { sure: true }, { def: 4000 }, { up: true }]) {
      const s = hit(SWORD, o), sS = heroStats(), m = hit('mage', o), mS = heroStats();
      expect([s.atk, m.atk]).toEqual([sS.patk, mS.matk]); expect(m.atk).toBe(s.atk); expect(m.mult).toBe(s.mult); expect([m.lv, m.def]).toEqual([s.lv, s.def]); expect([s.up > 0, m.up > 0]).toEqual([!!o.up, !!o.up]);
      expect([s.main, m.main]).toEqual([1 + sS.str / 250, 1 + mS.int / 250]); expect([s.crit, m.crit]).toEqual(o.sure ? [sS.critDmg, mS.critDmg] : [1, 1]);
      expect(directDmg(m)).toBe(Math.max(1, Math.round(m.mult * m.atk * m.main * m.crit * (1 + m.up) * (1 - m.def / (m.def + 200 * 20)))));
    }
  });
  it('everyone\'s 格挡 and what is no move of the hero\'s (a set\'s blow, a cap) go by the class; a class\'s own skill by its type', () => {
    hall(SWORD); expect([typeOf('guard'), typeOf('nightwatch'), typeOf(null), typeOf('rise')]).toEqual(['phys', 'phys', 'phys', 'phys']);
    hall('mage'); const s = heroStats(); expect([typeOf('guard'), typeOf('nightwatch'), typeOf(null), typeOf('rise')]).toEqual(['mag', 'mag', 'mag', 'phys']);
    expect(keyDmg(2, 'nightwatch')).toBe(Math.round(2 * s.matk * (1 + s.int / 250))); expect(heroPctCap('nightwatch')).toBeCloseTo(s.matk * (1 + s.int / 250) * W.D.growth.dmg.pctCap, 6);
  });
  it('the forge names and counts the attack the class has; 另加 魔法攻击 in the 修炼场 adds to it', () => {
    hall('mage'); expect(atkKey()).toBe('matk'); const [was, up] = forgeGain();
    expect(was).toBe(Math.round(heroStats().matk)); expect(up).toBeGreaterThan(was); save.bag[save.worn.weapon].lv++; expect([weaponLv(), Math.round(heroStats().matk)]).toEqual([1, up]);
    expect(fill(TXT.forgeGain, { 攻击: TXT.statNames[atkKey()], 旧: 1, 新: 2 })).toBe('成功：魔法攻击 1 → 2。');
    const b = heroStats().matk; setAttrs({ matk: 50 }); expect(heroStats().matk).toBeCloseTo(b + 50, 6);
    for (const cls of [SWORD, 'gunner']) { hall(cls); expect(fill(TXT.forgeGain, { 攻击: TXT.statNames[atkKey()], 旧: 1, 新: 2 })).toBe('成功：物理攻击 1 → 2。'); expect(forgeGain()[0]).toBe(Math.round(heroStats().patk)); }
  });
});

describe('the 魔法师 with no 师父', () => {
  it('in the 修炼场: 温蒂\'s old 法杖 (BACKLOG 248), its own numbers, 格挡 and its own skills; it stands, walks, runs, jumps and rolls; the 剑士 gets his sword back', () => {
    startShell(); const h = W.hero!, st = heroStats();
    expect([save.cls, save.branch, wornEquip('weapon')?.name]).toEqual(['mage', null, '温蒂的旧法杖']); expect([st.patk, st.matk, st.int]).toEqual([0, 11, 23]);
    const own = ['guard', 'gust', 'blink', 'starcall', 'ray', 'gravity', 'slit', 'fireball', 'icicle', 'salamander', 'iceWolf']; expect(learnedSkills()).toEqual(own); expect(save.bar.filter(Boolean)).toEqual(own); // 247, 249, 250
    run(0.5); expect(h.state).toBe('idle');
    const x = h.x; inp.pad = { x: 1, y: 0, run: false }; run(0.5); expect(h.state).toBe('walk'); expect(h.x).toBeGreaterThan(x); inp.pad.run = true; run(0.3); expect(h.state).toBe('run');
    inp.pad = null; run(0.1); press('jump'); run(0.2); expect([h.state, h.mkey]).toEqual(['jump', null]); run(1.5); // (普攻: mage247.test.ts)
    press('roll'); run(0.1); expect(h.mkey).toBe('roll'); run(1); press('back'); run(0.05); expect(h.mkey).toBe('back'); run(1.5);
    h.cds.salamander = h.cds.iceWolf = h.cds.slit = 9; /* (a 精灵 first, BACKLOG 250; the line close by too, 258) */ expect(branchPick(h)).toBe('gust'); expect(skillInfo('guard')).not.toBeNull();
    setClass(SWORD); expect(wornEquip('weapon')).toMatchObject({ cls: SWORD }); press('atk'); run(0.05); expect(h.mkey).toBe('atk1');
  });
  it('its bots walk the 修炼场 without an error; a boss that copies the hero has nothing of the 剑士\'s to copy', () => {
    startShell(); for (const style of ['fast', 'walk'] as const) { setBot(true, style); run(3); } setBot(false); expect(pickCopies(W.D.bosses.shadow)).toHaveLength(3); expect(pickCopies(W.D.bosses.shadow).every((k) => DEFAULT_DATA.skills[k].cls === 'mage')).toBe(true) /* its three: BACKLOG 270 */; expect(save.cls).toBe('mage');
  });
  const startShell = (): void => { endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); expect(setClass('mage')).toBe('mage'); };
});
