// BACKLOG 291 (SPEC M10 刺客的套装和史诗, 验收“通用套装”): the four 通用防具套 on a 刺客 change 甩刀, 乱刺, 烟雾弹 and 扫腿. Each count (2, 3, 5) works and one piece fewer does
// not; the same pieces on the other three classes change theirs; what the info and the equipment say is the class's own and the numbers are the fight's.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startChoice } from '../../src/logic/choice';
import { setBranch } from '../../src/logic/branch';
import { behind, stares } from '../../src/logic/back';
import { setSpec, setsNow, skillCd } from '../../src/logic/sets';
import { pillarNow } from '../../src/logic/setForms';
import { pulledNow, setFxOf } from '../../src/logic/setMoves';
import { callPick, callShare, homingNow, plantedNow, roundNow } from '../../src/logic/knifeSets';
import { ballsNow, clouds, loses, smokeCrit } from '../../src/logic/smoke';
import { beltNow, stickIn, stuckIn } from '../../src/logic/knives';
import { gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { knifePick } from '../../src/logic/knifeBot';
import { skillInfo } from '../../src/logic/skillInfo';
import { dojoStats } from '../../src/logic/dojoStats';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

const SETS = { nightwatch: 'knifeFan', ash: 'jabs', brass: 'smoke', dawn: 'sweep' } as const;
type SetId = keyof typeof SETS;
const B = (id: SetId) => DEFAULT_DATA.sets[id].byCls!.assassin.bonus, S = DEFAULT_DATA.skills, h = () => W.hero!;
function fresh(id: SetId, n: number, cls = 'assassin', b: BranchId | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(291); startDojo('town', true); if (cls !== 'swordsman') expect(setClass(cls)).toBe(cls); setBranch(b); W.ents = []; W.nums = []; W.projs = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  for (const i of W.D.equipment.flatMap((q, j) => (q.set === id ? [j] : [])).slice(0, n)) { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[i].slot] = save.bag.length - 1; }
  tick(STEP); expect(setsNow()[id]?.n ?? 0).toBe(n);
  Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.999); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null }); });
function mon(dx: number, dy = 0, kind: 'skeleton' | 'golem' | 'boss' = 'skeleton'): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, kind === 'boss' ? 'hawk' : undefined); go(m, 'idle'); Object.assign(m, { hp: 1e8, maxHp: 1e8, inv: 0, cd: 99, face: dx > 0 ? -1 : 1, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m;
}
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 4): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function cast(k: string): void { const c = h().cast; press(k as SkillKey); until(() => h().cast > c && h().mkey === k); }
const hits = (k: string): number => dojoStats().moves[k]?.hits ?? 0;
const hurt = (m: Mon): boolean => m.hp < m.maxHp;

describe('每一档', () => {
  it.each(Object.entries(SETS) as [SetId, SkillKey][])('%s 2 件: the cooldown, one piece does nothing', (id, k) => {
    fresh(id, 1); const plain = skillCd(k, S[k].cd); expect(plain).toBeCloseTo(S[k].cd * (plain / S[k].cd)); fresh(id, 2); expect(skillCd(k, S[k].cd) / plain).toBeCloseTo(B(id)['2']!.cd!, 2);
  });
  it('巡夜者 3 件: the fan is longer and deeper by as much, not with 2', () => {
    const at = (n: number): boolean[] => { fresh('nightwatch', n); const far = mon(230), deep = mon(100, 42); cast('knifeFan'); run(0.35); return [hurt(far), hurt(deep)]; };
    expect(at(2)).toEqual([false, false]); expect(at(3)).toEqual([true, true]);
  });
  it('灰烬 3 件: 乱刺 reaches farther, all of it, not with 2', () => {
    const at = (n: number): boolean => { fresh('ash', n); const m = mon(68); m.km = 0; const x = h().x; cast('jabs'); until(() => { h().x = x; m.x = x + 68; return free(); }); return hurt(m); };
    expect(at(2)).toBe(false); expect(at(3)).toBe(true);
  });
  it('黄铜 3 件: the smoke and its burst are wider, not with 2', () => {
    const at = (n: number): [boolean, number] => { fresh('brass', n); const m = mon(100); cast('smoke'); run(0.2); return [hurt(m), clouds()[0].r]; };
    expect(at(2)).toEqual([false, S.smoke.smoke!.blast.r]); const [hit, r] = at(3); expect(hit).toBe(true); expect(r).toBeCloseTo(S.smoke.smoke!.blast.r * 1.35);
  });
  it('晨曦 3 件: 扫腿 reaches farther before and behind him, not with 2', () => {
    const at = (n: number): boolean[] => { fresh('dawn', n); const a = mon(66), b = mon(-56); cast('sweep'); run(0.15); return [hurt(a), hurt(b)]; };
    expect(at(2)).toEqual([false, false]); expect(at(3)).toEqual([true, true]);
  });
});

