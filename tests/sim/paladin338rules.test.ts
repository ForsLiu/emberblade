// BACKLOG 338 (SPEC M11 三派专属, docs/CLASS.md 圣骑士 专属装备): 晨祷, 烛台, 曙光 and 晨钟: each count and each 剑盾, one piece short, what they may not do; none of them sets another off; the words.
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, resetDojo, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { altarBeats, altarSpec } from '../../src/logic/altar';
import { wardBlow, wardHp, wardNow } from '../../src/logic/aegis';
import { beatHeal, heldNow, stageEvery } from '../../src/logic/held';
import { holyBeat, holyNow, setStages } from '../../src/logic/holy';
import { columnsNow, prayGap, ringsNow, spillMult, spillsNow } from '../../src/logic/paladinGear';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { statusOf } from '../../src/logic/status';
import { heroStats } from '../../src/logic/heroStats';
import { faithTime } from '../../src/logic/damage';
import { runStats } from '../../src/logic/stats';
import { dojoStats } from '../../src/logic/dojoStats';
import type { Hero, Mon } from '../../src/logic/types';

const D0 = DEFAULT_DATA, S = D0.skills, E = D0.equipment as Equip[], HP = 1e8, MATINS = E.filter((q) => q.set === 'matins').map((q) => q.name), CANDLE = E.filter((q) => q.set === 'candlestick').map((q) => q.name), K = D0.sets.candlestick.bonus['3']!.spill!;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 4): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!, n = (): number => holyNow()!.n, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
const hold = (k: string, on: boolean): void => { inp.held[k as 'atk'] = on; };
function hall(names: string[] = [], branch: 'paladin' | 'judge' = 'paladin'): void {
  hold('pray', false); hold('revive', false); hold('guard', false); endDojo(); W.D = clone(D0); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true, infMp: true });
  for (const x of names) { const id = W.D.equipment.findIndex((q) => q.name === x); expect(id, x).toBeGreaterThan(0); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[id].slot] = save.bag.length - 1; }
  save.bar = ['altar', 'pray', 'lightHammer', 'revive', 'aegis', 'sanctum', 'lightRush', 'maul', 'bash', 'swath', 'sunder', 'chains', 'dragonBreath', 'guard'] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 400, y: 222, inv: 0, maxHp: 1e6, hp: 1e6 });
}
function foe(dx: number, dy = 0, kind: MonKind = 'golem', bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9, pdef: 0, km: 0, lm: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const start = (k: string): void => { until(free, 6); h().cds[k] = 0; hold(k, true); press(k as never); until(() => heldNow()?.k === k || (!!altarSpec() && h().mkey === k)); };
const pray = (k: number): void => { start('pray'); until(() => heldNow()!.n === k); hold('pray', false); until(free); };
const cast = (k: string): void => { until(free, 5); h().cds[k] = 0; const c = h().cast; press(k as never); until(() => h().cast > c && h().mkey === k); until(free, 5); };
const blow = (m: Mon, mult = 0.01): boolean => hitTarget(m, h(), { mult, stun: 0.05 }, m.x);
/** A 完美举盾 against `m`. */
const perfect = (m: Mon): void => { until(free, 5); h().cds.guard = 0; hold('guard', true); press('guard'); until(() => h().state === 'guard'); const p = runStats().guard.perfect; blow(m, 1); hold('guard', false); expect(runStats().guard.perfect).toBe(p + 1); };
const gear = (name: string): number => runStats().gear[name]?.dmg ?? 0, went = (name: string): number => runStats().gear[name]?.n ?? 0;

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(D0); });

