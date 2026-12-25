// BACKLOG 207 (SPEC M8 8., 枪手技能总表 and 三派的核心数, docs/CLASS.md 重炮手): 过热 (what heats, what it gives, cooling, locking) and
// 排热冲击 (bigger with the heat, half while locked, unlocking); nobody else is heated; its words; the bots.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { heatLocks, heatNow, heatUp, setHeat } from '../../src/logic/heat';
import { heroUp } from '../../src/logic/damage';
import { castable } from '../../src/logic/possess';
import { classStats } from '../../src/logic/heroStats';
import { gunPick } from '../../src/logic/gunBot';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { fixSave } from '../../src/logic/gear';
import { STEPS, upgrade } from '../../src/logic/saveVersion';
import type { Mon } from '../../src/logic/types';

const H = DEFAULT_DATA.branches.cannon.core!.heat!, S = DEFAULT_DATA.skills, R = S.vent.ring!;
const hero = () => W.hero!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId | null = 'cannon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 30 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b);
  W.ents.length = 0; W.projs.length = 0; Object.assign(hero(), { x: 300, y: 224, face: 1 }); overrideRandom(() => 0.5);
}
function foe(x: number): Mon { const m = makeMon('slime', x, 224); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0 }); W.ents.push(m); return m; }
/** Presses `k` and plays its whole move. */
function cast(k: string): void { hero().cds[k] = 0; hero().mp = 1e4; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); expect(hero().mkey, k).toBe(k); for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP); }
const heat = (): number => heatNow()!.v;
/** What one 排热冲击 at heat `v` takes off an enemy `d` px away; 0: it did not reach. */
function vented(v: number, d = 40): number { fresh(); const m = foe(300 + d); setHeat(v); cast('vent'); return 1e9 - m.hp; }

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('过热', () => {
  it('a shell heats by its `heat`, the fire by its own each tick; nothing else does', () => {
    cast('bigShot'); expect(S.bigShot.heat).toBe(38); expect(runStats().moves.bigShot.uses).toBe(1); expect(heat()).toBeCloseTo(38, 5);
    setHeat(0); cast('flamer'); expect(heat()).toBeCloseTo(58.5, 5);
    for (const k of ['kick', 'scatter', 'grenade', 'fanfire', 'windup', 'turret']) { setHeat(10); cast(k); expect(heat(), k).toBeLessThanOrEqual(10); }
  });
  it('each point is 0.4 % more on 普攻, 通用 and his own; another branch\'s skill and a machine take none', () => {
    setHeat(50); expect(heatUp()).toBeCloseTo(0.2, 9);
    for (const k of ['atk1', 'kick', 'grenade', 'bigShot', 'flamer', 'vent']) expect(heroUp(null, k), k).toBeCloseTo(0.2, 9);
    for (const k of ['windup', 'turret', 'spinKick', 'hover']) expect(heroUp(null, k), k).toBe(0);
    setHeat(99); expect(heatUp()).toBeCloseTo(0.396, 9);
    const hit = (v: number): number => { fresh(); const m = foe(320); setHeat(v); cast('kick'); return 1e9 - m.hp; }; expect(hit(50) / hit(0)).toBeCloseTo(1.2, 1);
  });
  it('two seconds after the last shot it cools by itself, 5 a second; a shot starts the wait over', () => {
    setHeat(40); run(1.95); expect(heat()).toBe(40); run(1.05); expect(heat()).toBeCloseTo(35, 0); run(8); expect(heat()).toBe(0);
  });
  it('full, the 重火器 lock for 3 s: no press, no mana, no cooldown, no bonus; the heat runs down evenly, then they are free', () => {
    setHeat(80); cast('bigShot'); expect(heatNow()!.lock).toBeGreaterThan(2); expect(runStats().branch.overheats).toBe(1); expect(heatUp()).toBe(0);
    for (const k of ['bigShot', 'flamer']) { expect(heatLocks(k)).toBe(true); expect(castable(k)).toBe(false); hero().cds[k] = 0; const mp = hero().mp; press(k as 'atk'); tick(STEP); expect(hero().mkey).toBeNull(); expect(hero().cds[k]).toBe(0); expect(hero().mp).toBeGreaterThanOrEqual(mp); }
    expect(castable('kick')).toBe(true); expect(castable('vent')).toBe(true); expect(heatLocks('turret')).toBe(false);
    const a = heat(), l = heatNow()!.lock; expect(a).toBeCloseTo(100 * l / H.lock, 5); run(1); expect(heat()).toBeCloseTo(a - 100 / H.lock, 0);
    run(2.2); expect(heatNow()).toEqual({ v: 0, max: 100, lock: 0, red: 0 }); cast('bigShot'); expect(heat()).toBeCloseTo(38, 5);
  });
  it('the fire that fills it burns on to its end, without heating', () => {
    const m = foe(350); setHeat(90); press('flamer' as 'atk'); let ticks = 0, hp = m.hp; for (let i = 0; i < 100; i++) { tick(STEP); m.x = 350; if (m.hp < hp - 1) ticks++; hp = m.hp; }
    expect(ticks).toBeGreaterThanOrEqual(9); expect(runStats().branch.overheats).toBe(1);
  });
  it('a new room keeps the heat, a new run starts cold; his strength grows by 1 more a level', () => {
    endDojo(); Object.assign(save, newSave('gunner'), { started: true, lv: 30, branch: 'cannon' }); game.dungeon = 0; resetRun(); setHeat(50); enterRoom(1); expect(heat()).toBeCloseTo(50, 5); resetRun(); expect(heat()).toBe(0);
    expect(classStats(30, 'gunner', 'cannon').str - classStats(30, 'gunner', null).str).toBe(29);
  });
  it('before 拜师 and for other branches there is no heat; a new run, another branch: cold', () => {
    setHeat(70); setBranch(null); expect(heatNow()).toBeNull(); cast('bigShot'); cast('flamer'); expect(heatUp()).toBe(0); expect(castable('bigShot')).toBe(true);
    setBranch('cannon'); expect(heat()).toBe(0);
    save.cls = 'swordsman'; setBranch('blood'); expect(heatNow()).toBeNull(); expect(heroUp(null, 'cleave')).toBe(0);
  });
});

