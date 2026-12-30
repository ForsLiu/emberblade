// BACKLOG 205 (SPEC M8 6. and 枪手技能总表, docs/CLASS.md 机械的规矩): 加农炮 (the shell, where it goes off), 火焰喷射器 (nine ticks, a
// burn), 发条兵 and 哨戒炮台 (they wait for the hero's own hits, whom they strike, their springs, a new room); where the four are
// learned; 补学; the bots.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, save, newSave, W } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { addPost, clearPosts, resetDojo, selPost, setAttrs, setClass, setHeroSw } from '../../src/logic/dojo';
import { clearDojoStats, dojoStats } from '../../src/logic/dojoStats';
import { fixSave } from '../../src/logic/gear';
import { startRun } from '../../src/logic/dojoRun';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { machinesActive, machinesOut, type Machine } from '../../src/logic/machines';
import { setBot, bot } from '../../src/logic/bot';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { learned } from '../../src/logic/absorb';
import { isElite, statusOf } from '../../src/logic/status';
import { has } from '../../src/logic/afflict';
import { keepsCopy, SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import type { GrenadeProj, Mon, WaveProj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, SHOT = S.bigShot.shots![0], NEW = ['bigShot', 'windup', 'flamer', 'turret'];
const RUN = S.windup.machine! as Extract<Machine['M'], { kind: 'windup' }>, GUN = S.turret.machine! as Extract<Machine['M'], { kind: 'turret' }>, ACTIVE = DEFAULT_DATA.moves.gunner.active;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): void => { for (let i = 0; i < s * 60 && !f(); i++) tick(STEP); expect(f()).toBe(true); };
const row = (k: string) => runStats().moves[k] ?? { uses: 0, dmg: 0 };
/** Hits and damage of skill `k` since `again()` (the 修炼场's stats). */
const hits = (k: string): number => dojoStats().moves[k]?.hits ?? 0, dealt = (k: string): number => dojoStats().moves[k]?.dmg ?? 0;
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state) && h().z === 0;
const shell = (): WaveProj | undefined => W.projs.find((p): p is WaveProj => p.k === 'wave' && p.look === 'shell');
/** A post whose middle is `d` px in front of the hero. */
function post(d: number, size: 'mob' | 'boss' = 'mob', dy = 0): Mon { addPost({ size }); const e = selPost()!; e.post!.hx = e.x = h().x + d; e.post!.hy = e.y = h().y + dy; return e; }
/** Everything afresh, the hero at x 200 facing right. */
function again(): void { resetDojo(); clearPosts(); clearDojoStats(); steps(1); Object.assign(h(), { x: 200, y: 222, face: 1 }); }
/** Casts `k` and waits until the hero is free again. */
function cast(k: string): void { h().cds[k] = 0; press(k as 'atk'); steps(1); expect(h().mkey).toBe(k); until(free); }
/** One hit of the hero's own on `m`, from where they stand. */
const strike = (m: Mon): void => { hitTarget(h(), m, { mult: 0.1 }, h().x, 'atk1', 9999); };
const tip = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true, lv: 20, cleared: 5 });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false;
  Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null }); setBot(false);
  overrideRandom(() => 0.5); hooks.writeSave = () => {};
  startDojo('town', true); setClass('gunner'); setHeroSw({ infMp: true, noCd: true }); again();
});
afterEach(() => { overrideRandom(null); fixSeed(null); });

