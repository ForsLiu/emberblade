// BACKLOG 316 (SPEC M11 5., 验收·举盾和还礼): a 骑士's 举盾 by real presses, what it stores and gives back, what it sends back, 盾击; 格挡 of the others is as it was.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { addPost, endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { giftNow, giftStore, giftUp } from '../../src/logic/gift';
import { guardNow } from '../../src/logic/guard';
import { fireOrb } from '../../src/logic/mobs5';
import { bossRing, fireShot, lobKegs, rollCart, throwBomb } from '../../src/logic/projectiles';
import { knows, learned } from '../../src/logic/absorb';
import { tidyLayout } from '../../src/logic/skillbar';
import { skillSpec } from '../../src/logic/branch';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import type { DojoStats } from '../../src/logic/dojoStats';
import type { AttackData, BossAttack } from '../../src/logic/data';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, S = D.skills.guard.byCls!.knight.guard, GIFT = S.gift!, BASH = D.skills.bash, K = D.moves.knight, HP = 1e7;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, B = (): ReturnType<typeof runStats>['branch'] => runStats().branch;
function hall(cls = 'knight', all = true): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass(cls); setHeroLv(20); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: all }); save.bar = tidyLayout();
  for (const e of posts()) e.remove = true; steps(1); h().x = 300; h().inv = 0; h().maxHp = h().hp = 1e6;
}
function foe(kind: MonKind, dx: number, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, atk: 1000, hit: 1e9 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m;
}
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
/** 举盾 up, `s` s ago. */
function raise(s = 0): void { h().cds.guard = 0; inp.held.guard = true; press('guard'); until(() => h().state === 'guard'); steps(Math.round(s / STEP)); }
const drop = (): void => { inp.held.guard = false; until(free); };
/** `m` strikes him with a blow of `mult`, `s` s after the shield went up. */
function struck(m: Mon, mult: number, s: number): void { raise(s); hitTarget(m, h(), { mult, knock: 50, stun: 0.3 }, m.x); drop(); }
const PERFECT = 0.05, HELD = 0.3;
function use(k: string): void { const c = h().cast; h().cds[k] = 0; h().mp = h().maxMp; press(k as never); until(() => h().cast > c); until(free); steps(1); }
function third(): void { for (const k of ['atk1', 'atk2', 'atk3']) { press('atk'); until(() => h().mkey === k); until(() => h().mt >= h().move!.cancel || h().state !== 'move'); } until(free); }

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('举盾 is 格挡, his from the start', () => {
  it('known at Lv1 and on the bar with 盾击; the others learn theirs at the 镜湖, by the old name and numbers', () => {
    hall('knight', false); setHeroLv(1); expect([knows('guard'), knows('bash')]).toEqual([true, true]); expect(tidyLayout().slice(0, 3)).toEqual(['guard', 'bash', null]); expect(skillSpec('guard')).toMatchObject({ name: '举盾', lv: 1, mp: 0, cd: 0.8 });
    for (const c of ['swordsman', 'gunner', 'mage', 'assassin']) { hall(c, false); setHeroLv(50); expect([learned('guard'), learned('bash')], c).toEqual([false, false]); expect(skillSpec('guard'), c).toBe(W.D.skills.guard); expect(giftNow(), c).toBeNull(); }
  });
  it('he walks with it, at `move` of his walk, up and down too; another stands', () => {
    const far = (c: string): [number, number] => { hall(c); raise(0.25); const { x, y } = h(); inp.pad = { x: 1, y: -1, run: true }; steps(30); inp.pad = null; const d: [number, number] = [h().x - x, y - h().y]; drop(); return d; };
    const [x, y] = far('knight'), H = D.hero; expect(x / (H.walk * 0.5)).toBeCloseTo(S.move!, 1); expect(y / (H.depthWalk * 0.5)).toBeCloseTo(S.move!, 1); expect(far('swordsman')).toEqual([0, 0]);
  });
  it('完美: nothing lost, white outline for that long and no longer; held: a fifth, not × `front` on top; from behind all of it', () => {
    const lost = (dx: number, s: number): number => { hall(); overrideRandom(() => 0); const m = foe('skeleton', dx); raise(s); const st = statusOf(h()); hitTarget(m, h(), { mult: 1 }, m.x); expect(st).toBe(s < 0.2 ? 'inv' : null); return 1e6 - h().hp; };
    expect(lost(30, PERFECT)).toBe(0); const back = lost(-30, HELD); expect(lost(30, HELD) / back).toBeCloseTo(D.skills.guard.guard!.take, 2);
  });
  it('the game slows down for it only once the 镜湖 has taught that', () => {
    const slow = (all: boolean, c = 'knight'): number => { hall(c, all); struckNow(foe('skeleton', 30)); return guardNow(h()).slow; };
    const struckNow = (m: Mon): void => { raise(PERFECT); hitTarget(m, h(), { mult: 1 }, m.x); }; expect(slow(false)).toBe(0); expect(slow(true)).toBeGreaterThan(0); expect(slow(true, 'swordsman')).toBeGreaterThan(0);
    hall('knight', false); save.flags.awakened = true; struckNow(foe('skeleton', 30)); expect(guardNow(h()).slow).toBeGreaterThan(0);
  });
});