describe('晨祷', () => {
  it('2 件: 审判之锤 back sooner; one short, another branch: not', () => { const cd = (l: string[], b?: 'judge'): number => { hall(l, b); return skillCd('lightHammer', 10) / (1 - heroStats().cdr); }; expect(cd(MATINS.slice(0, 2))).toBeCloseTo(7.5, 6); expect(cd(MATINS.slice(0, 1))).toBeCloseTo(10, 6); expect(cd(MATINS, 'judge')).toBeCloseTo(10, 6); });
  it('3 件: a stage every 0.38 s by the key; 2 件: 0.5 as ever', () => {
    for (const [k, every] of [[3, 0.38], [2, 0.5]] as const) { hall(MATINS.slice(0, k)); start('pray'); const t0 = until(() => heldNow()!.n === 1), a = until(() => heldNow()!.n === 2), b = until(() => heldNow()!.n === 3), q = every / (1 + heroStats().cspd); expect(t0).toBeGreaterThan(q - 0.02); for (const v of [a, b]) expect(Math.abs(v - q), `${k}`).toBeLessThan(STEP * 1.01); const c = until(() => heldNow()!.n === 4); expect(Math.abs(c - 0.5 / (1 + heroStats().cspd)), 'all on: as ever').toBeLessThan(STEP * 1.01); expect(stageEvery(S.pray, 'pray')).toBeCloseTo(q, 6); expect(stageEvery(S.pray, null)).toBe(0.5); }
  });
  it('5 件: the beat that brings the third puts a 圣光护盾 on, as thick as three make it; its own cooldown is as it was; one in 10 s', () => {
    hall(MATINS); h().cds.aegis = 3; start('pray'); until(() => heldNow()!.n === 2); steps(3); expect(wardNow()).toBeNull(); until(() => heldNow()!.n === 3); const W3 = wardNow()!; expect([W3.n, W3.max]).toEqual([3, wardHp(S.aegis.ward!, h().maxHp, 3)]); expect(h().cds.aegis).toBeGreaterThan(0.5); expect(h().cds.aegis).toBeLessThan(3); expect(runStats().moves.aegis?.uses ?? 0).toBe(0);
    expect(statusOf(h())).toBe('armor'); /* (he prays on under it) */ blow(foe(200)); expect([heldNow()?.k, n()]).toEqual(['pray', 3]); hold('pray', false); until(free); expect(went('晨祷（5 件）')).toBe(1);
    const left = wardNow()!.left; setStages(0); pray(3); expect(wardNow()!.left).toBeLessThan(left); expect(went('晨祷（5 件）')).toBe(1); secs(10); setStages(0); expect(wardNow()).toBeNull(); pray(3); expect(wardNow()).toBeNull(); /* (he has struck nobody meanwhile) */ setStages(0); hitTarget(h(), foe(60), { mult: 0.1, stop: 0 }, h().x, 'bash', 9500); pray(3); expect(wardNow()).not.toBeNull(); expect(went('晨祷（5 件）')).toBe(2);
  });
  it('5 件: it bursts like one put on with three stages', () => { const one = (by: () => void): number => { by(); setStages(0); const m = foe(40); secs(S.aegis.ward!.time + 0.2); return lost(m); }; hall(MATINS); const own = one(() => { setStages(3); cast('aegis'); }); hall(MATINS); expect(one(() => pray(3))).toBe(own); expect(wardBlow(S.aegis.ward!, 3)).toBeGreaterThan(wardBlow(S.aegis.ward!, 0)); });
  it('4 件: none; with all three on already, the first beat does; a stage that is no 祈祷 (晨钟) none', () => {
    hall(MATINS.slice(0, 4)); pray(3); expect(wardNow()).toBeNull(); hall(MATINS); setStages(3); pray(1); expect(wardNow()!.n).toBe(3); hall([...MATINS, '晨钟']); setStages(2); perfect(foe(40)); expect([n(), wardNow()]).toEqual([3, null]);
  });
  it('in 行走圣坛 祈祷 pressed does, its beats by fighting do not', () => { hall(MATINS); cast('altar'); setStages(2); for (let i = 0; i < 3; i++) hitTarget(h(), foe(60), { mult: 0.1, stop: 0 }, h().x, 'bash', 9000 + i); steps(3); expect([altarBeats(), n(), wardNow()]).toEqual([1, 3, null]); cast('pray'); expect(wardNow()!.n).toBe(3); });
});

