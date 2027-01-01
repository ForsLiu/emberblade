// BACKLOG 62 (SPEC M3.5 3.): one damage formula — mult × attack × main bonus × crit × (1 + "deal more") × defense,
// rounded, at least 1; no random spread; "deal more" terms add up; monster hits on the hero go through it too.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { resetRun } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { defFactor, directDmg, mainK, monTerms, type DmgTerms } from '../../src/logic/damage';
import { afflict } from '../../src/logic/afflict';
import { heroStats } from '../../src/logic/heroStats';

import { fixSeed, overrideRandom, seedRun } from '../../src/logic/rng';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: 'blood' | null = null): void {
  W.D = clone(DEFAULT_DATA);
  W.D.growth.dodge.min = 1; // every monster hit lands: these tests are about the hit itself (dodging: dodge.test.ts, BACKLOG 69)
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  Object.assign(game, { god: false, showBoxes: false, dungeon: 0 });
  resetRun(); game.wave = 99; game.cleared = true;
}
function mon(kind: MonKind, x = 140): Mon {
  // no defense, so each test looks at one term (BACKLOG 64 gives monsters their level's defense; the defense tests set it)
  const m = makeMon(kind, x, W.hero!.y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
/** One hero hit with multiplier `mult` as move `key`; returns the HP it took. */
function strike(m: Mon, key = 'atk1', mult = 1): number {
  const h = W.hero!; h.cast++; const hp = m.hp; hitTarget(h, m, { mult }, h.x, key, h.cast); return hp - m.hp;
}
/** The hero's attack × main-stat bonus now (logic/heroStats.ts, BACKLOG 63). */
const am = (): number => heroStats().patk * mainK(heroStats().str);
const base: DmgTerms = { mult: 1, atk: 100, main: 1, crit: 1, up: 0, def: 0, lv: 1 };

beforeEach(() => { fresh(); overrideRandom(() => 0.99); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

describe('the formula, term by term', () => {
  it('skill multiplier', () => {
    expect(directDmg({ ...base, mult: 2.6 })).toBe(260);
    const m = mon('slime'); expect(strike(m, 'atk1', 2.6)).toBe(Math.round(2.6 * am()));
  });
  it('attack', () => { expect(directDmg({ ...base, atk: 333 })).toBe(333); });
  it('main-stat bonus = 1 + stat ÷ 250', () => {
    expect(mainK(0)).toBe(1); expect(mainK(250)).toBe(2);
    expect(directDmg({ ...base, main: mainK(125) })).toBe(150);
  });
  it('crit multiplies by crit damage; no crit multiplies by 1', () => {
    const m = mon('slime'), plain = strike(m);
    overrideRandom(() => 0); const crit = strike(m);
    expect(plain).toBe(Math.round(am()));
    expect(crit).toBe(Math.round(am() * heroStats().critDmg));
  });
  it('"deal more" terms add up: 血怒 +60 % and poison +15 % give ×1.75, not ×1.84', () => {
    fresh('blood'); overrideRandom(() => 0.99);
    const m = mon('slime'), h = W.hero!; const plain = strike(m);
    h.hp = h.maxHp * 0.2; afflict(m, 'poison', 'atk1');
    expect(strike(m)).toBe(Math.round(am() * (1 + 0.6 + 0.15)));
    expect(plain).toBe(Math.round(am()));
  });
  it('defense: 1 − def ÷ (def + 200 × attacker level), so it shrinks as the attacker levels up', () => {
    expect(defFactor(0, 1)).toBe(1);
    expect(defFactor(200, 1)).toBe(0.5);
    expect(defFactor(200, 3)).toBeCloseTo(0.75, 12);
    expect(directDmg({ ...base, def: 200, lv: 1 })).toBe(50);
    expect(directDmg({ ...base, def: 200, lv: 3 })).toBe(75);
    const m = mon('slime'); m.pdef = 4000;
    save.lv = 10; const lo = strike(m), am10 = am(); save.lv = 20; const hi = strike(m);
    expect(lo).toBe(Math.round(am10 * (1 - 4000 / 6000)));
    expect(hi).toBe(Math.round(am() * 0.5));
  });
  it('a physical hit reads physical defense; a magic one magic defense', () => {
    const m = mon('slime'); m.mdef = 1e6; expect(strike(m)).toBe(Math.round(am())); // physical: magic defense does nothing
    m.pdef = 4000; expect(strike(m)).toBe(Math.round(am() * 0.5));
    // a magic move (none yet for the swordsman: make 横斩 magic for the test) reads magic defense, with magic attack and intelligence
    W.D.growth.slots.weapon.matk = [100, 0];
    W.D.moves.atk1.type = 'mag'; m.pdef = 0; m.mdef = 4000;
    expect(strike(m)).toBe(Math.round(100 * mainK(heroStats().int) * 0.5));
  });
  it('rounds and never goes below 1', () => {
    expect(directDmg({ ...base, atk: 0.2 })).toBe(1);
    expect(directDmg({ ...base, atk: 10.5, mult: 1 })).toBe(11);
  });
});

describe('no random spread', () => {
  it('the same hit on the same seed gives the same numbers, twice', () => {
    overrideRandom(null);
    const run = (): number[] => {
      fresh(); fixSeed(62); seedRun(); const m = mon('slime'); const out: number[] = [];
      for (let i = 0; i < 40; i++) out.push(strike(m, 'atk1', 1.1));
      return out;
    };
    const a = run(), b = run();
    expect(a).toEqual(b);
    // only two values: plain and crit
    expect(new Set(a).size).toBeLessThanOrEqual(2);
  });
});

describe('monster hits on the hero', () => {
  it('use the same formula: monster attack, no crit, the hero\'s defense against the monster\'s level', () => {
    const m = mon('slime'), h = W.hero!; h.inv = 0; h.hp = h.maxHp = 1e6;
    m.lv = 4; const atk = m.atk;
    let hp = h.hp; hitTarget(m, h, { mult: 2 }, m.x); expect(hp - h.hp).toBe(2 * atk);
    W.D.growth.slots.weapon.pdef = [800, 0]; h.state = 'idle'; h.stun = 0; // the hero's defense comes from the gear (heroStats)
    hp = h.hp; hitTarget(m, h, { mult: 2 }, m.x); expect(hp - h.hp).toBe(Math.round(2 * atk * 0.5));
    expect(monTerms(m, 2)).toEqual({ mult: 2, atk, main: 1, crit: 1, up: 0, def: 800, lv: 4 });
  });
  it('a boss move marked mag reads the hero\'s magic defense (老霍克\'s 夜雾)', () => {
    const b = makeMon('boss', 200, W.hero!.y, 'hawk');
    W.D.growth.slots.weapon.pdef = [1e6, 0]; b.mv = 'fog'; expect(monTerms(b, 1).def).toBe(0);
    b.mv = 'sweep'; expect(monTerms(b, 1).def).toBe(1e6);
    // a projectile carries it
    expect(monTerms({ team: 1, atk: 10, lv: 2, mag: true }, 1).def).toBe(0);
  });
});

describe('data', () => {
  it('every move and skill that deals damage says physical or magic; 夜雾, 调音光束 and 共鸣环 are magic', () => {
    const D = DEFAULT_DATA, dmg = (m: { hits?: unknown; multi?: unknown; wave?: unknown; slam?: unknown; shots?: unknown; bolts?: unknown; plunge?: unknown; knives?: unknown; burst?: unknown }) => !!(m.hits || m.multi || m.wave || m.slam || m.shots || m.bolts || m.plunge || m.knives || m.burst);
    const { gunner, mage, assassin, knight, ...ours } = D.moves, { keep: _sk, front: _sf, holy: _sh, pet: _sp, night, drill, wing, mount: { back: _off, ...mount }, ...shield } = knight, { moveAtk: _mw, keep: _mk, aim: _ma, nudge: _mn, crystal: _mc, spirits: _ms, bot: _mb, ...wand } = mage, { mag: _m, moveAtk: _w, keep: _k, near: _n, bot: _b, active: _a, low: _l, follow: _f, ...gun } = gunner; expect(Object.keys(gun)).toHaveLength(7); // the 枪手's own moves (BACKLOG 202)
    for (const [k, m] of [...Object.entries(ours), ...Object.entries(gun)]) if (dmg(m)) expect(m.type, k).toBe('phys');
    const { turn: _at, moveAtk: _aw, keep: _ak, near: _an, empty: _ae, belt: _abt, quiver: _aq, bot: _ab, pull, coat, pin, ...knives } = assassin; expect(coat.type).toBe('phys'); expect(pin.type).toBe('phys'); expect(Object.keys(knives)).toHaveLength(11); /* 长弓's three (BACKLOG 289) */ expect(pull.type).toBe('phys'); for (const [k, m] of Object.entries(knives)) { expect(dmg(m), k).toBe(true); expect(m.type, k).toBe('phys'); } // the 刺客's (BACKLOG 282)
    expect(Object.keys(shield)).toHaveLength(6); /* and 开匣 (BACKLOG 323) */ for (const [k, m] of [...Object.entries(shield), ...Object.entries(night), ...Object.entries(drill), ...Object.entries(wing), ...Object.entries(mount)]) { expect(dmg(m), k).toBe(true); expect(m.type, k).toBe('phys'); } // the 骑士's (BACKLOG 315)
    expect(Object.keys(wand)).toHaveLength(5); for (const [k, m] of Object.entries(wand)) { expect(dmg(m), k).toBe(true); expect(m.type, k).toBe('mag'); } // the 魔法师's (BACKLOG 247)
    // a skill that hurts nobody (降灵, BACKLOG 91: `ways` empty) writes no type (SPEC M3.6 数据改动)
    for (const [k, m] of Object.entries(D.skills)) expect(m.type, k).toBe(!m.ways.length ? undefined : m.cls === 'mage' ? 'mag' : 'phys');
    const mags = Object.entries(D.bosses).flatMap(([b, B]) => Object.entries(B.attacks).filter(([, a]) => a.mag).map(([k]) => `${b}.${k}`));
    expect(mags.sort()).toEqual(['augustine.dawn', 'augustine.pluck', 'augustine.rays', 'cyrus.orb', 'cyrus.ring', 'harold.beam', 'harold.ring', 'hawk.fog', 'reynard.lamp', 'selene.breath', 'shadow.tide', 'victor.burst']); // 圣灯照路, 星弹, 星环, 罪匣开, 龙息, 晨光, 摘星, 晨曦 (SPEC M4 敌人总表), 夜潮 (SPEC M6)
  });
});

describe('the one place', () => {
  it('no other file in src/logic multiplies an attack by a multiplier, and the old random spread is gone', () => {
    const dir = join(__dirname, '../../src/logic'), bad: string[] = [];
    const atkTimesMult = /\b\w*[aA]tk\w*(\(\))?[!)\s]*\*[^;\n]*\bmult\b|\bmult\b[^;\n]*\*\s*[\w.!(]*[aA]tk\b/;
    // the check catches the old ways of writing it (combat.ts and afflict.ts before BACKLOG 62)
    for (const old of ['let dmg = (fromHero ? heroStats().patk : a.atk!) * (h.mult || 1), crit = false;', 'Math.max(1, Math.round(atk * W.D.status[k].mult * (1 + vulnOf(e))))', 'Math.round(heroStats().patk * (h0.mult || 1) * (c ? 1.6 : 1))'])
      expect(atkTimesMult.test(old), old).toBe(true);
    for (const f of readdirSync(dir)) {
      if (!f.endsWith('.ts') || f === 'damage.ts') continue;
      const src = readFileSync(join(dir, f), 'utf8');
      src.split('\n').forEach((l, i) => { if (atkTimesMult.test(l) || /rnd\(0\.9\d?, 1\.0\d?\)/.test(l)) bad.push(`${f}:${i + 1}`); });
    }
    expect(bad).toEqual([]);
    // BACKLOG 74: the same scan over the rest of src (ui, render, the debug hook) and the balance and dojo scripts
    const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : /\.(ts|mjs|js)$/.test(e.name) ? [join(d, e.name)] : []));
    const rest = [...walk(join(__dirname, '../../src')).filter((f) => !f.includes(`${join('src', 'logic')}`)), ...walk(join(__dirname, '../../scripts'))];
    expect(rest.length).toBeGreaterThan(20);
    for (const f of rest) readFileSync(f, 'utf8').split('\n').forEach((l, i) => { if (atkTimesMult.test(l) || /rnd\(0\.9\d?, 1\.0\d?\)/.test(l)) bad.push(`${f}:${i + 1}`); });
    expect(bad).toEqual([]);
    // hits, DoT ticks and the 修炼场 statistics take their numbers from damage.ts (the bots only press keys, so their hits
    // are combat.ts hits)
    for (const f of ['combat.ts', 'afflict.ts', 'dojoStats.ts']) expect(readFileSync(join(dir, f), 'utf8'), f).toMatch(/from '\.\/damage'/);
    // and the formula file does have it
    expect(readFileSync(join(dir, 'damage.ts'), 'utf8')).toMatch(/x\.mult \* x\.atk/);
  });

  it('M3.6 (BACKLOG 100): only combat.ts and ways.ts take HP off; every new way to lose HP gets its number from damage.ts, directly or through them', () => {
    const dir = join(__dirname, '../../src/logic'), src = (f: string): string => readFileSync(join(dir, f), 'utf8');
    const imports = (f: string): Set<string> => new Set([...src(f).matchAll(/from '\.\/(\w+)'/g)].map((m) => m[1]));
    // the two places that take HP off anyone: a hit (combat.ts) and the other ways (ways.ts: damage over time, 百分比, 转嫁, 代价)
    const takesHp = /\.hp\s*-=|\.hp\s*=[^=;]*\.hp\s*-/;
    expect(takesHp.test('t.hp -= lost') && takesHp.test('h.hp = Math.max(1, h.hp - (all - moved))')).toBe(true);
    expect(readdirSync(dir).filter((f) => f.endsWith('.ts') && takesHp.test(src(f))).sort()).toEqual(['combat.ts', 'ways.ts']);
    // what a module calls to take HP off, by the module that does it; each of those takes its number from damage.ts
    // (payCostAll, BACKLOG 114: payCost that also says the whole payment, for 血星's 血光)
    const DEALS: Record<string, RegExp> = { combat: /\bhitTarget\(/, ways: /\b(fixedHit|transfer|pctHit|payCost|payCostAll)\(/, afflict: /\bafflict\(/ };
    for (const m of Object.keys(DEALS)) expect(imports(`${m}.ts`), `${m}.ts`).toContain('damage');
    // the M3.6 modules that make an enemy or the hero lose HP: 流血 (裂骨斩, 太刀), 灼烬 and 破甲 (炎魂阵), 中毒 (瘟魂阵), 百分比 (光剑),
    // 转嫁 (鲜血链接), 抽血 (夺血), 暴走's drain and roar, 降灵's sword-hit ailments, 亡骑召唤's knight, 拔刀术's cut
    const M36 = ['ways.ts', 'drain.ts', 'frenzy.ts', 'bloodLink.ts', 'knight.ts', 'possess.ts', 'draw.ts', 'rune.ts', 'saint.ts', 'blood.ts'];
    const chains: string[] = [];
    for (const f of M36) {
      const im = imports(f), via = Object.keys(DEALS).filter((m) => im.has(m) && DEALS[m].test(src(f)));
      expect(im.has('damage') || via.length > 0, `${f}: takes HP neither with damage.ts nor through ${Object.keys(DEALS).join(', ')}`).toBe(true);
      chains.push(`${f}: ${[im.has('damage') ? 'damage' : '', ...via].filter(Boolean).join(' + ')}`);
    }
    expect(chains).toContain('bloodLink.ts: ways'); // 转嫁 goes through ways.transfer → damage.fixedDmg
    expect(chains).toContain('knight.ts: combat'); // the knight's blows are hits
    // 断头台 and 轮斩 hit as moves of the hero (hero.ts → combat.ts / projectiles.ts → combat.ts); 断头台's ×2 is read by damage.ts
    for (const f of ['guillotine.ts', 'wheel.ts']) expect(Object.values(DEALS).some((re) => re.test(src(f))), f).toBe(false);
    expect(imports('damage.ts')).toContain('guillotine');
    expect(src('ways.ts')).toMatch(/fixedDmg\(|pctDmg\(/);
    // M4 (SPEC M4 验收“源码检查扩到新模块”, BACKLOG 121): 血星 and 血星坠 (血光, 血浪), 统领降临 and 全军冲锋 (魂爆, 冲锋),
    // 剑域 and 万剑齐发 (飞剑), 维克多's 锁链 and 处刑斩, 奥古斯丁's 摘星, the shared 觉醒 frame (血星's price)
    const M4 = ['bloodStar.ts', 'commander.ts', 'swordField.ts', 'victor.ts', 'pluck.ts', 'awake.ts'];
    for (const f of M4) {
      const im = imports(f), via = Object.keys(DEALS).filter((m) => im.has(m) && DEALS[m].test(src(f)));
      expect(im.has('damage') || via.length > 0, `${f}: takes HP neither with damage.ts nor through ${Object.keys(DEALS).join(', ')}`).toBe(true);
    }
    // M5 (SPEC M5 验收“源码检查扩到新模块”, BACKLOG 138): the sets' and 史诗's 跟出来的伤害 go through extraHit.ts, which is a
    // combat.ts hit; 流星雨 and 回旋 (epics.ts), 雷鸣 and 破绽, 饮血者's ring, 镇魂 and 不眠, 守墓人 and 剑冢, 白冠's second cut,
    // 巡夜者's stomps and 灰烬's finisher (setMoves.ts); 晨曦's pillar and 黄铜's fan are the skill's own hits and waves (setForms.ts takes no HP)
    const M5DEALS: Record<string, RegExp> = { ...DEALS, extraHit: /\bextra(Hit|Around)\(/ };
    expect(imports('extraHit.ts')).toContain('combat'); expect(DEALS.combat.test(src('extraHit.ts'))).toBe(true);
    for (const f of ['epics.ts', 'thunderFlaw.ts', 'drinker.ts', 'runeEpics.ts', 'runeSets.ts', 'saintGear.ts', 'setMoves.ts']) {
      const im = imports(f), via = Object.keys(M5DEALS).filter((m) => im.has(m) && M5DEALS[m].test(src(f)));
      expect(im.has('damage') || via.length > 0, `${f}: takes HP neither with damage.ts nor through ${Object.keys(M5DEALS).join(', ')}`).toBe(true);
    }
    expect(Object.values(M5DEALS).some((re) => re.test(src('setForms.ts'))), 'setForms.ts').toBe(false);
    // 格挡's 20 % goes through a hit (combat.ts reads it), not a module of its own
    expect(takesHp.test(src('guard.ts'))).toBe(false);
  });
});
