// BACKLOG 220 (SPEC M8 三个觉醒的数, docs/CLASS.md 双枪客的觉醒技): 双弹舱 — which two kinds are in, all ten pairs each doing what both do, the glue on
// fire (once, no chain), every line of the reaction table; 弹雨 — as many rounds as kinds used, everyone in the picture, 霸体 all along; the
// bots, the words. (The 修炼场's sequence, a minute of anything: tests/sim/.)
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, VW } from '../../src/logic/consts';
import { AMMO, clone, DEFAULT_DATA, type AmmoId, type BranchId } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { startDojo, tick, update } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { setBranch } from '../../src/logic/branch';
import { afflict, has, slowLayers } from '../../src/logic/afflict';
import { statusOf } from '../../src/logic/status';
import { ammoName, kindsNow, loadAmmo, setAmmo, strikeWith, stuck } from '../../src/logic/ammo';
import { closeSwap, pickWeapon, swapOpen } from '../../src/logic/swap';
import { bubblesNow, chamberNow, kindsUsed, rainNow, rainRounds } from '../../src/logic/chamber';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { gunPick } from '../../src/logic/gunBot';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { skillCd } from '../../src/logic/sets';
import type { Mon, WaveProj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = S.twinChamber.awaken!.chamber!, R = S.twinChamber.unleash!.rain!, A = DEFAULT_DATA.branches.pistol.core!.ammo!;
const hero = () => W.hero!, run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const dmg = (k: string): number => runStats().moves[k]?.dmg ?? 0, part = (p: string) => skillInfo('twinChamber')!.parts.find((q) => q.part === p)!;
function fresh(b: BranchId = 'pistol'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); W.D.growth.dodge.min = 1; hooks.writeSave = () => {}; closeSwap();
  Object.assign(save, newSave('gunner'), { started: true, lv: 40 }); fixSeed(1); startDojo('title', true); setHeroSw({ learnAll: true }); setBranch(b); setHeroLv(40);
  W.ents.length = 0; W.projs.length = 0; Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(hero(), { x: 300, y: 224, face: 1, mp: 1e5, maxMp: 1e5 }); overrideRandom(() => 0.5);
}
function foe(x: number, y = 224, over: Partial<Mon> = {}): Mon { const m = makeMon('slime', x, y); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e9, maxHp: 1e9, pdef: 0, mdef: 0, km: 0, lm: 0, speed: 0, ...over }); W.ents.push(m); return m; }
function boss(x: number): Mon { const b = makeMon('boss', x, 224, 'hawk'); go(b, 'idle'); Object.assign(b, { inv: 0, hp: 1e9, maxHp: 1e9, cd: 99, pdef: 0, mdef: 0 }); W.ents.push(b); return b; }
const lost = (m: Mon): number => 1e9 - m.hp;
const free = (): void => { Object.assign(hero(), { state: 'idle', move: null, mkey: null, x: 300, y: 224, z: 0, face: 1, mp: 1e5 }); };
function tap(k: string): void { hero().cds[k] = 0; if (!save.bar.includes(k)) save.bar[13] = k; press(k as 'atk'); tick(STEP); }
/** Presses `k` and plays its whole move. */
function cast(k: string): void { tap(k); expect(hero().mkey, k).toBe(k); for (let i = 0; i < 400 && hero().mkey === k; i++) tick(STEP); }
/** The state on, with `now` in and `prev` before it. */
function chamber(now: AmmoId = 'fire', prev: AmmoId = 'glue'): void { cast('twinChamber'); run(0.1); expect(chamberNow()).not.toBeNull(); load(now, prev); }
function load(now: AmmoId, prev: AmmoId): void { setAmmo(prev); loadAmmo(now); W.D.skills.ammo.panel!.first = 1; }
function shot(): void { free(); press('atk'); run(0.7); }
function swap(id: AmmoId): void { free(); tap('ammo'); expect(swapOpen()).toBe(true); expect(pickWeapon(id)).toBe(true); }

