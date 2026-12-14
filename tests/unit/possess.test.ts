// BACKLOG 91 (SPEC M3.6 8.): 降灵 — takes in the circle laid last that is still on the ground and gives 15 s of the buff
// for its kind (冰: damage taken −20 %, each sword-skill hit adds a slow layer; 炎: attack speed +20 %, each sword-skill hit
// burns; 瘟: each sword-skill hit poisons and gives 3 MP back); a new one replaces the old; with no circle it cannot be
// cast (no MP, no cooldown). "Sword skills" by `cat` (docs/CLASS.md). 剑灵附体 is gone from the data.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { resetRun, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { has, slowLayers } from '../../src/logic/afflict';
import { monTerms, directDmg } from '../../src/logic/damage';
import { heroSpeeds } from '../../src/logic/pace';
import { circles, runeUp, type Circle } from '../../src/logic/rune';
import { isSwordMove, possessBuff, possessOf } from '../../src/logic/possess';
import { branchPick } from '../../src/logic/branchBot';
import { tidyBar } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(branch: 'rune' | 'saint' | 'blood' = 'rune'): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { branch, cleared: 5, lv: 20 });
  // 信仰 0 (class base, per level and branch), so the buff is the data's 15 s and 20 %; 信仰 has its own test below
  const C = W.D.growth.cls[save.cls]; C.base.fai = 0; C.perLv.fai = 0; for (const b of Object.values(C.branch)) b.fai = 0;
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(91); resetRun(); tidyBar(); game.wave = 99; game.cleared = true;
  W.hero!.x = 300; W.hero!.y = 222;
}
beforeEach(() => { fresh(); overrideRandom(() => 0.5); }); // no crit
afterEach(() => { overrideRandom(null); fixSeed(null); });

const hero = () => W.hero!;
const A = () => W.D.skills.possess!.absorb!;
function mon(kind: MonKind, x: number, y = 222): Mon {
  const m = makeMon(kind, x, y); m.inv = 0; go(m, 'idle'); m.cd = 99; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; W.ents.push(m); return m;
}
function steps(n: number): void { for (let i = 0; i < n; i++) tick(STEP); }
/** Presses skill `k` from a standing start (full MP, no cooldown) and plays `n` steps. */
function cast(k: SkillKey, n = 30): void {
  const h = hero(); h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press(k); steps(n);
}
/** Lays a circle of the kind skill `k` lays, in front of the hero (its move played out). */
const lay = (k: SkillKey): void => cast(k);
/** A circle of `kind` put straight on the ground at the hero's feet (瘟魂阵 is a 修炼场-only skill, BACKLOG 95). */
function put(kind: Circle['kind']): void {
  const h = hero(), C = W.D.circles;
  circles.push({ kind, x: h.x, y: h.y, rx: C.rx, ry: C.ry, life: C.life, max: C.life, tick: C.tick, src: 'iceCircle', status: kind === 'plague' ? 'poison' : kind === 'fire' ? 'burn' : 'slow' });
}
/** One hero hit on `m` as move `key`. */
function strike(m: Mon, key: string): void { const h = hero(); h.cast++; hitTarget(h, m, { mult: 1 }, h.x, key, h.cast); }

