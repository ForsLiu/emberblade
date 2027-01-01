// BACKLOG 333 (SPEC M11 9., 验收·龙骑士): 火花 his mount, by real presses. Up and off; how fast; her three blows, the last gives what the shield has taken; the stamp a jump ends in; nothing staggers him and all of it hurts; no shield and no
// roll; any other skill takes him off; the two 龙技; doors, walls, bosses, another room; what teaches it; what the boxes say.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, ROOM_EDGE, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { has } from '../../src/logic/afflict';
import { ownMoves, setBranch } from '../../src/logic/branch';
import { giftNow, giftStore } from '../../src/logic/gift';
import { heroMoves } from '../../src/logic/heroClass';
import { mounted } from '../../src/logic/mount';
import { canShape, heroShape, setShape, shapesKnown, takeShape } from '../../src/logic/shapes';
import { shieldPick } from '../../src/logic/shieldBot';
import { skillInfo } from '../../src/logic/skillInfo';
import { panelInfo } from '../../src/logic/optionInfo';
import { tryShape } from '../../src/logic/shapeInfo';
import { learned } from '../../src/logic/absorb';
import { coreSkill } from '../../src/logic/chapter';
import { frontK } from '../../src/logic/shieldman';
import { statusOf } from '../../src/logic/status';
import { SHAPES } from '../../src/logic/data';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, SPEC = D.branches.dragon.core!.shapes!.mount, FIRE = D.skills.dragonBreath.forms!.mount!, RUSH = D.skills.dragonRush.forms!.mount!, HP = 1e7, KEYS = ['shape', 'dragonBreath', 'dragonRush', 'guard', 'bash', 'maul', 'lightHammer'];
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state) && h().z <= 0, key = (k: string): void => press(k as never);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(25); setBranch('dragon'); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true });
  save.bar = [...KEYS, ...Array(14 - KEYS.length).fill(null)] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 300, face: 1, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 }); setShape('mount'); W.nums = [];
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9, pdef: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const still = (m: Mon): Mon => { m.km = 0; return m; };
const struck = (from = 40, mult = 1, lift = 0): boolean => hitTarget({ team: 1, atk: 1000, lv: 25, hit: 1e9 }, h(), { mult, knock: 60, stun: 0.5, lift }, h().x + from * h().face);
const go1 = (run: boolean, n = 30): number => { inp.pad = { x: 1, y: 0, run }; steps(8); const x = h().x; steps(n); inp.pad = null; const d = h().x - x; steps(20); h().x = 300; return d; };

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('on her back', () => {
  it('walking, running and jumping × 1.4', () => {
    for (const run of [false, true]) { setShape('mount'); const on = go1(run); setShape('free'); expect(on / go1(run), String(run)).toBeCloseTo(SPEC.speed, 2); }
    const leap = (): number => { h().x = 300; inp.pad = { x: 1, y: 0, run: true }; steps(10); key('jump'); until(() => h().z > 5, 1); const x = h().x; until(() => h().z <= 0, 2); const d = h().x - x; inp.pad = null; until(free); return d; }; setShape('mount'); const a = leap(); setShape('free'); expect(a / leap()).toBeGreaterThan(1.3);
  });
  it('claw, tail, teeth; the tail behind him too; the teeth give what the shield has taken, and are a 重击', () => {
    expect((['atk1', 'atk2', 'atk3', 'dash', 'air', 'back'] as const).map((k) => heroMoves()[k].name)).toEqual(['龙爪', '龙尾', '咬', '龙爪', '落地', '下龙']);
    const b = still(foe(50)), back = still(foe(-60)), seen: string[] = []; let c = -1; giftStore(3, true); inp.held.atk = true; key('atk'); for (let i = 0; i < 120 && seen.length < 4; i++) { tick(STEP); if (h().cast !== c && h().move) { c = h().cast; seen.push(h().move!.name); if (seen.length === 2) expect(lost(back)).toBe(0); if (seen.length === 3) { expect(lost(back)).toBeGreaterThan(0); expect(giftNow()!.v).toBeGreaterThan(0); } } }
    inp.held.atk = false; expect(seen).toEqual(['龙爪', '龙尾', '咬', '龙爪']); expect(giftNow()!.v).toBe(0); expect(lost(b)).toBeGreaterThan(lost(back)); until(free);
    b.remove = back.remove = true; const s = foe(50, 'boss', 0, 'hawk'); s.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; inp.held.atk = true; key('atk'); until(() => h().mkey === 'atk3'); go(s, 'wind'); until(() => s.state === 'interrupted', 1); inp.held.atk = false;
  });
  it('on the run 普攻 is her claw with a spring in it', () => { const m = foe(130); inp.pad = { x: 1, y: 0, run: true }; until(() => h().state === 'run', 1); steps(4); key('atk'); until(() => h().mkey === 'dash', 0.5); expect(h().move!.name).toBe('龙爪'); inp.pad = null; until(free); expect(lost(m)).toBeGreaterThan(0); });
  it('a jump ends in a stamp, once; 普攻 pressed on the way is nothing of its own', () => {
    const m = still(foe(30)), far = still(foe(90)), c = h().cast; key('jump'); until(() => h().z > 20, 1); key('atk'); steps(3); expect([h().state, h().cast]).toEqual(['jump', c]); expect(lost(m)).toBe(0); until(() => h().mkey === 'air', 2); steps(3); const one = lost(m); expect(one).toBeGreaterThan(0); expect(lost(far)).toBe(0); until(free); expect([lost(m), h().cast - c]).toEqual([one, 1]);
    setShape('free'); m.hp = HP; key('jump'); until(() => h().z > 5, 1); until(free); expect(lost(m)).toBe(0);
  });
});