describe('还礼', () => {
  beforeEach(() => hall('knight', false)); // (no slow-down in between)
  it('a 完美 one is kept whole, a held one `keep` of it, on top of what is there; the harder the blow the more', () => {
    const m = foe('skeleton', 30); struck(m, 1.5, PERFECT); expect(giftNow()!.v).toBeCloseTo(1.5); struck(m, 2, HELD); expect(giftNow()!.v).toBeCloseTo(1.5 + 2 * GIFT.keep); expect([B().perfects, B().blocks]).toEqual([1, 1]);
  });
  it('cold after `time` s, each blow starts that over; three steps of light, blinking at the end', () => {
    const m = foe('skeleton', 30); m.x = h().x + 200; struck(m, 1, PERFECT); steps(Math.round((GIFT.time - 1) / STEP)); expect(giftNow()).toMatchObject({ blink: true, tier: 2 }); struck(m, 1, PERFECT); expect(giftNow()).toMatchObject({ blink: false, tier: 3 }); expect(giftNow()!.v).toBeCloseTo(2);
    steps(Math.round((GIFT.time - 0.5) / STEP)); expect(giftNow()!.v).toBeGreaterThan(0); steps(Math.round(0.6 / STEP)); expect(giftNow()!.v).toBe(0); struck(m, 1, HELD); expect(giftNow()!.tier).toBe(1);
  });
  it.each([['盾砸', third, K.atk3.hits![0].mult!], ['盾击', () => use('bash'), BASH.hits![0].mult!]] as const)('%s gives all of it back, to each it strikes, once; in the air none of it goes', (_n, blow, mult) => {
    const once = (gift: number, n: number): number[] => { hall(); const l = Array.from({ length: n }, (_, i) => foe('golem', 28 + i)); for (const m of l) m.state = 'idle'; if (gift) giftStore(gift, true); const hp: number[] = []; const seen = l.map((m) => m.hp); blow(); l.forEach((m, i) => hp.push(seen[i] - m.hp)); return hp; };
    const plain = once(0, 2), full = once(2, 2), before = _n === '盾砸' ? K.atk1.hits![0].mult! + K.atk2.hits![0].mult! : 0;
    for (let i = 0; i < 2; i++) expect(full[i] / plain[i]).toBeCloseTo((before + mult + 2 * GIFT.k) / (before + mult), 1);
    expect(giftNow()!.v).toBe(0); expect(B().gifts).toBe(1); expect(B().giftDmg / full.reduce((a, b) => a + b, 0)).toBeCloseTo((2 * GIFT.k) / (before + mult + 2 * GIFT.k), 1); expect(runStats().moves.gift).toMatchObject({ name: '还礼' });
    hall(); giftStore(2, true); blow(); expect(giftNow()!.v).toBe(2); expect(B().gifts).toBe(0);
  });
  it('直劈, 反削, 冲锋 leave it where it is', () => { foe('golem', 28); giftStore(1, true); press('atk'); until(() => h().mkey === 'atk1'); press('atk'); until(() => h().mkey === 'atk2'); until(free); expect(giftNow()!.v).toBe(1); });
  it('what the HUD and the skill info say is what the blow does', () => {
    hall();    expect(statusInfo({ id: 'gift' })!.lines[0].text).toBe('盾上没有礼。举盾挡一下就有。'); expect(skillInfo('bash')!.lines.map((l) => l.text)).toContain('举盾挡住的，这一下还回去。'); giftStore(1, true);
    const p = Math.round(giftUp(BASH) * 100); expect(p).toBe(Math.round((GIFT.k / BASH.hits![0].mult!) * 100)); expect(skillInfo('bash')!.lines.map((l) => l.text)).toContain(`存着的礼一起还，现在多 ${p}%。`); expect(statusInfo({ id: 'gift' })!.lines[0].text).toMatch(/^盾上存着礼，下一盾多疼 133.3%，还剩 8 秒。$/);
    const g = skillInfo('guard')!.lines.map((l) => l.text); expect(g).toEqual(expect.arrayContaining(['刚按下的 0.2 秒是完美举盾，不掉血。', '按住时，正面挨打只掉 20% 的血。', '完美举盾全存，按住只存 35%。', '8 秒不还就凉了。', '完美举盾时，时间慢下来一瞬。'])); expect(g.join()).not.toContain('格挡'); hall('knight', false); expect(skillInfo('guard')!.lines.map((l) => l.text).join()).not.toContain('慢下来');
  });
});

