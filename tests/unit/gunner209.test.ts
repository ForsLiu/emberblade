// BACKLOG 209 (SPEC M8 8., 枪手技能总表 and 三派的核心数, docs/CLASS.md 双枪客): 双枪 (twelve shots, two a press, harder from close by),
// 换弹 (five cells, the middle by pressing it again; key, touch and pad), what each of the five kinds does, flying or in a box;
// nobody else has any of it; the bots, the words, the save.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { AMMO, clone, DEFAULT_DATA, type AmmoId, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, startDojo, tick, update } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { padFight, REST } from '../../src/logic/pad';
import { setBranch } from '../../src/logic/branch';
import { heroAmmo, setAmmo } from '../../src/logic/ammo';
import { magNow } from '../../src/logic/gunner';
import { has, slowLayers } from '../../src/logic/afflict';
import { heroPctCap } from '../../src/logic/damage';
import { closeSwap, pickCells, pickKey, pickWeapon, selectAgain, selectDir, selectKey, swapOpen, weaponAt } from '../../src/logic/swap';
import { gunPick } from '../../src/logic/gunBot';
import { classStats } from '../../src/logic/heroStats';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { fixSave } from '../../src/logic/gear';
import { STEPS, upgrade } from '../../src/logic/saveVersion';
import type { Mon } from '../../src/logic/types';

