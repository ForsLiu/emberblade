// BACKLOG 257 (SPEC M9 11., docs/CLASS.md 魔法师的通用史诗法杖): 星尘, 晴雷, 行星 and 哑钟 are the 剑士's four with their own names, looks and, for
// 晴雷, another action (引星 landing); the eight 通用 残光 hang on the 魔法师's moves; 百星井 opens, and every piece a 魔法师 can find
// in chapter one and 巡井 does something for them and says so in their own words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type Equip, type SkillKey } from '../../src/logic/data';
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
import { crystalNow } from '../../src/logic/crystal';
import { typeOf } from '../../src/logic/damage';
import { epicsNow } from '../../src/logic/epics';
import { booksNow } from '../../src/logic/ledger';
import { thunderFlawNow } from '../../src/logic/thunderFlaw';
import { epicRun } from '../../src/logic/pity';
import { pickPiece } from '../../src/logic/loot';
import { epicName, epicNow, epicSpec, isExtra, ownPiece } from '../../src/logic/sets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import { wellLock, wellOpen } from '../../src/logic/well';
import { boonPick } from '../../src/logic/wellBot';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], RODS = E.filter((q) => q.cls === 'mage' && q.tier === 4 && !q.branch), PAIR = { 星尘: '流星雨', 晴雷: '雷鸣', 行星: '回旋', 哑钟: '破绽' } as Record<string, string>;
const STORY = fs.readFileSync('docs/STORY.md', 'utf8'), h = () => W.hero!;
function fresh(rod: string | null, cls = 'mage', branch: BranchId | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; boons.dojo = [];
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(257); startDojo('town', true); if (cls !== 'swordsman') setClass(cls); setBranch(branch); W.ents = []; W.nums = []; W.projs = []; setHeroLv(40); setHeroSw({ learnAll: true });
  if (rod) wear(rod); tick(STEP);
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

describe('the four 史诗 法杖', () => {
  it('level, affix and words as CLASS.md\'s table; the same effect and level as the 剑士\'s; at the end of the list', () => {
    expect(E.slice(429, 433)).toEqual(RODS); expect(RODS.map((q) => q.name)).toEqual(Object.keys(PAIR));
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 魔法师的通用史诗法杖（M9）')[1].split('\n### ')[0], says: Record<string, (v: number) => string> = { int: (v) => `智力 +${v}`, crit: (v) => `暴击率 +${v * 100}%`, cspd: (v) => `施放速度 +${v * 100}%`, critDmg: (v) => `暴击伤害 +${v * 100}%` };
    for (const q of RODS) { const row = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!, s = E.find((o) => o.name === PAIR[q.name])!; expect(row).toContain(`| Lv${q.lv} | ${s.name}、`); expect(row).toContain(`| ${q.desc} |`); expect(row).toContain(`| ${Object.entries(q.affix!).map(([k, v]) => says[k](v as number)).join('，')} |`); expect([q.fx, q.lv]).toEqual([s.fx, s.lv]); }
  });
  it('the effect\'s words are STORY.md\'s, each class its own; what it hits with is counted under the staff\'s name, 魔法 damage', () => {
    const doc = STORY.split('### 套装和史诗的效果（魔法师）')[1].split('\n### ')[0];
    for (const q of RODS) {
      fresh(q.name); expect(epicNow()).toBe(q.fx); expect(epicName(q.fx!)).toBe(q.name); expect(isExtra(q.name)).toBe(true); expect(typeOf(q.name)).toBe('mag');
      const cell = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!.split('|')[2].trim().split(' / ').join('').replace('{个数}', '5').replace('{百分比}', '30'); expect(epicEffect(q.fx!)).toBe(cell);
      for (const cls of ['swordsman', 'gunner']) { const own = E.find((o) => o.cls === cls && o.fx === q.fx)!; fresh(own.name, cls); expect(epicName(q.fx!)).toBe(own.name); if (q.fx !== 'flaw') expect(epicEffect(q.fx!)).not.toBe(cell); }
    }
    fresh('晴雷'); expect(gearSkillLines('starcall')[0]).toMatch(/^「晴雷」：引星砸下来时/); expect(epicSpec('thunder')).toMatchObject({ skills: ['starcall'], mult: 4.5 });
    fresh('雷鸣', 'swordsman'); expect(epicSpec('thunder')!.skills).toEqual(['draw']); expect(gearSkillLines('starcall')).toEqual([]);
  });
  it('dropped for the 魔法师 only, and due like anyone\'s: the 保底 counts', () => {
    const r = makeRng(9); overrideRandom(null); for (const [lv, n] of [[20, '星尘'], [25, '晴雷'], [30, '行星'], [35, '哑钟']] as const) for (let i = 0; i < 20; i++) expect(E[pickPiece(E, [lv], [0, 0, 0, 0, 1], r, undefined, null, { cls: 'mage', up: 0, top: 40 })].name).toBe(n);
    for (const cls of ['swordsman', 'gunner']) for (let i = 0; i < 100; i++) expect(E[pickPiece(E, [20, 35], [0, 0, 0, 0, 1], r, undefined, null, { cls, up: 0, top: 40 })].cls).toBe(cls);
    expect(epicRun(E, [20], null, undefined, 'mage')).toBe(true);
  });
  it('星尘: five specks in front as a skill ends, under its own name; 普攻, 替身 and a 旧我 bring none; without the staff none', () => {
    fresh('星尘'); const m = mon(120), pin = hold(m); press('gust'); steps(1.3, pin); expect(epicsNow().ends).toBe(1); expect(by('星尘')).toBeGreaterThan(0); expect(by('流星雨') + by('礼花')).toBe(0);
    fresh('星尘'); press('atk'); steps(1); expect(epicsNow().ends).toBe(0);
    fresh('星尘', 'mage', 'summon'); press('salamander'); steps(1); const n = epicsNow().ends; mon(150); press('trade'); steps(1); expect([n, epicsNow().ends]).toEqual([1, 1]);
    fresh('星尘', 'mage', 'chrono'); press('gust'); steps(3.5); expect(epicsNow().ends).toBe(1);
    fresh(null); press('gust'); steps(1); expect(epicsNow().ends).toBe(0);
  });
  it('晴雷: a bolt where 引星 lands, on the nearest it reached, whose next hit launches; a boss\'s is a 重击; nobody there: only the bolt; a 旧我\'s star brings none', () => {
    fresh('晴雷'); const a = mon(150), pa = hold(a); press('starcall'); steps(0.95, pa); const [b0] = thunderFlawNow().bolts; expect(thunderFlawNow().bolts).toHaveLength(1); expect(Math.abs(b0.x - a.x)).toBeLessThan(10); expect(thunderFlawNow().marks.map((q) => q.m)).toEqual([a]); expect(by('晴雷')).toBeGreaterThan(0);
    Object.assign(a, { z: 0, vz: 0, state: 'idle', x: h().x + 100, lm: 1, juggle: 0 }); press('atk'); let up = 0; steps(0.8, () => { up = Math.max(up, a.z); }); expect(up).toBeGreaterThan(20); expect(thunderFlawNow().marks).toHaveLength(0);
    fresh('晴雷'); press('starcall'); steps(1); expect(thunderFlawNow().bolts).toHaveLength(1); expect(thunderFlawNow().marks).toHaveLength(0);
    fresh('晴雷'); const boss = mon(150, 'boss'), pin = hold(boss); press('starcall'); steps(0.95, pin); expect(thunderFlawNow().marks).toHaveLength(1); winds(boss); press('atk'); let broke = false; steps(0.8, () => { broke ||= boss.state === 'interrupted'; }); expect(broke).toBe(true);
    fresh('晴雷', 'mage', 'chrono'); press('starcall'); steps(4); expect(thunderFlawNow().bolts).toHaveLength(1);
    fresh(null); press('starcall'); steps(1); expect(thunderFlawNow().bolts).toHaveLength(0);
  });
  it('行星 goes round three times; 哑钟: the 飞弹 weaker, an interrupt brings the 重创 with a bell\'s ripples, and the ring', () => {
    fresh('行星'); const m = mon(30), pin = hold(m); press('gust'); steps(0.7, pin); expect(epicsNow().orbit).toHaveLength(1); m.x = h().x + 30; steps(1.8, hold(m)); expect(by('行星')).toBeGreaterThan(0); expect(epicsNow().orbit).toHaveLength(0);
    const shot = (k: number): number => { fresh('哑钟'); (W.D.epics.flaw as { atk: number }).atk = k; const q = mon(100); press('atk'); steps(0.6, hold(q)); return q.maxHp - q.hp; }; expect(DEFAULT_DATA.epics.flaw).toMatchObject({ atk: 0.7 }); expect(shot(0.7) / shot(1)).toBeCloseTo(0.7, 1);
    fresh('哑钟'); const boss = mon(40, 'boss'), side = mon(110); winds(boss); hitTarget(h(), boss, { mult: 1, heavy: true }, h().x, 'gust'); expect(thunderFlawNow().flaws).toBe(1); expect(W.parts.find((p) => p.t === 'gash')).toMatchObject({ bell: true }); expect(by('哑钟')).toBeGreaterThan(0); expect(side.maxHp - side.hp).toBeGreaterThan(0);
  });
  it('跟出来的伤害: no light of the 水晶, no 印, not in 时停\'s book; a 雷印 waits until time goes on', () => {
    fresh('星尘', 'mage', 'element'); const m = mon(60); extraHit(m, { mult: 1 }, h().x, '星尘'); expect(crystalNow()!.lit).toBe(0); expect(Object.keys(m.fx ?? {})).toEqual([]);
    fresh('晴雷', 'mage', 'chrono'); const k = mon(60), pin = hold(k); press('halt'); steps(0.4); expect(booksNow()).toHaveLength(1); const hp = k.hp; extraHit(k, { mult: 1 }, h().x, '晴雷'); expect(k.hp).toBeLessThan(hp); expect(booksNow()[0].sum).toBe(0);
    const now = k.hp; hitTarget(h(), k, { mult: 1 }, h().x, 'gust'); expect(k.hp).toBe(now); expect(booksNow()[0].sum).toBeGreaterThan(0); void pin;
  });
});

describe('the eight 通用 残光', () => {
  it('追光: a 大飞弹 that lands sends one, the way it flew; the first two and a miss none', () => {
    const lights = (dx: number | null): number => { fresh(null); boons.dojo = ['chaseLight']; const m = dx === null ? null : mon(dx), pin = m ? hold(m) : undefined; inp.held.atk = true; let n = 0, was = 0; steps(1.8, () => { pin?.(); const l = boonFx.lights.length; if (l > was) n += l - was; was = l; if (h().mkey === 'atk3') inp.held.atk = false; }); return n; };
    expect([lights(120), lights(30), lights(null)]).toEqual([1, 1, 0]);
    fresh(null); boons.dojo = ['chaseLight']; mon(170); inp.held.atk = true; const faces = new Set<number>(); steps(1.8, () => { if (h().mkey === 'atk3' && h().mt > 0.22) { inp.held.atk = false; h().face = -1; } for (const l of boonFx.lights) faces.add(l.face); }); expect(h().face).toBe(-1); expect([...faces]).toEqual([1]);
  });
  it('重落: heavier after a 坠地; 连冲: a 杖扫 twice more, weaker, and back the other way', () => {
    const land = (slam: boolean): number => { fresh(null); boons.dojo = ['heavyLand']; const m = mon(-60); m.y = h().y; press('jump'); steps(0.2); if (slam) press('atk'); steps(1.2, hold(m)); return by('重落'); };
    expect(land(true) / land(false)).toBeCloseTo(DEFAULT_DATA.well.boons.heavyLand.air as number, 1);
    fresh(null); boons.dojo = ['dashChain']; h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); const mults = new Map<number, number>(), faces: number[] = [];
    steps(1.8, () => { if (h().mkey === 'dash') { if (!mults.has(h().cast)) { mults.set(h().cast, h().move!.hits![0].mult!); faces.push(h().face); } if (h().mt > 0.3 && boonMv.chain < 2) { inp.pad = { x: -1, y: 0, run: false }; press('atk'); } } }); inp.pad = null;
    const d = DEFAULT_DATA.moves.mage.dash.hits![0].mult!; expect([...mults.values()].map((v) => Math.round(v * 100) / 100)).toEqual([d, d * 0.8, d * 0.8].map((v) => Math.round(v * 100) / 100)); expect(faces).toEqual([1, -1, -1]);
  });
  it('all eight go off and hurt on a 魔法师\'s own actions; not taken, none does', () => {
    const DO: Record<string, () => void> = {
      starTail: () => { mon(10); press('back'); steps(1); }, chaseLight: () => { const pin = hold(mon(120)); inp.held.atk = true; steps(1.6, pin); inp.held.atk = false; steps(0.4); },
      burst: () => { const m = mon(80); m.hp = 1; mon(100, 'skeleton', 10); press('atk'); steps(0.8); }, heavyLand: () => { mon(20); press('jump'); steps(1.2); },
      riposte: () => { const m = mon(60); inp.held.guard = true; press('guard'); steps(0.03); hitTarget(m, h(), { mult: 1, knock: 0 } as never, m.x); steps(2, hold(m)); inp.held.guard = false; },
      shatter: () => { const b = mon(40, 'boss'); winds(b); hitTarget(h(), b, { mult: 1, heavy: true }, h().x, 'gust'); }, dashChain: () => { mon(120); h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); steps(0.9, () => { if (h().mkey === 'dash' && h().mt > 0.3) press('atk'); }); inp.pad = null; },
      beads: () => { const pin = hold(mon(60)); game.combo = 28; game.comboT = 5; press('ray'); steps(1, pin); },
    };
    expect(Object.keys(DO).sort()).toEqual(boonPool([], null, () => true).sort());
    for (const [id, act] of Object.entries(DO)) for (const on of [true, false]) {
      fresh(null); boons.dojo = on ? [id] : []; boons.tally = {}; act(); const t = boons.tally[id];
      expect(!!t?.n, `${id} ${on}`).toBe(on); if (on && !['shatter', 'dashChain'].includes(id)) expect(t.dmg, id).toBeGreaterThan(0);
    }
  });
  it('the words are STORY.md\'s where the move has another name; three to take on every floor, none another branch\'s; the bot picks one', () => {
    fresh(null); const doc = STORY.split('### 残光（魔法师）')[1].split('\n### ')[0]; expect(Object.keys(TXT.well.boonFxByCls.mage)).toEqual(['chaseLight', 'heavyLand', 'riposte', 'dashChain']);
    for (const [id, words] of Object.entries(TXT.well.boonFxByCls.mage)) { expect(doc, id).toContain(words.join(' / ')); for (const l of boonLines(id)) expect(l).not.toMatch(/[{}]|\b0%|剑|重劈/); }
    const has = (k: SkillKey): boolean => k !== 'guard'; for (const b of ['element', 'summon', 'chrono'] as const) {
      const all = boonPool([], b, has); expect(all).toHaveLength(9); // (their own two as well: BACKLOG 269)
      for (let s = 1; s < 30; s++) { let got: string[] = []; for (let d = 1; d <= 4; d++) { const o = drawOffer(s, d, got, b, has); expect(o).toHaveLength(Math.min(3, all.length - got.length)); expect(o).toContain(boonPick(o, b, W.D)); got = [...got, o[0]]; } }
    }
  });
});

