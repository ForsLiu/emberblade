// BACKLOG 217 (SPEC M8 三个觉醒的数, docs/CLASS.md 重炮手的觉醒技): 天降重装, the first half. The box out of the sky and its blow; gliding,
// the longer 后跳 and 前滚翻 with their 无敌 as ever; the four 重火器 fired by its arms, all at once, while the hero walks, shoots, kicks and
// charges; hotter the more of them, a shorter lock that is only the arms'; the two cannons and the fist; its end; words, save, bots.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setAttrs, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { barName, setBranch } from '../../src/logic/branch';
import { heatLocks, heatNow, lockSecs, setHeat } from '../../src/logic/heat';
import { chargeNow } from '../../src/logic/draw';
import { statusOf } from '../../src/logic/status';
import { HERO_STOP } from '../../src/logic/saint';
import { heroSpeeds } from '../../src/logic/pace';
import { armsNow, isArm, newestCast, suitNow } from '../../src/logic/exosuit';
import { awakeKey, awakeNow, awakeStats, awakeTime } from '../../src/logic/awake';
import { epicsNow } from '../../src/logic/epics';
import { gunPick } from '../../src/logic/gunBot';
import { magNow } from '../../src/logic/gunner';
import { runStats } from '../../src/logic/stats';
import { multiHits, skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { STEPS, upgrade } from '../../src/logic/saveVersion';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, X = S.exosuit, U = X.awaken!.suit!, ARMS = ['bigShot', 'flamer', 'gatling', 'mortar'] as const, MV = DEFAULT_DATA.moves;
const hero = () => W.hero!, heat = (): number => heatNow()!.v;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId | null = 'cannon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b); setHeroLv(40);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e5, maxMp: 1e5 }); overrideRandom(() => 0.5);
}
/** Stands where it is put, never knocked about. */
function foe(x: number, y = 224, over: Partial<Mon> = {}): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0, speed: 0, ...over }); W.ents.push(m); return m; }
const lost = (m: Mon): number => 1e9 - m.hp;
/** Presses `k` once, whatever its cooldown. */
function tap(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); }
/** The frame on, the hero free again, nobody hurt by it yet. */
function suit(): void { tap('exosuit'); for (let i = 0; i < 90 && (hero().state !== 'idle' || i < 40); i++) tick(STEP); expect(hero().state).toBe('idle'); expect(suitNow()).not.toBeNull(); }
const walk = (x: number, r = false): void => { inp.pad = x ? { x, y: 0, run: r } : null; };
const blow = (): void => { hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); };

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('the box', () => {
  it('comes down 0.3 s in and strikes everyone within 110 px once, up and off; not beyond; the state 25 s from the press', () => {
    const a = foe(360, 224, { lm: 1, km: 1 }), b = foe(210), far = foe(440), row = foe(330, 254); hero().y = 200; for (const m of [a, b, far]) m.y = 200; tap('exosuit'); run(0.25); expect(suitNow()).toBeNull(); expect(lost(a)).toBe(0);
    let z = 0; for (let i = 0; i < 12; i++) { tick(STEP); z = Math.max(z, a.z); } expect(suitNow()).not.toBeNull(); expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBe(lost(a)); expect(z).toBeGreaterThan(5); expect([lost(far), lost(row)]).toEqual([0, 0]);
    const p = skillInfo('exosuit')!.parts[0]; expect([p.part, p.dmg]).toEqual(['落地', lost(b)]); run(0.5); expect(lost(b)).toBe(p.dmg);
    expect(awakeNow()!.time).toBe(awakeTime(X)); expect(X.awaken!.time).toBe(25); expect(hero().cds.exosuit).toBeGreaterThan(58);
  });
  it('nothing touches him while it comes down; over, the frame and its arms are gone; pressed again in the state it is the 解放, and the state runs on (218)', () => {
    tap('exosuit'); run(0.3); expect(statusOf(hero())).toBe('inv'); run(0.4); const left = awakeNow()!.left; hero().cds.exosuit = 0; press('exosuit' as 'atk'); run(0.1); expect(hero().move!.name).toBe('地毯轰炸'); expect(awakeNow()!.released).toBe(true); expect(awakeNow()!.left).toBeCloseTo(left - 0.1, 1); run(2.2); expect(suitNow()).not.toBeNull();
    awakeNow()!.left = 0.3; tap('gatling'); run(0.2); expect(armsNow()).toHaveLength(1); run(0.3); expect(suitNow()).toBeNull(); expect(armsNow()).toHaveLength(0); const n = runStats().moves.gatling.uses; run(0.5); expect(hero().state).toBe('idle'); expect(runStats().moves.gatling.uses).toBe(n);
  });
  it('is 重炮手\'s alone', () => { expect(awakeKey('cannon')).toBe('exosuit'); for (const b of ['clock', 'pistol'] as const) { fresh(b); tap('exosuit'); run(0.5); expect(awakeNow()).toBeNull(); } });
});

