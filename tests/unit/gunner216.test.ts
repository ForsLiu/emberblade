// BACKLOG 216 (SPEC M8 枪手技能总表 双枪客, docs/CLASS.md): 双枪客's three of chapter two. 枪舞 all round him, armoured, a last blow that
// throws them off; 双枪连射 running, a gun either way; 致命一枪 held to aim, and what each kind of bullet does aimed full. Whose they
// are, their words, the save, the bots; and a machine at work by itself is no answer to a boss that has stopped to talk.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { AMMO, clone, DEFAULT_DATA, type AmmoId, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { setAmmo } from '../../src/logic/ammo';
import { chargeNow } from '../../src/logic/draw';
import { statusOf } from '../../src/logic/status';
import { has, slowLayers } from '../../src/logic/afflict';
import { coreSkill } from '../../src/logic/chapter';
import { gunPick } from '../../src/logic/gunBot';
import { heroStats } from '../../src/logic/heroStats';
import { machinesOut } from '../../src/logic/machines';
import { magNow } from '../../src/logic/gunner';
import { runStats } from '../../src/logic/stats';
import { multiHits, skillInfo } from '../../src/logic/skillInfo';
import { STEPS, upgrade } from '../../src/logic/saveVersion';
import type { Mon, WaveProj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, A = DEFAULT_DATA.branches.pistol.core!.ammo!, C = S.deadeye.charge!;
const hero = () => W.hero!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId | null = 'pistol', a: AmmoId = 'fire'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.monsters.slime.speed = 0; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 30 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e4, maxMp: 1e4 }); overrideRandom(() => 0.5); setAmmo(a);
}
/** Stands where it is put, never knocked about. */
function foe(x: number, y = 224, over: Partial<Mon> = {}): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0, ...over }); W.ents.push(m); return m; }
function boss(x: number, kind = 'hawk'): Mon { const b = makeMon('boss', x, 224, kind); W.ents.push(b); go(b, 'idle'); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9, cd: 99, pdef: 0, mdef: 0 }); return b; }
const lost = (m: Mon): number => 1e9 - m.hp;
function down(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; inp.held[k] = true; press(k as 'atk'); tick(STEP); }
const up = (k: string): void => { inp.held[k] = false; };
const walk = (x: number, y = 0): void => { inp.pad = x || y ? { x, y, run: false } : null; };
const over = (): void => { for (let i = 0; i < 200 && hero().state === 'move'; i++) tick(STEP); };
/** 致命一枪 held for `s` s, let go, the bullet landed. */
function snipe(s: number): void { down('deadeye'); run(s); up('deadeye'); run(0.5); }
const FULL = C.full + 0.1;

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('枪舞', () => {
  it('eleven ticks on whoever is within 92 px either side, then one last blow that throws those by him off; not beyond', () => {
    expect(multiHits(S.gunDance.multi!)).toBe(11);
    const [a, b, edge, far, row] = [foe(350), foe(250), foe(385), foe(420), foe(320, 224 + 40)]; down('gunDance'); up('gunDance');
    const p = skillInfo('gunDance')!.parts; expect(p.map((q) => [q.part, q.n])).toEqual([['子弹', 11], ['收尾', 1]].map(([x, n], i) => [i ? p[1].part : x, n]));
    over(); const want = p[0].dmg * 11 + p[1].dmg; W.ents.forEach((m) => { m.fx = {}; });
    expect(Math.abs(lost(a) - lost(b))).toBeLessThan(1); expect(lost(a)).toBeGreaterThan(want); /* and the burn */ expect(lost(edge)).toBeLessThan(lost(a)); expect(lost(edge)).toBeGreaterThan(0); expect([lost(far), lost(row)]).toEqual([0, 0]);
    fresh(); const m = foe(340, 224, { km: 1 }), n = foe(260, 224, { km: 1 }); down('gunDance'); while (hero().mt < 1.18) tick(STEP); m.x = 340; n.x = 260; run(0.5); expect(m.x).toBeGreaterThan(350); expect(n.x).toBeLessThan(250);
  });
  it('armoured to the end, walks 80 px/s either way', () => {
    down('gunDance'); walk(1); run(0.5); expect(hero().x - 300).toBeGreaterThan(30); expect(hero().x - 300).toBeLessThan(45); walk(-1); run(0.5); expect(hero().x).toBeLessThan(306); walk(0);
    hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); tick(STEP); expect(hero().mkey).toBe('gunDance'); expect(statusOf(hero())).toBe('armor');
  });
  it('takes nothing out of the 弹巢', () => { const n = magNow()!.left; down('gunDance'); over(); down('twinRun'); over(); snipe(0); expect(magNow()!.left).toBe(n); });
});