beforeEach(() => fresh());
afterEach(() => { overrideRandom(null); fixSeed(null); closeSwap(); endDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, held: {}, pad: null }); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); });

describe('双弹舱: two kinds at once', () => {
  it('the one loaded and the one before it; nothing changed yet: the next on the panel; a 换弹 pushes the oldest out; over, one again', () => {
    expect(kindsNow()).toEqual(['fire']); cast('twinChamber'); run(0.1); expect(kindsNow()).toEqual(['fire', 'glue']); swap('burst'); expect(kindsNow()).toEqual(['burst', 'fire']); expect(ammoName()).toBe('爆裂弹+燃烧弹'); swap('fire'); expect(kindsNow()).toEqual(['fire', 'burst']); swap('pierce'); expect(kindsNow()).toEqual(['pierce', 'fire']);
    awakeNow()!.left = 0.01; run(0.1); expect(kindsNow()).toEqual(['pierce']); expect(ammoName()).toBe('穿甲弹'); fresh(); swap('burst'); expect(kindsNow()).toEqual(['burst']); cast('twinChamber'); run(0.1); expect(kindsNow()).toEqual(['burst', 'fire']); // the one before it, from before the 觉醒
  });
  it('the numbers of the table', () => { expect([C.quick, C.ring.n, C.ring.mult, C.extra.n, C.extra.mult, C.guard, C.glue.blast.r, C.glue.blast.mult]).toEqual([0.4, 6, 0.25, 2, 2.6, 2, 50, 9]); expect([R.every, R.rounds, R.per, R.hit.mult, S.twinChamber.unleash!.dur, S.twinChamber.unleash!.inv]).toEqual([0.12, 12, 2, 3.8, 2.16, [0, 0.2]]); expect([S.twinChamber.mp, S.twinChamber.cd, S.twinChamber.awaken!.time]).toEqual([100, 60, 25]); });

  /** What tells kind `a` was in the shot at the first of a scene: one at 400, one beside it (off the row, in 爆裂弹's reach), one behind on the row, one far off the row in 跳弹's reach. */
  const scene = () => { const m = foe(400), near = foe(418, 224 - 15), row = foe(470), off = foe(440, 224 - 60); return { m, near, row, off }; };
  const did: Record<AmmoId, (s: ReturnType<typeof scene>, o: { pair: AmmoId[] }) => boolean> = {
    fire: (s) => has(s.m, 'burn') || bubblesNow().length > 0, glue: (s) => slowLayers(s.m) > 0 || has(s.m, 'bind'), burst: (s) => lost(s.near) > 0,
    pierce: (s) => lost(s.row) > 0, bounce: (s, { pair }) => (pair.includes('pierce') ? hits.get(s.m)! > 2 /* back again */ : lost(s.off) + lost(s.near) + lost(s.row) > 0),
  };
  const hits = new Map<Mon, number>();
  /** One press of 普攻 with the pair in; how often each was struck. */
  function volley(): ReturnType<typeof scene> {
    const s = scene(), was = new Map<Mon, number>(); hits.clear(); W.D.moves.gunner.atk1.shots![0].depth = 6; W.D.status.burn.mult = 1e-9; free(); press('atk');
    for (let i = 0; i < 45; i++) { for (const m of W.ents) was.set(m, m.hp); tick(STEP); for (const m of W.ents) if (m.hp < was.get(m)!) hits.set(m, (hits.get(m) ?? 0) + 1); } return s;
  }
  const PAIRS = AMMO.flatMap((a, i) => AMMO.slice(i + 1).map((b) => [a, b] as [AmmoId, AmmoId]));
  it('ten pairs', () => { expect(PAIRS).toHaveLength(10); });
  for (const [a, b] of PAIRS) it(`${A[a].name}+${A[b].name}: a bullet does what both do, whichever went in first; alone, only its own`, () => {
    for (const pair of [[a, b], [b, a]] as [AmmoId, AmmoId][]) { fresh(); chamber(...pair); const s = volley(); for (const k of pair) expect(did[k](s, { pair }), `${k} of ${pair}`).toBe(true); }
    for (const [one, other] of [[a, b], [b, a]] as const) { fresh(); setAmmo(one); const s = volley(); if (other !== 'bounce' || one === 'pierce') expect(did[other](s, { pair: [one] }), `${other} with only ${one}`).toBe(one === 'bounce' && other === 'burst' ? lost(s.near) > 0 : false); }
  });
  it('爆裂弹+燃烧弹: the whole ring burns; 跳弹+爆裂弹: a blast at the hop too; 跳弹+黏胶弹: the one hopped to is slowed', () => {
    chamber('burst', 'fire'); const s = volley(); expect(has(s.near, 'burn')).toBe(true); expect(has(s.off, 'burn')).toBe(false);
    const by = (l: AmmoId[]): [Mon, Mon] => { fresh(); if (l.length > 1) chamber(l[0], l[1]); else setAmmo(l[0]); W.D.moves.gunner.atk1.shots![0].depth = 6; foe(400); const to = foe(470, 190), beside = foe(495, 190); shot(); return [to, beside]; };
    expect(lost(by(['bounce'])[1])).toBe(0); const [to, beside] = by(['bounce', 'burst']); expect(lost(to)).toBeGreaterThan(0); expect(lost(beside)).toBeGreaterThan(0); expect(slowLayers(by(['bounce', 'glue'])[0])).toBeGreaterThan(0);
  });
  it('穿甲弹+跳弹: through the row, then back through it once, at 0.7', () => {
    const at = (l: AmmoId[]): Mon[] => { fresh(); chamber(l[0], l[1]); W.D.branches.pistol.core!.ammo!.pierce.pct = 0; W.D.status.burn.mult = 1e-9; W.D.branches.pistol.core!.twin!.up = 0; W.D.branches.pistol.core!.twin!.mult.atk1 = 40; const l2 = [400, 440, 480].map((x) => foe(x)); shot(); run(0.6); return l2; };
    const one = at(['pierce', 'glue']).map(lost), two = at(['pierce', 'bounce']).map(lost); for (let i = 0; i < 3; i++) expect(two[i] / one[i]).toBeCloseTo(1.7, 2);
    fresh(); chamber('pierce', 'bounce'); shot(); expect(W.projs.filter((p) => p.k === 'wave')).toHaveLength(0); // struck nobody: gone at its end
  });
  it('a 枪术 with a box carries both too, and so does 致命一枪 aimed full, each a size bigger', () => {
    chamber('fire', 'burst'); const a = foe(400), b = foe(430); cast('scatter'); expect(has(a, 'burn')).toBe(true); expect(lost(b)).toBeGreaterThan(0);
    fresh(); chamber('glue', 'pierce'); const m = foe(420), n = foe(480); free(); inp.held.deadeye = true; tap('deadeye'); expect(hero().state).toBe('charge'); run(1.2); inp.held.deadeye = false; run(0.4); for (const q of [m, n]) { expect(lost(q)).toBeGreaterThan(0); expect(has(q, 'bind')).toBe(true); }
  });
});

