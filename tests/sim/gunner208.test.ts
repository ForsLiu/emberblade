// BACKLOG 208 (SPEC M8 8., 枪手技能总表 and 三派的核心数, docs/CLASS.md 发条师): 发条军团 (each machine out, all of them deal more), 上发条
// (rolling past one, the spring looser each time), 齐射 (whom, how many, the first a 重击); nobody else has any of it; the bots; words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { legionNow, legionUp, machinesOut, rallyMark, runsLow, type Machine } from '../../src/logic/machines';
import { heroUp } from '../../src/logic/damage';
import { castable } from '../../src/logic/possess';
import { classStats } from '../../src/logic/heroStats';
import { gunAttack, gunPick, windRoll } from '../../src/logic/gunBot';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { fixSave } from '../../src/logic/gear';
import { STEPS, upgrade } from '../../src/logic/saveVersion';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = DEFAULT_DATA.branches.clock.core!, WIND = C.wind!, R = S.rally.rally!, LIFE = S.turret.machine!.life;
const hero = () => W.hero!, last = (): Machine => machinesOut()[machinesOut().length - 1];
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId | null = 'clock'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 30 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b);
  W.ents.length = 0; W.projs.length = 0; Object.assign(hero(), { x: 300, y: 224, face: 1 }); overrideRandom(() => 0.5); inp.ax = 0;
}
function foe(x: number, y = 224): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0 }); W.ents.push(m); return m; }
/** Presses `k` and plays its whole move. */
function cast(k: string): void { hero().cds[k] = 0; hero().mp = 1e4; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); expect(hero().mkey, k).toBe(k); for (let i = 0; i < 300 && hero().mkey === k; i++) tick(STEP); }
/** A 炮台 at `x`, and the hero back where they were. */
function turret(x: number): Machine { const at = hero().x; hero().x = x - 44; hero().face = 1; cast('turret'); hero().x = at; const q = last(); q.x = x; q.y = 224; return q; }
/** The hero, from `x`, evades with `k` toward `dir`. */
function evade(x: number, dir: number, k: 'roll' | 'back' = 'roll'): void { Object.assign(hero(), { x, face: dir, backCd: 0, z: 0, state: 'idle', move: null, mkey: null }); press(k); for (let i = 0; i < 40; i++) tick(STEP); }
const strike = (m: Mon): void => { hitTarget(hero(), m, { mult: 0.1, stop: 0 }, hero().x, 'atk1', 9999); };

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('发条军团', () => {
  it('each machine out is 6 % more for what every machine strikes with, 齐射 too; for nothing else', () => {
    expect(C.legion).toBe(0.06); expect(legionUp('turret')).toBe(0); turret(200); expect(legionNow()).toBe(1); turret(260); turret(320);
    for (const k of ['turret', 'windup', 'rally']) expect(heroUp(null, k), k).toBeCloseTo(0.18, 9);
    for (const k of ['atk1', 'kick', 'grenade', 'bigShot', 'spinKick']) expect(heroUp(null, k), k).toBe(0);
  });
  it('really deals it: a 炮台\'s shot with four out against one alone; a 发条兵 counts itself as it goes off', () => {
    const shot = (n: number): number => { fresh(); Object.assign(W.D.skills.turret.machine!, { mult: 32 }); /* big enough for the rounding not to show */ for (let i = 0; i < n; i++) turret(200 + i * 5); const m = foe(360), qs = [...machinesOut()]; qs.slice(1).forEach((q) => { q.next = 99; }); strike(m); const hp = m.hp; run(0.1); return hp - m.hp; };
    expect(shot(4) / shot(1)).toBeCloseTo(1.24 / 1.06, 2);
    fresh(); const m = foe(400); let up = -1; cast('windup'); const hp = m.hp; for (let i = 0; i < 200 && m.hp === hp; i++) { up = legionUp('windup'); tick(STEP); } expect(up).toBeCloseTo(0.06, 9); expect(m.hp).toBeLessThan(hp); expect(machinesOut()).toHaveLength(0);
    expect(hp - m.hp).toBe(skillInfoAt(1)); // as the info says with one out
  });
  /** What the info of 发条兵 says one deals with `n` machines out. */
  function skillInfoAt(n: number): number { fresh(); for (let i = 0; i < n; i++) turret(200); return skillInfo('windup')!.parts[0].dmg; }
  it('is only 发条师\'s: before 拜师 and for 重炮手 the machines deal what they do alone', () => {
    for (const b of [null, 'cannon'] as const) { fresh(b); turret(200); turret(250); expect(legionNow()).toBe(0); expect(heroUp(null, 'turret')).toBe(0); }
  });
  it('his agility grows by 2 more a level; how many were out on average, and what they dealt, are counted', () => {
    expect(classStats(30, 'gunner', 'clock').agi - classStats(30, 'gunner', null).agi).toBe(58);
    const a = turret(200); foe(360); a.left = 99; const t0 = runStats().branch.machineT; run(5); const b = runStats().branch; expect(b.machineT - t0).toBeCloseTo(5, 1); expect(b.machines).toBeGreaterThan(0.8); expect(b.machines).toBeLessThanOrEqual(1);
    expect(b.machineDmg).toBe(0); strike(W.ents[0]); run(1); expect(runStats().branch.machineDmg).toBe(runStats().moves.turret.dmg);
  });
});

