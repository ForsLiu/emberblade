// BACKLOG 72 (SPEC M3.5 14.): the 修炼场's hero level, 改属性 (main stats 改成, result stats 另加, 清掉改动), the post's
// level, the skill level gate, and the damage stats split by way and by the direct-damage terms. The numbers must match
// what the one damage formula gives for the same inputs.
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, MAIN_STATS } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { heroStats } from '../../src/logic/heroStats';
import { heroLv, monDef } from '../../src/logic/level';
import { defFactor, directDmg, heroUp, mainK, pctDmg } from '../../src/logic/damage';
import { knows } from '../../src/logic/absorb';
import { afflict } from '../../src/logic/afflict';
import { deal } from '../../src/logic/ways';
import { addPost, clearAttrs, dojoExport, dojoInfo, endDojo, selPost, setAttrs, setHeroLv, setHeroSw, setMain, setPost } from '../../src/logic/dojo';
import { dojoStats } from '../../src/logic/dojoStats';
import { startRun } from '../../src/logic/dojoRun';
import { spawnFoe } from '../../src/logic/dojoFoes';
import type { Mon } from '../../src/logic/types';

function fresh(cleared = 0): void {
  endDojo(); // a 修炼场 still open would put its backup back over the new save
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true, cleared });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  hooks.writeSave = () => {};
  fixSeed(42); startDojo('town', false);
}
const run = (sec: number): void => { for (let t = 0; t < sec - 1e-9; t += STEP) tick(STEP); };
const post = (): Mon => selPost()!;
function strike(e: Mon, key = 'atk1', mult = 1): boolean { const hero = W.hero!; hero.cast++; hero.mkey = key; return hitTarget(hero, e, { mult } as never, hero.x); }

beforeEach(() => fresh());

describe('设等级 and 改属性 (BACKLOG 72)', () => {
  it('the hero level: stats follow at once, HP and MP fill up, clamped to 1 – cap, EXP 0; leaving puts the save back', () => {
    const before = JSON.stringify(save), s1 = heroStats(), h = W.hero!;
    setHeroLv(20);
    expect(heroLv()).toBe(20); expect(save.exp).toBe(0);
    const s20 = heroStats();
    expect(s20.hp).toBeGreaterThan(s1.hp); expect(s20.str).toBeGreaterThan(s1.str);
    expect(h.maxHp).toBe(s20.hp); expect(h.hp).toBe(h.maxHp); expect(h.maxMp).toBe(s20.mp); expect(h.mp).toBe(h.maxMp);
    setHeroLv(999); expect(heroLv()).toBe(W.D.growth.maxLv);
    setHeroLv(-3); expect(heroLv()).toBe(1);
    setHeroLv(12.6); expect(heroLv()).toBe(13);
    endDojo(); expect(JSON.stringify(save)).toBe(before);
  });

  it('改成 puts a main stat in place of class and gear; 另加 adds a result stat; 清掉改动 takes both back', () => {
    setHeroLv(10);
    const base = heroStats();
    setMain({ str: 500, fai: 0 });
    let s = heroStats();
    expect(s.str).toBe(500); expect(s.fai).toBe(0); expect(s.int).toBe(base.int); expect(s.agi).toBe(base.agi);
    expect(s.hp).toBeGreaterThan(base.hp); // max HP follows strength
    expect(W.hero!.maxHp).toBe(s.hp);
    setAttrs({ aspd: 0.5, patk: 40, cdr: 0.2, crit: 0.1 });
    s = heroStats();
    expect(s.aspd).toBeCloseTo(base.aspd + 0.5, 9); expect(s.patk).toBe(base.patk + 40);
    expect(s.cdr).toBeCloseTo(1 - (1 - base.cdr) * 0.8, 9); expect(s.crit).toBeCloseTo(Math.min(1, base.crit + 0.1), 9);
    setMain({ str: null }); expect(heroStats().str).toBe(base.str);
    expect(dojoInfo()!.set).toEqual({ fai: 0 }); expect(dojoInfo()!.attrs).toMatchObject({ aspd: 0.5, patk: 40 });
    clearAttrs();
    expect(heroStats()).toEqual(base); expect(dojoInfo()!.set).toEqual({}); expect(dojoInfo()!.attrs).toEqual({});
    for (const k of MAIN_STATS) expect(heroStats()[k]).toBe(base[k]);
  });

  it('the post follows the hero level unless it has its own; its defense is that level’s monster defense', () => {
    const p = post();
    expect(p.lv).toBe(1);
    setHeroLv(15); expect(p.lv).toBe(15); expect(p.pdef).toBe(monDef(15)); expect(p.mdef).toBe(monDef(15));
    setPost({ lv: 30 }); expect(p.lv).toBe(30); expect(p.pdef).toBe(monDef(30));
    setHeroLv(5); expect(p.lv).toBe(30);
    setPost({ lv: null }); expect(p.lv).toBe(5);
    addPost(); expect(post().lv).toBe(5);
  });

  it('a monster put down takes the new hero level (put down again, full HP); a boss keeps its own', () => {
    spawnFoe('slime'); spawnFoe(Object.keys(W.D.bosses)[0]);
    const mob = () => W.ents.find((e) => e.foe?.kind === 'slime' && !e.remove)!, boss = () => W.ents.find((e) => e.kind === 'boss' && !e.remove)!;
    const bossLv = boss().lv; expect(mob().lv).toBe(1);
    mob().hp = 1;
    setHeroLv(15);
    expect(mob().lv).toBe(15); expect(mob().hp).toBe(mob().maxHp); expect(boss().lv).toBe(bossLv);
  });

  it('skills under their level are not known in the 修炼场 any more; 学会全部技能 lifts it', () => {
    fresh(5); // every boss cleared: every base skill learned
    const lv = W.D.skills.spin.lv; expect(lv).toBeGreaterThan(1);
    expect(knows('spin')).toBe(false);
    setHeroLv(lv); expect(knows('spin')).toBe(true);
    setHeroLv(1); setHeroSw({ learnAll: true }); expect(knows('spin')).toBe(true);
  });
});

