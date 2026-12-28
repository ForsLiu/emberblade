// BACKLOG 218 (SPEC M8 三个觉醒的数, docs/CLASS.md 重炮手的觉醒技): 天降重装, the second half. 地毯轰炸 (how many by the heat, near to far and
// back, the heat gone, the state going on, 霸体 all along); every line of the reaction table; how hot a salvo of the four gets; the arms of a
// frame thrown over; the bots. (The 修炼场's sequence: tests/sim/gunner218.test.ts.)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { heatNow, setHeat } from '../../src/logic/heat';
import { statusOf } from '../../src/logic/status';
import { armBusy, armsNow, bombsAt, isArm, newestCast, sinceShoulder, suitNow } from '../../src/logic/exosuit';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { gunPick } from '../../src/logic/gunBot';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import type { Mon, MortarProj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, X = S.exosuit, U = X.awaken!.suit!, C = X.unleash!.carpet!, ARMS = ['bigShot', 'flamer', 'gatling', 'mortar'] as const;
const hero = () => W.hero!, heat = (): number => heatNow()!.v, run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId = 'cannon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b); setHeroLv(40);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e5, maxMp: 1e5 }); overrideRandom(() => 0.5);
}
function foe(x: number, y = 224, over: Partial<Mon> = {}): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0, speed: 0, ...over }); W.ents.push(m); return m; }
const lost = (m: Mon): number => 1e9 - m.hp;
function tap(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); }
function suit(): void { tap('exosuit'); for (let i = 0; i < 90 && (hero().state !== 'idle' || i < 40); i++) tick(STEP); expect(hero().state).toBe('idle'); expect(suitNow()).not.toBeNull(); }
/** The 解放 pressed, and the step it begins with. */
const bomb = (): void => { tap('exosuit'); tick(STEP); };
const bombs = (): MortarProj[] => W.projs.filter((p): p is MortarProj => p.k === 'mortar' && !!p.drop), shells = (): MortarProj[] => W.projs.filter((p): p is MortarProj => p.k === 'mortar' && !!p.at);
const blow = (by: object = { team: 1, atk: 10, lv: 1 }): void => { hitTarget(by as Mon, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); };

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('地毯轰炸', () => {
  it('10 bombs cold, one more for every 10 of the heat; the heat is gone at once, locked or not; no cost', () => {
    for (const [v, n] of [[0, 10], [9, 10], [55, 15], [99, 19], [100, 20]]) { fresh(); suit(); setHeat(v); const mp = hero().mp; bomb(); expect(bombs(), `heat ${v}`).toHaveLength(n); expect(bombsAt(C, v)).toBe(n); expect(heat()).toBe(0); expect(hero().mp).toBeGreaterThanOrEqual(mp); }
    fresh(); suit(); setHeat(95); tap('bigShot'); run(0.4); expect(heatNow()!.lock).toBeGreaterThan(0); bomb(); expect(heatNow()).toMatchObject({ v: 0, lock: 0 }); expect(bombs().length).toBeGreaterThan(15); run(1); setHeat(0); tap('gatling'); expect(armsNow().map((r) => r.k)).toContain('gatling');
  });
  it('every 重火器 is ready again at once, 星光炮 too, any other skill is not (BACKLOG 228, 242)', () => {
    suit(); for (const k of [...suitNow()!.arms, 'starCannon', 'grenade', 'vent']) hero().cds[k] = 8; bomb(); for (const k of [...suitNow()!.arms, 'starCannon']) expect(hero().cds[k], k).toBeLessThanOrEqual(0);
    for (const k of ['grenade', 'vent']) expect(hero().cds[k], k).toBeGreaterThan(7); expect(skillInfo('exosuit')!.lines.map((l) => l.text)).toContain('轰炸时，重火器冷却清零。');
  });
  it('a 加特林 still sweeping as it begins: its cooldown stays over, and pressed again it waits for the arm to be done (BACKLOG 228)', () => {
    suit(); setHeat(0); tap('gatling'); run(0.3); expect(armBusy('gatling')).toBe(true); expect(hero().cds.gatling).toBeGreaterThan(1); const first = armsNow()[0]; bomb();
    for (let i = 0; i < 240 && armsNow().includes(first); i++) { expect(hero().cds.gatling).toBeLessThanOrEqual(0); press('gatling'); tick(STEP); expect(armsNow().filter((r) => r.k === 'gatling').length).toBeLessThan(2); }
    run(0.05); expect(armBusy('gatling')).toBe(true); expect(hero().cds.gatling).toBeGreaterThan(1);
  });
  it('from 40 px in front out to 360 and back, 0.09 s apart, on his row, the way he faced; the last a bigger one', () => {
    for (const face of [1, -1]) {
      fresh(); hero().x = 500; hero().face = face; suit(); setHeat(100); bomb(); const l = bombs(), at = l.map((p) => (p.x - 500) * face), top = at.indexOf(Math.max(...at));
      expect(at[0]).toBeCloseTo(C.near, 5); expect(at[at.length - 1]).toBeCloseTo(C.near, 5); expect(at[top]).toBeGreaterThan(C.far - 20); expect(at[top]).toBeLessThanOrEqual(C.far); expect(top).toBeGreaterThan(7); expect(top).toBeLessThan(12);
      for (let i = 1; i < l.length; i++) { expect(l[i].T - l[i - 1].T).toBeCloseTo(0.09, 5); if (i !== top && i !== top + 1) expect(Math.sign(at[i] - at[i - 1])).toBe(i <= top ? 1 : -1); }
      expect(l.map((p) => p.drop)).toEqual([...Array(l.length - 1).fill('small'), 'big']); expect(l.every((p) => p.y === hero().y)).toBe(true);
    }
  });
  it('each strikes for what the skill page says; the last hardest, throwing them up; near and far are struck twice at least, behind him and off the row not', () => {
    suit(); hero().y = 200; W.D.branches.cannon.core!.heat!.per = 0; setHeat(0); const [bomb, last] = skillInfo('exosuit')!.parts.slice(-2); expect([bomb.part, bomb.n, last.part]).toEqual(['轰炸', 9, '最后一下']);
    const a = foe(500, 200), end = Object.assign(makeMon('skeleton', 345, 200), { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, speed: 0 }) as Mon, back = foe(180, 200), row = foe(500, 240); W.ents.push(end); go(end, 'idle'); tap('exosuit'); let z = 0; for (let i = 0; i < 150; i++) { tick(STEP); z = Math.max(z, end.z); }
    expect(lost(a) % bomb.dmg).toBe(0); expect(lost(a)).toBeGreaterThanOrEqual(2 * bomb.dmg); expect((lost(end) - last.dmg) % bomb.dmg).toBe(0); expect(lost(end)).toBeGreaterThan(last.dmg); expect(z).toBeGreaterThan(20); expect([lost(back), lost(row)]).toEqual([0, 0]);
    expect(runStats().moves['exosuit.unleash']?.uses).toBe(1);
  });
  it('hot, the skill page still writes what each strikes for: the heat is gone before they fall', () => {
    suit(); const m = foe(520); setHeat(90); const p = skillInfo('exosuit')!.parts.find((q) => q.part === '轰炸')!; expect(p.n).toBe(18); bomb(); run(3); expect(lost(m)).toBeGreaterThan(0); expect(lost(m) % p.dmg).toBe(0);
  });
  it('another branch taken in the middle of it: no second load of bombs', () => { for (const b of ['clock', 'cannon'] as const) { fresh(); suit(); setHeat(80); bomb(); run(0.6); const n = bombs().length; expect(n).toBeGreaterThan(5); setBranch(b); run(0.1); expect(bombs().length).toBeLessThanOrEqual(n); } });
  it('by a wall: out to it and back, not a heap at its foot', () => { suit(); hero().x = 900; setHeat(100); bomb(); expect(new Set(bombs().map((p) => Math.round(p.x))).size).toBeGreaterThan(9); });
  it('hotter, it does more', () => { const at = (v: number): number => { fresh(); suit(); W.D.branches.cannon.core!.heat!.per = 0; const l = [360, 440, 520, 600].map((x) => foe(x)); setHeat(v); tap('exosuit'); run(3); return l.reduce((s, m) => s + lost(m), 0); }; expect(at(100)).toBeGreaterThan(at(0) * 1.25); });
  it('霸体 from its first moment to its last, as statusOf has it: a hit lands and does not stop it, nothing after; walls keep the bombs in', () => {
    suit(); hero().x = 960; setHeat(60); bomb(); let n = 0; for (const p of bombs()) expect(p.x).toBeLessThanOrEqual(1040);
    while (hero().mkey === 'exosuit') { expect(statusOf(hero())).toBe('armor'); if (n++ % 20 === 5) { const hp = hero().hp; blow(); expect(hero().hp).toBeLessThan(hp); hero().hp = hero().maxHp; } tick(STEP); if (n > 400) throw new Error('never ends'); }
    expect(n * STEP).toBeGreaterThan(1.7); run(0.1); expect(statusOf(hero())).toBeNull();
  });
  it('the state runs on as it would have, the frame and its arms with it; once a state', () => {
    suit(); setHeat(50); const left = awakeNow()!.left, t = game.atime; tap('exosuit'); tap('mortar'); expect(armsNow().map((r) => r.k)).toEqual(['mortar']); expect(hero().move!.name).toBe('地毯轰炸'); run(2.4); expect(suitNow()).not.toBeNull(); expect(awakeNow()!.left).toBeCloseTo(left - (game.atime - t), 4);
    setHeat(80); tap('exosuit'); expect(hero().mkey).toBeNull(); expect(bombs()).toHaveLength(0); expect(heat()).toBeGreaterThan(70); expect(awakeStats()).toMatchObject({ opens: 1, releases: 1 });
  });
  it('the state over in the middle of it: every bomb still comes down', () => { suit(); const m = foe(345); setHeat(0); awakeNow()!.left = 0.2; tap('exosuit'); run(0.4); expect(suitNow()).toBeNull(); expect(bombs().length).toBeGreaterThan(5); run(2); expect(bombs()).toHaveLength(0); expect(lost(m)).toBeGreaterThan(0); });
});