describe('盾击', () => {
  it('up in the air, and back on its feet a small one stands dizzy for so long; an elite less, a boss not at all', () => {
    const dizzy = (kind: MonKind, bid?: string): number => { hall(); const m = foe(kind, 30, bid); use('bash'); if (kind === 'skeleton') expect(m.juggle).toBeGreaterThan(0); until(() => m.state === 'idle', 5); let n = 0; while ((m.daze ?? 0) > 0) { expect(m.state).toBe('idle'); steps(1); n++; } return n * STEP; };
    const Z = BASH.hits![0].daze!; expect(dizzy('skeleton')).toBeCloseTo(Z.mob, 1); expect(dizzy('golem')).toBeCloseTo(Z.elite, 1); expect(dizzy('boss', 'hawk')).toBe(0);
  });
  it('breaks a boss\'s wind-up, out of the raised shield at once', () => {
    const b = foe('boss', 34, 'hawk'); raise(0.3); b.brkCd = 0; go(b, 'wind'); b.mv = Object.keys(W.D.bosses.hawk.attacks)[0]; press('bash'); steps(2); expect(h().mkey).toBe('bash'); until(() => b.state === 'interrupted', 0.5);
  });
});

describe('what flies goes back', () => {
  /** The thing `send` lets fly comes at him; the shield goes up the moment it is there (`late`: long before). */
  function meet(m: Mon, send: () => void, late = false): { lost: number; taken: number } {
    const hp = h().hp; if (late) raise(0.25); send(); let n = 0;
    while (n++ < 600) { const p = W.projs.find((q) => !q.dead && q.k !== 'back'); if (!p) break; const near = p.k === 'bomb' ? p.T - p.t < 0.1 : Math.abs(p.x - h().x) < 24 + Math.abs('vx' in p ? p.vx : 0) * 0.1; if (!late && near && h().state !== 'guard' && free()) { inp.held.guard = true; press('guard'); } steps(1); }
    drop(); steps(150); return { lost: hp - h().hp, taken: HP - m.hp };
  }
  const own = (A: AttackData): number => { const m = foe('golem', 999); hitTarget(h(), m, { mult: (A.hit.mult ?? 1) * S.throwBack!.k, stop: 0 }, 0, 'guard'); const n = HP - m.hp; m.remove = true; return n; };
  const aim = (m: Mon): Mon => { m.face = m.cdir = m.x > h().x ? -1 : 1; return m; };
  const CASES: [string, MonKind, () => AttackData, (m: Mon, A: AttackData) => void][] = [
    ['火枪劫匪, a bullet', 'gunner', () => Object.values(W.D.monsters.gunner.attacks as Record<string, AttackData>).find((A) => A.speed)!, fireShot],
    ['星塔傀儡, an orb', 'construct', () => W.D.monsters.construct.attacks.orb, fireOrb],
    ['炸弹小鬼, a bomb', 'imp', () => Object.values(W.D.monsters.imp.attacks as Record<string, AttackData>).find((A) => A.jitter)!, throwBomb]];
  it.each(CASES)('%s: nothing lost, the one who sent it takes × `throwBack.k`; nothing of it stays on the shield', (_n, kind, A, send) => {
    for (const side of [1, -1]) { hall(); h().x = 480; overrideRandom(() => 0.5); const m = aim(foe(kind, 150 * side)), r = meet(m, () => send(m, A())); expect(r.lost).toBe(0); expect(B().thrownBack).toBe(1); expect(r.taken / own(A())).toBeCloseTo(1, 1); expect(giftNow()!.v).toBe(0); expect(W.projs).toHaveLength(0); }
  });
  it.each(CASES)('%s: held too long it is only held off, and kept', (_n, kind, A, send) => { h().x = 480; overrideRandom(() => 0.5); const m = aim(foe(kind, 150)), r = meet(m, () => send(m, A()), true); expect(r.taken).toBe(0); expect(r.lost).toBeGreaterThan(0); expect(B().thrownBack).toBe(0); expect(giftNow()!.v).toBeCloseTo((A().hit.mult ?? 1) * GIFT.keep); });
  it('a boss\'s keg comes down at its feet wherever it has gone meanwhile, on those beside it too; whoever threw it gone: where they stood', () => {
    const A = Object.values(W.D.bosses.buck.attacks).find((a) => a.do === 'lob')!, one = { ...A, count: 1 } as BossAttack; h().x = 300; overrideRandom(() => 0.5); const b = aim(foe('boss', 200, 'buck')), by = foe('skeleton', 340), left = foe('skeleton', 200), hp = h().hp; left.y += 30;
    lobKegs(b, one); until(() => W.projs.some((p) => p.k === 'bomb' && p.T - p.t < 0.1)); inp.held.guard = true; press('guard'); until(() => W.projs.some((p) => p.k === 'back')); b.x += 130; b.kb = 0; until(() => !W.projs.length); drop();
    expect(h().hp).toBe(hp); expect(b.hp).toBeLessThan(HP); expect(by.hp).toBeLessThan(HP); expect(left.hp).toBe(HP);
    hall(); h().x = 300; overrideRandom(() => 0.5); const c = aim(foe('boss', 200, 'buck')), s = foe('skeleton', 200); lobKegs(c, one); c.dead = true; c.remove = true; expect(meet(s, () => {}).taken).toBeGreaterThan(0);
  });
  it('a cart, a shock ring: 完美 or not they do not go back, they are kept', () => {
    const roll = Object.values(W.D.bosses.foreman.attacks).find((a) => a.do === 'roller')!, ring = Object.values(W.D.bosses.hawk.attacks).find((a) => a.do === 'ring') ?? Object.values(W.D.bosses).flatMap((b) => Object.values(b.attacks)).find((a) => a.do === 'ring')!;
    for (const [send, A] of [[rollCart, roll], [bossRing, ring]] as const) { hall(); h().x = 400; const b = aim(foe('boss', 120, 'foreman')); send(b, A); const p = W.projs.at(-1)!; let n = 0; while (!p.dead && n++ < 400) { const d = p.k === 'ring' ? Math.abs(h().x - p.x) - p.r : Math.abs(p.x - h().x) - 30; if (d < 14 && d > -10 && h().state !== 'guard' && !B().perfects) { inp.held.guard = true; press('guard'); } steps(1); } expect(B().perfects, p.k).toBe(1); expect(B().thrownBack).toBe(0); expect(giftNow()!.v).toBeCloseTo(A.hit.mult ?? 1); expect(b.hp).toBe(HP); }
  });
  it('a 剑士\'s 完美格挡 lets the bullet go by as ever', () => { hall('swordsman'); h().x = 480; overrideRandom(() => 0.5); const m = aim(foe('gunner', 150)), r = meet(m, () => fireShot(m, CASES[0][2]())); expect(r).toEqual({ lost: 0, taken: 0 }); expect(W.projs).toHaveLength(0); });
});

