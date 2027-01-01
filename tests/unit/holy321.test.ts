// BACKLOG 321 (SPEC M11 9., 验收·圣骑士): 圣能 by real presses of 祈祷: stage by stage, paid for one by one, each running out by itself; what puts them out and what does not; what they do to his blows and to those
// he takes, the ray with all three on, 审判之锤's small hammers, 复苏's more; what the boxes say.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { beatHeal, fallsNow, heldNow } from '../../src/logic/held';
import { holyNow, setStages, stageTime } from '../../src/logic/holy';
import { setWard } from '../../src/logic/aegis';
import { setBranch, skillSpec } from '../../src/logic/branch';
import { tidyLayout } from '../../src/logic/skillbar';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { statusOf } from '../../src/logic/status';
import { faithTime, heroUp } from '../../src/logic/damage';
import { heroStats } from '../../src/logic/heroStats';
import { dojoStats } from '../../src/logic/dojoStats';
import { runStats } from '../../src/logic/stats';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, C = D.branches.paladin.core!.holy!, P = D.skills.pray, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!, n = (): number => holyNow()!.n;
function hall(branch: 'paladin' | null = 'paladin'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(20); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true }); save.bar = tidyLayout(); if (branch) save.bar[13] = 'sunder'; /* (another branch's is not on it by itself) */
  for (const e of posts()) e.remove = true; steps(1); h().x = 300; h().inv = 0; h().maxHp = h().hp = 1e6;
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9, km: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
const start = (k: string): void => { h().cds[k] = 0; inp.held[k as 'atk'] = true; press(k as never); until(() => h().state === 'charge'); };
const drop = (k: string): void => { inp.held[k as 'atk'] = false; };
const pray = (stages: number): void => { start('pray'); until(() => heldNow()!.n >= stages); drop('pray'); until(free); };
const blow = (m: Mon, mult = 0.01): boolean => hitTarget(m, h(), { mult, stun: 0.3 }, m.x);

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('祈祷', () => {
  it('a stage every half second once he is down, three at the most; what is on stays when he gets up; the cooldown from then on', () => {
    start('pray'); expect(n()).toBe(0); expect(until(() => n() === 1)).toBeCloseTo(0.62, 1); expect(until(() => n() === 2)).toBeCloseTo(0.5, 1); expect(until(() => n() === 3)).toBeCloseTo(0.5, 1);
    secs(0.6); expect([n(), heldNow()!.n, h().state]).toEqual([3, 4, 'charge']); expect(h().cds.pray).toBeCloseTo(P.cd, 5); expect(statusOf(h())).toBeNull(); drop('pray'); expect(until(free)).toBeLessThan(0.2); expect(n()).toBe(3); secs(0.5); expect(h().cds.pray).toBeLessThan(P.cd - 0.4); expect(runStats().branch.beats).toBe(4);
  });
  it('each beat costs its own MP; with none left he gets up', () => {
    h().mp = h().maxMp = 1000; W.D.growth.derive.mpRegen = { base: 0, perLv: 0 }; start('pray'); expect(h().mp).toBeCloseTo(1000 - P.mp, 0); until(() => n() === 1); expect(h().mp).toBeCloseTo(1000 - P.mp, 0); until(() => n() === 3); expect(h().mp).toBeCloseTo(1000 - 3 * P.mp, 0); drop('pray'); until(free);
    setStages(0); h().mp = P.mp * 2 + 1; start('pray'); until(free); expect(n()).toBe(2); expect(h().mp).toBeLessThan(P.mp);
  });
  it('let go before the first beat: nothing; 施放速度 makes it quicker', () => { start('pray'); secs(0.3); drop('pray'); until(free); expect(n()).toBe(0); setAttrs({ patk: 1000, cspd: 1 }); start('pray'); expect(until(() => n() === 1)).toBeCloseTo(0.31, 1); });
  it('举盾, 后跳 and 前滚翻 at any moment, and what is on stays', () => {
    for (const b of ['guard', 'back', 'roll'] as const) { hall(); start('pray'); until(() => n() === 2); inp.held.guard = b === 'guard'; press(b); steps(2); expect([h().state, heldNow(), n()], b).toEqual([b === 'guard' ? 'guard' : 'move', null, 2]); inp.held.guard = false; drop('pray'); }
  });
  it('of no other branch: no stages before 转职', () => { hall(null); expect(holyNow()).toBeNull(); expect(heroUp(null, 'atk1')).toBe(0); setStages(3); expect(holyNow()).toBeNull(); });
});

