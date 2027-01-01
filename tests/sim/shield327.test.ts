// BACKLOG 327 (SPEC M11 骑士的套装和史诗, 验收“通用套装”): the four 通用防具套 on a 骑士 change 重锤, 横扫, 冲锋 and 盾击. Each count (2, 3, 5) works and one piece fewer does not; the same pieces on
// the other four classes change theirs; what the info and the equipment say is the class's own and the numbers are the fight's.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { DOOR_STOP, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type BranchId, type SkillKey } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { endDojo, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { heroMoves } from '../../src/logic/heroClass';
import { setBranch } from '../../src/logic/branch';
import { setSpec, setsNow, skillCd } from '../../src/logic/sets';
import { pillarNow } from '../../src/logic/setForms';
import { setMove, pulledNow, seamShare, setFxOf } from '../../src/logic/setMoves';
import { kegNow, seamsNow } from '../../src/logic/shieldSets';
import { gearInfo, gearSkillLines, setEffect } from '../../src/logic/gearInfo';
import { giftNow, giftStore, giftUp } from '../../src/logic/gift';
import { boonMv, inChain } from '../../src/logic/boonMoves';
import { boons } from '../../src/logic/boons';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusOf } from '../../src/logic/status';
import { dojoStats } from '../../src/logic/dojoStats';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

const SETS = { nightwatch: 'maul', ash: 'swath', dawn: 'bash' } as const;
type SetId = keyof typeof SETS | 'brass';
const B = (id: SetId) => DEFAULT_DATA.sets[id].byCls!.knight.bonus, S = DEFAULT_DATA.skills, DASH = DEFAULT_DATA.moves.knight.dash, h = () => W.hero!;
function fresh(id: SetId, n: number, cls = 'knight', b: BranchId | null = null): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1;
  Object.assign(save, newSave(), { started: true, cleared: 8, lv: 40 }); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, pad: null, run: false }); hooks.writeSave = () => {};
  fixSeed(327); startDojo('town', true); if (cls !== 'swordsman') expect(setClass(cls)).toBe(cls); setBranch(b); W.ents = []; W.nums = []; W.projs = [];
  setHeroLv(40); setHeroSw({ learnAll: true });
  for (const i of W.D.equipment.flatMap((q, j) => (q.set === id ? [j] : [])).slice(0, n)) { save.bag.push({ id: i, lv: 0, fails: 0, new: false, lock: false }); save.worn[W.D.equipment[i].slot] = save.bag.length - 1; }
  tick(STEP); expect(setsNow()[id]?.n ?? 0).toBe(n);
  Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, hp: 1e6, maxHp: 1e6, mp: 1e5, maxMp: 1e5 }); for (const k in h().cds) h().cds[k] = 0;
}
beforeEach(() => { overrideRandom(() => 0.999); });
afterEach(() => { overrideRandom(null); fixSeed(null); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false }); });
function mon(dx: number, dy = 0, kind: 'skeleton' | 'golem' | 'boss' = 'skeleton'): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, kind === 'boss' ? 'hawk' : undefined); go(m, 'idle'); Object.assign(m, { hp: 1e8, maxHp: 1e8, inv: 0, cd: 99, face: dx > 0 ? -1 : 1, pdef: 0, mdef: 0, foe: { act: false } }); W.ents.push(m); return m;
}
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 4): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function cast(k: string): void { const c = h().cast; press(k as SkillKey); until(() => h().cast > c && h().mkey === k); }
const hits = (k: string): number => dojoStats().moves[k]?.hits ?? 0, hurt = (m: Mon): boolean => m.hp < m.maxHp, lost = (m: Mon): number => m.maxHp - m.hp;
/** Running, 普攻. */
function charge(): void { Object.assign(h(), { state: 'run' }); inp.pad = { x: h().face, y: 0, run: true }; tick(STEP); press('atk'); until(() => h().mkey === 'dash'); inp.pad = null; }