describe('nothing staggers him', () => {
  it('whatever he is at, statusOf says 霸体 and a blow only takes HP; off her it throws him', () => {
    const at: Record<string, () => void> = { idle: () => {}, walk: () => { inp.pad = { x: 1, y: 0, run: false }; steps(3); }, run: () => { inp.pad = { x: 1, y: 0, run: true }; steps(3); }, jump: () => { key('jump'); steps(6); }, claw: () => { key('atk'); steps(3); }, late: () => { key('atk'); steps(24); }, breath: () => { key('dragonBreath'); steps(5); }, rush: () => { key('dragonRush'); steps(20); } };
    for (const [n, f] of Object.entries(at)) { hall(); foe(900); f(); const st = h().state, hp = h().hp; expect(statusOf(h()), n).toBe('armor'); expect(struck(40, 1, 300), n).toBe(true); expect([h().state, statusOf(h()), h().hp < hp], n).toEqual([st, 'armor', true]); inp.pad = null; }
    hall(); setShape('free'); expect(statusOf(h())).toBe(null); struck(40, 1, 300); expect(h().state).toBe('air');
  });
  it('struck all through a round of 普攻 it goes on to the end, and each blow takes as much as it does from behind: no shield on his arm', () => {
    let hp = h().hp; struck(); const one = hp - h().hp; hp = h().hp; struck(-40); expect(hp - h().hp).toBe(one); expect(frontK(h(), h().x + 40)).toBe(1); setShape('free'); expect(frontK(h(), h().x + 40)).toBe(D.moves.knight.front); hall(); hp = h().hp; let n = 0; const seen = new Set<string>(); inp.held.atk = true; key('atk'); for (let i = 0; i < 100; i++) { if (i % 10 === 5) { struck(); n++; } tick(STEP); if (h().mkey) seen.add(h().mkey!); expect(['move', 'idle']).toContain(h().state); } inp.held.atk = false; expect([...seen]).toEqual(['atk1', 'atk2', 'atk3']); expect((hp - h().hp) / n).toBeCloseTo(one, -1);
  });
  it('dead, he is not on her', () => { game.god = false; h().hp = 1; const d = game.dojo; game.dojo = null; struck(40, 99); game.dojo = d; expect(h().dead).toBe(true); steps(40); expect(mounted()).toBe(false); expect(statusOf(h())).toBe(null); });
});