describe('the 修炼场', () => {
  it('a post that strikes back feeds the shield', () => { hall(); addPost({ size: 'mob', hitBack: true }); const p = posts().at(-1)!; h().x = p.x - 34; h().y = p.y; p.cd = 0; until(() => p.state === 'swing' || (p.state === 'wind' && p.st > 0.5), 4); raise(); until(() => B().perfects > 0, 1); expect(giftNow()!.v).toBeCloseTo(1); drop(); third(); expect(B().gifts).toBe(1); });
  it('出招序列: a blow for the shield every `feed.every` s, in time and too late by turns; no other class is fed', () => {
    const go1 = (c: string, unfed = false): DojoStats => { hall(c); let out: DojoStats | null = null; startRun({ seq: ['atk', 'atk', 'atk'], seconds: 30, post: 'boss', unfed }, (s) => { out = s; }); until(() => !!out, 40); return out!; };
    const s = go1('knight'); expect([B().perfects, B().blocks]).toEqual([3, 2]); expect(B().gifts).toBe(5); expect(s.moves.gift.dmg).toBeGreaterThan(0); expect(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0)).toBeCloseTo(s.total, 0); go1('knight', true); expect(B().perfects).toBe(0); expect(B().gifts).toBe(0); go1('swordsman'); expect(runStats().guard).toEqual({ perfect: 0, held: 0 });
  });
});