describe('降灵: what it takes', () => {
  it('with no circle on the ground it does nothing: no move, no MP, no cooldown, not a cast', () => {
    const h = hero(); h.mp = h.maxMp; h.state = 'idle'; press('possess'); tick(STEP);
    expect(h.mkey).toBeNull(); expect(h.mp).toBe(h.maxMp); expect(h.cds.possess).toBe(0);
    expect(runStats().moves.possess).toBeUndefined(); expect(possessBuff()).toBeNull();
  });

  it('takes the circle laid last: 冰魂阵 then 炎魂阵 → 炎魂阵 goes, 冰魂阵 stays; costs 10 MP, cooldown 2 s', () => {
    lay('iceCircle'); hero().x += 80; lay('fireCircle');
    expect(circles.map((c) => c.kind)).toEqual(['ice', 'fire']);
    const h = hero(); h.mp = h.maxMp; h.cds.possess = 0; h.state = 'idle'; press('possess'); tick(STEP);
    expect(h.mkey).toBe('possess'); expect(h.maxMp - h.mp).toBeCloseTo(10, 0); expect(h.cds.possess).toBeGreaterThan(1.9);
    expect(W.D.skills.possess.mp).toBe(10); expect(W.D.skills.possess.cd).toBe(2);
    steps(30);
    expect(circles.map((c) => c.kind)).toEqual(['ice']);
    expect(possessBuff()?.kind).toBe('fire');
    expect(runStats().branch.possess).toEqual({ ice: 0, fire: 1, plague: 0 });
  });

  it('a new one replaces the old; the buff lasts 15 s (counted in possessT), then it is gone', () => {
    lay('iceCircle'); cast('possess');
    expect(possessBuff()?.kind).toBe('ice');
    lay('fireCircle'); cast('possess');
    const b = possessBuff()!; expect(b.kind).toBe('fire'); expect(b.taken).toBe(0); expect(b.left).toBeGreaterThan(14);
    steps(Math.round(15 / STEP) + 5);
    expect(possessBuff()).toBeNull();
    expect(runStats().branch.possessT).toBeGreaterThan(15); expect(runStats().branch.possessT).toBeLessThan(15.5 + 1); // the first one ran ~0.5 s before it was replaced
  });

  it('no 霸体, no 无敌 (statusOf null through the move)', () => {
    lay('iceCircle');
    const h = hero(); h.mp = h.maxMp; h.state = 'idle'; press('possess');
    for (let i = 0; i < 20; i++) { tick(STEP); if (h.mkey === 'possess') expect(statusOf(h)).toBeNull(); }
    expect(W.D.skills.possess.armor).toBe(false); expect(W.D.skills.possess.inv).toBeNull();
  });
});

describe('降灵: the three buffs', () => {
  it('冰: damage taken −20 %; each sword-skill hit adds one slow layer', () => {
    const hit = () => monTerms({ team: 1, atk: 1000, lv: 1 }, 1, hero()), before = hit();
    lay('iceCircle'); cast('possess');
    expect(hit().mult).toBeCloseTo(before.mult * 0.8, 9); expect(directDmg(hit())).toBeLessThan(directDmg(before));
    const m = mon('skeleton', 330);
    strike(m, 'atk1'); expect(slowLayers(m)).toBe(1);
    strike(m, 'rise'); expect(slowLayers(m)).toBe(2);
  });

  it('炎: attack speed +20 %; a sword-skill hit burns', () => {
    const a0 = heroSpeeds('atk1').aspd;
    lay('fireCircle'); cast('possess');
    expect(heroSpeeds('atk1').aspd).toBeCloseTo(a0 + 0.2, 6);
    const m = mon('skeleton', 330);
    strike(m, 'atk2'); expect(has(m, 'burn')).toBe(true);
  });

  it('瘟: a sword-skill hit poisons and gives 3 MP back', () => {
    put('plague'); cast('possess');
    expect(possessBuff()?.kind).toBe('plague');
    const h = hero(), m = mon('skeleton', 330); h.mp = 10;
    strike(m, 'atk1'); expect(has(m, 'poison')).toBe(true); expect(h.mp).toBe(13);
    h.mp = h.maxMp - 1; strike(m, 'atk1'); expect(h.mp).toBe(h.maxMp); // never past max MP
    const weak = mon('skeleton', 330, 230); weak.hp = 1; h.mp = 10; strike(weak, 'atk1'); expect(weak.dead).toBe(true); expect(h.mp).toBe(13); // the killing hit gives MP too (review 91)
  });

  it('"sword hits" are the attack chain and the `cat: sword` skills: 普攻, 挑天斩, 拔刀术 and another branch\'s 裂骨斩 count; 冰魂阵\'s 起阵 and 降灵 do not', () => {
    for (const k of ['atk1', 'atk3', 'dash', 'air', 'rise', 'draw', 'cleave', 'slash', 'requiem']) expect(isSwordMove(k), k).toBe(true);
    for (const k of ['iceCircle', 'fireCircle', 'possess', 'drain', 'frenzy', 'back', 'roll', 'other']) expect(isSwordMove(k), k).toBe(false);
    lay('fireCircle'); cast('possess');
    const a = mon('skeleton', 330), b = mon('skeleton', 330, 230), c = mon('skeleton', 330, 214);
    strike(a, 'draw'); strike(b, 'cleave'); strike(c, 'iceCircle');
    expect(has(a, 'burn')).toBe(true); expect(has(b, 'burn')).toBe(true); expect(has(c, 'burn')).toBe(false);
  });

  it('冰 with 旋刃: a mob is stacked to 5 layers and frozen (counted in `freezes`)', () => {
    lay('iceCircle'); cast('possess');
    const m = mon('skeleton', 330); let frozen = false;
    const h = hero(); h.mp = h.maxMp; h.cds.spin = 0; h.state = 'idle'; h.move = null; h.mkey = null; h.face = 1; press('spin');
    for (let i = 0; i < 90; i++) { tick(STEP); m.x = h.x + 20; if (has(m, 'freeze')) frozen = true; }
    expect(frozen).toBe(true); expect(runStats().branch.freezes).toBeGreaterThanOrEqual(1);
  });

  it('信仰 200: lasts × 1.2 and the gains × 1.1 (docs/GROWTH.md); the MP and layers per hit stay', () => {
    const s = W.D.skills.possess, F = W.D.growth.faith;
    const i = possessOf(s, 'ice', 200)!, f = possessOf(s, 'fire', 200)!, p = possessOf(s, 'plague', 200)!;
    expect(i.time).toBeCloseTo(A().time * (1 + F.time * 200), 6);
    expect(i.taken).toBeCloseTo(A().ice.taken * (1 + F.power * 200), 6); expect(i.slow).toBe(A().ice.slowOnHit);
    expect(f.aspd).toBeCloseTo(A().fire.aspd * (1 + F.power * 200), 6);
    expect(p.mp).toBe(A().plague.mpOnHit); expect(p.poison).toBe(true);
    const z = possessOf(s, 'ice', 0)!; expect([z.time, z.taken]).toEqual([15, 0.2]);
  });
});

