// BACKLOG 339 (SPEC M11 三派专属, docs/CLASS.md 惩戒骑士 专属装备): 铁律, 判词, 判罪 and 空匣子 by real presses: each count and each 剑盾, one piece short, what they may not do; none of them sets another off; the words.
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { afflict, fxLeft, has, tickDmg } from '../../src/logic/afflict';
import { boxNow, countSins, setBox, SINS, sinsOn, sinsUp } from '../../src/logic/sins';
import { burstsNow, echoOn, splitsNow, stampsNow } from '../../src/logic/judgeGear';
import { nightNow, nightOn, nightReady } from '../../src/logic/night';
import { leastBox } from '../../src/logic/sentence';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { epicEffect, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { TXT } from '../../src/logic/text';
import { heroStats } from '../../src/logic/heroStats';
import { runStats } from '../../src/logic/stats';
import { dojoStats } from '../../src/logic/dojoStats';
import type { Hero, Mon } from '../../src/logic/types';

const D0 = DEFAULT_DATA, E = D0.equipment as Equip[], HP = 1e8, LAW = E.filter((q) => q.set === 'ironLaw').map((q) => q.name), SEAL = E.filter((q) => q.set === 'waxSeal').map((q) => q.name), V = D0.skills.verdict.hits![0], C = D0.branches.judge.core!.sins!, K = D0.sets.ironLaw.bonus['5']!.cleft!;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 6): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
function hall(names: string[] = [], branch: 'paladin' | 'judge' = 'judge'): void {
  Object.assign(inp.held, { guard: false }); endDojo(); W.D = clone(D0); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true, infMp: true });
  for (const x of names) { const id = W.D.equipment.findIndex((q) => q.name === x); expect(id, x).toBeGreaterThan(0); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; }
  save.bar = ['sentence', 'verdict', 'avatar', 'burnSin', 'dread', 'sunder', 'chains', 'maul', 'bash', 'swath', 'lightHammer', 'dragonBreath', 'dragonRush', 'guard'] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, maxHp: 1e6, hp: 1e6 });
}
function foe(dx: number, dy = 0, kind: MonKind = 'golem', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9, pdef: 0, km: 0, lm: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const give = (m: Mon, n: number): void => { for (const s of SINS.slice(0, n)) afflict(m, s, 'bash', 60); if (m.fx?.burn) m.fx.burn.n = 1e9; /* (it lies there and takes nothing: the blows are weighed) */ };
const start = (k: string): void => { until(free); h().cds[k] = 0; const c = h().cast; press(k as never); until(() => h().cast > c && h().state === 'move'); }, cast = (k: string): void => { start(k); until(free); };
const gear = (n: string): number => runStats().gear[n]?.dmg ?? 0, went = (n: string): number => runStats().gear[n]?.n ?? 0;
/** One blow of the 普攻, by the key, and what 判罪 does after. */
const slash = (): void => { cast('atk'); steps(8); };

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(D0); });

