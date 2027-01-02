// BACKLOG 318 (SPEC M11 7., 验收·六个基础技能): a 骑士's 重锤, 横扫, 审判之锤 and 复苏 by real presses; where they come from; 霸体 as statusOf says.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { giftNow, giftStore } from '../../src/logic/gift';
import { beatHeal, fallsNow, hammerAt, heldLeaves, heldNow } from '../../src/logic/held';
import { knows, learned, learnedSkills } from '../../src/logic/absorb';
import { coreSkill } from '../../src/logic/chapter';
import { tidyLayout } from '../../src/logic/skillbar';
import { barName } from '../../src/logic/branch';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusOf } from '../../src/logic/status';
import { dojoStats } from '../../src/logic/dojoStats';
import { runStats } from '../../src/logic/stats';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, SW = D.skills.swath, LH = D.skills.lightHammer, K = LH.hammer!, RV = D.skills.revive, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): number => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } return n * STEP; };
const h = (): Hero => W.hero!;
function hall(all = true, lv = 20): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(lv); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: all }); save.bar = tidyLayout();
  for (const e of posts()) e.remove = true; steps(1); h().x = 300; h().inv = 0; h().maxHp = h().hp = 1e6;
}
function foe(dx: number, kind: MonKind = 'skeleton', bid?: string, dy = 0): Mon {
  const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
const start = (k: string): void => { h().cds[k] = 0; h().mp = h().maxMp; inp.held[k as 'atk'] = true; press(k as never); };
const use = (k: string): void => { const c = h().cast; start(k); inp.held[k as 'atk'] = false; until(() => h().cast > c); };
/** `k` held for `s` s, and let go. */
function hold(k: string, s: number): void { start(k); until(() => h().state === 'charge'); secs(s); inp.held[k as 'atk'] = false; }
const hitsOf = (k: string): number => dojoStats().moves[k]?.hits ?? 0;
const lost = (m: Mon): number => HP - m.hp;
const hurt = (m: Mon): void => { hitTarget(m, h(), { mult: 0.01, stun: 0.3 }, m.x); };

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; game.doorOpen = false; W.D = clone(DEFAULT_DATA); });

describe('where they come from', () => {
  it('Lv3 审判之锤; the star cores of 老霍克, 巴克, 哈罗德 the other three; of no other class', () => {
    expect(['hawk', 'buck', 'harold'].map((b) => coreSkill(D.bosses[b], null, 'knight'))).toEqual(['maul', 'swath', 'revive']); expect(coreSkill(D.bosses.grin, null, 'knight')).toBeNull();
    hall(false, 2); expect(learnedSkills()).toEqual(['guard', 'bash']); setHeroLv(3); expect(learnedSkills()).toEqual(['guard', 'bash', 'lightHammer']); save.cleared = 3; setHeroLv(8); expect(learned('revive')).toBe(true); expect([knows('maul'), knows('swath'), knows('revive')]).toEqual([true, true, false]); setHeroLv(9); expect(knows('revive')).toBe(true);
    for (const c of ['swordsman', 'gunner', 'mage', 'assassin']) { setClass(c); setHeroLv(50); for (const k of ['maul', 'swath', 'lightHammer', 'revive']) expect(learned(k), c + k).toBe(false); }
  });
  it('the skill info, as the fight reads it', () => {
    const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
    expect(text('maul')).toEqual(expect.arrayContaining(['通用 · 剑盾 · 物理', '跳起来，把盾当锤子砸下去。', '地上往前裂开一条缝，绊倒缝上的敌人。', '举盾挡住的，这一下还回去。', '霸体：整个动作'])); expect(skillInfo('maul')!.parts.map((p) => [p.part, p.mult])).toEqual([['盾', 3.2], ['裂缝', 1.2]]);
    expect(text('swath')).toEqual(expect.arrayContaining(['抡圆了扫 3 下，一下比一下宽。', '霸体：整个动作'])); expect(skillInfo('swath')!.parts.map((p) => [p.part, p.mult])).toEqual([['扫', 1.1], ['扫', 1.2], ['扫', 2]]);
    expect(text('lightHammer')).toEqual(expect.arrayContaining(['圣骑士的基础技能 · 圣光 · 物理', '蓄力：按住最长 1.2 秒，越久越大。', '按着时挨了打，锤子当场掉下来。', '蓄满算重击，能打断首领。'])); expect(skillInfo('lightHammer')!.parts.map((p) => [p.part, p.mult])).toEqual([['锤', 1.3], ['锤', 3.2]]);
    expect(text('revive')).toEqual(expect.arrayContaining(['圣骑士的基础技能 · 圣光', `每拍回 ${Number((beatHeal(RV.beat!) * 100).toFixed(2))}% 生命，最多 5 拍。`, '挨打就断，松手就停。'])); expect(['maul', 'swath', 'lightHammer', 'revive'].map(barName)).toEqual(['重锤', '横扫', '光锤', '复苏']);
  });
});

