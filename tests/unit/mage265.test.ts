// BACKLOG 265 (SPEC M9 三个觉醒 奇术师, docs/CLASS.md): 时空回廊 leaves three 旧我 a skill and the other reactions of its table; 终焉时刻 stops everybody, a boss too, its wind-up going on after,
// and settles all that was booked at once; a boss that stops to talk goes on talking.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { barName, setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { hurryPasts, pastName, pastsNow } from '../../src/logic/past';
import { allBooks, bookOf, booksNow, halted, ledgerNow } from '../../src/logic/ledger';
import { corridorNow } from '../../src/logic/corridor';
import { stillNow, stillSeen } from '../../src/logic/still';
import { awakeNow } from '../../src/logic/awake';
import { crystalNow, setCrystal } from '../../src/logic/crystal';
import { bossOf } from '../../src/logic/rooms';
import { spiritsOut } from '../../src/logic/spirits';
import { doorsAt } from '../../src/logic/portal';
import { fireOrb } from '../../src/logic/mobs5';
import { inp, press } from '../../src/logic/input';
import { plainDmg } from '../../src/logic/damage';
import { overrideRandom } from '../../src/logic/rng';
import { skillCd } from '../../src/logic/sets';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { magePick } from '../../src/logic/mageBot';
import type { Hero, Mon, Proj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, N = S.corridor.awaken!.corridor!, K = S.corridor.unleash!.still!, H = S.halt.halt!, BIG = DEFAULT_DATA.moves.mage.atk3.bolts![0].mult!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = (): Hero => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): number => { let n = 0; for (; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); return n / 60; };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, y, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const go1 = (k: string): void => { game.freeze = game.slow = 0; press(k); steps(1); };
const cast = (k: string): void => { h().mp = h().maxMp; h().cds[k] = 0; if (['back', 'roll'].includes(k)) h().backCd = 0; go1(k); expect(h().mkey).toBe(k); };
const done = (k: string): void => { cast(k); until(free, 2); };
const hit = (m: Mon, mult = 1, extra = {}): void => { hitTarget(h(), m, { mult, stun: 0.1, knock: 0, stop: 0, ...extra }, h().x, 'atk1'); };
const lost = (m: Mon): number => m.maxHp - m.hp, B = () => runStats().branch, past = (): number => runStats().moves[pastName()]?.dmg ?? 0, dmg = (v: number): number => plainDmg(v, 'mag', 0);
/** 时空回廊 opened, nobody left waiting. */
const open = (): void => { done('corridor'); expect(corridorNow()).not.toBeNull(); };
/** 终焉时刻, up to the step the world stops. */
const stop = (): void => { if (!corridorNow()) open(); cast('corridor'); until(() => !!stillNow(), 1); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(40); setBranch('chrono'); steps(1); for (const k of ['corridor', 'portal', 'turnBack', 'drift', 'fireball', 'icicle', 'salamander', 'iceWolf']) if (!save.bar.includes(k)) save.bar[save.bar.findIndex((q) => ['starcall', 'ray', 'guard'].includes(q!) || !q)] = k;
  setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 }); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('时空回廊', () => {
  it('each skill that hurts leaves three, a second apart, × 0.46 each; before and after the state one, × 0.8', () => {
    const m = foe(330), full = dmg(S.gust.hits![0].mult!); save.bar[0] = 'gust'; done('gust'); expect(pastsNow()).toHaveLength(1); for (let i = 0; i < 240; i++) { Object.assign(m, { x: 330, z: 0 }); steps(1); } expect(lost(m)).toBe(full + dmg(S.gust.hits![0].mult! * 0.8)); m.hp = m.maxHp;
    open(); cast('gust'); until(() => pastsNow().length > 0, 0.5); const t0 = game.atime; expect(pastsNow().map((q) => q.wait)).toEqual(N.after); until(free, 1); const at: number[] = []; let was = lost(m); for (let i = 0; i < 240; i++) { m.x = 330; m.state = 'idle'; m.z = 0; game.freeze = 0; steps(1); if (lost(m) > was) { expect(lost(m) - was).toBe(dmg(S.gust.hits![0].mult! * N.mult)); at.push(Math.round((game.atime - t0) * 10) / 10); was = lost(m); } } expect(at).toEqual(N.after); expect(pastsNow()).toEqual([]);
    awakeNow()!.left = 0.01; steps(2); expect(corridorNow()).toBeNull(); done('gust'); expect(pastsNow()).toHaveLength(1);
  });
  it('those of the other two, and the 大飞弹, as well; small 飞弹 none; a 精灵 one of them calls is gone in 3 s', () => {
    foe(420).w = 60; for (const k of ['fireball', 'icicle']) { done(k); expect(pastsNow(), k).toEqual([]); } open(); steps(200); W.projs = [];
    for (const k of ['fireball', 'icicle']) { const p = past(); done(k); expect(pastsNow(), k).toHaveLength(3); steps(280); expect(past(), k).toBeGreaterThan(p); expect(pastsNow(), k).toEqual([]); }
    const e = B().echoes; done('salamander'); expect(pastsNow()).toHaveLength(3); const own = spiritsOut().length; until(() => spiritsOut().length === own + 1, 2); expect(spiritsOut().at(-1)!).toMatchObject({ past: true, cast: pastsNow()[0].cast }); expect(spiritsOut().at(-1)!.left).toBeCloseTo(N.stay, 1); steps(60 * 7); expect(spiritsOut().length).toBe(own); expect(B().echoes - e).toBe(3);
    W.projs = []; for (const k of ['atk1', 'atk2', 'atk3']) { inp.held.atk = true; until(() => h().mkey === k, 1); } inp.held.atk = false; until(free, 2); expect(pastsNow().map((q) => q.key)).toEqual(['atk3', 'atk3', 'atk3']); until(() => W.projs.some((p) => p.k === 'bolt' && p.past), 2); expect(W.projs.find((p) => p.k === 'bolt' && p.past)).toMatchObject({ h: { mult: BIG * N.mult, stop: 0 }, src: pastName() });
  });
  it.each(['back', 'roll', 'blink'])('%s: one where it set off, a second later a 大飞弹 × 0.6 at the nearest, whichever way', (k) => {
    open(); const m = foe(220), far = foe(460); save.bar[0] = 'blink'; h().x = 300; cast(k); expect(pastsNow()).toMatchObject([{ x: 300, y: 222, wait: N.after[0], key: 'atk3', lone: true }]); setCrystal(0); until(() => lost(m) > 0, 3); expect(lost(m)).toBe(dmg(BIG * N.bolt)); expect(lost(far)).toBe(0); expect(pastsNow()[0].face).toBe(-1); expect(crystalNow()!.lit).toBe(0); steps(60); expect(pastsNow()).toEqual([]);
  });
  it('传送门: one at each door; 时差: one at each side of the circle; they throw at once', () => {
    open(); const m = foe(430); const l = doorsAt(h(), S.portal.portal!); cast('portal'); until(() => pastsNow().length > 0, 0.5); expect(pastsNow().map((q) => q.x)).toEqual(l); expect(pastsNow()[0].wait).toBeLessThan(0.3); until(() => past() >= 2 * dmg(BIG * N.bolt), 2); expect(lost(m)).toBe(2 * dmg(BIG * N.bolt));
    steps(60); const p = past(); cast('drift'); until(() => pastsNow().length > 0, 0.5); expect(pastsNow().map((q) => Math.round(q.x))).toEqual([210, 390]); until(() => past() > p, 2);
    until(free, 1); steps(60); done('fireball'); expect(pastsNow().map((q) => q.wait)).toEqual(N.after.map((s) => s / 2)); // in his own 时差 all of them come in half the time
  });
  it('引力井, 空间切割, 时停 and 逆转 on half their cooldown, no other', () => {
    const cd = Object.fromEntries(Object.keys(S).filter((k) => S[k].cls === 'mage').map((k) => [k, skillCd(k, S[k].cd)])); open(); for (const k in cd) expect(skillCd(k, S[k].cd) / cd[k], k).toBeCloseTo(N.quick.includes(k) ? 0.5 : 1, 6);
  });
  it('时停 settled: one burst more at the feet of each, no crit, into no book, under 结账', () => {
    open(); const a = foe(360), b = foe(385), c = foe(600); cast('halt'); until(() => booksNow().length === 2, 0.3); until(free, 1); hit(a, 2); overrideRandom(() => 0); const sum = Math.round(dmg(2) * H.more); go1('halt'); steps(1); overrideRandom(() => 0.99);
    expect(lost(a)).toBe(sum + dmg(N.burst.mult!)); expect(lost(b)).toBe(dmg(N.burst.mult!)); expect(lost(c)).toBe(0); expect(booksNow()).toEqual([]); expect(runStats().moves['结账'].dmg).toBe(sum - dmg(2) + 2 * dmg(N.burst.mult!));
  });
  it('逆转: all that still wait do their part at once', () => { open(); const m = foe(330); done('gust'); steps(20); m.x = 330; m.z = 0; m.state = 'idle'; const was = lost(m); hurryPasts(); steps(3); expect(lost(m) - was).toBe(3 * dmg(S.gust.hits![0].mult! * N.mult)); });
  it('a 完美格挡: whoever struck is in a book from then on, and goes on moving', () => {
    open(); const m = foe(340), other = foe(380); h().state = 'guard'; h().st = 0; inp.held.guard = true; press('guard'); steps(1); hitTarget(m, h(), { mult: 1, stun: 0.1, knock: 0 }, m.x); inp.held.guard = false; expect(booksNow().map((b) => b.m)).toEqual([m]); expect(halted(m)).toBe(false); expect(bookOf(other)).toBeUndefined(); hit(m); expect(lost(m)).toBe(0); game.freeze = game.slow = 0; until(() => lost(m) > 0, 4); expect(lost(m)).toBeGreaterThanOrEqual(Math.round(dmg(1) * H.more)); expect(awakeNow()).not.toBeNull();
  });
});