const C = DEFAULT_DATA.branches.pistol.core!, T = C.twin!, A = C.ammo!, PANEL = DEFAULT_DATA.skills.ammo.panel!, G = DEFAULT_DATA.moves.gunner;
const hero = () => W.hero!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId | null = 'pistol'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; closeSwap();
  Object.assign(save, newSave('gunner'), { started: true, lv: 30 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b);
  W.ents.length = 0; W.projs.length = 0; Object.assign(hero(), { x: 300, y: 224, face: 1 }); overrideRandom(() => 0.5); inp.pad = null; inp.buf = null; inp.held = {};
}
function foe(x: number, y = 224, over: Partial<Mon> = {}): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0, ...over }); W.ents.push(m); return m; }
function boss(x: number): Mon { const b = makeMon('boss', x, 224, 'hawk'); W.ents.push(b); go(b, 'idle'); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9, cd: 99, pdef: 0, mdef: 0 }); return b; }
/** Puts `k` on the bar if it is not. */
const onBar = (k: string): void => { if (!save.bar.includes(k)) save.bar[13] = k; };
function cast(k: string): void { onBar(k); Object.assign(hero(), { mp: 1e4, state: 'idle', move: null, mkey: null, x: 300, y: 224, z: 0, face: 1 }); hero().cds[k] = 0; press(k as 'atk'); tick(STEP); expect(hero().mkey, k).toBe(k); for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP); }
/** One press of 普攻 from a standing start, its two bullets flown out. */
function shot(): void { Object.assign(hero(), { state: 'idle', move: null, mkey: null, x: 300, y: 224, face: 1 }); press('atk'); run(0.5); }
const lost = (m: Mon): number => 1e9 - m.hp;
const open = (): void => { onBar('ammo'); hero().cds.ammo = 0; Object.assign(hero(), { state: 'idle', move: null, mkey: null }); press('ammo' as 'atk'); tick(STEP); expect(swapOpen()).toBe(true); };
/** What one bullet of 点射 deals with nothing added. */
const plain = (): number => { fresh(null); const m = foe(500); W.D.moves.gunner.atk1.shots![0].mult = T.mult.atk1; shot(); const d = lost(m); fresh(); return d; };

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); closeSwap(); endDojo(); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('双枪', () => {
  it('twelve shots, two a press; six presses empty it, a roll fills all twelve', () => {
    expect(magNow()).toEqual({ left: 12, n: 12, load: null }); shot(); expect(magNow()!.left).toBe(10);
    inp.held.atk = true; for (let i = 0; i < 400 && magNow()!.left; i++) tick(STEP); inp.held.atk = false; expect(hero().mkey?.startsWith('atk')).toBe(true); expect(magNow()!.left).toBe(0);
    run(0.5); Object.assign(hero(), { backCd: 0 }); press('roll'); tick(STEP); expect(magNow()!.left).toBe(12);
  });
  it('点射, 连射 and 重弹 are two bullets each; the numbers of the table', () => {
    expect(T).toEqual({ mag: 12, moveAtk: 0.85, gap: 0.05, stop: 0.02, mult: { atk1: 0.4, atk2: 0.4, atk3: 0.67 }, fan: 0.56, near: 90, up: 0.15 });
    setAmmo('burst'); const one = plain(); setAmmo('burst'); const m = foe(500); shot(); expect(lost(m)).toBe(one * 2);
  });
  it('快枪: twelve lighter shots; the info says so', () => {
    setAmmo('burst'); const m = foe(440); cast('fanfire'); const P = skillInfo('fanfire')!.parts[0]; expect([P.n, P.mult]).toEqual([12, 0.56]); run(0.5); expect(runStats().moves.fanfire.dmg).toBe(lost(m)); expect(Math.abs(lost(m) - 12 * P.dmg)).toBeLessThan(2); expect(magNow()!.left).toBe(12);
  });
  it('walks at 0.85 of its pace while it shoots', () => { inp.pad = { x: 1, y: 0, run: false }; inp.held.atk = true; run(0.1); const x = hero().x; run(0.1); expect((hero().x - x) / 0.1).toBeCloseTo(W.D.hero.walk * 0.85, 0); expect(G.moveAtk).toBe(0.5); });
  it('bullets deal 15 % more within 90 px, and only bullets do; the part from close by is counted', () => {
    const at = (x: number, k: string): number => { fresh(); setAmmo('burst'); W.D.moves.gunner.atk1.shots![0].range = 900; W.D.branches.pistol.core!.twin!.mult.atk1 = 4500; W.D.skills.kick.hits![0].box[1] = 400; const m = foe(x); if (k === 'atk') shot(); else cast(k); return lost(m); };
    const w = foe(0).w; expect(at(300 + 90 + w / 2 - 1, 'atk') / at(300 + 90 + w / 2 + 6, 'atk')).toBeCloseTo(1.15, 3); expect(at(340, 'kick')).toBe(at(500, 'kick'));
    fresh(); setAmmo('burst'); const a = foe(360); shot(); expect(runStats().branch.nearDmg).toBe(lost(a)); a.x = 480; shot(); expect(runStats().branch.nearDmg).toBeLessThan(lost(a));
  });
  it('his agility grows by 2 more a level', () => expect(classStats(30, 'gunner', 'pistol').agi - classStats(30, 'gunner', null).agi).toBe(58));
});