describe('what cannot be done up there', () => {
  it('no 举盾, pressed or kept down, and no 前滚翻: nothing at all, and nothing is kept waiting', () => {
    inp.held.guard = true; for (const k of ['guard', 'roll']) { const c = h().cast; key(k); steps(20); expect([h().state, h().cast, heroShape(), inp.buf], k).toEqual(['idle', c, 'mount', null]); } expect(h().cds.guard ?? 0).toBe(0);
    key('atk'); steps(4); key('roll'); until(free); expect(h().mkey).toBe(null); setShape('free'); steps(3); expect(h().state).toBe('guard'); inp.held.guard = false;
  });
  it('后跳 is off her: out of reach for a moment, she is free, 换形 costs nothing', () => {
    const mp = h().mp, x = h().x; h().cds.shape = 0; key('back'); steps(2); expect([h().mkey, h().move!.name, heroShape(), statusOf(h())]).toEqual(['back', '下龙', 'free', 'inv']); expect(struck()).toBe(false); until(free); expect(x - h().x).toBeGreaterThan(40); expect([h().cds.shape, h().mp >= mp]).toEqual([0, true]); until(() => h().backCd <= 0); key('back'); steps(2); expect(h().move!.name).toBe('后跳');
  });
  it('any other skill: off her first, then it as ever; one still cooling leaves him where he is', () => {
    for (const k of ['bash', 'maul', 'lightHammer']) { setShape('mount'); h().cds = {} as Hero['cds']; key(k); steps(2); expect([heroShape(), ['move', 'charge'].includes(h().state), h().cds.shape ?? 0], k).toEqual(['free', true, 0]); expect(mounted(), k).toBe(false); inp.held = {}; until(free); }
    setShape('mount'); h().cds.bash = 3; key('bash'); steps(3); expect(heroShape()).toBe('mount'); h().cds.bash = 0; h().mp = 0; key('bash'); steps(1); expect(heroShape()).toBe('mount');
  });
  it('巡夜者 5 件\'s second stamp of 重锤 takes him off her too', () => {
    D.equipment.forEach((q, id) => { if (q.set !== 'nightwatch') return; save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; }); setShape('free'); steps(1); key('maul'); until(() => h().mkey === 'maul', 1); until(() => h().mt >= h().move!.cancel, 2); takeShape(h(), 'mount'); steps(13); expect(mounted()).toBe(true); key('maul'); steps(2); expect([h().mkey, mounted()]).toEqual(['maul', false]);
  });
});

describe('the two 龙技', () => {
  it('龙息: one roll of fire, 20 to 170 before him, and they burn', () => { const a = still(foe(60)), b = still(foe(160)), c = still(foe(230)), d = still(foe(-50)); key('dragonBreath'); until(() => h().mkey === 'dragonBreath', 0.5); until(() => h().mt > 0.28); expect(lost(a)).toBe(0); until(() => h().mt > 0.34); expect([a, b, c, d].map((m) => lost(m) > 0)).toEqual([true, true, false, false]); expect(has(a, 'burn')).toBe(true); expect(FIRE.hits![0].mult).toBe(3); });
  it('龙骑冲锋: 280 px over all of them, a blow each, a boss too; a 重击', () => {
    const a = still(foe(60)), b = still(foe(200)), s = still(foe(140, 'boss', 0, 'hawk')), x = h().x; go(s, 'wind'); s.mv = Object.entries(D.bosses.hawk.attacks).sort((p, q) => q[1].wind - p[1].wind)[0][0]; key('dragonRush'); until(() => h().mkey === 'dragonRush', 0.5); until(free, 2); expect(h().x - x).toBeGreaterThan(270); expect(h().x - x).toBeLessThan(320); expect(s.state).not.toBe('wind'); for (const m of [a, b, s]) expect(lost(m)).toBeGreaterThan(0); expect(RUSH.multi!.once).toBe(true);
    const one = lost(a); hall(); const q = still(foe(60)); h().cds = {} as Hero['cds']; key('dragonRush'); until(() => lost(q) > 0, 1); expect(lost(q)).toBe(one);
  });
  it('the cooldowns are the same five ways', () => { key('dragonRush'); until(() => h().mkey === 'dragonRush', 0.5); until(free, 2); const cd = h().cds.dragonRush!; expect(cd).toBeGreaterThan(1); setShape('ward'); steps(1); expect(h().cds.dragonRush).toBeCloseTo(cd - STEP, 3); });
});

