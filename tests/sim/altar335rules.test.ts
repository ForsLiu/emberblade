// BACKLOG 335 (SPEC M11 三个觉醒, docs/CLASS.md 圣骑士的觉醒技): 行走圣坛 by real presses, a line of its reaction table each: what is a beat and how fast they come, what one lights and strikes, what a blow costs him;
// 黎明降临: whom it strikes, how hard after so many beats, his life back; 霸体 and 无敌 as statusOf has them; the words.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, resetDojo, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { altarBeats, altarOwe, altarSpec, dawned, dawnHeal, dawnMult } from '../../src/logic/altar';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { heldNow } from '../../src/logic/held';
import { holyNow, setStages } from '../../src/logic/holy';
import { wardNow } from '../../src/logic/aegis';
import { footNow, glowHeal, groundsNow } from '../../src/logic/sanctum';
import { setBranch } from '../../src/logic/branch';
import { skillCd } from '../../src/logic/sets';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { statusOf } from '../../src/logic/status';
import { dojoStats } from '../../src/logic/dojoStats';
import { runStats } from '../../src/logic/stats';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, A = S.altar.awaken!.altar!, U = S.altar.unleash!, R = U.dawn!, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!, n = (): number => holyNow()!.n, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), lost = (m: Mon): number => HP - m.hp;
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch('paladin'); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true, infMp: true });
  save.bar = ['altar', 'pray', 'lightHammer', 'revive', 'aegis', 'sanctum', 'lightRush', 'maul', 'bash', 'swath', 'sunder', 'chains', 'dragonBreath', 'guard'] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 400, y: 222, inv: 0, maxHp: 1e6, hp: 1e6 });
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9, pdef: 0, km: 0, lm: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const begin = (k: string): void => { until(free, 5); h().cds[k] = 0; const c = h().cast; press(k as never); until(() => h().cast > c && h().mkey === k); };
const cast = (k: string): void => { begin(k); until(free, 5); };
const open = (): void => { cast('altar'); expect(altarSpec()).not.toBeNull(); };
const blow = (m: Mon, mult = 0.01): boolean => hitTarget(m, h(), { mult, stun: 0.05 }, m.x);
let blows = 9000;
/** One blow of his own, on each of `l`. */
const strike = (l: Mon[], key = 'bash'): void => { const c = blows++; for (const m of l) hitTarget(h(), m, { mult: 0.1, stop: 0 }, h().x, key, c); };