describe('每一档', () => {
  it.each(Object.entries(SETS) as [SetId, SkillKey][])('%s 2 件: the cooldown, one piece does nothing', (id, k) => {
    fresh(id, 1); const plain = skillCd(k, S[k].cd); fresh(id, 2); expect(skillCd(k, S[k].cd) / plain).toBeCloseTo(B(id)['2']!.cd!, 2);
  });
  it('巡夜者 3 件: the crack runs farther by as much, not with 2', () => {
    const at = (n: number): boolean[] => { fresh('nightwatch', n); const a = mon(225), b = mon(285); cast('maul'); until(free); return [hurt(a), hurt(b)]; }; expect(at(2)).toEqual([false, false]); expect(at(3)).toEqual([true, false]);
  });
  it('灰烬 3 件: 横扫 is wider before, behind and across, not with 2', () => {
    const at = (n: number): boolean[] => { fresh('ash', n); const a = mon(98), b = mon(-68), c = mon(20, 32); for (const m of [a, b, c]) m.km = 0; const x = h().x; cast('swath'); until(() => { h().x = x; return free(); }); return [hurt(a), hurt(b), hurt(c)]; };
    expect(at(2)).toEqual([false, false, false]); expect(at(3)).toEqual([true, true, true]);
  });
  it('黄铜 2 件: 冲锋 goes and pushes farther by as much; one piece does nothing', () => {
    const at = (n: number): [number, number] => { fresh('brass', n); const x = h().x; charge(); const x0 = h().x; until(() => h().mt >= 0.28 || h().state !== 'move'); const own = h().x - x0; fresh('brass', n); const m = mon(70); charge(); until(free); expect(x).toBe(400); return [own, m.x - 470]; };
    const a = at(1), b = at(2); expect(b[0] / a[0]).toBeGreaterThan(1.3); expect(b[0] / a[0]).toBeLessThan(1.5); expect(b[1]).toBeGreaterThan(a[1] + 15);
  });
  it('黄铜 3 件: into the wall twice as hard, the blow as it was; not with 2', () => {
    /** The wall's part, in multipliers, by the blow alone in the same pieces. */
    const at = (n: number): number => { fresh('brass', n); const a = mon(70); charge(); until(free); const u = lost(a) / DASH.hits![0].mult!; fresh('brass', n); h().x = DOOR_STOP - 70; const m = mon(40); game.doorOpen = false; charge(); until(free); expect(hits('dash')).toBe(2); return lost(m) / u - DASH.hits![0].mult!; };
    const w = DASH.ram!.wall.mult!; expect(Math.abs(at(2) - w)).toBeLessThan(0.15); expect(Math.abs(at(3) - w * 2)).toBeLessThan(0.15);
  });
  it('晨曦 3 件: 盾击 reaches farther, not with 2', () => {
    const at = (n: number): boolean => { fresh('dawn', n); const m = mon(92); cast('bash'); run(0.2); return hurt(m); }; expect(at(2)).toBe(false); expect(at(3)).toBe(true);
  });
});