describe('双枪连射', () => {
  it('runs on by itself at 150 px/s, turns with the way held, goes up and down the rows', () => {
    expect(multiHits(S.twinRun.multi!)).toBe(13); down('twinRun'); run(0.5); expect(hero().x - 300).toBeGreaterThan(65); expect(hero().x - 300).toBeLessThan(85);
    const x = hero().x; walk(-1, 1); run(0.3); expect(hero().face).toBe(-1); expect(hero().x).toBeLessThan(x - 35); expect(hero().y).toBeGreaterThan(240); walk(0); const y = hero().x; run(0.2); expect(hero().x).toBeLessThan(y - 20);
  });
  it('strikes ahead and behind at once, each its own bullet; one he stands in takes one a tick, not two', () => {
    for (const a of ['burst', 'bounce'] as const) { fresh('pistol', a); W.D.skills.twinRun.move = 0.001; const f = foe(400), b = foe(200), f2 = foe(425), out = foe(500); down('twinRun'); over(); expect(lost(f), a).toBeGreaterThan(0); expect(lost(b)).toBeGreaterThan(0); expect(lost(f2)).toBeGreaterThan(0); if (a === 'burst') expect(lost(out)).toBe(0); }
    fresh('pistol', 'pierce'); W.D.skills.twinRun.move = 0.001; W.D.branches.pistol.core!.ammo!.pierce.pct = 0; const on = foe(300), one = foe(390); down('twinRun'); over(); expect(Math.abs(lost(on) - lost(one))).toBeLessThan(13 * 2);
  });
  it('a blow breaks it', () => { down('twinRun'); run(0.2); hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); tick(STEP); expect(hero().mkey).toBeNull(); });
  it('at the wall it stops and nothing breaks', () => { hero().x = 60; hero().face = -1; down('twinRun'); over(); expect(hero().x).toBeGreaterThan(0); expect(hero().x).toBeLessThan(40); });
});

