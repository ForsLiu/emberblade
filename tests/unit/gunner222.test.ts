// BACKLOG 222 (SPEC M8 枪手的套装和史诗, docs/CLASS.md 发条师 专属装备): 发条工坊 (发条兵 sooner, longer springs, two little ones out of each),
// 钥匙串 (上发条 from farther off, 炮台 that walk), 蜂后 (little 旋翼蜂 with every machine set down), 发条心 (a second round after 齐射). Each count and
// each gun does its own, one piece fewer does not; nothing brings more of its own kind; their words, their numbers.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type ClockHeart, type Equip, type QueenBee, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { legionNow, legionUp, machinesOut, machinesUp, type Machine } from '../../src/logic/machines';
import { mitesNow } from '../../src/logic/clockGear';
import { colossusNow } from '../../src/logic/colossus';
import { musterNow } from '../../src/logic/muster';
import { epicName, isExtra, ownPiece, setCounts, skillCd, tierOf } from '../../src/logic/sets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { heroUp } from '../../src/logic/damage';
import { gunPick, windRoll } from '../../src/logic/gunBot';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, SETS = DEFAULT_DATA.sets, QB = DEFAULT_DATA.epics.queenBee as QueenBee, CH = DEFAULT_DATA.epics.clockHeart as ClockHeart;
const CR = SETS.clockwork.bonus['5']!.crumbs!, FAR = SETS.keyring.bonus['2']!.windReach!, LEGS = SETS.keyring.bonus['3']!.legs!;
const h = () => W.hero!;
const steps = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); each?.(); } };
/** Puts on the first `n` pieces of each set and the gun named. */
function fresh(sets: Record<string, number> = {}, gun: string | null = null, b: BranchId | null = 'clock'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 9 }); Object.assign(game, { god: false, freeSkills: false }); Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); for (const k in inp.held) inp.held[k] = false;
  fixSeed(222); startDojo('town', true); setBranch(b); setHeroLv(40); setHeroSw({ learnAll: true }); W.ents = []; W.projs = [];
  const put = (i: number): void => { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[i].slot] = save.bag.length - 1; };
  for (const [id, n] of Object.entries(sets)) E.flatMap((q, i) => (q.set === id ? [i] : [])).slice(0, n).forEach(put);
  if (gun) put(E.findIndex((q) => q.name === gun)); tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, buf: null, pad: null }); });
/** One that neither moves nor strikes. */
function foe(dx: number, dy = 0): Mon {
  const m = makeMon('skeleton', h().x + dx, h().y + dy); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 1e9, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m;
}
/** Uses skill `k` and waits it out (no cooldown left after). */
const cast = (k: SkillKey): void => { h().cds[k] = 0; press(k); steps(0.7); h().cds[k] = 0; };
const of = (k: Machine['M']['kind']): Machine[] => machinesOut().filter((q) => q.M.kind === k), crumbs = (): Machine[] => machinesOut().filter((q) => !!q.gear);
const gear = (n: string): number => runStats().gear[n]?.n ?? 0, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
const lost = (m: Mon): number => m.maxHp - m.hp;

