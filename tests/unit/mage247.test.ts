// BACKLOG 247 (SPEC M9 5., 验收“普攻和水晶”, docs/CLASS.md 水晶): the 飞弹 go after whoever is in front and can be too slow to turn; 大飞弹
// gets there in time from close by and is a 重击; the crystal: a light for each blow that lands, full: the next skill costs
// nothing and comes out quicker, or half of a blow; a blow gone through by an evade fills it; 气浪, 闪现, 坠地.
// The kinds of enemy attacks and the bots: tests/sim/mage247.test.ts.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, ROOM_EDGE, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { crystalNow, setCrystal } from '../../src/logic/crystal';
import { addPost, clearPosts, endDojo, resetDojo, selPost, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { mpCost } from '../../src/logic/blood';
import { overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusOf } from '../../src/logic/status';
import type { BoltProj, Mon } from '../../src/logic/types';

const M = DEFAULT_DATA.moves.mage, S = DEFAULT_DATA.skills, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, lit = () => crystalNow()!.lit, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): number => { let n = 0; for (; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); return n * STEP; };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), bolts = (): BoltProj[] => W.projs.filter((p): p is BoltProj => p.k === 'bolt');
const way = (x: number, y = 0, run = false): void => { inp.pad = x || y ? { x, y, run } : null; };
const B = () => runStats().branch;
/** A post `dx` px ahead of the hero's middle (to its own), `dy` off the row; every one put up before stays. */
function post(dx: number, dy = 0, size: 'mob' | 'boss' = 'mob'): Mon { addPost({ size, juggle: true }); const e = selPost()!; e.post!.hx = e.x = h().x + dx * h().face; e.post!.hy = e.y = h().y + dy; e.hp = e.maxHp; return e; }
/** An enemy's blow of `atk` on the hero now, from in front. */
const blow = (a: object = foe): boolean => hitTarget(a as Mon, h(), { mult: 1, knock: 10, stun: 0.2 }, h().x + 20 * h().face);
let foe: Mon;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.5); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 });
  foe = makeMon('skeleton', 0, 0); foe.atk = 40; heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('飞弹', () => {
  it('goes after the nearest in front, off the row too; one behind, too far off or too far across is left alone', () => {
    const near = post(120, 40), far = post(180, 0); press('atk'); until(() => bolts().length > 0); expect(bolts()[0].aim).toBe(near);
    const hp = near.hp; until(() => near.hp < hp || near.flash > 0, 1); expect(far.flash).toBe(0); expect(bolts()).toEqual([]);
    for (const [dx, dy] of [[-60, 0], [300, 0], [100, 80]]) { resetDojo(); clearPosts(); steps(60); Object.assign(h(), { x: 400, y: 190, face: 1 }); post(dx, dy); press('atk'); until(() => bolts().length > 0); expect(bolts()[0].aim, `${dx},${dy}`).toBeNull(); until(() => bolts().length === 0); expect(selPost()!.flash).toBe(0); }
  });
  it('turns no faster than it can: one that slips off to the side as it comes is missed, one that stands is not', () => {
    const e = post(70); press('atk'); until(() => bolts().length > 0); until(() => bolts()[0].x > e.x - 34); e.y -= 40; e.x -= 20; until(() => bolts().length === 0); expect(e.flash).toBe(0);
    const p0 = 360 * STEP; clearPosts(); steps(60); post(200, 55); press('atk'); until(() => bolts().length > 0); let d = bolts()[0].dir, most = 0; while (bolts().length) { most = Math.max(most, Math.abs(bolts()[0].dir - d)); d = bolts()[0].dir; steps(1); }
    expect(most * 180 / Math.PI).toBeLessThanOrEqual(p0 + 1e-6); expect(most).toBeGreaterThan(0.02);
  });
  it('whom it was after falls: straight on, into the next one in its way', () => {
    const a = post(110), b = post(170); press('atk'); until(() => bolts().length > 0); expect(bolts()[0].aim).toBe(a); a.remove = true; steps(1); expect(bolts()[0].aim).toBeNull(); until(() => b.flash > 0, 1);
  });
  it('双飞弹: two, apart and together again on one enemy; 大飞弹 slow, a 重击, stopping the game', () => {
    post(130); inp.held.atk = true; until(() => bolts().filter((p) => p.src === 'atk2').length === 2); const [p, q] = bolts().filter((x) => x.src === 'atk2'); expect(p.y).not.toBeCloseTo(q.y, 1);
    until(() => bolts().some((x) => x.big)); inp.held.atk = false; expect([p.dead, q.dead]).toEqual([true, true]); expect(p.t).toBeLessThan(p.h.life); expect(q.t).toBeLessThan(q.h.life); // both struck, neither ran out
   
    expect(M.atk3.bolts![0]).toMatchObject({ heavy: true, speed: 220, turn: 140 }); game.freeze = 0; until(() => !bolts().length); expect(game.freeze).toBeGreaterThan(0.05);
  });
  it('大飞弹 from 60 px off is there before a wind-up of 0.6 s is over, from 150 px it is not; lit, a boss is interrupted by it', () => {
    /** Seconds from the press to the blow, the edge of a boss-size post `gap` px off. */
    const takes = (gap: number): number => { clearPosts(); steps(60); const e = post(gap + W.D.dojo.sizes.boss[0] / 2, 0, 'boss'); Object.assign(h(), { state: 'move', mkey: 'atk3', move: { ...M.atk3 }, mt: 0, hitDone: new Set(), cast: h().cast + 1 }); return until(() => e.flash > 0); };
    const [close, near, far] = [takes(4), takes(60), takes(150)]; expect(close).toBeLessThan(0.3); expect(near).toBeLessThan(0.6); expect(far).toBeGreaterThan(0.6); expect(far).toBeLessThan(1.1);
    clearPosts(); steps(30); const e = post(70, 0, 'boss'); e.state = 'wind'; e.st = 0; const p: BoltProj = { isProj: true, k: 'bolt', x: e.x - 24, y: e.y, z: 30, dir: 0, aim: e, t: 0, h: M.atk3.bolts![0], src: 'atk3', cast: 9999, big: true, was: [] };
    W.projs.push(p); until(() => p.dead === true, 1); expect(e.state).toBe('interrupted');
  });
  it('it walks on as it shoots, at six tenths, turning with the way held: backing off it cannot hit what it backs away from', () => {
    const e = post(90); way(-1); steps(4); inp.held.atk = true; until(() => h().mkey === 'atk1' && h().mt > 0.1); expect(h().face).toBe(-1); expect(Math.abs(h().vx)).toBeCloseTo(W.D.hero.walk * M.moveAtk, 0); until(() => h().mkey === 'atk3' && h().mt > 0.3); expect(e.flash).toBe(0);
  });
  it('after two the third waits half a second, not longer', () => {
    const two = (): void => { press('atk'); until(() => h().mkey === 'atk1' && h().mt > 0.18); press('atk'); until(() => h().mkey === 'atk2'); until(free); };
    two(); steps(20); press('atk'); steps(2); expect(h().mkey).toBe('atk3'); until(free); two(); steps(36); press('atk'); steps(2); expect(h().mkey).toBe('atk1');
  });
});

