// BACKLOG 275: small things about how a 魔法师 plays. The 精灵 change sides one after another; 替身 picks the 石魔像 that would come down on somebody; a 大飞弹
// pushes a boss less far; the light of 灰烬 5 件 stops once for each enemy; the treads of 星灵 on one enemy are one number, three at a time.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { addNum } from '../../src/logic/fx';
import { mergedFrom } from '../../src/logic/numMerge';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { partner } from '../../src/logic/bond';
import { spiritsOut } from '../../src/logic/spirits';
import { placeNew } from '../../src/logic/skillbar';
import { setBot } from '../../src/logic/bot';
import { magePick } from '../../src/logic/mageBot';
import type { Mon } from '../../src/logic/types';

const h = () => W.hero!, steps = (n: number, each?: () => void): void => { for (let i = 0; i < n; i++) { each?.(); tick(STEP); } };
function fresh(b: BranchId): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {}; fixSeed(275); startDojo('town', true); expect(setClass('mage')).toBe('mage'); setBranch(b); W.ents = []; W.nums = []; W.projs = [];
  setHeroLv(40); setHeroSw({ learnAll: true }); tick(STEP); Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => overrideRandom(() => 0.5));
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); inp.pad = null; W.D = clone(DEFAULT_DATA); });
function mon(dx: number, kind: 'skeleton' | 'boss' = 'skeleton'): Mon { const m = makeMon(kind, h().x + dx, h().y, kind === 'boss' ? 'hawk' : undefined); m.inv = 0; go(m, 'idle'); Object.assign(m, { cd: 99, hp: 1e9, maxHp: 1e9 }); W.ents.push(m); return m; }
function call(...ks: SkillKey[]): void { for (const k of ks) { h().cds[k] = 0; h().mp = h().maxMp; press(k); steps(50); } }

describe('精灵 change sides', () => {
  it('one after another, `apart` s between them, all over in the end', () => {
    fresh('summon'); const P = W.D.moves.mage.spirits, m = mon(60), hold = (): void => { Object.assign(m, { x: 460, state: 'idle', cd: 99 }); }; call('iceWolf', 'salamander', 'iceWolf', 'salamander'); const all = [...spiritsOut()]; expect(all.length).toBe(4);
    const strike = (): void => { hitTarget(h(), m, { mult: 0.01, knock: 0 }, h().x, 'atk1', ++h().cast); }; for (let i = 0; i < 4; i++) { strike(); steps(30, hold); } for (const q of all) expect(q.x).toBeGreaterThan(m.x);
    for (const q of all) q.next = 99; h().x = 540; h().face = -1; strike(); const off = new Map<object, number>(), x0 = all.map((q) => q.x); steps(1, hold);
    for (let i = 0; i < 60; i++) { all.forEach((q, j) => { q.next = 99; if (!off.has(q) && q.x < x0[j] - 3) off.set(q, i); }); steps(1, hold); if (i % 30 === 0) strike(); }
    const t = all.map((q) => off.get(q)!); expect(t[2] - t[0], t.join(' ')).toBeGreaterThanOrEqual(4); expect(t[3] - t[1]).toBeGreaterThanOrEqual(8); /* two of a kind (as quick as one another), one of the other between them: 2 × `apart`, a little less where one had farther to turn */ expect((Math.max(...t) - Math.min(...t)) * STEP).toBeLessThan(P.apart * P.turns); expect(new Set(t).size).toBe(4); steps(60, () => { hold(); all.forEach((q) => { q.next = 99; }); }); for (const q of all) expect(q.x).toBeLessThan(m.x);
  });
});

