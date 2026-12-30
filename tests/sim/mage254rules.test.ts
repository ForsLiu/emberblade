// BACKLOG 254 (SPEC M9 9., 验收 奇术师, docs/CLASS.md 奇术师): 旧我 does the skill again two seconds later, there, that way, × 0.4, and leaves none of his own; 时停 holds whoever is
// in front, books what is done to them and settles it at once; another branch, or none, has no 旧我.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { boxHit, go, hitTarget, makeMon } from '../../src/logic/combat';
import { leavesPast, pastName, pastsNow } from '../../src/logic/past';
import { booksNow, bookOf, halted } from '../../src/logic/ledger';
import { crystalNow, setCrystal } from '../../src/logic/crystal';
import { afflict, tickDmg } from '../../src/logic/afflict';
import { pctHit } from '../../src/logic/ways';
import { inp, press } from '../../src/logic/input';
import { plainDmg } from '../../src/logic/damage';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { runStats } from '../../src/logic/stats';
import { SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import { magePick } from '../../src/logic/mageBot';
import type { Box } from '../../src/logic/data';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, C = DEFAULT_DATA.branches.chrono.core!.past!, K = S.halt.halt!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): number => { let n = 0; for (; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); return n / 60; };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, y, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
/** Out of any hit-stop, or the press is not looked at in the next step. */
const go1 = (k: string): void => { game.freeze = game.slow = 0; press(k); steps(1); };
const cast = (k: string): void => { h().mp = h().maxMp; h().cds[k] = 0; go1(k); expect(h().mkey).toBe(k); };
const hit = (m: Mon, mult = 1, extra = {}): void => { hitTarget(h(), m, { mult, stun: 0.1, knock: 0, stop: 0, ...extra }, h().x, 'atk1'); };
const lost = (m: Mon): number => m.maxHp - m.hp, B = () => runStats().branch, past = (): number => runStats().moves[pastName()]?.dmg ?? 0;
const be = (b: 'chrono' | 'element' | null = 'chrono'): void => { save.branch = b; if (b) setBranch(b); steps(1); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); be(); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); Object.assign(h(), { x: 300, y: 222, face: 1 }); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('旧我', () => {
  it('two seconds later, from where he stood, the way he faced, × 0.4: whoever is there then, not whom he struck', () => {
    const m = foe(330); cast('gust'); until(() => pastsNow().length === 1, 0.5); const t0 = game.atime, full = plainDmg(S.gust.hits![0].mult!, 'mag', 0); expect(lost(m)).toBe(full); m.x = 500; const other = foe(320); Object.assign(h(), { x: 600, face: -1 });
    until(() => past() > 0, 3); expect(game.atime - t0).toBeCloseTo(C.after, 1); expect(lost(other)).toBe(plainDmg(S.gust.hits![0].mult! * C.mult, 'mag', 0)); expect(lost(m)).toBe(full); expect(pastsNow()).toMatchObject([{ x: 300, face: 1, key: 'gust' }]); expect(B().echoes).toBe(1); expect(heard).toContain('past'); steps(60); expect(pastsNow()).toEqual([]);
  });
  it('all five that leave one, and no other; he leaves none himself', () => {
    expect(Object.keys(S).filter((k) => S[k].past).sort()).toEqual(['gravity', 'gust', 'ray', 'slit', 'starcall']); for (const k of ['blink', 'halt', 'fireball', 'icicle', 'salamander', 'atk1', 'atk3']) expect(leavesPast(k), k).toBe(false);
    for (const k of ['gust', 'starcall', 'ray', 'gravity', 'slit']) { W.ents = []; W.projs = []; Object.assign(h(), { x: 300, y: 222, face: 1 }); foe(400).w = 200; const p0 = past(), n = B().echoes; cast(k); until(free, 2); expect(pastsNow(), k).toHaveLength(1); steps(60 * 5); expect(B().echoes - n, k).toBe(1); expect(past() - p0, k).toBeGreaterThan(0); expect(pastsNow(), k).toEqual([]); }
  });
  it('扫光: every strike again, on the rows it was on; broken off, he does as much as the hero did', () => {
    const m = foe(400); cast('ray'); until(free, 2); const n = Math.round(lost(m) / plainDmg(S.ray.multi!.mult!, 'mag', 0)); expect(n).toBeGreaterThan(8); const was = lost(m); steps(60 * 3); expect(lost(m) - was).toBe(n * plainDmg(S.ray.multi!.mult! * C.mult, 'mag', 0));
    const at = lost(m); cast('ray'); steps(30); h().state = 'hurt'; h().stun = 0.1; h().move = null; h().mkey = null; const few = Math.round((lost(m) - at) / plainDmg(S.ray.multi!.mult!, 'mag', 0)), p = lost(m); steps(60 * 3); expect(few).toBeLessThan(n); expect(lost(m) - p).toBe(few * plainDmg(S.ray.multi!.mult! * C.mult, 'mag', 0));
  });
  it('引力井: the same place, though everybody is elsewhere; 空间切割: his goes on though the hero is struck then; the hero\'s own broken off, his too', () => {
    foe(420); cast('gravity'); until(() => W.projs.some((p) => p.k === 'pit'), 1); const { x, y } = W.projs.find((p) => p.k === 'pit')!; W.ents = []; until(free, 1); until(() => W.projs.some((p) => p.k === 'pit' && p.past), 3); expect(W.projs.find((p) => p.k === 'pit' && p.past)).toMatchObject({ x, y });
    W.projs = []; cast('slit'); until(() => pastsNow().some((q) => q.key === 'slit'), 1); until(() => W.projs.some((p) => p.k === 'slit' && p.past), 3); const m = foe(400); h().state = 'hurt'; h().stun = 1; steps(40); expect(lost(m)).toBe(plainDmg(S.slit.slit!.mult! * C.mult, 'mag', 0));
    h().stun = 0; steps(5); until(free, 1); const was = lost(m); cast('slit'); until(() => W.projs.some((p) => p.k === 'slit' && !p.past), 1); h().state = 'hurt'; h().stun = 0.1; h().move = null; h().mkey = null; steps(60 * 3); expect(lost(m)).toBe(was);
  });
  it('his blows light no crystal, stop and shake nothing, and change nobody the hero fights; his 重击 breaks a boss\'s wind-up, the rest does not make it flinch', () => {
    const b = foe(330, 222, 'boss'), a = foe(700); cast('gust'); until(free, 1); hit(a); setCrystal(0); b.foe = { act: true } as Mon['foe']; go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; const q = pastsNow()[0]; while (game.atime < q.fire - 0.05) { b.st = 0; b.brkCd = 0; steps(1); } game.freeze = game.shake = 0; steps(5); expect(past()).toBeGreaterThan(0); expect(b.state).toBe('interrupted'); expect(crystalNow()!.lit).toBe(0); expect(game.focus).toBe(a);
    W.ents = []; const c = foe(400, 222, 'boss'); c.foe = { act: false } as Mon['foe']; cast('ray'); until(free, 2); go(c, 'idle'); c.cd = 0.2; c.kb = 0; let flinched = false; const p = past(); for (let i = 0; i < 130; i++) { steps(1); flinched ||= c.state === 'flinch'; } expect(past()).toBeGreaterThan(p); expect(flinched).toBe(false);
  });
  it('a new room, a fall, another branch: gone; of no branch, or an 元素师: none', () => {
    cast('gust'); until(free, 1); expect(pastsNow()).toHaveLength(1); game.overT = 99; h().dead = true; steps(1); expect(pastsNow()).toEqual([]); h().dead = false; h().state = 'idle'; cast('gust'); until(free, 1); setBranch('element'); expect(pastsNow()).toEqual([]);
    for (const b of ['element', null] as const) { be(b); save.bar[9] = 'gravity'; cast('gust'); until(free, 1); cast('gravity'); until(free, 1); expect(pastsNow()).toEqual([]); expect(past()).toBe(0); }
    be(); cast('gust'); until(free, 1); expect(pastsNow()).toHaveLength(1); game.dojo = null; enterRoom(0); expect(pastsNow()).toEqual([]);
  });
});