describe('换弹', () => {
  it('time slows, five cells; a kind goes in, both 弹巢 are full, a second of cooldown', () => {
    expect(heroAmmo()).toBe('fire'); shot(); shot(); expect(magNow()!.left).toBe(8); open(); expect(pickCells().map((c) => [c.id, c.name, c.dir])).toEqual([['fire', '燃烧弹', 'up'], ['glue', '黏胶弹', 'left'], ['burst', '爆裂弹', 'down'], ['pierce', '穿甲弹', 'right'], ['bounce', '跳弹', 'mid']]);
    expect([PANEL.slow, PANEL.open]).toEqual([0.25, 1.2]); expect(pickWeapon('glue')).toBe(true); expect([heroAmmo(), swapOpen(), magNow()!.left, hero().cds.ammo]).toEqual(['glue', false, 12, 1]);
    expect(runStats().branch.ammoSwaps).toBe(1); expect(runStats().moves.ammo.uses).toBe(1); run(1); expect(runStats().branch.ammoT.glue).toBeCloseTo(1, 1);
  });
  it('W A S D and the arrows pick the four, 换弹\'s own key the middle; on the pad the cross and the button again; a finger\'s second tap', () => {
    const keys: [string, AmmoId][] = [['KeyW', 'fire'], ['KeyA', 'glue'], ['KeyS', 'burst'], ['KeyD', 'pierce'], ['ArrowUp', 'fire'], ['ArrowLeft', 'glue'], ['ArrowDown', 'burst'], ['ArrowRight', 'pierce']];
    save.bar.fill(null); save.bar[9] = 'ammo'; const own = W.D.skillbar.keys[9][0]; expect(pickKey('bounce')).toBe(W.D.skillbar.labels[9]);
    for (const [code, id] of [...keys, [own, 'bounce'] as [string, AmmoId]]) { fresh(); save.bar.fill(null); save.bar[9] = 'ammo'; setAmmo(id === 'fire' ? 'glue' : 'fire'); open(); expect(selectKey(code), code).toBe(true); expect(heroAmmo(), code).toBe(id); expect(swapOpen()).toBe(false); }
    fresh(); open(); expect(selectDir('right')).toBe(true); expect(heroAmmo()).toBe('pierce');
    fresh(); save.bar.fill(null); const P = W.D.pad, g = P.groups[0]; save.bar[g.slots[0]] = 'ammo'; const pad = (...b: number[]) => ({ x: 0, y: 0, down: Array.from({ length: 17 }, (_, i) => b.includes(i)) }), hold = pad(g.hold), both = pad(g.hold, P.faces[0]);
    padFight(REST, hold, true, 0); padFight(hold, both, true, 10); tick(STEP); expect(swapOpen()).toBe(true); padFight(both, hold, true, 20); padFight(hold, both, true, 30); expect(heroAmmo()).toBe('bounce'); padFight(both, REST, true, 40);
    fresh(); expect(selectAgain('ammo')).toBe(false); open(); expect(selectAgain('kick')).toBe(false); expect(selectAgain('ammo')).toBe(true); expect(heroAmmo()).toBe('bounce');
  });
  it('with 换弹 on the A key, A is the middle one and its cell writes A; 黏胶弹 writes the arrow and is still there', () => {
    save.bar.fill(null); const i = W.D.skillbar.keys.findIndex((k) => k.includes('KeyA')); save.bar[i] = 'ammo'; expect(weaponAt('KeyA')).toBe('bounce'); expect(pickKey('bounce')).toBe('A'); expect(pickKey('glue')).not.toBe('A'); expect(weaponAt('ArrowLeft')).toBe('glue');
  });
  it('pressed twice while the hero is still busy: the middle one as soon as the panel opens; a direction then is kept too', () => {
    onBar('ammo'); press('atk'); run(0.1); press('ammo' as 'atk'); expect(selectAgain('ammo')).toBe(true); run(0.4); expect(heroAmmo()).toBe('bounce'); expect(swapOpen()).toBe(false);
    fresh(); onBar('ammo'); press('atk'); run(0.1); press('ammo' as 'atk'); expect(selectKey('ArrowRight')).toBe(true); run(0.4); expect(heroAmmo()).toBe('pierce');
  });
  it('the kind already in, or 1.2 s without a pick: shut, nothing changed, no cooldown', () => {
    shot(); open(); expect(pickWeapon('fire')).toBe(false); expect([swapOpen(), hero().cds.ammo, magNow()!.left]).toEqual([false, 0, 10]); expect(runStats().branch.ammoSwaps).toBe(0);
    open(); const n = Math.ceil(PANEL.open / STEP) + 2; for (let i = 0; i < n; i++) tick(STEP); expect(swapOpen()).toBe(false); expect(heroAmmo()).toBe('fire');
  });
  it('the first bullet after it is twice as strong, once: flying, or a blow of the box', () => {
    const one = plain(); setAmmo('fire'); const m = foe(500); open(); pickWeapon('burst'); shot(); expect(Math.abs(lost(m) - one * 3)).toBeLessThanOrEqual(1); const h = m.hp; shot(); expect(h - m.hp).toBe(one * 2);
    const blow = (first: boolean): number => { fresh(); setAmmo('fire'); const e = foe(400); if (first) { open(); pickWeapon('burst'); } else setAmmo('burst'); cast('scatter'); return lost(e); }; expect(blow(true) / blow(false)).toBeCloseTo(2, 1);
  });
  it('a new run, another branch: 燃烧弹 again; nobody else can call it or has a kind loaded', () => {
    setAmmo('pierce'); setBranch('pistol'); expect(heroAmmo()).toBe('fire'); endDojo(); Object.assign(save, { cleared: 5, branch: 'pistol' }); game.dungeon = 0; resetRun(); setAmmo('pierce'); resetRun(); expect(heroAmmo()).toBe('fire');
    for (const b of [null, 'cannon', 'clock'] as const) { fresh(b); expect(heroAmmo()).toBeNull(); expect(magNow()!.n).toBe(6); save.bar[13] = 'ammo'; press('ammo' as 'atk'); tick(STEP); expect(swapOpen()).toBe(false); const m = foe(400); shot(); expect(m.fx?.burn).toBeUndefined(); cast('fanfire'); run(0.4); expect(m.fx?.burn).toBeUndefined(); }
  });
});