describe('the glue on fire', () => {
  const stick = (m: Mon): void => { afflict(m, 'bind', 'atk1'); }, light = (m: Mon): void => { afflict(m, 'burn', 'atk1'); };
  beforeEach(() => { fresh(); chamber(); W.D.status.burn.mult = 1e-9; });
  it('held fast, then burning, or burning, then held: it goes off once, on those within 50 px, and the glue is gone', () => {
    for (const l of [[stick, light], [light, stick]]) {
      W.ents.length = 0; const m = foe(500), by = foe(540), out = foe(575); l[0](m); run(0.2); expect(bubblesNow()).toHaveLength(0); const d0 = dmg('twinChamber'); l[1](m); tick(STEP); expect(bubblesNow()).toHaveLength(1); expect(has(m, 'bind')).toBe(false); expect(slowLayers(m)).toBe(0); run(0.3);
      expect(bubblesNow()).toHaveLength(0); const one = part('炸开').dmg; expect(Math.abs(lost(m) - one)).toBeLessThanOrEqual(3); expect(Math.abs(lost(by) - one)).toBeLessThanOrEqual(3); expect(lost(out)).toBe(0); expect(dmg('twinChamber') - d0).toBeGreaterThan(0); run(1); expect(Math.abs(lost(m) - one)).toBeLessThanOrEqual(3);
    }
  });
  it('slowed to the top in the air, then down again: it has to be held before it goes off, like any other; a boss needs all its layers anew each time', () => {
    const m = foe(400, 224, { z: 20, state: 'air' }), hit = (): void => { strikeWith(['glue'], m, { mult: 0.01, stop: 0 }, 300, 'atk1', 0); run(0.22); }; for (let i = 0; i < 6; i++) { m.z = 20; m.vz = 0; m.state = 'air'; hit(); } m.z = 20; m.state = 'air'; expect(stuck(m)).toBe(true); Object.assign(m, { z: 0, vz: 0, state: 'idle', fx: {} });
    for (let i = 0; i < 4; i++) hit(); expect(slowLayers(m)).toBe(4); expect(stuck(m)).toBe(false); hit(); expect(has(m, 'bind')).toBe(true); expect(stuck(m)).toBe(true);
    const b = boss(400), n = (): number => { let k = 0; while (!stuck(b) && k < 20) { strikeWith(['glue'], b, { mult: 0.01, stop: 0 }, 300, 'atk1', 0); k++; run(0.22); } return k; }; expect(n()).toBe(A.glue.full); light(b); run(0.4); expect(slowLayers(b)).toBe(0); delete b.fx!.burn; expect(n()).toBe(A.glue.full);
  });
  it('no chain: one beside it that is only held, or only burning, does not go off; each that is both goes off by itself', () => {
    const m = foe(500), h = foe(530), b = foe(470); stick(m); light(m); stick(h); light(b); tick(STEP); expect(bubblesNow().map((q) => q.m)).toEqual([m]); run(0.4); expect(bubblesNow()).toHaveLength(0); expect(has(h, 'burn')).toBe(false); expect(slowLayers(b)).toBe(0);
  });
  it('one that cannot be held goes off slowed as far as it goes; his own bullets do it all', () => {
    const b = boss(400); let n = 0, most = 0; for (let i = 0; i < 14; i++) { b.x = 400; free(); b.state = 'idle'; press('atk'); for (let j = 0; j < 20; j++) { const was = bubblesNow().length; tick(STEP); if (bubblesNow().length > was) n++; most = Math.max(most, slowLayers(b)); } } expect(n).toBeGreaterThan(0); expect(most).toBeGreaterThanOrEqual(A.glue.full - 2); expect(has(b, 'bind')).toBe(false);
  });
  it('without the state nothing of it; one that falls meanwhile still goes off', () => {
    const m = foe(500, 224, { hp: 5 }), n = foe(530); stick(m); light(m); tick(STEP); hitTarget(hero(), m, { mult: 9 }, 300); run(0.3); expect(m.dead).toBe(true); expect(lost(n)).toBeGreaterThan(0);
    awakeNow()!.left = 0.01; run(0.1); const q = foe(420); stick(q); light(q); run(0.4); expect(has(q, 'bind')).toBe(true); expect(lost(q)).toBeLessThan(3);
  });
});