describe('时停', () => {
  it('whoever is in front stands still: a mob 1.6 s, an elite half, a boss not at all; one in the air hangs there; one behind goes on', () => {
    const m = foe(360), air = foe(390), elite = foe(400, 222, 'golem'), boss = foe(420, 222, 'boss'), back = foe(240); air.state = 'air'; air.z = 40; air.vz = 100; m.foe = undefined; go(m, 'wind'); cast('halt'); until(() => booksNow().length > 0, 0.3); expect(booksNow().map((b) => b.m)).toEqual([m, air, elite, boss]); expect(bookOf(back)).toBeUndefined(); expect(halted(boss)).toBe(false);
    const st = m.st, z = air.z; steps(30); expect(m.st).toBe(st); expect(air.z).toBe(z); expect(halted(elite)).toBe(true); steps(20); expect(halted(elite)).toBe(false); expect(halted(m)).toBe(true); steps(50); expect(halted(m)).toBe(false); expect(bookOf(m)).toBeDefined(); steps(2); expect(air.z).not.toBe(z); expect(heard).toEqual(expect.arrayContaining(['halt', 'tick']));
  });
  it('what is done to them is booked: blows, a share of their HP, damage over time; then × 1.25 at once, no crit, each under its own name', () => {
    const m = foe(360); cast('halt'); until(() => booksNow().length > 0, 0.3); hit(m, 2); pctHit(m, 0.01, 'atk1'); afflict(m, 'burn', 'atk1'); expect(m.hp).toBe(m.maxHp); const direct = plainDmg(2, 'mag', 0); expect(bookOf(m)!.sum).toBe(direct + 10000); overrideRandom(() => 0); // whatever crits now, the book does not
    steps(60); const tick1 = tickDmg(m, 'burn', 'atk1'); expect(bookOf(m)!.sum).toBeGreaterThanOrEqual(direct + 10000 + tick1); expect(m.hp).toBe(m.maxHp); expect(runStats().dmgDealt).toBe(0); let sum = 0; until(() => { sum = bookOf(m)?.sum ?? sum; return !bookOf(m); }, 3); expect(lost(m)).toBe(Math.round(sum * K.more)); expect(runStats().dmgDealt).toBe(lost(m)); expect(runStats().moves.atk1.dmg).toBe(sum); expect(runStats().moves['结账'].dmg).toBe(Math.round(sum * K.more) - sum); expect(B()).toMatchObject({ settles: 1, settleDmg: lost(m) }); expect(heard).toContain('settle');
  });
  it('three seconds; pressed again it is settled there and then, no MP, whatever the cooldown and whatever he is at; not while he is struck', () => {
    const m = foe(360); cast('halt'); until(() => booksNow().length > 0, 0.3); hit(m); const t0 = game.atime; until(() => lost(m) > 0, 4); expect(game.atime - t0).toBeCloseTo(K.book, 1); until(free, 1);
    cast('halt'); until(() => booksNow().length > 0, 0.3); hit(m); const was = lost(m); until(free, 1); cast('ray'); steps(10); const mp = h().mp, cd = h().cds.halt; expect(cd).toBeGreaterThan(3); go1('halt'); expect(lost(m)).toBeGreaterThan(was); expect(booksNow()).toEqual([]); expect(halted(m)).toBe(false); expect(h().mkey).toBe('ray'); expect(h().mp).toBeCloseTo(mp, -1); expect(h().cds.halt).toBeLessThan(cd);
    until(free, 2); steps(60 * 3); cast('halt'); until(() => booksNow().length > 0, 0.3); hit(m); h().state = 'hurt'; h().stun = 0.2; h().move = null; h().mkey = null; go1('halt'); expect(booksNow()).toHaveLength(1);
  });
  it('a heavy blow: it breaks a boss\'s wind-up; one that crosses the line of a boss\'s story stops there', () => {
    const b = foe(380, 222, 'boss'); cast('halt'); until(() => booksNow().length > 0, 0.3); hit(b); b.foe = { act: true } as Mon['foe']; go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; go1('halt'); expect(b.state).toBe('interrupted'); until(free, 1); W.ents = [];
    const r = foe(380, 222, 'boss', 'augustine'); r.maxHp = 1000; r.hp = 520; game.dojo = null; game.dungeon = save.cleared = 8; r.pn = 0; cast('halt'); until(() => booksNow().length > 0, 0.3); hit(r, 50); expect(r.hp).toBe(520); go1('halt'); expect(r.hp).toBe(1); expect(r.dead).toBeFalsy(); until(() => r.state === 'pause', 3); // 奥古斯丁 has questions still to ask
    W.ents = []; const v = foe(380, 222, 'boss', 'reynard'); v.maxHp = 1e5; v.hp = 51000; v.foe = undefined; game.dungeon = save.cleared = 5; h().state = 'idle'; h().move = null; cast('halt'); until(() => booksNow().length > 0, 0.3); hit(v, 100); expect(v.hp).toBe(51000); go1('halt'); expect(v.hp).toBeLessThan(50000); until(() => v.state === 'pause', 4); // 雷纳德 holds his hand out at the half
  });
  it('it can kill, more than one blow holds it is split; on one getting up it waits; dead or gone, void; the hero fallen or in a new room, void', () => {
    const m = foe(350), big = foe(370); m.hp = 50; big.hp = big.maxHp = 1e7; cast('halt'); until(() => booksNow().length > 0, 0.3); hit(m); expect(m.dead).toBeFalsy(); hit(big, 2500); const sum = bookOf(big)!.sum; expect(sum * K.more).toBeGreaterThan(K.cap); W.nums = []; go1('halt'); expect(m.dead).toBe(true); expect(lost(big)).toBe(Math.round(sum * K.more)); for (const n of W.nums.filter((q) => q.kind === 'settle')) expect(Number(n.v)).toBeLessThanOrEqual(K.cap);
    W.ents = []; until(free, 1); const g = foe(350), gone = foe(360); cast('halt'); until(() => booksNow().length > 0, 0.3); hit(g); hit(gone); g.inv = 0.5; gone.remove = true; go1('halt'); steps(4); expect(lost(g)).toBe(0); expect(booksNow()).toHaveLength(1); until(() => lost(g) > 0, 1); expect(lost(gone)).toBe(0);
    until(free, 1); cast('halt'); until(() => booksNow().length > 0, 0.3); hit(g); const was = lost(g); game.overT = 99; h().dead = true; steps(1); expect(booksNow()).toEqual([]); expect(lost(g)).toBe(was); h().dead = false; h().state = 'idle'; h().move = null; cast('halt'); until(() => booksNow().length > 0, 0.3); game.dojo = null; enterRoom(0); expect(booksNow()).toEqual([]);
  });
  it('held, it is neither thrown nor drawn into a well, and strikes nobody; his 旧我 comes in time to be booked', () => {
    const m = foe(350); cast('gust'); until(free, 1); steps(60); Object.assign(m, { x: 350, y: 222, z: 0, vz: 0, vx: 0 }); go(m, 'idle'); cast('halt'); until(() => booksNow().length > 0, 0.3); const x = m.x; hit(m, 1, { lift: 300, knock: 200, heavy: true }); steps(20); expect([m.x, m.z, m.state]).toEqual([x, 0, 'idle']); const sum = bookOf(m)!.sum; steps(60); expect(past()).toBe(0); expect(bookOf(m)!.sum).toBeGreaterThan(sum);
  });
  it('tapped twice, or with nothing in the book: it stays open', () => {
    for (const gap of [1, 3, 5, 7]) { W.ents = []; const m = foe(360); cast('halt'); steps(gap - 1); press('halt'); until(() => booksNow().length > 0, 0.3); steps(30); expect(bookOf(m), `${gap}`).toBeDefined(); expect(halted(m)).toBe(true); go1('halt'); expect(bookOf(m)).toBeDefined(); hit(m); go1('halt'); expect(bookOf(m)).toBeUndefined(); expect(lost(m)).toBeGreaterThan(0); until(free, 1); }
  });
  it('a heap of them held does not come apart', () => { const l = [350, 354, 358, 361].map((x) => foe(x)); cast('halt'); until(() => booksNow().length === 4, 0.3); const at = l.map((m) => m.x); steps(60); expect(l.map((m) => m.x)).toEqual(at); expect(B().haltT).toBeGreaterThan(3); });
  it('no longer than the picture says: the box, the one stop', () => { expect(boxHit({ x: 300, y: 222, z: 0, face: 1 }, K.box as Box, foe(425))).toBe(true); expect(K.stop).toBeLessThan(K.book); expect(K.book).toBeGreaterThan(C.after); });
});