describe('the ten pieces', () => {
  it('at the end of the list, for 发条师 alone: names, slots, affixes and words as CLASS.md\'s tables', () => {
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 发条师')[1].split('\n### ')[0], own = E.slice(378, 388), row = (n: string): string[] => doc.split('\n').filter((l) => l.startsWith(`| ${n} |`)).at(-1)!.split('|').slice(1, -1).map((c) => c.trim());
    expect(own.map((q) => q.branch)).toEqual(Array(10).fill('clock')); expect(own.every((q) => q.lv === 40)).toBe(true);
    for (const [name, id, af] of [['发条工坊', 'clockwork', { agi: 14 }], ['钥匙串', 'keyring', { agi: 10 }]] as const) {
      const r = row(name), l = own.filter((q) => q.set === id); expect(l.map((q) => q.name)).toEqual(r.slice(1, 6).filter(Boolean).map((c) => c.replace(/（.*）/, ''))); for (const q of l) { expect(q.desc).toBe(r[6]); expect(q.affix).toEqual(af); expect(q.tier).toBe(3); }
    }
    expect(own.find((q) => q.slot === 'ring')!.ring).toBe('cdr'); expect(row('发条工坊')[7]).toBe('敏捷 +14'); expect(row('钥匙串')[7]).toBe('敏捷 +10');
    expect(own.slice(8).map((q) => [q.name, q.tier, q.affix, q.desc])).toEqual([['蜂后', 4, { agi: 20, str: 10 }, row('蜂后')[2]], ['发条心', 4, { agi: 24 }, row('发条心')[2]]]); expect([row('蜂后')[1], row('发条心')[1]]).toEqual(['敏捷 +20，力量 +10', '敏捷 +24']);
    for (const q of own) { expect(ownPiece(q, 'clock', 'gunner')).toBe(true); for (const b of ['cannon', 'pistol', null]) expect(ownPiece(q, b, 'gunner')).toBe(false); expect(ownPiece(q, 'blood', 'swordsman')).toBe(false); }
  });
  it('their words are STORY.md\'s, on the piece and on the skills they change', () => {
    const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（枪手）')[1].split('\n### ')[0], cell = (n: string): string[] => doc.split('\n').find((l) => l.startsWith(`| ${n} |`))!.split('|').slice(2, -1).map((c) => c.trim().split(' / ').join(''));
    fresh({ clockwork: 5, keyring: 3 }, '蜂后');
    expect([2, 3, 5].map((c) => setEffect('clockwork', c))).toEqual(cell('发条工坊').map((t, i) => t.replace('{百分比}', ['20', '15'][i]))); expect([2, 3].map((c) => setEffect('keyring', c))).toEqual(cell('钥匙串'));
    expect(epicEffect('queenBee')).toBe(cell('蜂后')[0].replace('{秒}', '8')); expect(epicEffect('clockHeart')).toBe(cell('发条心')[0]);
    expect(gearSkillLines('windup')).toEqual([`「发条工坊」5 件：${setEffect('clockwork', 5)}`, `「蜂后」：${epicEffect('queenBee')}`]); expect(gearSkillLines('turret')).toEqual([`「钥匙串」3 件：${setEffect('keyring', 3)}`, `「蜂后」：${epicEffect('queenBee')}`]);
    const at = E.find((q) => q.set === 'clockwork')!; expect(gearInfo(at).only!.text).toBe('发条师专属'); expect(gearInfo(at).lines[0]).toMatchObject({ mark: '#efe3c8', pip: '#c9a24a' });
    fresh({}, '发条心'); expect(gearSkillLines('rally')).toEqual([`「发条心」：${epicEffect('clockHeart')}`]);
  });
  it('on another branch they count for nothing', () => { fresh({ clockwork: 5 }, '蜂后', 'cannon'); expect(tierOf('clockwork', setCounts().clockwork ?? 0)).toBe(0); expect(epicName('queenBee')).toBeNull(); });
});