describe('致命一枪', () => {
  it('aimed full in 1.0 s, goes 0.6 s after that by itself; the longer the harder; full, a certain crit', () => {
    down('deadeye'); run(0.9); expect(chargeNow()!.full).toBe(false); run(0.15); expect(chargeNow()!.full).toBe(true); run(0.4); expect(hero().state).toBe('charge'); run(0.2); expect(hero().mkey).toBe('deadeye'); up('deadeye');
    const at = (s: number): number => { fresh('pistol', 'burst'); const m = foe(500); snipe(s); return lost(m); }, tap = at(0), half = at(0.5), full = at(FULL);
    expect(half).toBeGreaterThan(tap * 1.4); expect(full / tap).toBeCloseTo((C.mult[1] / C.mult[0]) * heroStats().critDmg, 0); // (the dice say no crit at all)
    fresh('pistol', 'burst'); const [lo, hi] = skillInfo('deadeye')!.parts; expect(Math.abs(tap - lo.dmg)).toBeLessThanOrEqual(lo.dmg * 0.04); expect(Math.abs(full - hi.dmg * heroStats().critDmg)).toBeLessThanOrEqual(1);
  });
  it('one bullet: the first in the row, 560 px at most; a 重击, tapped too', () => {
    setAmmo('burst'); const a = foe(420), b = foe(700); snipe(0); expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBe(0); fresh('pistol', 'burst'); hero().x = 60; const far = foe(600), out = foe(700); far.y = 224; snipe(0); run(0.3); expect(lost(far)).toBeGreaterThan(0); expect(lost(out)).toBe(0);
    fresh('pistol', 'burst'); hero().x = 60; const past = foe(690); snipe(0); run(0.3); expect(lost(past)).toBe(0);
    fresh(); const w = boss(420); go(w, 'wind'); w.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; let broke = false; down('deadeye'); up('deadeye'); for (let i = 0; i < 25; i++) { tick(STEP); broke ||= w.state === 'interrupted'; } expect(broke).toBe(true);
  });
  it('a blow while he aims breaks it: no shot, the cooldown runs; he can turn meanwhile, not walk', () => {
    down('deadeye'); walk(-1); run(0.3); expect(hero().face).toBe(-1); expect(hero().x).toBe(300); walk(0); expect(statusOf(hero())).toBeNull(); hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); run(0.1); expect(chargeNow()).toBeNull(); expect(W.projs).toHaveLength(0); expect(hero().cds.deadeye).toBeGreaterThan(S.deadeye.cd - 0.3);
  });
  /** A boss or a slime shot with kind `a`, aimed full or tapped. */
  const with_ = (a: AmmoId, full: boolean, ...more: [number, number][]): Mon[] => { fresh('pistol', a); const l = [foe(420), ...more.map(([x, y]) => foe(x, y))]; snipe(full ? FULL : 0); return l; };
  it('燃烧弹 aimed full: every tick of the burn twice as hard for its time, whatever burns it again meanwhile; then as ever', () => {
    const tick1 = (full: boolean): number[] => { const [m] = with_('fire', full), out: number[] = []; let hp = m.hp; for (let i = 0; i < 400; i++) { if (i === 30) { press('atk'); } tick(STEP); if (m.hp < hp && m.flash <= 0) out.push(hp - m.hp); hp = m.hp; } return out; };
    const a = tick1(false), b = tick1(true); expect(a.length).toBeGreaterThan(3); expect(b[0]).toBe(a[0] * 2); expect(b.filter((v) => v === b[0]).length).toBeGreaterThanOrEqual(3); expect(b.at(-1)).toBeLessThan(b[0]);
  });
  it('黏胶弹: held at once; a boss is slowed as far as it goes', () => {
    expect(has(with_('glue', true)[0], 'bind')).toBe(true); expect(slowLayers(with_('glue', false)[0])).toBe(1); fresh('pistol', 'glue'); const b = boss(420); snipe(FULL); expect(has(b, 'bind')).toBe(false); expect(slowLayers(b)).toBe(A.glue.full - 1);
    run(0.3); b.fx!.slow!.layers = b.fx!.slow!.layers!.map(() => b.fx!.slow!.age + 1.4); snipe(FULL); const f = b.fx!.slow!; expect(f.layers).toHaveLength(A.glue.full - 1); expect(Math.min(...f.layers!) - f.age, 'as slow as it gets, each layer a new one').toBeGreaterThan(2);
  });
  it('爆裂弹: 80 px instead of 36, and harder', () => { const [, n, f] = with_('burst', true, [490, 224], [440, 224]); expect(lost(n)).toBeGreaterThan(0); expect(lost(f)).toBe(lost(n)); const [, n2, f2] = with_('burst', false, [490, 224], [440, 224]); expect(lost(n2)).toBe(0); expect(lost(f) / lost(f2)).toBeCloseTo(A.burst.aim.mult / A.burst.blast.mult!, 0); });
  it('穿甲弹: through the row, five times the share of what each has left', () => {
    const pct = (full: boolean): number => { with_('pierce', full, [500, 224]); return runStats().ways.pct; }; expect(pct(true) / pct(false)).toBeCloseTo(5, 1); expect(A.pierce.aim.pct).toBeCloseTo(A.pierce.pct * 5, 6); const [a, b] = with_('pierce', true, [500, 224]); expect(lost(b)).toBeGreaterThan(0); expect(lost(a)).toBeGreaterThan(0);
  });
  it('跳弹: on to five others, one after another, each once; tapped, to one', () => {
    const row = [[480, 224], [540, 224], [600, 224], [660, 224], [720, 224], [770, 224]] as [number, number][], hit = (l: Mon[]): number => l.slice(1).filter((m) => lost(m) > 0).length;
    expect(hit(with_('bounce', false, ...row))).toBe(1); const l = with_('bounce', true, ...row); expect(hit(l)).toBe(5); expect(new Set(l.slice(1, 6).map(lost)).size).toBe(1); expect(lost(l[1]) / lost(l[0])).toBeCloseTo(0.7, 1);
  });
});