describe('what is said of it, the bot, the save', () => {
  it('the skill says what it leaves, for an 奇术师 only; 时停 its four lines', () => {
    const t = (k: string): string[] => skillInfo(k as never)!.lines.map((l) => l.text), line = '2 秒后，旧我再放一遍，80%。'; for (const k of ['gust', 'starcall', 'ray', 'gravity', 'slit']) expect(t(k), k).toContain(line); for (const k of ['blink', 'halt', 'fireball']) expect(t(k), k).not.toContain(line);
    expect(t('halt')).toEqual(expect.arrayContaining(['记 3 秒，结账时多掉 75%。', '再按一次，马上结账。', '结账算重击，能打断首领。', '首领停不住，账照记。'])); be('element'); expect(t('gust')).not.toContain(line);
  });
  it('the passive and the HUD\'s two', () => {
    expect(passiveInfo('chrono', '旧我')!.lines.map((l) => l.text)).toEqual(expect.arrayContaining(['2 秒后，原地再放一遍，80%。', '敌人走开了，它就打空。'])); expect(statusInfo({ id: 'past' })).toBeNull(); expect(statusInfo({ id: 'ledger' })).toBeNull();
    const m = foe(350); cast('gust'); until(free, 1); expect(statusInfo({ id: 'past' })!.lines[0].text).toBe('1 个还没放，最快的还差 2 秒。'); cast('halt'); until(() => booksNow().length > 0, 0.3); hit(m); expect(statusInfo({ id: 'ledger' })!.lines.map((l) => l.text)).toEqual([`记了 ${bookOf(m)!.sum}，还剩 3 秒。`, '再按一次时停，马上结账。']);
  });
  it('the bot: the well, the cut, then 时停', () => {
    foe(380); foe(400); for (const k of ['salamander', 'iceWolf', 'portal', 'turnBack', 'drift' /* BACKLOG 261 */]) h().cds[k] = 9; expect(magePick(h())).toBe('gravity'); h().cds.gravity = 9; expect(magePick(h())).toBe('slit'); h().cds.slit = 9; expect(magePick(h())).toBe('halt'); h().cds.halt = 9; expect(magePick(h())).not.toBe('halt');
  });
  it('version 26 goes up unchanged but for its number', () => { const r = { v: 26, slots: [{ cls: 'mage', branch: 'summon' }], rev: 3 }; expect(upgrade(r, 26)).toEqual({ ...r, v: SAVE_VERSION }); });
});