describe('终焉时刻', () => {
  it('everybody stands still 4 s, a boss too; its wind-up goes on from there, its next interrupt no nearer; he moves, his cooldowns run twice as fast; the state is no shorter', () => {
    open(); const m = foe(500), b = foe(700, 222, 'boss'); b.foe = undefined; go(b, 'wind'); b.mv = Object.keys(bossOf(b).attacks)[0]; b.brkCd = 5; cast('corridor'); steps(2); expect(statusOf(h())).toBe('inv'); until(() => h().mt > 0.4, 1); expect(statusOf(h())).toBe('armor'); const left0 = awakeNow()!.left; until(() => !!stillNow(), 1); expect(heard).toContain('still');
    Object.assign(b, { state: 'wind', st: 0.2, brkCd: 5 }); m.vx = 80; const x = m.x, t0 = game.atime; h().cds.halt = 4; const hx = h().x; inp.pad = { x: 1, y: 0, run: false }; steps(60); inp.pad = null; expect(h().x).toBeGreaterThan(hx + 30); expect(h().cds.halt).toBeCloseTo(4 - K.cd, 1); expect([b.state, b.st, b.brkCd, m.x]).toEqual(['wind', 0.2, 5, x]); expect([halted(m), halted(b)]).toEqual([true, true]);
    until(() => !stillNow(), 4); expect(game.atime - t0).toBeCloseTo(K.time, 1); expect(left0 - awakeNow()!.left).toBeLessThan(4.6); expect(awakeNow()!.released).toBe(true); expect(b.state).toBe('wind'); steps(6); expect(b.st).toBeGreaterThan(0.25); until(() => b.state === 'act' || b.state === 'recover', 3); go1('corridor'); expect(stillNow()).toBeNull();
  });
  it('what is done to them is booked, then × 1.3 at once, a 重击; nothing of it in 时停\'s own book, which stands still too and cannot be called in', () => {
    open(); const a = foe(360), b = foe(400, 222, 'boss'); cast('halt'); until(() => booksNow().length === 2, 0.3); until(free, 1); hit(a); const inBook = bookOf(a)!.sum; stop(); const left = booksNow()[0].left; hit(a, 2); hit(b, 3); go1('halt'); steps(30); expect(booksNow()).toHaveLength(2); expect(booksNow()[0].left).toBe(left); expect(bookOf(a)!.sum).toBe(inBook); expect([lost(a), lost(b)]).toEqual([0, 0]); expect(ledgerNow()!.sum).toBe(dmg(2) + dmg(3)); expect(allBooks()).toHaveLength(4);
    b.foe = { act: true } as Mon['foe']; Object.assign(b, { state: 'wind', st: 0.1, brkCd: 0, mv: 'sweep' }); until(() => !stillNow(), 5); expect(lost(a)).toBe(Math.round(dmg(2) * K.more)); expect(lost(b)).toBe(Math.round(dmg(3) * K.more)); expect(b.state).toBe('interrupted'); expect(runStats().moves['corridor.unleash'].dmg).toBe(lost(a) + lost(b) - dmg(2) - dmg(3)); until(() => !booksNow().length, 4); expect(lost(a)).toBeGreaterThan(Math.round(dmg(2) * K.more) + inBook);
  });
  it('more than 99999: in several, all of it', () => { stop(); const m = foe(360); m.hp = m.maxHp = 1e7; hitTarget(h(), m, { mult: 1, fix: undefined, stop: 0 }, 0, 'atk1'); stillSeen().books.get(m)!.sum = 200000; W.nums = []; until(() => !stillNow(), 5); expect(lost(m)).toBe(260000); expect(W.nums.filter((n) => n.kind === 'settle').map((n) => Number(n.v)).sort((a, b) => b - a)).toEqual([99999, 99999, 60002]); });
  it('what they have sent hangs in the air and strikes nobody; it goes on after', () => {
    const m = foe(600, 222, 'boss', 'cyrus'); stop(); const A = Object.values(bossOf(m).attacks).find((q) => q.do === 'orb')!; m.cdir = -1; fireOrb(m, A); const p = W.projs.at(-1)! as Extract<Proj, { k: 'orb' }>; p.x = 420; h().x = 415; const hp = h().hp; steps(60); expect(p.x).toBe(420); expect(h().hp).toBe(hp); h().x = 200; until(() => !stillNow(), 5); steps(5); expect(p.x).toBeLessThan(420);
  });
  it.each([['reynard', 5], ['augustine', 9]] as const)('a boss that stops to talk (%s) goes on talking, and is struck or not as ever', (bid, dg) => {
    for (const strike of [true, false]) {
      endDojo(); save.cleared = dg; save.cls = 'mage'; save.branch = 'chrono'; save.lv = 40; save.flags.augustine_heard = 0; fixSave(); resetRun(); game.dungeon = dg; W.ents = []; const b = makeMon('boss', 500, 222, bid), P = bossOf(b).pauses![0]; b.inv = 0; go(b, 'idle'); b.shade = false; W.ents.push(b); game.boss = b; for (const k of ['corridor', 'gust']) if (!save.bar.includes(k)) save.bar[k === 'gust' ? 0 : 1] = k; save.flags.awakened = true; h().x = 300; b.hp = Math.floor(b.maxHp * P.at) - 1; until(() => b.state === 'pause', 1);
      const s = S.corridor.unleash!; Object.assign(h(), { state: 'move', mkey: 'corridor', move: { name: s.name, dur: s.dur, cancel: s.dur, armor: s.armor, inv: s.inv }, mt: 0.55, hitDone: new Set(), cast: h().cast + 1 }); until(() => !!stillNow(), 1); expect(halted(b)).toBe(false);
      if (strike) { until(() => b.st > (P.grace ?? 0) + 0.1, 3); h().cast++; hit(b); expect(b.struck).toBe(true); } until(() => b.state !== 'pause', 4); expect(stillNow()).not.toBeNull(); expect(halted(b)).toBe(true); const F = save.flags as unknown as Record<string, unknown>; if (P.flag) expect(F[P.flag]).toBe(!strike); else expect(F[P.count!]).toBe(strike ? 0 : 1);
    }
  });
  // BACKLOG 277 (SPEC M9: 逆转 while the story stops the fight). Bosses pause in a first clear only, and 逆转 is 赛勒斯's: 雷纳德 comes before it, so 奥古斯丁 alone
  it('逆转 as 奥古斯丁 asks: he is back where he stood, the talk goes on to its end; passed through, the boss is struck', () => {
    const bid = 'augustine', dg = 9;
    for (const through of [true, false]) {
      endDojo(); save.cleared = dg; save.cls = 'mage'; save.branch = 'chrono'; save.lv = 40; save.flags.augustine_heard = 0; fixSave(); resetRun(); game.dungeon = dg; W.ents = []; const b = makeMon('boss', through ? 380 : 620, 222, bid), P = bossOf(b).pauses![0]; b.inv = 0; go(b, 'idle'); b.shade = false; b.foe = { act: false } as Mon['foe']; W.ents.push(b); game.boss = b; if (!save.bar.includes('turnBack')) save.bar[0] = 'turnBack';
      h().x = 300; h().y = 222; steps(60); inp.pad = { x: 1, y: 0, run: false }; steps(100); inp.pad = null; steps(5); b.x = through ? 380 : 620; b.y = 222; const from = h().x; expect(from).toBeGreaterThan(420); b.hp = Math.floor(b.maxHp * P.at) - 1; until(() => b.state === 'pause', 1); until(() => b.st > (P.grace ?? 0) + 0.1, 3);
      cast('turnBack'); until(free, 1); expect(h().x).toBeLessThan(from - 60); expect(b.struck).toBe(through); until(() => b.state !== 'pause', 4); expect(b.dead).toBeFalsy();
      expect(save.flags.augustine_heard).toBe(through ? 0 : 1);
    }
  });
  it('你的影子: 夜潮 half-way over the floor hangs, then goes on into the lamp', () => {
    endDojo(); save.cleared = 9; save.cls = 'mage'; save.branch = 'chrono'; save.lv = 45; fixSave(); resetRun(); W.ents = []; const e = makeMon('boss', 640, 222, 'shadow'); e.inv = 0; go(e, 'idle'); W.ents.push(e); game.boss = e; e.tide!.lamps = ['finn']; e.tide!.t = 0; h().x = 200; until(() => W.projs.some((p) => p.k === 'ring'), 8); const r = W.projs.find((p) => p.k === 'ring') as Extract<Proj, { k: 'ring' }>, s = S.corridor.unleash!;
    Object.assign(h(), { state: 'move', mkey: 'corridor', move: { name: s.name, dur: s.dur, cancel: s.dur, armor: s.armor, inv: s.inv }, mt: 0.6, hitDone: new Set(), z: 0 }); steps(1); expect(stillNow()).not.toBeNull(); const at = r.r, t = e.tide!.t; steps(60); expect([r.r, e.tide!.t]).toEqual([at, t]); until(() => !stillNow(), 5); h().x = 200; until(() => e.state === 'bent', 4); expect(e.tide!.used).toBe(1);
  });
  it('a new room, a fall, another branch: over, what was booked void', () => {
    stop(); hit(foe(360)); game.dojo = null; enterRoom(0); expect([stillNow(), allBooks()]).toEqual([null, []]); game.dojo = null; W.ents = []; startDojo('town', true); setClass('mage'); setHeroLv(40); setBranch('chrono'); steps(2); clearPosts(); Object.assign(h(), { x: 300, y: 222 });
    if (!save.bar.includes('corridor')) save.bar[1] = 'corridor'; stop(); hit(foe(360)); setBranch('element'); expect([stillNow(), allBooks()]).toEqual([null, []]); setBranch('chrono'); until(free, 1); if (!save.bar.includes('corridor')) save.bar[1] = 'corridor'; stop(); hit(foe(360)); game.overT = 99; h().dead = true; steps(1); expect([stillNow(), allBooks()]).toEqual([null, []]);
  });
  it('broken off before his hands are apart: nothing stops', () => { open(); cast('corridor'); steps(5); h().state = 'hurt'; h().stun = 0.3; h().move = null; h().mkey = null; steps(60); expect(stillNow()).toBeNull(); expect(awakeNow()!.released).toBe(true); });
});

