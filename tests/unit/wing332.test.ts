// BACKLOG 332 (SPEC M11 9., 验收·龙骑士): 火花 his wings, by real presses. 上挑 takes both up and gives what the shield has taken; the three cuts in the air, how long they hold him there; one more jump; the shield up there; 俯冲 and
// 空中冲刺 from the floor and off it; bosses, walls, the top of the picture, another room, struck out of the air; what teaches it; what the boxes say.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, STEP, type MonKind } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { has } from '../../src/logic/afflict';
import { ownMoves, setBranch, skillSpec } from '../../src/logic/branch';
import { giftNow, giftStore } from '../../src/logic/gift';
import { guardNow } from '../../src/logic/guard';
import { heroMoves } from '../../src/logic/heroClass';
import { tryShape } from '../../src/logic/shapeInfo';
import { canShape, setShape, shapesKnown, takeShape } from '../../src/logic/shapes';
import { shieldPick } from '../../src/logic/shieldBot';
import { dropSkill, inBar, tidyLayout } from '../../src/logic/skillbar';
import { newSkill, trialPost } from '../../src/logic/learn';
import { learned } from '../../src/logic/absorb';
import { coreSkill } from '../../src/logic/chapter';
import { skillInfo } from '../../src/logic/skillInfo';
import { panelInfo } from '../../src/logic/optionInfo';
import { statusOf } from '../../src/logic/status';
import { aloft, wingMarks } from '../../src/logic/wings';
import type { Hero, Mon } from '../../src/logic/types';

const D = DEFAULT_DATA, K = D.moves.knight.wing, AIR = D.branches.dragon.core!.shapes!.wing.air, DIVE = D.skills.dragonBreath.forms!.wing!, DASH = D.skills.dragonRush.forms!.wing!, HP = 1e7, KEYS = ['shape', 'dragonBreath', 'dragonRush', 'guard', 'bash'];
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); }, secs = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!, lost = (m: Mon): number => HP - m.hp, free = (): boolean => ['idle', 'walk', 'run'].includes(h().state) && h().z <= 0, key = (k: string): void => press(k as never);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('knight'); setHeroLv(20); setBranch('dragon'); setAttrs({ patk: 1000 }); setHeroSw({ learnAll: true });
  save.bar = [...KEYS, ...Array(14 - KEYS.length).fill(null)] as typeof save.bar; for (const e of posts()) e.remove = true; steps(1); Object.assign(h(), { x: 300, inv: 0, maxHp: 1e6, hp: 1e6, maxMp: 1e4, mp: 1e4 }); setShape('wing'); W.nums = [];
}
function foe(dx: number, kind: MonKind = 'golem', dy = 0, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y + dy, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: HP, maxHp: HP, hit: 1e9, pdef: 0 }); m.foe = { act: false } as Mon['foe']; W.ents.push(m); return m; }
const still = (m: Mon): Mon => { m.km = 0; return m; };
/** Off the floor, on the way up, `z` px or more. */
const jump = (z = 24): void => { key('jump'); until(() => h().z >= z, 1); };
const struck = (mult = 1, from = 40): boolean => hitTarget({ team: 1, atk: 1000, lv: 20, hit: 1e9 }, h(), { mult, knock: 40, stun: 0.3 }, h().x + from * h().face);
/** One press of 普攻 and the cut it makes, to its blow. */
const cut = (): void => { const c = h().cast; key('atk'); until(() => h().cast > c && h().hitDone.has(0), 1); };