describe('巡夜者 5 件: light in the crack', () => {
  const Q = B('nightwatch')['5']!.stomp!;
  it('pressed again after the landing, twice: no mana, the cooldown runs on, each one farther than the last and once on each; 霸体; with 4 pieces nothing', () => {
    fresh('nightwatch', 4); cast('maul'); until(() => h().slammed); run(0.3); press('maul'); run(0.4); expect(seamsNow()).toHaveLength(0);
    fresh('nightwatch', 5); const near = mon(120), far = mon(320), row = mon(150, 40), back = mon(-70); for (const m of [near, far, row, back]) m.km = 0; cast('maul'); until(() => h().slammed); run(0.2); const n0 = lost(near), mp = h().mp, cd = h().cds.maul!; expect(seamShare('maul')).toBeGreaterThan(0.5); expect([hurt(far), hurt(row)]).toEqual([false, false]);
    const one = (i: number): void => { const c = h().cast; press('maul'); until(() => h().cast > c); expect(setFxOf(h().move)).toEqual({ kind: 'stomp', i }); tick(STEP); expect(statusOf(h())).toBe('armor'); until(() => h().slammed); run(0.13); };
    const b0 = lost(back); one(0); run(0.06); const n1 = lost(near); expect(n1).toBeGreaterThan(n0); expect(hurt(far)).toBe(false); expect(near.z).toBeGreaterThan(0); near.z = 0; near.vz = 0; go(near, 'idle'); one(1); run(0.1); const n2 = lost(near); expect((n2 - n1) / (n1 - n0)).toBeCloseTo(Q.rings[1].mult / Q.rings[0].mult, 1); expect(hurt(far)).toBe(true); expect([hurt(row), lost(back)]).toEqual([false, b0]);
    expect(h().mp).toBeGreaterThanOrEqual(mp); expect(h().cds.maul!).toBeLessThan(cd); expect(h().cds.maul!).toBeGreaterThan(0); until(free); const c = h().cast; press('maul'); run(0.2); expect(h().cast).toBe(c);
  });
  it('the crack stays where it was: he turns round, the light runs the old way; too late, and it is over', () => {
    fresh('nightwatch', 5); cast('maul'); until(() => h().slammed); until(() => h().mt >= h().move!.cancel); inp.ax = -1; press('maul'); until(() => seamsNow().length > 0); inp.ax = 0; expect(seamsNow()[0]).toMatchObject({ face: 1, from: Q.seam!.from, to: Q.rings[0].r });
    fresh('nightwatch', 5); cast('maul'); until(() => h().slammed); run(Q.within + 0.1); expect(seamShare('maul')).toBe(0); const c = h().cast; press('maul'); run(0.2); expect(h().cast).toBe(c);
  });
  it('no farther than the shut door; nothing of it in the next room', () => {
    fresh('nightwatch', 5); game.doorOpen = false; h().x = DOOR_STOP - 150; cast('maul'); until(() => h().slammed); run(0.3); press('maul'); until(() => seamsNow().length > 0); expect(seamsNow()[0].to).toBeCloseTo(DOOR_STOP - seamsNow()[0].x, 0);
    fresh('nightwatch', 5); cast('maul'); until(() => h().slammed); endDojo(); game.dungeon = 0; enterRoom(0); expect(seamShare('maul')).toBe(0);
  });
});

describe('灰烬 5 件: he walks as he sweeps, and one more', () => {
  it('at his walk; the finisher draws those near before him, an elite half-way, a boss not, and is a 重击; with 4 pieces neither', () => {
    const far = (n: number): number => { fresh('ash', n); const x = h().x; inp.pad = { x: 1, y: 0, run: false }; cast('swath'); const x0 = h().x; run(0.6); inp.pad = null; expect(x0).toBeGreaterThanOrEqual(x); return h().x - x0; }; expect(far(5)).toBeGreaterThan(far(4) * 1.5);
    fresh('ash', 4); cast('swath'); until(() => h().mkey !== 'swath' || !!setFxOf(h().move)); expect(h().move).toBeNull();
    fresh('ash', 5); const a = mon(60), b = mon(-50), boss = mon(70, 12, 'boss'), off = mon(260); cast('swath'); until(() => setFxOf(h().move)?.kind === 'finish'); expect(h().move!.hits![0].heavy).toBe(true); run(0.05); expect(pulledNow().map((p) => p.m)).toEqual(expect.arrayContaining([a, b])); expect(pulledNow().find((p) => p.m === boss)?.k ?? 0).toBe(0);
    const la = lost(a), lb = lost(b); until(free); expect([lost(a) > la, lost(b) > lb, hurt(off)]).toEqual([true, true, false]);
  });
});