describe('加农炮', () => {
  it('one shell: the one it strikes takes it and the burst, those around it the burst alone', () => {
    const a = post(150); cast('bigShot'); until(() => !shell()); expect(hits('bigShot')).toBe(2);
    const alone = dealt('bigShot'); again(); const b = post(150); post(180); post(180, 'mob', 40); cast('bigShot'); until(() => !shell()); steps(2);
    expect(hits('bigShot')).toBe(3); // beside it: the burst; 40 px down the floor: nothing
    expect(dealt('bigShot') / alone).toBeCloseTo((SHOT.mult! + 2 * SHOT.boom!.mult!) / (SHOT.mult! + SHOT.boom!.mult!), 1); expect(a.dead || b.dead).toBeFalsy();
  });
  it('strikes one in the hero\'s face; the first in the row stops it; flies 300 px and goes off there', () => {
    post(12); cast('bigShot'); expect(hits('bigShot')).toBe(2);
    again(); post(120); post(260); cast('bigShot'); until(() => !shell()); steps(2); expect(hits('bigShot')).toBe(2);
    again(); post(16 + SHOT.range + 30); cast('bigShot'); until(() => !shell()); steps(1); expect(hits('bigShot')).toBe(1); // past its flight, inside the burst
  });
  it('throws the one it struck, a 重击; the hero slides back; 霸体 until it is out', () => {
    const m = makeMon('skeleton', 330, 222); m.inv = 0; m.hp = m.maxHp = 1e5; go(m, 'idle'); W.ents.push(m); const own = h().x;
    press('bigShot'); steps(2); expect(statusOf(h())).toBe('armor'); until(() => h().mt > 0.26); expect(statusOf(h())).toBeNull(); until(() => !shell()); const x0 = m.x; secs(0.5); until(free);
    expect(m.x).toBeGreaterThan(x0 + 15); expect(h().x).toBeLessThan(own - 8); expect(SHOT.heavy).toBe(true);
  });
  it('a 手雷 in its way goes off too', () => {
    post(140); press('grenade'); steps(1); until(() => h().mt >= W.D.skills.grenade.cancel); const g = W.projs.find((p): p is GrenadeProj => p.k === 'grenade')!; cast('bigShot'); until(() => !!g.dead, 0.6); expect(g.t).toBeLessThan(g.L.fuse); steps(2); expect(hits('bigShot')).toBeGreaterThan(0);
  });
  it('flight and burst grow with skill range; the info', () => {
    setAttrs({ range: 1 }); again(); post(16 + SHOT.range + 200); cast('bigShot'); until(() => !shell()); steps(1); expect(hits('bigShot')).toBe(2); setAttrs({ range: 0 });
    const T = tip('bigShot'); expect(T).toContain('重炮手的基础技能 · 重火器 · 物理'); expect(T).toContain('把打中的敌人顶出去。'); expect(T).toContain('来源：升到 Lv 3 学会'); expect(T).toContain('霸体：0–0.24 秒');
    expect(skillInfo('bigShot')!.parts.map((p) => [p.part, p.mult, p.n])).toEqual([['炮弹', 3, 1], ['炸开', 1.2, 1]]);
  });
});

describe('火焰喷射器', () => {
  it('nine ticks on one that stands in it, behind the hero none; it burns; 霸体 all the way', () => {
    const m = post(60); post(-40); press('flamer'); steps(10); expect(statusOf(h())).toBe('armor'); until(free); expect(hits('flamer')).toBe(9); expect(has(m, 'burn')).toBe(true);
    const T = tip('flamer'); expect(T).toContain('重炮手的基础技能 · 重火器 · 物理'); expect(T.some((l) => l.startsWith('灼烧：每跳'))).toBe(true); expect(T).not.toContain('能用方向键左右往前后走。'); expect(skillInfo('flamer')!.parts.map((p) => [p.part, p.mult, p.n])).toEqual([['火焰', 0.45, 9]]);
  });
  it('walks the way held at 40, never turning', () => {
    press('flamer'); steps(3); const x0 = h().x; inp.pad = { x: -1, y: 0, run: false }; secs(0.5); expect(h().face).toBe(1); expect(x0 - h().x).toBeGreaterThan(14); expect(x0 - h().x).toBeLessThan(24); inp.pad = null;
  });
});