describe('烛台', () => {
  const C = D0.branches.paladin.core!.holy!;
  it('2 件: each stage stays 14 s and not 10, 信仰 on top; 1 件: 10', () => { for (const [k, t] of [[2, 14], [1, 10]] as const) { hall(CANDLE.slice(0, k)); setStages(1); expect(holyNow()!.left, `${k}`).toBeCloseTo(faithTime(t, heroStats().fai), 6); } expect(C.time).toBe(10); });
  /** A 复苏 of `k` beats from `hp`: what it did to somebody near. */
  const revive = (hp: number, k: number, how: 'let' | 'struck' | 'roll' = 'let', dx = 60): { m: Mon; hp: number } => { const m = foe(dx), far = foe(190); h().hp = hp; start('revive'); until(() => heldNow()!.n === k); expect(lost(m)).toBe(0); if (how === 'let') hold('revive', false); else if (how === 'roll') { h().backCd = 0; press('back'); } else blow(far); until(() => heldNow() === null); hold('revive', false); secs(0.3); expect(lost(far)).toBe(0); return { m, hp: h().hp }; };
  it('3 件: full, all five beats: a ring of 90 as he lets go, 0.35 for each 1 % of his life; of his own accord at the end too', () => {
    hall(CANDLE); setStages(3); const five = 5 * beatHeal(S.revive.beat!, 3); revive(1e6, 2); const two = gear('烛台'); expect(two).toBeGreaterThan(0); expect(spillsNow()).toHaveLength(1); expect(went('烛台')).toBe(1);
    hall(CANDLE); setStages(3); const m = foe(60); start('revive'); until(() => heldNow() === null); hold('revive', false); secs(0.2); const all = gear('烛台'); expect(all).toBe(lost(m)); expect(all / two).toBeCloseTo(2.5, 1); expect(spillMult(K, five * 1e6, 1e6)).toBeCloseTo(five * 35, 6); expect(dojoStats().moves['烛台'].dmg).toBe(all); expect(dojoStats().moves.revive?.dmg ?? 0).toBe(0);
  });
  it('3 件: only what there was no room for; none over, none of it', () => { const b = beatHeal(S.revive.beat!, 0) * 1e6; const at = (hp: number): number => { hall(CANDLE); revive(hp, 2); return gear('烛台'); }, full = at(1e6); expect(at(1e6 - b) / full).toBeCloseTo(0.5, 1); expect(at(1e5)).toBe(0); expect(went('烛台')).toBe(0); });
  it('3 件: rolled out of it, it bursts; struck out of it, it is lost, and is not in the next', () => { hall(CANDLE); revive(1e6, 2, 'roll'); expect(gear('烛台')).toBeGreaterThan(0); hall(CANDLE); revive(1e6, 2, 'struck'); expect(gear('烛台')).toBe(0); hold('revive', false); h().hp = 1e5; revive(1e5, 1); expect(gear('烛台')).toBe(0); });
  it('3 件: once, then not till he has landed a blow of his own', () => { hall(CANDLE); revive(1e6, 2); const one = gear('烛台'); revive(1e6, 2); expect(gear('烛台')).toBe(one); hitTarget(h(), foe(60), { mult: 0.1, stop: 0 }, h().x, 'bash', 9700); revive(1e6, 2); expect(gear('烛台')).toBeGreaterThan(one); });
  it('2 件: nothing over is kept; another room, neither', () => { hall(CANDLE.slice(0, 2)); revive(1e6, 2); expect(gear('烛台')).toBe(0); hall(CANDLE); start('revive'); until(() => heldNow()!.n === 2); resetDojo(); steps(2); hold('revive', false); secs(0.3); expect(went('烛台')).toBe(0); });
});

