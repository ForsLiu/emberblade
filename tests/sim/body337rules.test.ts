// BACKLOG 337 (SPEC M11 三个觉醒, docs/CLASS.md 龙骑士的觉醒技): 人龙一体 by real presses, a line of its reaction table each: each of the five goings-off and what makes it harder; how soon 换形 comes again, out of what it can be
// pressed; what burns; what a 完美举盾 gives; 真龙降临: from the left to the right, everybody once, how hard; 霸体 and 无敌 as statusOf has them.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, VW, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, SHAPES, type ShapeId } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, resetDojo, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, keys, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { has } from '../../src/logic/afflict';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { setBranch } from '../../src/logic/branch';
import { ARTS, bodyArts, bodySpec, bodySwaps, dragonNow, goingsNow, leaveMult, wallMult } from '../../src/logic/oneBody';
import { dismount, mounted } from '../../src/logic/mount';
import { heroShape, setShape } from '../../src/logic/shapes';
import { planted } from '../../src/logic/might';
import { heldNow } from '../../src/logic/held';
import { giftNow, giftStore } from '../../src/logic/gift';
import { pickWeapon, swapOpen } from '../../src/logic/swap';
import { skillCd } from '../../src/logic/sets';
import { statusOf } from '../../src/logic/status';
import { statusInfo } from '../../src/logic/statusInfo';
import { skillInfo } from '../../src/logic/skillInfo';
import { shapeBox } from '../../src/logic/shapeInfo';
import { dojoStats } from '../../src/logic/dojoStats';
import type { Hero, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, A = S.oneBody.awaken!.oneBody!, U = S.oneBody.unleash!, R = U.wall!, HP = 1e8;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error(`never came: ${h().state} ${h().mkey} ${h().mt} z ${h().z}`); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state) && h().z <= 0, lost = (m: Mon): number => HP - m.hp;
const WAY: Record<ShapeId, { x: number; y: number } | null> = { free: null, ward: { x: -1, y: 0 }, drill: { x: 1, y: 0 }, wing: { x: 0, y: -1 }, mount: { x: 0, y: 1 } };
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(40); setBranch('dragon'); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true, infMp: true });
  save.bar = ['oneBody', 'shape', 'dragonBreath', 'dragonRush', 'dragonMight', 'bash', 'maul', 'swath', 'guard', 'lightHammer', 'sunder', 'chains', 'pray', 'revive'] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 400, y: 222, face: 1, inv: 0, maxHp: 1e6, hp: 1e6 }); setShape('free');
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9, pdef: 0, km: 0, lm: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const begin = (k: string): void => { until(free, 5); h().cds[k as 'bash'] = 0; const c = h().cast; press(k as never); until(() => h().cast > c && h().mkey === k); };
const cast = (k: string): void => { begin(k); until(free, 5); };
const open = (): void => { cast('oneBody'); expect(bodySpec()).not.toBeNull(); h().inv = 0; };
/** 换形 with the way of `to` held: pressed, and let go of once she has turned. */
function turn(to: ShapeId, cool = true): void {
  if (cool) h().cds.shape = 0; if (to === 'free') { press('shape'); until(swapOpen, 1); pickWeapon('free'); } else { inp.pad = { ...WAY[to]!, run: false }; steps(1); press('shape'); until(() => heroShape() === to, 1); inp.pad = null; } expect(heroShape()).toBe(to);
}
const rest = (): void => { until(() => !goingsNow().length, 2); };
beforeEach(() => { overrideRandom(() => 0.999); hall(); });
afterEach(() => { overrideRandom(null); endDojo(); resetDojo(); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

describe('the state', () => {
  it('open: untouchable as the white outline says; 25 s; the same price as every 觉醒技', () => {
    begin('oneBody'); steps(1); expect(statusOf(h())).toBe('inv'); until(free); expect(awakeNow()).toMatchObject({ key: 'oneBody', released: false }); expect([S.oneBody.mp, S.oneBody.cd, S.oneBody.awaken!.time]).toEqual([100, 60, 25]);
  });
  it('nothing of it before, nor after', () => {
    const m = foe(40); turn('drill'); secs(0.5); expect([goingsNow().length, lost(m)]).toEqual([0, 0]); cast('bash'); expect(has(m, 'burn')).toBe(false); expect(skillCd('shape', 3)).toBe(3);
    open(); awakeNow()!.left = 0.001; steps(2); m.hp = HP; m.fx = {}; turn('ward'); secs(0.5); expect(lost(m)).toBe(0); expect(skillCd('shape', 3)).toBe(3);
  });
  it('opened on her back he is off it; that is no 换形', () => { setShape('mount'); open(); expect([mounted(), heroShape(), bodySwaps()]).toEqual([false, 'free', 0]); });
  it('换形 on its way to be ready as it is opened: no longer than it takes now', () => { h().cds.shape = 3; begin('oneBody'); expect(h().cds.shape!).toBeLessThanOrEqual(3 * A.cd + 1e-9); });
  it('another room: nothing on its way, the fire does not come after him', () => { open(); const m = foe(200); begin('oneBody'); secs(1); enterRoom(0); secs(1.5); expect(dragonNow()).toBeNull(); expect(W.ents.includes(m)).toBe(false); });
});

describe('each goes off as what she was', () => {
  it.each([['free', 200, 260], ['ward', 60, 110], ['drill', 90, 150], ['wing', 50, 100], ['mount', -130, 190]] as const)('%s: whoever is in it, once, and nobody farther', (id, near, far) => {
    setShape(id); open(); setShape(id); const a = foe(near), b = foe(far + 20), c = h().cast; turn(id === 'ward' ? 'drill' : 'ward'); const q = goingsNow()[0]; expect([q.id, q.n, q.cast]).toEqual([id, 0, h().cast]); expect(h().cast).toBe(c + 1); rest();
    expect(lost(a)).toBeGreaterThan(0); expect(lost(b)).toBe(0); expect(dojoStats().moves.oneBody.hits).toBe(1); expect(has(a, 'burn')).toBe(A.leave[id].hit.status === 'burn'); expect(bodySwaps()).toBe(1);
  });
  it('each of them on both sides, or only before him, as the card has it', () => {
    for (const [id, both] of [['free', false], ['ward', true], ['drill', false], ['wing', true], ['mount', true]] as const) { hall(); setShape(id); open(); setShape(id); h().face = 1; const a = foe(-60); inp.pad = null; h().cds.shape = 0; press('shape'); until(swapOpen, 1); pickWeapon(id === 'free' ? 'drill' : 'free'); rest(); expect(lost(a) > 0, id).toBe(both); }
  });
  it('as free: the farthest first, as she comes back', () => { open(); const a = foe(60), b = foe(200); turn('ward'); h().face = 1; until(() => lost(b) > 0, 1); expect(lost(a)).toBe(0); rest(); expect(lost(a)).toBeGreaterThan(0); });
  it('the harder for each 龙技 of that shape, whatever it was; the next shape begins at none', () => {
    const one = (n: number): number => { hall(); setShape('drill'); open(); setShape('drill'); for (let i = 0; i < n; i++) cast(ARTS[i]); expect(bodyArts()).toBe(n); const m = foe(60); h().x = 400; h().face = 1; m.x = 460; turn('ward'); rest(); expect(bodyArts()).toBe(0); return lost(m); };
    const l = [0, 1, 2, 3].map(one); for (let n = 1; n < 4; n++) expect(l[n] / l[0]).toBeCloseTo(1 + A.per * n, 1); expect(leaveMult(A.leave.drill, 3)).toBeCloseTo(A.leave.drill.hit.mult! * (1 + 3 * A.per));
  });
  it('without a 换形 none of it: off her back by 后跳, by another skill, thrown off; the cell she is in already', () => {
    open(); setShape('mount'); cast('dragonBreath'); expect(bodyArts()).toBe(1); press('back'); until(() => !mounted(), 1); until(free); expect([bodySwaps(), bodyArts(), goingsNow().length]).toEqual([0, 0, 0]);
    setShape('mount'); cast('bash'); expect([mounted(), bodySwaps()]).toEqual([false, 0]); setShape('mount'); dismount(h()); expect(bodySwaps()).toBe(0);
    h().cds.shape = 0; press('shape'); until(swapOpen, 1); pickWeapon('free'); steps(2); expect(bodySwaps()).toBe(0);
  });
  it('the shield gives nothing back with it: that waits for a blow of his hand', () => { open(); const m = foe(60); giftStore(3, true); const v = giftNow()!.v; turn('ward'); rest(); expect(lost(m)).toBeGreaterThan(0); expect(giftNow()!.v).toBe(v); });
});

describe('换形', () => {
  it('twenty of them, 0.75 s from one to the next: each goes off, nothing is left over, he is as he was', () => {
    open(); const m = foe(50), t0 = performance.now(), ring: ShapeId[] = ['drill', 'ward', 'wing', 'mount']; expect(skillCd('shape', S.shape.cd)).toBeCloseTo(0.75); let worst = 0;
    for (let i = 0; i < 20; i++) { const t = until(() => (h().cds.shape ?? 0) <= 0, 2); if (i) expect(t).toBeLessThan(0.85); h().x = 400; m.x = 450; turn(ring[i % 4], false); worst = Math.max(worst, goingsNow().length, W.parts.length / 100); }
    rest(); until(free); expect(bodySwaps()).toBe(20); expect(dojoStats().moves.oneBody.hits).toBe(20); expect(lost(m)).toBeGreaterThan(0); expect(worst).toBeLessThan(20); expect(performance.now() - t0).toBeLessThan(5000);
  });
  it('a 龙技 once it is out is left for another shape there and then, not before', () => {
    for (const id of SHAPES) for (const k of ARTS) { hall(); setShape(id); open(); setShape(id); foe(80); if (heldK(id, k)) continue; begin(k); const d = h().move!, c = h().cast; inp.pad = { ...WAY[id === 'ward' ? 'drill' : 'ward']!, run: false }; let at = -1; for (let i = 0; i < 240 && at < 0; i++) { h().cds.shape = 0; press('shape'); const t = h().mt; tick(STEP); if (h().mkey === 'shape') at = t; } inp.pad = null; expect(at, `${id} ${k}`).toBeGreaterThan(0.05); expect(at, `${id} ${k}`).toBeLessThan(d.cancel + 0.05); if (id !== 'wing' && id !== 'mount') expect(at, `${id} ${k}`).toBeLessThan(d.dur); expect(h().cast).toBe(c + 1); expect(goingsNow()[0]?.n, `${id} ${k}`).toBe(1); }
  });
  /** Held, or stood in the floor: below. */
  const heldK = (id: ShapeId, k: string): boolean => id === 'ward' && k !== 'dragonRush';
  it('out of 盾焰喷射 and 龙盾格挡 too', () => {
    setShape('ward'); open(); setShape('ward'); inp.held.dragonBreath = true; press('dragonBreath'); until(() => !!heldNow(), 1); secs(0.4); turn('drill'); inp.held.dragonBreath = false; expect([heldNow(), goingsNow()[0].n]).toEqual([null, 1]); until(free);
    setShape('ward'); press('dragonMight'); until(planted, 1); secs(0.4); turn('drill'); expect([planted(), goingsNow().at(-1)!.n]).toEqual([false, 1]); until(free);
  });
  it('before the state a 龙技 is seen through to where anything can follow it', () => { const d = S.dragonRush.forms!.drill!; setShape('drill'); begin('dragonRush'); inp.pad = { ...WAY.ward!, run: false }; let at = -1; for (let i = 0; i < 120 && at < 0; i++) { press('shape'); const t = h().mt; tick(STEP); if (h().mkey === 'shape') at = t; } inp.pad = null; expect(at).toBeGreaterThanOrEqual(d.cancel - STEP); });
  it('with wings off the floor too: down out of the sky, and that is where it strikes', () => {
    open(); setShape('wing'); const m = foe(30); press('jump'); until(() => h().z > 40, 1); h().x = 400; turn('ward'); expect(h().z).toBeGreaterThan(20); rest(); expect(lost(m)).toBeGreaterThan(0); until(free, 2); expect([h().z, heroShape(), bodySwaps()]).toEqual([0, 'ward', 1]);
  });
  it.each(['run', 'dash'] as const)('… straight down, whatever way he was going (%s): he lands in the middle of it', (how) => {
    open(); setShape('wing'); h().x = 300; inp.pad = { x: 1, y: 0, run: true }; steps(20); press('jump'); until(() => h().z > 30, 1); if (how === 'dash') { press('dragonRush'); until(() => h().mkey === 'dragonRush' && h().mt > 0.27, 1); } inp.pad = null; h().cds.shape = 0; inp.pad = { ...WAY.ward!, run: false }; until(() => { press('shape'); return heroShape() === 'ward'; }, 0.5); inp.pad = null; const q = goingsNow().at(-1)!; expect(q.id).toBe('wing'); until(() => h().z <= 0, 1); expect(Math.abs(h().x - q.x)).toBeLessThan(3);
  });
  it('a 龙技 left the moment it is out has struck all the same, at any casting speed', () => {
    for (const cspd of [0, 0.25, 0.4, 0.7, 1, 1.6]) for (const id of SHAPES) for (const k of ARTS) { if (heldK(id, k) || (id === 'drill' && k === 'dragonMight') || (id === 'free' && k === 'dragonMight')) continue; hall(); setAttrs({ patk: 1000, cspd }); setShape(id); open(); setShape(id); foe(id === 'wing' ? 90 : 60); begin(k); inp.pad = { ...WAY[id === 'ward' ? 'drill' : 'ward']!, run: false }; for (let i = 0; i < 240 && h().mkey !== 'shape'; i++) { h().cds.shape = 0; press('shape'); tick(STEP); } inp.pad = null; expect(h().mkey, `${id} ${k} ${cspd}`).toBe('shape'); secs(1.6); expect(dojoStats().moves[k]?.hits ?? 0, `${id} ${k} ${cspd}`).toBeGreaterThan(0); }
  });
  it('pressed as soon as the 龙技 has begun: kept, with its way, till it is out', () => {
    for (const [id, k] of [['drill', 'dragonBreath'], ['drill', 'dragonRush'], ['mount', 'dragonRush'], ['mount', 'dragonMight'], ['wing', 'dragonMight']] as const) { hall(); setShape(id); open(); setShape(id); foe(60); begin(k); h().cds.shape = 0; inp.pad = { ...WAY.ward!, run: false }; press('shape'); steps(2); inp.pad = null; until(() => h().mkey !== k, 1.5); expect([heroShape(), h().mkey, swapOpen(), goingsNow()[0]?.n], `${id} ${k}`).toEqual(['ward', 'shape', false, 1]); expect(dojoStats().moves[k].hits, `${id} ${k}`).toBeGreaterThan(0); }
  });
  it('the way let go of again within a hit-stop still counts', () => {
    setShape('drill'); open(); setShape('drill'); foe(60); begin('dragonRush'); until(() => game.freeze > 0 && h().mt > 0.44, 2); h().cds.shape = 0; keys.ArrowLeft = true; press('shape'); keys.ArrowLeft = false; until(() => heroShape() !== 'drill', 0.5); expect([heroShape(), swapOpen()]).toEqual(['ward', false]);
  });
  it('no mana for it: 盾焰喷射 goes on', () => { setShape('ward'); open(); setShape('ward'); setHeroSw({ infMp: false }); inp.held.dragonBreath = true; press('dragonBreath'); until(() => !!heldNow(), 1); h().mp = 1; h().cds.shape = 0; inp.pad = { ...WAY.drill!, run: false }; press('shape'); steps(4); inp.pad = null; expect([!!heldNow(), heroShape(), bodySwaps()]).toEqual([true, 'ward', 0]); inp.held.dragonBreath = false; });
  it('with wings off the floor and no way held: nothing, he flies on', () => { open(); setShape('wing'); press('jump'); until(() => h().z > 20, 1); h().cds.shape = 0; press('shape'); steps(4); expect([swapOpen(), heroShape(), bodySwaps()]).toEqual([false, 'wing', 0]); until(free, 2); });
  it('under the floor not till he is out of it', () => { setShape('drill'); open(); setShape('drill'); foe(90); begin('dragonBreath'); inp.pad = { ...WAY.ward!, run: false }; until(() => { h().cds.shape = 0; press('shape'); if (heroShape() !== 'drill') throw new Error('too early'); return h().mt >= 0.4; }); until(() => heroShape() === 'ward', 1); inp.pad = null; });
});

describe('the rest of its table', () => {
  it.each(['bash', 'maul', 'swath', 'sunder', 'chains', 'lightHammer'])('%s burns whom it strikes', (k) => { const m = foe(k === 'lightHammer' ? 90 : 36); cast(k); secs(0.6); expect(lost(m)).toBeGreaterThan(0); expect(has(m, 'burn')).toBe(false); m.hp = HP; open(); cast(k); secs(0.6); expect(lost(m)).toBeGreaterThan(0); expect(has(m, 'burn')).toBe(true); });
  it.each(SHAPES)('as %s the third of 普攻 burns; the first does not', (id) => { open(); setShape(id); const m = foe(40); inp.held.atk = true; press('atk'); until(() => h().mkey === 'atk2', 3); expect(has(m, 'burn')).toBe(false); until(() => h().mkey === 'atk3', 3); const c = h().cast; until(() => has(m, 'burn'), 1); inp.held.atk = false; expect(h().cast).toBe(c); });
  it('a 完美举盾: 换形 there and then, each 龙技 sooner; before the state neither', () => {
    const struck = (): void => { h().cds.guard = 0; inp.held.guard = true; press('guard'); steps(3); expect(hitTarget({ team: 1, atk: 1000, lv: 40, hit: 1e9 }, h(), { mult: 1, knock: 60, stun: 0.5 }, h().x + 40)).toBe(false); inp.held.guard = false; };
    Object.assign(h().cds, { shape: 2, dragonBreath: 5, dragonRush: 1, dragonMight: 9 }); struck(); expect(h().cds.shape!).toBeGreaterThan(1.8); until(free);
    open(); Object.assign(h().cds, { shape: 0.7, dragonBreath: 5, dragonRush: 1, dragonMight: 9 }); struck(); expect([h().cds.shape, h().cds.dragonRush]).toEqual([0, 0]); expect(h().cds.dragonBreath!).toBeCloseTo(5 - A.sooner, 0); expect(h().cds.dragonMight!).toBeCloseTo(9 - A.sooner, 0);
  });
  it('… and of 龙盾格挡\'s first moments, its own cooldown among them', () => { open(); setShape('ward'); press('dragonMight'); until(planted, 1); until(() => h().st > 0.03, 1); hitTarget({ team: 1, atk: 1000, lv: 40, hit: 1e9 }, h(), { mult: 1, knock: 60, stun: 0.5 }, h().x + 40); expect(planted()).toBe(true); until(() => !planted(), 4); steps(2); expect(h().cds.dragonMight!).toBeLessThanOrEqual(skillCd('dragonMight', S.dragonMight.cd) - A.sooner + 0.1); });
});

describe('真龙降临', () => {
  it('霸体 to its end, untouchable at first, as the outline says', () => { open(); begin('oneBody'); expect(h().move!.name).toBe('真龙降临'); steps(1); expect(statusOf(h())).toBe('inv'); secs(0.4); expect(statusOf(h())).toBe('armor'); secs(1.5); expect(statusOf(h())).toBe('armor'); expect(until(free)).toBeGreaterThan(0.5); });
  it('from the left to the right: each once, as it comes to him; before him and behind, all the height of the floor; nobody out of the picture', () => {
    open(); const l = [-160, -60, 50, 190].map((x, i) => foe(x, 'golem', i * 8 - 12)), out = foe(900); begin('oneBody'); secs(R.from - 0.1); for (const m of l) expect(lost(m)).toBe(0); const at: number[] = []; for (const m of l) { until(() => lost(m) > 0, 1.6); at.push(h().mt); for (const o of l.slice(l.indexOf(m) + 1)) expect(lost(o)).toBe(0); } const a = l.map(lost); until(free, 3);
    expect(l.map(lost).every((v, i) => v >= a[i] && v < a[i] * 1.5) /* (and the burning) */).toBe(true); expect(dojoStats().moves['oneBody.unleash'].hits).toBe(4); expect(lost(out)).toBe(0); for (const m of l) expect(has(m, 'burn')).toBe(true); expect([...at].sort((x, y) => x - y)).toEqual(at); expect(at[3] - at[0]).toBeCloseTo((R.to - R.from) * 350 / VW, 1);
  });
  it('the harder for each 换形 there has been', () => { const one = (n: number): number => { hall(); open(); for (let i = 0; i < n; i++) turn(i % 2 ? 'ward' : 'drill'); expect(bodySwaps()).toBe(n); rest(); const m = foe(60); h().x = 400; m.x = 460; begin('oneBody'); expect(dragonNow()!.n).toBe(n); until(() => lost(m) > 0, 3); return lost(m); }, a = one(0), b = one(6); expect(b / a).toBeCloseTo(wallMult(R, 6) / wallMult(R, 0), 1); expect(wallMult(R, 6)).toBeCloseTo(R.hit.mult! + 6 * R.per); });
  it('the state over before the fire is out: as many as there were; the state is not shortened by it', () => { open(); for (const s of ['drill', 'ward'] as const) turn(s); rest(); until(free); awakeNow()!.left = 0.3; begin('oneBody'); until(() => !awakeNow(), 1); expect(dragonNow()!.n).toBe(2); const m = foe(40); until(() => lost(m) > 0, 3); });
  it.each([0, 2, 4, 6, 8, 14])('as his shield, %i frames after a 完美举盾: her fire goes out at once as ever, and the wall comes', (n) => {
    open(); setShape('ward'); const m = foe(60); h().cds.guard = 0; inp.held.guard = true; press('guard'); steps(3); hitTarget({ team: 1, atk: 1000, lv: 40, hit: 1e9 }, h(), { mult: 1, knock: 60, stun: 0.5 }, h().x + 40); inp.held.guard = false; steps(n); begin('oneBody'); until(free, 4); expect(dojoStats().moves.pet?.hits ?? 0).toBe(1); expect(dojoStats().moves['oneBody.unleash'].hits).toBe(1); expect(lost(m)).toBeGreaterThan(0);
  });
  it('once a state, no price; it breaks a boss\'s wind-up', () => { open(); const b = foe(70, 'boss', 0, 'foreman'); b.mv = Object.entries(DEFAULT_DATA.bosses.foreman.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; const mp = h().mp; begin('oneBody'); expect(h().mp).toBe(mp); until(() => dragonNow()?.x != null, 2); go(b, 'wind'); b.st = -9; until(() => b.state === 'interrupted', 1.5); until(free, 3); const c = h().cast; h().cds.oneBody = 0; press('oneBody'); steps(5); expect(h().cast).toBe(c); });
  it('from her back: she is off under him, and that is no 换形', () => { open(); setShape('mount'); begin('oneBody'); expect([mounted(), heroShape(), dragonNow()!.n]).toEqual([false, 'free', 0]); });
  it('he falls: no fire any more', () => { open(); const m = foe(200); begin('oneBody'); secs(1); h().dead = true; steps(2); expect([dragonNow(), goingsNow().length]).toEqual([null, 0]); secs(1.5); expect(lost(m)).toBe(0); });
  it('fifty in the picture: once each, in good time', () => { open(); const l = Array.from({ length: 50 }, (_, i) => foe(-150 + i * 7, 'golem', (i % 5) * 6 - 12)), t = performance.now(); begin('oneBody'); until(free, 4); expect(performance.now() - t).toBeLessThan(3000); expect(l.every((m) => lost(m) > 0)).toBe(true); expect(dojoStats().moves['oneBody.unleash'].hits).toBe(50); });
});
it('the reactions are counted', () => { open(); const m = foe(40); cast('bash'); cast('dragonBreath'); turn('drill'); rest(); expect(Object.keys(awakeStats().reacts)).toEqual(expect.arrayContaining(['bash', 'burns', 'dragonBreath', 'swap'])); expect(m.dead).toBeFalsy(); });

describe('a mouthful of fire after 冲锋 and 坠盾', () => {
  const F = A.flare, run = (): void => { h().x = 300; inp.pad = { x: 1, y: 0, run: true }; until(() => h().state === 'run', 1); steps(4); press('atk'); until(() => h().mkey === 'dash', 1); inp.pad = null; };
  it.each(SHAPES)('as %s: along the floor before him once 冲锋 is over, struck anybody or not; not before the state', (id) => {
    setShape(id); run(); until(free, 2); expect(goingsNow().length).toBe(0); open(); setShape(id); run(); until(() => goingsNow().length > 0, 1); expect(goingsNow()).toHaveLength(1); expect(goingsNow()[0]).toMatchObject({ flare: 'dash', id }); const x = h().x, d = dojoStats().moves.oneBody?.hits ?? 0, m = foe(0); m.x = goingsNow()[0].x + F.dash[id]! - 4; rest(); expect(x).toBeGreaterThan(300); expect(has(m, 'burn')).toBe(true); expect(dojoStats().moves.oneBody.hits).toBe(d + 1); until(free, 2); expect(goingsNow().length).toBe(0); expect([bodySwaps(), bodyArts()]).toEqual([0, 0]);
  });
  it.each(SHAPES.filter((q) => q !== 'wing'))('as %s: both ways as he lands', (id) => { open(); setShape(id); const a = foe(F.land[id]! - 2), b = foe(-F.land[id]! + 2); press('jump'); until(() => h().z > 20, 1); press('atk'); until(() => goingsNow().length > 0, 2); expect(goingsNow()[0].flare).toBe('land'); rest(); expect([has(a, 'burn'), has(b, 'burn')]).toEqual([true, true]); until(free, 2); expect(goingsNow().length).toBe(0); });
  it('a cut in the air has none', () => { open(); setShape('wing'); press('jump'); until(() => h().z > 20, 1); press('atk'); until(() => h().mkey === 'air', 1); until(free, 3); expect(awakeStats().reacts.land).toBeUndefined(); });
});

describe('what is said', () => {
  const lines = (id: ShapeId): string[] => shapeBox(id).lines.map((l) => l.text), dim = (id: ShapeId): boolean => shapeBox(id).lines.at(-1)!.col === 'dim';
  it('its box: each going-off, the fire, the eleven lines, no number of them by hand', () => {
    const t = skillInfo('oneBody')!.lines.map((l) => l.text); for (const l of ['解放收尾：220%', '盾形收尾：240%', '剑形收尾：280%', '翼形收尾：280%', '骑乘收尾：240%', '冲锋、坠盾的火：60%', '大龙：1600%', '在那个样子里每放一个龙技，收尾重 40%。', '换形冷却只剩 25%。', '完美举盾，换形当场转好，龙技少等 2 秒。', '真龙降临：每换一次样子，火多烧 5%。', '解放的霸体：整个动作']) expect(t.some((q) => q.startsWith(l)), l).toBe(true); expect(t.some((q) => q.startsWith('灼烧'))).toBe(true);
    open(); setShape('drill'); cast('bash'); setShape('drill'); cast('dragonRush'); turn('ward'); setShape('wing'); cast('dragonRush'); until(free); const u = skillInfo('oneBody')!.lines.map((l) => l.text); expect(u.findIndex((q) => q.startsWith('翼形收尾：392%'))).toBeLessThan(u.findIndex((q) => q.startsWith('解放收尾'))); expect(u.some((q) => q.startsWith('大龙：1680%'))).toBe(true);
  });
  it('the five cells of 换形: what leaving each does, grey till the state is on; never more than twelve lines', () => {
    for (const id of SHAPES) { expect(lines(id).at(-1)).toMatch(/^觉醒里换走，.+%（\d+）。$/); expect(dim(id)).toBe(true); expect(lines(id).length, id).toBeLessThanOrEqual(12); } open(); setShape('drill'); cast('dragonRush'); expect(dim('drill')).toBe(false); expect(lines('drill').at(-1)).toContain('392%'); expect(lines('ward').at(-1)).toContain('240%');
    setHeroSw({ learnAll: false }); save.lv = 20; if (!lines('free').some((l) => l.startsWith('觉醒里'))) expect(lines('free').some((l) => l.includes('才喷'))).toBe(true);
  });
  it('the state\'s own icon: what has been used, how many 换形', () => { open(); setShape('drill'); const t = (): string[] => statusInfo({ id: 'awake' })!.lines.map((l) => l.text); expect(t()).toContain('这个样子还没放过龙技。'); cast('dragonRush'); expect(t()).toContain('这个样子放过 1 个龙技，收尾重 40%。'); turn('ward'); expect(t()).toContain('换过 1 次样子，火多烧 5%。'); until(free); begin('oneBody'); expect(t().some((l) => l.startsWith('换过'))).toBe(false); });
});