describe('what puts them out', () => {
  it('HP lost to a blow in the middle of it: all of them; the same blow when he is not praying: none', () => {
    const m = foe(200); pray(3); blow(m); expect(n()).toBe(3); until(free); start('pray'); secs(0.2); expect(blow(m)).toBe(true); expect([n(), holyNow()!.out, runStats().branch.snuffed]).toEqual([0, 3, 1]); secs(0.2); expect(heldNow()).toBeNull();
  });
  it('two blows in one step put them out once; with none on there is nothing to put out', () => {
    const a = foe(200), b = foe(-200); setStages(3); start('pray'); secs(0.2); blow(a); blow(b); expect([n(), holyNow()!.out, runStats().branch.snuffed]).toEqual([0, 3, 1]); drop('pray'); until(free); start('pray'); secs(0.2); blow(a); expect([holyNow()!.out, runStats().branch.snuffed]).toEqual([3, 1]); secs(0.2); expect(heldNow()).toBeNull();
  });
  it('missed, or through his 无敌: he goes on', () => {
    const m = foe(200); start('pray'); until(() => n() === 2); m.hit = -1e9; overrideRandom(() => 0.999999); W.D.growth.dodge.min = 0; expect(blow(m)).toBe(false); m.hit = 1e9; h().inv = 1; expect(blow(m)).toBe(false); steps(3); expect([n(), h().state]).toEqual([2, 'charge']);
  });
  it('held off behind the shield, 完美 or not', () => {
    for (const wait of [0.02, 0.4]) { hall(); const m = foe(60); start('pray'); until(() => n() === 2); const hp = h().hp; inp.held.guard = true; press('guard'); secs(wait); blow(m, 1); steps(2); expect(n(), String(wait)).toBe(2); if (wait > 0.1) expect(h().hp).toBeLessThan(hp); inp.held.guard = false; drop('pray'); }
  });
  it('a ward that takes all of it; one that breaks under it lets them go out', () => {
    const m = foe(200); start('pray'); until(() => n() === 2); setWard(1e6); const hp = h().hp; blow(m); expect([n(), h().hp]).toEqual([2, hp]); drop('pray'); until(free, 2); start('pray'); setWard(1); blow(m, 1); expect(n()).toBe(0); expect(h().hp).toBeLessThan(hp);
  });
  it('what eats at him by itself: HP gone, no blow', () => { start('pray'); until(() => n() === 2); h().hp -= 500; steps(5); expect([n(), h().state]).toEqual([2, 'charge']); });
});

