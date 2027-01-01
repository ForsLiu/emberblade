// BACKLOG 212 (SPEC M8 10., docs/CLASS.md 枪手的通用史诗枪): 礼花, 惊雷, 流萤 and 冷枪 are the 剑士's four with their own names,
// looks and, for 惊雷, another action (a 手雷 going off); the eight 通用 残光 hang on the 枪手's moves; 百星井 opens, and every
// piece a 枪手 can find does something for them and says so in their own words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { setBranch } from '../../src/logic/branch';
import { boonFx } from '../../src/logic/boonHits';
import { boonMv } from '../../src/logic/boonMoves';
import { TXT } from '../../src/logic/text';
import { boonLines, boonPool, boons, drawOffer } from '../../src/logic/boons';
import { epicsNow } from '../../src/logic/epics';
import { thunderFlawNow } from '../../src/logic/thunderFlaw';
import { epicName, epicNow, epicSpec, isExtra, ownPiece } from '../../src/logic/sets';
import { epicEffect, gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { runStats } from '../../src/logic/stats';
import { wellOpen } from '../../src/logic/well';
import { pickWeapon } from '../../src/logic/swap';
import type { Mon } from '../../src/logic/types';

const E = DEFAULT_DATA.equipment as Equip[], GUNS = E.filter((q) => q.cls === 'gunner' && q.tier === 4 && !q.branch), PAIR = { 礼花: '流星雨', 惊雷: '雷鸣', 流萤: '回旋', 冷枪: '破绽' } as Record<string, string>;
const STORY = fs.readFileSync('docs/STORY.md', 'utf8'), h = () => W.hero!;
function fresh(gun: string | null, cls = 'gunner', branch: 'cannon' | 'clock' | 'pistol' | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; boons.dojo = [];
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null }); hooks.writeSave = () => {};
  fixSeed(212); startDojo('town', true); if (cls !== 'swordsman') setClass(cls); setBranch(branch); W.ents = []; W.nums = []; W.projs = []; setHeroLv(40); setHeroSw({ learnAll: true });
  if (gun) { save.bag.push({ id: E.findIndex((q) => q.name === gun), lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; } tick(STEP);
  Object.assign(h(), { x: 300, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.5); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); boons.dojo = []; Object.assign(inp, { ax: 0, buf: null }); });
function mon(dx: number, kind: 'skeleton' | 'boss' = 'skeleton', dy = 0): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, kind === 'boss' ? 'hawk' : undefined);
  m.inv = 0; go(m, 'idle'); Object.assign(m, { cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0 }); W.ents.push(m); return m;
}
const steps = (s: number, each?: () => void): void => { for (let i = 0; i < s / STEP; i++) { tick(STEP); each?.(); } };
const hold = (m: Mon): (() => void) => { const x = m.x; return () => { Object.assign(m, { x, vx: 0, cd: 99 }); if (m.state !== 'wind') m.state = 'idle'; }; };
const by = (name: string): number => runStats().moves[name]?.dmg ?? 0;