describe('the circle passive and the data', () => {
  it('standing in a circle adds damage only for a 灵阵师', () => {
    lay('iceCircle'); hero().x = circles[0].x; hero().y = circles[0].y;
    expect(runeUp()).toBeCloseTo(W.D.branches.rune.core!.inBuff!, 6);
    save.branch = 'saint'; expect(runeUp()).toBe(0);
  });

  it('剑灵附体 is gone from data/; 莫甘 teaches 降灵, 镇魂斩 comes from 王道关 (修炼场 only)', () => {
    for (const f of fs.readdirSync('data').filter((n) => n.endsWith('.json'))) expect(fs.readFileSync(`data/${f}`, 'utf8'), f).not.toContain('剑灵附体');
    expect(W.D.branches.rune.sig).toBe('possess'); expect(W.D.branches.rune.core).toEqual({ inBuff: 0.15 });
    expect(W.D.skills.possess.from).toEqual({ master: 'morgan' }); expect(W.D.skills.possess.cat).toBe('other'); expect(W.D.skills.possess.type).toBeUndefined();
    expect(W.D.skills.requiem.from).toEqual({ core: 'reynard' }); expect(W.D.skills.requiem.lv).toBe(20);
  });
});

describe('skill info and the bot', () => {
  it('the lines from docs/STORY.md M3.6, numbers from the same function the fight uses', () => {
    const t = skillInfo('possess')!.lines.map((l) => l.text);
    expect(t.slice(0, 4)).toEqual(['灵阵师 · 其他', '需要 Lv 20', '来源：拜师时莫甘教', '把最后放下的法阵收到身上。']);
    expect(t).toEqual(expect.arrayContaining(['增益留 15 秒，新的顶掉旧的。', '冰魂阵：受到的伤害 -20%，剑术打中叠减速。', '炎魂阵：攻击速度 +20%，剑术打中灼烧。',
      '瘟魂阵：剑术打中中毒，每下回 3 魔力。', '场上没有法阵时放不出来。', '消耗魔力：10', '冷却：2 秒']));
    expect(skillInfo('possess')!.parts).toEqual([]);
  });

  it('the bot takes a circle in when no 降灵 buff is on or it has under 3 s left; never with no circle', () => {
    const h = hero(); h.face = 1; mon('skeleton', 360);
    for (const k of ['iceCircle', 'fireCircle', 'cleave', 'draw'] as SkillKey[]) h.cds[k] = 99; // only 降灵 left to pick
    expect(branchPick(h)).toBeNull(); // nothing on the ground
    put('ice'); expect(branchPick(h)).toBe('possess');
    cast('possess'); put('fire'); h.cds.possess = 0; h.state = 'idle'; h.move = null; h.mkey = null;
    expect(branchPick(h)).toBeNull(); // 15 s left
    steps(Math.round(12.2 / STEP)); circles.length = 0; put('fire'); h.state = 'idle'; h.move = null; h.mkey = null; h.hp = h.maxHp;
    expect(possessBuff()!.left).toBeLessThan(3); expect(branchPick(h)).toBe('possess');
  });
});