beforeEach(() => { hall(); overrideRandom(() => 0.999); });
afterEach(() => { endDojo(); overrideRandom(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('行走圣坛', () => {
  it('the numbers of the table; opened: invincible for 0.6 s, 25 s and more by 信仰; over, it is over', () => {
    expect([S.altar.mp, S.altar.cd, S.altar.lv, S.altar.awaken!.time, S.altar.dur, S.altar.inv]).toEqual([100, 60, 35, 25, 0.64, [0, 0.6]]); expect([A.blows, A.gap, A.foot.r, A.foot.hit.mult, A.foot.heal, A.shard, A.cd]).toEqual([3, 0.25, 90, 0.9, 0.005, { r: 60, time: 4 }, { sanctum: 0.3, aegis: 0.5, lightRush: 0.5, pray: 4 }]); expect([U.dur, U.armor, U.inv, R.t, R.hit.mult, R.per, R.heal]).toEqual([2.2, [0, 2.2], [0, 0.2], 0.9, 16, 0.35, 0.2]);
    begin('altar'); steps(1); expect(statusOf(h())).toBe('inv'); until(free); expect(statusOf(h())).toBeNull(); expect(awakeNow()!.time).toBeGreaterThanOrEqual(25); altarOwe(5); awakeNow()!.left = 0.01; steps(3); expect([altarSpec(), footNow(h())]).toEqual([null, null]); const b = runStats().branch.beats; secs(1); expect(runStats().branch.beats).toBe(b);
  });
  it('three blows that land are a beat; one that strikes ten is one; what the light itself does is none', () => {
    open(); const l = Array.from({ length: 10 }, (_, i) => foe(20 + i * 4)); strike(l); steps(2); strike(l); secs(0.5); expect([altarBeats(), n(), lost(l[0]) > 0]).toEqual([0, 0, true]); const was = lost(l[0]); strike(l); steps(2); expect([altarBeats(), n()]).toEqual([1, 1]); expect(lost(l[0])).toBeGreaterThan(was); expect(dojoStats().moves.sanctum.hits).toBeGreaterThanOrEqual(5); const hits = dojoStats().moves.sanctum.hits; secs(2); expect(altarBeats()).toBe(1); expect(dojoStats().moves.sanctum.hits).toBe(hits); // (several struck by the one light)
  });
  it('普攻 by the key: a beat for its three', () => { foe(36); open(); inp.held.atk = true; until(() => altarBeats() === 1, 3); inp.held.atk = false; expect(dojoStats().moves.sanctum.hits).toBe(1); });
  it.each(['bash', 'swath', 'maul', 'sunder', 'chains', 'dragonBreath'])('%s: its blows count as any, another branch\'s too', (k) => { open(); foe(40); strike([foe(30)]); strike([foe(30)]); cast(k); secs(0.4); expect(altarBeats()).toBeGreaterThanOrEqual(1); expect(awakeStats().reacts[k]).toBe(1); });
  it('one in 0.25 s however many are due, the others in their turn; at any speed', () => {
    open(); const m = foe(40); for (let i = 0; i < 18; i++) { strike([m]); } const at: number[] = []; let b = altarBeats(); for (let i = 0; i < 120; i++) { tick(STEP); if (altarBeats() > b) { expect(altarBeats()).toBe(++b); at.push(game.atime); } } expect(at).toHaveLength(6); for (let i = 1; i < at.length; i++) expect(at[i] - at[i - 1]).toBeGreaterThanOrEqual(A.gap - 1e-6);
    hall(); setAttrs({ aspd: 10 }); open(); foe(40); const b0 = altarBeats(); inp.held.atk = true; secs(5); inp.held.atk = false; expect(altarBeats() - b0).toBeLessThanOrEqual(21); expect(altarBeats() - b0).toBeGreaterThanOrEqual(6); /* (the game stands still a moment at each blow) */
  });
  it('a blow held off is a beat, a 完美举盾 two: each lights the floor once', () => {
    for (const [wait, k] of [[0.5, 1], [0.05, 2]] as const) { hall(); open(); const m = foe(40), g0 = runStats().branch.glows; inp.held.guard = true; press('guard'); secs(wait); setStages(1); blow(m, 1); expect(n()).toBe(1); /* (held off: no stage lost) */ secs(0.6); inp.held.guard = false; expect([altarBeats(), runStats().branch.glows - g0], String(k)).toEqual([k, k]); expect(awakeStats().reacts.guard).toBe(1); }
  });
  it('a blow he takes costs one stage, not all; one the light takes none; out of the state, on his feet, none', () => {
    setStages(3); const m = foe(300); blow(m); expect(n()).toBe(3); open(); setStages(3); blow(m); expect(n()).toBe(2); blow(m); expect(n()).toBe(1); until(free); cast('aegis'); setStages(3); blow(m); expect([wardNow() !== null, n()]).toEqual([true, 3]);
  });
  it('the 圣域 goes with him, over the floor where he has gone; each beat gives a little life back', () => {
    open(); const m = foe(40), far = foe(250); h().hp = 5e5; altarOwe(1); steps(1); const one = lost(m); expect([one > 0, lost(far)]).toEqual([true, 0]); expect(h().hp).toBeCloseTo(5e5 + 1e6 * glowHeal(A.foot), -1); h().x += 210; secs(0.3); altarOwe(1); steps(1); expect([lost(m), lost(far) > 0]).toEqual([one, true]); expect(footNow(h())!.rx).toBeCloseTo(A.foot.r, 6);
  });
  it('圣域: those laid down are lit with it, he in them or not; over each other each is struck once, he mended once; 0.3 of its cooldown', () => {
    open(); cast('sanctum'); cast('sanctum'); const a = foe(30), x = h().x; h().x += 250; const b = foe(30); expect(groundsNow()).toHaveLength(2); altarOwe(1); steps(1); expect(dojoStats().moves.sanctum.hits).toBe(2); expect(lost(a) / lost(b)).toBeCloseTo(S.sanctum.ground!.hit.mult! / A.foot.hit.mult!, 1); h().x = x; h().hp = 5e5; secs(0.3); altarOwe(1); steps(1); expect(h().hp).toBeCloseTo(5e5 + 1e6 * glowHeal(S.sanctum.ground!), -1); expect(lost(a) / lost(b)).toBeGreaterThan(1.9); expect(skillCd('sanctum', 10)).toBeCloseTo(3); expect(skillCd('lightRush', 10)).toBeCloseTo(5);
  });
  it('祈祷: pressed, all three stages, one beat, free at once, 4 s', () => { open(); setStages(0); begin('pray'); expect([h().state, n()]).toEqual(['move', 3]); steps(2); expect(altarBeats()).toBe(1); expect(until(free)).toBeLessThan(0.2); expect(h().cds.pray).toBeGreaterThan(3.5); expect(heldNow()).toBeNull(); });
  it('审判之锤: pressed, the largest there is, a 重击', () => { const big = (o: boolean): number => { hall(); if (o) open(); setStages(0); const m = foe(100); m.x = h().x + 110; if (o) { begin('lightHammer'); } else { h().cds.lightHammer = 0; inp.held['lightHammer' as 'atk'] = true; press('lightHammer'); until(() => h().state === 'charge'); until(() => h().state !== 'charge'); } secs(0.5); inp.held['lightHammer' as 'atk'] = false; return dojoStats().moves.lightHammer.dmg; }; expect(big(true)).toBe(big(false)); });
  it('复苏: on his feet and walking, each of its beats a beat of 祈祷', () => { open(); setStages(0); h().hp = 2e5; h().cds.revive = 0; inp.held['revive' as 'atk'] = true; press('revive'); until(() => h().state === 'charge'); expect(heldNow()!.walks).toBe(true); const x = h().x; inp.pad = { x: 1, y: 0, run: false }; until(() => heldNow()?.n === 2); steps(2); expect([altarBeats(), n()]).toEqual([2, 2]); expect(h().x - x).toBeGreaterThan(20); inp.pad = null; inp.held['revive' as 'atk'] = false; until(free); });
  it('圣光护盾 that bursts leaves a small 圣域 for 4 s, lit with the rest', () => { open(); cast('aegis'); secs(S.aegis.ward!.time); expect(wardNow()).toBeNull(); const g = groundsNow(); expect(g).toHaveLength(1); expect(g[0].rx).toBeCloseTo(60, 6); const m = foe(20); h().x += 250; altarOwe(1); steps(1); expect(lost(m)).toBeGreaterThan(0); secs(4); expect(groundsNow()).toHaveLength(0); expect(skillCd('aegis', 10)).toBeCloseTo(5); });
  it('光之冲锋: each it goes through is a beat; none of them a blow besides', () => { open(); for (const d of [50, 90, 130, 170]) foe(d); cast('lightRush'); secs(1.2); expect(altarBeats()).toBe(4); });
  it('重锤: where he lands the floor is lit there and then, no beat of it', () => { open(); const m = foe(-70), g0 = runStats().branch.glows; begin('maul'); until(() => h().slammed); expect(runStats().branch.glows).toBe(g0 + 1); expect([lost(m) > 0, altarBeats()]).toEqual([true, 0]); });
  it('another room: nothing owed, the state goes on; 一键复位, another branch: none of it', () => {
    open(); altarOwe(4); game.dojo = null; game.dungeon = 0; enterRoom(0); secs(0.5); expect(altarSpec()).not.toBeNull(); expect(altarBeats()).toBe(0); for (const f of [() => resetDojo(), () => setBranch('judge')]) { hall(); open(); f(); steps(2); expect([altarSpec(), footNow(h())]).toEqual([null, null]); }
  });
});

describe('黎明降临', () => {
  const dawn = (): void => { begin('altar'); until(() => dawned() !== null, 2); };
  it('everybody in the picture once, as a 重击 that breaks a boss; nobody out of it; harder for each beat; his life back', () => {
    open(); const l = [foe(60), foe(-90), foe(160, 'golem', 20)], b = foe(100, 'boss', 0, 'hawk'), out = foe(0); out.x = game.camX + 700; b.brkCd = 0; h().hp = 3e5; begin('altar'); until(() => h().mt > R.t - 0.05); go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; const hp = h().hp; until(() => !!dawned()); expect(b.state).toBe('interrupted'); for (const m of l) expect(lost(m)).toBeGreaterThan(1000); expect(lost(out)).toBe(0); expect(h().hp - hp).toBeCloseTo(1e6 * dawnHeal(R), -3); expect(runStats().moves['altar.unleash']).toMatchObject({ uses: 1 });
    const one = (k: number): number => { hall(); open(); const m = foe(80); awakeNow()!.store = k; setStages(0); dawn(); return lost(m); }; expect(one(40) / one(0)).toBeCloseTo((16 + 40 * 0.35) / 16, 1);
  });
  it('霸体 the whole move, the first 0.2 s 无敌, as statusOf has it; struck in it he goes on, a stage the less; the state goes on to its time; one a state', () => {
    open(); const m = foe(300), left = awakeNow()!.left; begin('altar'); const seen = new Set<string>(); setStages(3); for (let i = 0; i < 128; i++) { tick(STEP); if (h().mkey === 'altar') seen.add(`${h().mt < 0.19 ? 'early' : h().mt > 0.27 ? 'late' : 'edge'} ${statusOf(h())}`); if (i === 30) { blow(m); expect([h().state, n()]).toEqual(['move', 2]); } } expect([...seen].filter((x) => !x.startsWith('edge'))).toEqual(['early inv', 'late armor']); until(free); expect(awakeNow()!.left).toBeGreaterThan(left - 3.5); const c = h().cast; press('altar'); secs(0.4); expect(h().cast).toBe(c); expect(awakeStats().releases).toBe(1);
  });
  it('he falls before it comes down: none of it; the state over in the middle: it comes all the same', () => { const m = foe(60); open(); begin('altar'); secs(0.5); h().dead = true; secs(1); expect([lost(m), dawned()]).toEqual([0, null]); hall(); const e = foe(60); open(); begin('altar'); secs(0.5); awakeNow()!.left = 0.01; until(() => !!dawned()); expect(lost(e)).toBeGreaterThan(0); });
  it('pressed with half a second of the state left: every beat of it counts all the same (review 335)', () => { const one = (left: number): number => { hall(); open(); const m = foe(80); setStages(0); Object.assign(awakeNow()!, { store: 40, left }); dawn(); expect([dawned()!.n, altarSpec() === null]).toEqual([40, left < 1]); return lost(m); }; expect(one(0.5)).toBe(one(20)); });
  it('the state over, a small one under a 圣域: the harder of the two counts', () => { const one = (small: boolean): number => { hall(); open(); if (small) { cast('aegis'); secs(S.aegis.ward!.time); expect(groundsNow()).toHaveLength(1); } cast('sanctum'); awakeNow()!.left = 0.001; steps(3); const m = foe(20); setStages(0); h().cds.pray = 0; inp.held['pray' as 'atk'] = true; press('pray'); until(() => lost(m) > 0); inp.held['pray' as 'atk'] = false; expect(groundsNow()).toHaveLength(small ? 2 : 1); return lost(m); }; expect(one(true)).toBe(one(false)); });
});

describe('the words', () => {
  it('the skill page and the HUD: the numbers the fight has', () => {
    const q = skillInfo('altar')!, t = q.lines.map((l) => l.text); for (const s of ['打中 3 下，挡下一下，都算祈祷一拍。', '挨打只掉一阶圣能。', '圣域冷却只剩 30%，几片一起亮。', '黎明降临：每祈祷一拍，晨光多 35%。', `黎明降临时，你回 ${Number((dawnHeal(R) * 100).toFixed(1))}% 生命。`]) expect(t, s).toContain(s); expect(q.parts.map((p) => p.part)).toEqual(['地上的光', '晨光']); expect(t.join()).not.toContain('{');
    open(); awakeNow()!.store = 4; expect(statusInfo({ id: 'awake' })!.lines.map((l) => l.text)).toContain('祈祷了 4 拍，晨光多 140%。'); expect(dawnMult(R)).toBeCloseTo(17.4);
  });
});