describe('火箭推进', () => {
  const far = (s: number, r = false): number => { hero().x = 300; walk(1, r); run(s); walk(0); return hero().x - 300; };
  it('walks and runs half as fast again', () => { const w = far(1), r = far(1, true); suit(); expect(far(1) / w).toBeCloseTo(1 + U.ms, 1); expect(far(1, true) / r).toBeCloseTo(1 + U.ms, 1); });
  it('后跳 and 前滚翻 carry him 1.4 times as far; 无敌 for exactly as long', () => {
    const go1 = (k: 'back' | 'roll'): [number, number] => { hero().backCd = 0; hero().x = 300; hero().face = 1; press(k); let inv = 0; for (let i = 0; i < 40; i++) { tick(STEP); if (statusOf(hero()) === 'inv') inv++; } return [Math.abs(hero().x - 300), inv]; };
    const a = go1('back'), b = go1('roll'); suit(); const c = go1('back'), d = go1('roll');
    expect(c[0] / a[0]).toBeGreaterThan(1.3); expect(c[0] / a[0]).toBeLessThan(1.45); expect(d[0] / b[0]).toBeGreaterThan(1.3); expect(d[0] / b[0]).toBeLessThan(1.45); expect([c[1], d[1]]).toEqual([a[1], b[1]]);
  });
});