it('the words say what the fight does, in the state and out of it', () => {
  const t = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text), of = (id: 'past' | 'ledger'): string[] => statusInfo({ id })!.lines.map((l) => l.text); expect(skillInfo('corridor')!.parts.map((p) => [p.part, Math.round(p.mult * 100)])).toEqual([['大飞弹', 78], ['再炸', 80]]);
  for (const l of ['每个伤人的技能，留 3 个旧我。', '每隔 1 秒放一遍，力道 46%。', '引力井、切割、时停、逆转：冷却只剩 50%。', '终焉时刻：全停 4 秒，首领也停。', '停着时打的都记账，冷却快 2 倍。', '时间一动，一起结清，多掉 30%。']) expect(t('corridor')).toContain(l);
  const three = '留 3 个旧我，每隔 1 秒放一遍，力道 46%。', other = '别派的技能，不吃你这一派的被动。'; expect(t('fireball')).toContain(other); expect(t('fireball')).not.toContain(three); expect(t('gust')).toContain('2 秒后，旧我再放一遍，80%。'); expect(barName('corridor')).toBe('回廊'); open(); expect(barName('corridor')).toBe('终焉');
  for (const k of ['gust', 'fireball', 'iceWolf']) { expect(t(k), k).toContain(three); expect(t(k), k).not.toContain(other); } done('gust'); expect(of('past')).toContain('放一个伤人的技能，就留 3 个。'); stop(); hit(foe(360)); expect(of('ledger')).toContain('时间一动，一起结清。');
});
it('both bots open it by a crowd and stop the world with something at hand to put into it', () => { for (const x of [360, 380, 400]) foe(x); h().mp = h().maxMp; expect(magePick(h())).toBe('corridor'); open(); h().mp = h().maxMp; for (const k in h().cds) h().cds[k] = 0; expect(magePick(h())).toBe('corridor'); stop(); expect(magePick(h())).not.toBe('corridor'); });
it('a 旧我 takes no 残光 and lights nobody for him: what lies there waits for a blow of his own', () => {
  open(); const p = makeMon('prop', 340, 222); p.prop = { kind: 'ona' } as Mon['prop']; p.state = 'idle'; W.ents.push(p); const at: string[] = []; for (const k of ['gust', 'fireball', 'icicle']) { cast(k); until(free, 2); p.st = 0; W.projs = []; const was = JSON.stringify(p.prop); steps(220); at.push(`${k} ${JSON.stringify(p.prop) === was && W.ents.includes(p)}`); }
  expect(at).toEqual(['gust true', 'fireball true', 'icicle true']); expect(hitTarget(h(), p, { mult: 1 }, 300, pastName(), 999)).toBe(false);
});
it('鲍尔 at his table struck in it gets up, as ever, and stands still', () => { stop(); const b = foe(360, 222, 'boss', 'baul'); b.foe = undefined; go(b, 'seated'); hit(b); expect(b.state).not.toBe('seated'); expect(halted(b)).toBe(true); expect(lost(b)).toBe(0); });
