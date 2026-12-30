// BACKLOG 250 (SPEC M9 7., 验收“六个基础技能”, docs/CLASS.md 精灵的规矩): 火球 goes off on the first it meets and breaks a wind-up; 冰锥 go through a
// row and slow it; a 精灵 strikes on the hero's word only, whom the hero is fighting, from the far side; its small blows undo nothing the hero did.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { slowLayers } from '../../src/logic/afflict';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fromLine, skillInfo } from '../../src/logic/skillInfo';
import { overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { bossDown } from '../../src/logic/absorb';
import { levelSkills } from '../../src/logic/learn';
import { magePick } from '../../src/logic/mageBot';
import { spiritsOut } from '../../src/logic/spirits';
import { SCORCH } from '../../src/logic/element';
import type { BallProj, DartProj, Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, NEW = ['fireball', 'icicle', 'salamander', 'iceWolf'], heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): number => { let n = 0; for (; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); return n * STEP; };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
const ball = (): BallProj | undefined => W.projs.find((p): p is BallProj => p.k === 'ball' && p.out === null && !p.dead), darts = (): DartProj[] => W.projs.filter((p): p is DartProj => p.k === 'dart' && !p.dead);
/** An enemy that only stands there, `dx` px ahead, with HP to spare. */
function foe(dx: number, dy = 0, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, h().x + dx * h().face, h().y + dy, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { h().mp = h().maxMp; h().cds[k] = 0; press(k); steps(1); expect(h().mkey).toBe(k); };
const call = (k: string): void => { const n = spiritsOut().length; cast(k); until(() => spiritsOut().length > n, 1); until(free, 1); };
const dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0;
/** The hero's own hand strikes `m`, wherever the hero stands. */
const poke = (m: Mon, spec = { mult: 0.01, stun: 0.1, knock: 0, stop: 0 }): void => { h().cast++; hitTarget(h(), m, spec, h().x, 'atk1'); };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.5); steps(2); Object.assign(h(), { x: 400, y: 222, face: 1 }); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('火球', () => {
  it('slow along the row, it goes off on the first it meets: that one and whoever is close by, burning, thrown on; whoever is farther is left', () => {
    const a = foe(120), b = foe(150, 10), c = foe(240), off = foe(80, 30); cast('fireball'); until(() => !!ball()); const x = ball()!.x; steps(6); expect(ball()!.x - x).toBeCloseTo(26, 5); expect(a.hp).toBe(a.maxHp);
    until(() => a.hp < a.maxHp, 1); expect(b.hp).toBeLessThan(b.maxHp); for (const m of [a, b]) expect(m.fx?.burn).toBeTruthy(); for (const m of [c, off]) expect(m.hp).toBe(m.maxHp); const x0 = a.x; steps(12); expect(a.x).toBeGreaterThan(x0 + 5); expect(heard).toContain('fireball'); expect(heard).toContain('boom');
  });
  it('nobody in its way: it goes off at the end of it, once; the floor is scorched a while, and hurts nobody', () => {
    cast('fireball'); until(() => !!ball()); const x0 = h().x; let last = 0; until(() => { const p = ball(); if (p) last = p.x; return !p; }, 2); expect(last - x0).toBeGreaterThan(290); expect(last - x0).toBeLessThan(325);
    const p = W.projs.find((q) => q.k === 'ball')!, m = makeMon('skeleton', p.x, p.y); m.inv = 0; m.hp = m.maxHp = 1e6; go(m, 'idle'); m.cd = 999; m.foe = { act: false } as Mon['foe']; W.ents.push(m); steps(30); expect(m.hp).toBe(m.maxHp); steps(Math.ceil(SCORCH * 60)); expect(W.projs).toHaveLength(0);
  });
  it('a 重击: it breaks a boss\'s wind-up', () => { const b = foe(130, 0, 'boss'); b.foe = { act: true } as Mon['foe']; cast('fireball'); until(() => !!ball()); steps(4); go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; until(() => b.hp < b.maxHp, 1); expect(b.state).toBe('interrupted'); });
});

describe('冰锥', () => {
  it('three: whoever is right in front takes all three, a row farther off each the middle one, with a layer of 减速 for each', () => {
    const a = foe(20), b = foe(120), c = foe(200), side = foe(180, 38), out = foe(290); cast('icicle'); until(() => darts().length === 3); expect(darts().map((p) => Math.sign(p.vy))).toEqual([-1, 0, 1]); until(() => !darts().length, 1);
    expect([a, b, c, side, out].map(slowLayers)).toEqual([3, 1, 1, 1, 0]); expect(out.hp).toBe(out.maxHp); expect(b.maxHp - b.hp).toBe(c.maxHp - c.hp); expect((a.maxHp - a.hp) / (b.maxHp - b.hp)).toBeCloseTo(3, 5); expect(heard).toContain('icicle');
  });
  it('five layers freeze a mob, never a boss', () => { const a = foe(20), b = foe(24, 0, 'boss'); for (let i = 0; i < 2; i++) { cast('icicle'); until(() => !!darts().length); until(() => !darts().length, 1); until(free); } expect(a.fx?.freeze).toBeTruthy(); expect(b.fx?.freeze).toBeFalsy(); });
});

describe('精灵', () => {
  it('called up it keeps by the hero, walks along, and strikes nobody while the hero does not, however near', () => {
    const m = foe(60); call('salamander'); call('iceWolf'); expect(spiritsOut().map((q) => q.M.kind)).toEqual(['salamander', 'wolf']); steps(120); expect(m.hp).toBe(m.maxHp); for (const q of spiritsOut()) { expect(q.target).toBeNull(); expect(Math.abs(q.x - h().x)).toBeLessThan(80); }
    inp.pad = { x: -1, y: 0, run: true }; steps(80); inp.pad = null; steps(60); for (const q of spiritsOut()) expect(Math.abs(q.x - h().x)).toBeLessThan(80); expect(heard).toEqual(expect.arrayContaining(['lizard', 'wolf'])); expect(heard).not.toContain('spit');
  });
  it('the hero strikes: they are at that one, not the nearer one, from its far side; two seconds without a blow and they are back', () => {
    const near = foe(50, 0), m = foe(150); call('salamander'); call('iceWolf'); steps(30); poke(m); const hp = m.hp; steps(110); expect(m.hp).toBeLessThan(hp); expect(near.hp).toBe(near.maxHp); for (const q of spiritsOut()) expect(q.x).toBeGreaterThan(m.x);
    const s = dealt('salamander'), w = dealt('iceWolf'); expect(s).toBeGreaterThan(0); expect(w).toBeGreaterThan(0); steps(40); const now = m.hp; m.fx = {}; steps(110); expect(m.hp).toBe(now); expect(spiritsOut().every((q) => q.target === null)).toBe(true);
  });
  it('their own blows are not the hero\'s: they do not keep each other going, nor pick whom to fight', () => {
    const m = foe(100); call('iceWolf'); call('iceWolf'); poke(m); steps(200); const hp = m.hp; steps(200); expect(m.hp).toBe(hp);
    const o = foe(60, 20); poke(o); steps(30); for (const q of spiritsOut()) expect(q.target).toBe(o); // the hero turned to another: so do they
  });
  it('the hero goes round: they change sides too', () => { const m = foe(100); call('salamander'); poke(m); steps(80); expect(spiritsOut()[0].x).toBeGreaterThan(m.x); h().x = m.x + 90; h().face = -1; for (let i = 0; i < 3; i++) { poke(m); steps(50); } expect(spiritsOut()[0].x).toBeLessThan(m.x); });
  it('a 火蜥蜴\'s fire burns, all in it; a 冰狼 comes from afar, a layer of 减速 with each bite, only on the one', () => {
    const m = foe(120), by = foe(118, 4); call('salamander'); poke(m); until(() => dealt('salamander') > 0, 3); expect(m.fx?.burn).toBeTruthy(); expect(by.fx?.burn).toBeTruthy(); W.ents = [];
    game.atime += 5; const n = foe(150), o = foe(160, 3); W.ents = [n, o]; steps(60); call('iceWolf'); poke(n); const t = until(() => dealt('iceWolf') > 0, 3); expect(t).toBeLessThan(1.6); expect([slowLayers(n), slowLayers(o)]).toEqual([1, 0]); expect(heard).toContain('bite');
  });
  it('no faster than each one\'s own time, however many are out', () => {
    const m = foe(90); call('salamander'); let n = 0, hp = 0; const t0 = 6; poke(m); until(() => dealt('salamander') > 0, 3); hp = dealt('salamander'); for (let i = 0; i < t0 * 60; i++) { if (i % 60 === 0) poke(m); m.fx = {}; steps(1); const d = runStats().moves.salamander.dmg; if (d > hp) { n++; hp = d; } }
    expect(n).toBeGreaterThanOrEqual(3); expect(n).toBeLessThanOrEqual(Math.floor(t0 / S.salamander.spirit!.every)); 
  });
  it('small blows take nothing back: one going up goes on up, a stagger is no shorter; a boss is not pushed about', () => {
    const m = foe(60); call('iceWolf'); const q = spiritsOut()[0]; poke(m); q.act = null; q.next = 0; q.x = m.x + 16; q.y = m.y; until(() => !!q.act && q.act.t > 0.1, 0.5);
    Object.assign(m, { state: 'air', z: 5, vz: 260, juggle: 1 }); const hp = m.hp; let v = m.vz, at = 0; for (let i = 0; i < 20 && m.hp === hp; i++) { v = m.vz; at = m.z; steps(1); } expect(m.hp).toBeLessThan(hp); expect(at).toBeGreaterThan(0); expect(v).toBeGreaterThan(150); expect(m.vz).toBeGreaterThan(v - 30); expect(m.vz).toBeLessThanOrEqual(v); // bitten on the way up: gravity's step alone
    const a = foe(100); a.state = 'hurt'; a.stun = 0.9; q.act = null; q.next = 0; q.x = a.x + 30; q.y = a.y; poke(a, { mult: 0.01, stun: 0.9, knock: 0, stop: 0 }); const was = dealt('iceWolf'); until(() => dealt('iceWolf') > was, 0.8); expect(a.state).toBe('hurt'); expect(a.stun).toBeGreaterThan(0.2);
    const b = foe(140, 0, 'boss'); poke(b); b.kb = 0; const x = b.x; let most = 0; for (let i = 0; i < 100; i++) { steps(1); most = Math.max(most, Math.abs(b.kb)); } expect(b.hp).toBeLessThan(b.maxHp); expect(most).toBe(0); expect(Math.abs(b.x - x)).toBeLessThan(6);
  });
  it('their seconds up, gone; any number at once; none of them takes 魔力 for staying', () => {
    const mp = h().maxMp; for (let i = 0; i < 10; i++) { call(i % 2 ? 'iceWolf' : 'salamander'); spiritsOut().forEach((q) => { q.left = 12; }); } expect(spiritsOut()).toHaveLength(10); expect(h().maxMp).toBe(mp);
    expect([S.salamander.spirit!.life, S.iceWolf.spirit!.life]).toEqual([9, 12]); steps(12 * 60 - 60); expect(spiritsOut()).toHaveLength(10); steps(62); expect(spiritsOut()).toHaveLength(0);
  });
  it('they come along into the next room and forget whom they fought; not into a new run; the hero fallen, they stop', () => {
    endDojo(); Object.assign(save, newSave('mage'), { started: true, lv: 20, cleared: 5 }); fixSave(); setAttrs({}); game.dungeon = 0; startDojo('town', true); setHeroLv(20); clearPosts(); steps(2); const m = foe(80); call('salamander'); poke(m); steps(20); expect(spiritsOut()[0].target).toBe(m);
    const left = spiritsOut()[0].left; h().dead = true; steps(1); expect(spiritsOut()[0].target).toBeNull(); h().dead = false; game.dojo = null; enterRoom(1); expect(spiritsOut()).toHaveLength(1); const q = spiritsOut()[0]; expect(q.target).toBeNull(); expect(q.left).toBeCloseTo(left, 1); expect(Math.abs(q.x - h().x)).toBeLessThan(60); expect(q.x).toBeGreaterThanOrEqual(20);
    startDojo('town', true); expect(spiritsOut()).toHaveLength(0);
  });
  it('ten of them round one enemy: every one gets its blow in, the last come too', () => {
    const m = foe(120, 0, 'boss'); for (let i = 0; i < 10; i++) { call(i < 8 ? 'salamander' : 'iceWolf'); spiritsOut().forEach((q) => { q.left = 60; }); } const did = new Set<object>(); for (let i = 0; i < 300; i++) { if (i % 60 === 0) poke(m); steps(1); for (const q of spiritsOut()) if (q.act?.done) did.add(q); } expect(did.size).toBe(10);
  });
  it.each([14, 18, 24, 34])('one %i px off either wall: they stay in the room and go on striking, not once only', (off) => {
    for (const side of [1, -1]) {
      W.ents = []; const m = foe(60); m.x = side > 0 ? ROOM.w - off : off; h().x = m.x - side * 60; h().face = side; spiritsOut().forEach((q) => { q.left = 0; }); steps(2); call('salamander'); call('iceWolf'); const n = new Map<string, number>(), was = new Set<object>();
      for (let i = 0; i < 480; i++) { if (i % 60 === 0) poke(m); m.x = side > 0 ? ROOM.w - off : off; steps(1); for (const q of spiritsOut()) { if (q.act?.done && !was.has(q.act)) { was.add(q.act); n.set(q.M.kind, (n.get(q.M.kind) ?? 0) + 1); } expect(q.x).toBeGreaterThanOrEqual(20); expect(q.x).toBeLessThanOrEqual(ROOM.w - 20); expect(q.y).toBeGreaterThanOrEqual(ROOM.top); expect(q.y).toBeLessThanOrEqual(ROOM.bot); } }
      expect(n.get('salamander'), `side ${side}`).toBeGreaterThanOrEqual(5); expect(n.get('wolf'), `side ${side}`).toBeGreaterThanOrEqual(4);
    }
  });
  it('one that is 无敌 is not struck at', () => { const m = foe(80); call('salamander'); poke(m); m.inv = 9; steps(100); expect(statusOf(m)).toBe('inv'); expect(dealt('salamander')).toBe(0); });
});

describe('learned, said, played', () => {
  it('at Lv3 and Lv6, from 哈罗德 and 大工头', () => {
    endDojo(); Object.assign(save, newSave('mage'), { started: true, lv: 17 }); fixSave(); expect([levelSkills(3), levelSkills(6)]).toEqual([['fireball'], ['salamander']]);
    for (const [d, bid, k] of [[2, 'harold', 'icicle'], [3, 'foreman', 'iceWolf']] as const) { game.absorb = null; save.cleared = d; game.dungeon = d; bossDown(makeMon('boss', 500, 222, bid)); expect(game.absorb, k).toMatchObject({ key: k }); expect(fromLine(S[k])).toContain(W.D.dungeons[d].name); }
    game.absorb = null;
  });
  it('the info: school, parts and lines as docs/STORY.md writes them, the numbers those of the fight', () => {
    const of = (k: string): { head: string; parts: [string, number, number][]; text: string[] } => { const i = skillInfo(k)!; return { head: i.lines[0].text, parts: i.parts.map((p) => [p.part, p.mult, p.n]), text: i.lines.map((l) => l.text) }; }, has = (k: string, ...t: (string | RegExp)[]): void => { for (const x of t) expect(of(k).text.some((l) => (typeof x === 'string' ? l === x : x.test(l))), `${k}: ${x}`).toBe(true); };
    expect(of('fireball')).toMatchObject({ head: '元素师的基础技能 · 元素 · 魔法', parts: [['火球', 1.7, 1]] }); has('fireball', /^灼烧：每跳 \d+，跳 \d+ 次$/);
    expect(of('icicle')).toMatchObject({ head: '元素师的基础技能 · 元素 · 魔法', parts: [['冰锥', 0.85, 3]] }); has('icicle', '每中一根，叠一层减速。', /^每层减速/); expect(of('icicle').text.some((t) => t.includes('阵里'))).toBe(false);
    expect(of('salamander')).toMatchObject({ head: '召唤师的基础技能 · 精灵 · 魔法', parts: [['喷火', 0.2, 1]] }); has('salamander', '你不动手，它不动手。', '留 9 秒。', /^灼烧：/);
    expect(of('iceWolf')).toMatchObject({ head: '召唤师的基础技能 · 精灵 · 魔法', parts: [['扑咬', 0.5, 1]] }); has('iceWolf', '你不动手，它不动手。', '扑中叠一层减速。', '留 12 秒。');
    // the first blow of each, as the info says; the burn's ticks too
    overrideRandom(() => 0.99); const one = (k: string): number => skillInfo(k)!.parts[0].dmg; const m = foe(110);
    cast('fireball'); until(() => m.hp < m.maxHp, 2); expect(m.maxHp - m.hp).toBe(one('fireball')); m.fx = {}; until(free); let hp = m.hp; cast('icicle'); until(() => m.hp < hp, 1); expect(hp - m.hp).toBe(one('icicle')); steps(60); m.fx = {};
    for (const k of ['salamander', 'iceWolf']) { const d = dealt(k); call(k); poke(m); until(() => dealt(k) > d, 3); expect(dealt(k) - d, k).toBe(one(k)); }
  });
  it('the bots: a 精灵 first, 冰锥 for several in the row, 火球 for one', () => {
    const no = (...ks: string[]): void => { for (const k of ks) h().cds[k] = 9; }; h().mp = 999; expect(magePick(h())).toBeNull(); foe(90); no('gravity', 'starcall', 'slit', 'gust'); expect(magePick(h())).toBe('salamander'); no('salamander'); expect(magePick(h())).toBe('iceWolf'); no('iceWolf'); expect(magePick(h())).toBe('fireball'); foe(140); expect(magePick(h())).toBe('icicle'); no('icicle', 'fireball'); expect(magePick(h())).toBe('ray'); expect(NEW.every((k) => !!S[k].bot)).toBe(true);
  });
});
