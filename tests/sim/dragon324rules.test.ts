// BACKLOG 324 (SPEC M11 9., 验收·龙骑士): 换形 by real presses: the panel, a way held, what is not learned yet; 火花 at his shoulder wherever he goes, idle till he presses; her fire, her leap, her bite; as his shield: 举盾's
// numbers, fire after a 完美举盾, 盾焰喷射 held, 龙盾击 into a wall; the 龙技 share one cooldown; the bots; the boxes of words; other branches as they were.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { has } from '../../src/logic/afflict';
import { setBranch, skillSpec } from '../../src/logic/branch';
import { guardNow } from '../../src/logic/guard';
import { giftNow } from '../../src/logic/gift';
import { heldNow } from '../../src/logic/held';
import { petFires, petNow } from '../../src/logic/pet';
import { canShape, heroShape, setShape, shapesKnown } from '../../src/logic/shapes';
import { closeSwap, letGo, pickCells, pointKey, swapOpen, swapWish } from '../../src/logic/swap';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { tidyLayout } from '../../src/logic/skillbar';
import { shieldPick } from '../../src/logic/shieldBot';
import { skillInfo } from '../../src/logic/skillInfo';
import { panelInfo } from '../../src/logic/optionInfo';
import { passiveInfo } from '../../src/logic/passiveInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { ownMoves } from '../../src/logic/branch';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, C = D.branches.dragon.core!.shapes!, HP = 1e7, KEYS = ['shape', 'dragonBreath', 'dragonRush', 'bash', 'maul', 'swath'];
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), key = (k: string): void => press(k as never);
function hall(branch: 'dragon' | 'judge' | null = 'dragon'): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(20); setBranch(branch); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true }); save.bar = tidyLayout().map((k) => (k === 'oneBody' /* BACKLOG 337: tests/sim/body337rules.test.ts */ ? null : k)) as typeof save.bar;
  for (const k of KEYS) if (!save.bar.includes(k)) save.bar[save.bar.findIndex((q) => ![...KEYS, 'guard'].includes(q as string))] = k;
  for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 300, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 });
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const still = (m: Mon): Mon => { m.km = 0; return m; };
const to = (id: 'free' | 'ward'): void => { setShape(id); steps(1); };
const fresh = (): void => { h().cds = Object.fromEntries(Object.keys(h().cds).map((k) => [k, 0])); h().mp = 1e4; };
const struckBy = (m: Mon, mult = 1, from = 40): void => { hitTarget({ team: 1, atk: 1000, lv: 20, hit: 1e9 }, h(), { mult, knock: 40 }, h().x + from * h().face); void m; };

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { closeSwap(); endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

/** 骑乘 not his yet (BACKLOG 333): 星塔 still before him. */
const unlearned = (): void => { setHeroSw({ learnAll: false }); save.cleared = 6; };
describe('换形', () => {
  it('pressed again with a way held: the cell pointed at, not the middle; a grey one, the panel stays (BACKLOG 329)', () => {
    unlearned();
    const own = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY'][save.bar.indexOf('shape')]; expect(own).toBeTruthy();
    key('shape'); until(swapOpen, 1); pointKey('ArrowLeft'); expect(pointKey(own)).toBe(true); expect([swapOpen(), heroShape()]).toEqual([false, 'ward']); letGo('ArrowLeft'); expect(heroShape()).toBe('ward'); until(free, 2); h().cds.shape = 0;
    key('shape'); until(swapOpen, 1); pointKey('ArrowDown'); pointKey(own); expect([swapOpen(), heroShape()]).toEqual([true, 'ward']); letGo('ArrowDown'); pointKey(own); letGo(own); expect([swapOpen(), heroShape()]).toEqual([false, 'free']);
  });
  it('no way held: the panel, five cells, two of them not his yet; a pick costs then, and only then', () => {
    unlearned(); const mp = h().mp; key('shape'); until(swapOpen, 1); expect(h().mp).toBeCloseTo(mp, 0); expect(h().cds.shape).toBe(0); expect(pickCells().map((c) => [c.name, c.dir, !!c.off])).toEqual([['解放', 'mid', false], ['盾形', 'left', false], ['剑形', 'right', false], ['翼形', 'up', false] /* (332) */, ['骑乘', 'down', true]]);
    for (const k of ['KeyS']) { expect(pointKey(k)).toBe(true); letGo(k); expect([swapOpen(), heroShape()]).toEqual([true, 'free']); }
    pointKey('KeyA'); letGo('KeyA'); expect([swapOpen(), heroShape(), h().state, h().mkey]).toEqual([false, 'ward', 'move', 'shape']); expect(h().cds.shape).toBeCloseTo(3, 1); expect(mp - h().mp).toBeCloseTo(8, 0); until(free, 0.25); expect(runStats().moves.shape.uses).toBe(1); expect(runStats().branch.swaps).toBe(1);
    fresh(); key('shape'); until(swapOpen, 1); key('shape'); until(() => !swapOpen(), 1); expect(heroShape()).toBe('free'); // again: the middle one
    fresh(); key('shape'); until(swapOpen, 1); key('shape'); until(() => !swapOpen(), 1); expect([heroShape(), h().cds.shape]).toEqual(['free', 0]); // the one she is: nothing, and free of charge
  });
  it('a way held: at once, no panel, and he looks the way he did; a way that is none of his opens it', () => {
    inp.pad = { x: -1, y: 0, run: false }; h().face = 1; key('shape'); tick(STEP); expect([swapOpen(), heroShape(), h().mkey]).toEqual([false, 'ward', 'shape']); until(free, 0.3); inp.pad = null;
    fresh(); unlearned(); inp.pad = { x: 0, y: 1, run: false }; key('shape'); until(swapOpen, 1); inp.pad = null; expect(heroShape()).toBe('ward');
  });
  it.each(['atk1', 'dragonBreath', 'guard'] as const)('with a way held it goes on from %s', (from) => {
    still(foe(40)); if (from === 'guard') { inp.held.guard = true; key('guard'); until(() => h().state === 'guard', 1); } else { key(from === 'atk1' ? 'atk' : from); until(() => h().mkey === from, 1); }
    const face = h().face; inp.pad = { x: -1, y: 0, run: false }; key('shape'); until(() => h().mkey === 'shape', 0.5); inp.pad = null; expect([heroShape(), h().face]).toEqual(['ward', face]); if (from === 'guard') expect(guardNow(h()).on).toBe(false); inp.held.guard = false; until(free, 1);
  });
  it('the five there are, and no other branch has any of it', () => {
    expect(shapesKnown()).toEqual(['free', 'ward', 'drill', 'wing', 'mount']); /* (325, 332, 333) */ unlearned(); expect(canShape('mount')).toBe(false); setHeroSw({ learnAll: true }); const own = skillSpec('dragonBreath')!; expect([!!own.pet, !!own.multi]).toEqual([true, false]);
    for (const b of ['judge', null] as const) { hall(b); expect([heroShape(), petNow(), !!skillSpec('dragonBreath')!.multi, !!skillSpec('dragonRush')!.rush, skillSpec('guard')!.guard!.take]).toEqual([null, null, true, true, 0.2]); }
  });
  it('another shape leaves the other cooldowns be, and the 龙技 have one for all of them', () => { key('dragonBreath'); until(() => h().mkey === 'dragonBreath'); until(free); const cd = h().cds.dragonBreath; expect(cd).toBeGreaterThan(6); to('ward'); key('dragonBreath'); steps(5); expect(h().state).toBe('idle'); expect(h().cds.dragonBreath).toBeLessThan(cd); });
});

describe('火花 at his shoulder', () => {
  it('behind him wherever he goes, off the row of nobody, never struck, nothing without a key', () => {
    const m = still(foe(60)); steps(40); const p = petNow()!; expect(Math.abs(p.x - (h().x - 24))).toBeLessThan(3); expect(W.ents.some((e) => (e.kind as string) === 'pet')).toBe(false); secs(7); expect(lost(m)).toBe(0); expect(petNow()!.act).toBe('fly'); m.remove = true; secs(2); expect([petNow()!.act, petNow()!.x > h().x, petNow()!.face]).toEqual(['chin', true, -1]); secs(5); expect(petNow()!.act).toBe('sit'); expect(petNow()!.z).toBeLessThan(9); // (nobody to fight: round before him, then down on the floor)
    for (const x of [20, ROOM.w - 20]) { h().x = x; h().face = x < 99 ? 1 : -1; steps(60); const q = petNow()!; expect(q.x).toBeGreaterThanOrEqual(0); expect(q.x).toBeLessThanOrEqual(ROOM.w); expect(Math.abs(q.x - h().x)).toBeLessThan(30); }
  });
  it('another room: with him from the first step, and what was burning stays behind', () => { still(foe(60)); key('dragonBreath'); until(() => petFires().length > 0, 1); enterRoom(0); steps(1); expect(petFires().length).toBe(0); expect(Math.abs(petNow()!.x - h().x)).toBeLessThan(30); });
  it('喷火: he is free at once; she is over its head, and half a second on it burns, eight times; it runs to its end though she be his shield by then', () => {
    const m = still(foe(150)), off = still(foe(-150)); key('dragonBreath'); until(() => h().state === 'move'); let t = 0; while (lost(m) === 0) { tick(STEP); t += STEP; if (t > 2) throw new Error('no fire'); } expect(t).toBeGreaterThan(0.4); expect(t).toBeLessThan(0.6); expect(free()).toBe(true); expect(has(m, 'burn')).toBe(true);
    inp.pad = { x: -1, y: 0, run: false }; key('shape'); until(() => heroShape() === 'ward', 0.5); inp.pad = null; secs(1.2); expect(petFires().length).toBe(0); expect(W.D.skills.dragonBreath.forms!.free!.pet).toMatchObject({ n: 8 }); const s = runStats(); expect(s.branch.petDmg).toBeGreaterThan(0); expect(lost(off)).toBe(0);
  });
  it('扑击: there in 0.3 s, a 重击, held for a second; an elite for half of it, a boss not at all, but it breaks its blow', () => {
    const pin = (m: Mon): number => { key('dragonRush'); until(() => lost(m) > 0, 1); let n = 0; while (has(m, 'bind')) { tick(STEP); if (++n > 200) break; } until(free); return n * STEP; };
    const k = pin(foe(120, 'skeleton')); hall(); const e = pin(foe(120, 'golem')); expect(k).toBeGreaterThan(0.9); expect(e / k).toBeCloseTo(0.5, 1);
    hall(); const b = foe(120, 'boss', 0, 'hawk'); b.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; go(b, 'wind'); key('dragonRush'); until(() => b.state === 'interrupted', 1); expect(has(b, 'bind')).toBe(false);
    hall(); key('dragonRush'); until(() => h().state === 'move'); secs(1); expect(petNow()!.act).toBe('fly'); // nobody there: out and back
  });
  it('盾砸 struck somebody: she bites the nearest of them, once', () => {
    const a = still(foe(30)), b = still(foe(38)), blow = (s: string): number => runStats().moves[s]?.dmg ?? 0; h().cast++; const B = D.moves.knight.atk3.hits![0]; for (const m of [a, b]) hitTarget(h(), m, B, h().x, 'atk3', h().cast); const [x, y] = [lost(a), lost(b)]; secs(0.4); expect(lost(b)).toBe(y); expect((lost(a) - x) / x).toBeCloseTo(C.free.bite.mult / B.mult!, 1); expect(blow('pet')).toBe(lost(a) - x);
  });
});

it('the nearest felled by 盾砸 itself: she bites the one who still stands', () => { const a = still(foe(30)), b = still(foe(38)); a.hp = 1; h().cast++; for (const m of [a, b]) hitTarget(h(), m, D.moves.knight.atk3.hits![0], h().x, 'atk3', h().cast); const y = lost(b); secs(0.5); expect(a.dead).toBe(true); expect(lost(b)).toBeGreaterThan(y); });
it.each(['hurt', 'air', 'dead'] as const)('the panel open and he is struck (%s): let go of a cell, nothing comes of it, and it is free of charge', (state) => {
  key('shape'); until(swapOpen, 1); pointKey('KeyA'); Object.assign(h(), { state, stun: 0.3, ...(state === 'air' ? { z: 4, vz: 200 } : {}), ...(state === 'dead' ? { dead: true, hp: 0 } : {}) }); const mp = h().mp; letGo('KeyA'); expect([h().state, h().mkey, heroShape(), h().mp, h().cds.shape, swapOpen()]).toEqual([state, null, 'free', mp, 0, false]);
});

describe('火花 his shield', () => {
  beforeEach(() => to('ward'));
  it('举盾 loses him 0.12 in place of 0.2, and he goes faster behind it; 盾砸 brings fire on each it strikes', () => {
    const take = (): number => { fresh(); h().hp = 1e6; inp.held.guard = true; key('guard'); until(() => h().state === 'guard'); secs(0.4); struckBy(null as never); const v = 1e6 - h().hp; inp.held.guard = false; secs(0.5); return v; }, ward = take(); to('free'); const own = take(); expect(ward / own).toBeCloseTo(C.ward.guard.take / 0.2, 1);
    const walk = (): number => { fresh(); h().x = 200; h().face = 1; inp.held.guard = true; key('guard'); until(() => h().state === 'guard'); inp.pad = { x: 1, y: 0, run: false }; const x = h().x; secs(0.5); const d = h().x - x; inp.pad = null; inp.held.guard = false; secs(0.5); return d; }; const slow = walk(); to('ward'); expect(walk() / slow).toBeCloseTo(0.65 / 0.4, 1);
    const a = still(foe(30)), b = still(foe(38)), B = D.moves.knight.atk3.hits![0]; h().cast++; for (const m of [a, b]) hitTarget(h(), m, B, h().x, 'atk3', h().cast); const was = [lost(a), lost(b)]; secs(0.3); /* (the blow's hit-stop first) */ for (const [i, m] of [a, b].entries()) { expect((lost(m) - was[i]) / was[i]).toBeCloseTo(C.ward.bite.mult / B.mult!, 1); expect(has(m, 'burn')).toBe(true); }
  });
  it('a 完美举盾: fire a moment later on all before her', () => { const m = still(foe(70)), back = still(foe(-40)); inp.held.guard = true; key('guard'); until(() => h().state === 'guard'); steps(2); struckBy(m); inp.held.guard = false; expect(lost(m)).toBe(0); until(() => lost(m) > 0, 1); expect(has(m, 'burn')).toBe(true); expect(lost(back)).toBe(0); hall(); const n = still(foe(70)); inp.held.guard = true; key('guard'); until(() => h().state === 'guard'); steps(2); struckBy(n); secs(1); expect(lost(n)).toBe(0); });
  it('盾焰喷射: for as long as the key is down, 1.8 s at the most; he walks; a blow from before him is held off and goes onto the shield, one from behind ends it', () => {
    const m = still(foe(80)); inp.held.dragonBreath = true; key('dragonBreath'); until(() => !!heldNow()); let n = 0, t = 0; const x = h().x; inp.pad = { x: -1, y: 0, run: false }; while (heldNow()) { tick(STEP); t += STEP; n = heldNow()?.n ?? n; if (Math.abs(t - 0.8) < STEP / 2) { const hp = h().hp; struckBy(m); expect(hp - h().hp).toBeGreaterThan(0); expect(heldNow()).not.toBe(null); } } inp.pad = null; inp.held.dragonBreath = false;
    expect(t).toBeCloseTo(1.8 + 0.08 /* (the hit-stop of the blow he held off) */, 1); expect(n).toBe(12); expect(lost(m)).toBeGreaterThan(0); expect(x - h().x).toBeGreaterThan(20); expect(h().face).toBe(1); expect(giftNow()!.v).toBeCloseTo(0.35, 2); until(free, 0.3); expect(h().cds.dragonBreath).toBeGreaterThan(6.5); expect(runStats().moves.dragonBreath.uses).toBe(1);
    fresh(); inp.held.dragonBreath = true; key('dragonBreath'); until(() => !!heldNow()); secs(0.3); struckBy(m, 1, -40); expect(h().state).toBe('hurt'); until(() => !heldNow(), 0.5); expect(h().state).toBe('hurt'); inp.held.dragonBreath = false;
  });
  it('龙盾击: pushes the small along, a 重击; into the wall once more; 霸体 while he goes', () => {
    const m = foe(50, 'skeleton'); key('dragonRush'); until(() => h().mkey === 'dragonRush'); const x = m.x; steps(10); expect(statusOf(h())).toBe('armor'); until(free); expect(m.x - x).toBeGreaterThan(120); const open = lost(m); expect(open).toBeGreaterThan(0);
    hall(); to('ward'); h().x = ROOM.w - 130; const w = foe(50, 'skeleton'); key('dragonRush'); until(() => h().mkey === 'dragonRush'); until(free); expect(lost(w) / open).toBeCloseTo((2.2 + 1.2) / 2.2, 1); expect(runStats().branch.walls).toBe(1);
  });
});

it.each([0, 0.5])('霸体 of each 龙技 in each shape is what statusOf says of it, at +%f speed', (spd) => {
  for (const id of ['free', 'ward'] as const) for (const k of ['dragonRush', 'dragonBreath', 'shape'] as const) {
    hall(); setAttrs({ patk: 1000, aspd: spd, cspd: spd }); to(id); const s = skillSpec(k)!; if (s.held || (k === 'shape' && id === 'ward')) continue; if (k === 'shape') inp.pad = { x: -1, y: 0, run: false }; key(k); until(() => h().mkey === k, 1); inp.pad = null; const a = s.armor as false | [number, number]; let on = 0, off = 0;
    while (h().mkey === k) { const in_ = !!a && h().mt >= a[0] && h().mt <= a[1]; expect(statusOf(h()), `${id} ${k} ${h().mt}`).toBe(in_ ? 'armor' : null); if (in_) on++; else off++; tick(STEP); } expect([on > 0, off > 0], `${id} ${k}`).toEqual([!!a, true]);
  }
  hall(); to('ward'); key('dragonRush'); until(() => h().mt > 0.2, 1); hitTarget({ team: 1, atk: 10, lv: 1, hit: 1e9 }, h(), { mult: 1, knock: 60 }, h().x - 10); expect(h().mkey).toBe('dragonRush'); until(() => h().mt > 0.45, 1); hitTarget({ team: 1, atk: 10, lv: 1, hit: 1e9 }, h(), { mult: 1, knock: 60 }, h().x - 10); expect(h().state).toBe('hurt');
});

describe('what comes between', () => {
  it('another branch, a new run: as she begins; he falls: nothing of hers goes on', () => { to('ward'); setBranch('judge'); steps(1); setBranch('dragon'); steps(1); expect(heroShape()).toBe('free'); const m = still(foe(60)); key('dragonBreath'); until(() => petFires().length > 0, 1); Object.assign(h(), { dead: true, hp: 0, state: 'dead' }); steps(30); expect([petFires().length, lost(m)]).toEqual([0, 0]); });
  it('the bots: her fire and her leap as they are ready; the shield while a boss raises its hand, and let go of after it', () => {
    foe(120); expect(shieldPick(h())).toBe('dragonRush'); h().cds.dragonRush = 9; expect(shieldPick(h())).toBe('dragonBreath'); h().cds.dragonBreath = 9; const b = foe(60, 'boss', 0, 'hawk'); go(b, 'wind'); expect(shieldPick(h())).toBe('shape'); expect(swapWish()).toBe('ward'); to('ward'); go(b, 'recover'); expect(shieldPick(h())).not.toBe('shape'); secs(3.2); h().cds.shape = 0; h().cds.bash = 9; go(b, 'recover'); expect(shieldPick(h())).toBe('shape');
  });
  it('what the boxes of words say: the shape he has first and lit, the others grey; the cell pointed at; 普攻 and 举盾 with what she adds', () => {
    const say = (ls: { text: string }[]): string => ls.map((l) => l.text).join('\n'), info = (k: string): string => say(skillInfo(k)!.lines); unlearned();
    const b = skillInfo('dragonBreath')!; expect(b.lines.find((l) => l.text.startsWith('解放：喷火，34% × 8 段'))!.col).toBe(undefined); expect(b.lines.find((l) => l.text.startsWith('盾形：盾焰喷射，34% × 12 段'))!.col).toBe('dim'); expect(b.parts.map((p) => [p.mult, p.n])).toEqual([[0.34, 8]]); expect(info('dragonBreath')).toContain('放出龙火，一烧一片。'); expect(skillInfo('dragonRush')!.armor).toBe(null);
    for (const t of ['按住方向再按，直接换过去。', '不按方向，连按两下，换回解放。', '现在会 4 种样子。', '解放（现在的样子）：它听你指挥', '剑形：全是钻，一下好几段', '翼形：能飞，能停在空中', '骑乘：打赢星塔的首领，它就会了。', '消耗魔力：8', '冷却：3 秒']) expect(info('shape')).toContain(t);
    expect(say(panelInfo('free').lines)).toMatch(/小怪按住 1[.\d]* 秒，精英 0\.\d+ 秒。首领按不住。/); expect(say(panelInfo('mount').lines)).toBe('跑得快，打不断\n打赢星塔的首领，它就会了。'); expect(ownMoves()![0]).toContain('盾砸打中，火花补一口：60%'); expect(info('guard')).toContain('只掉 20% 的血'); expect(say(passiveInfo('dragon', '火花')!.lines)).toContain('它一直跟着你，听你的键。');
    to('ward'); expect(skillInfo('dragonRush')!.parts.map((p) => p.mult)).toEqual([2.2, 1.2]); expect(skillInfo('dragonRush')!.armor).not.toBe(null); const g = info('guard'); for (const t of ['只掉 12% 的血', '完美举盾时，龙头回喷一口：180%']) expect(g).toContain(t); const w = panelInfo('ward'); expect(w.name).toBe('盾形（现在的样子）'); for (const t of ['举盾时，正面挨打只掉 12% 的血。', '举着盾走路，只慢 35%。', '撞到墙上再挨 120%']) expect(say(w.lines)).toContain(t); h().cds.shape = 2.2; expect(say(statusInfo({ id: 'pet' })!.lines)).toBe('现在是盾形。\n换形还要 3 秒。\n龙息、龙突、龙威照这个样子放。');
    for (const k of ['shape', 'dragonBreath', 'dragonRush', 'guard']) expect(info(k), k).not.toContain('{'); hall(null); expect(info('dragonBreath')).toContain('盾上的龙鳞喷一口火。'); expect(info('dragonBreath')).not.toContain('解放');
  });
});
