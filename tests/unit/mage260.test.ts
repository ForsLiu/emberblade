// BACKLOG 260 (SPEC M9 魔法师技能总表, docs/CLASS.md 召唤师): 雷鸟 dives once for every three blows of the hero's own hand, its share of the HP capped; 石魔像 stays where it was put,
// strikes whoever is near, drops where he stood after a 替身, goes through doors, never into a wall; 共鸣爆发 sets every line off, each enemy once, and the lines come back.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { heldShare, linesNow, linesOver, mpCap, snapNow } from '../../src/logic/bond';
import { spiritsAgain, spiritsOut, type Spirit } from '../../src/logic/spirits';
import { setCrystal } from '../../src/logic/crystal';
import { inp, press } from '../../src/logic/input';
import { blowsNow } from '../../src/logic/machines';
import { heroPctCap, plainDmg } from '../../src/logic/damage';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import { castable } from '../../src/logic/possess';
import { magePick } from '../../src/logic/mageBot';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, BIRD = S.thunderbird.spirit!, ROCK = S.stoneGolem.spirit!, K = S.chord.chord!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, y, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { h().mp = Math.max(h().mp, mpCap(h())); h().cds[k] = 0; setCrystal(3); press(k); steps(1); expect(h().mkey).toBe(k); };
const call = (k: string): Spirit => { const n = h().cast; cast(k); until(() => spiritsOut().some((q) => q.cast > n), 1); until(free, 1); return spiritsOut().at(-1)!; };
const poke = (m: Mon): void => { h().cast++; hitTarget(h(), m, { mult: 0.01, stun: 0.1, knock: 0, stop: 0 }, h().x, 'atk1'); };
/** They stand where they are told and do nothing of their own. */
const pin = (...at: [number, number][]): void => { at.forEach(([x, y], i) => Object.assign(spiritsOut()[i], { x, y, z: 0, act: null, next: 99, rest: true, M: { ...spiritsOut()[i].M, speed: 1e-6 } })); steps(1); };
const dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(30); save.branch = 'summon'; setBranch('summon'); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 }); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('雷鸟', () => {
  it('over the head of whom he fights; one dive for every third blow of his own hand, none for the line\'s, a 精灵\'s, or the same blow on another', () => {
    const m = foe(380), n = foe(400); const q = call('thunderbird'); expect(heldShare()).toBeCloseTo(0.15); poke(m); steps(80); expect(Math.abs(q.x - m.x)).toBeLessThan(m.w / 2 + 12); expect(q.z).toBeCloseTo(m.h + BIRD.high!, 0); expect(dealt('thunderbird')).toBe(0); expect(runStats().branch.lineHits).toBeGreaterThan(0);
    poke(m); hitTarget(h(), n, { mult: 0.01, stop: 0 }, h().x, 'atk1', h().cast); steps(40); expect(dealt('thunderbird')).toBe(0); poke(m); steps(20); const one = dealt('thunderbird'); expect(one).toBeGreaterThan(0); expect(heard).toContain('dive'); steps(40); expect(dealt('thunderbird')).toBe(one); expect(n.maxHp - n.hp).toBeLessThan(one);
    for (let i = 0; i < 3; i++) { poke(m); steps(2); } steps(30); expect(dealt('thunderbird')).toBeGreaterThan(one * 1.8);
  });
  it('0.5 s between two dives however fast he strikes; several birds each their own', () => {
    const m = foe(380); call('thunderbird'); poke(m); steps(60); const n0 = heard.filter((s) => s === 'dive').length; for (let i = 0; i < 120; i++) { poke(m); steps(1); } const one = heard.filter((s) => s === 'dive').length - n0; expect(one).toBeGreaterThan(2); expect(one).toBeLessThanOrEqual(4);
    call('thunderbird'); poke(m); steps(60); const n1 = heard.filter((s) => s === 'dive').length; for (let i = 0; i < 120; i++) { poke(m); steps(1); } expect(heard.filter((s) => s === 'dive').length - n1).toBeGreaterThan(one);
  });
  it('its share of the HP: 0.8% of what a small one has, capped on a boss', () => {
    const dive = (m: Mon): number => { poke(m); steps(80); for (let i = 0; i < 2; i++) { poke(m); steps(1); } const d0 = dealt('thunderbird'); steps(25); return dealt('thunderbird') - d0; }; call('thunderbird');
    const m = foe(380), a = dive(m), own = plainDmg(BIRD.hit.mult!, 'mag', 0); expect(a).toBeGreaterThan(m.hp * 0.0079); W.ents = []; const b = foe(380, 222, 'boss'), c = dive(b); expect(c).toBeLessThanOrEqual(own + Math.round(heroPctCap('thunderbird')) + 1); expect(c).toBeGreaterThan(own);
  });
  it('on a boss it is only its number: no flinch, his wind-up goes on', () => { const b = foe(380, 222, 'boss'); call('thunderbird'); poke(b); steps(80); for (let i = 0; i < 2; i++) { poke(b); steps(1); } b.foe = { act: true } as Mon['foe']; go(b, 'wind'); b.mv = 'sweep'; b.kb = 0; const n = dealt('thunderbird'); steps(18); expect(dealt('thunderbird')).toBeGreaterThan(n); expect(b.state).toBe('wind'); });
});

