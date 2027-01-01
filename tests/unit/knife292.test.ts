// BACKLOG 292 (SPEC M10 11., docs/CLASS.md 刺客的通用史诗匕首): 星钉, 旱雷, 燕子 and 袖里刀 are the 剑士's four with their own names, looks and, for
// 旱雷, another action (甩刀 coming down); the eight 通用 残光 hang on the 刺客's moves; 百星井 opens, and every piece a 刺客 can find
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
import { typeOf } from '../../src/logic/damage';
import { epicsNow } from '../../src/logic/epics';
import { stickIn, stuckIn } from '../../src/logic/knives';
import { layersOn } from '../../src/logic/venom';
import { thunderFlawNow } from '../../src/logic/thunderFlaw';
import { epicRun } from '../../src/logic/pity';
import { pickPiece } from '../../src/logic/loot';
import { epicName, epicNow, epicSpec, isExtra, ownPiece } from '../../src/logic/sets';
import { plantedNow } from '../../src/logic/knifeSets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { runStats } from '../../src/logic/stats';
import { TXT } from '../../src/logic/text';
import { wellLock, wellOpen } from '../../src/logic/well';
import { boonPick } from '../../src/logic/wellBot';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], KNIVES = E.filter((q) => q.cls === 'assassin' && q.tier === 4 && !q.branch), PAIR = { 星钉: '流星雨', 旱雷: '雷鸣', 燕子: '回旋', 袖里刀: '破绽' } as Record<string, string>;
const STORY = fs.readFileSync('docs/STORY.md', 'utf8'), h = () => W.hero!;
function fresh(blade: string | null, cls = 'assassin', branch: BranchId | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; boons.dojo = [];
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(292); startDojo('town', true); if (cls !== 'swordsman') setClass(cls); setBranch(branch); W.ents = []; W.nums = []; W.projs = []; setHeroLv(40); setHeroSw({ learnAll: true });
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

describe('the four 史诗 匕首', () => {
  it('level, affix and words as CLASS.md\'s table; the same effect and level as the 剑士\'s; after the plain ones', () => {
    expect(E.slice(494, 498)).toEqual(KNIVES); expect(KNIVES.map((q) => q.name)).toEqual(Object.keys(PAIR));
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 刺客的通用史诗匕首（M10）')[1].split('\n### ')[0], says: Record<string, (v: number) => string> = { agi: (v) => `敏捷 +${v}`, str: (v) => `力量 +${v}`, crit: (v) => `暴击率 +${v * 100}%`, aspd: (v) => `攻击速度 +${v * 100}%`, critDmg: (v) => `暴击伤害 +${v * 100}%` };
    for (const q of KNIVES) { const row = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!, s = E.find((o) => o.name === PAIR[q.name])!; expect(row).toContain(`| Lv${q.lv} | ${s.name}、`); expect(row).toContain(`| ${q.desc} |`); expect(row).toContain(`| ${Object.entries(q.affix!).map(([k, v]) => says[k](v as number)).join('，')} |`); expect([q.fx, q.lv]).toEqual([s.fx, s.lv]); }
  });
  it('the effect\'s words are STORY.md\'s, each class its own; what it hits with is counted under its name, 物理 damage', () => {
    const doc = STORY.split('### 套装和史诗的效果（刺客）')[1].split('\n### ')[0];
    for (const q of KNIVES) {
      fresh(q.name); expect(epicNow()).toBe(q.fx); expect(epicName(q.fx!)).toBe(q.name); expect(isExtra(q.name)).toBe(true); expect(typeOf(q.name)).toBe('phys');
      const cell = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!.split('|')[2].trim().split(' / ').join('').replace('{个数}', '5').replace('{百分比}', '30'); expect(epicEffect(q.fx!)).toBe(cell);
      for (const cls of ['swordsman', 'gunner', 'mage']) { const own = E.find((o) => o.cls === cls && o.fx === q.fx)!; fresh(own.name, cls); expect(epicName(q.fx!)).toBe(own.name); if (q.fx !== 'flaw') expect(epicEffect(q.fx!)).not.toBe(cell); }
    }
    fresh('旱雷'); expect(gearSkillLines('knifeFan')[0]).toMatch(/^「旱雷」：甩刀落下来时/); expect(epicSpec('thunder')).toMatchObject({ skills: ['knifeFan'], mult: 4.5 });
    for (const [n, cls, k] of [['雷鸣', 'swordsman', 'draw'], ['惊雷', 'gunner', 'grenade'], ['晴雷', 'mage', 'starcall']] as const) { fresh(n, cls); expect(epicSpec('thunder')!.skills).toEqual([k]); expect(gearSkillLines('knifeFan')).toEqual([]); }
  });
  it('dropped for the 刺客 only, and due like anyone\'s: the 保底 counts', () => {
    const r = makeRng(9); overrideRandom(null); for (const [lv, n] of [[20, '星钉'], [25, '旱雷'], [30, '燕子'], [35, '袖里刀']] as const) for (let i = 0; i < 20; i++) expect(E[pickPiece(E, [lv], [0, 0, 0, 0, 1], r, undefined, null, { cls: 'assassin', up: 0, top: 40 })].name).toBe(n);
    for (const cls of ['swordsman', 'gunner', 'mage']) for (let i = 0; i < 100; i++) expect(E[pickPiece(E, [20, 35], [0, 0, 0, 0, 1], r, undefined, null, { cls, up: 0, top: 40 })].cls).toBe(cls);
    expect(epicRun(E, [20], null, undefined, 'assassin')).toBe(true);
  });
  it('星钉: five nails in front as a skill ends, under its own name; 普攻, 影印 left and jumped to, 巡夜者\'s call bring none; without it none', () => {
    fresh('星钉'); const m = mon(120), pin = hold(m); press('sweep'); steps(1.4, pin); expect(epicsNow().ends).toBe(1); expect(by('星钉')).toBeGreaterThan(0); expect(by('流星雨') + by('礼花') + by('星尘')).toBe(0);
    fresh('星钉'); press('atk'); steps(1); expect(epicsNow().ends).toBe(0);
    fresh('星钉', 'assassin', 'raven'); for (let i = 0; i < 2; i++) { press('imprint'); steps(1); expect(h().state).toBe('idle'); } expect(runStats().branch.jumps).toBe(1); expect(epicsNow().ends).toBe(0);
    fresh('星钉'); for (const q of E) if (q.set === 'nightwatch') wear(q.name); if (E[save.bag[save.worn.weapon].id].name !== '星钉') wear('星钉'); tick(STEP); mon(120); press('knifeFan'); steps(1); expect(epicsNow().ends).toBe(1); expect(plantedNow().length).toBe(8); press('knifeFan'); steps(1); expect(plantedNow()).toHaveLength(0); expect(epicsNow().ends).toBe(1);
    fresh(null); press('sweep'); steps(1); expect(epicsNow().ends).toBe(0);
  });
  it.each(['smoke', 'slipBehind', 'hookChain', 'jabs', 'fang', 'beartrap', 'sand', 'arrowRain'] as const)('every other skill of his ends once: %s', (k) => { fresh('星钉'); mon(60); press(k); steps(1.8); expect(epicsNow().ends).toBe(1); });
  it('旱雷: a bolt as 甩刀 comes down, on whoever it reached nearest its middle, whose next hit launches; a boss\'s is a 重击; nobody there: only the bolt, in the middle', () => {
    fresh('旱雷'); const a = mon(110), c = mon(170), pa = hold(a), pc = hold(c); press('knifeFan'); const at: number[] = []; steps(0.6, () => { pa(); pc(); if (thunderFlawNow().bolts.length && !at.length) at.push(h().mt); }); const [b0] = thunderFlawNow().bolts; expect(thunderFlawNow().bolts).toHaveLength(1); expect(at[0]).toBeCloseTo(DEFAULT_DATA.skills.knifeFan.hits![0].t, 1); expect(Math.abs(b0.x - a.x)).toBeLessThan(10); expect(thunderFlawNow().marks.map((q) => q.m)).toEqual([a]); expect(by('旱雷')).toBeGreaterThan(0);
    c.remove = true; steps(0.4, pa); Object.assign(a, { z: 0, vz: 0, state: 'idle', x: h().x + 40, lm: 1, juggle: 0 }); press('atk'); let up = 0; steps(0.8, () => { up = Math.max(up, a.z); }); expect(up).toBeGreaterThan(20); expect(thunderFlawNow().marks).toHaveLength(0);
    fresh('旱雷'); const x = h().x, [n, f] = DEFAULT_DATA.skills.knifeFan.hits![0].box; press('knifeFan'); steps(0.5); expect(thunderFlawNow().bolts).toHaveLength(1); expect(thunderFlawNow().bolts[0].x).toBeCloseTo(x + (n + f) / 2, 0); expect(thunderFlawNow().marks).toHaveLength(0);
    fresh('旱雷'); const boss = mon(110, 'boss'), pin = hold(boss); press('knifeFan'); steps(0.9, pin); expect(thunderFlawNow().marks).toHaveLength(1); h().x = boss.x - 40; winds(boss); press('atk'); let broke = false; steps(0.8, () => { broke ||= boss.state === 'interrupted'; }); expect(broke).toBe(true);
    fresh('旱雷'); press('sweep'); steps(1); expect(thunderFlawNow().bolts).toHaveLength(0); fresh(null); press('knifeFan'); steps(1); expect(thunderFlawNow().bolts).toHaveLength(0);
  });
  it('燕子 goes round three times; 袖里刀: 普攻 weaker, near and far, an interrupt brings the 重创 with a thin cross, and the ring', () => {
    fresh('燕子'); const m = mon(30), pin = hold(m); press('smoke'); steps(0.7, pin); expect(epicsNow().orbit).toHaveLength(1); steps(1.8, hold(m)); expect(by('燕子')).toBeGreaterThan(0); expect(epicsNow().orbit).toHaveLength(0);
    const shot = (k: number, dx: number): number => { fresh('袖里刀'); (W.D.epics.flaw as { atk: number }).atk = k; const q = mon(dx); press('atk'); steps(0.5, hold(q)); return q.maxHp - q.hp; }; expect(DEFAULT_DATA.epics.flaw).toMatchObject({ atk: 0.7 }); for (const dx of [30, 120]) expect(shot(0.7, dx) / shot(1, dx), `${dx}`).toBeCloseTo(0.7, 1);
    fresh('袖里刀'); const boss = mon(40, 'boss'), side = mon(110); winds(boss); hitTarget(h(), boss, { mult: 1, heavy: true }, h().x, 'sweep'); expect(thunderFlawNow().flaws).toBe(1); expect(W.parts.find((p) => p.t === 'gash')).toMatchObject({ cross: true }); expect(by('袖里刀')).toBeGreaterThan(0); expect(side.maxHp - side.hp).toBeGreaterThan(0);
  });
  it('跟出来的伤害: no 背刺, no layer of poison, no 飞刀 stuck or drawn, and whoever it strikes does not turn round', () => {
    for (const q of KNIVES) { fresh(q.name, 'assassin', 'raven'); const m = mon(40); m.face = 1; stickIn(m, 2); extraHit(m, { mult: 1 }, h().x, q.name); expect(runStats().branch.backHits, q.name).toBe(0); expect([m.face, stuckIn(m)]).toEqual([1, 2]);
      fresh(q.name, 'assassin', 'venom'); const v = mon(40); extraHit(v, { mult: 1 }, h().x, q.name); expect(layersOn(v)).toBe(0); }
  });
});

describe('the eight 通用 残光', () => {
  it('追光: a 拧刀 that lands sends one; 快刺, 反撩, 飞刀 thrown and a miss none', () => {
    const lights = (dx: number | null): number => { fresh(null); boons.dojo = ['chaseLight']; const m = dx === null ? null : mon(dx), pin = m ? hold(m) : undefined; inp.held.atk = true; let n = 0, was = 0; steps(1.4, () => { pin?.(); const l = boonFx.lights.length; if (l > was) n += l - was; was = l; if (h().mkey === 'atk3') inp.held.atk = false; }); return n; };
    expect([lights(30), lights(150), lights(null)]).toEqual([1, 0, 0]);
  });
  it('重落: once a jump; heavier after a 坠刺, whether it met somebody and went over them or came down on the floor', () => {
    const land = (dive: boolean, dx: number): [number, number] => { fresh(null); boons.dojo = ['heavyLand']; boons.tally = {}; const m = mon(dx), o = mon(dx > 0 ? -45 : 60, 'skeleton', 6); let x = h().x; press('jump'); steps(0.2); if (dive) press('atk'); let was = 0; steps(1.2, () => { const n = boons.tally.heavyLand?.n ?? 0; if (n > was) { was = n; x = h().x; } hold(m)(); Object.assign(o, { x: h().x + (dx > 0 ? -45 : 60), vx: 0 }); }); void x; return [boons.tally.heavyLand?.n ?? 0, by('重落') / Math.max(1, boons.tally.heavyLand?.n ?? 0)]; };
    const plain = land(false, -160), miss = land(true, -160), over = land(true, 40); expect([plain[0], miss[0], over[0]]).toEqual([1, 1, 1]); expect(plain[1]).toBeGreaterThan(0);
    expect(miss[1] / plain[1]).toBeCloseTo(DEFAULT_DATA.well.boons.heavyLand.air as number, 1); expect(over[1]).toBeGreaterThan(plain[1] * 1.4);
  });
  it('连冲: a 突袭 twice more, each so much of it, and back the other way', () => {
    fresh(null); boons.dojo = ['dashChain']; h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); const mults = new Map<number, number>(), faces: number[] = [];
    steps(1.8, () => { if (h().mkey === 'dash') { if (!mults.has(h().cast)) { mults.set(h().cast, h().move!.hits![0].mult!); faces.push(h().face); } if (h().mt > 0.26 && boonMv.chain < 2) { inp.pad = { x: -1, y: 0, run: false }; press('atk'); } } }); inp.pad = null;
    const d = DEFAULT_DATA.moves.assassin.dash.hits![0].mult!, k = (DEFAULT_DATA.well.boons.dashChain as unknown as { byCls: Record<string, { mult: number }> }).byCls.assassin.mult; /* (its own since BACKLOG 303) */ expect([...mults.values()].map((v) => Math.round(v * 100) / 100)).toEqual([d, d * k, d * k].map((v) => Math.round(v * 100) / 100)); expect(faces).toEqual([1, -1, -1]);
  });
  it('连冲 (BACKLOG 309): each dash more leaves a 毒牙\'s layers, the first one and another branch\'s none', () => {
    const play = (b: BranchId): number[] => {
      fresh(null, 'assassin', b); boons.dojo = ['dashChain']; const m = mon(70), got: number[] = []; let cast = -1; h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk');
      steps(1.8, () => { m.x = h().x + 20 * h().face; if (h().mkey !== 'dash') return; if (h().cast !== cast) { cast = h().cast; got.push(0); m.coat = undefined; } got[got.length - 1] = Math.max(got[got.length - 1], layersOn(m)); if (h().mt > 0.26 && boonMv.chain < 2) press('atk'); }); inp.pad = null; return got;
    };
    expect(play('venom')).toEqual([0, 3, 3]); expect(boonLines('dashChain').join()).toContain('多冲的每段叠 3 层毒'); expect(STORY).toContain(TXT.well.boonFxByCls.venom.dashChain.join(' / ')); expect(play('raven')).toEqual([0, 0, 0]); expect(boonLines('dashChain').join()).not.toContain('毒');
  });
  it('all eight go off and hurt on a 刺客\'s own actions; not taken, none does', () => {
    const DO: Record<string, () => void> = {
      starTail: () => { mon(10); press('back'); steps(1); }, chaseLight: () => { const pin = hold(mon(30)); inp.held.atk = true; steps(1.2, pin); inp.held.atk = false; steps(0.4); },
      burst: () => { const m = mon(30); m.hp = 1; mon(50, 'skeleton', 10); press('atk'); steps(0.8); }, heavyLand: () => { mon(20); press('jump'); steps(1.2); },
      riposte: () => { const m = mon(60); inp.held.guard = true; press('guard'); steps(0.03); hitTarget(m, h(), { mult: 1, knock: 0 } as never, m.x); steps(2, hold(m)); inp.held.guard = false; },
      shatter: () => { const b = mon(40, 'boss'); winds(b); hitTarget(h(), b, { mult: 1, heavy: true }, h().x, 'sweep'); }, dashChain: () => { mon(120); h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); steps(0.9, () => { if (h().mkey === 'dash' && h().mt > 0.26) press('atk'); }); inp.pad = null; },
      beads: () => { const pin = hold(mon(30)); game.combo = 28; game.comboT = 5; press('jabs'); steps(1, pin); },
    };
    expect(Object.keys(DO).sort()).toEqual(boonPool([], null, () => true).sort());
    for (const [id, act] of Object.entries(DO)) for (const on of [true, false]) {
      fresh(null); boons.dojo = on ? [id] : []; boons.tally = {}; act(); const t = boons.tally[id];
      expect(!!t?.n, `${id} ${on}`).toBe(on); if (on && !['shatter', 'dashChain'].includes(id)) expect(t.dmg, id).toBeGreaterThan(0);
    }
  });
  it('the words are STORY.md\'s where the move has another name; three to take on every floor, none another branch\'s; the bot picks one', () => {
    fresh(null); const doc = STORY.split('### 残光（刺客）')[1].split('\n### ')[0]; expect(Object.keys(TXT.well.boonFxByCls.assassin)).toEqual(['chaseLight', 'heavyLand', 'riposte', 'dashChain']);
    for (const [id, words] of Object.entries(TXT.well.boonFxByCls.assassin)) { expect(doc, id).toContain(words.join(' / ')); for (const l of boonLines(id)) expect(l).not.toMatch(/[{}]|\b0%|剑|重劈/); }
    const has = (k: SkillKey): boolean => k !== 'guard'; for (const b of ['raven', 'venom', 'hunter'] as const) {
      const all = boonPool([], b, has); expect(all).toHaveLength(9); // (their own two as well: BACKLOG 303)
      for (let s = 1; s < 30; s++) { let got: string[] = []; for (let d = 1; d <= 4; d++) { const o = drawOffer(s, d, got, b, has); expect(o).toHaveLength(Math.min(3, all.length - got.length)); expect(o).toContain(boonPick(o, b, W.D)); got = [...got, o[0]]; } }
    }
  });
});