describe('the arms', () => {
  it('all four fire at the same moment, and he walks, shoots, kicks and charges 星光炮 meanwhile', () => {
    suit(); const m = foe(350); for (const k of ARMS) tap(k); expect(armsNow().map((r) => r.k)).toEqual([...ARMS]); expect(hero().state).toBe('idle');
    walk(-1); run(0.1); expect(hero().state).toBe('walk'); expect(hero().x).toBeLessThan(300); walk(0); hero().face = 1; expect(armsNow()).toHaveLength(4);
    const atk = runStats().moves.atk1?.uses ?? 0; press('atk'); tick(STEP); expect(hero().mkey).toBe('atk1'); expect(runStats().moves.atk1.uses).toBe(atk + 1); expect(armsNow()).toHaveLength(4);
    tap('gatling'); // pressed again while it fires: nothing more
    expect(armsNow().filter((r) => r.k === 'gatling')).toHaveLength(1);
    run(0.35); hero().x = 320; tap('kick'); run(0.1); expect(hero().mkey).toBe('kick'); expect(armsNow().length).toBeGreaterThan(1); run(1.1);
    hero().cds.starCannon = 0; inp.held.starCannon = true; tap('starCannon'); expect(hero().state).toBe('charge'); run(0.2); setHeat(0); tap('gatling'); tap('bigShot'); run(0.1); expect(hero().state).toBe('charge'); expect(armsNow().some((r) => r.k === 'bigShot')).toBe(true); expect(armsNow().some((r) => r.k === 'gatling')).toBe(true); const p = chargeNow()!.p; run(0.1); expect(chargeNow()!.p).toBeGreaterThan(p); inp.held.starCannon = false; run(0.2); expect(hero().mkey).toBe('starCannon');
    run(2.5); expect(armsNow()).toHaveLength(0); for (const k of [...ARMS, 'atk1', 'kick', 'starCannon']) expect(runStats().moves[k].dmg, k).toBeGreaterThan(0); expect(lost(m)).toBeGreaterThan(0);
  });
  it('a press in the middle of any move of his, or in the air, goes off at once and breaks nothing', () => {
    suit(); for (const k of ['kick', 'vent', 'grenade'] as const) { tap(k); const c = hero().cast; tap('bigShot'); expect(hero().mkey, k).toBe(k); expect(hero().cast).toBe(c); expect(armsNow().map((r) => r.k)).toEqual(['bigShot']); run(1.2); expect(runStats().moves[k].uses).toBe(1); }
    expect(runStats().branch.vents).toBe(1); press('jump'); run(0.1); tap('bigShot'); expect(hero().state).toBe('jump'); expect(armsNow()).toHaveLength(1);
    run(1.5); blow(); expect(hero().state).toBe('hurt'); tap('bigShot'); expect(armsNow()).toHaveLength(0);
  });
  it('several called in one frame, or while a blow holds the game still: none is lost, nor the hero\'s own next move', () => {
    suit(); for (const k of ARMS) { hero().cds[k] = 0; press(k); } press('kick'); press('gatling'); tick(STEP); expect(armsNow().map((r) => r.k).sort()).toEqual([...ARMS].sort()); expect(hero().mkey).toBe('kick');
    run(3); setHeat(0); game.freeze = 0.08; for (const k of ['bigShot', 'mortar']) { hero().cds[k] = 0; press(k); } run(0.15); expect(armsNow().map((r) => r.k)).toEqual(['bigShot', 'mortar']);
  });
  it('加特林: one press, 2.5 s of it, a second\'s mana a second; they follow the way he faces and where he stands', () => {
    suit(); hero().mp = 100; const a = foe(400), b = foe(200); setHeat(0); tap('gatling'); run(1); expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBe(0); hero().face = -1; const n = lost(a); run(0.3); const n2 = lost(a); expect(n2 - n).toBeLessThan(n); run(0.6); expect(lost(b)).toBeGreaterThan(0); expect(lost(a)).toBe(n2);
    expect(armsNow()).toHaveLength(1); run(2); expect(armsNow()).toHaveLength(0); W.ents.length = 0; run(1); setHeat(0); tap('gatling'); run(2.4); expect(armsNow()).toHaveLength(1); run(0.2); expect(armsNow()).toHaveLength(0); fresh(); suit(); tap('gatling'); run(1.1); expect(armsNow()).toHaveLength(1); hero().mp = 0; run(0.05); expect(armsNow()).toHaveLength(0); // no mana, it stops
  });
  it('their cooldowns are 0.6 of what they were, the others\' as ever; what the skill page writes too', () => {
    const of = (k: string): number => { tap(k); return hero().cds[k]; }; suit(); for (const k of ['bigShot', 'flamer', 'mortar']) { expect(of(k), k).toBeCloseTo(S[k].cd * 0.6, 1); expect(skillInfo(k)!.cd).toBeCloseTo(S[k].cd * 0.6, 5); } run(1.5); setHeat(0); tap('gatling'); run(2.6); expect(hero().cds.gatling).toBeCloseTo(S.gatling.cd * 0.6, 0); expect(of('kick')).toBeCloseTo(S.kick.cd, 1);
  });
  it('every shot is worth what the skill page says; four taking turns for a minute: the stats are the formula\'s, times the hits', () => {
    suit(); W.D.branches.cannon.core!.heat!.per = 0; awakeNow()!.left = 1e4; const m = foe(380); const start = lost(m), seen: Record<string, Set<number>> = {}, uses: Record<string, number> = {};
    const parts = Object.fromEntries(ARMS.map((k) => [k, skillInfo(k)!.parts])); let hp = m.hp, i = 0;
    for (let t = 0; t < 3600; t++) {
      const k = ARMS[i % 4]; setHeat(0); hero().mp = 1e5; m.fx = {}; m.x = 380; m.y = 224; if (t % 60 === 0) { tap(k); uses[k] = (uses[k] ?? 0) + 1; i++; } else tick(STEP); hp = m.hp;
    }
    run(4); expect(hp).toBeLessThan(1e9); const M = runStats().moves; for (const k of ARMS) { expect(M[k].uses, k).toBe(uses[k]); expect(uses[k]).toBe(15); void seen; }
    const each = (k: string): number => parts[k].reduce((a, p) => a + p.dmg * p.n, 0);
    expect(M.bigShot.dmg).toBe(15 * each('bigShot')); // the shell and its blast
    const lick = parts.flamer[0].dmg; expect(M.flamer.dmg % 1).toBe(0); expect(Math.abs(M.flamer.dmg - 15 * lick * multiHits(S.flamer.multi!)) / M.flamer.dmg).toBeLessThan(0.15); // (and the burn it was let start)
    const g = parts.gatling[0].dmg; expect(M.gatling.dmg % g).toBe(0); expect(M.gatling.dmg / g / 15).toBeGreaterThan(30); expect(M.gatling.dmg / g / 15).toBeLessThanOrEqual(Math.ceil((U.hold - 0.2) / 0.07) + 1);
    const s = parts.mortar[0].dmg; expect(M.mortar.dmg % s).toBe(0); expect(M.mortar.dmg / s / 15).toBeGreaterThanOrEqual(2); expect(M.mortar.dmg / s / 15).toBeLessThanOrEqual(5);
    expect(lost(m) - start).toBe(ARMS.reduce((a, k) => a + M[k].dmg, 0)); expect(runStats().branch.overheats).toBe(0);
  });
  it('the same blow as by his own hand: hits and damage, and `share` of the heat, at +50 % speeds and +50 % range too', () => {
    for (const at of [{}, { aspd: 0.5, cspd: 0.5, range: 0.5 }]) for (const k of ['bigShot', 'flamer', 'mortar'] as const) {
      const play = (on: boolean): [number, number] => { fresh(); setAttrs(at); W.D.skills.flamer.move = 0.001; W.D.skills.flamer.multi!.status = undefined; W.D.branches.cannon.core!.heat!.per = 0; if (on) suit(); const m = foe(370), n = foe(385); const d0 = lost(m) + lost(n); setHeat(0); tap(k); let top = 0; for (let i = 0; i < 150; i++) { tick(STEP); top = Math.max(top, heat()); } return [lost(m) + lost(n) - d0, on ? top / U.share : top]; };
      const [own, arm] = [play(false), play(true)]; expect(own[0], k).toBeGreaterThan(0); expect(arm[1], k).toBeCloseTo(own[1], 5); if (k !== 'flamer') expect(arm[0], `${k} ${JSON.stringify(at)}`).toBe(own[0]); else { expect(Math.abs(arm[0] / own[0] - 1)).toBeLessThan(0.02); }
    }
  });
  it('a boss that stops to talk: what an arm fires after that counts, what it fired before does not', () => { suit(); const c = hero().cast; tap('bigShot'); const a = armsNow()[0].cast; expect(a).toBeGreaterThan(c); expect(a).toBeLessThan(c + 1); expect(newestCast(hero())).toBe(a); run(1); tap('bigShot'); expect(armsNow()[0].cast).toBeGreaterThan(a); });
  it('each ends as a skill does: 流星雨 answers it, the hero\'s own cast goes on', () => {
    const id = W.D.equipment.findIndex((q) => q.fx === 'meteorRain' && q.cls === 'gunner'); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; suit(); const n = epicsNow().ends; tap('bigShot'); run(0.8); expect(epicsNow().ends).toBe(n + 1);
  });
  it('every reaction is counted once a press', () => { suit(); for (const k of ARMS) tap(k); run(3); expect(awakeStats().reacts).toEqual({ bigShot: 1, flamer: 1, gatling: 1, mortar: 1 }); });
});

