// BACKLOG 214 (SPEC M8 枪手技能总表 重炮手, docs/CLASS.md): 重炮手's three of chapter two. 加特林 goes on while the key is held and what
// ends it; 迫击炮's five shells and where they come down; 星光炮's charge, faster the hotter, and its light; their heat, whose they are,
// their words, the save, the bots.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, VW } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch, skillSpec } from '../../src/logic/branch';
import { heatNow, setHeat } from '../../src/logic/heat';
import { chargeNow } from '../../src/logic/draw';
import { statusOf } from '../../src/logic/status';
import { coreSkill } from '../../src/logic/chapter';
import { gunPick } from '../../src/logic/gunBot';
import { heroStats } from '../../src/logic/heroStats';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { STEPS, upgrade } from '../../src/logic/saveVersion';
import type { Mon, MortarProj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, G = S.gatling, M = S.mortar.barrage!, C = S.starCannon.charge!;
const hero = () => W.hero!, heat = (): number => heatNow()!.v;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
function fresh(b: BranchId | null = 'cannon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {};
  Object.assign(save, newSave('gunner'), { started: true, lv: 30 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e4, maxMp: 1e4 }); overrideRandom(() => 0.5);
}
function foe(x: number, y = 224): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0 }); W.ents.push(m); return m; }
const lost = (m: Mon): number => 1e9 - m.hp;
/** Presses `k` and keeps it down. */
function down(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; inp.held[k] = true; press(k as 'atk'); tick(STEP); }
const up = (k: string): void => { inp.held[k] = false; };
const walk = (x: number): void => { inp.pad = x ? { x, y: 0, run: false } : null; };
/** 星光炮 held for `s` s, let go and played out; what it took off an enemy `d` px ahead. */
function star(s: number, d = 100, v = 0): number { fresh(); const m = foe(300 + d); setHeat(v); down('starCannon'); run(s); up('starCannon'); m.x = 300 + d; m.y = 224; run(0.3); return lost(m); }

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('加特林', () => {
  it('fires for as long as the key is down, one every 0.07 s after spinning up; let go, it ends that very step and its 霸体 with it', () => {
    down('gatling'); run(0.15); expect(W.projs).toHaveLength(0); let n = 0; const seen = new Set<object>();
    for (let i = 0; i < 120; i++) { tick(STEP); for (const p of W.projs) if (!seen.has(p)) { seen.add(p); n++; } expect(hero().mkey).toBe('gatling'); expect(statusOf(hero())).toBe('armor'); }
    expect(n).toBeGreaterThanOrEqual(27); expect(n).toBeLessThanOrEqual(30);
    up('gatling'); tick(STEP); expect(hero().mkey).toBeNull(); expect(statusOf(hero())).toBeNull(); const k = W.projs.length; run(0.3); expect(W.projs.length).toBeLessThan(k);
  });
  it('a tap still fires a few; the cooldown runs only once it is over', () => {
    down('gatling'); up('gatling'); run(0.2); expect(hero().mkey).toBe('gatling'); run(0.2); expect(hero().mkey).toBeNull(); expect(W.projs.length).toBeGreaterThanOrEqual(2);
    hero().cds.gatling = 0; down('gatling'); run(2); expect(hero().cds.gatling).toBeCloseTo(G.cd, 5); up('gatling'); run(1); expect(hero().cds.gatling).toBeCloseTo(G.cd - 1, 1);
  });
  it('costs its mana a second and stops with none left; heats 14 a second and stops as it locks', () => {
    hero().mp = hero().maxMp = heroStats().mp; const mp = hero().mp, back = heroStats().mpRegen; down('gatling'); expect(mp - hero().mp).toBeCloseTo(G.mp, 0); run(1); const m0 = hero().mp; run(2); expect(m0 - hero().mp).toBeCloseTo((G.mp - back) * 2, 0); expect(G.mp, 'more than comes back by itself').toBeGreaterThan(back);
    expect(heat()).toBeGreaterThan(14 * 2.6); expect(heat()).toBeLessThan(14 * 3);
    hero().mp = 1; run(0.3); expect(hero().mkey).toBeNull(); expect(inp.held.gatling).toBe(true);
    fresh(); setHeat(95); down('gatling'); run(1.2); expect(heatNow()!.lock).toBeGreaterThan(0); expect(hero().mkey).toBeNull(); expect(runStats().branch.overheats).toBe(1);
  });
  it('walks slowly on, back too, without turning; 后跳 ends it; a blow does not', () => {
    down('gatling'); walk(1); run(1); expect(hero().x - 300).toBeGreaterThan(28); expect(hero().x - 300).toBeLessThan(40);
    walk(-1); run(0.5); expect(hero().face).toBe(1); expect(hero().x).toBeLessThan(330); walk(0);
    hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); tick(STEP); expect(hero().mkey).toBe('gatling');
    press('back'); run(0.1); expect(hero().mkey).toBe('back');
  });
  it('strikes the first in the row, not beyond its reach; held for a minute nothing breaks', () => {
    const s = foe(380); down('gatling'); run(0.6); let white = 0; for (let i = 0; i < 60; i++) { tick(STEP); s.x = 380; if (s.flash > 0.06) white++; /* what is drawn white (render/scene.ts) */ } expect(white, 'not white half the time').toBeLessThan(30); expect(white).toBeGreaterThan(5); fresh();
    const a = foe(380), b = foe(440), c = foe(600); down('gatling'); for (let i = 0; i < 60; i++) { tick(STEP); a.x = 380; b.x = 440; c.x = 600; } expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBe(0); expect(lost(c)).toBe(0);
    for (let i = 0; i < 3600; i++) { tick(STEP); a.x = 380; setHeat(20); hero().mp = 1e4; expect(Number.isFinite(hero().x)).toBe(true); } expect(hero().mkey).toBe('gatling'); expect(W.projs.length).toBeLessThan(12); expect(W.parts.length).toBeLessThanOrEqual(420); up('gatling');
  });
});