describe('杖扫, 坠地, 气浪, 闪现', () => {
  it('杖扫: running, in and off their feet with them', () => { const e = post(60); way(1, 0, true); steps(4); press('atk'); steps(1); expect(h().mkey).toBe('dash'); until(() => e.z > 0, 1); });
  it('坠地: straight down whatever the jump, once, round where it lands; the ring lifts them', () => {
    const e = post(-30), f = post(60); way(1); steps(2); press('jump'); steps(20); const x = h().x; e.x = x - 30; e.y = h().y; f.x = x + 90; press('atk'); steps(2); expect(h().mkey).toBe('air'); expect(h().vz).toBeLessThanOrEqual(-M.air.plunge!.speed); way(0);
    until(() => h().z <= 0); expect(Math.abs(h().x - x)).toBeLessThan(6); until(() => e.z > 0, 0.2); expect(f.flash).toBe(0); expect(lit()).toBe(1); expect(h().state).toBe('move'); until(free, 1);
  });
  it('气浪: up they go, a 重击; not what is behind', () => { const e = post(30), b = post(-60); press('gust'); until(() => e.z > 20, 1); expect(b.flash).toBe(0); expect(S.gust.hits![0].heavy).toBe(true); });
  it('闪现: the way held (none: the way faced), through enemies, never out of the room; a burst where it began', () => {
    const go = (x: number, y: number): [number, number] => { until(free); steps(40); h().cds.blink = 0; h().mp = h().maxMp; h().face = 1; const a = [h().x, h().y]; way(x, y); press('blink'); steps(3); way(0); until(() => h().mt > 0.15); const d: [number, number] = [h().x - a[0], h().y - a[1]]; return [Math.round(d[0]), Math.round(d[1])]; };
    h().y = 210; const e = post(80); expect(go(0, 0)).toEqual([120, 0]); expect(e.flash).toBe(0); const l = go(-1, 0); expect(Math.abs(l[0] + 120)).toBeLessThanOrEqual(2); expect(l[1]).toBe(0); // (a step's walk with it)
    h().y = 195; const d = go(0, 1); expect(d[0]).toBe(0); expect(Math.abs(d[1] - 40)).toBeLessThanOrEqual(2); h().y = 195; h().x = 400; const q = go(1, 1); expect(Math.abs(q[0] - 120)).toBeLessThanOrEqual(2); expect(Math.abs(q[1] - 40)).toBeLessThanOrEqual(2);
    h().x = 60; expect(go(-1, 0)[0]).toBeGreaterThan(-60); expect(h().x).toBeGreaterThanOrEqual(ROOM_EDGE); h().y = ROOM.bot - 5; go(0, 1); expect(h().y).toBeLessThanOrEqual(ROOM.bot);
    until(free); h().x = 400; clearPosts(); steps(60); const n = post(20), hp = n.flash; expect(hp).toBe(0); h().cds.blink = 0; h().mp = 100; press('blink'); until(() => n.flash > 0, 0.4); expect(runStats().moves.blink.dmg).toBeGreaterThan(0);
  });
  it('闪现 goes off in every new run, the number of its cast the same as the last one\'s or not (playtest 247)', () => {
    for (let i = 0; i < 3; i++) { startDojo('town', true); setClass('mage'); clearPosts(); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 }); h().mp = h().maxMp; const n = h().cast; press('blink'); steps(1); expect(h().cast).toBe(n + 1); until(() => h().mt > 0.15); expect(Math.round(h().x), `run ${i}`).toBe(420); }
  });
  it('闪现 in the air too, at the height it was; 气浪 waits for the floor', () => {
    press('jump'); steps(14); const z = h().z; press('gust'); steps(1); expect(h().state).toBe('jump'); press('blink'); steps(1); expect(h().mkey).toBe('blink'); until(() => h().mt > 0.15); expect(h().z).toBeCloseTo(z, -1); expect(h().z).toBeGreaterThan(20);
  });
  it.each(['gust', 'blink'])('%s: its 霸体 and 无敌 in the data are what a blow finds, and what the info says; half as fast again too', (k) => {
    for (const cspd of [0, 0.5]) {
      setAttrs({ matk: 100, cspd }); resetDojo(); steps(30); h().mp = 100; press(k); steps(2); const seen: (string | null)[] = []; let last = 0; while (h().mkey === k) { seen.push(`${statusOf(h())}@${h().mt.toFixed(3)}`); if (statusOf(h()) === 'inv') last = h().mt; steps(1); }
      const inv = S[k].inv; if (!inv) { expect(last).toBe(0); expect(seen.some((s) => s!.startsWith('armor'))).toBe(false); } else { expect(last).toBeGreaterThanOrEqual(inv[1] - 0.02); expect(last).toBeLessThanOrEqual(inv[1] + 0.05); expect(seen[0]).toMatch(/^inv/); }
    }
    expect(skillInfo(k)!.armor).toBeNull(); expect(!!skillInfo(k)!.inv).toBe(!!S[k].inv);
  });
  it('the skill info: school, 法术, 魔法, the numbers from the data; what 闪现 does in three lines', () => {
    setAttrs({ matk: 100 }); const g = skillInfo('gust')!, b = skillInfo('blink')!; expect(g.lines[0].text).toBe('通用 · 法术 · 魔法'); expect(g.parts).toEqual([{ part: '伤害', mult: 1.4, n: 1, dmg: expect.any(Number) }]); expect([g.mp, g.cd]).toEqual([20, 3.5]);
    expect(b.parts[0]).toMatchObject({ part: '炸开', mult: 0.8 }); for (const t of ['穿过敌人和子弹，闪的时候无敌。', '原来站的地方炸开一小圈。', '在空中也能放。']) expect(b.lines.map((l) => l.text)).toContain(t);
    const e = post(30), was = runStats().moves.gust?.dmg ?? 0; e.pdef = e.mdef = 0; overrideRandom(() => 0.99); press('gust'); until(() => e.z > 0, 1); expect(runStats().moves.gust.dmg - was).toBe(g.parts[0].dmg);
  });
});

