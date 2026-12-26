// BACKLOG 224 (SPEC M8 残光（枪手）, docs/CLASS.md 残光): the 枪手's six: 余温, 压膛 (重炮手), 备件, 拧紧 (发条师), 满膛, 回马枪 (双枪客). Each does its
// own with it and nothing without; whose they are and when; their words; their hits are the 残光's, set nothing else off.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type AmmoId, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { boonFits, boonLines, boonPool, boons, drawOffer } from '../../src/logic/boons';
import { boonGn } from '../../src/logic/boonGun';
import { setHeat } from '../../src/logic/heat';
import { has } from '../../src/logic/afflict';
import { machinesOut } from '../../src/logic/machines';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { setAmmo } from '../../src/logic/ammo';
import { isExtra } from '../../src/logic/sets';
import { runStats } from '../../src/logic/stats';
import type { Mon } from '../../src/logic/types';

const WB = DEFAULT_DATA.well.boons as unknown as Record<string, Record<string, number>>, S = DEFAULT_DATA.skills, NAME = (id: string): string => DEFAULT_DATA.well.boons[id].name;
const OWN: Record<string, string[]> = { cannon: ['embers', 'backfire'], clock: ['spareParts', 'tighten'], pistol: ['topUp', 'partingShot'] };
const h = () => W.hero!, all = (): boolean => true;
const steps = (s: number, each?: () => void): void => { for (let i = 0; i < Math.round(s / STEP); i++) { tick(STEP); each?.(); } };
function fresh(b: BranchId, on: string[] = []): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 40, cleared: 9 }); Object.assign(game, { god: false, freeSkills: false }); Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null, held: {} });
  fixSeed(224); startDojo('town', true); setBranch(b); setHeroLv(40); setHeroSw({ learnAll: true }); W.ents = []; W.projs = []; boons.dojo = [...on]; boons.tally = {}; tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); boons.dojo = []; endDojo(); Object.assign(inp, { ax: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });
function foe(dx: number, dy = 0): Mon { const m = makeMon('skeleton', h().x + dx, h().y + dy); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 1e9, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0 }); W.ents.push(m); return m; }
const cast = (k: SkillKey): void => { h().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k); steps(0.7); };
const t = (id: string): { n: number; dmg: number } => boons.tally[id] ?? { n: 0, dmg: 0 }, lost = (m: Mon): number => m.maxHp - m.hp, dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0;
const swapTo = (id: AmmoId): void => { press('ammo'); for (let i = 0; i < 40 && !swapOpen(); i++) tick(STEP); expect(pickWeapon(id)).toBe(true); };

describe('whose, when, what they say', () => {
  it('two for each branch, for nobody else; 余温 with 排热冲击 learned, 拧紧 with 齐射, 满膛 with 换弹', () => {
    for (const b of ['cannon', 'clock', 'pistol', 'blood', 'rune', 'saint', null] as const) expect(boonPool([], b, all).filter((id) => Object.values(OWN).flat().includes(id)), `${b}`).toEqual(b ? OWN[b] ?? [] : []);
    for (const [id, b, k] of [['embers', 'cannon', 'vent'], ['tighten', 'clock', 'rally'], ['topUp', 'pistol', 'ammo']] as const) { expect(boonFits(id, b, (q) => q !== k), id).toBe(false); expect(boonFits(id, b, (q) => q === k), id).toBe(true); }
    for (const id of ['backfire', 'spareParts', 'partingShot']) expect(DEFAULT_DATA.well.boons[id].need, id).toBeUndefined();
  });
  it('the 剑士 is offered the same three with the same seed as before they came', () => {
    for (const b of ['blood', 'rune', 'saint'] as const) for (let s = 1; s < 30; s++) for (const d of [1, 2, 3, 4]) { const now = drawOffer(s, d, [], b, all); const keep = W.D.well.boons; W.D.well.boons = Object.fromEntries(Object.entries(keep).filter(([id]) => !Object.values(OWN).flat().includes(id))) as typeof keep; expect(drawOffer(s, d, [], b, all)).toEqual(now); W.D.well.boons = keep; }
  });
  it('their words are STORY.md\'s', () => {
    const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('- 六团专属：')[1], FILL: Record<string, Record<string, string>> = { embers: { '{秒}': '3', '{倍率}': '45' }, backfire: { '{倍率}': '600' }, spareParts: { '{留}': '8', '{秒}': '1' }, tighten: { '{百分比}': '80', '{秒}': '2' }, topUp: { '{次数}': '6', '{倍率}': '60' }, partingShot: { '{个数}': '3', '{倍率}': '80' } };
    for (const [b, ids] of Object.entries(OWN)) for (const id of ids) { const r = doc.split('\n').find((l) => l.startsWith(`| ${NAME(id)} |`))!.split('|').map((c) => c.trim()); expect(r[2]).toBe(DEFAULT_DATA.branches[b as BranchId].name); expect(boonLines(id).join(' / ')).toBe(r[3].replace(/\{.*?\}/g, (m) => FILL[id][m])); }
  });
});