describe('哨戒炮台', () => {
  it('fires only within two seconds of the hero\'s own last hit', () => {
    const m = post(120); cast('turret'); expect(machinesOut()).toHaveLength(1); secs(3); expect(hits('turret')).toBe(0); // the hero stands by: so does it
    strike(m); expect(machinesActive()).toBe(true); secs(ACTIVE + 1); const n = hits('turret'); expect(n).toBe(Math.floor(ACTIVE / GUN.every) + 1);
    expect(machinesActive()).toBe(false); secs(2); expect(hits('turret')).toBe(n); // its own hits do not keep it going
  });
  it('a hit that only follows the hero\'s (a set\'s, a 史诗\'s) does not start it', () => {
    const m = post(120); cast('turret'); hitTarget(h(), m, { mult: 0.1 }, h().x, W.D.sets[Object.keys(W.D.sets)[0]].name, 9999); expect(machinesActive()).toBe(false); strike(m); expect(machinesActive()).toBe(true);
  });
  it('strikes whom the hero is fighting; out of its reach, the nearest', () => {
    const near = post(70), far = post(200), hp = (e: Mon) => runStats().dmgDealt && e.post; cast('turret'); expect(hp(far)).toBeDefined();
    strike(far); steps(12); expect(machinesOut()[0].target).toBe(far); far.post!.hx = far.x = h().x + 700; strike(far); steps(12); expect(machinesOut()[0].target).toBe(near);
  });
  it('one blow on several: the nearest to the hero, whichever came into the room last', () => {
    const near = post(50), far = post(90); expect(W.ents.indexOf(far)).toBeGreaterThan(W.ents.indexOf(near)); cast('turret'); cast('flamer'); expect(machinesOut()[0].target).toBe(near);
  });
  it.each([[0, 1], [1, 0]])('one blow on an elite farther off and a small one nearer: the elite, whichever came in last (%i, %i)', (...order) => {
    for (const i of order) { const m = makeMon(i ? 'golem' : 'skeleton', i ? 285 : 250, 222); m.inv = 0; m.hp = m.maxHp = 1e5; go(m, 'idle'); m.cd = 99; W.ents.push(m); }
    const big = W.ents.find((e) => e.kind === 'golem')!; expect(isElite(big)).toBe(true); cast('turret'); expect(machinesActive()).toBe(false); press('scatter'); until(machinesActive, 1); steps(12); expect(machinesOut()[0].target).toBe(big);
  });
  it('one behind it too, up in the air too; it takes no hit and stands in nobody\'s way', () => {
    const m = post(-60); cast('turret'); strike(m); steps(12); expect(machinesOut()[0].face).toBe(-1); expect(hits('turret')).toBe(1); expect(W.ents).not.toContain(machinesOut()[0]);
  });
  it('several at once, no limit; each falls apart when its spring is out; rolling past does not wind it before 转职', () => {
    for (let i = 0; i < 10; i++) cast('turret'); expect(machinesOut()).toHaveLength(10); // 10 × 0.45 s < 14 s
    again(); expect(machinesOut()).toHaveLength(0); cast('turret'); const q = machinesOut()[0]; secs(2); const left = q.left; press('roll'); secs(1); expect(q.left).toBeCloseTo(left - 1, 1); expect(q.loose).toBe(0);
    secs(q.left - 0.1); expect(machinesOut()).toHaveLength(1); secs(0.3); expect(machinesOut()).toHaveLength(0);
  });
  it('the HP bar and the hero\'s foe stay with the one the hero fights', () => {
    game.dojo = null; Object.assign(save, newSave('gunner'), { started: true, lv: 20, cleared: 5 }); fixSave(); resetRun(); game.freeSkills = true; const put = (x: number): Mon => { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e5; go(m, 'idle'); W.ents.push(m); return m; };
    Object.assign(h(), { x: 200, y: 230, face: 1, inv: 99 }); h().mp = h().maxMp = 1e4; const near = put(280); press('turret'); steps(20); const far = put(900); strike(far); steps(12); expect(near.hp).toBeLessThan(near.maxHp); expect(game.focus).toBe(far);
  });
  it('comes along into a new room, in front of the hero, its spring as it was, waiting for a hit there; a 发条兵 does not', () => {
    const m = post(400); cast('turret'); cast('turret'); cast('windup'); strike(m); secs(0.2); const left = machinesOut().map((q) => q.left); game.dojo = null; enterRoom(0);
    expect(machinesOut().map((q) => [q.M.kind, q.left])).toEqual([['turret', left[0]], ['turret', left[1]]]); expect(machinesActive()).toBe(false);
    for (const q of machinesOut()) { expect(q.x).toBeGreaterThan(h().x); expect(q.x - h().x).toBeLessThan(80); } expect(machinesOut()[0].x).not.toBe(machinesOut()[1].x);
    resetRun(); expect(machinesOut()).toHaveLength(0);
  });
  it('the info', () => {
    const T = tip('turret'); for (const l of ['发条师的基础技能 · 机械 · 物理', '发条走 14 秒，走完散架。', '你不动手，它不开火。', '能放几座，看冷却和发条。', '来源：发条矿场首领的星核']) expect(T).toContain(l);
    expect(skillInfo('turret')!.parts.map((p) => [p.part, p.mult, p.n])).toEqual([['炮台', 0.7, 1]]);
  });
});

describe('发条兵', () => {
  it('runs to the nearest one ahead, off the row too, and goes off: everything within 46 px, once', () => {
    post(150, 'mob', 14); post(175, 'mob', 14); post(300); cast('windup'); until(() => !machinesOut().length, 2); expect(hits('windup')).toBe(2); expect(row('windup').uses).toBe(1);
  });
  it('is sent by the press: no hit of the hero\'s needed; it goes for the one the hero is fighting first', () => {
    const near = post(100), foe = post(-120); strike(foe); press('windup'); until(() => machinesOut().length > 0); steps(1); expect(machinesOut()[0].target).toBe(foe); expect(near.dead).toBeFalsy(); until(() => !machinesOut().length, 2); expect(hits('windup')).toBe(1);
  });
  it('nobody ahead: 160 px on, then it goes off; at the wall sooner', () => {
    press('windup'); until(() => machinesOut().length > 0); const q = machinesOut()[0], x0 = q.x; until(() => !machinesOut().length, 2); expect(q.x - x0).toBeGreaterThan(RUN.run - 4); expect(q.x - x0).toBeLessThan(RUN.run + 4);
    Object.assign(h(), { x: 80, face: -1 }); press('windup'); until(() => machinesOut().length > 0); until(() => !machinesOut().length, 0.6);
  });
  it('throws small ones up; the info', () => {
    const m = makeMon('skeleton', 320, 222); m.inv = 0; m.hp = m.maxHp = 1e5; go(m, 'idle'); m.cd = 99; W.ents.push(m); cast('windup'); until(() => m.z > 10, 2);
    const T = tip('windup'); expect(T).toContain('发条师的基础技能 · 机械 · 物理'); expect(T).toContain('前面没有敌人，就往前跑一段再炸。'); expect(skillInfo('windup')!.parts.map((p) => [p.part, p.mult, p.n])).toEqual([['自爆', 3, 1]]);
  });
});

