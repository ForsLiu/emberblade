// BACKLOG 252 (SPEC M9 9., 验收“六个基础技能和三派的招牌”, docs/CLASS.md 元素师): 感电; the three 反应, both marks used up and the burn paid at once; 连锁 down a row
// from one cast, each enemy once, fifty in a heap; the 飞弹 take a colour and only mark; 雷击; and another branch, or none, reacts to nothing.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { afflict, fxLeft, has, slowLayers, tickDmg } from '../../src/logic/afflict';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { placeNew } from '../../src/logic/skillbar';
import { fixBranch, setBranch } from '../../src/logic/branch';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { boltsNow } from '../../src/logic/element';
import { cloudsNow, dyeNow, hopsNow, marksOn } from '../../src/logic/reaction';
import { inp, press } from '../../src/logic/input';
import { faithTime, heroDot, plainDmg } from '../../src/logic/damage';
import { magePick } from '../../src/logic/mageBot';
import { heroStats } from '../../src/logic/heroStats';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { runStats } from '../../src/logic/stats';
import { REACT_NUM, timesOf } from '../../src/logic/numMerge';
import { upgrade } from '../../src/logic/saveVersion';
import type { BoltProj, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, R = DEFAULT_DATA.branches.element.core!.react!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(dx: number, dy = 0, kind: Mon['kind'] = 'skeleton', hp = 1e6): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, 'hawk'); m.inv = 0; m.hp = m.maxHp = hp; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { until(free); h().mp = h().maxMp; h().cds[k] = 0; press(k); steps(1); expect(h().mkey).toBe(k); };
/** A blow of skill `k`'s on `m`, no more than that: number `id`, no damage to speak of. */
const blow = (m: Mon, k: string, id: number, status?: 'burn' | 'slow' | 'shock'): void => { hitTarget(h(), m, { mult: 0.0001, stun: 0.1, knock: 0, stop: 0, ...(status ? { status } : {}) }, h().x, k, id); };
const b = () => runStats().branch, dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); setBranch('element'); placeNew('strike'); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.5); steps(2); Object.assign(h(), { x: 400, y: 222, face: 1 }); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); for (const k in inp.held) inp.held[k] = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('感电', () => {
  it('each blow of the hero\'s own takes 0.6 % of what is left as well, once in 0.25 s; no tick of a burn, nobody else\'s blow does', () => {
    const m = foe(60, 0, 'skeleton', 100000); afflict(m, 'shock', 'strike'); const pow = m.fx!.shock!.pow, C = DEFAULT_DATA.status.shock; const hp = m.hp; blow(m, 'atk1', 900); const one = hp - m.hp;
    expect(one).toBeCloseTo(hp * C.pct * pow, -1); expect(runStats().ways.pct).toBeGreaterThan(0); expect(heard).toContain('zap'); const p = runStats().ways.pct;
    blow(m, 'atk1', 901); expect(runStats().ways.pct).toBe(p); steps(14); blow(m, 'atk1', 902); expect(runStats().ways.pct).toBe(p); steps(2); blow(m, 'atk1', 903); expect(runStats().ways.pct).toBeGreaterThan(p);
    const q = runStats().ways.pct; afflict(m, 'burn', 'fireball'); steps(100); expect(runStats().ways.pct).toBe(q);
  });
  it('5 s, 信仰 longer and more; put on again it starts over; a boss loses no more than pctCap', () => {
    setAttrs({ fai: 0 }); const T = faithTime(5, heroStats().fai), m = foe(60); expect(DEFAULT_DATA.status.shock.time).toBe(5); afflict(m, 'shock', 'strike'); expect(fxLeft(m).shock).toBeCloseTo(T, 1); steps(120); afflict(m, 'shock', 'strike'); expect(fxLeft(m).shock).toBeCloseTo(T, 1); steps(Math.ceil(T * 60) + 2); expect(has(m, 'shock')).toBe(false);
    setAttrs({ fai: 100 }); afflict(m, 'shock', 'strike'); expect(fxLeft(m).shock).toBeGreaterThan(T); expect(m.fx!.shock!.pow).toBeGreaterThan(1);
    const big = foe(90, 0, 'boss', 1e9); afflict(big, 'shock', 'strike'); blow(big, 'atk1', 900); expect(runStats().ways.pct).toBeLessThan(1e9 * 0.006 / 100);
  });
});