describe('铁律', () => {
  it('2 件: 审讯锁链 back sooner; one short, another branch: not', () => { const cd = (l: string[], b?: 'paladin'): number => { hall(l, b); return skillCd('chains', 8) / (1 - heroStats().cdr); }; expect(cd(LAW.slice(0, 2))).toBeCloseTo(6, 6); expect(cd(LAW.slice(0, 1))).toBeCloseTo(8, 6); expect(cd(LAW, 'paladin')).toBeCloseTo(8, 6); });
  it('3 件: each 罪状 10 % and not 7 %; 2 件: 7 %', () => { for (const [k, up] of [[3, 0.1], [2, 0.07]] as const) { hall(LAW.slice(0, k)); const m = foe(40); for (let n = 0; n <= 5; n++) { m.fx = {}; m.noted = {}; give(m, n); expect(sinsUp(m), `${k} ${n}`).toBeCloseTo(up * n, 9); } } });
  /** 处刑 on somebody about to fall, and `more` beside him: what is in the box after. */
  const fell = (names: string[], more = 0, from = 0): number => { hall(names); for (let i = 0; i <= more; i++) foe(40 + i * 8, i * 3).hp = 1; setBox(from); start('verdict'); until(() => h().mt > V.t + 0.05); const v = boxNow()!.v; until(free); return v; };
  it('5 件: somebody felled is half a box, three in one blow no more than that; a box fuller than half is full; without it 15 each', () => { expect(fell(LAW)).toBe(50); expect(went('铁律（5 件）')).toBe(1); expect(fell(LAW, 2)).toBe(50); expect(fell(LAW, 0, 70)).toBe(100); expect(fell(LAW.slice(0, 4))).toBe(15); expect(fell([], 2)).toBe(45); });
  it('5 件: the next 处刑 fills it again; one that fells nobody does not', () => { hall(LAW); foe(40).hp = 1; cast('verdict'); expect(boxNow()!.v).toBe(50); foe(40).hp = 1; cast('verdict'); expect(boxNow()!.v).toBe(100); setBox(0); foe(40); cast('verdict'); expect(boxNow()!.v).toBe(0); });
  it('5 件: the split runs 260 on, near ones first; those on its row by their own 罪状, six tenths of it; whom the sword had: no more', () => {
    hall(LAW); const a = foe(50), none = foe(150), five = foe(240), past = foe(18 + 260 + 40), off = foe(200, 24), back = foe(-60); give(five, 5); give(a, 1); start('verdict'); until(() => lost(a) > 0); const own = lost(a); expect(lost(five)).toBe(0); expect(splitsNow()).toHaveLength(1); until(() => lost(none) > 0); expect(lost(five)).toBe(0); until(free); secs(0.9);
    expect([lost(a), lost(past), lost(off), lost(back)]).toEqual([own, 0, 0, 0]); const up = sinsUp(five); expect(lost(none) / (V.mult! * K.k)).toBeCloseTo(own / ((V.mult! + V.sin!) * (1 + sinsUp(a) + C.more)), -2); expect(lost(five) / lost(none)).toBeCloseTo(((V.mult! + V.sin! * 5) / V.mult!) * (1 + up), 1); expect(splitsNow()).toHaveLength(0); expect(dojoStats().moves.verdict.dmg).toBe(own + lost(none) + lost(five));
  });
  it('5 件: what the split fells fills nothing, draws nothing, breaks no boss off', () => { hall(LAW); const m = foe(200); give(m, 5); m.hp = 1; const b = foe(240, 0, 'boss', 'hawk'); go(b, 'wind'); b.brkCd = 0; b.mv = Object.keys(D0.bosses.hawk.attacks)[0]; cast('verdict'); expect(m.dead || m.remove).toBe(true); expect(lost(b)).toBeGreaterThan(0); expect(boxNow()!.v).toBe(0); expect(b.state).not.toBe('interrupted'); });
  it('5 件 in 宣判: what is left of the 处刑 and the split strike each for itself, whether the sword had somebody or not', () => { const far = (sword: boolean): number => { hall(LAW); cast('sentence'); if (sword) give(foe(50), 3); const m = foe(130); give(m, 3); cast('verdict'); secs(0.5); return lost(m); }; const a = far(true); expect(a).toBeGreaterThan(0); expect(far(false)).toBe(a); });
  it('4 件: no split; it ends at the wall; another room: gone', () => { hall(LAW.slice(0, 4)); const m = foe(200); cast('verdict'); expect(lost(m)).toBe(0); hall(LAW); h().x = 60; h().face = -1; start('verdict'); until(() => splitsNow().length > 0); expect(splitsNow()[0].len).toBeLessThanOrEqual(60); game.dojo = null; game.dungeon = 0; enterRoom(0); expect(splitsNow()).toHaveLength(0); });
});