describe('曙光', () => {
  it('a column for each stage put on, on the nearest within 160 and whoever is within 34 of it; a beat with all three on brings none; with another 剑盾 none', () => {
    hall(['曙光']); const a = foe(50), b = foe(75), c = foe(140); start('pray'); until(() => n() === 1); steps(2); const one = gear('曙光'); expect([lost(a) > 0, lost(b) > 0, lost(c)]).toEqual([true, true, 0]); expect(columnsNow()).toHaveLength(1); expect(Math.abs(columnsNow()[0].x - a.x)).toBeLessThan(1); until(() => n() === 3); steps(2); expect(gear('曙光') / one).toBeGreaterThan(3); expect(gear('曙光') / one).toBeLessThan(3.3); /* (each stage makes him the harder) */ const all = gear('曙光'); until(() => heldNow()!.n === 5); steps(2); expect(gear('曙光')).toBe(all); hold('pray', false); expect(dojoStats().moves['曙光'].dmg).toBe(all);
    hall(['晨钟']); foe(50); pray(3); expect(went('曙光')).toBe(0);
  });
  it('struck out of 祈祷 again and again, he gets three columns and no more, till he lands a blow of his own; what the floor or the 护盾 does is none', () => {
    hall(['曙光']); const m = foe(60); for (let i = 0; i < 5; i++) { setStages(0); holyBeat(h()); steps(10); } expect(went('曙光')).toBe(3); for (const k of ['sanctum', 'aegis']) hitTarget(h(), m, { mult: 0.1, stop: 0 }, h().x, k, 9600); setStages(0); holyBeat(h()); steps(10); expect(went('曙光')).toBe(3);
    hitTarget(h(), m, { mult: 0.1, stop: 0 }, h().x, 'atk1', 9601); setStages(0); holyBeat(h()); steps(10); expect(went('曙光')).toBe(4);
  });
  it('nobody within 160: beside him, no blow on those farther', () => { hall(['曙光']); const m = foe(200); pray(1); expect(lost(m)).toBe(0); expect(went('曙光')).toBe(1); });
  it('雷纳德 with his hand out is not struck by it: it takes its HP, he asks on; a blow of his own is one', () => {
    hall(['曙光']); const b = foe(60, 0, 'boss', 'reynard'); Object.assign(b, { state: 'pause', st: 5, pz: true, pc: h().cast - 1, struck: false }); setStages(0); holyBeat(h()); steps(1); expect(lost(b)).toBeGreaterThan(0); expect(b.struck).toBe(false); Object.assign(b, { state: 'pause', st: 5, pz: true, pc: h().cast - 1 }); hitTarget(h(), b, { mult: 0.1, stop: 0 }, h().x, 'bash', h().cast); expect(b.struck).toBe(true);
  });
  it('祈祷 in 行走圣坛: a column for each of the three, one after another', () => { hall(['曙光']); cast('altar'); setStages(0); const m = foe(60); h().cds.pray = 0; press('pray'); until(() => n() === 3); const at: number[] = []; let was = went('曙光'); if (was) at.push(game.atime); for (let i = 0; i < 40; i++) { tick(STEP); if (went('曙光') > was) { at.push(game.atime); was = went('曙光'); } } expect(at).toHaveLength(3); for (let i = 1; i < 3; i++) expect(at[i] - at[i - 1]).toBeCloseTo(0.12, 1); expect(gear('曙光')).toBeGreaterThan(0); expect(lost(m)).toBeGreaterThan(0); });
  it('no chain: its blow brings no ray, no beat of 行走圣坛; it holds no boss off and breaks none', () => {
    hall(['曙光']); const b = foe(60, 0, 'boss', 'hawk'); b.brkCd = 0; setStages(2); start('pray'); until(() => n() === 3); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; setStages(2); until(() => heldNow()!.n === 2); steps(8); expect(b.state).toBe('wind'); expect(dojoStats().moves.holy?.hits ?? 0).toBe(0); hold('pray', false); hall(['曙光']); cast('altar'); foe(60); setStages(0); cast('pray'); secs(1); expect([went('曙光'), altarBeats()]).toEqual([3, 1]);
  });
});

describe('晨钟', () => {
  it('a 完美举盾: a stage more, those there fresh, and a ring of 100; held off late: neither; with another 剑盾 neither', () => {
    hall(['晨钟']); const a = foe(60), b = foe(-85), far = foe(135); setStages(1); perfect(a); expect(n()).toBe(2); expect([lost(a) > 0, lost(b), lost(far)]).toEqual([true, lost(a), 0]); expect(gear('晨钟')).toBe(2 * lost(a)); expect(ringsNow()).toHaveLength(1); expect(dojoStats().moves['晨钟'].hits).toBe(2); secs(1);
    until(free); h().cds.guard = 0; hold('guard', true); press('guard'); secs(0.6); blow(a, 1); hold('guard', false); expect([n(), went('晨钟')]).toEqual([2, 2]); hall(['曙光']); setStages(1); const m = foe(60); perfect(m); steps(3); expect([n(), lost(m)]).toEqual([1, 0]);
  });
  it('a beat like any: 圣域 under him is lit by it and by the 完美举盾', () => { const glows = (l: string[]): number => { hall(l); cast('sanctum'); const g0 = runStats().branch.glows; perfect(foe(60)); return runStats().branch.glows - g0; }; expect([glows([]), glows(['晨钟'])]).toEqual([1, 2]); });
  it('in 行走圣坛: three beats and not two', () => { const beats = (l: string[]): number => { hall(l); cast('altar'); perfect(foe(200)); secs(1); return altarBeats(); }; expect([beats([]), beats(['晨钟'])]).toEqual([2, 3]); });
  it('no chain: with all three on its ring brings no ray; a boss is not held off by it', () => { hall(['晨钟']); setStages(3); const b = foe(60, 0, 'boss', 'hawk'); go(b, 'walk'); perfect(b); secs(0.2); expect(b.state).not.toBe('flinch'); expect(lost(b)).toBeGreaterThan(0); expect(dojoStats().moves.holy?.hits ?? 0).toBe(0); });
  it('a beat that is no 祈祷 (what 晨钟 and 行走圣坛 bring: one 剑盾 at a time, so the two never meet in one hand) brings 曙光\'s column too, once', () => { hall(['曙光']); setStages(1); foe(60); holyBeat(h()); secs(0.5); expect([went('曙光'), n()]).toEqual([1, 2]); });
});