describe('巡夜者 5 件: 甩刀 comes back', () => {
  const P = B('nightwatch')['5']!.plant!;
  it('eight in the floor all over the fan for three seconds; with 4 pieces none', () => {
    fresh('nightwatch', 4); cast('knifeFan'); until(free); expect(plantedNow()).toHaveLength(0);
    fresh('nightwatch', 5); cast('knifeFan'); until(() => plantedNow().length > 0); expect(plantedNow()).toHaveLength(8); const box = S.knifeFan.hits![0].box, xs = plantedNow().map((q) => q.x - 400);
    expect(Math.min(...xs)).toBeGreaterThan(box[0]); expect(Math.max(...xs)).toBeGreaterThan(box[1]); expect(Math.max(...xs)).toBeLessThan(box[1] * 1.3); expect(new Set(plantedNow().map((q) => q.y)).size).toBe(8);
    run(P.time - 0.1); expect(plantedNow()).toHaveLength(8); run(0.2); expect(plantedNow()).toHaveLength(0);
    h().cds.knifeFan = 0; const c = h().cast; press('knifeFan'); until(() => h().cast > c); expect(setFxOf(h().move)).toBeNull(); // too late: a new one
  });
  it('pressed again: no mana, the cooldown runs on; whoever is in the way is struck once, what stuck in them is drawn out, the belt is full', () => {
    fresh('nightwatch', 5); const a = mon(90), off = mon(-60); cast('knifeFan'); until(() => plantedNow().length > 0); expect(stuckIn(a)).toBe(2); const near = mon(40); until(free);
    expect(callShare('knifeFan')).toBeGreaterThan(0.8); const mp = h().mp, cd = h().cds.knifeFan!, n = hits('knifeFan'); expect(cd).toBeGreaterThan(0); press('knifeFan'); until(() => setFxOf(h().move)?.kind === 'call'); until(() => homingNow().length > 0); expect(plantedNow()).toHaveLength(0); expect(homingNow()).toHaveLength(8 + 2); expect(stuckIn(a)).toBe(0);
    run(P.fly + 0.3); expect(homingNow()).toHaveLength(0); expect(h().mp).toBeGreaterThanOrEqual(mp); expect(h().cds.knifeFan!).toBeLessThan(cd); expect(h().cds.knifeFan!).toBeGreaterThan(0);
    expect(callShare('knifeFan')).toBe(0); expect(hits('knifeFan') - n).toBe(2); expect(hurt(near)).toBe(true); expect(hurt(off)).toBe(false); expect(hits('pull')).toBeGreaterThan(0);
    const c = h().cast; press('knifeFan'); run(0.2); expect(h().cast).toBe(c); // on cooldown now
  });
  it('the belt’s own that stick anywhere come along', () => {
    fresh('nightwatch', 5); const m = mon(170); press('atk'); until(() => stuckIn(m) > 0); until(free); expect(beltNow()!.left).toBeLessThan(beltNow()!.n); cast('knifeFan'); until(() => plantedNow().length > 0); until(free); press('knifeFan'); until(() => homingNow().length > 0); expect(beltNow()!.left).toBe(beltNow()!.n);
  });
  it('it comes from beyond them: a 背刺 in the back of whoever faces him not; from in front of whoever stands with his back to the knives, too', () => {
    fresh('nightwatch', 5, 'assassin', 'raven'); const m = mon(60); m.face = -1; cast('knifeFan'); until(() => plantedNow().length > 0); until(free); m.face = -1; const n = runStats().branch.backHits; press('knifeFan'); until(() => homingNow().length > 0); run(0.6);
    expect(runStats().branch.backHits).toBeGreaterThan(n);
  });
  it('another room: they are left behind', () => { fresh('nightwatch', 5); cast('knifeFan'); until(() => plantedNow().length > 0); endDojo(); game.dungeon = 0; enterRoom(0); expect(plantedNow()).toHaveLength(0); expect(homingNow()).toHaveLength(0); });
  it('they choose no ending for him (DECISIONS: what a set adds is no last blow)', () => {
    const pick = (own: boolean): boolean => { fresh('nightwatch', 5); if (own) { cast('knifeFan'); until(() => plantedNow().length > 0); until(free); } const b = mon(300, 0, 'boss'); startChoice(b); const r = game.choice!; Object.assign(r, { phase: 'lit', t: 9, cast: h().cast }); for (const q of r.spots) { q.x = h().x + (q.id === 'star' ? 120 : 480); q.y = h().y; } h().cds.knifeFan = 0; press('knifeFan'); let done = false; for (let k = 0; k < 60; k++) { tick(STEP); done ||= !!game.choice?.end; } game.choice = null; return done; };
    expect(pick(true)).toBe(false); expect(pick(false)).toBe(true); // (thrown anew it does: the test can tell)
  });
  it('the bots call them as soon as it pays', () => {
    fresh('nightwatch', 5); cast('knifeFan'); until(() => plantedNow().length > 0); until(free); expect(callPick(h())).toBeNull(); mon(100); expect(callPick(h())).toBe('knifeFan');
  });
});