describe('判词', () => {
  it('2 件: a tick of 灼罪 is 1.4 times as hard, by 焚罪 or by anything else; nothing else that goes on hurting is; 1 件: as ever', () => {
    const t = (l: string[], k: 'burn' | 'bleed', by: string): number => { hall(l); return tickDmg(null, k, by); }; for (const [by, k, n, up] of [['burnSin', 'burn', 2, 1.4], ['dragonBreath', 'burn', 2, 1.4], ['burnSin', 'burn', 1, 1], ['bash', 'bleed', 2, 1]] as const) { const a = t(SEAL.slice(0, n), k, by); W.D.sets.waxSeal.bonus['2'] = { }; expect(a / tickDmg(null, k, by), `${by} ${n}`).toBeCloseTo(up, 2); }
    hall(SEAL.slice(0, 2)); const m = foe(60); give(m, 1); cast('burnSin'); const per = m.fx!.burn!.per; delete m.fx!.burn; /* (it was not against him yet as it was lit) */ expect(per).toBe(tickDmg(m, 'burn', 'burnSin'));
  });
  const change = (): void => { setBox(100); start('avatar'); until(() => nightOn()); steps(1); };
  it('3 件: 化身 is a ring of 130 as well, 3.0, and 虚弱 and 恐惧 on all it struck, 判罪 counting both; 2 件: not', () => {
    hall([...SEAL, '判罪']); const a = foe(40), b = foe(125), far = foe(160); change(); expect([lost(a) > lost(b), lost(b) > 0, lost(far)]).toEqual([true, true, 0]); for (const m of [a, b]) expect(sinsOn(m)).toEqual(['feeble', 'fear']); expect(sinsOn(far)).toEqual([]); expect(stampsNow()).toHaveLength(1); expect(went('判词')).toBe(2); expect(gear('判词')).toBe(2 * lost(b)); expect(dojoStats().moves['判词'].dmg).toBe(2 * lost(b));
    until(free); start('atk'); until(() => !!echoOn(a)); expect(echoOn(a)!.n).toBe(2); hall(SEAL.slice(0, 2)); const c = foe(40), d = foe(125); change(); expect([countSins(c), lost(d)]).toEqual([0, 0]);
  });
  it('3 件: all five with what he had already; a boss: both written down, he is not held; nothing drawn into the box by the ring', () => { hall(SEAL); const m = foe(120); for (const s of ['break', 'bind', 'burn'] as const) afflict(m, s, 'bash', 60); const b = foe(110, 5, 'boss', 'hawk'); go(b, 'wind'); b.mv = Object.keys(D0.bosses.hawk.attacks)[0]; const n = runStats().branch.drawn; change(); expect(countSins(m)).toBe(5); expect(sinsOn(b)).toEqual(['feeble', 'fear']); expect(has(b, 'fear')).toBe(false); expect(b.state).toBe('wind'); expect(runStats().branch.drawn).toBe(n); });
});

describe('判罪', () => {
  it('each blow of the 普攻 brings 0.25 for every 罪状, in one number, a moment later; none against him: none; another 剑盾: none', () => {
    const one = (n: number, names = ['判罪']): { own: number; echo: number } => { hall(names); const m = foe(40); give(m, n); start('atk'); until(() => lost(m) > 0); const own = lost(m), all = (): number => gear('判罪'); expect(all()).toBe(0); steps(20); return { own, echo: all() }; };
    for (const n of [1, 2, 5]) { const r = one(n); expect(r.echo / r.own, `${n}`).toBeCloseTo((0.25 * n) / D0.moves.knight.atk1.hits![0].mult!, 1); expect(went('判罪')).toBe(1); } expect(one(0).echo).toBe(0); expect(one(5, []).echo).toBe(0);
  });
  it('盾砸 counts the 虚弱 it has just put down; three blows, three numbers; its own row in the book', () => { hall(['判罪']); const m = foe(40); for (let i = 0; i < 3; i++) { press('atk'); until(() => h().mkey === `atk${i + 1}`); until(() => h().mt > h().move!.cancel! || h().state !== 'move'); } steps(8); expect(sinsOn(m)).toEqual(['feeble']); expect(went('判罪')).toBe(1); give(m, 3); secs(1); slash(); expect(went('判罪')).toBe(2); expect(dojoStats().moves['判罪'].dmg).toBe(gear('判罪')); });
  it('the 夜罚者\'s too: 夜斩, 掠过; 开匣, 处刑 and 盾击 are no 普攻', () => {
    hall(['判罪']); const m = foe(60); give(m, 5); setBox(100); cast('avatar'); expect(went('判罪')).toBe(0); slash(); expect(nightOn()).toBe(true); expect(echoOn(m)?.n ?? 5).toBe(5); expect(went('判罪')).toBe(1); setBox(100); h().cds.guard = 0; press('guard'); until(() => h().mkey === 'nightOpen'); until(free); steps(8); expect(went('判罪')).toBe(1); cast('verdict'); steps(8); expect(went('判罪')).toBe(1); hall(['判罪']); give(foe(40), 5); cast('bash'); steps(8); expect(went('判罪')).toBe(0);
  });
  it('no chain and no draw: it puts nothing in the box, throws nobody, breaks nothing off; he fell meanwhile: nothing', () => {
    hall(['判罪']); const m = foe(40, 0, 'skeleton'); give(m, 5); start('atk'); until(() => lost(m) > 0); m.x += 0; const x = m.x, v = boxNow()!.v; steps(1); const st = m.state; until(() => went('判罪') === 1); expect(boxNow()!.v).toBe(v); expect(m.state).toBe(st); expect(Math.abs(m.x - x)).toBeLessThan(12); secs(1); expect(went('判罪')).toBe(1);
    hall(['判罪']); const d = foe(40); give(d, 5); start('atk'); until(() => lost(d) > 0); d.hp = 1; hitTarget(h(), d, { mult: 1 }, h().x, 'bash', 9000); steps(8); expect(went('判罪')).toBe(0);
  });
});