describe('圣能', () => {
  it('each on its own time (信仰 makes it longer), the oldest first; held on with all three, the oldest is as good as new', () => {
    const T = stageTime(C); expect(T).toBeCloseTo(faithTime(C.time, heroStats().fai), 6); expect(T).toBeGreaterThan(C.time); pray(3); const a = holyNow()!.left; expect(until(() => n() === 2, 20)).toBeCloseTo(a, 1); expect(until(() => n() === 1)).toBeCloseTo(0.5, 1); expect(until(() => n() === 0)).toBeCloseTo(0.5, 1);
    setStages(3); secs(6); start('pray'); until(() => heldNow()!.n === 3); expect(holyNow()!.left).toBeGreaterThan(T - 1.2); expect(n()).toBe(3);
  });
  it('one beat renews every stage there is, and they still go out one by one', () => {
    const T = stageTime(C); setStages(3); secs(T - 1.5); expect(n()).toBe(3); start('pray'); until(() => heldNow()!.n === 1); drop('pray'); until(free); expect(n()).toBe(3); secs(T - 1.6); expect(n()).toBe(3); until(() => n() === 2); expect(until(() => n() === 1)).toBeCloseTo(C.gap, 1);
    setStages(2); secs(T - 1.5); start('pray'); until(() => heldNow()!.n === 1); expect(n()).toBe(3); expect(holyNow()!.left).toBeCloseTo(T - 2 * C.gap, 1);
  });
  it('举盾 pressed while it cools and kept down: up as soon as it can be, out of 祈祷', () => { h().cds.guard = 0.6; start('pray'); inp.held.guard = true; press('guard'); secs(0.4); expect(h().state).toBe('charge'); secs(0.3); expect([h().state, heldNow()]).toEqual(['guard', null]); });
  it.each(['pray', 'lightHammer', 'revive'])('%s with the key of 举盾 down since before it: to its end', (k) => {
    for (const cool of [0, 0.3]) { hall(); h().cds.guard = cool; inp.held.guard = true; h().cds[k] = 0; inp.held[k as 'atk'] = true; press(k as never); until(() => h().state === 'charge'); secs(1.1); expect([h().state, heldNow()?.k], String(cool)).toEqual(['charge', k]); inp.held.guard = false; drop(k); until(free); }
  });
  it('more dealt and less taken for each; none of it for another branch\'s skill', () => {
    const m = foe(200), took = (k: number): number => { setStages(k); const hp = h().hp; blow(m, 10); const v = hp - h().hp; until(free); return v; }, t0 = took(0);
    for (const k of [0, 1, 2, 3]) { setStages(k); expect(heroUp(null, 'atk1')).toBeCloseTo(k * C.up, 6); expect(heroUp(null, 'lightHammer')).toBeCloseTo(k * C.up, 6); expect(heroUp(null, 'sunder')).toBe(0); expect(took(k) / t0).toBeCloseTo(1 - k * C.taken, 2); }
  });
  const swing = (k: number, skill?: string): { dmg: number; rays: number; hits: number; combo: number } => { hall(); const m = foe(34); setStages(k); if (skill) { h().cds[skill] = 0; press(skill as never); } else press('atk'); until(() => h().state === 'move'); until(free); secs(0.2); const s = dojoStats().moves; return { dmg: lost(m), rays: s.holy?.hits ?? 0, hits: s[skill ?? 'atk1']?.hits ?? 0, combo: game.combo }; };
  it('with three, a ray after each blow, 0.05 s later: one, which brings no other and is no blow in the count', () => {
    const two = swing(2), all = swing(3); expect([two.rays, two.hits, all.rays, all.hits, all.combo]).toEqual([0, 1, 1, 1, 1]); expect(all.dmg / two.dmg).toBeCloseTo((1 + C.ray.mult / D.moves.knight.atk1.hits![0].mult!) * (1 + 3 * C.up) / (1 + 2 * C.up), 1);
    hall(); const m = foe(34); setStages(3); press('atk'); until(() => lost(m) > 0); const d = lost(m), t = game.atime; until(() => lost(m) > d); expect(game.atime - t).toBeCloseTo(C.ray.after, 1); // (the hit-stop is not in it)
  });
  it('横扫: three blows, three rays; 破甲斩: none', () => { expect(swing(3, 'swath')).toMatchObject({ hits: 3, rays: 3 }); expect(swing(3, 'sunder')).toMatchObject({ hits: 1, rays: 0 }); });
  it('a ray neither staggers nor breaks a boss\'s wind-up', () => { const b = foe(34, 'boss', 0, 'hawk'); setStages(3); press('atk'); until(() => lost(b) > 0); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; const d = lost(b); until(() => lost(b) > d); expect(b.state).toBe('wind'); });
  it('审判之锤: a small one beside it for each stage, no 重击; 复苏: more with each beat; neither before 转职', () => {
    const K = D.skills.lightHammer.hammer!, one = (k: number): { n: number; heavy: boolean[]; at: number[] } => { setStages(k); start('lightHammer'); secs(0.3); drop('lightHammer'); until(() => fallsNow().length > 0); const f = fallsNow().map((q) => q), x = f[0].x; until(() => !fallsNow().length); until(free); return { n: f.length, heavy: f.slice(1).map((q) => q.heavy), at: f.slice(1).map((q) => Math.round(q.x - x)) }; };
    for (const k of [0, 1, 2, 3]) { const q = one(k); expect(q.n).toBe(1 + k); expect(q.at).toEqual(K.side.at.slice(0, k)); expect(q.heavy.some(Boolean)).toBe(false); }
    setStages(0); const m = foe(K.plain + K.side.at[0] + 20, 'skeleton', 0); m.y = h().y; const B = D.skills.revive.beat!; expect(beatHeal(B, 3) / beatHeal(B)).toBeCloseTo((B.heal + 3 * B.holy) / B.heal, 6); m.remove = true;
    setStages(3); h().hp = 1000; start('revive'); until(() => heldNow()!.n === 1); expect(h().hp).toBeCloseTo(1000 + 1e6 * beatHeal(B, 3), -1); expect(n()).toBe(3); blow(foe(200)); secs(0.2); expect([heldNow(), n()]).toEqual([null, 3]); // (it is no 祈祷: they stay)
    hall(null); start('lightHammer'); secs(0.3); drop('lightHammer'); until(() => fallsNow().length > 0); expect(fallsNow()).toHaveLength(1);
  });
});

