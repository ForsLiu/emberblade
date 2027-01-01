// BACKLOG 328 (SPEC M11 11., docs/CLASS.md 骑士的通用史诗剑盾): 星雹, 滚雷, 回力盾 and 缺口 are the 剑士's four with their own names, looks and, for 滚雷, another action (重锤 coming down); the eight 通用
// 残光 hang on the 骑士's moves; 百星井 opens, and every piece a 骑士 can find in chapter one and 巡井 does something for them and says so in their own words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { extraHit } from '../../src/logic/extraHit';
import { fixSeed, makeRng, overrideRandom } from '../../src/logic/rng';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { boonFx } from '../../src/logic/boonHits';
import { boonMv } from '../../src/logic/boonMoves';
import { boonLines, boonPool, boons, drawOffer } from '../../src/logic/boons';
import { typeOf } from '../../src/logic/damage';
import { epicsNow } from '../../src/logic/epics';
import { giftNow, giftStore } from '../../src/logic/gift';
import { nightOn } from '../../src/logic/night';
import { setShape } from '../../src/logic/shapes';
import { boxNow, setBox, sinsOn } from '../../src/logic/sins';
import { thunderFlawNow } from '../../src/logic/thunderFlaw';
import { epicRun } from '../../src/logic/pity';
import { pickPiece } from '../../src/logic/loot';
import { epicName, epicNow, epicSpec, isExtra, ownPiece } from '../../src/logic/sets';
import { seamsNow } from '../../src/logic/shieldSets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import { wellLock, wellOpen } from '../../src/logic/well';
import { boonPick } from '../../src/logic/wellBot';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], ARMS = E.filter((q) => q.cls === 'knight' && q.tier === 4 && !q.branch), PAIR = { 星雹: '流星雨', 滚雷: '雷鸣', 回力盾: '回旋', 缺口: '破绽' } as Record<string, string>;
const STORY = fs.readFileSync('docs/STORY.md', 'utf8'), h = () => W.hero!;
function fresh(blade: string | null, cls = 'knight', branch: BranchId | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; boons.dojo = [];
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(328); startDojo('town', true); if (cls !== 'swordsman') setClass(cls); setBranch(branch); W.ents = []; W.nums = []; W.projs = []; setHeroLv(40); setHeroSw({ learnAll: true });
  if (blade) wear(blade); tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
function wear(name: string): void { const id = E.findIndex((q) => q.name === name); save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[E[id].slot] = save.bag.length - 1; }
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); boons.dojo = []; Object.assign(inp, { ax: 0, buf: null, pad: null }); for (const k in inp.held) inp.held[k] = false; });
function mon(dx: number, kind: 'skeleton' | 'boss' = 'skeleton', dy = 0): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); Object.assign(m, { cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0 }); W.ents.push(m); return m;
}
const steps = (s: number, each?: () => void): void => { for (let i = 0; i < s / STEP; i++) { tick(STEP); each?.(); } };
const hold = (m: Mon): (() => void) => { const x = m.x; return () => { Object.assign(m, { x, vx: 0, cd: 99 }); if (m.state !== 'wind') m.state = 'idle'; }; };
const by = (name: string): number => runStats().moves[name]?.dmg ?? 0;
const winds = (b: Mon): void => { go(b, 'wind'); b.mv = 'thrust'; b.brkCd = 0; };