describe('the reaction table, line by line', () => {
  it('加农炮, 火焰喷射器, 加特林, 迫击炮: an arm\'s, no shell off the shoulder', () => { suit(); foe(380); for (const k of ARMS) { expect(isArm(k)).toBe(true); tap(k); } let n = 0; for (let i = 0; i < 60; i++) { tick(STEP); n += shells().length; } expect(n).toBe(0); });
  it('星光炮: still his own, its light 1.6 times as deep', () => {
    const deep = (on: boolean): number => { fresh(); if (on) suit(); inp.held.starCannon = true; tap('starCannon'); run(0.1); expect(hero().state).toBe('charge'); inp.held.starCannon = false; run(0.05); expect(hero().mkey).toBe('starCannon'); return hero().move!.hits![0].box[2]; };
    expect(deep(true) / deep(false)).toBeCloseTo(1.6, 5); deep(true); expect(awakeStats().reacts.starCannon).toBe(1);
    const off = (on: boolean): number => { fresh(); if (on) suit(); const m = foe(500, 224 + 20); inp.held.starCannon = true; tap('starCannon'); inp.held.starCannon = false; run(0.4); return lost(m); }; expect(off(false)).toBe(0); expect(off(true)).toBeGreaterThan(0);
  });
  it('排热冲击: 1.4 times as wide, and he goes up a little; down again before it is over; no shell', () => {
    const at = (on: boolean, d: number): [number, number, number] => { fresh(); if (on) suit(); setHeat(100); const m = foe(300 + d); let z = 0, n = 0; tap('vent'); for (let i = 0; i < 60; i++) { tick(STEP); if (hero().mkey === 'vent') z = Math.max(z, hero().z); n += shells().length; } expect(hero().z).toBe(0); expect(hero().state).toBe('idle'); return [lost(m), z, n]; };
    expect(at(false, 145)[0]).toBe(0); const [d, z, n] = at(true, 145); expect(d).toBeGreaterThan(0); expect(z).toBeGreaterThan(4); expect(z).toBeLessThan(16); expect(n).toBe(0); expect(at(false, 60)[1]).toBe(0); expect(at(true, 175)[0]).toBe(0); expect(at(true, 145)[0]).toBe(d); expect(heat()).toBe(0);
  });
  it('上踢, 散弹, 手雷, 快枪 and the other branches\': the gun on the shoulder adds one shell, at the nearest whichever side, no heat', () => {
    const dmg = ((): number => { suit(); return skillInfo('exosuit')!.parts.find((p) => p.part === '肩炮')!.dmg; })();
    for (const k of ['kick', 'scatter', 'grenade', 'fanfire', 'windup', 'turret', 'spinKick', 'hover']) {
      fresh(); suit(); const m = foe(180), far = foe(620); setHeat(0); tap(k); let n = 0; const seen = new Set<object>(); for (let i = 0; i < 40; i++) { tick(STEP); for (const p of shells()) if (!seen.has(p)) { seen.add(p); n++; } }
      expect(n, k).toBe(1); expect(runStats().moves.exosuit.dmg - 0, k).toBe(dmg); expect(lost(m), k).toBeGreaterThanOrEqual(dmg); expect(lost(far), k).toBeLessThan(dmg * 5); expect(heat(), k).toBe(0); expect(awakeStats().reacts[k], k).toBe(1);
    }
  });
  it('its number is of the moment the skill was used: a boss that stops to talk before the shell goes does not count it', () => { suit(); foe(400); tap('kick'); const c = newestCast(hero()); run(0.15); expect(shells()).toHaveLength(1); expect(shells()[0].cast).toBe(c); expect(newestCast(hero())).toBe(c); });
  it('nobody within reach: none; without the frame: none', () => { suit(); foe(700); tap('kick'); run(0.4); expect(sinceShoulder()).toBe(Infinity); fresh(); foe(400); tap('kick'); run(0.4); expect(sinceShoulder()).toBe(Infinity); });
  it('it goes after whom it was sent, and strikes those by them too', () => { suit(); const m = foe(400), by = foe(425); tap('kick'); run(0.2); expect(shells()).toHaveLength(1); m.x += 60; by.x += 60; run(0.4); expect(lost(m)).toBeGreaterThan(0); expect(lost(by)).toBe(lost(m)); });
  it('完美格挡: two at whoever struck, not the nearest; a bullet\'s: none', () => {
    suit(); const near = foe(350), who = foe(480); inp.held.guard = true; tap('guard'); expect(hero().state).toBe('guard'); blow(who); inp.held.guard = false; expect(runStats().guard.perfect).toBe(1); run(0.8); const d = skillInfo('exosuit')!.parts.find((p) => p.part === '肩炮')!.dmg;
    expect(lost(who)).toBe(2 * d); expect(lost(near)).toBe(0); expect(awakeStats().reacts.guard).toBe(1);
    fresh(); suit(); const m = foe(350); inp.held.guard = true; tap('guard'); blow(); inp.held.guard = false; expect(runStats().guard.perfect).toBe(1); run(0.8); expect(lost(m)).toBe(0);
  });
  it('后跳, 前滚翻, 普攻, the 觉醒技 itself and its 解放: no shell', () => { suit(); foe(345); for (const k of ['back', 'roll', 'atk', 'exosuit']) { hero().backCd = 0; press(k as 'atk'); run(k === 'exosuit' ? 2 : 0.7); } expect(sinceShoulder()).toBe(Infinity); });
});