describe('the reaction table, line by line', () => {
  const shots = (): WaveProj[] => W.projs.filter((p): p is WaveProj => p.k === 'wave' && p.src === 'twinChamber');
  it('上踢, 手雷 and the other branches\' four: two bullets more, at the nearest, behind the hero too, of both kinds; 枪术 none', () => {
    for (const k of ['kick', 'grenade', 'bigShot', 'flamer', 'windup', 'turret']) { fresh(); chamber(); foe(480); const m = foe(220); free(); tap(k); let n = 0; const seen = new Set<object>(); for (let i = 0; i < 25; i++) { for (const p of shots()) if (!seen.has(p)) { seen.add(p); n++; expect(p.vx, k).toBeLessThan(0); expect(p.ammo).toEqual(['fire', 'glue']); } tick(STEP); } expect(n, k).toBe(2); expect(has(m, 'burn'), k).toBe(true); expect(awakeStats().reacts[k], k).toBe(1); }
    for (const k of ['scatter', 'fanfire', 'spinKick']) { fresh(); chamber(); foe(400); free(); tap(k); for (let i = 0; i < 25; i++) { expect(shots(), k).toHaveLength(0); tick(STEP); } expect(awakeStats().reacts[k], k).toBe(1); }
  });
  it('they cost what the skill page says; one thrown in the air is still met; nobody near: none; his own 手雷 is left alone', () => {
    chamber(); W.D.branches.pistol.core!.twin!.up = 0; W.D.status.burn.mult = 1e-9; const m = foe(500); free(); tap('windup'); W.D.branches.clock.core = undefined; for (let i = 0; i < 40 && !lost(m); i++) tick(STEP); expect(lost(m)).toBe(part('补枪').dmg); expect([part('补枪').n, part('子弹').n]).toEqual([2, 6]);
    fresh(); chamber(); free(); tap('grenade'); run(0.3); expect(shots()).toHaveLength(0); foe(420); run(0.1); expect(W.projs.filter((p) => p.k === 'grenade')).toHaveLength(1); fresh(); chamber(); const up = foe(340, 224, { lm: 1 }); free(); cast('kick'); run(0.3); expect(dmg('twinChamber')).toBeGreaterThan(0); expect(lost(up)).toBeGreaterThan(dmg('kick'));
  });
  it('换弹: the next 枪术, and only that, comes back sooner, as the skill page has it', () => {
    chamber(); const full = S.scatter.cd; swap('burst'); expect(skillInfo('scatter')!.cd).toBeCloseTo(full * C.quick, 9); expect(skillInfo('grenade')!.cd).toBe(S.grenade.cd); free(); tap('grenade'); expect(hero().cds.grenade).toBeCloseTo(S.grenade.cd, 5); free(); tap('scatter'); expect(hero().cds.scatter).toBeCloseTo(full * C.quick, 5); free(); tap('spinKick'); expect(hero().cds.spinKick).toBeCloseTo(S.spinKick.cd, 5);
    swap('fire'); free(); inp.held.deadeye = true; tap('deadeye'); run(0.3); inp.held.deadeye = false; run(0.3); expect(hero().cds.deadeye).toBeLessThanOrEqual(S.deadeye.cd * C.quick); expect(hero().cds.deadeye).toBeGreaterThan(S.deadeye.cd * C.quick - 1); expect(skillCd('scatter', full)).toBe(full);
    fresh(); swap('burst'); expect(skillCd('scatter', full)).toBe(full); chamber(); swap('burst'); awakeNow()!.left = 0.01; run(0.1); expect(skillCd('scatter', full)).toBe(full);
  });
  it('后跳 and 前滚翻: six bullets all round, once; without the state none', () => {
    for (const k of ['back', 'roll'] as const) { fresh(); chamber(); free(); hero().backCd = 0; press(k); tick(STEP); const l = shots(); expect(l, k).toHaveLength(6); expect(l.filter((p) => p.vx > 0)).toHaveLength(3); expect(l.some((p) => p.vy! > 0) && l.some((p) => p.vy! < 0)).toBe(true); const on = [foe(360), foe(230), foe(350, 224 + 45)]; run(0.4); for (const m of on) expect(lost(m), k).toBeGreaterThan(0); expect(shots()).toHaveLength(0); }
    fresh(); press('roll'); tick(STEP); expect(shots()).toHaveLength(0);
  });
  it('完美格挡: two at whoever struck, not at one nearer; a bullet\'s: none', () => {
    const blow = (by: object): void => { free(); inp.held.guard = true; tap('guard'); expect(hero().state).toBe('guard'); hitTarget(by as Mon, hero(), { mult: 1, knock: 60, stun: 0.3 }, 400); inp.held.guard = false; };
    chamber('fire', 'burst'); const near = foe(230), who = foe(420); blow(who); run(1.5); expect(lost(who)).toBeGreaterThan(0); expect(lost(near)).toBe(0); expect(awakeStats().reacts.guard).toBe(1);
    fresh(); chamber(); const q = foe(420); blow({ team: 1, atk: 10, lv: 1 }); run(1.5); expect(lost(q)).toBe(0);
  });
  it('is 双枪客\'s alone; another branch taken, it is over', () => { chamber(); setBranch('cannon'); tick(STEP); expect(chamberNow()).toBeNull(); expect(kindsNow()).toEqual([]); });
});