describe('the four 史诗 剑盾', () => {
  it('level, affix and words as CLASS.md\'s table; the same effect and level as the 剑士\'s; after the plain ones', () => {
    expect(E.slice(559, 563)).toEqual(ARMS); expect(ARMS.map((q) => q.name)).toEqual(Object.keys(PAIR));
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 骑士的通用史诗剑盾（M11）')[1].split('\n### ')[0], says: Record<string, (v: number) => string> = { agi: (v) => `敏捷 +${v}`, str: (v) => `力量 +${v}`, crit: (v) => `暴击率 +${v * 100}%`, aspd: (v) => `攻击速度 +${v * 100}%`, critDmg: (v) => `暴击伤害 +${v * 100}%` };
    for (const q of ARMS) { const row = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!, s = E.find((o) => o.name === PAIR[q.name])!; expect(row).toContain(`| Lv${q.lv} | ${s.name}、`); expect(row).toContain(`| ${q.desc} |`); expect(row).toContain(`| ${Object.entries(q.affix!).map(([k, v]) => says[k](v as number)).join('，')} |`); expect([q.fx, q.lv]).toEqual([s.fx, s.lv]); }
  });
  it('the effect\'s words are STORY.md\'s, each class its own; what it hits with is counted under its name, 物理 damage', () => {
    const doc = STORY.split('### 套装和史诗的效果（骑士）')[1].split('\n### ')[0];
    for (const q of ARMS) {
      fresh(q.name); expect(epicNow()).toBe(q.fx); expect(epicName(q.fx!)).toBe(q.name); expect(isExtra(q.name)).toBe(true); expect(typeOf(q.name)).toBe('phys');
      const cell = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!.split('|')[2].trim().split(' / ').join('').replace('{个数}', '5').replace('{百分比}', '30'); expect(epicEffect(q.fx!)).toBe(cell);
      for (const cls of ['swordsman', 'gunner', 'mage', 'assassin']) { const own = E.find((o) => o.cls === cls && o.fx === q.fx)!; fresh(own.name, cls); expect(epicName(q.fx!)).toBe(own.name); if (q.fx !== 'flaw') expect(epicEffect(q.fx!)).not.toBe(cell); }
    }
    fresh('滚雷'); expect(gearSkillLines('maul')[0]).toMatch(/^「滚雷」：重锤砸下去时/); expect(epicSpec('thunder')).toMatchObject({ skills: ['maul'], mult: 4.5 });
    for (const [n, cls, k] of [['雷鸣', 'swordsman', 'draw'], ['惊雷', 'gunner', 'grenade'], ['晴雷', 'mage', 'starcall'], ['旱雷', 'assassin', 'knifeFan']] as const) { fresh(n, cls); expect(epicSpec('thunder')!.skills).toEqual([k]); expect(gearSkillLines('maul')).toEqual([]); }
  });
  it('dropped for the 骑士 only, and due like anyone\'s: the 保底 counts', () => {
    const r = makeRng(9); overrideRandom(null); for (const [lv, n] of [[20, '星雹'], [25, '滚雷'], [30, '回力盾'], [35, '缺口']] as const) for (let i = 0; i < 20; i++) expect(E[pickPiece(E, [lv], [0, 0, 0, 0, 1], r, undefined, null, { cls: 'knight', up: 0, top: 40 })].name).toBe(n);
    for (const cls of ['swordsman', 'gunner', 'mage', 'assassin']) for (let i = 0; i < 100; i++) expect(E[pickPiece(E, [20, 35], [0, 0, 0, 0, 1], r, undefined, null, { cls, up: 0, top: 40 })].cls).toBe(cls);
    expect(epicRun(E, [20], null, undefined, 'knight')).toBe(true);
  });
  it('星雹: five stones in front as a skill ends, under its own name; 普攻, 举盾, 换形 and 巡夜者\'s light bring none; without it none', () => {
    fresh('星雹'); const m = mon(120), pin = hold(m); press('bash'); steps(1.4, pin); expect(epicsNow().ends).toBe(1); expect(by('星雹')).toBeGreaterThan(0); expect(by('流星雨') + by('礼花') + by('星尘') + by('星钉')).toBe(0);
    fresh('星雹'); press('atk'); steps(1); expect(epicsNow().ends).toBe(0); inp.held.guard = true; press('guard'); steps(0.4); inp.held.guard = false; steps(0.4); expect(epicsNow().ends).toBe(0);
    fresh('星雹', 'knight', 'dragon'); inp.ax = 1; press('shape'); steps(0.8); inp.ax = 0; steps(0.3); expect(epicsNow().ends).toBe(0);
    fresh('星雹'); for (const q of E) if (q.set === 'nightwatch') wear(q.name); tick(STEP); mon(120); press('maul'); steps(0.75); press('maul'); let lit = 0; steps(1, () => { lit = Math.max(lit, seamsNow().length); }); expect(lit).toBe(1); expect(epicsNow().ends).toBe(1);
    fresh(null); press('bash'); steps(1); expect(epicsNow().ends).toBe(0);
  });
  it.each(['maul', 'swath', 'sunder', 'chains', 'dragonBreath', 'dragonRush'] as const)('every other skill of his ends once: %s', (k) => { fresh('星雹'); mon(60); press(k); steps(1.9); expect(epicsNow().ends).toBe(1); });
  it('祈祷, 复苏 and 审判之锤 end once, as he lets go, however long he held them, and struck out of them too; a hundred times and never another; 化身 counts', () => {
    for (const k of ['pray', 'revive', 'lightHammer'] as const) for (const s of [0.05, 0.7, 1.7]) { fresh('星雹', 'knight', 'paladin'); h().hp = 5e5; inp.held[k] = true; press(k); steps(s); expect(epicsNow().ends, `${k} ${s} held`).toBe(k === 'lightHammer' && s > 1.2 ? 1 : 0); inp.held[k] = false; steps(0.8); expect(epicsNow().ends, `${k} ${s}`).toBe(1); }
    fresh('星雹', 'knight', 'paladin'); const m = mon(40); inp.held.pray = true; press('pray'); steps(0.4); hitTarget(m, h(), { mult: 1, knock: 20, stun: 0.3 }, m.x); steps(0.5); inp.held.pray = false; steps(0.5); expect(epicsNow().ends).toBe(1);
    for (const k of ['pray', 'revive'] as const) { fresh('星雹', 'knight', 'paladin'); for (let i = 1; i <= 100; i++) { h().cds[k] = 0; h().mp = 1e5; inp.held[k] = true; press(k); steps(0.15 + (i % 5) * 0.1); inp.held[k] = false; steps(0.3); expect(epicsNow().ends, k).toBe(i); } }
    fresh('星雹', 'knight', 'judge'); setBox(100); press('avatar'); steps(0.8); expect([nightOn(), epicsNow().ends]).toEqual([true, 1]); const c = h().cast; h().cds.guard = 0; press('guard'); steps(0.8); expect(h().cast).toBeGreaterThan(c); inp.held.atk = true; steps(1); inp.held.atk = false; steps(0.5); expect(epicsNow().ends).toBe(1); // 开匣 and his great blade: no skill of the bar
  });
  it('the 龙技 are his in every shape of hers, whoever does them: once each, 盾形\'s breath let go of or struck off too', () => {
    for (const id of ['free', 'ward', 'drill'] as const) for (const k of ['dragonBreath', 'dragonRush'] as const) { fresh('星雹', 'knight', 'dragon'); mon(60); setShape(id); steps(0.3); expect(epicsNow().ends, id).toBe(0); inp.held[k] = true; press(k); steps(0.6); inp.held[k] = false; steps(2); expect(epicsNow().ends, `${id} ${k}`).toBe(1); }
    fresh('星雹', 'knight', 'dragon'); const m = mon(-40); setShape('ward'); steps(0.3); inp.held.dragonBreath = true; press('dragonBreath'); steps(0.4); expect(h().state).toBe('charge'); hitTarget(m, h(), { mult: 1, knock: 20, stun: 0.3 }, m.x); steps(0.1); expect(h().state).toBe('hurt'); steps(1); inp.held.dragonBreath = false; steps(0.5); expect(epicsNow().ends).toBe(1);
  });
  it('滚雷: a bolt where 重锤 comes down, once the floor has split, on the nearest of those it reached; their next hit launches, a boss\'s is a 重击; not with 巡夜者\'s light', () => {
    fresh('滚雷'); const a = mon(36), c = mon(-52), far = mon(150), pins = [a, c, far].map(hold), x0 = h().x; press('maul'); const at: number[] = []; steps(0.75, () => { pins.forEach((f) => f()); if (thunderFlawNow().bolts.length && !at.length) at.push(h().mt); }); const [b0] = thunderFlawNow().bolts; expect(thunderFlawNow().bolts).toHaveLength(1); expect(at[0]).toBeGreaterThan(0.5); expect(at[0]).toBeLessThan(0.65); expect(b0.x).toBeCloseTo(x0, 0); expect(thunderFlawNow().marks.map((q) => q.m)).toEqual([a]); expect(by('滚雷')).toBeGreaterThan(0);
    steps(0.4, pins[0]); c.remove = far.remove = true; Object.assign(a, { z: 0, vz: 0, state: 'idle', x: h().x + 36, lm: 1, juggle: 0 }); press('atk'); let up = 0; steps(0.8, () => { up = Math.max(up, a.z); }); expect(up).toBeGreaterThan(20); expect(thunderFlawNow().marks).toHaveLength(0);
    for (const [dx, dy] of [[50, 20], [30, 24]] as const) { fresh('滚雷'); const m = mon(-dx, 'skeleton', -dy), y = m.y, pin = hold(m); press('maul'); steps(0.75, () => { pin(); m.y = y; }); expect([m.hp, thunderFlawNow().marks.length], `${dx} ${dy}`).toEqual([m.maxHp, 0]); } // in the corner of the box about it, out of the round it strikes
    fresh('滚雷'); const x = h().x; press('maul'); steps(0.7); expect(thunderFlawNow().bolts).toHaveLength(1); expect(thunderFlawNow().bolts[0].x).toBeCloseTo(x, 0); expect(thunderFlawNow().marks).toHaveLength(0);
    fresh('滚雷'); const boss = mon(40, 'boss'), pin = hold(boss); press('maul'); steps(1.1, pin); expect(thunderFlawNow().marks).toHaveLength(1); h().x = boss.x - 36; winds(boss); press('atk'); let broke = false; steps(0.5, () => { broke ||= boss.state === 'interrupted'; }); expect(broke).toBe(true);
    fresh('滚雷'); for (const q of E) if (q.set === 'nightwatch') wear(q.name); tick(STEP); press('maul'); steps(0.75); press('maul'); steps(0.6); expect(thunderFlawNow().bolts).toHaveLength(1);
    fresh('滚雷'); press('bash'); steps(1); expect(thunderFlawNow().bolts).toHaveLength(0); fresh(null); press('maul'); steps(1); expect(thunderFlawNow().bolts).toHaveLength(0);
  });
  it('回力盾 goes round three times; 缺口: 普攻 weaker, an interrupt brings the 重创 with the print of a rim, and the ring', () => {
    fresh('回力盾'); const m = mon(30), pin = hold(m); press('bash'); steps(0.7, pin); expect(epicsNow().orbit).toHaveLength(1); steps(1.8, hold(m)); expect(by('回力盾')).toBeGreaterThan(0); expect(epicsNow().orbit).toHaveLength(0);
    const cut = (k: number): number => { fresh('缺口'); (W.D.epics.flaw as { atk: number }).atk = k; const q = mon(30); press('atk'); steps(0.5, hold(q)); return q.maxHp - q.hp; }; expect(cut(0.7) / cut(1)).toBeCloseTo(0.7, 1);
    fresh('缺口'); const boss = mon(40, 'boss'), side = mon(110); winds(boss); hitTarget(h(), boss, { mult: 1, heavy: true }, h().x, 'bash'); expect(thunderFlawNow().flaws).toBe(1); expect(W.parts.find((p) => p.t === 'gash')).toMatchObject({ rim: true }); expect(by('缺口')).toBeGreaterThan(0); expect(side.maxHp - side.hp).toBeGreaterThan(0);
  });
  it('跟出来的伤害: no 还礼 goes out with it, no 罪状, nothing for the box', () => {
    for (const q of ARMS) { fresh(q.name, 'knight', 'judge'); const m = mon(40); giftStore(3, true); const v = giftNow()!.v, box = boxNow()!.v; extraHit(m, { mult: 1 }, h().x, q.name); expect([giftNow()!.v, sinsOn(m), boxNow()!.v], q.name).toEqual([v, sinsOn(mon(300)), box]); }
  });
});