describe('迫击炮', () => {
  const shells = (): MortarProj[] => W.projs.filter((p): p is MortarProj => p.k === 'mortar');
  it('five shells, the first down at 1.0 s, the others 0.14 s apart, round the nearest enemy 60 to 320 px in front, on its row', () => {
    foe(330); const m = foe(500, 240); foe(560); down('mortar'); up('mortar'); run(0.32); expect(shells().map((p) => p.x - shells()[2].x)).toEqual([-60, -25, 0, 30, 65]); expect(Math.abs(shells()[2].x - m.x)).toBeLessThan(4); expect(shells().every((p) => Math.abs(p.y - m.y) < 4)).toBe(true);
    const at = shells().map((p) => hero().mt + p.T - p.t); [1, 1.14, 1.28, 1.42, 1.56].forEach((t, i) => expect(Math.abs(at[i] - t), `shell ${i}`).toBeLessThan(0.03)); // (the move's clock)
    const left: number[] = []; for (let i = 0; i < 100; i++) { tick(STEP); if (shells().length !== left.at(-1)) left.push(shells().length); } expect(left).toEqual([5, 4, 3, 2, 1, 0]); expect(lost(m)).toBeGreaterThan(0);
  });
  it('nobody that far: 170 px ahead, the way faced; each shell strikes everyone in its circle once and nobody outside', () => {
    hero().face = -1; down('mortar'); run(0.32); expect(shells()[2].x).toBeCloseTo(130, 0);
    for (const d of [35, 55]) { fresh(); const c = foe(300 + d); down('mortar'); run(0.32); expect(Math.abs(shells()[2].x - c.x), `only one ${d} px off`).toBeLessThan(4); run(1.4); expect(lost(c)).toBeGreaterThan(0); }
    fresh(); W.D.skills.mortar.barrage!.at = [0]; const m = foe(470), n = foe(490), far = foe(470 + M.r + 30); down('mortar'); run(0.4); Object.assign(m, { x: 470 }); run(0.8); expect(lost(m)).toBeGreaterThan(0); expect(lost(n)).toBe(lost(m)); expect(lost(far)).toBe(0); expect(runStats().moves.mortar.uses).toBe(1);
  });
  it('heats 24 as it is fired; the hero is free again before they land', () => { down('mortar'); run(0.2); expect(heat()).toBe(0); run(0.2); expect(heat()).toBeCloseTo(24, 0); run(0.4); expect(hero().state).toBe('idle'); expect(shells()).toHaveLength(5); });
});

describe('星光炮', () => {
  it('fills in 1.4 s cold, up to twice as fast hot; held on, it goes 0.8 s after it is full', () => {
    const full = (v: number): number => { fresh(); setHeat(v); down('starCannon'); let t = STEP; while (chargeNow() && !chargeNow()!.full && t < 5) { tick(STEP); t += STEP; } return t; };
    expect(full(0)).toBeCloseTo(C.full, 1); expect(full(50)).toBeCloseTo(C.full / 1.5, 1); expect(full(99)).toBeCloseTo(C.full / 1.99, 1);
    fresh(); down('starCannon'); run(2.1); expect(hero().state).toBe('charge'); run(0.2); expect(hero().mkey).toBe('starCannon');
  });
  it('the longer it was held the harder; right across the picture, through everyone in the row, a 重击', () => {
    const tap = star(0), half = star(0.7), all = star(1.5); expect(half).toBeGreaterThan(tap * 1.4); expect(all / tap).toBeCloseTo(C.mult[1] / C.mult[0], 0); expect(star(1.5, VW)).toBeGreaterThan(0);
    fresh(); const a = foe(340), b = foe(420), off = foe(420, 224 + 30), back = foe(240); down('starCannon'); run(1.5); up('starCannon'); run(0.3); expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBe(lost(a)); expect(lost(off)).toBe(0); expect(lost(back)).toBe(0);
    fresh(); const boss = makeMon('boss', 400, 224, 'hawk'); W.ents.push(boss); go(boss, 'wind'); boss.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; boss.inv = 0; down('starCannon'); run(0.9); up('starCannon'); /* held past half: only then a 重击 (BACKLOG 242) */ go(boss, 'wind'); boss.brkCd = 0; let seen = false; for (let i = 0; i < 20; i++) { tick(STEP); seen ||= boss.state === 'interrupted'; } expect(seen).toBe(true);
  });
  it('is armoured while it charges (拔刀术 is not) and as it goes; a blow then does not break it', () => {
    down('starCannon'); run(0.5); expect(statusOf(hero())).toBe('armor'); hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); tick(STEP); expect(hero().state).toBe('charge');
    up('starCannon'); tick(STEP); expect(statusOf(hero())).toBe('armor');
    Object.assign(save, { cls: 'swordsman' }); setBranch('saint'); Object.assign(hero(), { state: 'idle', move: null, mkey: null }); down('draw'); run(0.1); expect(hero().state).toBe('charge'); expect(statusOf(hero())).toBeNull();
  });
  it('heats 30 once it has struck: the one that fills the heat still has its bonus', () => {
    down('starCannon'); up('starCannon'); run(0.2); expect(heat()).toBeCloseTo(30, 0);
    expect(star(0.02, 100, 99)).toBeGreaterThan(star(0.02) * 1.35); expect(heatNow()!.lock).toBe(0); star(0.02, 100, 99); expect(heatNow()!.lock).toBeGreaterThan(0);
  });
});