describe('上发条', () => {
  it('前滚翻 and 后跳 past one wind it full, the k-th time to 0.65 to the k of its spring', () => {
    expect(WIND).toEqual({ reach: 30, loose: 0.65, rate: 1.5, time: 2, pace: [0.25, 0.9, 1.4], near: 60, ask: 0.5 });
    foe(360); const q = turret(330);
    for (let k = 1; k <= 4; k++) { q.left = 0.8; evade(k % 2 ? 300 : 360, k % 2 ? 1 : -1, k === 3 ? 'back' : 'roll'); expect(q.loose, `${k}`).toBe(k); expect(q.life).toBeCloseTo(LIFE * WIND.loose ** k, 6); expect(q.left).toBeLessThanOrEqual(q.life); expect(q.left).toBeGreaterThan(q.life - 0.75); }
    expect(runStats().branch.winds).toBe(4);
    const p = turret(310); p.left = 1; evade(330, 1, 'back'); expect(p.loose).toBe(1);
  });
  it('once a roll, every one within 30 px; one farther off, or one still fuller than it would get, is left as it is', () => {
    foe(380); foe(500); const [a, b, far, full] = [turret(330), turret(345), turret(470), turret(340)]; for (const q of [a, b, far]) q.left = 1; far.left = 5; full.left = LIFE;
    evade(300, 1); expect([a.loose, b.loose, far.loose, full.loose]).toEqual([1, 1, 0, 0]); expect(full.life).toBe(LIFE); expect(runStats().branch.winds).toBe(2);
    const off = turret(330); off.y = 224 - 34; off.left = 1; evade(300, 1); expect(off.loose).toBe(0);
  });
  it('one roll winds one once, however short its spring has got', () => {
    foe(70); const q = turret(40); Object.assign(q, { life: LIFE * WIND.loose ** 9, loose: 9, left: 0.05 }); Object.assign(hero(), { x: 40, face: -1, backCd: 0 }); press('roll'); for (let i = 0; i < 20; i++) tick(STEP); expect(q.loose).toBe(10);
  });
  it('walking, running or striking beside it does nothing', () => { const q = turret(310); q.left = 3; run(0.5); cast('kick'); expect(q.loose).toBe(0); expect(q.left).toBeLessThan(3); });
  it('works 1.5 times as fast for two seconds after', () => {
    const shots = (wound: boolean): number => { fresh(); const m = foe(380), q = turret(330); q.left = wound ? 1 : 99; if (wound) evade(300, 1); q.next = 0; m.x = 420; let n = 0, at = -1; for (let i = 0; i < 90; i++) { m.x = 420; strike(m); tick(STEP); if (q.shot && q.shot.at !== at) { n++; at = q.shot.at; } } return n; };
    expect(shots(false)).toBe(3); expect(shots(true)).toBe(4);
  });
  it('wound or not, it falls apart in the end; before 拜师 and for 重炮手 a roll winds nothing', () => {
    const q = turret(330); q.left = 0.5; evade(300, 1); run(LIFE * WIND.loose + 0.1); expect(machinesOut()).toHaveLength(0);
    for (const b of [null, 'cannon'] as const) { fresh(b); const o = turret(330); o.left = 1.5; evade(300, 1); expect(o.loose).toBe(0); expect(o.left).toBeLessThan(1.5); }
  });
  it('comes along into a new room, its spring and its winds as they were; a new run has none', () => {
    endDojo(); Object.assign(save, newSave('gunner'), { started: true, lv: 30, cleared: 5, branch: 'clock' }); game.dungeon = 0; resetRun(); save.bar[13] = 'turret'; Object.assign(hero(), { x: 300, y: 224 });
    W.ents.length = 0; cast('turret'); const q = last(); q.left = 1; foe(q.x + 40); evade(q.x - 30, 1); const left = q.left; enterRoom(1); expect(last()).toBe(q); expect([q.loose, q.left]).toEqual([1, left]); resetRun(); expect(machinesOut()).toHaveLength(0);
  });
});