describe('learning them', () => {
  it('加农炮 at Lv 3, 发条兵 at Lv 6, 火焰喷射器 and 哨戒炮台 with 灰烬林 and 发条矿场; never the 剑士', () => {
    game.dojo = null; const got = (o: object): string[] => { Object.assign(save, newSave('gunner'), o); return NEW.filter(learned); };
    expect(got({ lv: 2 })).toEqual([]); expect(got({ lv: 3 })).toEqual(['bigShot']); expect(got({ lv: 6, cleared: 2 })).toEqual(['bigShot', 'windup']); expect(got({ lv: 12, cleared: 3 })).toEqual(['bigShot', 'windup', 'flamer']); expect(got({ lv: 16, cleared: 4 })).toEqual(NEW);
    Object.assign(save, newSave(), { lv: 50, cleared: 5 }); expect(NEW.filter(learned)).toEqual([]);
  });
  const one = (s: object): Record<string, unknown> => (upgrade({ v: 5, slots: [s] }, 5).slots as Record<string, unknown>[])[0];
  it('补学, from version 5 and all the way from the 枪手 of version 4; once', () => {
    const bar = ['kick', 'scatter', ...Array(12).fill(null)], g = { cls: 'gunner', lv: 2, cleared: 0, bar, fresh: [] }; expect(one(g)).toEqual(g);
    expect(one({ ...g, lv: 14, cleared: 4 })).toEqual({ ...g, lv: 14, cleared: 4, bar: ['kick', 'scatter', ...NEW, ...Array(8).fill(null)], fresh: NEW });
    const sw = { cls: 'swordsman', lv: 30, cleared: 7, bar, fresh: [] }; expect(one(sw)).toEqual(sw); expect(keepsCopy(4, 19)).toBe(false); expect(keepsCopy(5, 19)).toBe(false); /* (19 → 20 keeps one, BACKLOG 226) */ expect(keepsCopy(3)).toBe(true);
    const r = JSON.parse((JSON.parse(fs.readFileSync('tests/fixtures/saves/v4.json', 'utf8')) as { storage: Record<string, string> }).storage['ember-trial-roster']), now = upgrade(r, 4), s = (now.slots as { bar: string[]; fresh: string[] }[])[0];
    expect(now.v).toBe(SAVE_VERSION); expect(s.fresh).toEqual(['grenade', 'fanfire', 'spinKick', 'bigShot', 'windup']); expect(upgrade(now, SAVE_VERSION)).toEqual(now);
    game.dojo = null; Object.assign(save, JSON.parse(JSON.stringify(s))); fixSave(); expect(save.bar).toEqual(s.bar); expect(save.fresh).toEqual(s.fresh);
  });
  it('wrong numbers are told', () => {
    const bad = (f: (d: typeof DEFAULT_DATA) => void): boolean => { const d = clone(DEFAULT_DATA); f(d); return dataIssues(d).length > 0; };
    expect(bad(() => {})).toBe(false); expect(bad((d) => { d.skills.turret.machine!.life = 0; })).toBe(true); expect(bad((d) => { (d.skills.windup.machine as { kind: string }).kind = 'x'; })).toBe(true); expect(bad((d) => { d.skills.bigShot.shots![0].boom!.r = 0; })).toBe(true); expect(bad((d) => { d.moves.gunner.active = 0; })).toBe(true);
  });
});

describe('the bots', () => {
  it.each(['walk', 'fast'] as const)('the %s one uses all four on a pack, each with damage of its own', (style) => {
    overrideRandom(null); game.dojo = null; Object.assign(save, newSave('gunner'), { started: true, lv: 20, cleared: 5 }); fixSave(); fixSeed(4); resetRun(); bot.guard = true;
    for (const x of [430, 470, 520]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 30000; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); steps(60 * 30); setBot(false); for (const k of NEW) { expect(row(k).uses, k).toBeGreaterThan(0); expect(row(k).dmg, k).toBeGreaterThan(0); }
  });
  it('the sequence bot of the 修炼场 casts all four, a row each in the stats', () => {
    startRun({ seq: ['turret', 'windup', 'bigShot', 'atk', 'flamer'], seconds: 15 }); steps(60 * 17); for (const k of NEW) { expect(row(k).uses, k).toBeGreaterThan(1); expect(row(k).dmg, k).toBeGreaterThan(0); }
  });
});