describe('the heat of a salvo', () => {
  it('the four pressed one after the other: hot (75 and more), and a moment at least to press 地毯轰炸 before it locks', () => {
    for (const gap of [0.1, 0.3]) for (const l of [[...ARMS], [...ARMS].reverse()]) {
      fresh(); suit(); setHeat(0); let top = 0, hot = 0, n = 0; for (let i = 0; i < 240; i++) { if (n < 4 && i * STEP >= n * gap - 1e-9) press(l[n++]); tick(STEP); top = Math.max(top, heat()); if (heat() >= 70 && heatNow()!.lock <= 0) hot++; }
      expect(top, `${gap} ${l}`).toBeGreaterThanOrEqual(75); expect(hot * STEP, `${gap} ${l}`).toBeGreaterThan(1);
    }
  });
  it('the skill page writes what an arm heats him by; back in his own hands, all of it', () => { const t = (k: string): string => skillInfo(k)!.lines.map((l) => l.text).join(); expect(t('bigShot')).toContain('每发热量 +38'); suit(); expect(t('bigShot')).toContain(`每发热量 +${Number((38 * U.share).toFixed(2))}`); expect(t('starCannon')).toContain('热量 +30'); });
});

describe('thrown over', () => {
  it('the arms hold their fire while he is in the air or on the floor, and go on once he stands', () => {
    suit(); foe(400); tap('gatling'); run(0.5); Object.assign(hero(), { state: 'down', st: 0, move: null, mkey: null }); const t = armsNow()[0].t; run(0.4); expect(hero().state).toBe('down'); expect(armsNow()[0].t).toBe(t); run(0.9); expect(hero().state).toBe('idle'); expect(armsNow()[0].t).toBeGreaterThan(t);
  });
});

describe('the bots', () => {
  it('the bots keep the heat for it: at 70, locked, or with 3 s left, somebody ahead on the row; then they let the heat out as before', () => {
    suit(); const m = foe(420); for (const k of Object.keys(S)) hero().cds[k] = 99; hero().cds.vent = 0; setHeat(60); expect(gunPick(hero())).toBeNull(); setHeat(72); expect(gunPick(hero())).toBe('exosuit'); m.y = 270; expect(gunPick(hero())).toBeNull(); m.y = 224; m.x = 200; expect(gunPick(hero())).toBeNull(); m.x = 360; setHeat(0); awakeNow()!.left = 2.5; expect(gunPick(hero())).toBe('exosuit'); awakeNow()!.left = 20; awakeNow()!.released = true; setHeat(72); expect(gunPick(hero())).toBe('vent');
  });
});