describe('重锤', () => {
  it('lands 0.46 s in, strikes all round him and throws them up; the floor splits 0.08 s later as far as 200, nobody takes both who is in the air', () => {
    const near = foe(-50), on = foe(120), off = foe(120, 'skeleton', undefined, 24), far = foe(225); use('maul'); until(() => lost(near) > 0); expect(Math.abs(h().mt - 0.46)).toBeLessThan(0.025); expect(near.state).toBe('air'); expect(lost(on)).toBe(0);
    const t = h().mt; until(() => lost(on) > 0); expect(Math.abs(h().mt - t - 0.08)).toBeLessThan(0.02); expect(on.state).toBe('down'); expect(lost(near) / lost(on)).toBeCloseTo(3.2 / 1.2, 1); expect([lost(off), lost(far)]).toEqual([0, 0]);
    expect(on.st).toBeCloseTo(0.2, 1); expect(Math.abs(until(() => on.state !== 'down') - 0.6)).toBeLessThan(0.08); /* (the hit-stop with it) */ until(free); expect(hitsOf('maul')).toBe(2);
  });
  it('an elite and a boss on the crack take the blow and stand; a boss close by takes both, and is broken out of a wind-up', () => {
    const g = foe(120, 'golem'), b = foe(160, 'boss', 'hawk'); use('maul'); until(free); expect([lost(g) > 0, lost(b) > 0, g.state === 'down', b.state === 'down']).toEqual([true, true, false, false]);
    hall(); const c = foe(50, 'boss', 'hawk'); c.brkCd = 0; go(c, 'wind'); c.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; use('maul'); until(() => c.state === 'interrupted', 1); until(free); expect(hitsOf('maul')).toBe(2);
  });
  it('what is on the shield goes into the blow, not into the crack; in the air it stays', () => {
    const plain = ((): number => { const m = foe(0); use('maul'); until(() => lost(m) > 0); return lost(m); })(); hall(); giftStore(1, true); const m = foe(0), q = foe(120); use('maul'); until(() => lost(m) > 0); expect(lost(m) / plain).toBeCloseTo((3.2 + D.skills.guard.byCls!.knight.guard.gift!.k) / 3.2, 1); expect(giftNow()!.v).toBe(0);
    until(() => lost(q) > 0); expect(lost(q) / plain).toBeCloseTo(1.2 / 3.2, 1); hall(); giftStore(1, true); use('maul'); until(free); expect(giftNow()!.v).toBe(1);
  });
  it('the crack stops at the wall and at the shut door, either way', () => {
    const len = (x: number, face: number): number => { hall(); h().x = x; h().face = face; use('maul'); until(() => W.parts.some((p) => p.t === 'crack')); return (W.parts.find((p) => p.t === 'crack') as { len: number }).len; };
    expect(len(400, 1)).toBe(160); expect(len(100, -1)).toBe(60); expect(len(DOOR_STOP - 90, 1)).toBeCloseTo(50, 0); expect(DOOR_STOP).toBeLessThan(ROOM.w); hall(); h().x = DOOR_STOP; h().face = 1; use('maul'); until(free); expect(W.parts.some((p) => p.t === 'crack')).toBe(false);
  });
  it('running into it he comes down where he jumped', () => { inp.pad = { x: 1, y: 0, run: true }; secs(0.5); expect(h().state).toBe('run'); use('maul'); const x = h().x; until(() => h().slammed); expect(Math.abs(h().x - x)).toBeLessThan(8); inp.pad = null; });
});

describe('举盾 after one of them', () => {
  it.each([['maul', 0.72], ['swath', 1.06]] as const)('%s: the key down since long before, the shield is up once he can leave it, not 完美', (k, at) => {
    use(k); secs(0.2); inp.held.guard = true; press('guard'); let t = 0; until(() => { t = h().state === 'move' ? h().mt : t; return h().state === 'guard'; }, 2); expect(Math.abs(t - at)).toBeLessThan(0.03); expect(h().move).toBeNull(); expect(statusOf(h())).toBeNull(); inp.held.guard = false; until(free);
  });
});