describe('石魔像', () => {
  it('stays where it was put, holds 25%, strikes all that are near every 2 s while he fights, and only then', () => {
    const near = foe(345), by = foe(365, 226), far = foe(460); const q = call('stoneGolem'), x = q.x; expect(x).toBe(300 + ROCK.ahead); expect(heldShare()).toBeCloseTo(0.25); steps(150); expect(near.hp).toBe(near.maxHp); // he strikes nobody: neither does it
    poke(far); steps(40); const one = plainDmg(ROCK.hit.mult!, 'mag', 0); expect(dealt('stoneGolem')).toBe(one * 2); expect(by.hp).toBeLessThan(by.maxHp); near.x = 345; by.x = 365; steps(30); expect(dealt('stoneGolem')).toBe(one * 2); poke(far); steps(75); near.x = 345; poke(far); steps(30); expect(dealt('stoneGolem')).toBeGreaterThan(one * 2); h().x = 520; poke(far); steps(100); expect(q.x).toBe(x); expect(q.y).toBe(222);
  });
  it('a line runs from him to it: he goes round it and the line sweeps', () => { const m = foe(395); call('stoneGolem'); Object.assign(spiritsOut()[0], { next: 99 }); h().x = 460; h().y = 190; steps(2); poke(m); inp.pad = { x: 0, y: 1, run: false }; const n = runStats().branch.sweepHits; for (let i = 0; i < 70; i++) { if (i % 30 === 0) poke(m); steps(1); } expect(runStats().branch.sweepHits).toBeGreaterThan(n); });
  it('替身: it drops where he stood; a 重击 on all about, once, that breaks a boss off', () => {
    const b = foe(290, 222, 'boss'), m = foe(330), off = foe(470), q = call('stoneGolem'); Object.assign(q, { x: 420, next: 99 }); b.x = 280; m.x = 325; h().x = 300; b.foe = { act: true } as Mon['foe']; go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; const n = dealt('stoneGolem'); cast('trade'); until(() => !!q.fall, 0.3); expect(q.z).toBeGreaterThan(0); until(() => !q.fall, 0.4);
    expect(q.x).toBeCloseTo(300, 0); expect(q.z).toBe(0); expect(b.state).toBe('interrupted'); expect(dealt('stoneGolem') - n).toBe(plainDmg(ROCK.land!.mult!, 'mag', 0) * 2); expect(off.hp).toBe(off.maxHp); expect(m.hp).toBeLessThan(m.maxHp); expect(h().x).toBeCloseTo(420, 0);
  });
  it('that drop is its own blow, not his hand\'s: no 雷鸟 counts it, the 精灵 stay on whom he fights', () => {
    const b = foe(380, 222, 'boss'), m = foe(285), q = call('stoneGolem'), a = call('thunderbird'); Object.assign(q, { x: 440, next: 99 }); h().x = 300; poke(b); steps(60); m.x = 285; b.x = 380; const n = a.blows; cast('trade'); until(() => !!q.fall, 0.3); const c = blowsNow(); until(() => !q.fall, 0.4); expect(m.hp).toBeLessThan(m.maxHp); expect(blowsNow()).toBe(c); expect(a.blows - n).toBeLessThanOrEqual(3); steps(5); expect(a.target).toBe(b);
  });
  it('never in a wall, wherever it is called or changed to; the hero walks through it', () => {
    for (const [x, f] of [[ROOM.w - 15, 1], [15, -1]] as const) { Object.assign(h(), { x, face: f }); const q = call('stoneGolem'); expect(q.x).toBeGreaterThanOrEqual(20); expect(q.x).toBeLessThanOrEqual(ROOM.w - 20); Object.assign(q, { x: 300 }); h().face = (x < 300 ? 1 : -1); cast('trade'); until(free, 1); steps(20); expect(q.x).toBeGreaterThanOrEqual(20); expect(q.x).toBeLessThanOrEqual(ROOM.w - 20); }
    Object.assign(h(), { x: 300, face: 1 }); W.ents = []; const q = call('stoneGolem'); inp.pad = { x: 1, y: 0, run: true }; steps(60); expect(h().x).toBeGreaterThan(q.x + 20);
  });
  it('through a door with him, in the middle of a drop too; then it stays there', () => {
    endDojo(); Object.assign(save, newSave('mage'), { started: true, lv: 30, cleared: 5 }); fixSave(); setAttrs({}); game.dungeon = 0; startDojo('town', true); setHeroLv(30); setBranch('summon'); clearPosts(); steps(2); const q = call('stoneGolem'); cast('trade'); until(() => !!q.fall, 0.3); game.dojo = null; enterRoom(1); expect(q.fall).toBeNull(); expect(q.z).toBe(0); expect(Math.abs(q.x - h().x)).toBeLessThan(80); const x = q.x; steps(90); expect(q.x).toBe(x); expect(spiritsOut()).toContain(q);
  });
  it('霸体 all through the calling', () => { cast('stoneGolem'); for (let i = 0; i < 30 && h().mkey === 'stoneGolem'; i++) { expect(statusOf(h())).toBe('armor'); steps(1); } });
});