describe('齐射', () => {
  it('with no machine out it cannot be called: no move, no mana, no cooldown', () => {
    foe(360); expect(castable('rally')).toBe(false); save.bar[13] = 'rally'; const mp = hero().mp; press('rally' as 'atk'); tick(STEP); expect([hero().mkey, hero().cds.rally]).toEqual([null, 0]); expect(hero().mp).toBeGreaterThanOrEqual(mp); expect(runStats().branch.rallies).toBe(0);
    turret(200); expect(castable('rally')).toBe(true);
  });
  it('every 炮台 fires four at the nearest one ahead, however far it stands and though the hero has struck nobody', () => {
    turret(60); turret(330); const m = foe(500), behind = foe(270); cast('rally'); expect(rallyMark()!.m).toBe(m); run(0.3); const r = runStats().moves.rally; expect(r.uses).toBe(1); expect(behind.hp).toBe(1e9);
    expect(1e9 - m.hp).toBe(r.dmg); const one = skillInfo('rally')!.parts[0]; expect([one.n, one.mult]).toEqual([R.turret.n, 0.25]); expect(r.dmg).toBe(one.dmg * R.turret.n * 2);
    expect(runStats().moves.turret?.dmg ?? 0).toBe(0); run(1); expect(1e9 - m.hp).toBe(r.dmg); // and no more by themselves
  });
  it('one whose wind-up can be broken is pointed at before a nearer one', () => {
    turret(330); const near = foe(360), b = makeMon('boss', 450, 224, 'hawk'); W.ents.push(b); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9 }); go(b, 'idle'); b.cd = 99; cast('rally'); expect(rallyMark()!.m).toBe(near); run(1);
    go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.brkCd = 0; save.bar[13] = 'rally'; hero().cds.rally = 0; press('rally' as 'atk'); let seen = false; for (let i = 0; i < 20; i++) { tick(STEP); seen ||= b.state === 'interrupted'; } expect(rallyMark()!.m).toBe(b); expect(seen).toBe(true);
  });
  it('the machines go for the one pointed at first, five seconds long, over the one the hero strikes', () => {
    const q = turret(330), a = foe(400), b = foe(440); q.left = 99; cast('rally'); expect(rallyMark()!.m).toBe(a); run(0.4); strike(b); run(0.2); expect(q.target).toBe(a);
    run(R.mark); expect(rallyMark()).toBeNull(); strike(b); run(0.1); expect(q.target).toBe(b);
  });
  it('the first blow of them all is a 重击: it breaks 老霍克\'s wind-up; the rest are not', () => {
    const boss = (): Mon => { const b = makeMon('boss', 400, 224, 'hawk'); W.ents.push(b); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9 }); return b; };
    turret(330); const b = boss(); press('rally' as 'atk'); if (!save.bar.includes('rally')) save.bar[13] = 'rally'; let at = -1; for (let i = 0; i < 40 && at < 0; i++) { tick(STEP); if (b.state === 'interrupted') at = hero().mt; }
    expect(at).toBeGreaterThanOrEqual(R.t); expect(at).toBeLessThan(R.t + 0.05);
    go(b, 'wind'); b.brkCd = 0; run(0.3); expect(b.state).toBe('wind'); // the other three land on it: no second interrupt
    // a 炮台 by itself never does
    fresh(); turret(330); const c = boss(); strike(c); go(c, 'wind'); run(0.3); expect(runStats().moves.turret.dmg).toBeGreaterThan(0); expect(c.state).toBe('wind');
  });
  it('a 发条兵 runs twice as fast at the one pointed at, and alone it brings the 重击', () => {
    const far = (called: boolean): number => { fresh(); const m = foe(540); m.y = 224; cast('windup'); const q = last(); q.target = null; if (called) cast('rally'); q.x = 290; q.hop = null; const x = q.x; run(0.25); return q.x - x; };
    expect(far(true) / far(false)).toBeCloseTo(R.run, 0);
    fresh(); cast('windup'); const q = last(); q.x = 330; const b = makeMon('boss', 520, 224, 'hawk'); W.ents.push(b); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9 }); go(b, 'idle'); b.cd = 99; cast('rally');
    let seen = false; for (let i = 0; i < 200 && machinesOut().length; i++) { b.brkCd = 0; if (b.state !== 'interrupted') { b.state = 'wind'; b.st = 0; b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; b.jumped = false; } tick(STEP); seen ||= b.state === 'interrupted'; } expect(seen).toBe(true);
  });
  it('nobody ahead: nobody is pointed at and nothing fires; the one pointed at gone, they turn to who is near', () => {
    turret(330); const b = foe(200); cast('rally'); expect(rallyMark()).toBeNull(); run(0.5); expect(b.hp).toBe(1e9);
    fresh(); turret(330); const a = foe(380), n = foe(420); a.hp = 1; cast('rally'); run(0.3); expect(a.dead).toBe(true); expect(n.hp).toBeLessThan(1e9); expect(rallyMark()).toBeNull();
  });
  it('its own strikes do not keep the machines going: two seconds after the hero\'s last hit they stop', () => {
    const q = turret(330), m = foe(400); q.left = 99; cast('rally'); run(1); const hp = m.hp; run(1.5); expect(m.hp).toBe(hp);
  });
  it('is only 发条师\'s', () => { for (const b of [null, 'cannon'] as const) { fresh(b); turret(330); foe(400); save.bar[13] = 'rally'; press('rally' as 'atk'); tick(STEP); expect(hero().mkey).toBeNull(); } });
});