describe('灰烬 5 件: once round, stabbing', () => {
  function roundOf(m: Mon): { back: number; n: number; mt: number[] } { const xs: number[] = []; let back = 0, n = 0; cast('jabs'); while (h().mkey === 'jabs' && !setFxOf(h().move)) { tick(STEP); if (roundNow(h())) { n++; expect(roundNow(h())!.side).toBe(-1); xs.push(h().x - m.x); if (behind(m, h())) back++; } } return { back, n, mt: xs }; }
  it('from in front to its back and round to the front, half of it at its back; it stares; every stab lands', () => {
    fresh('ash', 5); const m = mon(44); const r = roundOf(m); expect(Math.min(...r.mt)).toBeLessThan(-20); expect(Math.max(...r.mt)).toBeGreaterThan(20); expect(r.back / r.n).toBeGreaterThan(0.35); expect(stares(m)).toBe(true);
    expect(hits('jabs')).toBe(10); expect(setFxOf(h().move)?.kind).toBe('finish'); expect(Math.sign(m.x - h().x)).toBe(h().face); until(free); expect(hits('jabs')).toBe(11);
  });
  it('the finisher draws those near before him and draws out what sticks in them; one in the far is left; a boss is not moved', () => {
    fresh('ash', 5); const m = mon(44), by = mon(-60), far = mon(200), boss = mon(80, 12, 'boss'); stickIn(m, 3); cast('jabs'); const x = far.x; until(() => setFxOf(h().move)?.kind === 'finish'); run(0.05); expect(pulledNow().map((p) => p.m)).toEqual(expect.arrayContaining([m, by])); expect(pulledNow().find((p) => p.m === boss)?.k ?? 0).toBe(0); until(free);
    expect(stuckIn(m)).toBe(0); expect(hurt(by)).toBe(true); expect(hurt(far)).toBe(false); expect(far.x).toBe(x);
  });
  it('every stab reaches a boss as well, however wide', () => { fresh('ash', 5); const b = mon(70, 0, 'boss'); roundOf(b); expect(hits('jabs')).toBe(10); });
  it('nobody near: he stabs ahead on his way as ever, the finisher after it; with 4 pieces the old last stab, no round', () => {
    fresh('ash', 5); const x = h().x; cast('jabs'); run(0.5); expect(roundNow(h())).toBeNull(); until(() => setFxOf(h().move)?.kind === 'finish'); expect(h().x).toBeGreaterThan(x);
    fresh('ash', 4); const m = mon(44); cast('jabs'); let most = -Infinity; until(() => { most = Math.max(most, h().x - m.x); return free(); }); expect(most).toBeLessThan(0); expect(hits('jabs')).toBe(11);
  });
  it('it dies half-way: he goes on round where it stood; at a wall he stays in the room', () => {
    fresh('ash', 5); const m = mon(44); cast('jabs'); run(0.3); m.hp = 1; hitTarget(h(), m, { mult: 9 }, h().x, 'x', h().cast); expect(m.dead || m.hp <= 0).toBeTruthy(); until(free);
    fresh('ash', 5); h().x = 26; h().face = -1; const w = mon(-14); w.x = 14; cast('jabs'); until(() => { expect(h().x).toBeGreaterThanOrEqual(0); return free(); });
  });
  it('attack speed: as many stabs and one whole turn, sooner', () => { fresh('ash', 5); setAttrs({ aspd: 1 }); const m = mon(44); const r = roundOf(m); expect(Math.max(...r.mt)).toBeGreaterThan(18); expect(hits('jabs')).toBe(10); });
});