describe('元素反应', () => {
  it('蒸汽: 灼烧 and 减速; both gone, what the burn had left paid at once; hot steam where it stood, five ticks, on who is in it', () => {
    const m = foe(100), by = foe(130, 5), far = foe(230); afflict(m, 'burn', 'fireball'); steps(40); const f = m.fx!.burn!, left = Math.floor((f.time + 1e-6) / 0.5) - f.n, tick1 = f.per; expect(left).toBeGreaterThan(1);
    const hp = m.hp; blow(m, 'icicle', 900, 'slow'); steps(1); expect(marksOn(m)).toEqual([]); expect(hp - m.hp).toBeGreaterThanOrEqual(left * tick1); expect(hp - m.hp).toBeLessThanOrEqual(left * tick1 + 2);
    expect(b().reacts).toEqual({ steam: 1, shatter: 0, overload: 0 }); expect(cloudsNow()).toHaveLength(1); expect(heard).toContain('reactSteam');
    const m0 = m.hp, one = heroDot(m, R.steam.mult, '蒸汽'); steps(160); expect(cloudsNow()).toHaveLength(0); expect(m0 - m.hp).toBe(one * 5); expect(far.hp).toBe(far.maxHp);
    expect(by.maxHp - by.hp).toBe(one * 5); expect(dealt('蒸汽')).toBe(one * 10); expect(marksOn(by)).toEqual(['ice']) /* handed on */; expect(runStats().ways.dot).toBeGreaterThan(0);
  });
  it('the other way round, fire on ice, is the same; the fire\'s own burn is not lost', () => { const m = foe(100); afflict(m, 'slow', 'icicle'); const hp = m.hp; blow(m, 'fireball', 900, 'burn'); steps(1); expect(hp - m.hp).toBeGreaterThanOrEqual(tickDmg(m, 'burn', 'fireball') * 4); expect(marksOn(m)).toEqual([]); expect(b().reacts.steam).toBe(1); });
  it('冻裂: itself 220 %, twice that frozen (the ice gone); splinters 70 % on those about, nobody farther', () => {
    const own = (frozen: boolean): number => {
      const m = foe(100); afflict(m, frozen ? 'freeze' : 'slow', 'icicle'); const hp = m.hp; blow(m, 'strike', frozen ? 901 : 900, 'shock'); const at = m.hp; until(() => !marksOn(m).length, 0.5); expect(hp).toBeGreaterThan(at); const v = at - m.hp; m.remove = true; steps(20); return v;
    };
    const plain = own(false); expect(plain).toBe(plainDmg(2.2, 'mag', 0)); expect(own(true) / plain).toBeCloseTo(2, 2);
    const m = foe(100), by = foe(150), out = foe(200); afflict(m, 'slow', 'icicle'); blow(m, 'strike', 902, 'shock'); until(() => by.hp < by.maxHp, 0.5); expect(by.maxHp - by.hp).toBe(plainDmg(0.7, 'mag', 0)); expect(out.hp).toBe(out.maxHp); expect(b().reacts.shatter).toBe(3); expect(heard).toContain('reactShatter');
  });
  it('过载: a blast on everybody within 64 px, up into the air, a 重击: it breaks a boss\'s wind-up', () => {
    const m = foe(100), by = foe(140), out = foe(190); afflict(m, 'burn', 'fireball'); blow(m, 'strike', 900, 'shock'); steps(1); for (const e of [m, by]) { expect(e.state).toBe('air'); expect(e.maxHp - e.hp).toBeGreaterThanOrEqual(plainDmg(2.2, 'mag', 0)); } expect(out.hp).toBe(out.maxHp); expect(b().reacts.overload).toBe(1);
    const boss = foe(300, 0, 'boss'); boss.foe = { act: true } as Mon['foe']; afflict(boss, 'shock', 'strike'); go(boss, 'wind'); boss.mv = 'sweep'; boss.brkCd = 0; blow(boss, 'fireball', 901, 'burn'); expect(boss.state).toBe('wind'); until(() => boss.state !== 'wind', 0.3); expect(boss.state).toBe('interrupted');
  });
  it('a row of 过载 going off about one another: one number of the reactions over each, all it took of them (BACKLOG 271)', () => {
    const row = [100, 130, 160, 190].map((d) => foe(d)); for (const m of row) afflict(m, 'burn', 'fireball'); steps(30); W.nums = []; const name = '过载', was = dealt(name);
    blow(row[0], 'strike', 900, 'shock'); until(() => b().reacts.overload === 4, 1); steps(1); const l = W.nums.filter((n) => n.src === REACT_NUM);
    expect(new Set(l.map((n) => n.ref))).toEqual(new Set(row)); expect(l).toHaveLength(4); expect(Math.max(...l.map((n) => n.n!))).toBeGreaterThan(1); expect(l.every((n) => timesOf(n) === 0)).toBe(true); expect(l.reduce((s, n) => s + Number(n.v), 0)).toBe(dealt(name) - was);
  });
  it('a boss reacts as well: never frozen, its last four layers of 减速 stay on; for anybody else the fifth still clears them', () => {
    const boss = foe(100, 0, 'boss'); for (let i = 0; i < 7; i++) afflict(boss, 'slow', 'icicle'); expect(has(boss, 'freeze')).toBe(false); expect(slowLayers(boss)).toBe(4); blow(boss, 'strike', 900, 'shock'); steps(1); expect(b().reacts.shatter).toBe(1);
    setBranch(null); const b2 = foe(100, 0, 'boss'); for (let i = 0; i < 5; i++) afflict(b2, 'slow', 'icicle'); expect(slowLayers(b2)).toBe(0);
  });
  it('one that falls to the blow still goes off where it stood', () => { const m = foe(100, 0, 'skeleton', 1), by = foe(130); afflict(m, 'burn', 'fireball'); hitTarget(h(), m, { mult: 5, status: 'shock' }, h().x, 'strike', 900); expect(m.dead).toBe(true); until(() => b().reacts.overload === 1, 0.5); expect(by.hp).toBeLessThan(by.maxHp); });
  it('with two other marks on it, the one that would run out first is used; the third stays', () => { const m = foe(100); afflict(m, 'slow', 'icicle'); afflict(m, 'shock', 'strike'); blow(m, 'fireball', 900, 'burn'); steps(1); expect(b().reacts.steam).toBe(1); expect(marksOn(m)).toEqual(['thunder']); });
  it('one mark is used once: another cast that comes while the first waits its turn finds nothing', () => {
    const m = foe(100); afflict(m, 'slow', 'icicle'); blow(m, 'strike', 900, 'shock'); blow(m, 'fireball', 901, 'burn'); steps(3); expect(b().reacts).toEqual({ steam: 0, shatter: 1, overload: 0 });
  });
  it('steam leaves a stone figure be: it can still be lit; the HP bar stays with whom the hero fights', () => {
    const m = foe(100), by = foe(130), st = foe(110); Object.assign(st, { kind: 'prop', hp: 1, maxHp: 1, prop: { kind: 'statue', hits: 0, casts: [], side: 1 } }); game.focus = by; afflict(m, 'burn', 'fireball'); hitTarget(h(), m, { mult: 0.0001, status: 'slow' }, h().x, 'icicle', 900); game.focus = by; until(() => cloudsNow().length > 0, 1); steps(170); expect([st.hp, st.state, st.dead]).toEqual([1, 'idle', st.dead]); expect(st.dead).toBeFalsy(); expect(by.hp).toBeLessThan(by.maxHp); expect(game.focus).toBe(by);
  });
  it('not the same mark twice; not 普攻, nor 气浪, nor a 精灵; not without the branch, nor for another\'s', () => {
    const m = foe(100); afflict(m, 'burn', 'fireball'); blow(m, 'fireball', 900, 'burn'); for (const k of ['atk1', 'gust', 'salamander', 'iceWolf']) blow(m, k, 901, 'slow'); steps(2); expect(Object.values(b().reacts)).toEqual([0, 0, 0]); expect(marksOn(m)).toEqual(['fire', 'ice']);
    setBranch(null); const n = foe(120); afflict(n, 'burn', 'fireball'); blow(n, 'icicle', 902, 'slow'); steps(2); expect(marksOn(n)).toEqual(['fire', 'ice']); expect(Object.values(b().reacts)).toEqual([0, 0, 0]); expect(dyeNow()).toBeNull();
  });
});