describe('重炮手', () => {
  it('余温: where 排热冲击 went the floor burns 3 s, whoever stands in it is on fire, the burn counted as its own; without it, not', () => {
    for (const on of [true, false]) {
      fresh('cannon', on ? ['embers'] : []); setHeat(80); cast('vent'); expect(boonGn.embers).toHaveLength(on ? 1 : 0); const m = foe(40), out = foe(300); steps(1); expect(has(m, 'burn')).toBe(on); expect(has(out, 'burn')).toBe(false);
      steps(3); expect(boonGn.embers).toHaveLength(0); if (on) { expect(t('embers').n).toBe(1); expect(t('embers').dmg).toBe(lost(m)); expect(lost(m)).toBeGreaterThan(0); expect(runStats().gear[NAME('embers')]).toBeUndefined(); } else expect(lost(m)).toBe(0);
    }
    fresh('cannon', ['embers']); cast('vent'); game.dojo = null; enterRoom(0); expect(boonGn.embers).toHaveLength(0);
  });
  it('压膛: the moment the heat locks, a blast of 90 px, 6, that throws them off; once a lock; without it, not', () => {
    for (const on of [true, false]) { fresh('cannon', on ? ['backfire'] : []); const back = foe(-70), out = foe(-130); back.km = 1; setHeat(99); const x = back.x; cast('bigShot'); expect(lost(back) > 0).toBe(on); expect(back.x < x).toBe(on); expect(lost(out)).toBe(0); expect(t('backfire')).toEqual({ n: on ? 1 : 0, dmg: lost(back) }); }
    expect(isExtra(NAME('backfire'))).toBe(true); expect(WB.backfire).toMatchObject({ r: 90, mult: 6, knock: 160 });
  });
});

