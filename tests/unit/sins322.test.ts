// BACKLOG 322 (SPEC M11 9., 验收·惩戒骑士): 罪状 by real blows and put on by hand: each of the five counted once, whoever put it there, none used up; what a 惩戒骑士 deals for them and his 惩戒 on top; 虚弱, and who
// it weakens by how much; whom a chain cannot hold; the box: what one blow draws, of one and of several, full, kept through a door; of no other branch; what the boxes of words say.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { hooks, newSave, save, W, game } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, nextWave, resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, atkOf, has, held, type FxTable } from '../../src/logic/afflict';
import { boxNow, countSins, drawnBy, nearestSins, setBox, SINS, sinsOn, wispsNow } from '../../src/logic/sins';
import { giftStore } from '../../src/logic/gift';
import { setBranch } from '../../src/logic/branch';
import { faithTime, heroUp } from '../../src/logic/damage';
import { heroStats } from '../../src/logic/heroStats';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { runStats } from '../../src/logic/stats';
import { dojoStats } from '../../src/logic/dojoStats';
import { tidyLayout } from '../../src/logic/skillbar';
import { shieldPick } from '../../src/logic/shieldBot';
import { throwBomb } from '../../src/logic/projectiles';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, C = D.branches.judge.core!.sins!, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, box = (): number => boxNow()!.v, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(branch: 'judge' | 'paladin' | null = 'judge'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(20); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true }); save.bar = tidyLayout();
  for (const k of ['bash', 'maul', 'sunder', 'chains', 'dragonBreath', 'swath']) if (!save.bar.includes(k)) save.bar[save.bar.findIndex((q) => !['bash', 'maul', 'sunder', 'chains', 'dragonBreath', 'swath', 'guard'].includes(q as string))] = k;
  for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 300, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 });
}
function foe(dx: number, kind: MonKind = 'skeleton', dy = 0, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const cast = (k: string): void => { h().cds[k] = 0; h().mp = 1e4; press(k as never); until(() => h().state === 'move'); until(free); };
/** The third of the chain alone, as it lands. */
const smash = (ms: Mon[], cast_ = ++h().cast): number[] => ms.map((m) => { const was = m.hp, b = W.D.moves.knight.atk3.hits![0]; hitTarget(h(), m, b, h().x, 'atk3', cast_); return was - m.hp; });
const give = (m: Mon, n: number): void => { for (const s of SINS.slice(0, n)) afflict(m, s, 'test', 60); };

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('罪状', () => {
  it('盾砸, 盾击, 重锤: 虚弱; 破甲斩: 破甲; 审讯锁链: 禁锢; the other two put on by hand: five, each once', () => {
    for (const k of ['bash', 'maul']) { hall(); const m = foe(30); cast(k); expect(sinsOn(m), k).toEqual(['feeble']); }
    hall(); let m = foe(34, 'golem'); m.km = 0; inp.held.atk = true; until(() => has(m, 'feeble'), 4); inp.held.atk = false; expect(dojoStats().moves.atk3.hits).toBe(1); until(free);
    m.remove = true; m = foe(40); cast('sunder'); expect(sinsOn(m)).toEqual(['break']); m.x = h().x + 60; Object.assign(m, { z: 0, vz: 0 }); go(m, 'idle'); cast('chains'); expect(sinsOn(m)).toEqual(['break', 'bind']);
    afflict(m, 'burn', 'test'); afflict(m, 'fear', 'test'); afflict(m, 'burn', 'test'); expect(sinsOn(m)).toEqual(['break', 'bind', 'burn', 'fear']); smash([m]); expect(countSins(m)).toBe(5);
  });
  it('poison, bleeding, being slowed, struck blind are none; nobody is rid of any by a blow; each goes in its own time', () => {
    const m = foe(40, 'golem'); for (const k of ['poison', 'bleed', 'slow', 'blind', 'shock', 'numb'] as const) afflict(m, k, 'test'); expect(countSins(m)).toBe(0); afflict(m, 'break', 'test', 3); smash([m]); smash([m]); expect(countSins(m)).toBe(2);
    const T = faithTime(3, heroStats().fai); secs(T + 0.1); expect(sinsOn(m)).toEqual(['feeble']); secs(faithTime(W.D.status.feeble.time, heroStats().fai) - T); expect(countSins(m)).toBe(0);
  });
  it('each: more dealt; 惩戒 more again; another branch\'s skill neither', () => {
    for (let n = 0; n <= 5; n++) {
      const m = foe(40, 'golem'); m.km = 0; m.pdef = 0; give(m, n); expect(heroUp(m, 'atk1')).toBeCloseTo(C.up * n, 6); expect(heroUp(m, 'sunder')).toBeCloseTo(C.up * n, 6); expect(heroUp(m, 'lightHammer')).toBe(0);
      const plain = foe(40, 'golem'); plain.pdef = 0; const base = smash([plain])[0], got = smash([m])[0]; expect(got / base, String(n)).toBeCloseTo(1 + (C.up + C.more) * n, 3);
      const one = (q: Mon): number => { const was = q.hp; hitTarget(h(), q, { mult: 1 }, h().x, 'atk1', ++h().cast); return was - q.hp; }, clean = foe(40, 'golem'); clean.pdef = 0; expect(one(m) / one(clean)).toBeCloseTo(1 + C.up * Math.max(n, 1), 2); // (虚弱 by the blow before)
      for (const q of [m, plain, clean]) q.remove = true;
    }
  });
  it('a first blow is not the harder for the 虚弱 it brings itself', () => { const m = foe(40, 'golem'), a = foe(40, 'golem'), { punish: _p, ...b } = W.D.moves.knight.atk3.hits![0]; const [x] = smash([m]); hitTarget(h(), a, b, h().x, 'atk3', ++h().cast); expect(has(m, 'feeble')).toBe(true); expect(has(a, 'feeble')).toBe(false); expect(x).toBe(lost(a)); });
  it('还礼 goes out in the same blow, and with it all that 惩戒 adds', () => {
    const m = foe(34, 'golem'), q = foe(34, 'golem'); m.km = q.km = 0; give(m, 3); give(q, 0); const go_ = (t: Mon): number => { (t === m ? q : m).y = h().y + 90; t.y = h().y; h().cds.bash = 0; giftStore(3, true); cast('bash'); const v = lost(t); return v; };
    const clean = go_(q), sin = go_(m), def = 1; expect(sin / clean).toBeGreaterThan((1 + (C.up + C.more) * 3) * def * 0.99); expect(box()).toBeCloseTo(C.box.each * (1 + 3), 6); // (the first one's: the 虚弱 it brings, BACKLOG 329)
  });
  it('a 骑士 of no branch, a 圣骑士: no 虚弱, no more dealt, no box', () => {
    for (const b of [null, 'paladin'] as const) { hall(b); const m = foe(34); give(m, 5); m.fx = { ...m.fx }; delete m.fx!.feeble; cast('bash'); expect(has(m, 'feeble')).toBe(false); expect([boxNow(), heroUp(m, 'atk1')]).toEqual([null, 0]); setBox(50); expect(boxNow()).toBeNull(); expect(runStats().branch.punishes).toBe(0); }
  });
});

describe('虚弱, 恐惧 and whom nothing holds', () => {
  it('虚弱: a small one and an elite strike a fifth weaker, a boss a tenth; what flew before it is as it was, what flies after it weaker', () => {
    const at = (m: Mon): number => { h().hp = 1e6; h().inv = 0; go(m, 'idle'); hitTarget(m, h(), { mult: 1000 }, m.x); return 1e6 - h().hp; };
    for (const [kind, bid, k] of [['skeleton', undefined, 0.8], ['golem', undefined, 0.8], ['boss', 'hawk', 0.9]] as const) { hall(); const m = foe(200, kind, 0, bid), a = at(m); until(free); afflict(m, 'feeble', 'test'); expect(atkOf(m) / m.atk).toBeCloseTo(k, 6); expect(at(m) / a, kind).toBeCloseTo(k, 2); }
    hall(); const e = foe(200, 'imp'), shot = (): number => { throwBomb(e, W.D.monsters.imp.attacks!.throw as never); return (W.projs.at(-1) as unknown as { atk: number }).atk; }, p0 = shot(); afflict(e, 'feeble', 'test'); const p1 = shot(); expect(p1 / p0).toBeCloseTo(0.8, 6);
  });
  it('恐惧: it stands where it is and begins nothing; a launch or a blow moves it as ever; an elite shorter', () => {
    const m = foe(60); m.foe = undefined; m.cd = 0; afflict(m, 'fear', 'test'); expect(held(m)).toBe(true); const x = m.x; secs(1); expect([m.x, m.state]).toEqual([x, 'idle']); hitTarget(h(), m, { mult: 0.01, knock: 200, stun: 0.3 }, h().x, 'atk1', 1); steps(5); expect(m.x).toBeGreaterThan(x);
    const e = foe(120, 'golem'); afflict(e, 'fear', 'test'); expect(e.fx!.fear!.time).toBeCloseTo(faithTime(W.D.status.fear.time, heroStats().fai) * W.D.status.fear.elite, 6);
  });
  it('a boss, an elite in its armor: neither held, both written down for three seconds (信仰: longer); it goes on with what it was about', () => {
    const T = faithTime(3, heroStats().fai), b = foe(100, 'boss', 0, 'hawk'); cast('chains'); expect([has(b, 'bind'), held(b), sinsOn(b)]).toEqual([false, false, ['bind']]); expect(afflict(b, 'fear', 'test')).toBe(false); expect(countSins(b)).toBe(2);
    secs(T + 0.05); expect(countSins(b)).toBe(0); b.remove = true; const e = foe(100, 'golem'); e.state = W.D.monsters.golem.armor![0]; expect(afflict(e, 'bind', 'test')).toBe(false); expect([held(e), sinsOn(e)]).toEqual([false, ['bind']]); go(e, 'idle'); expect(afflict(e, 'bind', 'test')).toBe(true); expect(countSins(e)).toBe(1);
  });
  it('a small one the chain held has it against him as long as a boss would, thrown up out of it or not (BACKLOG 329); by anybody else\'s hold nothing is written', () => {
    const T = faithTime(3, heroStats().fai), m = foe(60); cast('chains'); expect([held(m), sinsOn(m)]).toEqual([true, ['bind']]); hitTarget(h(), m, { mult: 0.01, lift: 200, stun: 0.3 }, h().x, 'atk1', ++h().cast); steps(3); expect([has(m, 'bind'), sinsOn(m)]).toEqual([false, ['bind']]); secs(T); expect(countSins(m)).toBe(0);
    hall('paladin'); const p = foe(60); afflict(p, 'bind', 'test', 1); expect(p.noted).toBeUndefined();
  });
  it('束缚 of the other classes is what it was: a boss is not held', () => { const b = foe(100, 'boss', 0, 'hawk'); expect(afflict(b, 'bind', 'beartrap')).toBe(false); expect((b.fx as FxTable).bind).toBeUndefined(); });
});

describe('罪匣', () => {
  it('a mouthful for each; of several the one with the most in full, the others three tenths; whoever has nothing against him, for the 虚弱 the blow brings itself (BACKLOG 329)', () => {
    const E = C.box.each; expect(E).toBe(5); /* (3 until BACKLOG 329) */ expect(drawnBy(C, [3])).toBe(3 * E); expect(drawnBy(C, [1, 3, 2])).toBeCloseTo(E * (3 + 0.3 * 3), 6); expect(drawnBy(C, [0])).toBe(0);
    const a = foe(30, 'golem'), b = foe(34, 'golem'), c = foe(38, 'golem'); smash([a]); expect(box()).toBe(E); expect(wispsNow()).toHaveLength(1); setBox(0); steps(40); give(a, 1); give(b, 5); give(c, 3); smash([a, b, c]); expect(box()).toBeCloseTo(drawnBy(C, [1, 5, 3]), 6); expect(wispsNow()).toHaveLength(3); const v = box(); steps(1); smash([b]); expect(box()).toBeCloseTo(v + 5 * E, 6);
    const s = runStats().branch; expect([s.punishes, s.sins]).toEqual([5, 1 + 1 + 5 + 3 + 5]); expect(s.drawn).toBeCloseTo(box() + E, 6);
  });
  it('直劈, 反削, 横扫, 破甲斩, 重锤\'s crack draw none; 重锤 as it lands does', () => {
    const far = foe(150, 'golem'); give(far, 3); far.km = 0; cast('maul'); expect(lost(far)).toBeGreaterThan(0); expect(box()).toBe(0); far.x = h().x + 30; for (const k of ['sunder', 'swath']) { cast(k); expect(box(), k).toBe(0); } give(far, 3); const n = countSins(far); cast('maul'); expect(box()).toBeCloseTo(C.box.each * n, 6);
  });
  it('full at a hundred and no more; it neither fills nor leaks by itself; through a door it stays, 陨落 and a new run empty it', () => {
    const m = foe(34, 'golem'); give(m, 5); setBox(95); smash([m]); expect(boxNow()).toMatchObject({ v: 100, full: true }); smash([m]); expect(box()).toBe(100); setBox(40); secs(3); expect(box()).toBe(40);
    endDojo(); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 20, cleared: 5, branch: 'judge' }); fixSave(); game.dungeon = 1; resetRun(); nextWave(); expect(box()).toBe(0); setBox(40); enterRoom(1); steps(5); expect(box()).toBe(40); resetRun(); expect(box()).toBe(0);
  });
  it('the blow that fells him draws too', () => { const m = foe(34); give(m, 3); m.hp = 1; smash([m]); expect(m.dead).toBe(true); expect([box(), countSins(m)]).toEqual([3 * C.box.each, 0]); });
});