describe('百星井 opens, and nothing in it is another class\'s', () => {
  it('巡井 with a master, as anyone', () => { fresh(null); endDojo(); Object.assign(save, newSave('mage'), { started: true, cleared: 5, finished: true, lv: 20 }); expect(wellOpen('rogue')).toBe(false); save.branch = 'summon'; expect([wellOpen('rogue'), wellLock('rogue')]).toEqual([true, null]); });
  it('every piece a 魔法师 can find in chapter one and 巡井: its set or 史诗 works through a skill of theirs, and no word names a move of another class\'s', () => {
    fresh(null); const theirs = [...Object.values(DEFAULT_DATA.skills).filter((s) => s.cls && s.cls !== 'mage').map((s) => s.name), '重劈', '空中斩', '冲刺斩', '滑铲', '跃射', '枪', '斩', '剑'];
    let sets = 0, fx = 0;
    for (const q of E) {
      if (q.branch || !ownPiece(q, null, 'mage')) continue;
      const words = gearInfo(q).lines.map((l) => l.text).join() + (q.fx ? epicEffect(q.fx) : ''); for (const w of theirs) expect(words, `${q.name} ${w}`).not.toContain(w);
      if (q.set) { sets++; expect(W.D.skills[W.D.sets[q.set].byCls!.mage.skill].cls).toBe('mage'); for (const c of [2, 3, 5]) expect(setEffect(q.set, c)).not.toBe(''); }
      if (q.fx) { fx++; expect(epicSpec(q.fx)!.skills?.every((k) => W.D.skills[k].cls === 'mage') ?? true).toBe(true); }
    }
    expect([sets, fx]).toEqual([20, 4]);
  });
});