describe('damage stats by way and by term (BACKLOG 72)', () => {
  it('each term’s average is what the formula is given; the total is the formula’s number (no crit, then always crit)', () => {
    setHeroLv(12); setMain({ str: 300 }); setAttrs({ crit: -1 });
    const p = post(), s = heroStats(), n = 7, mult = 1.3;
    for (let i = 0; i < n; i++) { strike(p, 'atk1', mult); run(0.3); }
    const want = { mult, atk: s.patk, main: mainK(300), crit: 1, up: 1 + heroUp(p, 'atk1'), def: defFactor(p.pdef!, 12) };
    let d = dojoStats();
    expect(d.direct.hits).toBe(n); expect(d.direct.crits).toBe(0);
    for (const [k, v] of Object.entries(want)) expect(d.direct.avg[k as keyof typeof want], k).toBeCloseTo(v, 9);
    const one = directDmg({ mult, atk: s.patk, main: mainK(300), crit: 1, up: heroUp(p, 'atk1'), def: p.pdef!, lv: 12 });
    expect(d.total).toBe(one * n); expect(d.ways.direct.dmg).toBe(one * n); expect(d.ways.direct.share).toBe(1);
    // always crit: the crit term is the crit damage
    setAttrs({ crit: 2 });
    for (let i = 0; i < n; i++) { strike(p, 'atk1', mult); run(0.3); }
    d = dojoStats();
    expect(d.direct.hits).toBe(2 * n); expect(d.direct.crits).toBe(n);
    expect(d.direct.avg.crit).toBeCloseTo((n + n * heroStats().critDmg) / (2 * n), 9);
    expect(dojoExport().direct).toEqual(d.direct); expect(dojoExport().ways).toEqual(d.ways);
  });

  it('the four ways: DoT ticks, 百分比掉血, 转嫁 and 代价 go to their own; only direct hits are hits; shares add up to 1', () => {
    setHeroLv(10); setPost({ hp: 100000 }); setAttrs({ crit: -1 });
    const p = post(), h = W.hero!;
    strike(p); run(0.2);
    const direct = dojoStats().total;
    expect(afflict(p, 'bleed', 'atk1')).toBe(true);
    run(4);
    const s1 = dojoStats(), dot = s1.ways.dot.dmg;
    expect(dot).toBeGreaterThan(0); expect(s1.moves.atk1.hits).toBe(1); expect(s1.total).toBe(direct + dot);
    const hp = p.hp; deal(p, 'pct', 0.1);
    deal(p, 'transfer', 30);
    h.hp = h.maxHp; deal(p, 'cost', 20);
    const s = dojoStats();
    expect(s.ways.direct.dmg).toBe(direct); expect(s.ways.dot.dmg).toBe(dot);
    expect(s.ways.pct.dmg).toBe(pctDmg(hp, 0.1)); expect(s.ways.other.dmg).toBe(30 + 20);
    expect(s.total).toBe(direct + dot + pctDmg(hp, 0.1) + 30); // 代价 is not damage dealt (Q77)
    expect(Object.values(s.ways).reduce((a, w) => a + w.share, 0)).toBeCloseTo(1, 9);
    expect(s.direct.hits).toBe(1);
  });

  it('the sequence bot with a set level and changes replays exactly, ways and terms too', () => {
    const go = (): ReturnType<typeof dojoStats> => {
      fresh(); fixSeed(9); setHeroLv(20); setMain({ str: 200 }); setAttrs({ aspd: 0.3 }); setHeroSw({ learnAll: true });
      let out: ReturnType<typeof dojoStats> | null = null;
      startRun({ seq: ['atk', 'atk', 'atk', 'rise', 'arc', 'meteor', 'spin'], seconds: 8, post: 'boss' }, (r) => { out = r; });
      for (let i = 0; i < 30 * 60 && !out; i++) tick(STEP);
      return out!;
    };
    const a = go(), b = go();
    expect(a.direct.hits).toBeGreaterThan(5); expect(a.ways.direct.dmg).toBeGreaterThan(0);
    expect(a).toEqual(b);
  });
});
