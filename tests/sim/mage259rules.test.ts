// BACKLOG 259 (SPEC M9 魔法师技能总表, 验收“第二章的九招”, docs/CLASS.md 元素师): 冰墙 strikes as it comes up, holds up small monsters of every kind without pushing them
// anywhere, lets them on once it is gone, goes to pieces on an elite or a boss, stops what flies along the floor and nothing that comes down; 雷云 strikes at each skill
// and each 大飞弹; 火雨 comes down by itself where most of them are; all three leave their mark and set reactions off, once a cast.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { afflict, has, slowLayers } from '../../src/logic/afflict';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { placeNew } from '../../src/logic/skillbar';
import { setBranch } from '../../src/logic/branch';
import { go, makeMon } from '../../src/logic/combat';
import { coreSkill } from '../../src/logic/chapter';
import { inp, press } from '../../src/logic/input';
import { plainDmg } from '../../src/logic/damage';
import { magePick } from '../../src/logic/mageBot';
import { marksOn, dyeNow } from '../../src/logic/reaction';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { runStats } from '../../src/logic/stats';
import { isElite, statusOf } from '../../src/logic/status';
import { upgrade } from '../../src/logic/saveVersion';
import { fireShot, throwBomb } from '../../src/logic/projectiles';
import { cloudNow, dropAt, wallHalf, wallLine, wallsNow, zapsNow } from '../../src/logic/weather';
import type { Mon, RainProj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, A = S.iceWall.wall!, C = S.stormCloud.cloud!, R = S.fireRain.rain!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
/** `act`: it does as it likes. */
function foe(dx: number, dy = 0, kind: MonKind = 'skeleton', act = false, bid = 'hawk'): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; if (!act) m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = h().maxMp; h().cds[k] = 0; press(k); for (let i = 0; i < 6 && h().mkey !== k; i++) steps(1); /* (a hit-stop) */ expect(h().mkey).toBe(k); };
const wall = (): ReturnType<typeof wallsNow>[number] => { cast('iceWall'); until(() => wallsNow().length > 0, 0.5); return wallsNow()[0]; };
const b = () => runStats().branch, dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0, lost = (m: Mon): number => m.maxHp - m.hp;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(30); setBranch('element'); for (const k of ['strike', 'iceWall', 'stormCloud', 'fireRain']) placeNew(k); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.5); steps(2); Object.assign(h(), { x: 400, y: 222, face: 1 }); game.god = true; heard.length = 0;
});
afterEach(() => { endDojo(); game.god = false; overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); for (const k in inp.held) inp.held[k] = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('冰墙', () => {
  it('80 px in front, all across the room, 5 s: who stands there is struck, thrown up and slowed; the hero walks through', () => {
    const on = [foe(80, -30), foe(80, 30)], by = foe(140); const p = wall(); expect(p.x).toBeCloseTo(h().x + 80, 0); steps(1);
    for (const m of on) { expect(lost(m)).toBe(plainDmg(A.hit.mult!, 'mag', 0)); expect(m.state).toBe('air'); expect(slowLayers(m)).toBe(1); } expect(lost(by)).toBe(0); expect(heard).toContain('wall');
    until(free); inp.pad = { x: 1, y: 0, run: false }; steps(90); inp.pad = null; expect(h().x).toBeGreaterThan(p.x + 20); until(() => !wallsNow().length, 5); expect(p.t).toBeGreaterThanOrEqual(A.time);
  });
  it('every kind of small monster waits at it, is never pushed, and comes on once it is gone; an elite breaks it', () => {
    for (const kind of Object.keys(DEFAULT_DATA.monsters) as MonKind[]) {
      for (const m of W.ents) m.remove = true; W.projs = []; steps(1); Object.assign(h(), { x: 300, y: 222, face: 1 }); const p = wall(), edge = (m: Mon): number => p.x + wallHalf(p) + m.w / 2;
      until(free); const m = foe(280, 6, kind, true); m.cd = 0; const elite = isElite(m); if (elite) m.x = edge(m) + 4 /* (a 星骸魔像 keeps off and throws) */; let x = m.x, back = 0, near = Infinity;
      while (wallsNow().length) { if (elite) m.x -= 1; steps(1); if (!elite && wallsNow().length) { expect(m.x, `${kind} got through`).toBeGreaterThanOrEqual(edge(m) - 0.01); back = Math.max(back, m.x - x); x = m.x; near = Math.min(near, m.x); } }
      if (elite) { expect(p.t, kind).toBeLessThan(A.time); expect(lost(m), kind).toBeGreaterThan(0); continue; }
      expect(p.t, kind).toBeGreaterThanOrEqual(A.time); expect(back, `${kind} pushed`).toBeLessThan(12); m.cd = 0; const at = edge(m); let past = false; for (let i = 0; i < 60 * 12 && !past; i++) { steps(1); past = m.x < at - 4 || h().hp < h().maxHp || !['idle', 'walk'].includes(m.state); } expect(past, `${kind} goes on`).toBe(true);
    }
  });
  it('a run that ends at a place is over at the wall (石像鬼\'s horn, 晶甲虫\'s ram, 墨影\'s leap): it does not run on the spot', () => {
    for (const [kind, mv] of [['gargoyle', 'horn'], ['beetle', 'ram'], ['inkshade', 'leap']] as const) {
      for (const m of W.ents) m.remove = true; W.projs = []; steps(1); Object.assign(h(), { x: 300, y: 222, face: 1 }); wall(); until(free); const m = foe(150, 0, kind, true); Object.assign(m, { state: 'wind', st: 0, mv, cdir: -1, face: -1, cx: m.x }); until(() => m.state === 'lunge', 2); until(() => m.state === 'recover', 1.5); expect(wallsNow(), kind).toHaveLength(1);
    }
  });
  it('one thrown against it stops there; what stood where it came up stays on the far side', () => {
    const m = foe(80); wall(); until(() => m.state === 'idle', 4); m.foe = undefined; const p = wallsNow()[0]; steps(30); expect(m.x).toBeGreaterThanOrEqual(p.x); const q = foe(130); q.vx = -400; go(q, 'hurt'); q.stun = 0.4; steps(20); expect(q.x).toBeGreaterThanOrEqual(p.x + wallHalf(p) + q.w / 2 - 0.01);
  });
  it('close to it: a layer of 减速 every 0.5 s until they freeze; farther off none; that sets nothing off', () => {
    const p = wall(), m = foe(p.x - h().x + wallHalf(p) + 9 + 4), far = foe(p.x - h().x + 60); afflict(m, 'burn', 'fireball'); steps(65); expect(slowLayers(m)).toBeGreaterThanOrEqual(1); expect(has(far, 'slow')).toBe(false); expect(Object.values(b().reacts)).toEqual([0, 0, 0]); until(() => has(m, 'freeze'), 4);
  });
  it('a boss that touches it breaks it, held up by nothing: ice on whoever is within 60 px, 100 %; an elite post too, a small one not', () => {
    const p = wall(); until(free); const by = foe(p.x - h().x + 45), boss = foe(p.x - h().x + 60, 0, 'boss'); const x0 = p.x; steps(12); expect(wallsNow()).toHaveLength(1); const hp = lost(boss); boss.x = x0 + wallHalf(p) + boss.w / 2 - 1; const at = boss.x; steps(1); expect(wallsNow()).toHaveLength(0); expect(boss.x).toBeCloseTo(at, 0);
    expect(lost(boss) - hp).toBe(plainDmg(A.burst.mult!, 'mag', 0)); expect(lost(by)).toBe(plainDmg(A.burst.mult!, 'mag', 0)); expect(marksOn(boss)).toEqual(['ice']); expect(heard).toContain('wallBreak');
  });
  it('an elite or a boss nearer than 80 px: it comes up at their feet, and breaks there once it is up; a small monster too, so none is left on his side of it (BACKLOG 275)', () => { const near = foe(50), next = foe(66); const p = wall(); expect(p.x - h().x).toBeCloseTo(50, 0); expect(lost(near)).toBeGreaterThan(0); for (const m of [near, next]) m.state = 'idle'; for (let i = 0; i < 60; i++) { for (const m of [near, next]) m.x -= 2; steps(1); } for (const m of [near, next]) expect(m.x).toBeGreaterThan(p.x); until(free); W.projs = []; const boss = foe(44, 0, 'boss'); h().cds.iceWall = 0; const q = wall(); expect(Math.abs(q.x - boss.x)).toBeLessThan(2); until(() => q.dead === true, 0.6); expect(lost(boss)).toBe(plainDmg(A.hit.mult!, 'mag', 0) + plainDmg(A.burst.mult!, 'mag', 0)); });
  it('a boss rushing right over it in one step breaks it as well; one in the air above it does not', () => { const p = wall(); until(free); const boss = foe(p.x - h().x + 90, 0, 'boss'); steps(14); boss.z = 80; boss.vz = 0; boss.x = p.x; steps(1); expect(wallsNow()).toHaveLength(1); boss.x = p.x + 90; boss.z = 0; steps(1); boss.x = p.x - 90; steps(1); expect(wallsNow()).toHaveLength(0); });
  it('a bullet stops at it and its aim line ends there; an orb, a chain; a thrown bomb goes over; a beam or a blow close by is none of its business', () => {
    const p = wall(); until(free); const g = foe(p.x - h().x + 80, 0, 'gunner'), Sh = DEFAULT_DATA.monsters.gunner.attacks.shot; g.cdir = -1; const hp = h().hp; game.god = false; fireShot(g, Sh); const lane = (W.projs.find((q) => q.k === 'shot') as { lane: { x0: number; x1: number } }).lane; expect(wallLine(lane, g.x)).toBeCloseTo(p.x + wallHalf(p), 0);
    until(() => !W.projs.some((q) => q.k === 'shot'), 1); expect(h().hp).toBe(hp); expect(heard).toContain('ting'); expect(p.rang).toBeDefined();
    const O = DEFAULT_DATA.monsters.construct.attacks.orb; W.projs.push({ isProj: true, k: 'orb', x: g.x, y: h().y, z: 20, vx: -(O.speed ?? 90), to: 20, atk: 50, lv: 20, t: 0, A: O }); until(() => !W.projs.some((q) => q.k === 'orb'), 2); expect(h().hp).toBe(hp);
    const I = DEFAULT_DATA.monsters.inquisitor.attacks.chain; W.projs.push({ isProj: true, k: 'chain', x: g.x, from: g.x, y: h().y, z: 20, vx: -(I.speed ?? 300), lane: { x0: 20, x1: g.x, y: h().y, depth: 12 }, owner: g, atk: 50, lv: 20, t: 0, A: I, hitHero: false, drag: 0 }); until(() => !W.projs.some((q) => q.k === 'chain'), 2); expect(h().hp).toBe(hp);
    throwBomb(foe(p.x - h().x + 60, 0, 'imp'), DEFAULT_DATA.monsters.imp.attacks.throw); until(() => !W.projs.some((q) => q.k === 'bomb'), 3); expect(h().hp).toBeLessThan(hp);
  });
  it('the hero\'s own go through it: 飞弹, 火球', () => { wall(); until(free); const m = foe(170); press('atk'); until(() => lost(m) > 0, 2); steps(20); cast('fireball'); until(() => has(m, 'burn'), 2); expect(wallsNow()).toHaveLength(1); });
  it('near the end of the room it stands inside it; two may stand at once; another room leaves it behind; it never holds a door', () => {
    h().x = ROOM.w - 60; const p = wall(); expect(p.x).toBeLessThanOrEqual(ROOM.w - 20); until(free); h().x = 300; h().cds.iceWall = 0; cast('iceWall'); steps(14); expect(wallsNow()).toHaveLength(2); enterRoom(0); expect(wallsNow()).toHaveLength(0);
  });
  it('it sets off what burns where it comes up, and whom it falls on as it breaks', () => { const m = foe(80); afflict(m, 'burn', 'fireball'); wall(); until(() => b().reacts.steam === 1, 0.5); const p = wallsNow()[0], by = foe(p.x - h().x + 45); afflict(by, 'burn', 'fireball'); steps(12); foe(p.x - h().x, 0, 'boss'); until(() => !wallsNow().length, 0.5); until(() => b().reacts.steam === 2, 0.5); });
});

describe('雷云', () => {
  const cloud = (): void => { cast('stormCloud'); until(() => !!cloudNow(), 0.5); until(free); };
  it('12 s over the hero; at each skill a bolt on the nearest within 130 px: 70 %, 感电; nobody near: nothing', () => {
    cloud(); expect(cloudNow()!.left).toBeGreaterThan(C.time - 1); const far = foe(180); cast('blink'); expect(zapsNow()).toHaveLength(0); expect(lost(far)).toBe(0); until(free); far.remove = true; steps(1); h().x = 400; h().face = 1;
    const l = [foe(110), foe(-60), foe(90)]; cast('ray'); expect(zapsNow()).toHaveLength(1); expect(lost(l[1])).toBe(plainDmg(C.hit.mult!, 'mag', 0)); expect(has(l[1], 'shock')).toBe(true); expect(heard).toContain('cloudZap'); expect(dealt('stormCloud')).toBe(lost(l[1]));
    until(() => !cloudNow(), 13);
  });
  it('a 大飞弹 that lands calls one too, a small one does not; 0.4 s apart at least', () => {
    cloud(); const m = foe(60); inp.held.atk = true; until(() => lost(m) > 0, 1); expect(dealt('stormCloud')).toBe(0); until(() => dealt('atk3') > 0, 3); inp.held.atk = false; const one = dealt('stormCloud'); expect(one).toBeGreaterThan(0);
    until(free); steps(30); const n0 = dealt('stormCloud'); cast('gust'); const n1 = dealt('stormCloud'); expect(n1).toBeGreaterThan(n0); h().state = 'idle'; h().move = null; cast('strike'); expect(dealt('stormCloud')).toBe(n1);
  });
  it('it staggers nobody and sets a boss back by nothing; it goes on into the next room, not into the next run', () => {
    cloud(); const boss = foe(60, 0, 'boss'); boss.foe = { act: true } as Mon['foe']; go(boss, 'walk'); h().y = 240; cast('blink'); expect(lost(boss)).toBeGreaterThan(0); expect(boss.state).not.toBe('flinch'); enterRoom(0); expect(cloudNow()).not.toBeNull(); setBranch(null); expect(cloudNow()).toBeNull();
  });
  it('its bolts set off what is on them, each a cast of its own', () => { cloud(); const m = foe(70); afflict(m, 'burn', 'fireball'); cast('gust'); until(() => b().reacts.overload === 1, 0.5); until(free); steps(30); afflict(m, 'burn', 'fireball'); go(m, 'idle'); m.z = 0; m.x = h().x + 70; h().cds.gust = 0; cast('gust'); until(() => b().reacts.overload === 2, 0.5); });
});

describe('火雨', () => {
  const rain = (): RainProj => { cast('fireRain'); let p: RainProj | undefined; until(() => !!(p = W.projs.find((q): q is RainProj => q.k === 'rain')), 0.6); return p!; };
  it('ten within 1.6 s, on the 200 px from 0 to 300 where the most of them are, 100 % each and 灼烧; nobody there: 170 px in front', () => {
    const l = [foe(220), foe(250), foe(280, 6)], back = foe(-60); const p = rain(); expect(p.x - h().x).toBeCloseTo(200, 0); const t0 = p.t; until(() => p.n === R.n, 2); expect(p.t - t0).toBeLessThanOrEqual(R.time + 0.05); steps(2);
    for (const m of l) { expect(lost(m)).toBeGreaterThanOrEqual(plainDmg(1, 'mag', 0)); expect(has(m, 'burn')).toBe(true); } expect(lost(back)).toBe(0); expect(heard.filter((s) => s === 'fireDrop')).toHaveLength(R.n);
    until(() => !W.projs.length, 1); for (const m of W.ents) m.remove = true; steps(1); expect(rain().x - h().x).toBeCloseTo(170, 0);
  });
  it('all of them inside those 200 px, no two in a row on one spot, all over it', () => {
    const p = rain(), D = Array.from({ length: R.n }, (_, i) => dropAt(p, i)); for (const d of D) expect(Math.abs(d.x - p.x) + R.r).toBeLessThanOrEqual(R.wide / 2 + 0.01); for (let i = 1; i < D.length; i++) { expect(Math.abs(D[i].x - D[i - 1].x)).toBeGreaterThan(R.r / 2); expect(D[i].at).toBeGreaterThan(D[i - 1].at); }
    expect(Math.min(...D.map((d) => d.x))).toBeLessThan(p.x - 50); expect(Math.max(...D.map((d) => d.x))).toBeGreaterThan(p.x + 50);
  });
  it('once it falls the hero may go, or be struck: it goes on; 霸体 up to 0.3 s and no longer', () => {
    cast('fireRain'); steps(6); expect(statusOf(h())).toBe('armor'); let p: RainProj | undefined; until(() => !!(p = W.projs.find((q): q is RainProj => q.k === 'rain')), 0.6); steps(3); expect(statusOf(h())).toBeNull(); h().state = 'hurt'; h().stun = 0.3; h().move = null; until(() => p!.n === R.n, 2);
  });
  it('one cast: whoever is struck by several reacts once', () => { const m = foe(170); for (let i = 0; i < 3; i++) afflict(m, 'slow', 'icicle'); afflict(m, 'shock', 'strike'); const p = rain(); until(() => p.n === R.n, 2); steps(20); const r = b().reacts; expect(r.steam + r.overload).toBe(1); });
});

describe('words, the cores, the bot, the save', () => {
  const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
  it('what each says is what it does', () => {
    expect(text('iceWall')).toEqual(expect.arrayContaining(['身前立起一道冰墙，留 5 秒。', '小怪过不来，子弹打不穿。', '首领和精英撞得碎。', '挨着墙，一层层减速。', '留下减速，能引爆灼烧和感电。', '来源：王道关首领的星核']));
    expect(text('stormCloud')).toEqual(expect.arrayContaining(['一团云停在头顶，留 12 秒。', '你每放一个技能，它劈一下最近的敌人。', '大飞弹打中也算。', '留下感电，能引爆灼烧和减速。'])); expect(text('stormCloud').some((t) => /^感电 [\d.]+ 秒/.test(t))).toBe(true);
    expect(text('fireRain')).toEqual(expect.arrayContaining(['前面一大片连着落火。', '落起来以后，你就能走开。', '留下灼烧，能引爆减速和感电。'])); for (const [k, p] of [['iceWall', '墙：130%'], ['iceWall', '冰碴：100%'], ['stormCloud', '云：70%'], ['fireRain', '火雨：70% × 10 段']]) expect(text(k).some((t) => t.startsWith(p)), p).toBe(true);
  });
  it('chapter two\'s first three cores teach them to an 元素师 alone; the 飞弹 take their colours', () => {
    (['reynard', 'cyrus', 'victor'] as const).forEach((x, i) => { expect(coreSkill(W.D.bosses[x], 'element', 'mage')).toBe(['iceWall', 'stormCloud', 'fireRain'][i]); expect(coreSkill(W.D.bosses[x], null, 'mage')).toBeNull(); });
    for (const [k, m] of [['iceWall', 'ice'], ['stormCloud', 'thunder'], ['fireRain', 'fire']] as const) { cast(k); until(() => dyeNow()!.mark === m, 0.6); }
  });
  it('the bot: the cloud first and once; the wall when three come, it is hurt or a bullet is on its way; the rain on two or more', () => {
    h().mp = 9999; const no = (...ks: string[]): void => { for (const k of ks) h().cds[k] = 99; }; for (const k in h().cds) h().cds[k] = 99; const yes = (k: string): void => { h().cds[k] = 0; }; foe(150); yes('stormCloud'); expect(magePick(h())).toBe('stormCloud'); no('stormCloud');
    yes('iceWall'); expect(magePick(h())).not.toBe('iceWall'); const g = foe(200, 0, 'gunner'); g.cdir = -1; fireShot(g, DEFAULT_DATA.monsters.gunner.attacks.shot); g.remove = true; steps(1); expect(magePick(h())).toBe('iceWall'); W.projs = []; no('iceWall'); for (const k in h().cds) h().cds[k] = 99; yes('iceWall'); expect(magePick(h())).not.toBe('iceWall'); h().hp = h().maxHp * 0.5; expect(magePick(h())).toBe('iceWall'); h().hp = h().maxHp; foe(170); no('iceWall'); yes('fireRain'); expect(magePick(h())).toBe('fireRain'); no('fireRain'); foe(190); yes('iceWall'); expect(magePick(h())).toBe('iceWall');
  });
  it('versions 28 → 29 change nothing else', () => { const s = { cls: 'mage', lv: 30, bar: ['gust'], fresh: [] }; expect(upgrade({ v: 28, slots: [s] }, 28)).toMatchObject({ slots: [s] }); });
});