describe('空匣子', () => {
  it('half a box is enough for 化身, and runs out 1.6 times as fast, as its words have it; another 剑盾: it must be full; in 宣判 ten still is', () => {
    hall(['空匣子']); setBox(49); expect(nightReady('avatar')).toBe(false); setBox(50); expect([nightReady('avatar'), leastBox()]).toEqual([true, 50]); expect(statusInfo({ id: 'reliquary' } as never)!.lines.map((l) => l.text).join()).toContain(TXT.status.reliquary.early); cast('avatar'); expect(nightOn()).toBe(true); const fast = C.night.leak * 1.6, v = boxNow()!.v; expect(nightNow()!.left).toBeCloseTo(v / fast, 6); secs(1); expect(v - boxNow()!.v).toBeCloseTo(fast, 1); expect(skillInfo('avatar')!.lines.map((l) => l.text).join()).toContain('14.4');
    hall(['判罪']); expect(skillInfo('avatar')!.lines.map((l) => l.text).join()).not.toContain('14.4'); setBox(50); expect([nightReady('avatar'), leastBox()]).toEqual([false, null]); hall(['空匣子']); cast('sentence'); expect(leastBox()).toBe(10);
  });
  it('as he changes back it bursts: 110 about him, 3.6, once; without it nothing', () => {
    hall(['空匣子']); const a = foe(60), b = foe(-100), far = foe(150); setBox(50); cast('avatar'); const was = [a, b, far].map(lost); expect(went('空匣子')).toBe(0); setBox(0.05); until(() => !nightOn()); steps(1); expect(lost(a) - was[0]).toBeGreaterThan(0); expect(lost(b) - was[1]).toBe(lost(a) - was[0]); expect(lost(far)).toBe(was[2]); expect(burstsNow()).toHaveLength(1); expect(gear('空匣子')).toBe(2 * (lost(a) - was[0])); expect(dojoStats().moves['空匣子'].hits).toBe(2); secs(2); expect(went('空匣子')).toBe(2); expect([boxNow()!.v, burstsNow().length]).toEqual([0, 0]);
    hall(['判罪']); const m = foe(60); setBox(100); cast('avatar'); const w = lost(m); setBox(0.05); until(() => !nightOn()); steps(2); expect(lost(m)).toBe(w);
  });
  it('雷纳德 with his hand out is not struck by it: it takes its HP, he asks on', () => { hall(['空匣子']); setBox(50); cast('avatar'); const b = foe(60, 0, 'boss', 'reynard'); setBox(0.05); until(() => boxNow()!.v <= 0.05); Object.assign(b, { state: 'pause', st: 5, pz: true, pc: h().cast - 1, struck: false }); setBox(0); until(() => !nightOn()); steps(1); expect(lost(b)).toBeGreaterThan(0); expect(b.struck).toBe(false); });
  it('fallen, another branch, a new run: no burst', () => { hall(['空匣子']); const m = foe(60); setBox(50); cast('avatar'); const w = lost(m); h().dead = true; steps(2); expect(nightOn()).toBe(false); expect([lost(m), burstsNow().length]).toEqual([w, 0]); });
});