describe('共鸣爆发', () => {
  it('every enemy on a line once, 0.4 more for a second line, dark lines too; nobody beside them; a 重击', () => {
    const one = foe(335), two = foe(380), out = foe(380, 250), b = foe(350, 222, 'boss'); call('salamander'); call('iceWolf'); pin([360, 222], [430, 222]); b.foe = { act: true } as Mon['foe']; go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; expect(linesNow().every((l) => !l.lit)).toBe(true); expect([linesOver(one), linesOver(two), linesOver(out)]).toEqual([2, 1, 0]);
    for (const q of spiritsOut()) q.M = { ...q.M, reach: 1, stand: 0 }; cast('chord'); until(() => heard.includes('chord'), 0.4); expect(two.maxHp - two.hp).toBe(plainDmg(K.mult!, 'mag', 0)); expect(one.maxHp - one.hp).toBe(plainDmg(K.mult! + K.more, 'mag', 0)); expect(out.hp).toBe(out.maxHp); expect(b.state).toBe('interrupted'); until(free, 1); expect(dealt('chord')).toBe(plainDmg(K.mult!, 'mag', 0) + 2 * plainDmg(K.mult! + K.more, 'mag', 0));
  });
  it('the lines are gone a second, strike nobody, then strike again; the bonds stay', () => {
    const m = foe(360); call('salamander'); pin([430, 222]); Object.assign(spiritsOut()[0], { M: { ...spiritsOut()[0].M, reach: 1, stand: 0 } }); poke(m); steps(2); cast('chord'); until(() => linesNow()[0].cut, 0.4); const n = runStats().branch.lineHits, t = game.atime; expect(heldShare()).toBeCloseTo(0.15);
    while (linesNow()[0].cut) { poke(m); steps(1); expect(runStats().branch.lineHits).toBe(linesNow()[0].cut ? n : runStats().branch.lineHits); } expect(game.atime - t).toBeCloseTo(K.off, 1); poke(m); steps(25); expect(runStats().branch.lineHits).toBeGreaterThan(n); expect(heard).toContain('chordBack');
  });
  it('each 精灵 strikes once more at once, × 2, whatever its own time and on top of it', () => {
    const m = foe(345); for (const k of ['salamander', 'iceWolf', 'thunderbird', 'stoneGolem']) { setCrystal(3); call(k); } poke(m); steps(100); for (const q of spiritsOut()) Object.assign(q, { next: 60, act: null, due: false }); steps(10); const was = Object.fromEntries(['salamander', 'iceWolf', 'thunderbird', 'stoneGolem'].map((k) => [k, dealt(k)])); m.x = 345; m.hp = m.maxHp = 1; m.hp = m.maxHp = 1e6; cast('chord'); until(() => heard.includes('chord'), 0.4); steps(60);
    for (const [k, mult] of [['iceWolf', 0.55], ['stoneGolem', 0.9]] as const) expect(dealt(k) - was[k], k).toBe(plainDmg(mult * K.again, 'mag', 0)); for (const k of ['salamander', 'thunderbird']) expect(dealt(k), k).toBeGreaterThan(was[k]);
  });
  it('× 2 to the number: a 火蜥蜴\'s fire, a 雷鸟\'s dive with its share of a boss\'s HP', () => {
    const b = foe(350, 222, 'boss'); call('salamander'); poke(b); steps(60); W.D.status.burn.mult = 0; Object.assign(spiritsOut()[0], { next: 60, act: null, M: { ...spiritsOut()[0].M, hit: { ...spiritsOut()[0].M.hit, status: undefined } } }); steps(400); poke(b); steps(60); const s0 = dealt('salamander'); spiritsAgain(K.again, K.wait); steps(30); expect(dealt('salamander') - s0).toBe(plainDmg(S.salamander.spirit!.hit.mult! * K.again, 'mag', 0)); expect(spiritsOut()[0].next).toBeGreaterThan(50); /* its own time runs on */
    const q = call('thunderbird'); poke(b); steps(80); Object.assign(q, { next: 60, act: null, due: false }); const d0 = dealt('thunderbird'); spiritsAgain(K.again, K.wait); steps(20); expect(dealt('thunderbird') - d0).toBe(plainDmg(BIRD.hit.mult! * K.again, 'mag', 0) + Math.round(Math.round(heroPctCap('thunderbird')) * K.again));
  });
  it('none by his side: it cannot be cast, nothing is paid', () => { expect(castable('chord')).toBe(false); const mp = h().mp; press('chord'); steps(3); expect(h().state).toBe('idle'); expect(h().mp).toBeGreaterThanOrEqual(mp); call('salamander'); expect(castable('chord')).toBe(true); });
  it('another branch in the middle of it: no line, no error', () => { call('salamander'); cast('chord'); steps(13); setBranch('element'); steps(5); expect(linesNow()).toEqual([]); });
  it('a new room while the lines are gone: no pieces of the last one, whole in their time', () => {
    endDojo(); Object.assign(save, newSave('mage'), { started: true, lv: 30, cleared: 5 }); fixSave(); setAttrs({}); game.dungeon = 0; startDojo('town', true); setHeroLv(30); setBranch('summon'); clearPosts(); steps(2); call('salamander'); cast('chord'); until(() => linesNow()[0].cut, 0.4); game.dojo = null; enterRoom(1); expect(snapNow().ways).toEqual([]); expect(linesNow()[0].cut).toBe(true); steps(100); expect(linesNow()[0].cut).toBe(false);
  });
  it('a slack line strikes nobody and does not fly to pieces', () => { const m = foe(400); call('salamander'); pin([580, 222]); Object.assign(spiritsOut()[0], { M: { ...spiritsOut()[0].M, reach: 1, stand: 0 } }); expect(linesNow()[0].slack).toBe(true); cast('chord'); until(() => heard.includes('chord'), 0.4); expect(m.hp).toBe(m.maxHp); expect(snapNow().ways).toEqual([]); });
});