describe('another branch, another room, the words', () => {
  it('a 惩戒骑士 in all of it: nothing of it works', () => { hall([...MATINS, ...CANDLE, '晨钟'], 'judge'); expect(prayGap(0.5)).toBe(0.5); perfect(foe(40)); steps(3); expect(Object.keys(runStats().gear)).toEqual([]); });
  it('columns due stay behind with the room', () => { hall(['曙光']); cast('altar'); setStages(0); press('pray'); h().cds.pray = 0; until(() => n() === 3); game.dojo = null; game.dungeon = 0; enterRoom(0); const w = went('曙光'); secs(0.5); expect(went('曙光')).toBe(w); expect(columnsNow()).toHaveLength(0); });
  it('pieces, 词条, descriptions and effects as the documents have them', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), cls = fs.readFileSync('docs/CLASS.md', 'utf8'), own = E.filter((q) => q.branch === 'paladin'); expect(own).toHaveLength(10); expect(E.slice(563, 573)).toEqual(own);
    for (const q of own) { expect(cls, q.name).toContain(q.name); expect(cls, q.name).toContain(q.desc!); expect(q.lv).toBe(40); } for (const q of own) expect(q.affix).toEqual(q.set === 'matins' ? { fai: 14 } : q.set ? { fai: 10 } : q.fx === 'daybreak' ? { str: 16, fai: 10 } : { str: 20 }); expect(E.find((q) => q.name === '烛台的铜托戒')!.ring).toBe('cdr');
    expect([MATINS.length, CANDLE.length]).toEqual([5, 3]); for (const t of ['祈祷升一阶，从 {平时} 秒减到 {秒} 秒。', '祈祷到三阶，自动罩上圣光护盾。', '圣能每一阶多留 {秒} 秒。', '复苏回满以后多的血，化成光炸开。', '每叠一阶圣能，身边落下一道光柱。', '钟声往外荡一圈，近的敌人挨一下。']) expect(story).toContain(t);
    expect([2, 3, 5].map((c) => setEffect('matins', c))).toEqual(['审判之锤冷却 -25%。', '祈祷升一阶，从 0.5 秒减到 0.38 秒。', '祈祷到三阶，自动罩上圣光护盾。10 秒一次，中间要打中过敌人。']); expect([2, 3].map((c) => setEffect('candlestick', c))).toEqual(['圣能每一阶多留 4 秒。', '复苏回满以后多的血，化成光炸开。炸过一次，要打中敌人才有下一次。']); expect([epicEffect('daybreak'), epicEffect('matinBell')]).toEqual(['每叠一阶圣能，身边落下一道光柱。落过 3 道，要打中敌人才有下一道。', '完美举盾时，圣能升一阶。钟声往外荡一圈，近的敌人挨一下。']);
  });
  it('where they say so: 祈祷\'s own number, each skill\'s lines, the passive\'s seconds', () => {
    hall([...MATINS, ...CANDLE, '曙光']); const pg = (k: string): string => gearSkillLines(k).join(); expect(pg('lightHammer')).toContain('「晨祷」2 件'); expect(pg('pray')).toMatch(/「晨祷」5 件.*「烛台」2 件.*「曙光」/); expect(pg('revive')).toContain('「烛台」3 件'); expect(skillInfo('pray')!.lines.map((l) => l.text).join()).toContain(`每 ${Number(stageEvery(S.pray, 'pray').toFixed(2))} 秒圣能升一阶`); const P = D0.branches.paladin; expect(JSON.stringify(passiveInfo('paladin', P.passives[0]))).toContain(String(Number(faithTime(14, heroStats().fai).toFixed(1))));
    expect(gearInfo(E.find((q) => q.name === '曙光')!).lines.map((l) => l.text).join()).toContain('每叠一阶圣能');
  });
});