describe('发条工坊', () => {
  it('2 件: 发条兵 comes back 20 % sooner; 3 件: every spring lasts 1.15 times as long, and the skill info says so; one fewer, neither', () => {
    const cd = S.windup.cd!; fresh({ clockwork: 1 }); const plain = skillCd('windup', cd); fresh({ clockwork: 2 }); expect(skillCd('windup', cd) / plain).toBeCloseTo(0.8, 9); expect(skillCd('turret', 9)).toBeCloseTo(skillCd('bees', 9), 9);
    for (const [n, k] of [[3, 1.15], [2, 1]] as const) { fresh({ clockwork: n }); for (const [s, kind] of [['turret', 'turret'], ['bees', 'bee'], ['ironGuard', 'guard']] as const) { cast(s); expect(of(kind)[0].life, s).toBeCloseTo((S[s].machine as { life: number }).life * k, 9); expect(skillInfo(s)!.lines.map((l) => l.text).join(), s).toContain(`${+((S[s].machine as { life: number }).life * k).toFixed(2)} 秒`); } }
  });
  it('5 件: two little ones out of a 发条兵 that went off, each at another, counted as 发条工坊, and nothing more out of those', () => {
    fresh({ clockwork: 5 }); const a = foe(90), b = foe(230), c = foe(-60); let most = 0; const seen = new Set<Machine>(); press('windup'); steps(3, () => { most = Math.max(most, crumbs().length); crumbs().forEach((q) => seen.add(q)); });
    expect(most).toBe(CR.n); expect(seen.size).toBe(CR.n); expect(new Set([...seen].map((q) => q.target)).size).toBe(2); expect([...seen].some((q) => q.target === a)).toBe(false); expect(lost(b)).toBeGreaterThan(0); expect(lost(c)).toBeGreaterThan(0); expect(machinesOut()).toHaveLength(0);
    expect(gear('发条工坊')).toBe(2); expect(dmg('发条工坊')).toBe(lost(b) + lost(c)); expect(runStats().gear['发条工坊'].dmg).toBe(dmg('发条工坊')); expect(dmg('windup')).toBe(lost(a)); expect(isExtra('发条工坊')).toBe(true); expect(runStats().moves.windup.uses).toBe(1);
    fresh({ clockwork: 4 }); foe(90); press('windup'); steps(3, () => expect(crumbs()).toHaveLength(0)); expect(gear('发条工坊')).toBe(0);
  });
  it('5 件: with only one about both go back to it; with nobody they run off either way and are gone', () => {
    fresh({ clockwork: 5 }); const m = foe(90); press('windup'); steps(3); expect(gear('发条工坊')).toBe(2); expect(lost(m)).toBe(dmg('windup') + dmg('发条工坊'));
    fresh({ clockwork: 5 }); const dirs = new Set<number>(); press('windup'); steps(5, () => crumbs().forEach((q) => dirs.add(q.face))); expect([...dirs].sort()).toEqual([-1, 1]); expect(machinesOut()).toHaveLength(0);
  });
  it('5 件: out of 超载 too; they are none of the 发条军团, take no orders, but it makes them harder', () => {
    fresh({ clockwork: 5 }); cast('turret'); press('windup'); steps(0.3); expect(of('windup')).toHaveLength(1); press('overload'); steps(0.6); expect(crumbs()).toHaveLength(2); expect(machinesUp()).toHaveLength(0);
    fresh({ clockwork: 5 }); cast('turret'); press('windup'); let n = 0; steps(3, () => { if (crumbs().length && !of('windup').some((q) => !q.gear)) { n++; expect(legionNow()).toBe(1); expect(machinesUp()).toHaveLength(1); } }); expect(n).toBeGreaterThan(5);
    expect(legionUp('发条工坊')).toBe(legionUp('windup')); expect(heroUp(null, '发条工坊')).toBeGreaterThan(heroUp(null, 'atk1'));
    fresh({ clockwork: 5 }); foe(400); cast('turret'); press('windup'); while (!crumbs().length) tick(STEP); press('rally'); steps(0.2); expect(crumbs().every((q) => !q.volley)).toBe(true);
  });
  it('5 件 in 总动员: two big ones, two little ones out of each; 总动员\'s own little ones bring none', () => {
    fresh({ clockwork: 5 }); press('muster'); steps(1); expect(musterNow()).not.toBeNull(); foe(150); foe(-150); const seen = new Set<Machine>(); press('windup'); steps(3, () => crumbs().forEach((q) => seen.add(q))); expect(seen.size).toBe(4);
    fresh({ clockwork: 5 }); press('muster'); steps(1); foe(150); press('grenade'); let small = 0; steps(3, () => { small = Math.max(small, machinesOut().filter((q) => q.small && !q.gear).length); expect(crumbs()).toHaveLength(0); }); expect(small).toBe(1);
  });
  it('5 件: the skill info has the little one\'s blow', () => { fresh({ clockwork: 5 }); const p = skillInfo('windup')!.parts; expect(p.map((q) => [q.part, q.mult])).toEqual([['自爆', (S.windup.machine as { blast: { mult: number } }).blast.mult], ['小发条兵', CR.mult]]); fresh({ clockwork: 3 }); expect(skillInfo('windup')!.parts).toHaveLength(1); });
});