describe('the eight 通用 残光', () => {
  it('追光: a 盾砸 that lands sends one; 直劈, 反削 and a miss none', () => {
    const lights = (dx: number | null): number => { fresh(null); boons.dojo = ['chaseLight']; const m = dx === null ? null : mon(dx), pin = m ? hold(m) : undefined; inp.held.atk = true; let n = 0, was = 0; steps(1.4, () => { pin?.(); const l = boonFx.lights.length; if (l > was) n += l - was; was = l; if (h().mkey === 'atk3') inp.held.atk = false; }); return n; };
    expect([lights(30), lights(null)]).toEqual([1, 0]);
  });
  it('重落: once a jump; heavier after a 坠盾', () => {
    const land = (dive: boolean): [number, number] => { fresh(null); boons.dojo = ['heavyLand']; boons.tally = {}; const m = mon(30), o = mon(-40, 'skeleton', 6), pins = [hold(m), hold(o)]; press('jump'); steps(0.2); if (dive) press('atk'); steps(1.2, () => pins.forEach((f) => f())); return [boons.tally.heavyLand?.n ?? 0, by('重落')]; };
    const plain = land(false), dive = land(true); expect([plain[0], dive[0]]).toEqual([1, 1]); expect(plain[1]).toBeGreaterThan(0); expect(dive[1] / plain[1]).toBeCloseTo(DEFAULT_DATA.well.boons.heavyLand.air as number, 1);
  });
  it('连冲: a 冲锋 twice more, each so much of it, and back the other way', () => {
    fresh(null); boons.dojo = ['dashChain']; h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); const mults = new Map<number, number>(), faces: number[] = [];
    steps(2, () => { if (h().mkey === 'dash') { if (!mults.has(h().cast)) { mults.set(h().cast, h().move!.hits![0].mult!); faces.push(h().face); } if (h().mt > 0.34 && boonMv.chain < 2) { inp.pad = { x: -1, y: 0, run: false }; press('atk'); } } }); inp.pad = null;
    const d = DEFAULT_DATA.moves.knight.dash.hits![0].mult!, k = DEFAULT_DATA.well.boons.dashChain.mult as number; expect([...mults.values()].map((v) => Math.round(v * 100) / 100)).toEqual([d, d * k, d * k].map((v) => Math.round(v * 100) / 100)); expect(faces).toEqual([1, -1, -1]);
  });
  it('all eight go off and hurt on a 骑士\'s own actions; not taken, none does', () => {
    const DO: Record<string, () => void> = {
      starTail: () => { mon(10); press('back'); steps(1); }, chaseLight: () => { const pin = hold(mon(30)); inp.held.atk = true; steps(1.4, pin); inp.held.atk = false; steps(0.4); },
      burst: () => { const m = mon(30); m.hp = 1; mon(50, 'skeleton', 10); press('atk'); steps(0.8); }, heavyLand: () => { mon(20); press('jump'); steps(1.2); },
      riposte: () => { const m = mon(60); inp.held.guard = true; press('guard'); steps(0.03); hitTarget(m, h(), { mult: 1, knock: 0 } as never, m.x); steps(2, hold(m)); inp.held.guard = false; },
      shatter: () => { const b = mon(40, 'boss'); winds(b); hitTarget(h(), b, { mult: 1, heavy: true }, h().x, 'bash'); }, dashChain: () => { mon(140); h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); steps(1, () => { if (h().mkey === 'dash' && h().mt > 0.34) press('atk'); }); inp.pad = null; },
      beads: () => { const pin = hold(mon(30)); game.combo = 29; game.comboT = 5; press('swath'); steps(1, pin); },
    };
    expect(Object.keys(DO).sort()).toEqual(boonPool([], null, () => true).sort());
    for (const [id, act] of Object.entries(DO)) for (const on of [true, false]) { fresh(null); boons.dojo = on ? [id] : []; boons.tally = {}; act(); const t = boons.tally[id]; expect(!!t?.n, `${id} ${on}`).toBe(on); if (on && !['shatter', 'dashChain'].includes(id)) expect(t.dmg, id).toBeGreaterThan(0); }
  });
  it('the words are STORY.md\'s where the move has another name; 回锋 from the first, three to take on every floor, none another branch\'s; the bot picks one', () => {
    fresh(null); const doc = STORY.split('### 残光（骑士）')[1].split('\n### ')[0]; expect(Object.keys(TXT.well.boonFxByCls.knight)).toEqual(['chaseLight', 'heavyLand', 'riposte', 'dashChain']);
    for (const [id, words] of Object.entries(TXT.well.boonFxByCls.knight)) { expect(doc, id).toContain(words.join(' / ')); for (const l of boonLines(id)) expect(l).not.toMatch(/[{}]|\b0%|剑|重劈/); }
    endDojo(); Object.assign(save, newSave('knight'), { started: true, lv: 20 }); expect(boonPool([])).toContain('riposte'); fresh(null);
    for (const b of ['paladin', 'judge', 'dragon'] as const) { const all = boonPool([], b, () => true); expect(all).toHaveLength(8); // (their own two: BACKLOG 341)
      for (let s = 1; s < 30; s++) { let got: string[] = []; for (let d = 1; d <= 4; d++) { const o = drawOffer(s, d, got, b, () => true); expect(o).toHaveLength(Math.min(3, all.length - got.length)); expect(o).toContain(boonPick(o, b, W.D)); got = [...got, o[0]]; } } }
  });
});

