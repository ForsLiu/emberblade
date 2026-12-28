// BACKLOG 264 (SPEC M9 三个觉醒, docs/CLASS.md 召唤师的觉醒技): 星灵 — the ride, its hooves and antlers, the net drawn along; every way off it; the bots; the words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { bonded, heldSum, linesNow, mpCap, NET } from '../../src/logic/bond';
import { barName, setBranch } from '../../src/logic/branch';
import { breakable, go, hitTarget, kill, makeMon } from '../../src/logic/combat';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { STORY } from '../../src/logic/story';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { magePick, rideBot } from '../../src/logic/mageBot';
import { netNow } from '../../src/logic/resonate';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { spiritsOut } from '../../src/logic/spirits';
import { riding, stagRuns, stagSeen } from '../../src/logic/stag';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { statusInfo } from '../../src/logic/statusInfo';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, N = S.resonate.awaken!.resonate!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: MonKind = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, y, bid); m.inv = 0; m.hp = m.maxHp = 1e7; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = Math.max(h().mp, mpCap(h())); h().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); expect(h().mkey, k).toBe(k); };
const call = (k: string): void => { cast(k); until(free); };
/** The 精灵 stay where they are put and strike nobody of themselves: only the lines are looked at. */
const pin = (...at: [number, number][]): void => { spiritsOut().forEach((q, i) => { const [x, y] = at[i % at.length]; Object.assign(q, { x, y, z: 0, act: null, next: 99, again: null, M: { ...q.M, speed: 1e-9, blows: undefined, reach: 1, stand: 0, every: 99 } }); }); };
const open = (): void => { cast('resonate'); until(free); expect(netNow()).not.toBeNull(); };
const lost = (m: Mon): number => m.maxHp - m.hp, dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0, poke = (m: Mon): void => { hitTarget(h(), m, { mult: 0.01, light: true }, h().x, 'atk1', h().cast); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(40); setBranch('summon'); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 }); game.god = true; heard.length = 0;
});
afterEach(() => { endDojo(); game.god = false; overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); for (const k in inp.held) inp.held[k] = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

const K = S.resonate.unleash!.stag!, U = 'resonate.unleash';
const mount = (): void => { h().cds.resonate = 0; press('resonate'); steps(2); expect(riding()).toEqual(K); };
const ride = (): void => { mount(); until(() => !!stagRuns()); };
const go2 = (x: number, y = 0): void => { inp.pad = { x, y, run: false }; };

describe('星灵', () => {
  it('the numbers of the table; pressed again in 共鸣核心: 0.6 s up, 霸体 and never 无敌, the very same as the outline says; about 6 s in all; once a state', () => {
    expect([K.mount, K.time, K.speed, K.tread.every, K.tread.r, K.horn.hit.mult, K.horn.hit.lift, K.horn.hit.heavy, K.horn.every, K.net]).toEqual([0.6, 5, 260, 0.3, 70, 2.6, 300, true, 0.6, 1.5]);
    open(); const left = awakeNow()!.left, mp = h().mp; mount(); expect(heard).toContain('stag'); const n = h().cast; let t = 0; while (riding() && t < 600) { expect(statusOf(h())).toBe('armor'); t++; steps(1); }
    expect(t / 60).toBeCloseTo(S.resonate.unleash!.dur, 1); expect(free()).toBe(true); expect(left - awakeNow()!.left).toBeCloseTo(t / 60, 1); expect(h().mp).toBeGreaterThanOrEqual(mp - 1); expect(awakeStats()).toMatchObject({ opens: 1, releases: 1 });
    press('resonate'); steps(5); expect(riding()).toBeNull(); expect(h().cast).toBe(n);
  });
  it('it runs the way held, up and down too, faster than he does; a blow neither stops nor turns it', () => {
    open(); ride(); const x = h().x, y = h().y; go2(1); steps(60); expect(h().x - x).toBeGreaterThan(220); expect(h().x - x).toBeLessThanOrEqual(K.speed + 1); expect(h().face).toBe(1); go2(0, -1); steps(15); expect(h().y).toBeLessThan(y - 12); go2(-1); steps(10);
    expect(h().face).toBe(-1); const hp = h().hp; hitTarget(foe(h().x + 20), h(), { mult: 1, knock: 200, lift: 200, stun: 1 }, h().x + 20); expect(h().hp).toBeLessThan(hp); steps(2); expect(riding()).toEqual(K); expect(h().z).toBe(0);
  });
  it('faster feet: a faster stag; attack speed and cast speed do not cut the ride short', () => { setAttrs({ ms: 1, aspd: 2, cspd: 2 }); open(); ride(); const x = h().x; go2(1); steps(60); expect(h().x - x).toBeGreaterThan(400); let t = 60; while (stagRuns() && t < 600) { t++; steps(1); } expect(t / 60).toBeCloseTo(K.time, 0); });
  it('every 0.3 s whoever is under it is struck; nobody farther off; its row is 星灵, apart from 共鸣核心', () => {
    open(); const m = foe(320), off = foe(300 + K.tread.r + 40), d = dealt('resonate'); mount(); expect(lost(m)).toBe(0); until(() => !!stagRuns()); let n = 0, was = m.hp; for (let i = 0; i < 60; i++) { Object.assign(m, { x: 320, y: 222, z: 0 }); go(m, 'idle'); steps(1); if (m.hp < was) n++; was = m.hp; }
    expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(4); expect(lost(off)).toBe(0); expect(dealt(U)).toBeGreaterThan(0); expect(dealt('resonate')).toBe(d); expect(heard).toContain('hoof');
  });
  it('普攻 held: the antlers, 0.6 s apart, a 重击 that throws up and breaks off a boss; behind him nobody', () => {
    open(); ride(); const m = foe(h().x + 60), back = foe(h().x - 66); inp.held.atk = true; steps(Math.ceil(K.horn.wind * 60) + 2); inp.held.atk = false; expect(m.state).toBe('air'); expect(lost(back)).toBe(0); expect(h().mkey).toBe('resonate');
    m.remove = back.remove = true; steps(40); const b = foe(h().x + 64, 222, 'boss'); inp.held.atk = true; for (let i = 0; i < 12 && b.brkCd <= 0; i++) { b.state = 'wind'; b.st = 0; expect(breakable(b)).toBe(true); steps(1); } inp.held.atk = false; expect(b.brkCd).toBeGreaterThan(0);
  });
  it('the hooves alone never keep a boss from its move', () => { open(); const b = foe(320, 222, 'boss'); go(b, 'walk'); b.foe = { act: true } as Mon['foe']; ride(); steps(3); expect(lost(b)).toBeGreaterThan(0); expect(b.state).not.toBe('flinch'); });
  it('it treads by itself: a statue it runs over is not struck, a statue the antlers reach is; a boss that holds out his hand is struck by the antlers put down since, never by the hooves', () => {
    open(); const at = (x: number): Mon => { const m = makeMon('prop', x, 222); m.state = 'idle'; m.prop = { kind: 'statue', hits: 0, casts: [], side: 1 } as unknown as Mon['prop']; W.ents.push(m); return m; }, s = at(320); ride(); steps(40); expect(s.prop!.hits).toBe(0); inp.held.atk = true; steps(12); inp.held.atk = false; expect(s.prop!.hits).toBe(1); s.remove = true; steps(40);
    const b = foe(340, 222, 'boss', 'reynard'); go(b, 'pause' as Mon['state']); b.pc = h().cast; b.struck = false; b.pn = 0; game.dojo = null; game.dungeon = save.cleared = 5; b.st = 0.6; const hp = b.hp; steps(20); expect(b.hp).toBeLessThan(hp); expect(b.struck).toBe(false); inp.held.atk = true; steps(10); inp.held.atk = false; expect(b.struck).toBe(true);
  });
  it('the antlers already down as he holds out his hand: no', () => { open(); ride(); const b = foe(340, 222, 'boss', 'reynard'); inp.held.atk = true; steps(5); inp.held.atk = false; go(b, 'pause' as Mon['state']); b.pc = h().cast; b.struck = false; b.pn = 0; game.dojo = null; game.dungeon = save.cleared = 5; steps(12); expect(dealt(U)).toBeGreaterThan(0); expect(b.struck).toBe(false); });
  it('they are drawn along behind and strike nobody of themselves; a 石魔像 stays; whoever the net touches as it goes is swept, × 1.5', () => {
    call('salamander'); call('iceWolf'); call('stoneGolem'); open(); const G = spiritsOut().find((q) => q.M.kind === 'golem')!, gx = G.x; for (const q of spiritsOut()) q.next = 0; const a = dealt('salamander'), w = dealt('iceWolf'), m = foe(560, 224); mount(); go2(1); const n = runStats().branch.sweepHits; until(() => h().x > 700, 4);
    expect(dealt('salamander') + dealt('iceWolf')).toBe(a + w); for (const q of spiritsOut()) if (q !== G) { expect(q.x).toBeLessThan(h().x - 40); expect(q.x).toBeGreaterThan(h().x - 160); } expect(G.x).toBe(gx); expect(runStats().branch.sweepHits).toBeGreaterThan(n); expect(lost(m)).toBeGreaterThan(0);
  });
  it('× 1.5 exactly, against a plain sweep', () => {
    const one = (on: boolean): number => { for (const m of W.ents) m.remove = true; steps(1); const m = foe(500, 222), n = runStats().branch.sweepHits; let hp = 0; if (on) ride(); Object.assign(h(), { x: 420, y: 222, face: 1 }); spiritsOut().forEach((q) => { Object.assign(q, { x: 380, y: 222 }); }); poke(m);
      if (on) { m.x = 390; go2(1); } else { pin([600, 222]); go2(0, -1); m.x = 510; } hp = m.hp; while (runStats().branch.sweepHits === n) { hp = m.hp; steps(1); } inp.pad = null; return hp - m.hp; };
    call('salamander'); open(); const plain = one(false); until(free); const drawn = one(true); expect(drawn / plain).toBeGreaterThan(1.4); expect(drawn / plain).toBeLessThan(1.6);
  });
});

describe('off it, whatever comes', () => {
  const sound = (): void => { expect(riding()).toBeNull(); expect(h().z).toBe(0); steps(40); expect(statusOf(h())).not.toBe('armor'); const x = h().x; go2(1); steps(10); inp.pad = null; expect(h().x - x).toBeLessThan(40); };
  it('后跳: off at once with the hop, 共鸣核心 as long as ever, not to be had again', () => { open(); ride(); const left = awakeNow()!.left; h().backCd = 0; press('back'); steps(2); expect(h().mkey).toBe('back'); expect(statusOf(h())).toBe('inv'); expect(awakeNow()!.left).toBeCloseTo(left - 2 / 60, 2); until(free); press('resonate'); steps(5); sound(); });
  it('后跳 as it still rises: off too', () => { open(); mount(); steps(10); h().backCd = 0; press('back'); steps(2); expect(h().mkey).toBe('back'); until(free); sound(); });
  it('后跳 not ready yet: off all the same', () => { open(); ride(); h().backCd = 2; press('back'); steps(2); sound(); });
  it('another room: on his own feet, they with him', () => { call('salamander'); open(); ride(); enterRoom(0); expect(riding()).toBeNull(); steps(2); expect(spiritsOut().length).toBeGreaterThan(0); expect(linesNow()[0].kind).toBe(NET); sound(); });
  it('his life gone: no error, nobody rides', () => { call('salamander'); open(); ride(); game.god = false; kill(h(), 1); steps(30); expect(riding()).toBeNull(); expect(stagSeen().off).toBe(-Infinity); h().dead = false; });
  it('a scene takes hold of him', () => { open(); ride(); game.absorb = { key: 'chord', t: 0, on: false, x0: 340, y0: 222, z0: 30 }; until(() => !!game.absorb?.on || !riding(), 6); steps(2); expect(riding()).toBeNull(); expect(stagSeen().off).toBe(-Infinity); game.absorb = null; steps(2); sound(); });
  it('another branch', () => { open(); ride(); setBranch('element'); steps(3); expect(riding()).toBeNull(); expect(free()).toBe(true); });
  it('共鸣核心 runs out under him: he rides on to the end; those there is no room for go', () => { open(); for (let i = 0; i < 5; i++) call('salamander'); ride(); awakeNow()!.left = 0.01; steps(3); expect(netNow()).toBeNull(); expect(riding()).toEqual(K); expect(heldSum()).toBeLessThanOrEqual(N.keep + 1e-9); go2(1); until(() => !riding(), 7); inp.pad = null; sound(); });
});

it('the bots get on it with enough of them to draw along, and it goes to and fro', () => {
  open(); foe(360); h().cds.trade = h().cds.chord = 9; expect(magePick(h())).not.toBe('resonate'); for (let i = 0; i < 4; i++) call('salamander'); expect(bonded().length).toBeGreaterThanOrEqual(S.resonate.bot!.out); expect(magePick(h())).toBe('resonate'); ride(); let lo = h().x, hi = lo; for (let i = 0; i < 240; i++) { expect(rideBot(h())).toBe(true); go2(inp.ax, inp.ay); steps(1); lo = Math.min(lo, h().x); hi = Math.max(hi, h().x); } expect(lo).toBeLessThan(330); expect(hi).toBeGreaterThan(400); inp.pad = null; expect(rideBot(h(), null, true)).toBe(true); steps(2); expect(riding()).toBeNull();
});
it('the words: the skill page, the state on the HUD, the bar', () => {
  const t = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text); expect(skillInfo('resonate')!.parts.map((p) => p.part)).toEqual(['网亮', '收网', '鹿蹄', '鹿角']);
  for (const l of ['星灵：骑 5 秒，拖着网跑。', '拖着的网扫过去，伤害再 ×1.5。', '普攻换成鹿角，能打断首领；后跳提前下来。', '觉醒里再按一次：解放「星灵」。']) expect(t('resonate')).toContain(l); open(); expect(barName('resonate')).toBe('星灵'); const s = (): string => statusInfo({ id: 'awake' })!.lines.map((l) => l.text).join(); const before = s(); expect(before).toContain('星灵'); ride(); expect(s()).not.toBe(before);
});

it('天洞: ridden through all three spots, the hooves choose no ending', () => {
  endDojo(); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 40, branch: 'summon', cleared: 9 }); save.flags.awakened = true; save.flags.seen = Object.keys(STORY.lines); save.flags.shards = ['buck', 'harold', 'foreman', 'baul', 'reynard']; fixSave(); resetRun(); game.dungeon = 10; skipToRoom(2); const e = game.boss!;
  until(() => e.state !== 'spawn', 5); Object.assign(e, { x: 400, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(h(), { x: 366, y: 222, z: 0, state: 'idle', move: null }); hitTarget(h(), e, { mult: 1 }, h().x); until(() => game.choice?.phase === 'lit', 5); steps(40);
  save.bar[13] = 'resonate'; Object.assign(h(), { x: 720, y: 222, state: 'idle', move: null, mkey: null, mp: h().maxMp }); open(); ride(); go2(-1); steps(110); inp.pad = null; expect(h().x).toBeLessThan(400); expect(game.choice!.end).toBeNull(); game.choice = null;
});