describe('钥匙串', () => {
  /** A 炮台 half run down `off` px behind the row's end of a roll; was it wound? */
  const wound = (n: number, off: number): boolean => { fresh({ keyring: n }); cast('turret'); const q = of('turret')[0]; Object.assign(q, { left: 3, x: h().x, y: h().y + 0 }); q.y = h().y; h().y = q.y; q.x = h().x - off; foe(-off - 40); /* (one has to be by, BACKLOG 245) */ press('roll'); steps(0.5); return q.loose === 1; };
  it('2 件: a roll winds from 90 px, not 30; one piece, 30', () => {
    expect(wound(2, 70)).toBe(true); expect(gear('钥匙串（2 件）')).toBe(1); expect(wound(1, 70)).toBe(false); expect(wound(1, 10)).toBe(true); expect(wound(2, 10)).toBe(true); expect(gear('钥匙串（2 件）')).toBe(0); expect(wound(2, FAR + 15)).toBe(false);
  });
  it('3 件: a 炮台 walks after the hero at 110, stands within 60, and fires on the way; with 2 it stays', () => {
    for (const n of [3, 2]) {
      fresh({ keyring: n }); cast('turret'); const q = of('turret')[0]; h().x = q.x + 300; const x = q.x; steps(0.5); { const [, , full] = DEFAULT_DATA.branches.clock.core!.wind!.pace, at = (q.x - x) / (LEGS.speed * 0.5); /* its spring all but full: it steps out faster (BACKLOG 245) */ if (n === 3) { expect(at).toBeGreaterThan(full * 0.9); expect(at).toBeLessThanOrEqual(full); } else expect(at).toBe(0); } expect(!!q.walk).toBe(n === 3);
      steps(3); const d = Math.hypot(q.x - h().x, q.y - h().y); if (n === 3) { expect(d).toBeLessThanOrEqual(LEGS.near); expect(d).toBeGreaterThan(LEGS.near - 12); expect(q.walk).toBe(false); } else expect(d).toBeGreaterThan(250);
    }
    fresh({ keyring: 3 }); cast('turret'); const q = of('turret')[0]; h().x = q.x + 200; const m = foe(60); let fired = 0; press('scatter'); steps(1, () => { if (q.walk && q.shot) fired++; }); expect(fired).toBeGreaterThan(0); expect(dmg('turret')).toBeGreaterThan(0); expect(lost(m)).toBeGreaterThan(0);
  });
  it('3 件: several do not stand on one spot; in pieces or in 总装巨像 they do not walk', () => {
    fresh({ keyring: 3 }); cast('turret'); cast('turret'); const l = of('turret'); h().x += 400; steps(5); expect(l[0].y).not.toBe(l[1].y); for (const q of l) expect(Math.hypot(q.x - h().x, q.y - h().y)).toBeLessThanOrEqual(LEGS.near);
    fresh({ keyring: 3 }); cast('turret'); const q = of('turret')[0]; press('overload'); steps(0.5); expect(q.off).not.toBeNull(); const x = q.x; h().x += 400; steps(0.5); expect(q.x).toBe(x);
    fresh({ keyring: 3 }); cast('turret'); press('muster'); steps(1); press('muster'); steps(1); expect(colossusNow()).not.toBeNull(); const c = of('turret')[0], cx = c.x; h().x += 300; steps(0.5); expect(c.x).toBe(cx);
  });
  it('the bots know how far it reaches', () => { const far = (n: number): number => { fresh({ keyring: n }); foe(60); cast('turret'); const q = of('turret')[0]; Object.assign(q, { left: 1.2, x: h().x + 40, y: h().y + 40 }); return windRoll(h()); }; expect(far(2)).not.toBe(0); expect(far(1)).toBe(0); });
});

describe('蜂后', () => {
  it('two little ones for every machine set down, 8 s about the hero, each a shot after the hero\'s own hits, counted as 蜂后', () => {
    for (const [k, n] of [['turret', 2], ['windup', 2], ['ironGuard', 2], ['bees', 4]] as const) { fresh({}, '蜂后'); cast(k); expect(mitesNow(), k).toHaveLength(n); }
    fresh({}, '蜂后'); cast('turret'); const legion = legionNow(); expect(legion).toBe(1); const m = foe(60); steps(1); expect(lost(m)).toBe(0); /* they do nothing by themselves */ press('scatter'); steps(0.5); expect(gear('蜂后')).toBeGreaterThanOrEqual(1); expect(dmg('蜂后')).toBeGreaterThan(0); expect(runStats().gear['蜂后'].dmg).toBe(dmg('蜂后')); expect(isExtra('蜂后')).toBe(true);
    steps(QB.life - 2.4); expect(mitesNow()).toHaveLength(2); steps(0.7); /* (its hits stop the clock now and then) */ expect(mitesNow()).toHaveLength(0);
    fresh(); cast('turret'); expect(mitesNow()).toHaveLength(0);
  });
  it('not for the little 发条兵, nor for what 超载 puts together again; a machine\'s hit does not set them off', () => {
    fresh({ clockwork: 5 }, '蜂后'); foe(90); foe(200); press('windup'); let n = 0; steps(3, () => { n = Math.max(n, mitesNow().length); }); expect(gear('发条工坊')).toBe(2); expect(n).toBe(2);
    fresh({}, '蜂后'); cast('turret'); steps(QB.life); expect(mitesNow()).toHaveLength(0); press('overload'); steps(S.overload.overload!.back + 1); expect(of('turret')[0].off).toBeNull(); expect(mitesNow()).toHaveLength(0);
    fresh({}, '蜂后'); press('muster'); steps(1); press('grenade'); steps(0.5); expect(machinesOut().some((q) => q.small)).toBe(true); expect(mitesNow()).toHaveLength(0);
    fresh({}, '蜂后'); const m = foe(90); press('windup'); steps(2); expect(dmg('windup')).toBeGreaterThan(0); expect(dmg('蜂后')).toBe(0); expect(lost(m)).toBe(dmg('windup'));
  });
  it('no machine left, only the little ones: of several struck at once they too go for the boss, whoever was struck last', () => {
    fresh({}, '蜂后'); cast('turret'); const b = makeMon('boss', h().x + 60, h().y, 'foreman'); Object.assign(b, { hp: 1e9, maxHp: 1e9, cd: 1e9 }); W.ents.push(b); go(b, 'idle'); b.cd = 1e9; const m = foe(60); of('turret')[0].left = STEP; tick(STEP); expect(machinesOut()).toHaveLength(0); expect(mitesNow()).toHaveLength(2);
    press('scatter'); const shots = new Set<number>(); steps(0.25, () => { for (const q of mitesNow()) if (q.shot) shots.add(q.shot.x); }); expect(lost(m)).toBeGreaterThan(0); expect(lost(b)).toBeGreaterThan(0); expect(gear('蜂后')).toBeGreaterThan(0); for (const q of mitesNow()) if (q.shot) expect(Math.abs(q.shot.x - (b.x - (q.face * b.w) / 4))).toBeLessThan(6);
  });
  it('they come along into the next room; the gun put away, they are gone', () => { fresh({}, '蜂后'); cast('turret'); game.dojo = null; enterRoom(0); expect(mitesNow()).toHaveLength(2); for (const q of mitesNow()) expect(Math.abs(q.x - h().x)).toBeLessThan(40); save.worn.weapon = 0; steps(0.1); expect(mitesNow()).toHaveLength(0); });
});