describe('whose they are, their words, the save, the bots', () => {
  const KS = ['gunDance', 'twinRun', 'deadeye'] as const;
  it('the cores of 王道关, 星塔, 审判庭地牢 teach them to 双枪客; every branch of the 枪手 has one from each', () => {
    (['reynard', 'cyrus', 'victor'] as const).forEach((b, i) => { expect(coreSkill(W.D.bosses[b], 'pistol', 'gunner')).toBe(KS[i]); expect(new Set((['cannon', 'clock', 'pistol'] as const).map((x) => coreSkill(W.D.bosses[b], x, 'gunner'))).size).toBe(3); });
    for (const b of ['cannon', 'clock'] as const) { setBranch(b); for (const k of KS) { down(k); up(k); expect(hero().state, k).toBe('idle'); } }
  });
  it('the skill info says what docs/STORY.md says', () => {
    const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
    expect(text('gunDance')).toEqual(expect.arrayContaining(['来源：王道关首领的星核', '边转边朝四面八方开枪。', '能移动。', '最后一下把敌人震开。', '霸体：整个动作', '现在装的是燃烧弹。']));
    expect(text('twinRun')).toEqual(expect.arrayContaining(['一把朝前，一把朝后，跑着打。'])); expect(text('twinRun').some((l) => /^能用.+转向。$/.test(l))).toBe(true); expect(text('twinRun').join()).not.toContain('能移动');
    expect(text('deadeye')).toEqual(expect.arrayContaining(['按住瞄准，松手一发。', '瞄满必定暴击。', '瞄满时，子弹的效果放大。', '蓄力：按住最长 1.6 秒，松手开火。', '现在装的是燃烧弹。']));
  });
  it('version 12 to 13 writes only the number', () => { const r = { v: 12, slots: [{ cls: 'gunner', lv: 30, cleared: 5, bar: [null], fresh: [] }] }; expect(upgrade(r, 12, STEPS.slice(0, 13))).toEqual({ ...r, v: 13 }); });
  it('the bots: 枪舞 in the middle of two, 致命一枪 aimed full at two in a row with nobody near, 双枪连射 at anyone', () => {
    for (const k of Object.keys(S)) if (!(KS as readonly string[]).includes(k)) hero().cds[k] = 99;
    expect(gunPick(hero())).toBeNull(); const a = foe(400), b = foe(440); expect(gunPick(hero())).toBe('deadeye'); a.x = 330; expect(gunPick(hero())).toBe('twinRun'); b.x = 270; expect(gunPick(hero())).toBe('gunDance'); a.x = 400; b.x = 440;
    expect(gunPick(hero())).toBe('deadeye'); press('deadeye' as 'atk'); run(1.3); expect(lost(a)).toBeGreaterThan(0); expect(runStats().moves.deadeye.uses).toBe(1);
  });
  it('a minute of all of them with every kind of bullet, the enemies coming and going: nothing breaks', () => {
    overrideRandom(null); setHeroSw({ noCd: true, infMp: true }); const ks = [...KS, 'hover', 'roll', 'atk']; KS.forEach((k, i) => { save.bar[11 + i] = k; });
    for (let i = 0; i < 3600; i++) {
      if (i % 90 === 0) { const k = ks[(i / 90) % ks.length]; for (const q of ks) up(q); inp.held[k] = i % 300 < 250; press(k as 'atk'); } if (i % 200 === 0) foe(80 + (i * 37) % 700, 200 + (i % 60)).hp = 3000; if (i % 400 === 0) setAmmo(AMMO[(i / 400) % AMMO.length]); walk(i % 700 < 300 ? 1 : -1); tick(STEP);
      expect(Number.isFinite(hero().x + hero().y + hero().z)).toBe(true); expect(W.projs.length).toBeLessThan(20);
    }
    expect(Object.keys(runStats().moves)).toEqual(expect.arrayContaining([...KS])); for (const k of KS) expect(runStats().moves[k].dmg, k).toBeGreaterThan(0); expect(W.projs.some((p) => (p as WaveProj).t > 5)).toBe(false);
  });
});

describe('a boss that has stopped to talk (雷纳德\'s hand, 奥古斯丁\'s questions)', () => {
  /** On a first clear, standing with his hand out; a machine set down only now (or none). */
  function pausing(kind: string, k: string | null): Mon {
    fresh('clock'); const at = W.D.dungeons.findIndex((d) => d.boss === kind); game.dojo = null; Object.assign(save, { cleared: at }); game.dungeon = at; const b = boss(380, kind); b.hp = b.maxHp * 0.4; game.boss = b; run(0.1); expect(b.state).toBe('pause');
    b.struck = false; run(0.55); if (k) { save.bar[13] = k; setHeroLearn(k); Object.assign(hero(), { state: 'idle', move: null, mkey: null }); hero().cds[k] = 0; press(k as 'atk'); run(0.45); expect(machinesOut().length, k).toBeGreaterThan(0); } return b;
  }
  /** Outside the 修炼场 a skill has to be learned. */
  function setHeroLearn(k: string): void { W.D.skills[k].from = { start: true }; W.D.skills[k].lv = 1; }
  it('a machine set down in it that strikes him by itself does not count as the hero striking; the hero\'s own blow does', () => {
    for (const kind of ['reynard', 'augustine']) for (const k of ['turret', 'bees', 'ironGuard']) {
      const b = pausing(kind, k), hp = b.hp; hitTarget(hero(), b, { mult: 0.01, knock: 0, stun: 0, stop: 0 }, 300, 'atk1', 0); expect(b.struck, 'a hand that set out before he stopped').toBe(false); if (k === 'ironGuard') { setHeroLearn('kick'); W.D.skills.kick.hits![0].box = [0, 1, 1, 0, 1]; press('kick'); } /* it closes its arms as he strikes, here at nothing */ for (let i = 0; i < 80 && b.state === 'pause'; i++) tick(STEP);
      expect(runStats().moves[k]?.dmg ?? 0, `${kind} ${k}`).toBeGreaterThan(0); expect(b.hp).toBeLessThan(hp); expect(b.struck, `${kind} ${k}`).toBe(false);
      const c = pausing(kind, null); hitTarget(hero(), c, { mult: 0.01, knock: 0, stun: 0, stop: 0 }, 300, 'atk1', 99); expect(c.struck).toBe(true);
    }
  });
});