describe('the heat', () => {
  it('the nth firing at once heats them all 1.25^(n−1) as fast, each `share` of what it is in his own hands', () => {
    const H = U.share; suit(); setHeat(0); tap('bigShot'); run(0.3); expect(heat()).toBeCloseTo(S.bigShot.heat! * H, 0);
    fresh(); suit(); setHeat(0); W.D.skills.gatling.heat = 0.0001; tap('gatling'); tap('bigShot'); run(0.3); expect(heat()).toBeCloseTo(S.bigShot.heat! * H * 1.25, 0);
    fresh(); suit(); setHeat(0); Object.assign(W.D.skills.gatling, { heat: 0.0001 }); Object.assign(W.D.skills.flamer, { heat: 0.0001 }); tap('gatling'); tap('flamer'); tap('bigShot'); run(0.3); expect(heat()).toBeCloseTo(S.bigShot.heat! * H * 1.25 ** 2, 0);
    fresh(); suit(); setHeat(0); Object.assign(W.D.skills.gatling, { heat: 0.0001 }); Object.assign(W.D.skills.flamer, { heat: 0.0001 }); Object.assign(W.D.skills.bigShot, { heat: 0.0001 }); for (const k of ['gatling', 'flamer', 'bigShot', 'mortar']) tap(k); run(0.4); expect(heat()).toBeCloseTo(S.mortar.heat! * H * 1.25 ** 3, 0);
  });
  it('full in the middle of it: those firing go on to their end, 加特林 too, and heat no more; none can be started', () => {
    suit(); foe(400); setHeat(0); tap('gatling'); run(0.3); setHeat(99.5); run(0.4); expect(heatNow()!.lock).toBeGreaterThan(0); const n = runStats().moves.gatling.dmg; run(0.5); expect(armsNow().map((r) => r.k)).toEqual(['gatling']); expect(runStats().moves.gatling.dmg).toBeGreaterThan(n); expect(heat()).toBeLessThan(80); tap('bigShot'); expect(armsNow()).toHaveLength(1);
  });
  it('full, it locks half as long, and only the arms: 普攻, 上踢 and 星光炮 go on', () => {
    suit(); expect(passiveInfo('cannon', '过热')!.lines.map((l) => l.text).join()).toContain('锁住 1.5 秒'); setHeat(90); tap('bigShot'); run(0.3); expect(heatNow()!.lock).toBeGreaterThan(1.3); expect(heatNow()!.lock).toBeLessThanOrEqual(1.5); expect(heat()).toBeLessThanOrEqual(100); expect(heat()).toBeGreaterThan(85);
    run(0.4); for (const k of ARMS) { expect(heatLocks(k)).toBe(true); tap(k); expect(armsNow()).toHaveLength(0); } expect(heatLocks('starCannon')).toBe(false); tap('kick'); expect(hero().mkey).toBe('kick'); run(1); expect(heatNow()!.lock).toBe(0); tap('bigShot'); expect(armsNow()).toHaveLength(1);
    fresh(); expect(lockSecs()).toBe(3); setHeat(90); tap('bigShot'); run(0.3); expect(heatNow()!.lock).toBeGreaterThan(2.7); expect(heatLocks('starCannon')).toBe(true);
  });
});