describe('连锁', () => {
  it('a row of five with ice on them, one 火球 on the first: all react from the one cast, each once, one after the other', () => {
    const row = [0, 1, 2, 3, 4].map((i) => foe(70 + i * 62)); for (const m of row) afflict(m, 'slow', 'icicle'); cast('fireball'); until(() => b().reacts.steam > 0); const n = b().reacts.steam; expect(n).toBeLessThan(5); expect(hopsNow().length).toBeGreaterThan(0);
    until(() => b().reacts.steam === 5, 1.5); steps(60); expect(b().reacts).toEqual({ steam: 5, shatter: 0, overload: 0 }); expect(b().chains).toBe(1); // (the fire put on the ones done stays for the next cast)
  });
  it('the mark handed on stays on whoever has reacted, for the next cast to use', () => {
    const l = [foe(100), foe(150)]; for (const m of l) afflict(m, 'slow', 'icicle'); blow(l[0], 'fireball', 900, 'burn'); steps(30); expect(b().reacts.steam).toBe(2); expect(marksOn(l[0])).toEqual(['fire']);
    blow(l[0], 'strike', 901, 'shock'); steps(2); expect(b().reacts.overload).toBe(1);
  });
  it('fifty in one heap: each once, no more than `each` a step, and it ends (how long a step takes: tests/sim/mage252.test.ts)', () => {
    const all = Array.from({ length: 50 }, (_, i) => foe(80 + (i % 10) * 6, (i % 5) * 4 - 8)); for (const m of all) afflict(m, 'burn', 'fireball'); steps(2); for (const m of all) blow(m, 'strike', 900, 'shock');
    let was = 0, most = 0; for (let i = 0; i < 90; i++) { tick(STEP); const n = b().reacts.overload; most = Math.max(most, n - was); was = n; }
    expect(was).toBe(50); expect(most).toBe(R.each); expect(b().chains).toBe(1); expect(hopsNow()).toHaveLength(0);
  });
});