describe('what is said of it', () => {
  const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
  it('祈祷, 审判之锤, 复苏, the ray as the last line of what strikes; another branch\'s has none', () => {
    expect(text('pray')).toEqual(expect.arrayContaining(['圣骑士 · 圣光', '来源：拜师时雷纳德教', '按住，每 0.5 秒圣能升一阶，最多三阶。', '挨打掉了血，圣能全灭。', '举盾能接住，圣能不灭。', '松手就停，升上去的留着。', '每一拍都花一次魔力，不够就站起来。']));
    expect(text('lightHammer')).toEqual(expect.arrayContaining(['圣能每一阶，多落一柄小锤。', '圣能三阶，每一下多一道光：25%。'])); expect(text('revive').some((l) => l.startsWith('圣能每一阶，每拍多回 '))).toBe(true); expect(text('revive').join()).not.toContain('多一道光'); expect(text('swath')).toContain('圣能三阶，每一下多一道光：25%。'); expect(text('sunder').join()).not.toContain('圣能');
    setAttrs({ patk: 1000, cspd: 1 }); expect(text('pray')).toContain('按住，每 0.25 秒圣能升一阶，最多三阶。');
    hall(null); for (const k of ['lightHammer', 'revive', 'swath']) expect(text(k).join(), k).not.toContain('圣能');
  });
  it('the HUD\'s box and the passive\'s: the fight\'s own numbers', () => {
    const at = (): string[] => statusInfo({ id: 'holy' })!.lines.map((l) => l.text); expect(at()).toEqual(['没有圣能。停下来祈祷。']); setStages(2); expect(at()).toEqual([`圣能 2 阶，下一阶还留 ${Math.ceil(holyNow()!.left)} 秒。`, '伤害 +16%，挨打少 12%。']);
    const l = passiveInfo('paladin', '圣能')!.lines.map((q) => q.text).join('\n'); expect(l).toContain('每一阶，伤害 +8%，挨打少 6%。'); expect(l).not.toContain('{'); expect(skillSpec('pray')!.held!.stays).toBe(true);
  });
});
