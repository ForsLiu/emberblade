// BACKLOG 334 (SPEC M11 9., 验收·龙骑士): 龙威 as 火花 is, by real presses: the ring that burns up what flies at him; the shield in the floor; the twist that draws them in; the two gusts; the stamp. What teaches it, what the boxes say; the doors it opens.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { has } from '../../src/logic/afflict';
import { setBranch } from '../../src/logic/branch';
import { giftNow } from '../../src/logic/gift';
import { guardNow } from '../../src/logic/guard';
import { gustNow, orbitNow, plantNow } from '../../src/logic/might';
import { setShape, takeShape } from '../../src/logic/shapes';
import { plantBot, shieldPick } from '../../src/logic/shieldBot';
import { skillInfo } from '../../src/logic/skillInfo';
import { panelInfo } from '../../src/logic/optionInfo';
import { learned } from '../../src/logic/absorb';
import { chapterDungeons, coreSkill, lockNote } from '../../src/logic/chapter'; import { unlocked } from '../../src/logic/rooms';
import { isShut } from '../../src/logic/classes';
import { fireShot, throwBomb } from '../../src/logic/projectiles';
import { branchTally } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { SHAPES, type ShapeId } from '../../src/logic/data';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, K = 'dragonMight', F = D.skills.dragonMight.forms!, HP = 1e7, KEYS = ['shape', 'dragonBreath', 'dragonRush', K, 'guard', 'bash'];
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state) && h().z <= 0, key = (k: string): void => press(k as never);
function hall(s: ShapeId): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(30); setBranch('dragon'); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true });
  save.bar = [...KEYS, ...Array(14 - KEYS.length).fill(null)] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 400, face: 1, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 }); setShape(s); W.nums = [];
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9, pdef: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
/** One that may be moved about (one with `act` off is stood up again at once). */
const loose = (dx: number, dy = 0): Mon => { const m = foe(dx, 'skeleton', dy); m.foe = undefined; return m; };
const still = (m: Mon): Mon => { m.km = 0; return m; };
const struck = (from = 40, mult = 1, lift = 0): boolean => hitTarget({ team: 1, atk: 1000, lv: 30, hit: 1e9 }, h(), { mult, knock: 60, stun: 0.5, lift }, h().x + from * h().face);
/** One blow of multiplier 1 of this skill, in HP. */
const unit = (mult: number): number => mult * 1000;