describe('飞弹 take a colour', () => {
  const shoot = (): BoltProj => { until(free); press('atk'); let p: BoltProj | undefined; until(() => !!(p = W.projs.find((q): q is BoltProj => q.k === 'bolt'))); return p!; };
  it('none at first; after each 元素 skill that one\'s; they put it on and set nothing off', () => {
    const m = foe(60); expect(dyeNow()!.mark).toBeNull(); expect(shoot().mark).toBeNull(); until(() => !W.projs.length); expect(marksOn(m)).toEqual([]); m.remove = true; steps(1);
    for (const [k, mark] of [['fireball', 'fire'], ['icicle', 'ice'], ['strike', 'thunder']] as const) { cast(k); until(() => dyeNow()!.mark === mark, 1); }
    until(() => !W.projs.length, 2); steps(60); const n = foe(60); afflict(n, 'burn', 'fireball'); expect(shoot().mark).toBe('thunder'); until(() => has(n, 'shock'), 1); steps(5); expect(marksOn(n)).toEqual(['fire', 'thunder']); expect(Object.values(b().reacts)).toEqual([0, 0, 0]);
  });
  it('nothing on one nobody can strike', () => { cast('fireball'); until(() => dyeNow()!.mark === 'fire', 1); until(() => !W.projs.length, 2); until(free); const m = foe(60); m.inv = 5; press('atk'); steps(50); expect(m.hp).toBe(m.maxHp); expect(marksOn(m)).toEqual([]); });
  it('ice: one layer however many strike, so 普攻 alone never freezes; the skill\'s layers stay', () => {
    cast('icicle'); until(() => dyeNow()!.mark === 'ice', 1); until(() => !W.projs.length, 2); const m = foe(60); inp.held.atk = true; let most = 0; for (let i = 0; i < 300; i++) { tick(STEP); most = Math.max(most, slowLayers(m)); expect(has(m, 'freeze')).toBe(false); } inp.held.atk = false; expect(most).toBe(1);
    for (let i = 0; i < 2; i++) afflict(m, 'slow', 'icicle'); inp.held.atk = true; steps(20); inp.held.atk = false; expect(slowLayers(m)).toBe(3);
  });
  it('a new run and another branch: no colour', () => { cast('strike'); until(() => dyeNow()!.mark === 'thunder', 1); setBranch(null); setBranch('element'); expect(dyeNow()!.mark).toBeNull(); });
});