describe('the key kept down; behind it backwards (BACKLOG 317)', () => {
  it('after a 完美, a blow from behind or a press too early the shield goes up again by itself, and that one is never 完美', () => {
    const m = foe('skeleton', 40); raise(PERFECT); hitTarget(m, h(), { mult: 1, knock: 0, stun: 0.2 }, m.x); expect(B().perfects).toBe(1); expect(h().state).not.toBe('guard'); expect(inp.held.guard).toBe(true);
    let low = 0; until(() => { low += STEP; return h().state === 'guard'; }); expect(low).toBeGreaterThan(D.skills.guard.cd - 0.05); expect(low).toBeLessThan(D.skills.guard.cd + 0.5); /* (the hit-stop and the flash run on in it) */ expect(statusOf(h())).toBeNull();
    hitTarget(m, h(), { mult: 1, knock: 0, stun: 0.2 }, m.x); expect([B().perfects, B().blocks]).toEqual([1, 1]); steps(30);
    hitTarget(m, h(), { mult: 1, knock: 0, stun: 0.2 }, h().x - 40); expect(h().state).toBe('hurt'); until(() => h().state === 'guard'); expect(statusOf(h())).toBeNull(); drop();
    h().cds.guard = 0.6; inp.held.guard = true; press('guard'); steps(20); expect(h().state).toBe('idle'); until(() => h().state === 'guard'); expect(statusOf(h())).toBeNull(); drop(); // (pressed in the cooldown)
    h().cds.guard = 0; inp.held.guard = true; steps(3); expect(h().state).toBe('guard'); const g = makeMon('gunner', h().x + 60, h().y); fireShot(g, { ...(D.monsters.gunner.attacks as unknown as Record<string, AttackData>)[Object.keys(D.monsters.gunner.attacks)[0]] }); steps(30); expect(B().thrownBack).toBe(0); drop();
    raise(); expect(statusOf(h())).toBe('inv'); drop();
  });
  it('普攻 held or a move under way comes first; the others keep theirs: nothing by itself', () => {
    inp.held.guard = true; inp.held.atk = true; steps(40); expect(h().state).toBe('move'); inp.held.atk = false; until(() => h().state === 'guard'); drop();
    hall('swordsman'); h().cds.guard = 0; inp.held.guard = true; steps(60); expect(h().state).toBe('idle');
  });
  it('he backs away without turning, a double tap turns him; the 剑士 turns at once', () => {
    raise(HELD); const x = h().x; inp.pad = { x: -1, y: 0, run: false }; steps(20); expect(h().face).toBe(1); expect(h().x).toBeLessThan(x - 5); inp.pad = { x: -1, y: 0, run: true }; steps(1); expect(h().face).toBe(-1); inp.pad = null; drop();
    const m = foe('skeleton', 40); h().face = 1; raise(PERFECT); hitTarget(m, h(), { mult: 1, knock: 0, stun: 0.2 }, m.x); inp.pad = { x: -1, y: 0, run: false }; until(() => h().state === 'guard'); expect(h().face).toBe(1); inp.pad = null; drop(); // … after a 完美 too
    hall('swordsman'); raise(HELD); inp.pad = { x: -1, y: 0, run: false }; steps(2); expect(h().face).toBe(-1);
  });
});