beforeEach(() => { overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('解放 · 守护', () => {
  const shot = (dx: number): void => { const s = foe(dx, 'gunner' in D.monsters ? ('gunner' as MonKind) : ('bandit' as MonKind)), A = Object.values(D.monsters[s.kind as 'bandit'].attacks).find((a) => (a as { speed?: number }).speed)!; s.cdir = -Math.sign(dx); fireShot(s, A as never); };
  it('he is free at once; the ring stays 5 s, goes where he goes, and burns each in it once a second', () => {
    hall('free'); const a = still(foe(40)), far = still(foe(150)); const q: number[] = []; let hp = a.hp; key(K); let was = false; for (let i = 0; (orbitNow() || !was) && i < 400; i++) { was ||= !!orbitNow(); a.fx = {}; tick(STEP); if (i === 26) expect(free()).toBe(true); if (a.hp < hp) { q.push(hp - a.hp); hp = a.hp; } }
    expect(q.length).toBe(5); expect(new Set(q).size).toBe(1); expect(lost(far)).toBe(0); expect(orbitNow()).toBe(null);
    hall('free'); const b = still(foe(150)); key(K); until(() => !!orbitNow(), 0.3); until(free); h().x += 120; steps(2); expect(lost(b)).toBeGreaterThan(0); expect(has(b, 'burn')).toBe(true);
  });
  it('a bullet and a thrown bomb are ashes before they reach him, counted once and not sent back; without it they strike', () => {
    for (const on of [false, true]) for (const kind of ['shot', 'bomb']) {
      hall('free'); if (on) { key(K); until(() => !!orbitNow(), 0.3); until(free); } const hp = h().hp, n = branchTally.burnt, back = branchTally.thrownBack;
      if (kind === 'shot') shot(200); else { const m = foe(160, 'imp'); throwBomb(m, Object.values(D.monsters.imp.attacks).find((a) => (a as { delay?: number }).delay)! as never); }
      const own = W.projs.at(-1)!; for (let i = 0; i < 180 && !own.dead; i++) tick(STEP); steps(2); expect([h().hp < hp, branchTally.burnt - n, branchTally.thrownBack - back], `${kind} ${on}`).toEqual([!on, on ? 1 : 0, 0]);
    }
  });
  it('举盾 up in the ring: burnt up, not flung back as well', () => { hall('free'); key(K); until(() => !!orbitNow(), 0.3); until(free); const n = branchTally.burnt; shot(90); key('guard'); inp.held.guard = true; steps(30); inp.held.guard = false; expect([branchTally.burnt - n, branchTally.thrownBack, W.projs.filter((p) => p.k === 'back').length]).toEqual([1, 0, 0]); });
  it('another shape, another room: it goes on to its end; 一键复位 and a new run: gone', () => { hall('free'); key(K); until(() => !!orbitNow(), 0.3); until(free); takeShape(h(), 'drill'); steps(30); expect(orbitNow()).not.toBe(null); enterRoom(0); expect(orbitNow()).not.toBe(null); resetRun(); expect(orbitNow()).toBe(null); });
  it('no stagger and no push from it: a boss\'s hand stays up', () => { hall('free'); const s = foe(40, 'boss', 0, 'hawk'); s.mv = Object.keys(D.bosses.hawk.attacks)[0]; go(s, 'wind'); const x = s.x; key(K); until(() => lost(s) > 0, 1); expect([s.state, s.x]).toEqual(['wind', x]); });
});

describe('盾形 · 龙盾格挡', () => {
  const down = (): void => { key(K); until(() => !!plantNow() && !plantNow()!.rising, 0.5); };
  it('down in 0.12 s; then 0.2 s 完美: nothing lost, all of it on the shield, and it stays in the floor; after that an eighth and a third', () => {
    hall('ward'); key(K); steps(2); expect([statusOf(h()), plantNow()!.rising]).toEqual([null, true]); until(() => !plantNow()!.rising, 0.3); expect(statusOf(h())).toBe('inv'); const hp = h().hp; expect(struck()).toBe(false); expect([h().hp, giftNow()!.v, h().state]).toEqual([hp, 1, 'guard']);
    until(() => !guardNow(h()).perfect, 1); expect(statusOf(h())).toBe(null); struck(); const front = hp - h().hp; expect(giftNow()!.v).toBeCloseTo(1 + D.skills.guard.byCls!.knight.guard.gift!.keep, 5); expect(h().state).toBe('guard'); hall('ward'); setShape('free'); const was = h().hp; struck(-40); expect(front / (was - h().hp)).toBeCloseTo(0.12, 2);
  });
  it('he cannot walk or turn; his back is open', () => { hall('ward'); down(); const x = h().x; inp.pad = { x: -1, y: 1, run: false }; steps(20); expect([h().x, h().face, h().state]).toEqual([x, 1, 'guard']); inp.pad = null; until(() => !guardNow(h()).perfect, 1); struck(-40); expect(h().state).toBe('hurt'); steps(2); expect([plantNow(), h().cds[K]! > 11, h().cds.guard ?? 0]).toEqual([null, true, 0]); });
  it('the fire before it strikes every 0.4 s, and burns; behind him and farther on nothing; two seconds, and it is shoved by itself', () => {
    hall('ward'); const a = still(foe(30)), b = still(foe(-40)), c = still(foe(110)); let n = 0, hp = a.hp; down(); const t0 = game.atime; while (h().state === 'guard') { a.fx = {}; if (a.hp < hp) { n++; hp = a.hp; } tick(STEP); } expect(n).toBe(5); expect(game.atime - t0).toBeCloseTo(2, 1); expect([lost(b), lost(c)]).toEqual([0, 0]);
    expect([h().mkey, h().state]).toEqual([K, 'move']); const was = lost(a); until(free, 1); expect(lost(a) - was).toBeGreaterThanOrEqual(2400); hall('ward'); const m = still(foe(30)); down(); steps(2); expect(has(m, 'burn')).toBe(true);
  });
  it('the key again: shoved there and then, a 重击; held down from the first it is not', () => {
    hall('ward'); const s = foe(40, 'boss', 0, 'hawk'); inp.held[K] = true; down(); steps(20); expect(h().state).toBe('guard'); s.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; go(s, 'wind'); key(K); until(() => s.state === 'interrupted', 0.4); expect(h().mkey).toBe(K); until(free, 1); expect(h().cds[K]).toBeGreaterThan(11); expect(h().cds.guard ?? 0).toBe(0);
  });
  it('pressed again before it stands: kept, and shoved the moment it does; no 冷却中', () => { for (const n of [2, 4, 6]) { hall('ward'); key(K); steps(n); W.nums = []; key(K); steps(1); expect([plantNow()!.rising, inp.buf], String(n)).toEqual([true, K]); until(() => h().mkey === K, 0.15); expect(W.nums).toEqual([]); } });
  it('out of it by 后跳, 前滚翻, 普攻, another skill or another shape; the cooldown runs from then', () => { for (const k of ['back', 'roll', 'atk', 'bash']) { hall('ward'); down(); steps(20); expect(h().cds[K]).toBe(12); key(k); steps(2); expect([plantNow(), h().mkey], k).toEqual([null, k === 'atk' ? 'atk1' : k]); expect(h().cds[K]).toBeLessThan(12); } hall('ward'); down(); inp.ax = 1; takeShape(h(), 'free'); steps(2); expect([plantNow(), guardNow(h()).on]).toEqual([null, false]); });
});

describe('剑形 · 螺旋绞杀', () => {
  it('ten turns and a last one on all about him, 霸体 from end to end', () => {
    hall('drill'); const a = still(foe(50)), b = still(foe(-50)), c = still(foe(150)); let n = 0, hp = a.hp; key(K); until(() => h().mkey === K, 0.3); while (h().mkey === K) { expect(statusOf(h())).toBe('armor'); if (a.hp < hp) { n++; hp = a.hp; } tick(STEP); } expect(n).toBe(11); expect(lost(a)).toBe(lost(b)); expect(lost(c)).toBe(0); expect(lost(a)).toBeGreaterThan(unit(5.5)); hall('drill'); key(K); steps(10); struck(40, 1, 300); expect(h().state).toBe('move');
  });
  it('small ones come in to him from either side; an elite and a boss stay', () => { hall('drill'); const a = loose(110), b = loose(-90, 14), c = foe(80, 'golem', 40), x = c.x; key(K); until(() => h().mkey === K, 0.3); until(() => h().mt > 1.1, 2); expect(Math.abs(a.x - h().x)).toBeLessThan(40); expect(Math.abs(b.x - h().x)).toBeLessThan(40); expect(Math.abs(b.y - h().y)).toBeLessThan(6); expect(c.x).toBe(x); });
});

describe('翼形 · 振翼', () => {
  it('two gusts to 170 before him, half as hard to 80 behind; they burn, and the small ones are blown to one end', () => {
    hall('wing'); const a = still(foe(100)), b = still(foe(-50)), c = still(foe(200)), d = still(foe(-110)); key(K); until(() => h().mt > 0.21 && h().mkey === K, 1); const one = lost(a); expect(one).toBe(2 * lost(b)); until(free, 2); expect(lost(a)).toBeGreaterThanOrEqual(2 * one); expect([lost(c), lost(d)]).toEqual([0, 0]); expect(has(a, 'burn')).toBe(true); expect(gustNow()!.n).toBe(1);
    hall('wing'); const s = [30, 70, 110].map((x) => loose(x)), y = h().x; key(K); until(() => h().mkey === K, 0.3); until(free, 2); until(() => s.every((m) => m.z <= 0), 2); for (const m of s) expect(m.x - y).toBeGreaterThan(140); 
  });
  it('whoever stands in the middle of him is struck by one side only', () => { hall('wing'); const a = still(foe(0)), b = still(foe(60)); key(K); until(() => lost(b) > 0, 1); expect(lost(a)).toBe(lost(b)); });
  it('in the air: he stays up till the second is out, and it reaches the floor', () => { hall('wing'); const a = still(foe(60)); key('jump'); until(() => h().z > 50, 1); const z = h().z; key(K); until(() => h().mkey === K, 0.3); until(() => h().mt > 0.4, 1); expect(h().z).toBeGreaterThan(z - 15); expect(lost(a)).toBeGreaterThan(0); until(free, 2); });
});

describe('骑乘 · 践踏', () => {
  it('one blow 110 to either side, thrown up, a 重击; he is never staggered', () => {
    hall('mount'); const a = still(foe(90)), b = still(foe(-90)), c = still(foe(150)), s = foe(40, 'boss', 0, 'hawk'); s.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; go(s, 'wind'); key(K); until(() => h().mkey === K, 0.3); until(() => h().mt > 0.4); expect(lost(a)).toBe(0); struck(40, 1, 300); expect(h().state).toBe('move'); until(() => lost(a) > 0, 0.5); expect(lost(a)).toBe(lost(b)); expect(lost(a)).toBeGreaterThan(unit(4)); expect(lost(c)).toBe(0); expect(s.state).toBe('interrupted'); until(free, 2);
    hall('mount'); const m = loose(60); key(K); until(() => m.z > 15, 1);
  });
});

describe('all five', () => {
  it('fifteen ways, one cooldown for the five of a key; 55 MP, 12 s', () => { for (const k of ['dragonBreath', 'dragonRush', K]) expect(Object.keys(D.skills[k].forms!)).toEqual([...SHAPES]); for (const s of SHAPES) { hall(s); const mp = h().mp; key(K); steps(3); expect(mp - h().mp, s).toBeGreaterThan(54); for (let i = 0; i < 300 && !(free() && !plantNow()); i++) tick(STEP); expect(h().cds[K], s).toBeGreaterThan(9); const c = h().cast; setShape('free'); key(K); steps(3); expect(h().cast, s).toBe(c); } });
  it('审判庭地牢\'s core at Lv 30; the three dungeons are open to all three, the 镜湖 not yet', () => {
    expect(coreSkill(D.bosses.victor, 'dragon', 'knight')).toBe(K); hall('free'); setHeroSw({ learnAll: false }); save.cleared = 7; expect(learned(K)).toBe(false); save.cleared = 8; expect(learned(K)).toBe(true);
    endDojo(); expect([isShut('knight', 'ch2'), isShut('knight', 'lake')]).toEqual([false, true]); const C = chapterDungeons(2); for (const b of ['paladin', 'judge', 'dragon'] as const) for (const [i, d] of C.slice(0, 3).entries()) { Object.assign(save, newSave('knight'), { started: true, lv: 30, cleared: 5 + i, finished: true, branch: b }); expect(unlocked(d), `${b} ${i} ${lockNote(d, save)}`).toBe(true); }
  });
  it('the bots: each way when there is somebody for it; the shield shoved once nobody is at it', () => {
    for (const s of SHAPES) { hall(s); for (const x of [30, 38]) foe(x); h().cds = { shape: 9, dragonBreath: 9, dragonRush: 9 } as unknown as Hero['cds']; expect(shieldPick(h()), s).toBe(K); W.ents = W.ents.filter((e) => e.kind !== 'golem'); expect(shieldPick(h()), s).toBe(null); }
    hall('ward'); const a = foe(30); key(K); until(() => !!plantNow() && !plantNow()!.rising, 1); expect(plantBot(h())).toBe(true); expect(inp.buf).toBe(null); a.x += 200; plantBot(h()); steps(2); expect(h().state).toBe('move'); expect(plantBot(h())).toBe(false);
  });
  it('what the boxes say', () => {
    const say = (ls: { text: string }[]): string => ls.map((l) => l.text).join('\n'); for (const s of SHAPES) { hall(s); const i = skillInfo(K)!; expect(say(i.lines), s).not.toMatch(/\{(?!普攻)/); expect(i.parts.length, s).toBeGreaterThan(0); expect(say(panelInfo(s).lines), s).toContain('龙威：'); expect(panelInfo(s).lines.length, s).toBeLessThanOrEqual(15); expect(say(i.lines), s).toContain('刚插下的 0.2 秒算完美举盾，不掉血。'); }
    hall('mount'); expect(skillInfo(K)!.parts.map((p) => [p.mult, p.n])).toEqual([[F.mount!.hits![0].mult, 1]]); setShape('wing'); expect(skillInfo(K)!.parts[0].n).toBe(2); setShape('drill'); expect(skillInfo(K)!.parts.map((p) => p.mult)).toEqual([0.42, 1.8]); setHeroSw({ learnAll: false }); save.cleared = 7; for (const s of SHAPES) { expect(say(panelInfo(s).lines), s).not.toContain('龙威'); } expect(say(panelInfo('mount').lines)).toContain('走路、奔跑快 40%。');
  });
});