describe('百星井 opens, and nothing in it is another class\'s', () => {
  it('巡井 with a master, as anyone', () => { fresh(null); endDojo(); Object.assign(save, newSave('knight'), { started: true, cleared: 5, finished: true, lv: 20 }); expect(wellOpen('rogue')).toBe(false); save.branch = 'judge'; expect([wellOpen('rogue'), wellLock('rogue')]).toEqual([true, null]); });
  it('every piece a 骑士 can find in chapter one and 巡井: its set or 史诗 works through a move of theirs, and no word names one of another class\'s', () => {
    fresh(null); const mine = new Set(Object.values(DEFAULT_DATA.skills).filter((s) => s.cls === 'knight').map((s) => s.name)), theirs = [...Object.values(DEFAULT_DATA.skills).filter((s) => s.cls && s.cls !== 'knight' && !mine.has(s.name)).map((s) => s.name), '重劈', '空中斩', '冲刺斩', '滑铲', '跃射', '大飞弹', '坠地', '杖扫', '突袭', '坠刺', '拧刀', '枪', '斩', '杖', '匕首'];
    let sets = 0, fx = 0;
    for (const q of E) {
      if (q.branch || !ownPiece(q, null, 'knight')) continue;
      const words = gearInfo(q).lines.map((l) => l.text).join() + (q.fx ? epicEffect(q.fx) : ''); for (const w of theirs) expect(words, `${q.name} ${w}`).not.toContain(w);
      if (q.set) { sets++; const s = W.D.sets[q.set].byCls!.knight; expect(s.move === 'dash' || W.D.skills[s.skill!].cls === 'knight').toBe(true); for (const c of [2, 3, 5]) expect(setEffect(q.set, c)).not.toBe(''); }
      if (q.fx) { fx++; expect(epicSpec(q.fx)!.skills?.every((k) => W.D.skills[k].cls === 'knight') ?? true).toBe(true); }
    }
    expect([sets, fx]).toEqual([20, 4]);
  });
});