describe('百星井 opens, and nothing in it is another class\'s', () => {
  it('巡井 with a master, as anyone', () => { fresh(null); endDojo(); Object.assign(save, newSave('assassin'), { started: true, cleared: 5, finished: true, lv: 20 }); expect(wellOpen('rogue')).toBe(false); save.branch = 'venom'; expect([wellOpen('rogue'), wellLock('rogue')]).toEqual([true, null]); });
  it('every piece a 刺客 can find in chapter one and 巡井: its set or 史诗 works through a skill of theirs, and no word names a move of another class\'s', () => {
    fresh(null); const theirs = [...Object.values(DEFAULT_DATA.skills).filter((s) => s.cls && s.cls !== 'assassin').map((s) => s.name), '重劈', '空中斩', '冲刺斩', '滑铲', '跃射', '大飞弹', '坠地', '杖扫', '枪', '斩', '剑', '杖'];
    let sets = 0, fx = 0;
    for (const q of E) {
      if (q.branch || !ownPiece(q, null, 'assassin')) continue;
      const words = gearInfo(q).lines.map((l) => l.text).join() + (q.fx ? epicEffect(q.fx) : ''); for (const w of theirs) expect(words, `${q.name} ${w}`).not.toContain(w);
      if (q.set) { sets++; expect(W.D.skills[W.D.sets[q.set].byCls!.assassin.skill!].cls).toBe('assassin'); for (const c of [2, 3, 5]) expect(setEffect(q.set, c)).not.toBe(''); }
      if (q.fx) { fx++; expect(epicSpec(q.fx)!.skills?.every((k) => W.D.skills[k].cls === 'assassin') ?? true).toBe(true); }
    }
    expect([sets, fx]).toEqual([20, 4]);
  });
});