describe('what is said of them, the bot, the save', () => {
  it('the skills and the passive say it with the numbers of the data', () => {
    const t = (k: string): string[] => skillInfo(k as never)!.lines.map((l) => l.text);
    expect(t('thunderbird')).toEqual(expect.arrayContaining(['你每打中 3 下，它俯冲一次。', '俯冲另带当前生命 0.8% 的掉血。', '占着 15% 的魔力', '一直跟着你。'])); expect(t('thunderbird')).not.toContain('你不动手，它不动手。');
    expect(t('stoneGolem')).toEqual(expect.arrayContaining(['你不动手，它不动手。', '谁走近，它砸谁。', '和它换位，落地大砸，算重击，能打断首领。', '一直立在那儿，换房间才跟来。', '占着 25% 的魔力'])); expect(t('stoneGolem')).not.toContain('一直跟着你。'); expect(skillInfo('stoneGolem')!.parts.map((p) => p.mult)).toEqual([0.9, 1.5]);
    expect(t('chord')).toEqual(expect.arrayContaining(['绷断算重击，能打断首领。', '一个敌人只挨一下，每多搭一条线，再加 40%。', '每只精灵再来一下自己的招，伤害 ×2。', '1 秒后，线自己接上。', '没有精灵，放不出来。'])); expect(passiveInfo('summon', '立约')!.lines.map((l) => l.text)).toContain('石魔像占 25%。');
  });
  it('the bot calls one of each, and lets the lines go with two on them', () => {
    const m = foe(380); foe(365); const got: string[] = []; for (let i = 0; i < 6; i++) { h().mp = mpCap(h()); for (const k of ['salamander', 'iceWolf', 'thunderbird', 'stoneGolem']) h().cds[k] = 0; h().cds.trade = h().cds.chord = 9; const k = magePick(h()); if (!k || !S[k].spirit) break; got.push(k); call(k); } expect(got.slice(0, 2).sort()).toEqual(['stoneGolem', 'thunderbird']); expect(heldShare()).toBeGreaterThanOrEqual(0.6);
    pin(...spiritsOut().map((): [number, number] => [440, 222])); h().mp = mpCap(h()); h().cds.chord = 0; m.x = 380; expect(magePick(h())).toBe('chord');
  });
  it('version 29 goes up unchanged but for its number', () => { const r = { v: 29, slots: [{ cls: 'mage', branch: 'summon' }], rev: 3 }; expect(upgrade(r, 29)).toEqual({ ...r, v: SAVE_VERSION }); });
});