describe('五种子弹', () => {
  it('every 枪术 fires the kind loaded: 点射, 滑铲\'s shot, 跃射, 散弹, 快枪, 回旋踢射, 滞空射击; the 枪托, 上踢, 手雷 and 加农炮 do not', () => {
    for (const k of ['scatter', 'fanfire', 'spinKick', 'hover']) { fresh(); const m = foe(345); cast(k); run(0.3); expect(has(m, 'burn'), k).toBe(true); }
    fresh(); const a = foe(400); shot(); expect(has(a, 'burn')).toBe(true);
    fresh(); const s = foe(380); inp.pad = { x: 1, y: 0, run: true }; tick(STEP); tick(STEP); press('atk'); tick(STEP); expect(hero().mkey).toBe('dash'); inp.pad = null; run(0.6); expect(has(s, 'burn')).toBe(true);
    fresh(); const j = foe(350); press('jump'); run(0.15); press('atk'); run(0.35); expect(runStats().moves.air.dmg).toBeGreaterThan(0); expect(has(j, 'burn')).toBe(true);
    for (const k of ['kick', 'grenade', 'bigShot']) { fresh(); const m = foe(k === 'grenade' ? 410 : 335); cast(k); run(1.2); expect(lost(m), k).toBeGreaterThan(0); expect(has(m, 'burn'), k).toBe(false); }
    fresh(); const b = foe(330); for (const k of ['atk1', 'atk2']) W.D.moves.gunner[k as 'atk1'].shots!.forEach((q) => { q.range = 1; }); press('atk'); inp.held.atk = true; for (let i = 0; i < 120 && hero().mkey !== 'atk3'; i++) tick(STEP); inp.held.atk = false; b.fx = {}; W.projs.length = 0; run(0.3); expect(runStats().moves.atk3.dmg).toBeGreaterThan(0); expect(has(b, 'burn')).toBe(false);
  });
  it('燃烧弹 burns, over and over the same burn', () => {
    const m = foe(420); shot(); shot(); expect(Object.keys(m.fx!)).toEqual(['burn']); const hp = m.hp; run(0.6); expect(m.hp).toBeLessThan(hp); expect(runStats().ways.dot).toBeGreaterThan(0);
  });
  it('黏胶弹 slows, a layer each 0.2 s at most, and holds fast at five; not while it is held', () => {
    setAmmo('glue'); const m = foe(420); shot(); expect(slowLayers(m)).toBe(1); // the two of a press come 0.05 s apart
    for (let i = 2; i <= 4; i++) { shot(); expect(slowLayers(m)).toBe(i); } shot(); expect(has(m, 'bind')).toBe(true); expect(slowLayers(m)).toBe(0); expect(has(m, 'freeze')).toBe(false); shot(); expect(slowLayers(m)).toBe(0);
  });
  it('黏胶弹 never holds a boss: it stays slowed', () => { setAmmo('glue'); const b = boss(420); for (let i = 0; i < 9; i++) { b.x = 420; shot(); } expect(has(b, 'bind')).toBe(false); expect(has(b, 'freeze')).toBe(false); expect(slowLayers(b)).toBe(A.glue.full - 1); });
  it('爆裂弹 goes off round the one it strikes: the others within 36 px take it, the one struck only the bullet', () => {
    setAmmo('burst'); const D = W.D.branches.pistol.core!; D.twin!.mult.atk1 = 400; D.ammo!.burst.blast.mult = A.burst.blast.mult! * 1000; /* big enough for the rounding not to show */ const m = foe(420), n = foe(440), far = foe(500); shot(); expect(A.burst.blast.mult).toBe(0.45); expect(lost(n) / lost(m)).toBeCloseTo(0.45 / 0.4, 3); /* the one struck: its two bullets and no blast */ expect(lost(far)).toBe(0);
  });
  it('穿甲弹 goes through a whole row and takes half a percent of what each has left, once in 0.2 s; the rest stop at the first', () => {
    setAmmo('pierce'); const row = [380, 420, 460].map((x) => foe(x, 224, { hp: 1e6, maxHp: 1e6 })); shot(); run(0.3); for (const m of row) expect(1e6 - m.hp).toBeGreaterThan(1e6 * A.pierce.pct * 0.99); for (const m of row) expect(1e6 - m.hp).toBeLessThan(1e6 * A.pierce.pct * 1.5);
    fresh(); setAmmo('fire'); const [a, b] = [foe(380), foe(460)]; shot(); expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBe(0);
  });
  it('what 穿甲弹 takes off a boss has the usual cap', () => { setAmmo('pierce'); boss(420); shot(); expect(runStats().ways.pct).toBeGreaterThan(0); expect(runStats().ways.pct).toBeLessThanOrEqual(Math.round(heroPctCap('atk1')) + 1); });
  it('跳弹 goes on to the nearest other within 120 px at 0.7 of its strength, once', () => {
    const one = plain(); setAmmo('bounce'); const m = foe(420), n = foe(420, 200), third = foe(500, 200), far = foe(560, 224); W.D.moves.gunner.atk1.shots![0].depth = 5; shot();
    expect(lost(m)).toBe(2 * one); expect(Math.abs(lost(n) - 2 * one * 0.7)).toBeLessThanOrEqual(1); expect([lost(third), lost(far)]).toEqual([0, 0]);
    fresh(); setAmmo('bounce'); const only = foe(420); foe(560); shot(); expect(lost(only)).toBe(2 * one); expect(lost(W.ents[1])).toBe(0);
  });
  it('the last bullet into one that falls still goes off and goes on', () => { for (const a of ['burst', 'bounce'] as const) { fresh(); setAmmo(a); foe(420, 224, { hp: 1 }); const n = foe(440, 224 - (a === 'bounce' ? 30 : 0)); shot(); expect(lost(n), a).toBeGreaterThan(0); } });
  it('everything it does counts as the move that fired it', () => { for (const a of AMMO) { fresh(); setAmmo(a); foe(400); foe(420); foe(440, 200); shot(); run(2.5); expect(Object.entries(runStats().moves).filter(([, v]) => v.dmg > 0).map(([k]) => k), a).toEqual(['atk1']); } });
});