describe('排热冲击', () => {
  it('from 1.0 and 60 px cold to 6.5 and 110 px full, with the heat\'s own bonus; all round; the heat is gone after', () => {
    const cold = vented(0), full = vented(99.999); expect(full / cold).toBeCloseTo(6.5 * 1.4, 0);
    expect(vented(0, 75)).toBe(0); expect(vented(99, 110)).toBeGreaterThan(0); expect(vented(99, -100)).toBeGreaterThan(0); expect(vented(99, 130)).toBe(0);
    fresh(); setHeat(60); cast('vent'); expect(heat()).toBe(0); const b = runStats().branch; expect([b.vents, Math.round(b.ventHeat)]).toEqual([1, 60]);
  });
  it('costs nothing, is armoured all through, throws up by the heat and interrupts a wind-up', () => {
    expect([S.vent.mp, S.vent.cd, S.vent.armor, R.heavy]).toEqual([0, 4, true, true]);
    const up = (v: number): number => { fresh(); const m = foe(340); setHeat(v); press('vent' as 'atk'); let z = 0; for (let i = 0; i < 60; i++) { tick(STEP); z = Math.max(z, m.z); } return z; };
    expect(up(0)).toBe(0); expect(up(95)).toBeGreaterThan(up(40)); expect(up(40)).toBeGreaterThan(0);
    fresh(); const b = makeMon('boss', 340, 224, 'hawk'); W.ents.push(b); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.inv = 0; setHeat(50); press('vent' as 'atk'); let seen = false; for (let i = 0; i < 30; i++) { tick(STEP); seen ||= b.state === 'interrupted'; } expect(seen).toBe(true);
  });
  it('locked, it counts as half the heat with no bonus, and frees the 重火器 at once', () => {
    fresh(); const m = foe(340); setHeat(99.9); cast('bigShot'); m.x = 340; m.y = 224; m.z = 0; expect(heatNow()!.lock).toBeGreaterThan(0); const hp = m.hp; cast('vent'); const half = hp - m.hp;
    expect(half / vented(0)).toBeCloseTo(3.25, 0); fresh(); setHeat(99.9); cast('bigShot'); cast('vent'); expect(heatNow()).toEqual({ v: 0, max: 100, lock: 0, red: 0 }); expect(castable('flamer')).toBe(true);
  });
  it('is only 重炮手\'s', () => { setBranch(null); press('vent' as 'atk'); tick(STEP); expect(hero().mkey).toBeNull(); });
});