describe('弹雨', () => {
  /** Presses the 解放 and plays it; how often `m` was struck by it. */
  function rain(ms: Mon[] = []): { secs: number; hits: number[]; high: number } { const hits = ms.map(() => 0); let t = 0, high = 0; free(); tap('twinChamber'); expect(rainNow()).not.toBeNull(); while (hero().mkey === 'twinChamber' && t < 9) { const was = ms.map((m) => m.hp); tick(STEP); t += STEP; ms.forEach((m, i) => { if (m.hp < was[i]) hits[i]++; }); high = Math.max(high, hero().z); } return { secs: t, hits, high }; }
  it('12 rounds and 2 for each kind used, on everyone in the picture, nobody out of it; longer the more rounds', () => {
    const at = (n: number): { secs: number; hits: number[]; high: number } => { fresh(); chamber('pierce', 'glue'); for (const k of AMMO.filter((a) => !['pierce', 'fire', 'glue'].includes(a)).slice(0, n - 3)) { swap(k); run(0.1); } load('pierce', 'glue'); run(0.05); expect(kindsUsed().size).toBe(n); free(); run(0.1); const l = [foe(game.camX + 8), foe(game.camX + VW - 8, 200), foe(game.camX + VW + 150)]; const r = rain(l); return r; };
    const three = at(3), five = at(5); expect(three.hits).toEqual([18, 18, 0]); expect(five.hits).toEqual([22, 22, 0]); expect(five.secs - three.secs).toBeCloseTo(4 * R.every, 1); expect(three.high).toBeGreaterThan(70); expect(hero().z).toBe(0); expect(rainRounds(R, 0)).toBe(12);
  });
  it('both kinds are in it; a round deals what the skill page says', () => {
    chamber('fire', 'burst'); const m = foe(420), n = foe(440); rain([m, n]); expect(has(m, 'burn')).toBe(true); expect(Math.abs(lost(m) - lost(n))).toBeLessThan(lost(m) * 0.2); fresh(); chamber('pierce', 'glue'); W.D.branches.pistol.core!.ammo!.pierce.pct = 0; W.D.branches.pistol.core!.twin!.up = 0; W.D.status.burn.mult = 1e-9; run(0.1); const q = foe(420), P = part('弹雨'); rain([q]); expect(P.n).toBe(rainRounds(R)); expect(runStats().moves['twinChamber.unleash'].uses).toBe(1); expect(lost(q)).toBe(dmg('twinChamber.unleash')); expect(dmg('twinChamber')).toBe(0); expect(Math.abs(lost(q) - P.n * P.dmg)).toBeLessThanOrEqual(P.n);
  });
  it('霸体 all along, however long, 无敌 the first 0.2 s, as statusOf has it; a blow does not break it', () => {
    chamber(); for (const k of ['burst', 'pierce', 'bounce'] as const) { swap(k); run(0.05); } free(); tap('twinChamber'); tick(STEP); expect(statusOf(hero())).toBe('inv'); const blow = (): boolean => hitTarget({ team: 1, atk: 10, lv: 1 }, hero(), { mult: 1, knock: 60, stun: 0.3 }, 200); expect(blow()).toBe(false);
    let left = true, blows = 0; for (let i = 0; i < 600 && hero().mkey === 'twinChamber'; i++) { if (hero().mt > 0.26) { left &&= statusOf(hero()) === 'armor'; if (hero().mt > 1 && hero().mt < 3.2 && i % 30 === 0) { blows++; expect(blow()).toBe(true); expect(hero().mkey).toBe('twinChamber'); } hero().hp = hero().maxHp; } tick(STEP); } expect(left).toBe(true); expect(blows).toBeGreaterThan(2); expect(hero().mkey).toBeNull();
  });
  it('the state runs on after it; ending in the middle of it, it still falls to the last round, of both kinds; once a state', () => {
    chamber(); const l = awakeNow()!.left; rain(); expect(awakeNow()!.left).toBeGreaterThan(l - 5); expect(awakeNow()!.released).toBe(true); free(); hero().cds.twinChamber = 0; press('twinChamber' as 'atk'); run(0.1); expect(hero().mkey).toBeNull();
    fresh(); chamber('pierce', 'glue'); const m = foe(420); free(); awakeNow()!.left = 0.8; const r = rain([m]); expect(chamberNow()).toBeNull(); expect(r.hits[0]).toBe(rainRounds(R, 3)); expect(slowLayers(m) > 0 || has(m, 'bind')).toBe(true);
  });
});