describe('发条师', () => {
  it('备件: a machine whose spring ran out leaves a cog; walked up to, every machine skill is 1 s sooner, no other; too late, gone', () => {
    for (const on of [true, false]) {
      fresh('clock', on ? ['spareParts'] : []); cast('turret'); machinesOut()[0].left = STEP; tick(STEP); expect(boonGn.cogs).toHaveLength(on ? 1 : 0); if (!on) continue;
      h().x = 100; steps(0.6); expect(boonGn.cogs).toHaveLength(1); Object.assign(h().cds, { turret: 5, bees: 0.8, kick: 2.5, rally: 4 }); h().x = boonGn.cogs[0].x + 20; tick(STEP); expect(boonGn.cogs).toHaveLength(0); expect(h().cds.turret).toBeCloseTo(4, 1); expect(h().cds.bees).toBe(0); expect(h().cds.kick).toBeCloseTo(2.5, 1); expect(h().cds.rally).toBeCloseTo(4, 1); expect(t('spareParts').n).toBe(1);
    }
    fresh('clock', ['spareParts']); cast('turret'); machinesOut()[0].left = STEP; tick(STEP); h().x = 60; steps(WB.spareParts.life - 0.3); expect(boonGn.cogs).toHaveLength(1); steps(0.4); expect(boonGn.cogs).toHaveLength(0); expect(t('spareParts').n).toBe(0);
  });
  it('备件: a 发条兵 that went off leaves one too, in 超载 as well; what 超载 puts together again does not', () => {
    fresh('clock', ['spareParts']); foe(200); press('windup'); steps(1.6); expect(dmg('windup')).toBeGreaterThan(0); expect(boonGn.cogs).toHaveLength(1);
    fresh('clock', ['spareParts']); cast('turret'); press('windup'); steps(0.3); h().x = 700; press('overload'); steps(0.6); expect(boonGn.cogs).toHaveLength(1);
  });
  it('拧紧: a machine rolled past fires a 齐射 round at once at 0.8 of its strength, counted as its own, breaking nothing; without it, not', () => {
    const R = S.rally.rally!, big = (): void => { W.D.skills.rally.rally!.turret.mult *= 10; } /* the rounding not to show */, roll = (on: boolean): Mon => { fresh('clock', on ? ['tighten'] : []); big(); cast('turret'); const q = machinesOut()[0], m = foe(75); /* (one has to be by, BACKLOG 245) */ Object.assign(q, { left: 3, x: h().x + 20, y: h().y }); press('roll'); steps(1); expect(q.loose).toBe(1); return m; };
    const m = roll(true); expect(t('tighten').n).toBe(1); expect(lost(m)).toBe(t('tighten').dmg); expect(dmg('turret')).toBe(0); const one = lost(m) / R.turret.n; expect(lost(roll(false))).toBe(0);
    fresh('clock'); big(); cast('turret'); const n = foe(200); press('rally'); steps(1.2); const shots = lost(n) / (R.turret.n - 1 + (R.first.mult ?? R.turret.mult) / R.turret.mult); expect(one / shots).toBeGreaterThan(0.7); expect(one / shots).toBeLessThan(0.95); expect(isExtra(NAME('tighten'))).toBe(true);
    fresh('clock', ['tighten']); cast('turret'); const q = machinesOut()[0], b = makeMon('boss', h().x + 200, h().y, 'hawk'); W.ents.push(b); go(b, 'wind'); Object.assign(b, { hp: 1e9, maxHp: 1e9, inv: 0, mv: Object.keys(W.D.bosses.hawk.attacks)[0], st: -9 }); Object.assign(q, { left: 3, x: h().x + 20, y: h().y }); press('roll'); steps(0.8); expect(t('tighten').dmg).toBeGreaterThan(0); expect(b.state).toBe('wind');
  });
});

describe('双枪客', () => {
  it('满膛: the six bullets after a 换弹 have a small one each, 0.4, plain; the seventh none; without it, none', () => {
    for (const on of [true, false]) {
      fresh('pistol', on ? ['topUp'] : []); const m = foe(150); inp.held.atk = true; steps(0.3); expect(t('topUp').n).toBe(0); inp.held.atk = false; steps(0.5); swapTo('glue'); inp.held.atk = true; steps(2.4); inp.held.atk = false; steps(0.5);
      expect(t('topUp').n).toBe(on ? WB.topUp.every : 0); expect(boonGn.pair).toBe(0); if (on) { expect(t('topUp').dmg).toBeGreaterThan(0); expect(dmg(NAME('topUp'))).toBe(t('topUp').dmg); expect(lost(m)).toBeGreaterThan(t('topUp').dmg * 2); }
    }
  });
  it('回马枪: a 后跳 fires three ahead, of the kind loaded; a 前滚翻 none; without it, none', () => {
    for (const a of ['fire', 'pierce', 'burst'] as const) { fresh('pistol', ['partingShot']); setAmmo(a); const m = foe(80), n = foe(a === 'burst' ? 100 : 130); let hits = 0, hp = m.hp; press('back'); steps(0.7, () => { if (m.hp < hp) hits++; hp = m.hp; }); expect(hits, a).toBeGreaterThanOrEqual(3); expect(t('partingShot').n).toBe(1); expect(has(m, 'burn')).toBe(a === 'fire'); expect(lost(n) > 0).toBe(a !== 'fire'); expect(t('partingShot').dmg).toBeGreaterThan(0); }
    fresh('pistol', ['partingShot']); const m = foe(80); press('roll'); steps(0.7); expect(lost(m)).toBe(0); fresh('pistol'); const n = foe(80); press('back'); steps(0.7); expect(lost(n)).toBe(0);
  });
  it('neither is a bullet of his own hand: they set off no more of each other', () => { fresh('pistol', ['topUp', 'partingShot']); foe(100); swapTo('glue'); press('back'); steps(0.6); expect(t('partingShot').n).toBe(1); expect(t('topUp').n).toBe(0); expect(boonGn.pair).toBe(6); });
});