describe('横扫', () => {
  it('three, each wider; behind him too; he walks; attack speed runs the whole of it', () => {
    const at = (dx: number): number => { hall(); const m = foe(dx, 'golem'); m.km = 0; const x = m.x; use('swath'); let n = 0, was = 0; while (!free()) { tick(STEP); m.x = x; if (lost(m) > was) { n++; was = lost(m); } } return n; };
    expect([at(-38), at(85), at(-85)]).toEqual([3, 2, 0]);
    hall(); use('swath'); inp.pad = { x: 1, y: 0, run: false }; const x = h().x, t = until(free); expect(h().x - x).toBeGreaterThan(30); inp.pad = null; expect(t).toBeCloseTo(SW.dur, 1); hall(); setAttrs({ patk: 1000, aspd: 0.5 }); use('swath'); expect(until(free)).toBeCloseTo(SW.hits![0].t + (SW.dur - SW.hits![0].t) / 1.5, 1);
  });
});

describe('霸体', () => {
  it.each(['maul', 'swath'])('%s from end to end, at any attack speed: struck, he goes on; 审判之锤 and 复苏 have none', (k) => {
    for (const aspd of [0, 0.5]) { hall(); setAttrs({ patk: 1000, aspd }); const m = foe(300); use(k); let n = 0; while (h().state === 'move') { expect(statusOf(h())).toBe('armor'); if (n++ % 12 === 0) hurt(m); tick(STEP); expect(['move', 'idle', 'jump']).toContain(h().state); } expect(statusOf(h())).toBeNull(); expect(h().hp).toBeLessThan(1e6); }
    for (const q of ['lightHammer', 'revive']) { hall(); start(q); until(() => h().state === 'charge'); secs(0.3); expect(statusOf(h())).toBeNull(); inp.held[q as 'atk'] = false; }
  });
});

describe('审判之锤', () => {
  it('hangs over the nearest before him, goes with them, and is let down where it is', () => {
    const a = foe(90, 'skeleton', undefined, 10), b = foe(150); foe(-60); start('lightHammer'); until(() => h().state === 'charge'); expect([heldNow()!.x, heldNow()!.y]).toEqual([a.x, a.y]); a.x += 20; secs(0.4); expect(Math.abs(heldNow()!.x - a.x)).toBeLessThan(1);
    a.dead = true; secs(0.4); expect(Math.abs(heldNow()!.x - b.x)).toBeLessThan(1); const x = heldNow()!.x; inp.held['lightHammer' as 'atk'] = false; until(() => fallsNow().length > 0); b.x += 62; expect(until(() => !fallsNow().length)).toBeCloseTo(K.fall, 1); expect(fallsNow()).toEqual([]); expect(Math.abs(x - 450)).toBeLessThan(1); expect(lost(b)).toBe(0);
  });
  it.each([0, 20, 38])('somebody %i px off, right against him, is struck', (dx) => { const m = foe(dx, 'golem'); m.km = 0; hold('lightHammer', 0.3); until(() => lost(m) > 0, 1); expect(lost(m)).toBeGreaterThan(0); });
  it('nobody there: `plain` px off; not past the wall; the cooldown from the moment he lets go', () => {
    hold('lightHammer', 0.5); expect(heldNow()!.x).toBe(300 + K.plain); expect(h().cds.lightHammer).toBeCloseTo(LH.cd, 5); until(free); secs(1); expect(h().cds.lightHammer).toBeLessThan(LH.cd - 0.9); hall(); h().x = 60; h().face = -1; hold('lightHammer', 0.2); expect(heldNow()!.x).toBeGreaterThan(0); until(free);
  });
  it('the longer the harder and the wider; a 重击 from 1.0 s on; by itself at 1.2 s', () => {
    const dmg = (s: number, dx = 110): number => { hall(); const m = foe(110, 'golem'); m.km = 0; start('lightHammer'); until(() => h().state === 'charge'); secs(s); m.x = h().x + 110; const t = heldNow()?.p ?? 1; inp.held['lightHammer' as 'atk'] = false; m.x += dx - 110; until(() => lost(m) > 0 || (!fallsNow().length && free()), 2); expect(hammerAt(K, t).mult).toBeLessThanOrEqual(4); return lost(m); };
    const tap = dmg(0), full = dmg(1.3); expect(full / tap).toBeCloseTo(3.2 / 1.3, 0); expect(hammerAt(K, 0)).toEqual({ r: 30, mult: 1.3 }); expect(hammerAt(K, 1)).toEqual({ r: 54, mult: 3.2 });
    const breaks = (s: number): string => { hall(); const b = foe(110, 'boss', 'hawk'); hold('lightHammer', s); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; until(() => lost(b) > 0, 1); return b.state; };
    expect([breaks(0.8), breaks(1.05)]).toEqual(['wind', 'interrupted']); hall(); start('lightHammer'); until(() => h().state === 'charge'); expect(until(() => h().state === 'move')).toBeCloseTo(1.2, 1); inp.held['lightHammer' as 'atk'] = false;
  });
  it('struck, it comes down there and then, as large as it is; by 后跳, 前滚翻 and 举盾 too, and he is off', () => {
    const m = foe(110, 'golem'); m.km = 0; start('lightHammer'); until(() => h().state === 'charge'); secs(0.6); const c = h().cast; hurt(m); until(() => fallsNow().length > 0, 0.3); expect(h().state).toBe('hurt'); expect(fallsNow()[0].p).toBeCloseTo(0.5, 1); until(() => lost(m) > 0); expect([h().cast, runStats().moves.lightHammer.uses]).toEqual([c + 1, 1]); expect(h().cds.lightHammer).toBeGreaterThan(5); inp.held['lightHammer' as 'atk'] = false;
    for (const [b, want] of [['back', 'move'], ['roll', 'move'], ['guard', 'guard']] as const) { hall(); start('lightHammer'); until(() => h().state === 'charge'); secs(0.3); inp.held.guard = b === 'guard'; press(b); steps(2); expect([h().state, fallsNow().length], b).toEqual([want, 1]); inp.held.guard = false; }
  });
  it('struck in the very frame after he let go, it comes down all the same', () => {
    const m = foe(110, 'golem'); m.km = 0; hold('lightHammer', 0.6); until(() => h().state === 'move'); expect(fallsNow()).toHaveLength(1); hurt(m); until(() => h().state === 'hurt', 0.3); until(() => lost(m) > 0, 0.5); expect(lost(m)).toBeGreaterThan(0); expect(runStats().moves.lightHammer.uses).toBe(1);
  });
  it('a blow he takes no harm from leaves it be: 无敌 and a miss; another room: nothing comes down', () => {
    const m = foe(200); start('lightHammer'); until(() => h().state === 'charge'); secs(0.3); h().inv = 1; hurt(m); steps(1); expect(heldNow()).not.toBeNull(); inp.held['lightHammer' as 'atk'] = false; until(() => fallsNow().length > 0); heldLeaves(h()); expect(fallsNow()).toEqual([]); until(free); expect(lost(m)).toBe(0);
  });
});