describe('together, another branch, the words', () => {
  it('a 圣骑士 in all of it: nothing of it works', () => { hall([...LAW, ...SEAL, '判罪'], 'paladin'); const m = foe(40), f = foe(200); give(m, 5); slash(); cast('bash'); expect(lost(f)).toBe(0); expect([leastBox(), sinsUp(m)]).toEqual([null, 0]); expect(Object.keys(runStats().gear)).toEqual([]); });
  it('铁律 and 空匣子: one 处刑 that fells is a 化身', () => { hall([...LAW, '空匣子']); foe(40).hp = 1; cast('verdict'); expect(nightReady('avatar')).toBe(true); cast('avatar'); expect(nightOn()).toBe(true); });
  it('五十 of them with five each, all of it on: a step of the game in time', () => { hall([...LAW, ...SEAL, '判罪']); for (let i = 0; i < 50; i++) give(foe(20 + (i % 25) * 9, (i % 5) * 4 - 8), 5); const t: number[] = []; for (const k of ['atk', 'verdict', 'atk']) { start(k); for (let i = 0; i < 40; i++) { const a = performance.now(); tick(STEP); t.push(performance.now() - a); } } t.sort((a, b) => a - b); expect(t[Math.floor(t.length / 2)]).toBeLessThan(4); });
  it('pieces, 词条, descriptions and effects as the documents have them', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), cls = fs.readFileSync('docs/CLASS.md', 'utf8'), own = E.filter((q) => q.branch === 'judge'); expect(own).toHaveLength(10); expect(E.slice(573, 583)).toEqual(own); expect([LAW.length, SEAL.length]).toEqual([5, 3]);
    for (const q of own) { expect(cls, q.name).toContain(q.name); expect(cls, q.name).toContain(q.desc!); expect(q.lv).toBe(40); expect(q.affix).toEqual(q.set === 'ironLaw' ? { str: 14 } : q.set ? { critDmg: 0.03 } : q.fx === 'condemn' ? { str: 20 } : { str: 16, aspd: 0.03 }); } expect(E.find((q) => q.name === '判词的印章戒')!.ring).toBe('dotUp');
    for (const [id, l] of [['ironLaw', TXT.gear.sets.ironLaw], ['waxSeal', TXT.gear.sets.waxSeal]] as const) for (const r of Object.values(l)) for (const t of r as string[]) expect(story, id).toContain(t); for (const fx of ['condemn', 'emptyBox']) for (const t of TXT.gear.epics[fx]) expect(story).toContain(t);
    expect([2, 3, 5].map((c) => setEffect('ironLaw', c))).toEqual(['审讯锁链冷却 -25%。', '每条罪状从 +7% 提到 +10%。', '处刑砍倒敌人，罪匣回满一半。剑下裂开一道长缝，缝上的也挨。']); expect([2, 3].map((c) => setEffect('waxSeal', c))).toEqual(['灼罪的伤害 +40%。', '化身时炸开一圈，记上虚弱、恐惧。']); expect([epicEffect('condemn'), epicEffect('emptyBox')]).toEqual(['敌人身上有几条罪状，普攻就多打几下。', '罪匣有五成就能化身。变身以后，罪匣漏得快 60%。变回来时，匣子炸开一大圈。']);
  });
  it('where they say so: each skill\'s lines, 罪状\'s own number, 处刑\'s', () => {
    hall([...LAW, ...SEAL, '空匣子']); const pg = (k: string): string => gearSkillLines(k).join(), say = (k: string): string => skillInfo(k)!.lines.map((l) => l.text).join(); expect(pg('chains')).toContain('「铁律」3 件'); expect(pg('verdict')).toContain('「铁律」5 件'); expect(pg('burnSin')).toContain('「判词」2 件'); expect(pg('avatar')).toMatch(/「判词」3 件.*「空匣子」/); expect(say('verdict')).toContain('砍倒了，罪匣回 50%。'); expect(JSON.stringify(passiveInfo('judge', '罪状'))).toContain('每多一条，伤害 +10%。'); hall(); expect(say('verdict')).toContain('砍倒了，罪匣回 15%。'); expect(JSON.stringify(passiveInfo('judge', '罪状'))).toContain('每多一条，伤害 +7%。');
  });
  it('the 虚弱 and 恐惧 of the seal last as long as any', () => { hall(SEAL); const m = foe(100); setBox(100); start('avatar'); until(() => nightOn()); const a = fxLeft(m); hall(SEAL); const k = foe(100); for (const s of ['feeble', 'fear'] as const) afflict(k, s, 'avatar'); for (const s of ['feeble', 'fear'] as const) expect(Math.abs(a[s]! - fxLeft(k)[s]!)).toBeLessThan(0.05); });
});