describe('the bots, the words', () => {
  it('opened with a boss on screen or three about; 换弹 goes on to kinds not used yet; 弹雨 with all five used, or the time nearly out', () => {
    for (const k in W.D.skills) hero().cds[k] = k === 'twinChamber' ? 0 : 99; if (!save.bar.includes('twinChamber')) save.bar[13] = 'twinChamber'; if (!save.bar.includes('ammo')) save.bar[12] = 'ammo'; expect(gunPick(hero())).toBeNull(); foe(400); foe(420); expect(gunPick(hero())).toBeNull(); foe(440); expect(gunPick(hero())).toBe('twinChamber');
    chamber(); for (const k in W.D.skills) hero().cds[k] = k === 'ammo' ? 0 : 99; for (let i = 0; i < 3; i++) { const n = kindsUsed().size; run(4); W.ents.forEach((m, j) => { m.x = 400 + j * 20; m.y = 224; }); free(); expect(gunPick(hero()), 'the 换弹 before not spent yet').toBeNull(); cast('hover'); W.ents.forEach((m, j) => { m.x = 400 + j * 20; m.y = 224; }); free(); hero().cds.hover = 99; expect(gunPick(hero())).toBe('ammo'); press('ammo' as 'atk'); update(STEP); /* as within a step: the bot asks and presses, the hero acts */ expect(swapOpen()).toBe(false); run(0.05); expect(kindsUsed().size, String(i)).toBe(n + 1); awakeNow()!.left = 20; } expect(gunPick(hero())).toBe('twinChamber');
    fresh(); chamber(); for (const k in W.D.skills) hero().cds[k] = 99; foe(400); expect(gunPick(hero())).toBeNull(); awakeNow()!.left = 3; expect(gunPick(hero())).toBe('twinChamber');
  });
  it('the skill page counts 弹雨 as it would come: out of the state the two kinds it opens with, whatever the last one used', () => { expect(part('弹雨').n).toBe(16); chamber(); for (const k of ['burst', 'pierce', 'bounce'] as const) { swap(k); run(0.05); } expect(part('弹雨').n).toBe(22); awakeNow()!.left = 0.01; run(0.1); expect(part('弹雨').n).toBe(16); });
  it('the skill page: the state\'s lines, the 解放, its parts', () => { const t = skillInfo('twinChamber')!.lines.map((l) => l.text); for (const s of ['手里的和上一种，两种效果一起带。', '黏住的敌人又在灼烧，胶会炸开。', '换弹后的第一个枪术，冷却只剩 40%。', '后跳、翻滚时，朝四周打一圈。', '完美格挡时，回敬 2 发。', '弹雨：用过几种子弹，多下几轮。', '觉醒里再按一次：解放「弹雨」。']) expect(t).toContain(s); chamber(); expect(skillInfo('scatter')!.lines.map((l) => l.text)).toContain('现在装的是燃烧弹+黏胶弹。'); });
});