describe('the four 史诗 guns', () => {
  it('level, affix and words as CLASS.md\'s table; the same effect and level as the 剑士\'s; at the end of the list', () => {
    expect(E.slice(364, 368)).toEqual(GUNS); expect(GUNS.map((q) => q.name)).toEqual(Object.keys(PAIR));
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8').split('### 枪手的通用史诗枪（M8）')[1].split('\n### ')[0];
    for (const q of GUNS) { const row = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!, s = E.find((o) => o.name === PAIR[q.name])!; expect(row).toContain(`| Lv${q.lv} | ${s.name} |`); expect(row).toContain(q.desc); const A = q.affix as Record<string, number>, want: Record<string, string> = { str: `力量 +${A.str}`, agi: `敏捷 +${A.agi}`, crit: `暴击率 +${A.crit * 100}%`, aspd: `攻击速度 +${A.aspd * 100}%`, critDmg: `暴击伤害 +${A.critDmg * 100}%` }; expect(row).toContain(`| ${Object.keys(A).map((k) => want[k]).join('，')} |`); expect([q.fx, q.lv]).toEqual([s.fx, s.lv]); expect(s.cls).toBe('swordsman'); }
  });
  it('the effect\'s words are STORY.md\'s, each class its own; what it hits with is counted under the gun\'s name', () => {
    const doc = STORY.split('### 套装和史诗的效果（枪手）')[1].split('\n### ')[0];
    for (const q of GUNS) {
      fresh(q.name); expect(epicNow()).toBe(q.fx); expect(epicName(q.fx!)).toBe(q.name); expect(isExtra(q.name)).toBe(true);
      const cell = doc.split('\n').find((l) => l.startsWith(`| ${q.name} |`))!.split('|')[2].trim().split(' / ').join('').replace('{个数}', '5').replace('{百分比}', '30'); expect(epicEffect(q.fx!)).toBe(cell);
      fresh(PAIR[q.name], 'swordsman'); if (q.name !== '冷枪') expect(epicEffect(q.fx!)).not.toBe(cell); expect(epicName(q.fx!)).toBe(PAIR[q.name]);
    }
    fresh('惊雷'); expect(gearSkillLines('grenade')[0]).toMatch(/^「惊雷」：手雷炸开时/); expect(gearSkillLines('draw')).toEqual([]);
    fresh('雷鸣', 'swordsman'); expect(epicSpec('thunder')!.skills).toEqual(['draw']); expect(gearSkillLines('grenade')).toEqual([]);
  });
  it('礼花: five go off in front as a skill ends, under its own name; 普攻, 换弹 and 齐射 bring none; without the gun none', () => {
    fresh('礼花'); const m = mon(120), pin = hold(m); press('kick'); steps(1.3, pin); expect(epicsNow().ends).toBe(1); expect(by('礼花')).toBeGreaterThan(0); expect(by('流星雨')).toBe(0);
    fresh('礼花'); press('atk'); steps(1); expect(epicsNow().ends).toBe(0);
    fresh('礼花', 'gunner', 'pistol'); press('ammo'); steps(0.1); pickWeapon('glue'); steps(1); expect(epicsNow().ends).toBe(0);
    fresh('礼花', 'gunner', 'clock'); press('turret'); steps(1); const n = epicsNow().ends; mon(150); press('rally'); steps(1); expect([n, epicsNow().ends]).toEqual([1, 1]);
    fresh(null); press('kick'); steps(1); expect(epicsNow().ends).toBe(0);
  });
  it('惊雷: a bolt where a 手雷 goes off, on the nearest it reached, whose next hit launches; a boss\'s is a 重击; 巡夜者\'s small ones bring none; nobody there: only the bolt', () => {
    fresh('惊雷'); const L = W.D.skills.grenade.lob!, at = L.dist + L.roll, a = mon(at + 5), b = mon(at + 40), pa = hold(a), pb = hold(b); press('grenade'); steps(1.25, () => { pa(); pb(); });
    expect(thunderFlawNow().bolts).toHaveLength(1); expect(thunderFlawNow().marks.map((q) => q.m)).toEqual([a]); expect(by('惊雷')).toBeGreaterThan(0); expect(by('雷鸣')).toBe(0);
    Object.assign(a, { z: 0, vz: 0, state: 'idle', x: h().x + 100 }); Object.assign(b, { x: 900 }); a.lm = 1; a.juggle = 0; press('atk'); let up = 0; steps(0.6, () => { up = Math.max(up, a.z); }); expect(up).toBeGreaterThan(20); expect(thunderFlawNow().marks).toHaveLength(0);
    fresh('惊雷'); press('grenade'); steps(1.3); expect(thunderFlawNow().bolts).toHaveLength(1); expect(thunderFlawNow().marks).toHaveLength(0);
    fresh('惊雷'); E.forEach((q, i) => { if (q.set === 'nightwatch') { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; } }); tick(STEP); press('grenade'); steps(2.2); expect(thunderFlawNow().bolts).toHaveLength(1);
    fresh('惊雷'); const boss = mon(at, 'boss'), pin = hold(boss); press('grenade'); steps(1.25, pin); expect(thunderFlawNow().marks).toHaveLength(1);
    boss.x = h().x + 150; go(boss, 'wind'); boss.mv = 'thrust'; boss.brkCd = 0; press('atk'); let broke = false; steps(0.4, () => { broke ||= boss.state === 'interrupted'; }); expect(broke).toBe(true);
    fresh(null); press('grenade'); steps(1.3); expect(thunderFlawNow().bolts).toHaveLength(0);
  });
  it('流萤 goes round three times; 冷枪: 普攻 weaker, bullets too; an interrupt brings the 重创 and the ring', () => {
    fresh('流萤'); const m = mon(30), pin = hold(m); press('scatter'); steps(0.7, pin); expect(epicsNow().orbit).toHaveLength(1); m.x = h().x + 30; const p2 = hold(m); steps(1.8, p2); expect(by('流萤')).toBeGreaterThan(0); expect(epicsNow().orbit).toHaveLength(0);
    const shot = (gun: string | null): number => { fresh(gun); W.D.epics.flaw!.atk = 0.7; const q = mon(100); press('atk'); steps(0.5, hold(q)); return (q.maxHp - q.hp) / 1; };
    const cold = shot('冷枪'); fresh('冷枪'); (W.D.epics.flaw as { atk: number }).atk = 1; const q = mon(100); press('atk'); steps(0.5, hold(q)); expect(cold / (q.maxHp - q.hp)).toBeCloseTo(0.7, 1);
    fresh('冷枪'); const boss = mon(40, 'boss'), side = mon(110); go(boss, 'wind'); boss.mv = 'thrust'; boss.brkCd = 0; press('kick'); steps(0.4); expect(thunderFlawNow().flaws).toBe(1); expect(by('冷枪')).toBeGreaterThan(0); expect(side.maxHp - side.hp).toBeGreaterThan(0);
  });
});