describe('发条心', () => {
  it('0.4 s after 齐射 every machine goes once more, × 0.35, no 重击, counted as 发条心, and only once', () => {
    const R = S.rally.rally!; fresh({}, '发条心'); cast('turret'); const q = of('turret')[0], m = foe(150); let first = -1, t = 0, again = -1; press('rally');
    steps(3, () => { t += STEP; if (first < 0 && q.volley) first = t; if (again < 0 && gear('发条心')) again = t; }); expect(again - first).toBeGreaterThan(CH.after - 0.05); expect(again - first).toBeLessThan(CH.after + 0.1);
    expect(gear('发条心')).toBe(R.turret.n); expect(dmg('发条心') / dmg('rally')).toBeCloseTo(CH.mult, 1); expect(lost(m)).toBe(dmg('rally') + dmg('发条心')); expect(isExtra('发条心')).toBe(true); expect(runStats().branch.rallies).toBe(1);
    fresh(); cast('turret'); foe(150); press('rally'); steps(2); expect(gear('发条心')).toBe(0);
  });
  it('旋翼蜂 dive and 铁卫 strikes again as well, 铁卫 once it is done with the first; the second round breaks no wind-up', () => {
    fresh({}, '发条心'); cast('bees'); foe(150); press('rally'); steps(2); expect(gear('发条心')).toBe(2);
    fresh({}, '发条心'); cast('ironGuard'); foe(230); press('rally'); let n = 0; steps(2.5, () => { n = Math.max(n, gear('发条心')); }); expect(n).toBe(1); expect(dmg('发条心') / dmg('rally')).toBeCloseTo(CH.mult, 1);
    fresh({}, '发条心'); cast('turret'); const b = makeMon('boss', h().x + 150, h().y, 'foreman'); Object.assign(b, { hp: 1e9, maxHp: 1e9 }); W.ents.push(b); go(b, 'idle'); b.cd = 1e9; press('rally'); steps(0.36); expect(gear('发条心')).toBe(0); const mv = Object.keys(W.D.bosses.foreman.attacks)[0]; go(b, 'wind'); b.mv = mv; b.st = -5; steps(0.6); expect(gear('发条心')).toBeGreaterThan(0); expect(b.state).toBe('wind');
  });
  it('one on its way in pieces, or gone, or whose enemy fell: no harm; a 完美格挡 in 总动员 is a 齐射 too', () => {
    fresh({}, '发条心'); cast('turret'); const m = foe(150), o = foe(190); press('rally'); steps(0.45); W.ents = W.ents.filter((e) => e !== m); steps(1); expect(lost(o)).toBeGreaterThan(0); expect(gear('发条心')).toBe(4);
    fresh({}, '发条心'); cast('turret'); foe(150); press('rally'); steps(0.3); press('overload'); steps(2); expect(gear('发条心')).toBe(0);
    fresh({ clockwork: 5, keyring: 3 }, '发条心'); press('muster'); steps(1); for (const k of ['turret', 'bees', 'ironGuard'] as SkillKey[]) cast(k); foe(90); foe(-120); press('rally'); steps(2); expect(gear('发条心')).toBeGreaterThanOrEqual(4 + 3 + 1);
  });
});

it('the bots play on in all of it', () => { fresh({ clockwork: 5, keyring: 3 }, '蜂后'); foe(120); expect(gunPick(h())).toBe('bees'); });