describe('黄铜 5 件: three kegs', () => {
  const K = B('brass')['5']!.kegs!, one = DASH.hits![0].mult!;
  /** What a blow of the plain 冲锋 takes, as the measure. */
  const unit = (): number => { fresh('brass', 4); const m = mon(70); charge(); until(free); expect(hits('dash')).toBe(1); return lost(m) / one; };
  it('the first he meets sets it off: three, each in the place of the blow, he and they go on; once more on whoever comes in the way', () => {
    const u = unit(); fresh('brass', 5); const m = mon(70), later = mon(190); charge(); until(() => kegNow(h()) === 0); const x = h().x; expect(h().mt).toBeLessThan(0.05); expect(lost(m) / u).toBeCloseTo(K.blast.mult!, 1); expect(hurt(later)).toBe(false); expect(statusOf(h())).toBe('armor');
    until(() => kegNow(h()) === 1); until(() => kegNow(h()) === 2); expect(h().x - x).toBeGreaterThan(K.dist * 1.7); expect(m.x).toBeGreaterThan(h().x); until(free); expect(hits('dash')).toBeGreaterThanOrEqual(4); expect(lost(m) / u).toBeCloseTo(K.blast.mult! * 3, 1); expect(hurt(later)).toBe(true);
  });
  it('nobody there: the run as it was; somebody at the tip of his blow is enough', () => {
    fresh('brass', 5); charge(); until(() => { expect(kegNow(h())).toBeNull(); return free(); }); fresh('brass', 5); charge(); until(() => h().mt > 0.2); const m = mon(60); until(free, 2); expect(hurt(m)).toBe(true); expect(hits('dash')).toBe(3);
  });
  it('a boss stops him: three on the spot; into the wall all three, and the wall once in all', () => {
    const u = unit(); fresh('brass', 5); const b = mon(90, 0, 'boss'); charge(); until(() => kegNow(h()) === 0); const x = h().x; until(free); expect(h().x - x).toBeLessThan(20); /* (the boss gives a little) */ expect(hits('dash')).toBe(3); expect(hurt(b)).toBe(true);
    fresh('brass', 5); game.doorOpen = false; h().x = DOOR_STOP - 80; const m = mon(40); charge(); until(free); expect(hits('dash')).toBe(4); expect(lost(m) / u).toBeCloseTo(K.blast.mult! * 3 + DASH.ram!.wall.mult! * 2, 0);
  });
  it('he stops with them thrown off the shield, staggered yet: no nearer than after the plain blow', () => {
    for (const n of [4, 5]) { fresh('brass', n); const ms = [0, 6, 12].map((d) => mon(70 + d, d / 3)); charge(); until(free); for (const m of ms) { const off = (m.x - h().x) * h().face; expect(off, `${n}`).toBeGreaterThan(n === 5 ? 18 : 0); if (n === 5) expect(m.stun).toBeGreaterThan(0.05); } }
  });
  it('he can roll out of it between two, or go on with a skill; 普攻 does not cut it; held the other way he does not turn', () => {
    fresh('brass', 5); mon(70); charge(); until(() => kegNow(h()) === 0); press('roll'); until(() => h().mkey === 'roll'); expect(hits('dash')).toBe(1);
    fresh('brass', 5); mon(70); charge(); until(() => kegNow(h()) === 0); press('bash'); until(() => h().mkey === 'bash'); expect(hits('dash')).toBe(1);
    fresh('brass', 5); mon(70); charge(); until(() => kegNow(h()) === 0); inp.pad = { x: -1, y: 0, run: false }; inp.held.atk = true; let n = 0; until(() => { if (h().mkey === 'dash') { n = Math.max(n, kegNow(h()) ?? 0); expect(h().face).toBe(1); } return h().mkey !== 'dash'; }); inp.pad = null; inp.held.atk = false; expect(n).toBe(2);
  });
  it('连冲 after the last: another, its kegs the less', () => {
const u = unit(); fresh('brass', 5); boons.dojo = ['dashChain']; const m = mon(70); charge(); until(() => kegNow(h()) === 2); press('atk'); until(() => h().mt > 0.05 && boonMv.chain === 0); expect(boonMv.chain).toBe(0); until(() => h().mt >= h().move!.cancel); const n = lost(m); press('atk'); until(() => boonMv.chain === 1); until(() => kegNow(h()) === 0); expect(inChain(h())).toBe(true); expect((lost(m) - n) / u).toBeCloseTo(K.blast.mult! * DEFAULT_DATA.well.boons.dashChain.mult, 1); boons.dojo = [];
  });
  it('the 夜罚者’s 掠过 is no 冲锋: no kegs', () => {
    fresh('brass', 5, 'knight', 'judge'); const D = W.D.moves.knight; expect(setMove('dash', D.night.dash)).toBe(D.night.dash); expect((setMove('dash', D.dash) as { kegs?: object }).kegs).toBeTruthy();
  });
});