describe('the eight 通用 残光', () => {
  it('追光: the third, a 重弹 that lands or the 枪托, once each; the first two and a miss send none', () => {
    const lights = (dx: number | null): number => { fresh(null); boons.dojo = ['chaseLight']; const m = dx === null ? null : mon(dx), pin = m ? hold(m) : undefined; inp.held.atk = true; let n = 0, was = 0; steps(1.1, () => { pin?.(); const l = boonFx.lights.length; if (l > was) n += l - was; was = l; if (h().mkey === 'atk3') inp.held.atk = false; }); inp.held.atk = false; return n; };
    expect([lights(120), lights(24), lights(null)]).toEqual([1, 1, 0]);
  });
  it('重落: heavier after a 跃射; 连冲: a 滑铲 twice more, its shot weaker too, and back the other way', () => {
    const land = (shoot: boolean): number => { fresh(null); boons.dojo = ['heavyLand']; const m = mon(-50); press('jump'); steps(0.15); if (shoot) press('atk'); steps(1.2, hold(m)); return m.maxHp - m.hp; };
    expect(land(true) / land(false)).toBeCloseTo(1.5, 1);
    fresh(null); boons.dojo = ['dashChain']; Object.assign(h(), { state: 'run' }); inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); const mults: number[] = [], seen = new Set<unknown>();
    steps(1.6, () => { if (h().mkey === 'dash' && h().mt > 0.28 && boonMv.chain < 2) press('atk'); else if (boonMv.chain === 2) inp.pad = null; for (const p of W.projs) if (p.k === 'wave' && p.src === 'dash' && !seen.has(p)) { seen.add(p); mults.push(p.h.mult!); } }); inp.pad = null;
    const d = DEFAULT_DATA.moves.gunner.dash.shots![0].mult!; expect(mults.map((v) => Math.round(v * 100) / 100)).toEqual([d, d * 0.8, d * 0.8].map((v) => Math.round(v * 100) / 100)); expect(boonMv.chain).toBe(2);
  });
  it('all eight go off and hurt on a 枪手\'s own actions; not taken, none does (SPEC M8 验收)', () => {
    const guard = (): void => { inp.held.guard = true; press('guard'); steps(0.03); const m = W.ents[0]; hitTarget(m, h(), { mult: 1, knock: 0 } as never, m.x); steps(2, hold(m)); inp.held.guard = false; };
    const DO: Record<string, () => void> = {
      starTail: () => { mon(10); press('back'); steps(1); }, chaseLight: () => { hold(mon(120)); inp.held.atk = true; steps(1); inp.held.atk = false; steps(0.4); },
      burst: () => { const m = mon(80); m.hp = 1; mon(100, 'skeleton', 10); press('atk'); steps(0.6); }, heavyLand: () => { mon(20); press('jump'); steps(1.2); }, riposte: () => { mon(60); guard(); },
      shatter: () => { const b = mon(40, 'boss'); go(b, 'wind'); b.mv = 'thrust'; b.brkCd = 0; press('kick'); steps(0.4); }, dashChain: () => { mon(120); h().state = 'run'; inp.pad = { x: 1, y: 0, run: true }; steps(0.1); press('atk'); steps(0.9, () => { if (h().mkey === 'dash' && h().mt > 0.28) press('atk'); }); inp.pad = null; },
      beads: () => { mon(60); game.combo = 28; game.comboT = 5; press('fanfire'); steps(0.8); },
    };
    expect(Object.keys(DO).sort()).toEqual(boonPool([], null, () => true).sort());
    for (const [id, act] of Object.entries(DO)) for (const on of [true, false]) {
      fresh(null); boons.dojo = on ? [id] : []; boons.tally = {}; act(); const t = boons.tally[id];
      expect(!!t?.n, `${id} ${on}`).toBe(on); if (on && !['shatter', 'dashChain'].includes(id)) expect(t.dmg, id).toBeGreaterThan(0); // (碎星 speeds the cooldowns, 连冲's blows are the 滑铲's own)
    }
    fresh(null); boons.dojo = ['chaseLight']; mon(150); inp.held.atk = true; const faces: number[] = []; steps(1.2, () => { if (h().mkey === 'atk3' && h().mt > 0.13) { inp.held.atk = false; h().face = -1; } faces.push(...boonFx.lights.map((l) => l.face)); }); expect(h().face).toBe(-1); expect([...new Set(faces)]).toEqual([1]); // turned round since: still the way the shot went
  });
  it('the words are STORY.md\'s where the move has another name; a 枪手 always finds three to take, none of them the 剑士\'s', () => {
    fresh(null); const doc = STORY.split('### 残光（枪手）')[1].split('\n### ')[0]; for (const id of ['chaseLight', 'heavyLand', 'riposte', 'dashChain']) { const words = TXT.well.boonFxByCls.gunner[id]; expect(doc, id).toContain(words.join(' / ')); const said = boonLines(id); expect(said, id).toHaveLength(words.length); for (const l of said) expect(l).not.toMatch(/[{}]|\b0%/); }
    expect(boonLines('beads')).toEqual(['连击每到 30，身边炸开星光，伤害 250%。']);
    const has = (k: SkillKey): boolean => k !== 'guard', pool = boonPool([], 'cannon', has); expect(pool).toHaveLength(7 + 2); // (his own two, BACKLOG 224)
    for (let s = 1; s < 40; s++) { let got: string[] = []; for (let d = 1; d <= 4; d++) { const o = drawOffer(s, d, got, 'pistol', has); expect(o).toHaveLength(3); expect(o.every((id) => [undefined, 'pistol'].includes(W.D.well.boons[id].branch))).toBe(true); got = [...got, o[0]]; } }
    fresh(null, 'swordsman'); expect(boonLines('chaseLight')).toEqual(['重劈打中时，往前飞出一道剑光，伤害 120%。']);
  });
});