describe('雷击', () => {
  it('the three nearest in front within 240 px, each 150 % and 感电; the first alone a 重击', () => {
    const l = [foe(200), foe(60), foe(120), foe(170, 12)], back = foe(-60), out = foe(280); cast('strike'); until(() => boltsNow().length > 0, 0.5); expect(boltsNow()).toHaveLength(3); expect(l.map((m) => has(m, 'shock'))).toEqual([false, true, true, true]); for (const m of [back, out]) expect(m.hp).toBe(m.maxHp);
    expect(l[1].maxHp - l[1].hp).toBe(plainDmg(1.5, 'mag', 0)); expect(heard).toContain('strike'); expect(S.strike.strike!.heavy).toBe(true);
  });
  it('whoever has a wind-up to break comes first, however far, and it breaks', () => { foe(40); foe(60); foe(80); const boss = foe(200, 0, 'boss'); boss.foe = { act: true } as Mon['foe']; cast('strike'); go(boss, 'wind'); boss.mv = 'sweep'; boss.brkCd = 0; until(() => boltsNow().length > 0, 0.5); expect(boss.state).toBe('interrupted'); });
  it('nobody there: one bolt on the floor in front, no error', () => { cast('strike'); until(() => boltsNow().length > 0, 0.5); expect(boltsNow()).toHaveLength(1); expect(boltsNow()[0].x).toBeCloseTo(h().x + 110, 0); });
});

describe('words, numbers, the bots, the save', () => {
  const text = (k: string): string[] => skillInfo(k)!.lines.map((l) => l.text);
  it('雷击\'s info; which marks set off which, only on his own', () => {
    expect(text('strike')).toEqual(expect.arrayContaining(['元素师 · 元素 · 魔法', '朝前面最近的 3 个敌人各劈一道雷。', '第一道算重击，能打断首领。', '来源：拜师时伊莎贝拉教', '留下感电，能引爆灼烧和减速。'])); expect(text('strike').some((t) => /^感电 [\d.]+ 秒：你每打中一下，另掉 [\d.]+% 当前生命。$/.test(t))).toBe(true);
    expect(text('fireball')).toContain('留下灼烧，能引爆减速和感电。'); expect(text('icicle')).toContain('留下减速，能引爆灼烧和感电。'); setBranch(null); expect(text('fireball').some((t) => t.includes('引爆'))).toBe(false);
    const p = passiveInfo('element', '元素反应')!.lines.map((l) => l.text); expect(p).toHaveLength(8); expect(p).toEqual(expect.arrayContaining(['灼烧加减速：蒸汽，留 2.5 秒，里面每 0.5 秒掉一次，40%。', '减速加感电：冻裂，伤害 220%，冻住的 ×2。溅到旁边 70%。', '灼烧加感电：过载，炸开一圈，伤害 220%，能打断首领。']));
  });
  it('the colour on the HUD says what it is', () => { expect(statusInfo({ id: 'dye' })!.lines[0].text).toBe('还没有颜色。放一个元素技能。'); cast('strike'); until(() => dyeNow()!.mark === 'thunder', 1); expect(statusInfo({ id: 'dye' })!.lines[0].text).toBe('现在带的是感电。'); });
  it('the bot marks first, then sets off with another; no other class\'s bot does', () => {
    h().mp = 999; const no = (...ks: string[]): void => { for (const k of ks) h().cds[k] = 9; }; no('gravity', 'salamander', 'iceWolf', 'stormCloud', 'iceWall', 'fireRain' /* BACKLOG 259 */); const m = foe(110); expect(magePick(h())).toBe('icicle'); afflict(m, 'slow', 'icicle'); expect(magePick(h())).toBe('strike'); no('strike'); expect(magePick(h())).toBe('fireball'); no('fireball'); expect(magePick(h())).not.toBe('icicle');
  });
  it('a 魔法师 can hold the branch; versions 24 → 25 change nothing else', () => { expect(fixBranch('element', 'mage')).toBe('element'); expect(fixBranch('element', 'gunner')).toBeNull(); const s = { cls: 'mage', lv: 20, bar: ['gust'], fresh: [] }; expect(upgrade({ v: 24, slots: [s] }, 24)).toMatchObject({ slots: [s] }); });
});