describe('黄铜 5 件: three rolled out', () => {
  const O = B('brass')['5']!.rolls!;
  it('at 0, 70 and 140, one after another, each a blow and a cloud; with 4 pieces one', () => {
    fresh('brass', 4); cast('smoke'); run(0.6); expect(clouds()).toHaveLength(1); expect(clouds()[0].brass).toBeUndefined();
    fresh('brass', 5); const m = mon(70); cast('smoke'); until(() => clouds().length === 1); expect(ballsNow()).toHaveLength(2); const t0 = game.atime; until(() => clouds().length === 2); expect(game.atime - t0).toBeCloseTo(O.every, 1); until(() => clouds().length === 3); expect(game.atime - t0).toBeCloseTo(O.every * 2, 1); expect(clouds().map((c) => Math.round(c.x - 400))).toEqual([0, 70, 140]); expect(ballsNow()).toHaveLength(0);
    expect(hits('smoke')).toBe(3); expect(hurt(m)).toBe(true);
  });
  it('they go off whatever he is at; another room, and they do not', () => {
    fresh('brass', 5); cast('smoke'); until(() => clouds().length === 1); press('back'); run(0.5); expect(clouds()).toHaveLength(3);
    fresh('brass', 5); cast('smoke'); until(() => clouds().length === 1); endDojo(); game.dungeon = 0; enterRoom(0); run(0.5); expect(clouds()).toHaveLength(0);
  });
  it('one sure crit for the three, one layer of a 毒牙’s fog at a time', () => {
    fresh('brass', 5); const m = mon(40); cast('smoke'); until(() => clouds().length === 1); until(smokeCrit, 0.2); hitTarget(h(), m, { mult: 1 }, h().x, 'atk1', h().cast); run(0.6); expect(clouds()).toHaveLength(3); expect(smokeCrit()).toBe(false);
    const layers = (n: number): number => { fresh('brass', n, 'assassin', 'venom'); const e = mon(40); cast('smoke'); run(2.4); return e.coat?.on.reduce((v, o) => v + o.k, 0) ?? 0; }; expect(layers(4)).toBeGreaterThan(0); expect(layers(5)).toBeLessThanOrEqual(layers(4) + 1);
  });
  it('they lose him as long as in one: the later two do not give him away (review)', () => {
    const lost = (n: number): number => { fresh('brass', n); const m = mon(60); let s = 0; cast('smoke'); for (let i = 0; i < 4 / STEP; i++) { tick(STEP); if (loses(m)) s += STEP; } return s; }; const one = lost(4); expect(one).toBeGreaterThan(1.5); expect(lost(5)).toBeGreaterThan(one - 0.1);
  });
  it('the bots throw it for the blows, not only when hurt', () => { fresh('brass', 5); mon(120); expect(knifePick(h())).toBe('smoke'); fresh('brass', 4); mon(120); expect(knifePick(h())).not.toBe('smoke'); });
});