describe('what is said of it', () => {
  const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
  it('惩戒 on 盾击 and 重锤, what each puts down; nobody else\'s has any', () => {
    const t = (v: number): string => String(Number(faithTime(v, heroStats().fai).toFixed(1)));
    for (const k of ['bash', 'maul']) expect(text(k), k).toEqual(expect.arrayContaining(['算惩戒：每条罪状再多 10%，抽一口长夜。', `记上虚弱，${t(8)} 秒。`])); expect(text('sunder')).toContain(`记上破甲，${t(8)} 秒。`); expect(text('chains')).toContain(`记上禁锢，${t(3)} 秒。`); expect(text('swath').join()).not.toContain('记上'); expect(text('dragonBreath').join()).not.toContain('记上');
    hall(null); for (const k of ['bash', 'maul', 'sunder', 'chains']) expect(text(k).join(), k).not.toMatch(/惩戒：|记上/);
  });
  it('the HUD\'s box, the passives', () => {
    const at = (): string[] => statusInfo({ id: 'reliquary' })!.lines.map((l) => l.text); expect(at()).toEqual(['长夜 0 / 100。']); setBox(42.6); give(foe(200), 2); give(foe(90), 3); expect(nearestSins(h())).toBe(3); expect(at()).toEqual(['长夜 42 / 100。', '最近的敌人身上 3 条罪状。']); setBox(100); expect(at()[0]).toBe('罪匣满了，按化身。');
    const l = ['罪状', '罪匣'].flatMap((n) => passiveInfo('judge', n)!.lines.map((q) => q.text)).join('\n'); expect(l).toContain('每多一条，伤害 +7%。'); expect(l).toContain('惩戒打中，每条再 +10%。'); expect(l).not.toContain('{');
  });
});

it('the bots: first what is not against him yet, then the shield', () => {
  const m = foe(30, 'golem'); h().cds = { dread: 99, burnSin: 99, verdict: 99 }; /* (chapter two's: tests/sim/judge331rules.test.ts) */ expect(shieldPick(h())).toBe('sunder'); afflict(m, 'break', 'test'); expect(shieldPick(h())).toBe('chains'); afflict(m, 'bind', 'test'); expect(shieldPick(h())).toBe('bash'); hall('paladin'); foe(30, 'golem'); h().cds = {}; expect(shieldPick(h())).toBe('bash');
});
it('fifty of them with all five against each: a step of the game well under 4 ms', () => {
  for (let i = 0; i < 50; i++) { const m = foe(-250 + i * 12, 'skeleton', (i % 5) * 6 - 12); give(m, 5); } steps(20); const t = performance.now(), n = 60; for (let i = 0; i < n; i++) { if (i % 20 === 0) smash(W.ents.filter((e) => e.kind === 'skeleton').slice(0, 20)); steps(1); } expect((performance.now() - t) / n).toBeLessThan(4);
});