describe('its words, the save, the bots', () => {
  it('the skill info and the passives\' numbers now', () => {
    turret(200); turret(260); const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
    expect(text('rally')).toEqual(expect.arrayContaining(['发条师 · 其他 · 物理', '来源：拜师时吉莉教', '指住一个敌人，机械一起打。', '第一下算重击，能打断首领。', '场上没有机械，放不出来。', '冷却：5 秒', '消耗魔力：15']));
    const say = (n: string): string[] => passiveInfo('clock', n)!.lines.map((l) => l.text);
    expect(say('发条军团')).toEqual(['发条师 · 被动', '场上每多一台机械，机械的伤害 +6%。', '现在 2 台：+12%。', '别派的基础技能不吃这个被动。']);
    expect(say('上发条')).toEqual(['发条师 · 被动', '从机械身边滚过去，发条就上满。', '每上一次，弹簧松一点。', '刚上完的 2 秒，它打得更快。', '发条越松，它打得越慢。', '机械身边有敌人，才上得了发条。', '别派的基础技能不吃这个被动。']);
    setBranch(null); expect(say('发条军团')[2]).toBe('现在 0 台：+0%。');
  });
  it('a save keeps the branch; version 7 to 8 writes only the number', () => {
    save.branch = 'clock'; fixSave(); expect(save.branch).toBe('clock');
    const r = { v: 7, slots: [{ cls: 'gunner', lv: 30, cleared: 5, bar: [null], fresh: [] }] }; expect(upgrade(r, 7, STEPS.slice(0, 8))).toEqual({ ...r, v: 8 });
  });
  it('the bots call 齐射 with two out and somebody ahead, roll past a 炮台 on under six tenths of its spring, walk up to one farther off', () => {
    foe(380); turret(200); hero().cds.turret = hero().cds.windup = 9; expect(gunPick(hero())).not.toBe('rally'); turret(220); hero().cds.turret = 9; expect(gunPick(hero())).toBe('rally');
    fresh(); const q = turret(340); expect(windRoll(hero())).toBe(0); q.left = 2.5; expect(runsLow(q)).toBe(true); expect(windRoll(hero())).toBe(0); /* nobody by it (BACKLOG 245) */ foe(300); foe(440); expect(windRoll(hero())).toBe(1); q.life = 4; expect(windRoll(hero())).toBe(0); q.life = LIFE; q.x = 260; expect(windRoll(hero())).toBe(-1); q.x = 410; expect(windRoll(hero())).toBe(0);
    let way = 0; const m = foe(200); hero().backCd = 0; expect(gunAttack(hero(), m, (dx) => { way = dx; }, () => { way = NaN; })).toBe(true); expect(way).toBeCloseTo(110, 0);
    fresh(null); turret(340).left = 1; expect(windRoll(hero())).toBe(0);
  });
  it('the 修炼场\'s sequence rolls past its 炮台 and calls 齐射', () => {
    fresh(); let out: unknown = null; startRun({ seq: DEFAULT_DATA.dojo.seq.clock.split(','), seconds: 20, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < 40 * 60 && !out; i++) tick(STEP);
    const b = runStats().branch, m = (out as { moves: Record<string, { dmg: number }> }).moves; expect(b.winds).toBeGreaterThan(0); expect(b.rallies).toBeGreaterThanOrEqual(3); for (const k of ['turret', 'windup', 'rally']) expect(m[k].dmg, k).toBeGreaterThan(0);
  });
});