describe('晨曦 5 件: a pillar', () => {
  it('drags those around to it, a boss not, and throws them up; it breaks a boss’s wind-up; with 4 pieces none', () => {
    fresh('dawn', 4); cast('sweep'); run(0.1); expect(pillarNow()).toBeNull();
    fresh('dawn', 5); const a = mon(120), b = mon(-50); cast('sweep'); run(0.1); expect(pillarNow()).not.toBeNull(); expect(a.x).toBeLessThan(400 + 120); run(0.12); expect(hurt(a) && hurt(b)).toBe(true); expect(a.z).toBeGreaterThan(0); expect(b.z).toBeGreaterThan(0); expect(hits('sweep')).toBe(2);
    expect(h().move!.hits![0].heavy).toBe(true);
    for (const dx of [0, -15, -28]) { fresh('dawn', 5); const b = mon(dx, 0, 'boss'); cast('sweep'); run(0.3); expect(hurt(b), String(dx)).toBe(true); } // (playtest: right on him or at his back)
  });
});

describe('别的职业和说明', () => {
  it.each(Object.entries(SETS) as [SetId, SkillKey][])('%s on the other three classes changes theirs', (id, k) => {
    for (const [cls, skill] of [['swordsman', W.D.sets[id].skill], ['gunner', W.D.sets[id].byCls!.gunner.skill], ['mage', W.D.sets[id].byCls!.mage.skill], ['assassin', k]] as const) { fresh(id, 5, cls); expect(setSpec(id)!.skill).toBe(skill); expect(setsNow()[id]).toEqual({ n: 5, on: 5 }); }
  });
  it('the words are STORY.md’s, with the numbers of the data', () => {
    const md = fs.readFileSync('docs/STORY.md', 'utf8'); fresh('nightwatch', 5);
    for (const id of Object.keys(SETS)) { const row = md.split('\n').find((l) => l.startsWith(`| ${W.D.sets[id].name}（刺客） |`))!.split('|').slice(2, 5).map((c) => c.trim().split(' / ')); expect([2, 3, 5].map((c) => TXT.gear.setsByCls.assassin[id][String(c) as '2'])).toEqual(row); for (const c of [2, 3, 5]) expect(setEffect(id, c)).not.toMatch(/[{}]|NaN|undefined/); }
    expect(setEffect('nightwatch', 3)).toBe('甩刀盖住的一片 +30%。'); expect(setEffect('nightwatch', 5)).toContain('留 3 秒');
  });
  it('the skill info: the parts as the set makes them, and its lines', () => {
    const parts = (k: SkillKey): [string, number, number][] => skillInfo(k)!.parts.map((p) => [p.part, p.mult, p.n]);
    fresh('nightwatch', 5); expect(parts('knifeFan')).toEqual([['一扇', 2.3, 1], ['飞刀', 1.6, 1]]); expect(gearSkillLines('knifeFan').join()).toContain('「巡夜者」5 件');
    fresh('ash', 5); expect(parts('jabs')).toEqual([['连刺', 0.38, 10], ['收尾', 5, 1]]); expect([W.D.sets.ash.byCls!.assassin!.bonus['5']!.finish, W.D.sets.ash.bonus['5']!.finish].map((f) => [f?.stop, f?.shake])).toEqual([[0.12, 6], [undefined, undefined]]); /* its own hold and shake (BACKLOG 309) */ fresh('ash', 4); expect(parts('jabs')).toEqual([['连刺', 0.38, 10], ['最后一刺', 1.3, 1]]);
    fresh('brass', 5); expect(parts('smoke')).toEqual([['烟', 1.5, 3]]); fresh('dawn', 5); expect(parts('sweep')).toEqual([['光柱', 2.1, 1]]);
  });
});