describe('晨曦 5 件: a pillar', () => {
  it('drags those around to it, a boss not, and throws them up, with what is on the shield; with 4 pieces none', () => {
    fresh('dawn', 4); cast('bash'); run(0.1); expect(pillarNow()).toBeNull();
    fresh('dawn', 5); const a = mon(120), b = mon(-50); cast('bash'); run(0.1); expect(pillarNow()).not.toBeNull(); expect(a.x).toBeLessThan(520); run(0.12); expect([hurt(a), hurt(b)]).toEqual([true, true]); expect(Math.min(a.z, b.z)).toBeGreaterThan(0); const plain = lost(a); expect(h().move!.hits![0].heavy).toBe(true);
    fresh('dawn', 5); const m = mon(60); giftStore(4, true); const more = giftNow()!.more; expect(more).toBeGreaterThan(0); cast('bash'); run(0.25); expect(lost(m) / plain).toBeCloseTo((2.1 + more) / 2.1, 0); expect(giftNow()!.v).toBe(0); expect(h().move!.hits![0]).toMatchObject({ punish: true, daze: S.bash.hits![0].daze });
    for (const dx of [0, -15]) { fresh('dawn', 5); const o = mon(dx, 0, 'boss'); cast('bash'); run(0.3); expect(hurt(o), String(dx)).toBe(true); }
  });
});

describe('别的职业和说明', () => {
  it.each(['nightwatch', 'ash', 'brass', 'dawn'] as const)('%s on the other four classes changes theirs', (id) => {
    const s = DEFAULT_DATA.sets[id]; for (const [cls, skill] of [['swordsman', s.skill], ...(['gunner', 'mage', 'assassin'] as const).map((c) => [c, s.byCls![c].skill]), ['knight', s.byCls!.knight.skill]] as const) { fresh(id, 5, cls); expect(setSpec(id)!.skill).toBe(skill); expect(setsNow()[id]).toEqual({ n: 5, on: 5 }); }
    for (const c of ['swordsman', 'gunner', 'mage', 'assassin']) { fresh('brass', 5, c); const d = heroMoves().dash; expect(setMove('dash', d), c).toBe(d); }
    fresh('brass', 5); expect(setSpec('brass')).toMatchObject({ move: 'dash' });
  });
  it('the words are STORY.md’s, with the numbers of the data', () => {
    const md = fs.readFileSync('docs/STORY.md', 'utf8'); fresh('nightwatch', 5);
    for (const id of ['nightwatch', 'ash', 'brass', 'dawn']) { const row = md.split('\n').find((l) => l.startsWith(`| ${W.D.sets[id].name}（骑士） |`))!.split('|').slice(2, 5).map((c) => c.trim().split(' / ')); expect([2, 3, 5].map((c) => TXT.gear.setsByCls.knight[id][String(c) as '2'])).toEqual(row); for (const c of [2, 3, 5]) expect(setEffect(id, c)).not.toMatch(/[{}]|NaN|undefined/); }
    expect(setEffect('brass', 5)).toContain('3 段'); expect(setEffect('nightwatch', 2)).toContain('25%');
  });
  it('the skill info: the parts as the set makes them, its lines; 黄铜’s stand with 冲锋; no 黄铜 piece asks for a skill on the bar', () => {
    const parts = (k: SkillKey): [string, number, number][] => skillInfo(k)!.parts.map((p) => [p.part, p.mult, p.n]), T = TXT.tip.parts;
    fresh('nightwatch', 5); expect(parts('maul')).toEqual([[T.shield, 3.2, 1], [T.split, 1.2, 1], [T.seam1, 2, 1], [T.seam2, 2.6, 1]]); expect(gearSkillLines('maul').join()).toContain('「巡夜者」5 件');
    fresh('ash', 5); expect(parts('swath').at(-1)).toEqual([T.finish, 2.4, 1]); fresh('dawn', 5); expect(parts('bash')).toEqual([[T.pillar, 2.1, 1]]); giftStore(4, true); expect(skillInfo('bash')!.lines.map((l) => l.text).join()).toContain(`${Math.round(giftUp({ hits: [{ mult: 2.1, gift: true } as never] }) * 100)}%`);
    fresh('brass', 5); expect(gearSkillLines('dash').join()).toContain('「黄铜」5 件'); const q = W.D.equipment.find((e) => e.set === 'brass')!; expect(gearInfo(q).lines.some((l) => l.miss)).toBe(false); fresh('brass', 1); expect(gearSkillLines('dash')).toEqual([]);
  });
});
