// BACKLOG 300 (SPEC M10 刺客的套装和史诗, docs/CLASS.md 影舞者 专属装备): 鸦羽, 断链, 影之牙 and 无灯巷: each count and each pair of 匕首, one piece short, another branch, what they may not do; a whole row
// hauled over with their backs to him; of two 影印 the farther; three felled by 影杀 one after another.
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { epicEffect, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { behind, stares } from '../../src/logic/back';
import { chainNow } from '../../src/logic/chain';
import { hookNow, imprintHud, imprintNow, imprintsNow } from '../../src/logic/shade';
import { twinNow } from '../../src/logic/twinShade';
import { fangTick } from '../../src/logic/ravenGear';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { runStats } from '../../src/logic/stats';
import { setBranch } from '../../src/logic/branch';
import { statusInfo } from '../../src/logic/statusInfo';
import { TXT } from '../../src/logic/text';
import type { Hero, Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], S = DEFAULT_DATA.skills, ROW = DEFAULT_DATA.sets.ravenCoat.bonus['5']!.row!, FANG = DEFAULT_DATA.epics.shadowFang as unknown as { after: number; gap: number; hit: { mult: number } };
const COAT = E.filter((q) => q.set === 'ravenCoat').map((q) => q.name), CHAIN = E.filter((q) => q.set === 'brokenChain').map((q) => q.name);
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
const BAR = ['hookChain', 'linkChain', 'decoy', 'shadowKill', 'imprint', 'slipBehind', 'twinShade', 'jabs', 'knifeFan'];
function hall(names: string[] = [], branch: BranchId = 'raven'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(40); setHeroSw({ learnAll: true, infMp: true, noCd: false }); setBranch(branch);
  for (const n of names) { const id = E.findIndex((q) => q.name === n); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; }
  for (const e of posts()) e.remove = true; run(STEP); save.bar = [...BAR, ...Array(14 - BAR.length).fill(null)] as typeof save.bar; Object.assign(h(), { x: 400, y: 236, face: 1 }); game.god = true;
}
const HP = 1e7, lost = (m: Mon): number => HP - m.hp, gear = (n: string): number => runStats().gear[n]?.n ?? 0;
function foe(dx: number, face = -1, kind: MonKind = 'skeleton', hp = HP, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp, maxHp: hp, face, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m; }
function cast(k: string): void { until(free); h().cds[k] = 0; const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const use = (k: string): void => { cast(k); until(free); };
beforeEach(() => { overrideRandom(() => 0.99); });
afterEach(() => { overrideRandom(null); endDojo(); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('the pieces', () => {
  it('names, slots, affixes and words as CLASS.md\'s and STORY.md\'s tables have them; at the end of the list; the branch\'s own', () => {
    const mine = E.slice(498, 508); expect(mine.every((q) => q.branch === 'raven' && q.lv === 40)).toBe(true); expect([COAT.length, CHAIN.length, mine.length]).toEqual([5, 3, 10]);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 影舞者')[1].split('\n### ')[0], story = fs.readFileSync('docs/STORY.md', 'utf8').split('### 套装和史诗的效果（刺客）')[1], word: Record<string, (v: number) => string> = { agi: (v) => `敏捷 +${v}`, crit: (v) => `暴击率 +${v * 100}%` };
    for (const q of mine) { const row = doc.split('\n').filter((l) => l.startsWith(`| ${q.set ? DEFAULT_DATA.sets[q.set].name : q.name} |`)).at(-1)!; expect(row).toContain(q.name); expect(row, q.name).toContain(`| ${Object.entries(q.affix!).map(([k, v]) => word[k](v)).join('，')} |`); expect(row).toContain(`| ${q.desc} |`); }
    expect(E.find((q) => q.name === '断链的铁环戒')!.ring).toBe('cdr'); hall();
    expect([2, 3, 5].map((n) => setEffect('ravenCoat', n))).toEqual(['锁链钩冷却 -25%。', '背刺的伤害从 +55% 提到 +70%。', '锁链钩一次勾一整排。拽过来的敌人，背对着你。拽不动的，你落在它背后。']);
    expect([2, 3].map((n) => setEffect('brokenChain', n))).toEqual(['缚链分到的从 35% 提到 50%。', '影印能留两个，每次跳到远的那个。']); expect([epicEffect('shadowFang'), epicEffect('darkAlley')]).toEqual(['每次背刺，影子跟着再补一刀。', '影杀打倒一个，冷却立刻转好。它倒下的地方，留一个影印。']);
    const T = TXT.gear; for (const t of [...Object.values(T.sets.ravenCoat).flat(), ...Object.values(T.sets.brokenChain).flat(), ...T.epics.shadowFang, ...T.epics.darkAlley]) expect(story).toContain(t);
  });
  it('the skills say so: 影印 has the line of 断链 3 件, 缚链 that of 2 件', () => {
    hall([...COAT, ...CHAIN, '无灯巷']); expect(gearSkillLines('imprint').join()).toContain('影印能留两个'); expect(gearSkillLines('linkChain').join()).toContain('50%'); expect(gearSkillLines('hookChain').join()).toContain('一整排'); expect(gearSkillLines('shadowKill').join()).toContain('冷却立刻转好');
  });
});

describe('鸦羽', () => {
  it('2 件: 锁链钩 comes back sooner; one piece, or another branch: not', () => {
    hall(COAT.slice(0, 1)); const cd = skillCd('hookChain', 8); hall(COAT.slice(0, 2)); expect(skillCd('hookChain', 8)).toBeCloseTo(cd * 0.75); hall(COAT, 'venom'); expect(skillCd('hookChain', 8)).toBeCloseTo(cd);
  });
  it('3 件: a 背刺 deals 70 % more, not 55 (BACKLOG 307); from the front no more; wherever it is told; two pieces: 55', () => {
    const k = (names: string[]): number => { hall(names); const a = foe(30, 1), b = foe(30, 1); hitTarget(h(), a, { mult: 10, crit: true }, h().x, 'atk3'); const up = lost(a); b.face = -1; hitTarget(h(), b, { mult: 10, crit: true, fromBack: 0 }, h().x, 'atk3'); return up / lost(b); };
    const two = k(COAT.slice(0, 2)), three = k(COAT.slice(0, 3)); expect(three / two).toBeCloseTo(1.7 / 1.55, 2);
    expect(JSON.stringify(passiveInfo('raven', '背刺'))).toContain('70%'); expect(JSON.stringify(skillInfo('slipBehind'))).toContain('70%'); hall(COAT.slice(0, 2)); expect(JSON.stringify(skillInfo('slipBehind'))).toContain('55%');
  });
  it('5 件: a whole row over to him, all with their backs to him, staring 0.8 s; nobody struck twice, nobody off the row', () => {
    hall(COAT); const l = [70, 110, 150, 195].map((d) => foe(d)), off = foe(120); off.y += 40; cast('hookChain'); until(free);
    for (const m of l) { expect(lost(m)).toBeGreaterThan(0); expect(m.face).toBe(1); expect(behind(m, h())).toBe(true); expect(stares(m)).toBe(true); expect(m.x - h().x).toBeGreaterThan(15); expect(m.x - h().x).toBeLessThan(70); }
    expect(new Set(l.map(lost)).size).toBe(1); expect([lost(off), h().x]).toEqual([0, 400]); expect(gear('鸦羽（5 件）')).toBe(1); expect(l.map((m) => m.x)).toEqual([...l.map((m) => m.x)].sort((a, b) => a - b));
    expect(l[0].stare!.left).toBeLessThanOrEqual(ROW.stare); run(ROW.stare - 0.2); expect(stares(l[0])).toBe(true); run(0.4); expect(stares(l[0])).toBe(false);
    const at = lost(l[0]); hall(COAT.slice(0, 4)); const q = [70, 110].map((d) => foe(d)); use('hookChain'); expect(lost(q[0])).toBe(at); expect(lost(q[1])).toBe(0); expect(behind(q[0], h())).toBe(false);
  });
  it('5 件: his blow on them next is a 背刺', () => { hall(COAT); foe(90); foe(130); use('hookChain'); const n = runStats().branch.backHits; press('atk'); until(() => h().mkey === 'atk1'); until(free); expect(runStats().branch.backHits).toBeGreaterThanOrEqual(n + 2); });
  it('5 件, whoever will not be hauled: he comes down at its back, looking at it; the small ones come there too, their backs to him', () => {
    for (const kind of ['golem', 'boss'] as const) {
      hall(COAT); const big = foe(150, -1, kind, HP, 'hawk'), a = foe(80), b = foe(195); use('hookChain'); expect(h().x, kind).toBeGreaterThan(big.x); expect(behind(big, h()), kind).toBe(true); expect(h().face).toBe(-1);
      for (const m of [a, b]) { expect(lost(m)).toBeGreaterThan(0); expect(m.face).toBe(-1); expect(m.x).toBeLessThan(h().x); expect(behind(m, h())).toBe(true); } if (kind === 'golem') expect(stares(big)).toBe(true);
    }
  });
  it('5 件: at its back already he goes no farther than that; a wall behind it, or a shut door: in the room all the same, and it is its back', () => {
    hall(COAT); const m = foe(120, 1, 'boss', HP, 'hawk'); use('hookChain'); expect(h().x).toBeLessThan(m.x); /* (no blow turns a boss) */ expect(h().face).toBe(1); expect(behind(m, h())).toBe(true);
    for (const x of [DOOR_STOP - 4, DOOR_STOP + 6]) { hall(COAT); h().x = x - 130; const e = foe(130, -1, 'golem'); use('hookChain'); expect(lost(e)).toBeGreaterThan(0); expect(h().x).toBeLessThanOrEqual(DOOR_STOP); }
    hall(COAT); Object.assign(h(), { x: 150, face: -1 }); const w = foe(-132, 1, 'golem'); use('hookChain'); expect(h().x).toBeGreaterThan(0); expect(behind(w, h())).toBe(true);
  });
  it('5 件, the way held all the while: his next 普攻 goes back at whom he went past', () => { hall(COAT); const m = foe(140, -1, 'golem'); inp.ax = 1; inp.held.right = true; cast('hookChain'); until(() => typeof hookNow(h())?.gone === 'number'); press('atk'); until(() => h().mkey === 'atk1'); expect(h().face).toBe(Math.sign(m.x - h().x)); inp.ax = 0; inp.held.right = false; });
  it('5 件: nobody there, one of them falls to it, the big one falls while he is on his way: no fault, his hands free again', () => {
    hall(COAT); use('hookChain'); expect(gear('鸦羽（5 件）')).toBe(0); hall(COAT); const weak = foe(70, -1, 'skeleton', 1), next = foe(140); use('hookChain'); expect(weak.dead).toBe(true); expect(behind(next, h())).toBe(true);
    hall(COAT); const big = foe(150, -1, 'golem'), a = foe(80); const far = foe(195); cast('hookChain'); until(() => !!hookNow(h())?.m); const at = hookNow(h())!.at; until(() => h().mt >= at + 0.05); big.hp = 0; big.dead = true; until(free); for (const q of [a, far]) expect(behind(q, h())).toBe(true);
    for (const t of [0.02, 0.08, 0.1, 0.12, 0.135]) { hall(COAT); const g = foe(150, -1, 'golem'), l = [foe(80), foe(195)]; cast('hookChain'); until(() => !!hookNow(h())?.m); const t0 = hookNow(h())!.at; until(() => h().mt >= t0 + t || free()); g.hp = 0; g.dead = true; until(free); for (const q of l) expect(behind(q, h()), `${t}`).toBe(true); } // (review 300)
    hall(COAT); foe(90); foe(130); cast('hookChain'); until(() => !!hookNow(h())?.m); enterRoom(0); run(0.5); expect(hookNow(h())).toBeNull();
  });
  it('5 件, his reach grown, another key pressed all the while: he does not let go before they are over with him (review 300)', () => {
    for (const k of ['slipBehind', 'jabs', 'roll']) { hall(COAT); const l = [foe(80), foe(270)]; W.D.skills.hookChain.hook!.range *= 1.36; cast('hookChain'); let was = 0; for (let i = 0; i < 60 && h().mkey === 'hookChain'; i++) { press(k as Action); tick(STEP); was = Math.max(was, ...l.map((m) => (behind(m, h()) ? 1 : 0))); } for (const m of l) { expect(lost(m), k).toBeGreaterThan(0); expect(m.face, k).toBe(1); } expect(was).toBe(1); }
  });
  it('5 件: his hands are free as soon as two are over with him, as after one (review 300)', () => {
    const after = (l: number[]): number => { hall(COAT); l.forEach((d) => foe(d)); cast('hookChain'); let t = 0; for (let i = 0; i < 90 && h().mkey === 'hookChain'; i++) { t = h().mt; press('slipBehind'); tick(STEP); } return t; }; expect(after([80, 110])).toBeLessThan(after([80]) + 0.035);
  });
  it('5 件 in 影缚, the big one falls on his way: the small ones before him all the same (review 300)', () => {
    for (const t of [0.08, 0.12, 0.135]) { hall(COAT); h().x = 560; use('imprint'); h().x = 400; use('twinShade'); const g = foe(150, -1, 'golem'), l = [foe(80), foe(195)]; run(0.4); cast('hookChain'); until(() => !!hookNow(h())?.m); const t0 = hookNow(h())!.at; until(() => h().mt >= t0 + t || free()); g.hp = 0; g.dead = true; until(free); for (const q of l) expect(behind(q, h()), `${t}`).toBe(true); }
  });
  it('5 件 in 影缚, his shadow off on the 影印: between the two of them, their backs to him', () => {
    hall(COAT); h().x = 560; use('imprint'); h().x = 400; use('twinShade'); const l = [foe(90), foe(120)]; run(0.4); expect(twinNow()!.on).toBe('mark'); use('hookChain'); for (const m of l) { expect(m.x).toBeGreaterThan(430); expect(m.x).toBeLessThan(530); expect(m.face).toBe(1); }
  });
});

describe('断链', () => {
  it('2 件: half goes down the chain, and the skill says so; one piece: 35 %', () => {
    const share = (names: string[]): number => { hall(names); const a = foe(60), b = foe(110); use('linkChain'); expect(chainNow()!.on).toHaveLength(2); run(0.4); const a0 = lost(a), b0 = lost(b); hitTarget(h(), a, { mult: 20, crit: true }, h().x, 'atk1', 9e5); run(0.4); return (lost(b) - b0) / (lost(a) - a0); };
    expect(share(CHAIN.slice(0, 1))).toBeCloseTo(0.35, 2); expect(share(CHAIN.slice(0, 2))).toBeCloseTo(0.5, 2); expect(JSON.stringify(skillInfo('linkChain'))).toContain('50%');
  });
  const lay = (at: number[]): void => { for (const x of at) { h().x = x; use('imprint'); } };
  it('3 件: with one there he jumps to it and it stays, one where he was besides; of two always to the farther, and the place he leaves takes that one\'s', () => {
    hall(CHAIN); lay([300]); expect(imprintsNow()).toHaveLength(1); h().x = 500; use('imprint'); expect(h().x).toBe(300); expect(imprintsNow().map((q) => q.x)).toEqual([300, 500]);
    h().x = 420; expect(imprintNow()!.x).toBe(300); h().x = 380; expect(imprintNow()!.x).toBe(500); expect(imprintHud()!.mark!.x).toBe(500); use('imprint'); expect(h().x).toBe(500); expect(imprintsNow().map((q) => q.x)).toEqual([300, 380]); expect(runStats().branch.jumps).toBe(2); expect(gear('断链（3 件）')).toBe(1);
    use('imprint'); expect(h().x).toBe(300); expect(imprintsNow().map((q) => q.x)).toEqual([380, 500]); expect(statusInfo({ id: 'imprint' })).not.toBeNull();
  });
  it('two pieces: one, as ever; each goes when its own time is up; none in another room', () => {
    hall(CHAIN.slice(0, 2)); lay([300]); h().x = 500; use('imprint'); expect(imprintsNow().map((q) => q.x)).toEqual([500]);
    hall(CHAIN); lay([300]); run(5); h().x = 500; use('imprint'); run(5.2); expect(imprintsNow().map((q) => q.x)).toEqual([500]); run(5); expect(imprintNow()).toBeNull(); lay([300]); enterRoom(0); expect(imprintsNow()).toHaveLength(0);
  });
  it('the one he was about to jump to runs out as he sets off: he is there all the same', () => { hall(CHAIN); lay([300]); h().x = 500; run(9.6); until(() => imprintNow()!.left < 0.05); cast('imprint'); until(free); expect(h().x).toBe(300); expect(imprintsNow().map((q) => q.x)).toEqual([500]); });
  it('in 影缚 he changes places with his shadow, never more than two on the floor', () => { hall(CHAIN); lay([520]); h().x = 400; use('imprint'); use('twinShade'); foe(60); for (let i = 0; i < 6; i++) { use('imprint'); expect(imprintsNow().length).toBeLessThanOrEqual(2); expect(twinNow()).not.toBeNull(); } });
});

describe('影之牙', () => {
  const stab = (m: Mon): void => { hitTarget(h(), m, { mult: 1, light: true, stop: 0 }, m.x - m.face * 30, 'atk3'); };
  it('a moment after a 背刺 one more stab, 0.7, under its own name; from the front: none; no 背刺 itself and none after it', () => {
    hall(['影之牙']); const m = foe(30, 1); Object.assign(h(), { x: m.x - 30 }); stab(m); const own = lost(m), n = runStats().branch.backHits; run(FANG.after - 0.04); expect(lost(m)).toBe(own); run(0.08); const more = lost(m) - own; expect(more).toBeGreaterThan(0); run(2);
    expect(lost(m) - own).toBe(more); expect(runStats().branch.backHits).toBe(n); expect(runStats().gear['影之牙']).toEqual({ n: 1, dmg: more }); const p = foe(60, -1); hitTarget(h(), p, { mult: 0.7, light: true, fromBack: 0 }, h().x, 'atk3'); expect(more).toBe(lost(p)); // no crit, no 背刺
    const f = foe(40, -1); hitTarget(h(), f, { mult: 1, light: true }, h().x, 'atk3'); const front = lost(f); run(1); expect(lost(f)).toBe(front);
  });
  it('the same enemy every 0.3 s at most, each enemy for itself; it turns nobody round, holds no boss off', () => {
    hall(['影之牙']); const m = foe(60, 1), o = foe(90, 1); for (let i = 0; i < 12; i++) { m.face = o.face = 1; stab(m); stab(o); run(0.05); } run(0.5); expect(gear('影之牙')).toBe(4); expect([m.face, o.face]).toEqual([1, 1]);
    hall(['影之牙']); const b = foe(60, 1, 'boss', HP, 'hawk'); stab(b); go(b, 'walk'); run(FANG.after + 0.05); expect(gear('影之牙')).toBe(1); expect(b.state).not.toBe('flinch');
  });
  it('it never cuts short the stagger of the blow before it (review 300)', () => {
    const down = (names: string[]): number => { hall(names); const m = foe(60, 1); use('shadowKill'); expect(m.state).toBe('hurt'); let n = 0; while (m.state === 'hurt' && n++ < 200) tick(STEP); return n; }; expect(down(['影之牙'])).toBeGreaterThanOrEqual(down([]) - 1);
  });
  it('it counts as of the move the 背刺 was: a boss who has stopped to speak meanwhile is not struck for it (review 300)', () => {
    hall(['影之牙']); const b = foe(60, 1, 'boss', HP, 'reynard'); stab(b); go(b, 'pause'); Object.assign(b, { struck: false, st: 5, pc: h().cast }); h().cast += 5; game.atime += FANG.after; fangTick(h()); expect(gear('影之牙')).toBe(1); expect(b.struck).toBeFalsy();
  });
  it('his shadows\' 背刺 bring it on too, 影葬 a whole room of it; it fells one, or that one is gone already: no fault; another branch: none', () => {
    hall(['影之牙']); const l = [40, 60, 80].map((d) => foe(d, 1)); use('shadowKill'); run(0.5); expect(gear('影之牙')).toBe(3); expect(l.every((m) => lost(m) > 0)).toBe(true);
    const w = foe(50, 1); stab(w); w.hp = 1; run(0.3); expect(w.dead).toBe(true); const g = foe(50, 1); stab(g); g.remove = true; run(0.3); hall(['影之牙'], 'hunter'); stab(foe(40, 1)); run(0.5); expect(gear('影之牙')).toBe(0);
  });
});

describe('无灯巷', () => {
  it('影杀 fells one: back at once, an 影印 where it fell; three times running', () => {
    hall(['无灯巷']); for (let i = 0; i < 3; i++) { h().x = 400; const m = foe(60 + i * 30, 1, 'skeleton', 1); use('shadowKill'); expect(m.dead).toBe(true); expect(h().cds.shadowKill).toBe(0); expect(imprintsNow().map((q) => q.x)).toEqual([460 + i * 30]); } expect(gear('无灯巷')).toBe(3);
    use('imprint'); expect(h().x).toBe(520); run(2);
  });
  it('nobody felled, felled by something else, by other匕首: it cools down as ever, no 影印', () => {
    hall(['无灯巷']); foe(60, 1); use('shadowKill'); expect(h().cds.shadowKill).toBeGreaterThan(5); expect(imprintNow()).toBeNull(); const w = foe(30, -1, 'skeleton', 1); h().cds.shadowKill = 9; hitTarget(h(), w, { mult: 1 }, h().x, 'atk1'); expect(w.dead).toBe(true); expect(h().cds.shadowKill).toBe(9);
    hall(['影之牙']); foe(60, 1, 'skeleton', 1); use('shadowKill'); expect(h().cds.shadowKill).toBeGreaterThan(5); expect(imprintNow()).toBeNull();
  });
  it('three at once: one 影印, where the farthest fell; with 断链 3 件 beside the one he had; where he can stand', () => {
    hall(['无灯巷']); for (const d of [40, 90, 150]) foe(d, 1, 'skeleton', 1); use('shadowKill'); expect(imprintsNow().map((q) => q.x)).toEqual([550]); expect(gear('无灯巷')).toBe(1);
    hall(['无灯巷', ...CHAIN]); h().x = 300; use('imprint'); h().x = 400; foe(90, 1, 'skeleton', 1); use('shadowKill'); expect(imprintsNow().map((q) => q.x)).toEqual([300, 490]);
    hall(['无灯巷']); h().x = DOOR_STOP - 60; foe(90, 1, 'skeleton', 1); use('shadowKill'); expect(imprintNow()!.x).toBeLessThanOrEqual(DOOR_STOP);
  });
});

it('no weaker for what is the skill itself: the numbers in the data are SPEC\'s', () => {
  const spec = fs.readFileSync('SPEC.md', 'utf8'); for (const t of ['锁链钩冷却 ×0.75 ／ 背刺增伤 +55% → +70%', '缚链分到 35% → 50%', '影子跟着一刀 0.7']) expect(spec).toContain(t);
  expect([S.linkChain.chain!.share, FANG.hit.mult, FANG.gap]).toEqual([0.35, 0.7, 0.3]);
});