describe('its words, the save, the bots', () => {
  const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
  it('the skill info and the passives', () => {
    expect(text('ammo')).toEqual(expect.arrayContaining(['双枪客 · 其他', '来源：拜师时杰西教', '弹出面板，选一种子弹。', '面板开着时，时间变慢。', '两把枪同时装满。', '换上以后的第一发，伤害 ×2。', '冷却：1 秒'])); expect(text('ammo')).not.toContain('换剑也算一次不同的技能。');
    setAmmo('glue'); expect(text('scatter')).toContain('现在装的是黏胶弹。'); expect(text('kick').join()).not.toContain('现在装的是'); expect(text('bigShot').join()).not.toContain('现在装的是');
    const say = (n: string): string[] => passiveInfo('pistol', n)!.lines.map((l) => l.text);
    expect(say('双枪')).toEqual(['双枪客 · 被动', '弹巢 12 发，每一下打两发。', '离敌人很近时，子弹伤害 +15%。', '走着打，几乎不减速。', '别派的基础技能不吃这个被动。']);
    expect(say('五种子弹')).toEqual(['双枪客 · 被动', '燃烧弹：灼烧 2.1 秒，每 0.5 秒掉一次，45%。', '· 现在 黏胶弹：每层减速 8.1%，叠满 5 层黏住 2.1 秒。', '爆裂弹：打中就炸，旁边的敌人挨 45%。', '穿甲弹：穿过一排，另带当前生命 0.5% 的掉血。', '跳弹：弹向旁边的敌人，伤害是这一发的 70%。', '别派的基础技能不吃这个被动。']);
    setBranch(null); expect(text('scatter').join()).not.toContain('现在装的是'); expect(say('五种子弹').join()).not.toContain('· 现在');
  });
  it('a save keeps the branch; version 8 to 9 writes only the number', () => {
    save.branch = 'pistol'; fixSave(); expect(save.branch).toBe('pistol');
    const r = { v: 8, slots: [{ cls: 'gunner', lv: 30, cleared: 5, bar: [null], fresh: [] }] }; expect(upgrade(r, 8, STEPS.slice(0, 9))).toEqual({ ...r, v: 9 });
  });
  it('the bots: 穿甲弹 for three in a row, 爆裂弹 for a bunch, 跳弹 for some apart, 燃烧弹 and 穿甲弹 by turns for one big one, four seconds between', () => {
    const pick = (): AmmoId | null => { onBar('ammo'); hero().cds.ammo = 0; hero().cds.twinChamber = 99; /* BACKLOG 220: his 觉醒技 would come first */ if (gunPick(hero()) !== 'ammo') return null; press('ammo' as 'atk'); update(STEP); /* as within a step: the bot asks and presses, the hero acts */ expect(swapOpen()).toBe(false); return heroAmmo(); };
    foe(340); foe(400); foe(460); expect(pick()).toBe('pierce'); expect(pick()).toBeNull();
    fresh(); foe(400, 205); foe(410, 224); foe(405, 240); expect(pick()).toBe('burst'); fresh(); foe(380, 200); foe(460, 240); expect(pick()).toBe('bounce'); fresh(); foe(400); expect(pick()).toBeNull();
    fresh(); boss(420); expect(pick()).toBe('pierce'); run(4.1); hero().x = 300; hero().face = 1; Object.assign(hero(), { state: 'idle', move: null, mkey: null }); expect(pick()).toBe('fire');
  });
  it('the 修炼场\'s sequence changes bullets', () => {
    let out: unknown = null; startRun({ seq: DEFAULT_DATA.dojo.seq.pistol.split(','), seconds: 20, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < 40 * 60 && !out; i++) tick(STEP);
    const b = runStats().branch; expect(out).not.toBeNull(); expect(b.ammoSwaps).toBeGreaterThanOrEqual(3); expect(b.ammoT.pierce).toBeGreaterThan(2); expect(runStats().ways.pct).toBeGreaterThan(0); expect(runStats().ways.dot).toBeGreaterThan(0);
  });
});