describe('百星井 opens, and nothing in it is the 剑士\'s', () => {
  it('巡井 with a master, as anyone', () => { fresh(null); endDojo(); Object.assign(save, newSave('gunner'), { started: true, cleared: 5, finished: true, lv: 20 }); expect(wellOpen('rogue')).toBe(false); save.branch = 'clock'; expect(wellOpen('rogue')).toBe(true); });
  it('every piece a 枪手 can find in chapter one and 巡井: its set or 史诗 works through a skill of theirs, and no word names a move of the 剑士\'s', () => {
    fresh(null); const theirs = [...Object.values(DEFAULT_DATA.skills).filter((s) => s.cls === 'swordsman').map((s) => s.name), '重劈', '空中斩', '冲刺斩', '斩', '剑'];
    let sets = 0, fx = 0;
    for (const q of E) {
      if (q.branch || !ownPiece(q, null, 'gunner')) continue;
      const words = gearInfo(q).lines.map((l) => l.text).join() + (q.fx ? epicEffect(q.fx) : ''); for (const w of theirs) expect(words, `${q.name} ${w}`).not.toContain(w);
      if (q.set) { sets++; expect(W.D.skills[W.D.sets[q.set].byCls!.gunner.skill!].cls).toBe('gunner'); for (const c of [2, 3, 5]) expect(setEffect(q.set, c)).not.toBe(''); }
      if (q.fx) { fx++; expect(epicSpec(q.fx)!.skills?.every((k) => W.D.skills[k].cls === 'gunner') ?? true).toBe(true); }
    }
    expect([sets, fx]).toEqual([20, 4]);
  });
});