describe('替身 and the 石魔像', () => {
  const set = (foe: number | null): void => { fresh('summon'); call('stoneGolem', 'iceWolf'); if (foe !== null) mon(foe); const [g, w] = ['golem', 'wolf'].map((k) => spiritsOut().find((q) => q.M.kind === k)!); Object.assign(g, { x: 460, y: 222 }); Object.assign(w, { x: 520, y: 222 }); };
  it('somebody where he stands: the 石魔像 before one farther off, and it comes down on them; nobody there: the farthest', () => {
    set(30); expect(partner(h())!.M.kind).toBe('golem'); const m = W.ents.find((e) => e.kind === 'skeleton')!, hp = m.hp; press('trade'); steps(30); expect(h().x).toBeGreaterThan(445); expect(hp - m.hp).toBeGreaterThan(0); expect(spiritsOut().find((q) => q.M.kind === 'golem')!.x).toBeCloseTo(400, 0);
    set(null); expect(partner(h())!.M.kind).toBe('wolf'); set(200); expect(partner(h())!.M.kind).toBe('wolf');
  });
  it('one so near that he would hardly have moved does not go first', () => { set(30); const g = spiritsOut().find((q) => q.M.kind === 'golem')!; g.x = 400 + W.D.skills.trade.trade!.off - 1; expect(partner(h())!.M.kind).toBe('wolf'); g.x += 2; expect(partner(h())!.M.kind).toBe('golem'); });
  it('the bots use it for that: a boss at him who is not on the way to it', () => {
    fresh('summon'); call('stoneGolem'); const g = spiritsOut()[0], b = mon(-14, 'boss'); Object.assign(g, { x: 490, y: 222 }); b.brkCd = 99; /* (nearly breakable again, it would keep the 替身 for that) */ placeNew('trade'); for (const k in h().cds) h().cds[k] = k === 'trade' ? 0 : 99; h().face = 1; expect(magePick(h())).toBe('trade'); b.x = 200; expect(magePick(h())).not.toBe('trade');
    b.x = 386; const hp = b.hp; setBot(true, 'walk'); press('trade'); steps(24); setBot(false); expect(hp - b.hp).toBeGreaterThan(0);
  });
  it('one behind him is not picked while there is one ahead', () => { set(30); spiritsOut().find((q) => q.M.kind === 'golem')!.x = 340; expect(partner(h())!.M.kind).toBe('wolf'); });
});

it('a 大飞弹 sets a boss back `nudge.big` of its push, a heavy skill all of it', () => {
  fresh('element'); const m = mon(80, 'boss'), M = W.D.bosses.hawk, kb = (key: string): number => { m.kb = 0; m.state = 'idle'; hitTarget(h(), m, { mult: 0.01, heavy: true }, h().x, key, ++h().cast); return m.kb; };
  expect(kb('atk3')).toBeCloseTo(M.pushHeavy * W.D.moves.mage.nudge.big); expect(kb('gust')).toBeCloseTo(M.pushHeavy);
});

it('灰烬 5 件: the first strike of the light on each enemy stops for a moment, the others do not', () => {
  fresh('element'); W.D.equipment.flatMap((q, i) => (q.set === 'ash' ? [i] : [])).slice(0, 5).forEach((i) => { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[i].slot] = save.bag.length - 1; }); tick(STEP); h().cds.ray = 0;
  const m = mon(80); let stops = 0, was = 0, hits = 0, hp = m.hp; press('ray'); steps(100, () => { Object.assign(m, { x: 480, y: 222, vx: 0, state: 'idle' }); if (game.freeze > was) stops++; was = game.freeze; if (m.hp < hp) hits++; hp = m.hp; });
  expect(hits).toBeGreaterThanOrEqual(3); expect(stops).toBeGreaterThanOrEqual(1); expect(stops).toBeLessThanOrEqual(2); // (the finisher's own)
});

it('hits of one source within its own `gap` are one number, `most` of them at most; others keep to view.json', () => {
  fresh('summon'); const m = mon(60), K = W.D.skills.resonate.unleash!.stag!, own = { gap: K.tread.every + W.D.view.mergeGap, most: K.tread.sum }, hit = (o: typeof own | null, src: string): void => { mergedFrom(src, () => addNum(m, 100, 'dmg'), o); game.atime += K.tread.every; };
  W.nums = []; for (let i = 0; i < 4; i++) hit(own, 'a'); expect(W.nums.map((n) => [n.v, n.n])).toEqual([['300', 3], ['100', 1]]); W.nums = []; for (let i = 0; i < 2; i++) hit(null, 'b'); expect(W.nums).toHaveLength(2);
});