describe('复苏', () => {
  const beats = (): number => heldNow()?.n ?? 0, MAX = 1e6;
  it('a beat every 0.4 s, 2.5% each with 信仰 on it, five and he is up; full of life it can be done as well', () => {
    const one = MAX * beatHeal(RV.beat!); expect(beatHeal(RV.beat!)).toBeGreaterThan(RV.beat!.heal); h().hp = 1000; start('revive'); until(() => h().state === 'charge'); expect(until(() => beats() === 1)).toBeCloseTo(0.4, 1); expect(h().hp).toBeCloseTo(1000 + one, 0); expect(until(() => h().state === 'move')).toBeCloseTo(1.6, 1); expect(h().hp).toBeCloseTo(1000 + 5 * one, 0); until(free); inp.held['revive' as 'atk'] = false;
    hall(); start('revive'); until(() => beats() === 2); expect(h().hp).toBe(MAX); inp.held['revive' as 'atk'] = false; until(free);
  });
  it('let go, no more of it; struck, it is over; the cooldown runs from then', () => {
    h().hp = 1000; hold('revive', 1); until(free); const hp = h().hp; secs(1); expect(hp).toBeCloseTo(1000 + 2 * MAX * beatHeal(RV.beat!), 0); expect(h().hp).toBe(hp); const m = foe(200); start('revive'); until(() => beats() === 1); hurt(m); until(() => !heldNow(), 0.3); expect(h().state).toBe('hurt'); const q = h().hp; secs(1); expect(h().hp).toBe(q); expect(h().cds.revive).toBeCloseTo(RV.cd - 1, 0); inp.held['revive' as 'atk'] = false;
  });
  it('举盾, 后跳 and 前滚翻 take him out of it', () => { for (const b of ['back', 'roll', 'guard'] as const) { hall(); start('revive'); until(() => beats() === 1); inp.held.guard = b === 'guard'; press(b); steps(2); expect([h().state, heldNow()], b).toEqual([b === 'guard' ? 'guard' : 'move', null]); inp.held.guard = false; } });
  it('with 施放速度 both go faster', () => { setAttrs({ patk: 1000, cspd: 1 }); start('revive'); until(() => h().state === 'charge'); expect(until(() => beats() === 1)).toBeCloseTo(0.2, 1); inp.held['revive' as 'atk'] = false; until(free); start('lightHammer'); until(() => h().state === 'charge'); expect(until(() => h().state === 'move')).toBeCloseTo(0.6, 1); inp.held['lightHammer' as 'atk'] = false; });
});