describe('its words, the save, the bots', () => {
  it('the skill info: the blow from cold to full as the fight deals it; how much each 重火器 heats, only for 重炮手; the passive\'s numbers now', () => {
    const text = (k: string, b: BranchId | null = save.branch): string[] => skillInfo(k, b)!.lines.map((l) => l.text);
    const v = skillInfo('vent')!; expect(v.parts.map((p) => p.mult)).toEqual([1, 6.5]); expect(v.parts[0].dmg).toBe(vented(0)); expect(Math.abs(v.parts[1].dmg - vented(99.999))).toBeLessThanOrEqual(1);
    fresh(); setHeat(60); expect(skillInfo('vent')!.parts).toEqual(v.parts); // the same however hot now
    expect(text('vent')).toEqual(expect.arrayContaining(['重炮手 · 其他 · 物理', '来源：拜师时奥托教', '热量越高，圈越大，越疼。', '热量清零。', '过热时也能放，只有一半的劲。', '冷却：4 秒', '霸体：整个动作']));
    expect(text('bigShot')).toContain('每发热量 +38。'); expect(text('flamer')).toContain('喷完热量 +58.5。');
    expect(passiveInfo('cannon', '过热')!.lines.map((l) => l.text)).toEqual(['重炮手 · 被动', '重火器开火会发热。越热，伤害越高。', '现在热量 60：伤害 +24%。', '热量满了，重火器锁住 3 秒。', '不开重火器，热量自己往下掉。', '别派的基础技能不吃这个被动。']);
    setBranch(null); expect(text('bigShot').join()).not.toContain('热量'); expect(passiveInfo('cannon', '过热')!.lines[2].text).toBe('现在热量 0：伤害 +0%。');
  });
  it('a save keeps the branch; version 6 to 7 writes only the number', () => {
    save.branch = 'cannon'; fixSave(); expect(save.branch).toBe('cannon');
    const r = { v: 6, slots: [{ cls: 'gunner', lv: 30, cleared: 5, bar: [null], fresh: [] }] }; expect(upgrade(r, 6, STEPS.slice(0, 7))).toEqual({ ...r, v: 7 });
  });
  it('the bots let it out hot or locked with somebody near, and never fire the shot that would lock it', () => {
    foe(330); setHeat(90); expect(gunPick(hero())).toBe('vent'); setHeat(50); expect(gunPick(hero())).not.toBe('vent');
    setHeat(65); hero().cds.vent = 9; for (const k of ['windup', 'turret', 'grenade', 'spinKick', 'flamer', 'hover', 'fanfire', 'kick', 'scatter', 'gatling', 'mortar', 'starCannon']) hero().cds[k] = 9;
    expect(gunPick(hero())).toBeNull(); setHeat(60); expect(gunPick(hero())).toBe('bigShot'); hero().cds.vent = 0;
    W.ents.length = 0; foe(520); setHeat(90); expect(gunPick(hero())).not.toBe('vent'); expect(game.dojo).toBeTruthy();
  });
});