describe('普攻', () => {
  it('two shells a press, 260 px, nothing out of the 弹巢, at a full walk; the third up close is the fist, a 重击', () => {
    suit(); const n = magNow()!.left, far = foe(555), out = foe(600); hero().x = 300; press('atk'); run(0.17); expect(W.projs).toHaveLength(2); run(0.5); const gun = skillInfo('exosuit')!.parts[1]; expect([gun.part, gun.n]).toEqual(['机炮', 2]); expect(lost(far)).toBe(gun.dmg * 2); expect(lost(out)).toBe(0); expect(magNow()!.left).toBe(n);
    for (let i = 0; i < 30; i++) { press('atk'); run(0.2); } expect(magNow()!.left).toBe(n); expect(runStats().branch.reloads).toBe(0);
    W.ents.length = 0; run(1); hero().x = 300; walk(1); press('atk'); run(0.25); expect(hero().mkey).toBe('atk1'); expect(hero().x - 300).toBeGreaterThan(92 * 1.5 * 0.2); walk(0); run(0.6);
    walk(1, true); run(0.1); press('atk'); tick(STEP); expect(hero().mkey, 'on the run, no 滑铲').toBe('atk1'); walk(0); run(0.8);
    hero().x = 300; hero().face = 1; const w = makeMon('boss', 340, 224, 'hawk'); W.ents.push(w); go(w, 'idle'); Object.assign(w, { inv: 0, hp: 1e9, maxHp: 1e9, cd: 99, pdef: 0, mdef: 0 }); let name = '', broke = false; press('atk'); run(0.2); press('atk'); run(0.2); go(w, 'wind'); w.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; w.x = 340; const h0 = lost(w); press('atk'); for (let i = 0; i < 40; i++) { tick(STEP); name = hero().move?.name ?? name; broke ||= w.state === 'interrupted'; } expect(name).toBe('铁拳'); expect(broke).toBe(true); expect(lost(w)).toBeGreaterThan(h0);
  });
  it('all of it firing, the cannons add little hit-stop: far less of the time stands still than with an ordinary shot\'s', () => {
    const still = (stop: number): number => { fresh(); W.D.skills.exosuit.awaken!.suit!.guns.stop = stop; suit(); foe(360); awakeNow()!.left = 1e4; let n = 0; for (let i = 0; i < 600; i++) { const k = ARMS[i % 4]; if (hero().cds[k] <= 0) press(k); if (hero().state === 'idle' || hero().mt > 0.16) press('atk'); setHeat(0); const t = game.atime; tick(STEP); if (game.atime === t) n++; } return n / 600; };
    expect(U.guns.stop).toBeLessThanOrEqual(0.01); expect(still(U.guns.stop)).toBeLessThan(still(HERO_STOP) * 0.7);
  });
  it('another branch taken in the middle of it: the frame is gone with it', () => { suit(); setBranch('pistol'); expect(awakeNow()).toBeNull(); tick(STEP); expect(suitNow()).toBeNull(); expect(heroSpeeds().ms).toBe(0); });
  it('an arm firing gives him no 霸体, and the skill info says none then', () => { expect(skillInfo('flamer')!.armor).not.toBeNull(); suit(); expect(skillInfo('flamer')!.armor).toBeNull(); expect(skillInfo('flamer')!.lines.map((l) => l.text).join()).not.toContain('霸体'); tap('flamer'); run(0.2); expect(armsNow()).toHaveLength(1); expect(statusOf(hero())).toBeNull(); expect(skillInfo('starCannon')!.armor).not.toBeNull(); });
  it('an empty 弹巢 loads by itself no more, and is full once the frame is gone', () => { for (let i = 0; i < 40 && magNow()!.left; i++) { press('atk'); tick(STEP); } run(0.1); suit(); awakeNow()!.left = 0.05; run(0.2); expect(suitNow()).toBeNull(); expect(magNow()!.left).toBe(MV.gunner.mag); });
});