describe('水晶', () => {
  /** A blow of 普攻 with nothing else going on. */
  const one = (): void => { until(free); press('atk'); until(() => bolts().length > 0); until(() => bolts().length === 0 && free()); steps(40); };
  it('a light and 5 MP for each blow that lands, however many it strikes; 双飞弹 is one; full at three; a miss, a skill: none', () => {
    clearPosts(); one(); expect(lit()).toBe(0); post(80); setHeroSw({ infMp: false }); h().mp = 10; const mp = h().mp; press('atk'); until(() => lit() === 1); expect(h().mp - mp).toBeGreaterThan(5); expect(h().mp - mp).toBeLessThan(5 + 3);
    until(free); steps(40); inp.held.atk = true; until(() => h().mkey === 'atk2'); inp.held.atk = false; until(() => bolts().length === 0 && free()); expect(lit()).toBe(3); expect(heard.filter((s) => s === 'crystal')).toHaveLength(2); expect(heard.filter((s) => s === 'crystalFull')).toHaveLength(1); expect(B().crystals).toBe(1);
    setCrystal(0); clearPosts(); steps(60); Object.assign(h(), { x: 300, face: 1 }); post(30); post(40); h().mp = 100; press('gust'); until(free); expect(lit()).toBe(0); // no light for a skill
    const a = post(-20), b = post(24); press('jump'); steps(16); a.x = h().x - 20; b.x = h().x + 24; press('atk'); until(free); expect(lit()).toBe(1); // two at once
  });
  it('双飞弹 is one however late its second lands: with another blow of 普攻 in between, still one light', () => {
    h().mp = 50; const hits = (cast: number, src: string): void => { hitTarget(h(), e, { mult: 0.1 }, h().x, src, cast); }, e = post(60);
    hits(501, 'atk2'); expect(lit()).toBe(1); hits(502, 'atk3'); expect(lit()).toBe(2); const mp = h().mp; hits(501, 'atk2'); expect(lit()).toBe(2); expect(h().mp).toBe(mp); hits(503, 'atk1'); expect(lit()).toBe(3);
  });
  it('full, the next skill costs nothing, whatever MP is left, and strikes in half the time; it goes dark the moment it goes out', () => {
    const at = (): number => { const e = post(30); press('gust'); const t = until(() => e.flash > 0, 1); until(free); clearPosts(); steps(60); h().cds.gust = 0; return t; };
    h().mp = 100; const plain = at(); setCrystal(3); expect(mpCost('gust')).toBe(0); h().mp = 0; press('gust'); steps(1); expect(h().mkey).toBe('gust'); expect(lit()).toBe(0); expect(h().mp).toBeLessThan(1); expect(mpCost('gust')).toBe(20); until(free); h().cds.gust = 0; steps(60);
    setCrystal(3); expect(at()).toBeCloseTo(plain - 0.05, 1); setCrystal(3); expect(at()).toBeLessThan(plain - 0.03); expect(B().freeCasts).toBe(3);
    // with cast speed: both
    setAttrs({ matk: 100, cspd: 1 }); h().mp = 100; const quick = at(); setCrystal(3); expect(at()).toBeLessThan(quick); h().mp = 0; press('gust'); steps(2); expect(h().mkey).not.toBe('gust');
  });
  it('filled in the middle of a move, it does not hurry the one under way', () => { h().mp = 100; post(30); press('gust'); steps(2); const t = h().mt; setCrystal(3); steps(1); expect(h().mt - t).toBeCloseTo(STEP, 6); expect(lit()).toBe(3); });
  it('格挡 and a 觉醒技 neither use it nor put it out', () => {
    setCrystal(3); expect([mpCost('guard'), lit()]).toEqual([S.guard.mp, 3]); expect(mpCost('exosuit')).toBe(S.exosuit.mp); inp.held.guard = true; press('guard'); steps(2); expect(h().state).toBe('guard'); expect(lit()).toBe(3);
    steps(20); const hp = h().hp; blow(); expect(h().hp).toBeLessThan(hp); expect(lit()).toBe(3); inp.held.guard = false; // held off in front: 格挡's own share, the crystal stays
  });
  it('full, a blow does half and puts it out; the next one does all; 白描边 there is none', () => {
    const lose = (): number => { Object.assign(h(), { state: 'idle', stun: 0, hp: h().maxHp, inv: 0 }); const hp = h().hp; blow(); return hp - h().hp; };
    const all = lose(); setCrystal(3); expect(statusOf(h())).toBeNull(); const half = lose(); expect(Math.abs(half - all / 2)).toBeLessThanOrEqual(0.5); expect(lit()).toBe(0); expect(lose()).toBe(all); expect(B().shields).toBe(1); expect(heard).toContain('glass');
    setCrystal(2); expect(lose()).toBe(all); expect(lit()).toBe(2);
  });
  it('a blow gone through by a 后跳, a 前滚翻 or a 闪现 fills it: the same enemy once an evade, another one again', () => {
    for (const k of ['back', 'roll', 'blink']) {
      until(free); steps(60); h().cds.blink = 0; h().mp = 100; setCrystal(0); const n = B().grazes, hp = h().hp; press(k); steps(4); expect(h().mkey).toBe(k); expect(blow()).toBe(false); expect([lit(), h().hp]).toEqual([3, hp]); expect(B().grazes).toBe(n + 1);
      setCrystal(0); blow(); expect(lit()).toBe(0); blow({ team: 1, atk: 5, lv: 1 }); expect(lit()).toBe(3); expect(B().grazes).toBe(n + 2);
    }
    expect(heard.filter((s) => s === 'graze')).toHaveLength(6);
  });
  it('not by any other 无敌: getting up, 完美格挡, the 修炼场\'s switch; not by jumping over it nor once the evade is past', () => {
    Object.assign(h(), { state: 'getup', st: 0, inv: 0.6 }); blow(); expect(lit()).toBe(0); h().inv = 0; until(free);
    inp.held.guard = true; press('guard'); steps(2); expect(blow()).toBe(false); expect(lit()).toBe(0); inp.held.guard = false; until(free); steps(60);
    setHeroSw({ inv: true }); expect(blow()).toBe(false); expect(lit()).toBe(0); setHeroSw({ inv: false }); press('roll'); until(() => h().mt > 0.29); h().inv = 0.5; blow(); expect(lit()).toBe(0);
  });
  it('a new room keeps it, 一键复位 and another class do not; the 剑士 and the 枪手 have none', () => {
    setCrystal(3); resetDojo(); expect(lit()).toBe(0); setCrystal(2); enterRoom(0); expect(lit()).toBe(2);
    for (const c of ['swordsman', 'gunner']) { startDojo('town', true); setClass(c); expect(crystalNow()).toBeNull(); const hp = h().hp; press('roll'); steps(3); blow(); expect(h().hp).toBe(hp); expect(runStats().branch).toMatchObject({ crystals: 0, grazes: 0, freeCasts: 0, shields: 0 }); }
  });
});