beforeEach(() => { hall(); overrideRandom(() => 0.99); });
afterEach(() => { endDojo(); overrideRandom(null); setBranch(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('上挑 and the three cuts', () => {
  it('the first two and 冲锋 stay his own; the third is 上挑, the blow in the air 空斩; every other shape has none of it', () => {
    expect((['atk1', 'atk2', 'atk3', 'dash', 'air'] as const).map((k) => heroMoves()[k].name)).toEqual(['直劈', '反削', '上挑', '冲锋', '空斩']); for (const q of ['free', 'ward', 'drill'] as const) { setShape(q); expect(heroMoves().air.name).toBe('坠盾'); jump(); expect(aloft(h())).toBe(null); until(free); }
  });
  it('普攻 held: whoever it strikes goes up, he after them, and three cuts up there; the last strikes them down', () => {
    const m = foe(30, 'skeleton'), seen: string[] = []; inp.held.atk = true; key('atk'); let top = 0, c = -1, down = 0;
    for (let i = 0; i < 180 && !(seen.length >= 6 && h().z <= 0); i++) { tick(STEP); if (h().cast !== c && h().move) { c = h().cast; seen.push(h().move!.name); } top = Math.max(top, h().z); if (h().mkey === 'atk3' && h().hitDone.has(0)) expect(m.z + 1).toBeGreaterThan(0); down = Math.min(down, m.vz); }
    inp.held.atk = false; expect(seen.slice(0, 6)).toEqual(['直劈', '反削', '上挑', '空斩', '空斩', '空斩']); expect(top).toBeGreaterThan(38); expect(down).toBeLessThan(-300);
  });
  it('上挑 gives what the shield has taken, and is a 重击: it breaks a boss\'s blow, the boss stays down there', () => {
    const b = foe(40, 'boss', 0, 'hawk'); b.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; giftStore(3, true); inp.held.atk = true; key('atk'); until(() => h().mkey === 'atk3'); go(b, 'wind'); until(() => b.state === 'interrupted', 1); inp.held.atk = false; expect(giftNow()!.v).toBe(0); expect(b.z).toBe(0); until(() => h().z > 20, 1);
  });
  it('a cut that strikes holds him where he is for 0.3 s, one that misses does not; 1.5 s in all till he lands', () => {
    const m = still(foe(30, 'boss', 0, 'hawk')); jump(); cut(); const z = h().z; until(() => !aloft(h())!.hangs, 1); expect(aloft(h())!.hung).toBeCloseTo(AIR.hang, 6); expect(Math.abs(h().z - z)).toBeLessThan(0.5); steps(6); expect(z - h().z).toBeGreaterThan(1); expect(lost(m)).toBeGreaterThan(0); until(free);
    m.x = h().x + 300; jump(); cut(); const z1 = h().z; steps(6); expect(Math.abs(h().z - z1)).toBeGreaterThan(1); until(free);
    m.x = h().x + 34; jump(40); let hung = 0; h().cds.dragonRush = 0; for (let i = 0; i < 360 && h().z > 0; i++) { h().cds.dragonRush = 0; key((aloft(h())?.cuts ?? 0) >= 3 ? 'dragonRush' : 'atk'); m.x = h().x + 34 * h().face; tick(STEP); hung = Math.max(hung, aloft(h())?.hung ?? 0); } expect(hung).toBeLessThanOrEqual(AIR.most + 1e-6); expect(hung).toBeGreaterThan(1.2);
  });
  it('three, and no fourth till he lands; on the floor again all is as before', () => { still(foe(30, 'boss', 0, 'hawk')); jump(); for (let i = 0; i < 3; i++) cut(); const c = h().cast; until(() => h().state === 'jump', 1); key('atk'); steps(4); expect(h().cast).toBe(c); until(free); h().x = 300; jump(); cut(); expect(aloft(h())!.cuts).toBe(1); });
  it('their box is before him, from a little under his feet to over his head; to whoever is far below he comes down', () => { const low = still(foe(30, 'skeleton')); jump(45); h().z = 90; h().vz = 0; cut(); expect(lost(low)).toBeGreaterThan(0); expect(h().z).toBeLessThanOrEqual(low.h + AIR.low + 1); expect(K.air.hits![0].box).toEqual([0, 54, 16, -30, 40]); });
});

describe('up there', () => {
  it('one more jump, one till he lands; never out of the picture', () => {
    jump(50); const v = (): number => h().vz; until(() => v() < 0, 1); key('jump'); steps(1); expect(v()).toBeGreaterThan(200); until(() => v() < -50, 1); key('jump'); steps(2); expect(v()).toBeLessThan(0); until(free);
    let top = 0; const m = still(foe(30, 'boss', 0, 'hawk')); inp.held.atk = true; key('atk'); for (let i = 0; i < 400; i++) { if (h().z > 0 && !aloft(h())?.again && h().vz < 20) key('jump'); m.x = h().x + 30; tick(STEP); top = Math.max(top, h().z); } inp.held.atk = false; expect(top).toBeGreaterThan(70); expect(top).toBeLessThan(ROOM.top - 60);
    for (const q of ['free', 'drill'] as const) { until(free); setShape(q); jump(50); until(() => v() < -20, 1); key('jump'); steps(2); expect(v()).toBeLessThan(0); until(free); }
  });
  it('the shield held up there: he stays, 完美 for its first moments, no step to any side; 0.6 s, and he falls, its cooldown begun', () => {
    jump(40); inp.held.guard = true; key('guard'); until(() => h().state === 'guard', 0.2); const z = h().z, x = h().x; inp.pad = { x: 1, y: 0, run: false }; expect(guardNow(h()).perfect).toBe(true); expect(struck()).toBe(false); expect(h().hp).toBe(1e6); expect(giftNow()!.v).toBe(1); expect(h().state).toBe('jump'); until(free);
    inp.pad = null; inp.held.guard = false; h().cds.guard = 0; jump(40); inp.held.guard = true; key('guard'); until(() => h().state === 'guard', 0.2); const z1 = h().z, x1 = h().x; inp.pad = { x: 1, y: 0, run: false }; let t = 0; while (h().state === 'guard') { tick(STEP); t += STEP; if (h().state === 'guard') expect(Math.abs(h().z - z1)).toBeLessThan(0.5); } expect(t).toBeCloseTo(AIR.guard, 1); expect(h().cds.guard).toBeGreaterThan(0.5); expect(Math.abs(h().x - x1)).toBeLessThan(3); expect(x).toBe(300); expect(z).toBeGreaterThan(20); inp.held.guard = false; inp.pad = null; until(free);
    h().cds.guard = 0; jump(40); inp.held.guard = true; key('guard'); until(() => h().state === 'guard', 0.2); secs(0.3); const hp = h().hp; struck(); expect(h().hp).toBeLessThan(hp); expect(h().state).toBe('guard'); inp.held.guard = false; until(free); // held off: still up
    for (const q of ['ward', 'drill'] as const) { setShape(q); h().cds.guard = 0; jump(40); key('guard'); steps(3); expect(h().state).toBe('jump'); until(free); }
  });
  it('from behind it, in the air: a cut, and back down; a 后跳 waits for the floor', () => { const m = still(foe(30)); jump(30); inp.held.guard = true; key('guard'); until(() => h().state === 'guard', 0.2); steps(14); inp.held.guard = false; key('atk'); until(() => h().mkey === 'air', 0.3); until(() => lost(m) > 0, 0.5); until(free); h().cds.guard = 0; jump(30); inp.held.guard = true; key('guard'); until(() => h().state === 'guard', 0.2); key('back'); steps(3); expect(h().mkey).not.toBe('back'); inp.held.guard = false; until(free); });
  it('a boss\'s blow along the floor strikes him standing there, and passes under him when he has jumped twice; into another room up there: down in that one', () => {
    for (const up of [false, true]) { hall(); const b = foe(60, 'boss', 0, 'foreman'); b.foe = undefined as unknown as Mon['foe']; b.face = -1; b.mv = 'stamp'; go(b, 'wind'); const wind = D.bosses.foreman.attacks.stamp.wind; secs(wind - 0.5); if (up) { key('jump'); until(() => h().z > 45, 1); key('jump'); } const seen = h().hp; until(() => b.state === 'act', 2); until(() => b.state !== 'act', 2); if (up) { expect(h().hp).toBe(seen); expect(h().z).toBeGreaterThan(30); } else expect(h().hp).toBeLessThan(seen); }
    hall(); jump(40); cut(); enterRoom(0); until(free, 2); expect([h().z, aloft(h())]).toEqual([0, null]); jump(40); expect(aloft(h())!.again).toBe(false);
  });
  it('struck up there he comes down as anybody does', () => {
    jump(40); cut(); struck(); expect(h().state).toBe('air'); until(() => h().state === 'down', 2); until(free); expect(aloft(h())).toBe(null);
  });
  it('another skill waits for the floor', () => { jump(30); key('bash'); steps(3); expect(h().mkey).toBe(null); until(free); });
});

describe('俯冲', () => {
  const dive = (): void => { h().cds.dragonBreath = 0; key('dragonBreath'); until(() => h().mkey === 'dragonBreath', 0.3); };
  it('from the floor: up, 150 px aslant down; on the way once, where he lands once more, a 重击 that burns; 霸体 from the top to the floor', () => {
    const b = still(foe(165)), x = h().x; dive(); let top = 0; while (h().mt < 0.15) { tick(STEP); top = Math.max(top, h().z); expect(statusOf(h())).toBe(null); } expect(top).toBeGreaterThan(50); until(() => h().mt > 0.2, 1); expect(statusOf(h())).toBe('armor'); until(() => h().z <= 0, 1); expect(h().x - x).toBeCloseTo(150, -1); expect(has(b, 'burn')).toBe(true); steps(2); expect(statusOf(h())).toBe(null); until(free); expect(DIVE.armor).toEqual([DIVE.swoop!.from, DIVE.swoop!.to]);
  });
  it('off the floor: at once, from where he is', () => { jump(50); const x = h().x, t0 = game.atime; dive(); until(() => h().z <= 0, 1); expect(game.atime - t0).toBeLessThan(0.3); expect(h().x - x).toBeGreaterThan(140); until(free); });
  it('a boss: through it, its blow broken if he lands by it; he is not stuck after', () => { const b = foe(120, 'boss', 0, 'hawk'); b.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; go(b, 'wind'); dive(); until(() => b.state === 'interrupted', 1); until(free); const x = h().x; inp.pad = { x: 1, y: 0, run: false }; secs(0.5); inp.pad = null; expect(h().x - x).toBeGreaterThan(20); });
  it('against either wall and the shut door; into another room in the middle of it', () => {
    for (const [at, f] of [[20, -1], [DOOR_STOP - 10, 1]] as const) { hall(); game.doorOpen = false; Object.assign(h(), { x: at, face: f }); dive(); until(free, 2); expect(h().x).toBeGreaterThanOrEqual(14); expect(h().x).toBeLessThanOrEqual(DOOR_STOP); }
    hall(); dive(); until(() => h().mt > 0.22, 1); enterRoom(0); const x = h().x; until(free, 2); expect(h().x).toBeGreaterThanOrEqual(x - 1); expect(h().x - x).toBeLessThan(150); expect(h().z).toBe(0);
  });
});

describe('空中冲刺', () => {
  const dash = (): void => { h().cds.dragonRush = 0; key('dragonRush'); until(() => h().mkey === 'dragonRush', 0.3); };
  it('160 px level through everybody, each once, a 重击; from the floor he is off it', () => { const ms = [40, 90, 140].map((d) => still(foe(d))), x = h().x; dash(); let top = 0; until(() => { top = Math.max(top, h().z); return h().mt > 0.27; }, 1); expect(h().x - x).toBeGreaterThan(145); expect(h().x - x).toBeLessThan(180); expect(top).toBeCloseTo(DASH.glide!.high, 0); const one = ms.map(lost); expect(Math.min(...one)).toBeGreaterThan(0); until(free); expect(ms.map(lost)).toEqual(one); expect(h().x - x).toBeLessThan(210); });
  it('up there he keeps his height, and has his three cuts again, no more time to hang', () => { still(foe(30, 'boss', 0, 'hawk')); jump(50); for (let i = 0; i < 3; i++) cut(); until(() => h().mt >= h().move!.cancel || h().state === 'jump', 1); h().z = Math.max(h().z, 40); const z = h().z; dash(); steps(6); expect(Math.abs(h().z - z)).toBeLessThan(8); expect(aloft(h())!.cuts).toBe(0); key('atk'); until(() => h().mkey === 'air', 0.5); });
  it('through the open door in the middle of it: on in the next room, nothing thrown', () => {
    endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, lv: 24, cleared: 7, branch: 'dragon' }); save.bar = [...KEYS, ...Array(14 - KEYS.length).fill(null)] as typeof save.bar; fixSave(); resetRun(); game.dungeon = 5; setShape('wing');
    for (const k of ['dragonRush', 'dragonBreath'] as const) { const room = game.room; Object.assign(game, { cleared: true, doorOpen: true }); W.ents = []; Object.assign(h(), { x: ROOM.w - 62 - 60, face: 1, mp: 1e3 }); h().cds[k] = 0; key(k); until(() => game.room > room, 1); expect(h().mkey).toBe(k); until(free, 2); expect(h().x).toBeLessThan(300); expect(h().z).toBe(0); }
  });
  it('breaks a boss\'s blow, and goes through it', () => { const b = foe(70, 'boss', 0, 'hawk'); b.mv = Object.entries(D.bosses.hawk.attacks).sort((x, y) => y[1].wind - x[1].wind)[0][0]; go(b, 'wind'); dash(); until(() => b.state === 'interrupted', 1); until(free); expect(h().x).toBeGreaterThan(b.x); });
});

describe('where it comes from', () => {
  it('雷纳德\'s star core, Lv20; then 换形 has one cell more; it is never on the bar', () => {
    expect(coreSkill(D.bosses.reynard, 'dragon', 'knight')).toBe('wingForm'); setHeroSw({ learnAll: false }); save.cleared = 5; expect([canShape('wing'), shapesKnown().length]).toEqual([false, 3]); save.cleared = 6; expect([learned('wingForm'), canShape('wing'), shapesKnown().length]).toEqual([true, true, 4]); setHeroLv(19); expect(canShape('wing')).toBe(false); setHeroLv(20);
    expect(tidyLayout()).not.toContain('wingForm'); expect(dropSkill('wingForm', -1, 3)).toBe(false); save.bar![13] = 'wingForm'; fixSave(); expect(inBar('wingForm')).toBe(false);
  });
  it('learned in a run: the card, a post to try it on, and the first time she is his wings goes slowly; then no more', () => {
    hall(); save.cleared = 6; const dojo = game.dojo; game.dojo = null; hooks.writeSave = () => {}; setShape('free'); save.fresh = []; const bar = [...save.bar!]; newSkill('wingForm', 'core'); expect([save.fresh, game.card?.key, game.card?.full, save.bar]).toEqual([['wingForm'], 'wingForm', false, bar]);
    fixSave(); expect(save.fresh).toEqual(['wingForm']); /* read again: still to be tried */ let posts_ = 0; trialPost((x, y) => { posts_++; return makeMon('dummy', x, y); }); expect(posts_).toBe(1); takeShape(h(), 'wing'); expect([save.fresh, game.trialSlow]).toEqual([[], 'shape']); game.dojo = dojo; game.card = null; game.trialSlow = null;
  });
  it('the words: the panel, 龙息, 龙突, 换形, itself; every number in its place', () => {
    const say = (ls: { text: string }[]): string => ls.map((l) => l.text).join('\n'), p = panelInfo('wing'), all = [say(p.lines), ...['shape', 'wingForm', 'dragonBreath', 'dragonRush', 'guard'].map((k) => say(skillInfo(k)!.lines))]; expect(all[2]).toContain('按住 ↑ 再按'); expect(tryShape('wingForm')).toMatch(/^按住 ↑ 再按 . 试试$/); expect(ownMoves()!.slice(0, 2).join()).toMatch(/第三下上挑.*空中能再跳一次/); expect(all[5]).toContain('空中按住就停住，最长 0.6 秒。'); save.bar![save.bar!.indexOf('shape')] = null; expect([tryShape('wingForm'), say(skillInfo('wingForm')!.lines).includes('先把换形放回技能栏')]).toEqual(['先把换形放回技能栏', true]); expect(p.name).toBe('翼形（现在的样子）'); for (const t of all) expect(t).not.toMatch(/[{}]|undefined|NaN/);
    for (const t of ['俯冲', '空中冲刺', '180%', '140%', '240%', '灼烧']) expect(all[0]).toContain(t); expect(all[3]).toContain('翼形：俯冲'); expect(all[4]).toContain('翼形：空中冲刺'); expect(skillInfo('dragonBreath')!.armor).toEqual(DIVE.armor); expect(skillSpec('dragonRush')!.aloft).toBe(true);
  });
  it('the bots: his wings by turns with the other two, both 龙技 spent and no boss about', () => { const m = foe(40); for (const k of KEYS) h().cds[k] = 0; setShape('drill'); secs(3.2); Object.assign(h().cds, { dragonBreath: 6.5, dragonRush: 8.5, shape: 0, bash: 5 }); h().x = m.x - 40; expect(shieldPick(h())).toBe('shape'); });
});

describe('what the playtest found', () => {
  it.each(['slime', 'wolf', 'beetle', 'skeleton', 'golem'] as const)('a cut reaches %s on the floor from a jump, early or late in it, and from a second one', (kind) => {
    for (const wait of [5, 10, 18]) for (const twice of [false, true]) { hall(); const m = still(foe(30, kind)); key('jump'); until(() => h().z > 0, 0.2); steps(wait); if (twice) { until(() => h().vz < 0, 1); key('jump'); steps(wait); } cut(); expect(lost(m), `${wait} ${twice}`).toBeGreaterThan(0); }
  });
  it('nobody under him, or up there with him: he keeps his height as he cuts', () => { jump(50); h().vz = 0; const z = h().z; cut(); expect(z - h().z).toBeLessThan(12); });
  it.each([0, 20, 50, 80, 120, 165])('俯冲 at somebody %i px off: on the way and where it lands, both; nobody: 150 px', (dx) => {
    const m = still(foe(dx)), x = h().x; key('dragonBreath'); until(() => h().mkey === 'dragonBreath', 0.3); until(free, 2); expect(h().x - x).toBeLessThanOrEqual(151); const one = lost(m); hall(); const q = still(foe(30)); until(free); cut2(q); expect(one / lost(q)).toBeGreaterThan(dx > 150 ? 2 : 3);
  });
  it.each([20, 40])('the training post a new shape is tried on, %i px off: a cut after a second jump, 俯冲 before it', (dx) => {
    const post = (): Mon => { const m = makeMon('dummy', h().x + dx, h().y); W.ents.push(m); return m; }, hits = (): number => W.nums.filter((n) => n.kind === 'dmg').length; post(); key('jump'); until(() => h().vz < 0, 1); key('jump'); steps(8); W.nums = []; cut(); expect(hits()).toBeGreaterThan(0);
    hall(); post(); const x = h().x; W.nums = []; key('dragonBreath'); until(() => h().mkey === 'dragonBreath', 0.3); until(() => h().z <= 0 && h().mt > 0.2, 1); expect(h().x - x).toBeLessThan(60); expect(wingMarks().filter((m) => m.kind === 'dive').length).toBe(1); expect(hits()).toBeGreaterThan(0);
  });
  it('俯冲 from the air leaves one tail of fire', () => { jump(50); key('dragonBreath'); until(() => h().mkey === 'dragonBreath', 0.3); until(() => h().z <= 0, 1); expect(wingMarks().filter((m) => m.kind === 'dive').length).toBe(1); });
  /** What a multiplier of 1 takes: 直劈's 0.95. */
  const cut2 = (_m: Mon): void => { key('atk'); until(() => h().mkey === 'atk1', 0.5); until(free, 2); };
});