describe('where he may be', () => {
  it('against either wall, in the arms of a boss: charge, bite, turn round, get off; never out of the room', () => {
    for (const side of [1, -1]) for (const k of ['dragonRush', 'atk', 'dragonBreath', 'back', 'jump']) { hall(); const b = foe(20, 'boss', 0, 'buck'); h().x = side > 0 ? ROOM.w - ROOM_EDGE - 2 : ROOM_EDGE + 2; h().face = side; b.x = h().x - 10 * side; inp.held.atk = k === 'atk'; key(k); for (let i = 0; i < 90; i++) { tick(STEP); expect(h().x).toBeGreaterThanOrEqual(ROOM_EDGE); expect(h().x).toBeLessThanOrEqual(ROOM.w - ROOM_EDGE); } inp.held.atk = false; until(free); }
  });
  it('a shut door stops the charge; into another room he comes on her back', () => {
    hall(); game.doorOpen = false; Object.assign(h(), { x: DOOR_STOP - 120, face: 1 }); key('dragonRush'); until(() => h().mkey === 'dragonRush', 1); until(free, 3); expect(h().x).toBeLessThanOrEqual(DOOR_STOP); expect(mounted()).toBe(true);
    hall(); key('dragonRush'); until(() => h().mt > 0.2, 1); enterRoom(0); until(free, 2); expect(mounted()).toBe(true); expect(statusOf(h())).toBe('armor'); expect(h().x).toBeLessThan(ROOM.w);
    resetRun(); expect(mounted()).toBe(false);
  });
  it('from her to each of the four and back, from the middle of a blow and at a wall: nothing thrown', () => {
    for (const id of SHAPES.filter((s) => s !== 'mount')) { hall(); still(foe(40)); h().x = ROOM.w - ROOM_EDGE; key('atk'); steps(20); takeShape(h(), id); expect(statusOf(h())).toBe(null); until(free); takeShape(h(), 'mount'); expect(statusOf(h())).toBe('armor'); until(free); expect(mounted()).toBe(true); }
  });
});

describe('learning it', () => {
  it('星塔\'s core: one more cell of 换形, in no slot of the bar', () => { expect(coreSkill(D.bosses.cyrus, 'dragon', 'knight')).toBe('mountForm'); setHeroSw({ learnAll: false }); save.cleared = 6; expect([canShape('mount'), shapesKnown().length]).toEqual([false, 4]); save.cleared = 7; expect([learned('mountForm'), canShape('mount'), shapesKnown().length]).toEqual([true, true, 5]); });
  it('what the boxes say: her cell, the two 龙技, what the fixed keys do up there; nothing of it once he is off', () => {
    const say = (ls: { text: string }[]): string => ls.map((l) => l.text).join('\n'), p = panelInfo('mount'), info = (k: string): string => say(skillInfo(k)!.lines); expect(p.name).toBe('骑乘（现在的样子）'); expect(p.lines.length).toBeLessThanOrEqual(15); /* twelve, what she is like, and the two small ones */
    for (const t of ['一轮 3 下，共 550%', '走路、奔跑快 40%。', '就踩一脚：120%', '骑着不能举盾、翻滚。', '龙息：一大口，300%', '龙突：龙骑冲锋，260%', '咬、龙骑冲锋算重击，能打断首领。']) expect(say(p.lines), t).toContain(t);
    expect(info('dragonBreath')).toContain('骑乘：一大口，300%'); expect(info('dragonRush')).toContain('骑乘：龙骑冲锋，260%'); expect(skillInfo('dragonRush')!.parts.map((q) => [q.part, q.mult, q.n])).toEqual([['踩', 2.6, 1]]); expect(info('shape')).toContain('现在会 5 种样子。');
    expect(info('guard')).toContain('骑着时不能举盾，先跳下来。'); const m = ownMoves()!; expect([m[0].startsWith('普攻是爪、尾、牙'), m[1].startsWith('跳起来落地'), m[2], m[3].startsWith('从火花背上跳下来')]).toEqual([true, true, '骑着时不能翻滚。', true]); for (const k of ['mountForm', 'shape', 'dragonBreath', 'dragonRush', 'guard']) expect(info(k), k).not.toMatch(/\{(?!普攻)/);
    expect(tryShape('mountForm')).toMatch(/^按住 .+ 再按 .+ 试试$/); expect(tryShape('mountForm')).not.toBe(tryShape('wingForm')); setShape('free'); expect(info('guard')).not.toContain('先跳下来'); expect(ownMoves()![2]).toContain('向前翻滚');
  });
  it('the bots: charge and breath from her back, no other skill there; a boss\'s hand up, and she is his shield', () => {
    foe(70); h().cds = {} as Hero['cds']; expect(shieldPick(h())).toBe('dragonRush'); h().cds.dragonRush = 5; expect(shieldPick(h())).toBe('dragonBreath'); h().cds.dragonBreath = 5; h().cds.shape = 2; expect(shieldPick(h())).toBe(null);
  });
});