describe('whose they are, their words, the save, the bots', () => {
  it('the cores of 王道关, 星塔, 审判庭地牢 teach them to 重炮手, and nobody else; locked by 过热 like the other 重火器', () => {
    const ks = ['gatling', 'mortar', 'starCannon'] as const;
    (['reynard', 'cyrus', 'victor'] as const).forEach((b, i) => { expect(coreSkill(W.D.bosses[b], 'cannon', 'gunner')).toBe(ks[i]); expect(ks).not.toContain(coreSkill(W.D.bosses[b], 'pistol', 'gunner')); expect(coreSkill(W.D.bosses[b], 'blood', 'swordsman')).toBe(DEFAULT_DATA.bosses[b].skill![('blood') as never]); });
    setHeat(90); down('bigShot'); up('bigShot'); run(0.7); expect(heatNow()!.lock).toBeGreaterThan(0); for (const k of ks) { down(k); up(k); expect(hero().state, k).toBe('idle'); expect(hero().cds[k]).toBe(0); }
    setBranch('clock'); for (const k of ks) { down(k); up(k); expect(hero().state, k).toBe('idle'); }
  });
  it('the skill info says what the fight does', () => {
    const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
    expect(text('gatling')).toEqual(expect.arrayContaining(['来源：王道关首领的星核', '扛起来扫射，能慢慢往前压。', '按住一直打，松手就停。', '每秒热量 +14。', '过热、没魔力，就停。', '每秒消耗魔力：20', '霸体：整个动作']));
    expect(text('mortar')).toEqual(expect.arrayContaining(['往前方远处砸 5 发炮弹。', '每次热量 +24。', '前面有敌人，就砸在它身上。'])); expect(skillInfo('mortar')!.parts.map((p) => [p.part, p.n])).toEqual([['炮弹', 5]]);
    expect(text('starCannon')).toEqual(expect.arrayContaining(['射出一道贯穿全屏的光柱。', '蓄到一半以上，才算重击。', '身上越热，蓄得越快。', '后跳、翻滚能断掉蓄力。', '每次热量 +30。', '蓄力：按住最长 2.2 秒，松手开火。', '霸体：整个动作'])); expect(text('starCannon').join()).not.toContain('出刀');
    const p = skillInfo('starCannon')!.parts; expect(p[0].dmg).toBe(star(0)); const all = star(1.6); expect(Math.abs(p[1].dmg - all)).toBeLessThanOrEqual(1);
  });
  it('version 10 to 11 writes only the number', () => { const r = { v: 10, slots: [{ cls: 'gunner', lv: 30, cleared: 5, bar: [null], fresh: [] }] }; expect(upgrade(r, 10, STEPS.slice(0, 11))).toEqual({ ...r, v: 11 }); });
  it('the bots: 星光炮 once hot, 迫击炮 on a few far off, 加特林 for as long as the heat leaves room, let go by itself', () => {
    for (const k of Object.keys(S)) if (!['gatling', 'mortar', 'starCannon'].includes(k)) hero().cds[k] = 99;
    foe(450); foe(470); expect(gunPick(hero())).toBe('mortar'); setHeat(S.starCannon.bot!.hot); expect(gunPick(hero())).toBe('starCannon'); hero().cds.mortar = 9; setHeat(0); expect(gunPick(hero())).toBe('gatling');
    press('gatling' as 'atk'); run(1); expect(hero().mkey).toBe('gatling'); run(2); expect(hero().mkey).toBeNull(); expect(heat()).toBeGreaterThan(20); expect(heat()).toBeLessThan(35);
    hero().cds.gatling = 0; setHeat(95); expect(gunPick(hero())).toBeNull(); expect(skillSpec('gatling')!.cat).toBe('heavy');
  });
});