describe('its words, the save, the bots', () => {
  it('the skill info says what is there', () => {
    const t = skillInfo('exosuit')!.lines.map((l) => l.text); expect(t).toEqual(expect.arrayContaining(['重炮手 · 其他 · 物理', '来源：幕间《觉醒》', '一副重火器外骨骼从天上落下来。', '走路换成喷汽滑行，快 50%。', '四件重火器由机械臂放，能一起响。', '一起响的越多，热得越快。', '普攻换成双臂机炮，不用装弹。', '消耗魔力：100', '冷却：60 秒', '无敌：0–0.6 秒'])); expect(t.join()).toMatch(/觉醒留 [\d.]+ 秒。/); expect(t.join()).toContain('解放「地毯轰炸」'); expect(barName('exosuit')).toBe('重装');
    expect(skillInfo('exosuit')!.parts.map((p) => p.part)).toEqual(['落地', '机炮', '铁拳', '肩炮', '轰炸', '最后一下']);
  });
  it('version 13 to 14 writes only the number', () => { const r = { v: 13, slots: [{ cls: 'gunner', lv: 38, cleared: 8, bar: [null], fresh: [] }] }; expect(upgrade(r, 13, STEPS.slice(0, 14))).toEqual({ ...r, v: 14 }); });
  it('the bots: on with a boss or a few near, then arm after arm, none twice while it fires', () => {
    foe(400); expect(gunPick(hero())).not.toBe('exosuit'); foe(420); foe(380); expect(gunPick(hero())).toBe('exosuit'); suit(); expect(gunPick(hero())).not.toBe('exosuit'); for (const k of Object.keys(S)) if (!isArm(k)) hero().cds[k] = 99;
    setHeat(0); const got: string[] = []; for (let i = 0; i < 4; i++) { const k = gunPick(hero()); if (!k) break; hero().cds[k] = 0; press(k as 'atk'); tick(STEP); hero().cds[k] = 0; setHeat(0); got.push(k); } expect([...got].sort()).toEqual([...ARMS].sort());
  });
  it('a minute of anything at all in it breaks nothing', () => {
    let q = 7; const r = (): number => (q = (q * 16807) % 2147483647) / 2147483647; suit(); for (const x of [340, 420, 250]) foe(x); const ks = [...ARMS, 'kick', 'scatter', 'grenade', 'fanfire', 'vent', 'starCannon', 'atk', 'jump', 'back', 'roll', 'exosuit'];
    for (let i = 0; i < 3600; i++) { if (r() < 0.2) { const k = ks[Math.floor(r() * ks.length)]; if (k in hero().cds) hero().cds[k] = 0; press(k as 'atk'); } if (r() < 0.05) walk([-1, 0, 1][Math.floor(r() * 3)], r() < 0.5); if (r() < 0.01) blow(); hero().hp = hero().maxHp; hero().mp = 1e5; tick(STEP); expect(Number.isFinite(hero().x + hero().mt + heat())).toBe(true); expect(armsNow().length).toBeLessThanOrEqual(4); }
    expect(awakeStats().opens).toBeGreaterThan(1);
  });
});
