// BACKLOG 262 (SPEC M9 三个觉醒, docs/CLASS.md 元素师的觉醒技): 元素轮转 — an orb for each 元素 skill, sent out by one of another colour, which comes back in half the time; every line of its
// reaction table; 元素天灾 — three waves and one more for every three orbs, each a cast of its own, none of it without an end; 霸体 as statusOf has it; the bots; the words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, VW, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { afflict, has, slowLayers } from '../../src/logic/afflict';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { placeNew } from '../../src/logic/skillbar';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { plainDmg } from '../../src/logic/damage';
import { magePick } from '../../src/logic/mageBot';
import { cycleNow, orbsNow, stormNow, stormWaves, thrownNow, waveMark } from '../../src/logic/orbs';
import { dyeNow, hopsNow, marksOn, type Mark } from '../../src/logic/reaction';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { skillCd } from '../../src/logic/sets';
import { statusInfo } from '../../src/logic/statusInfo';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = S.cycle.awaken!.cycle!, U = S.cycle.unleash!, R = U.storm!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(dx: number, dy = 0, kind: MonKind = 'skeleton'): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, 'hawk'); m.inv = 0; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = h().maxMp; h().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
/** The state on, his 飞弹 of colour `last` as it opens. */
function open(last?: 'fireball' | 'icicle' | 'strike'): void { if (last) { cast(last); until(free); until(() => !W.projs.length, 3); } cast('cycle'); until(free); expect(cycleNow()).not.toBeNull(); }
const b = () => runStats().branch, dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0, lost = (m: Mon): number => m.maxHp - m.hp, orbs = (): Mark[] => orbsNow().map((o) => o.mark), reacted = (): number => Object.values(b().reacts).reduce((x, y) => x + y, 0);
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(40); setBranch('element'); for (const k of ['fireball', 'icicle', 'strike', 'iceWall', 'stormCloud', 'fireRain', 'cycle']) placeNew(k); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.5); steps(2); Object.assign(h(), { x: 400, y: 222, face: 1 }); game.god = true; heard.length = 0;
});
afterEach(() => { endDojo(); game.god = false; overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); for (const k in inp.held) inp.held[k] = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('元素轮转', () => {
  it('the numbers of the table', () => { expect([S.cycle.mp, S.cycle.cd, S.cycle.lv, S.cycle.awaken!.time, S.cycle.dur, S.cycle.inv]).toEqual([100, 60, 35, 25, 0.64, [0, 0.6]]); expect([C.life, C.cd, C.range, C.hit.mult]).toEqual([8, 0.5, 320, 0.8]); expect([U.dur, U.armor, U.inv, R.waves, R.every, R.hit.mult, R.per]).toEqual([2.4, [0, 2.4], [0, 0.2], 3, 0.6, 8, 3]); });
  it.each([['fireball', 'fire'], ['fireRain', 'fire'], ['icicle', 'ice'], ['iceWall', 'ice'], ['strike', 'thunder'], ['stormCloud', 'thunder']] as const)('%s leaves an orb of its own colour, for 8 s', (k, m) => {
    open(); cast(k); expect(orbs()).toEqual([m]); steps(Math.round(7.8 * 60)); expect(orbs()).toEqual([m]); until(() => !orbsNow().length, 0.6); expect(awakeStats().reacts[k]).toBe(1);
  });
  it('one of another colour sends the others out, the same keeps them; with nobody within 320 px they stay', () => {
    open(); const m = foe(200, 30); for (let i = 0; i < 3; i++) cast('strike'); expect(orbs()).toEqual(['thunder', 'thunder', 'thunder']); expect(dealt('cycle')).toBe(0);
    const hp = lost(m); cast('fireRain'); expect(orbs()).toEqual(['fire']); expect(thrownNow()).toHaveLength(3); until(() => !thrownNow().length, 1); expect(dealt('cycle')).toBeGreaterThanOrEqual(3 * plainDmg(C.hit.mult!, 'mag', 0) - 3); expect(lost(m)).toBeGreaterThan(hp); expect(marksOn(m)).toContain('thunder'); expect(heard).toContain('orbs');
    m.x = h().x + 420; cast('icicle'); expect(orbs()).toEqual(['fire', 'ice']); expect(thrownNow()).toHaveLength(0); m.x = h().x - 200; cast('strike'); expect(orbs()).toEqual(['thunder']); expect(thrownNow()).toHaveLength(2);
  });
  it('one each, over again from the nearest when there are more orbs than enemies; one that falls on the way: on to the next', () => {
    open(); for (let i = 0; i < 3; i++) cast('strike'); const l = [foe(-100, 25), foe(-160, 25)]; cast('fireball'); expect(thrownNow().map((o) => l.indexOf(o.m))).toEqual([0, 1, 0]); l[0].dead = true; steps(1); expect(thrownNow().every((o) => o.m === l[1])).toBe(true); until(() => !thrownNow().length, 1); expect(lost(l[1])).toBeGreaterThanOrEqual(3 * plainDmg(C.hit.mult!, 'mag', 0) - 3);
  });
  it('another colour than the last: half the cooldown, as the skill page has it; the same: all of it; the colour before it opened counts', () => {
    open('fireball'); const cd = (k: string): number => { cast(k); return h().cds[k]; }; expect(skillInfo('strike')!.cd).toBeCloseTo(S.strike.cd * 0.5, 9); expect(skillInfo('fireRain')!.cd).toBe(S.fireRain.cd);
    expect(cd('fireball')).toBeCloseTo(S.fireball.cd, 1); expect(cd('icicle')).toBeCloseTo(S.icicle.cd * 0.5, 1); expect(cd('iceWall')).toBeCloseTo(S.iceWall.cd, 1); expect(cd('strike')).toBeCloseTo(S.strike.cd * 0.5, 1); expect(cd('gust')).toBeCloseTo(S.gust.cd, 1); expect(cd('strike')).toBeCloseTo(S.strike.cd, 1); expect(cd('fireRain')).toBeCloseTo(S.fireRain.cd * 0.5, 1);
    awakeNow()!.left = 0.01; steps(2); expect(skillCd('icicle', 7)).toBe(7);
  });
  it('an orb leaves its mark and sets reactions off; a volley of two kinds sets each enemy off once, and comes to an end', () => {
    open('strike'); const far = foe(330); const l = [foe(-60, 20), foe(-80, 20), foe(-100, 20), foe(-120, 20)]; far.remove = true; for (const m of l) afflict(m, 'shock', 'strike');
    // two colours about him: nobody was near when the second was cast
    for (const m of l) m.x -= 400; cast('fireball'); cast('icicle'); expect(orbs()).toEqual(['fire', 'ice']); for (const m of l) { m.x += 400; h().cds.strike = 0; } const n0 = reacted(); cast('strike'); expect(thrownNow()).toHaveLength(2);
    until(() => !thrownNow().length, 1); until(() => reacted() > n0, 1); let most = 0; for (let i = 0; i < 120; i++) { steps(1); most = Math.max(most, reacted() - n0); } expect(most).toBeLessThanOrEqual(l.length * 2 /* the volley's and the 雷击's own */); expect(most).toBeGreaterThanOrEqual(2); expect(hopsNow()).toHaveLength(0);
  });
  it('another room: the orbs come along, those in the air do not; the state over: all gone; another branch: nothing', () => {
    open(); foe(100); cast('strike'); cast('fireball'); expect(thrownNow()).toHaveLength(1); enterRoom(0); expect(thrownNow()).toHaveLength(0); expect(orbs()).toEqual(['fire']); awakeNow()!.left = 0.01; steps(2); expect(orbs()).toEqual([]); cast('strike'); expect(orbs()).toEqual([]);
    h().cds.cycle = 0; open(); cast('strike'); setBranch('chrono'); steps(1); expect(orbs()).toEqual([]); expect(cycleNow()).toBeNull();
  });
});

describe('the other lines of the table', () => {
  it.each(['gust', 'starcall', 'ray', 'blink', 'gravity', 'slit'] as const)('%s takes the colour of his 飞弹: it marks, and sets off what is on them; out of the state it does neither', (k) => {
    const at = (on: boolean, burnt: boolean): Mon => { for (const m of W.ents) m.remove = true; steps(1); Object.assign(h(), { x: 400, y: 222, face: 1 }); if (on) { h().cds.cycle = 0; open('strike'); } else { cast('strike'); until(free); } Object.assign(h(), { x: 400, y: 222, face: 1 }); const m = foe(k === 'blink' ? 0 : k === 'gust' ? 30 : 100); if (burnt) afflict(m, 'burn', 'fireball'); cast(k); until(() => lost(m) > 0 && dealt(k) > 0, 2); steps(9); return m; };
    const n = reacted(); at(false, true); expect(reacted()).toBe(n); if (awakeNow()) awakeNow()!.left = 0; const m = at(true, false); expect(marksOn(m)).toContain('thunder'); awakeNow()!.left = 0.01; steps(2); at(true, true); expect(b().reacts.overload).toBeGreaterThan(0);
  });
  it.each([['salamander', 'strike', 'thunder', 'slow', 'shatter'], ['iceWolf', 'fireball', 'fire', 'shock', 'overload']] as const)('a %s too: on one with no mark it only leaves his colour, never sets itself off; each strike sets off what it finds', (k, dye, col, on, react) => {
    open(dye); placeNew(k); const m = foe(60), bite = (): void => { const d = dealt(k); for (let i = 0; i < 300 && dealt(k) === d; i++) { if (free()) { h().x = m.x - 60; h().face = 1; } inp.held.atk = i % 90 < 2; steps(1); } inp.held.atk = false; expect(dealt(k)).toBeGreaterThan(d); steps(3); };
    W.D.moves.mage.atk3.bolts![0].speed = 1; cast(k); bite(); expect(reacted(), 'no mark on it').toBe(0); expect(marksOn(m)).toContain(col); for (let i = 1; i <= 3; i++) { m.fx = {}; afflict(m, on, 'gust'); bite(); expect(b().reacts[react], `strike ${i}`).toBe(i); } expect(reacted()).toBe(3); expect(dealt('atk3')).toBe(0);
  });
  it('a 大飞弹 sets off, a small 飞弹 only marks; the one that fells its enemy sets off as well', () => {
    open('strike'); const m = foe(60); afflict(m, 'burn', 'fireball'); inp.held.atk = true; until(() => dealt('atk2') > 0, 2); expect(reacted()).toBe(0); expect(marksOn(m)).toContain('thunder'); if (!has(m, 'burn')) afflict(m, 'burn', 'fireball'); until(() => dealt('atk3') > 0, 2); inp.held.atk = false; steps(9); expect(b().reacts.overload).toBe(1);
    until(free); m.remove = true; steps(1); const by = foe(60), near = foe(85); afflict(by, 'burn', 'fireball'); until(() => { inp.held.atk = true; const l = W.projs.filter((p) => p.k === 'bolt'); by.hp = l.length && l.every((p) => p.src === 'atk3') ? 1 : 1e7; if (!by.dead && !has(by, 'burn')) afflict(by, 'burn', 'fireball'); return !!by.dead; }, 4); inp.held.atk = false; steps(9); expect(b().reacts.overload).toBe(2); expect(lost(near)).toBeGreaterThan(0);
  });
  it('a 气浪 that fells its enemy sets off what was on it, onto the one beside it', () => { open('strike'); const m = foe(30), near = foe(85); afflict(m, 'burn', 'fireball'); m.hp = 1; cast('gust'); until(() => !!m.dead, 1); steps(9); expect(b().reacts.overload).toBe(1); expect(lost(near)).toBeGreaterThan(0); });
  it('without 元素轮转 a 大飞弹 only marks', () => { cast('strike'); until(free); const m = foe(60); afflict(m, 'burn', 'fireball'); inp.held.atk = true; until(() => dealt('atk3') > 0, 3); inp.held.atk = false; steps(5); expect(reacted()).toBe(0); });
  it('完美格挡: one of each colour at whoever struck, not at one nearer; a bullet\'s: none', () => {
    open(); foe(-50); const who = foe(120); const block = (by: object): void => { until(free); if (!save.bar.includes('guard')) save.bar[12] = 'guard'; h().cds.guard = 0; inp.held.guard = true; press('guard'); steps(1); expect(h().state).toBe('guard'); hitTarget(by as Mon, h(), { mult: 1, knock: 60, stun: 0.3 }, h().x + 100); inp.held.guard = false; };
    block(who); expect(thrownNow().map((o) => [o.mark, o.m === who])).toEqual([['fire', true], ['ice', true], ['thunder', true]]); until(() => !thrownNow().length, 1); steps(4); expect(reacted()).toBeGreaterThanOrEqual(1); expect(awakeStats().reacts.guard).toBe(1); steps(60); block({ team: 1, atk: 10, lv: 1 }); expect(thrownNow()).toHaveLength(0);
  });
});

describe('元素天灾', () => {
  const release = (): void => { until(free); h().cds.cycle = 0; press('cycle'); steps(1); expect(h().move?.name).toBe('元素天灾'); };
  it('three waves, 0.6 s apart: ice, thunder, fire, on everyone in the picture and nobody out of it; one more for every three orbs, and they are used up', () => {
    const at = (n: number): { hits: number; out: number; when: number[] } => {
      for (const m of W.ents) m.remove = true; steps(1); h().cds.cycle = 0; if (awakeNow()) { awakeNow()!.left = 0; steps(2); } open(); for (let i = 0; i < n; i++) cast('strike'); expect(orbsNow()).toHaveLength(n); until(free); steps(2);
      foe(100, 10); const away = foe(0); away.x = game.camX + VW + 60; W.D.branches.element.core!.react!.each = 0 /* no reactions: only the waves */; expect(stormWaves(R)).toBe(3 + Math.floor(n / 3)); expect(skillInfo('cycle')!.parts.find((p) => p.part === '天灾')!.n).toBe(3 + Math.floor(n / 3)); release(); expect(orbsNow()).toHaveLength(0); expect(stormNow()!.n).toBe(3 + Math.floor(n / 3));
      const when: number[] = []; let was = 0, i = 0; for (let t = 0; t < 400 && (stormNow() || t < 5); t++) { steps(1); if ((stormNow()?.i ?? i) > was) { was = stormNow()!.i; when.push(game.atime); } i = was; } W.D.branches.element.core!.react!.each = 4; return { hits: was, out: lost(away), when };
    };
    expect([0, 1, 2, 3].map(waveMark)).toEqual(['ice', 'thunder', 'fire', 'ice']); for (const [n, waves] of [[0, 3], [2, 3], [3, 4], [7, 5]] as const) { const r = at(n); expect(r.hits, `${n} orbs`).toBe(waves); expect(r.out).toBe(0); expect(r.when[1] - r.when[0]).toBeGreaterThan(0.55); expect(r.when[1] - r.when[0]).toBeLessThan(0.72); }
  });
  it('each wave leaves its mark and sets off the one before: ice, then 冻裂, then burning; a row of a dozen comes to rest', () => {
    open(); const l = Array.from({ length: 12 }, (_, i) => foe(-130 + i * 24, (i % 3) * 10 - 10)); release(); until(() => stormNow()!.i === 1, 2); expect(l.every((m) => slowLayers(m) > 0)).toBe(true); until(() => stormNow()!.i === 2, 1); steps(20); expect(b().reacts.shatter).toBe(12); until(() => stormNow()!.i === 3, 1); steps(1); expect(l.every((m) => has(m, 'burn') || m.state !== 'idle')).toBe(true);
    until(() => !stormNow(), 2); steps(60); expect(hopsNow()).toHaveLength(0); expect(reacted()).toBeLessThanOrEqual(36); expect(runStats().moves['cycle.unleash']!.dmg).toBeGreaterThanOrEqual(12 * 3 * (plainDmg(R.hit.mult!, 'mag', 0) - 1));
  });
  it('霸体 all along, 无敌 the first 0.2 s, as statusOf has it; a blow does not break it; what is over three falls while he goes on', () => {
    open(); for (let i = 0; i < 6; i++) cast('strike'); release(); steps(1); expect(statusOf(h())).toBe('inv'); const blow = (): boolean => hitTarget({ team: 1, atk: 10, lv: 1 }, h(), { mult: 1, knock: 60, stun: 0.3 }, 200); expect(blow()).toBe(false);
    let armor = true, blows = 0; for (let i = 0; i < 300 && h().mkey === 'cycle'; i++) { if (h().mt > 0.26 && h().mt < 2.39) { armor &&= statusOf(h()) === 'armor'; if (i % 30 === 0) { blows++; expect(blow()).toBe(true); expect(h().mkey).toBe('cycle'); } } steps(1); } expect(armor).toBe(true); expect(blows).toBeGreaterThan(2); expect(free()).toBe(true); expect(stormNow()!.i).toBeLessThan(5); const m = foe(80), hp = lost(m); until(() => (stormNow()?.i ?? 5) === 5, 2); expect(lost(m)).toBeGreaterThan(hp);
  });
  it('a 完美格挡 right after it is no blow of 元素天灾\'s', () => { open(); const m = foe(100); release(); until(() => !stormNow() && free(), 5); const n = runStats().moves['cycle.unleash']!.dmg; save.bar[12] = 'guard'; inp.held.guard = true; press('guard'); steps(1); hitTarget(m, h(), { mult: 1 }, h().x + 100); inp.held.guard = false; expect(thrownNow()).toHaveLength(3); until(() => !thrownNow().length, 1); expect(dealt('cycle')).toBeGreaterThan(0); expect(runStats().moves['cycle.unleash']!.dmg).toBe(n); });
  it('once a state; the state runs on after it; another room ends what is still falling', () => {
    open(); const left = awakeNow()!.left; release(); until(free, 4); expect(awakeNow()!.left).toBeGreaterThan(left - 4); expect(awakeNow()!.released).toBe(true); h().cds.cycle = 0; press('cycle'); steps(3); expect(h().mkey).toBeNull(); expect(awakeStats()).toMatchObject({ opens: 1, releases: 1 }); cast('fireball'); expect(orbs()).toEqual(['fire']);
    awakeNow()!.left = 0; steps(2); h().cds.cycle = 0; open(); release(); until(() => stormNow()!.i === 1, 2); enterRoom(0); expect(stormNow()).toBeNull();
  });
});

describe('the bots, the words', () => {
  it('opened with a boss on screen or three about; another colour than the last goes first; 元素天灾 with three orbs, or the time nearly out', () => {
    for (const k in h().cds) h().cds[k] = k === 'cycle' ? 0 : 99; h().mp = h().maxMp; expect(magePick(h())).toBeNull(); foe(80); foe(100); expect(magePick(h())).toBeNull(); const m = foe(120); expect(magePick(h())).toBe('cycle');
    open('strike'); for (const e of W.ents) if (e !== m) e.remove = true; steps(1); Object.assign(h(), { x: 400, y: 222, face: 1 }); m.x = 500; m.fx = {}; for (const k in h().cds) h().cds[k] = ['strike', 'fireball'].includes(k) ? 0 : 99; h().mp = h().maxMp; expect(magePick(h())).toBe('fireball');
    for (let i = 0; i < 3; i++) cast('strike'); until(free); for (const k in h().cds) h().cds[k] = 99; expect(magePick(h())).toBe('cycle'); until(() => orbsNow().length < 3, 9); expect(magePick(h())).toBeNull(); awakeNow()!.left = 4; expect(magePick(h())).toBe('cycle');
  });
  it('of the other colours the one with the longest cooldown goes first; a cloud and a wall still there do not hold the next one back (BACKLOG 274)', () => {
    open('strike'); foe(100, 0, 'boss'); const ready = (...l: string[]): void => { for (const k in h().cds) h().cds[k] = l.includes(k) ? 0 : 99; h().mp = h().maxMp; };
    ready('strike', 'fireball', 'icicle', 'fireRain'); expect(magePick(h())).toBe('fireRain'); ready('strike', 'fireball', 'icicle'); expect(magePick(h())).toBe('icicle');
    cast('stormCloud'); until(free); cast('fireball'); until(free); ready('stormCloud'); expect(magePick(h())).toBe('stormCloud'); // the first one hangs there yet
    cast('strike'); until(free); ready('stormCloud'); expect(magePick(h())).toBeNull(); // the same colour as the last
  });
  it('the skill page; the orbs on the HUD\'s word', () => {
    const t = skillInfo('cycle')!.lines.map((l) => l.text); for (const s of ['每放一个元素技能，留一颗法球。', '换一种放，别的颜色的球都砸向附近的敌人。', '换着放，冷却只剩 50%。', '别的技能，照飞弹的颜色引爆。', '完美格挡时，三颗球砸向它。', '元素天灾：身边每 3 颗球，多落一波。', '觉醒里再按一次：解放「元素天灾」。']) expect(t).toContain(s); expect(t.some((s) => s.startsWith('法球：80%'))).toBe(true); expect(t.some((s) => s.startsWith('天灾：800% × 3 段'))).toBe(true);
    open(); expect(statusInfo({ id: 'dye' })!.lines).toHaveLength(2); cast('strike'); cast('strike'); expect(statusInfo({ id: 'dye' })!.lines.map((l) => l.text)).toContain('身边 2 颗法球，最先散的还剩 8 秒。'); expect(dyeNow()!.mark).toBe('thunder');
  });
});
