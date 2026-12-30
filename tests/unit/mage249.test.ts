// BACKLOG 249 (SPEC M9 7., 验收“六个基础技能”): 引星 comes down where the most are and breaks a boss's wind-up; 扫光 walks up and down the room and never
// turns; 引力井 draws mobs, half as much an elite, never a boss, never into a wall; 空间切割 splits late, not if the hero was struck first.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, ROOM_EDGE, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { crowdSpot, drawnIn, FLARE } from '../../src/logic/arcane';
import { setCrystal } from '../../src/logic/crystal';
import { addPost, clearPosts, endDojo, selPost, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { inp, press } from '../../src/logic/input';
import { fromLine, pitTicks, skillInfo } from '../../src/logic/skillInfo';
import { overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { bossDown } from '../../src/logic/absorb';
import { levelSkills } from '../../src/logic/learn';
import { magePick } from '../../src/logic/mageBot';
import type { Mon, PitProj, Proj } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): number => { let n = 0; for (; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); return n * STEP; };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state), out = (k: Proj['k']): Proj | undefined => W.projs.find((p) => p.k === k && !p.dead);
/** An enemy that only stands there, `dx` px ahead, with HP to spare. */
function foe(dx: number, dy = 0, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, h().x + dx * h().face, h().y + dy, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { h().mp = h().maxMp; h().cds[k] = 0; press(k); steps(1); expect(h().mkey).toBe(k); };
const uses = (k: string): number => runStats().moves[k]?.dmg ?? 0;
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(20); setAttrs({ matk: 100 }); clearPosts(); overrideRandom(() => 0.5); steps(2); Object.assign(h(), { x: 400, y: 222, face: 1 }); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('where a throw comes down', () => {
  const R = S.starcall.star!, at = (): { x: number; y: number; n: number } => crowdSpot(h(), R, R.r, R.r * R.yScale);
  it('nobody in front: its plain spot on the hero\'s row; behind, or too far off: as nobody', () => {
    expect(at()).toMatchObject({ x: 550, y: 222, n: 0 }); foe(-60); foe(330); expect(at()).toMatchObject({ x: 550, n: 0 }); h().face = -1; h().x = 100; W.ents = []; expect(at().x).toBeGreaterThanOrEqual(ROOM_EDGE); // off the wall
  });
  it('where the most are, half-way between two if that takes in both; as many in two places: the nearer; an elite before mobs', () => {
    foe(64); foe(225, 10); foe(238, -5); expect(at().n).toBe(2); expect(at().x).toBeGreaterThan(570); W.ents = []; foe(70); foe(160); expect(at()).toMatchObject({ x: 515, n: 2 }); // 90 px apart
    W.ents = []; foe(70); foe(230); expect(at().x).toBe(470); W.ents = []; foe(70); foe(230, 0, 'golem'); expect(at().x).toBe(630);
  });
  it('never nearer than `near`, still over whoever stands closer; never past the far wall', () => { foe(30); expect(at()).toMatchObject({ x: 440, n: 1 }); W.ents = []; h().x = ROOM.w - 80; foe(60); expect(at().x).toBeLessThanOrEqual(ROOM.w - ROOM_EDGE); });
});

describe('引星', () => {
  it('called, 0.5 s after the press it is down: up they go, those within its ring only; it does not follow whoever leaves', () => {
    const a = foe(120), b = foe(150, 10), c = foe(290, 0); cast('starcall'); const t = until(() => a.hp < a.maxHp, 1) + STEP; until(() => a.z > 0, 0.3); expect(t).toBeGreaterThan(0.46); expect(t).toBeLessThan(0.54); expect(b.z).toBeGreaterThan(0); expect(c.flash).toBe(0); expect(heard).toContain('starfall'); expect(heard).toContain('starhit');
    W.ents = []; until(free); steps(60); const e = foe(120); cast('starcall'); until(() => !!out('star')); e.x += 140; until(() => !out('star')); steps(2); expect(e.hp).toBe(e.maxHp);
  });
  it('strikes once as it comes down; the light it leaves does nothing and is gone after FLARE s', () => { W.ents = []; until(free); steps(60); const e = foe(120); cast('starcall'); until(() => !!(out('star') as { down?: boolean } | undefined)?.down, 1); const hp = e.hp; expect(hp).toBeLessThan(e.maxHp); const t = until(() => !out('star'), 1); expect(t).toBeGreaterThan(FLARE - STEP); expect(t).toBeLessThan(FLARE + 0.1); /* the hit-stop is in it */ expect(e.hp).toBe(hp); });
  it('walking on meanwhile, slowly, without turning', () => { inp.pad = { x: -1, y: 0, run: false }; h().face = 1; steps(1); inp.pad = null; h().face = 1; cast('starcall'); inp.pad = { x: -1, y: 0, run: false }; steps(4); expect(h().face).toBe(1); expect(h().vx).toBeLessThan(0); expect(Math.abs(h().vx)).toBeLessThanOrEqual(70); });
  it('a 重击: it breaks a boss\'s wind-up as it lands', () => { const b = foe(120, 0, 'boss'); b.foe = { act: true } as Mon['foe']; cast('starcall'); until(() => (out('star')?.t ?? 0) > 0.2); go(b, 'wind'); b.mv = 'sweep'; b.brkCd = 0; until(() => !out('star')); steps(1); expect(b.state).toBe('interrupted'); });
});

describe('扫光', () => {
  /** Blows that landed on `e` in one 扫光, and how long it took. */
  function ray(e: Mon): { n: number; time: number } { let n = 0, hp = e.hp; cast('ray'); let s = 1; for (; h().mkey === 'ray' && s < 200; s++) { steps(1); game.freeze = 0; if (e.hp < hp) { n++; hp = e.hp; } } return { n, time: s * STEP }; }
  it.each([0, 0.3, 0.75, 1.6])('ten blows on whoever stays in it, at +%f cast speed too, the whole of it that much shorter', (cspd) => {
    setAttrs({ matk: 100, cspd }); steps(2); const r = ray(foe(150)); expect(r.n).toBe(10); expect(Math.abs(r.time - S.ray.dur / (1 + cspd))).toBeLessThan(0.06);
  });
  it('a full 水晶 hurries only what comes before the light', () => { const plain = ray(foe(150)).time; W.ents = []; steps(60); setCrystal(3); const r = ray(foe(150)); expect(r.n).toBe(10); expect(plain - r.time).toBeCloseTo(S.ray.multi!.from / 2, 1); });
  it('up and down the room while it shines, not before, not along it, never turned; it takes them row by row', () => {
    h().y = 200; const near = foe(100, 0), far = foe(150, 40); cast('ray'); const x = h().x; inp.pad = { x: -1, y: 1, run: false }; steps(3); expect(h().y).toBe(200); until(() => h().mt > 0.5); expect(far.hp).toBe(far.maxHp); expect(near.hp).toBeLessThan(near.maxHp); const v = h().vy; expect(v).toBeCloseTo(60, 6);
    until(() => h().mt > 1.05); expect(far.hp).toBeLessThan(far.maxHp); expect([h().face, Math.round(h().x - x)]).toEqual([1, 0]); expect(heard.filter((n) => n === 'ray')).toHaveLength(10); expect(heard).not.toContain('swing');
  });
  it('does not turn whoever stands in it white (playtest 249): the weak spot stays to be seen', () => { const b = foe(120, 0, 'boss'); cast('ray'); let most = 0; while (h().mkey === 'ray') { steps(1); most = Math.max(most, b.flash); } expect(b.hp).toBeLessThan(b.maxHp); expect(most).toBeLessThan(0.06); });
  it('霸体 all the way: a blow hurts and does not stop it', () => { cast('ray'); until(() => h().mt > 0.4); expect(statusOf(h())).toBe('armor'); const hp = h().hp, e = makeMon('skeleton', 0, 0); e.atk = 40; expect(hitTarget(e, h(), { mult: 1, knock: 50, stun: 0.4 }, 500)).toBe(true); expect(h().hp).toBeLessThan(hp); expect(h().mkey).toBe('ray'); });
});

describe('引力井', () => {
  const pit = (): PitProj => out('pit') as PitProj;
  it('draws them to one spot from all sides, a small blow four times, then shuts: up they go; whoever is outside is left', () => {
    const a = foe(90, -12), b = foe(180, 12), c = foe(240), d = foe(300); cast('gravity'); until(() => !!pit()); const p = pit(); expect(p.x).toBeGreaterThan(480); until(() => p.t > 1.3, 2); const off = (m: Mon): number => Math.hypot(m.x - p.x, m.y - p.y);
    for (const m of [a, b, c]) { expect(off(m)).toBeLessThan(16); expect(m.hp).toBeLessThan(m.maxHp); } expect(d.x).toBe(700); expect(d.hp).toBe(d.maxHp); expect(p.n).toBe(pitTicks(S.gravity.pit!)); expect(p.n).toBe(4);
    until(() => a.z > 0 && b.z > 0, 0.4); expect(heard).toContain('pitShut'); expect(out('pit')).toBeUndefined();
  });
  it('an elite half as fast, a boss not at all, nor pushed off by the small blows', () => {
    const far = (kind: Mon['kind']): number => { W.ents = []; W.projs = []; until(free); steps(60); foe(110); foe(120); foe(130); const m = foe(185, 0, kind), x = m.x; cast('gravity'); until(() => !!pit()); until(() => pit().t > 0.3); return x - m.x; };
    const mob = far('skeleton'), elite = far('golem'), boss = far('boss'); expect(mob).toBeGreaterThan(38); expect(elite).toBeGreaterThan(15); expect(elite).toBeLessThan(mob * 0.62); expect(Math.abs(boss)).toBeLessThan(2); // (the step back of a flinch)
  });
  it('is the drawing\'s too: who is drawn is stretched, in the heap no more', () => { const a = foe(90), b = foe(200); cast('gravity'); until(() => !!pit()); steps(2); expect(drawnIn(a)).toBe(1); until(() => pit().t > 1.3, 2); expect(drawnIn(b)).toBe(0); });
  it('one that is 无敌, getting up, is not drawn', () => { const a = foe(90), b = foe(180); b.inv = 9; cast('gravity'); until(() => !!pit()); until(() => pit().t > 0.6); expect(b.x).toBe(580); expect(b.hp).toBe(b.maxHp); expect(a.x).not.toBe(490); });
  it('by the wall nobody ends up in it', () => { h().x = ROOM.w - 90; const m = foe(60), n = foe(70, 10); m.x = ROOM.w - ROOM_EDGE; n.x = ROOM.w - 40; cast('gravity'); for (let i = 0; i < 130; i++) { steps(1); for (const e of [m, n]) { expect(e.x).toBeLessThanOrEqual(ROOM.w - ROOM_EDGE); expect(e.y).toBeGreaterThanOrEqual(ROOM.top); expect(e.y).toBeLessThanOrEqual(ROOM.bot); } } expect(m.hp).toBeLessThan(m.maxHp); });
});

describe('空间切割', () => {
  it('drawn at once, it splits half a beat later on the whole line together; at his feet and off the row are left', () => {
    const a = foe(70), b = foe(240), near = foe(-14), row = foe(120, 30); cast('slit'); until(() => !!out('slit')); expect(a.hp).toBe(a.maxHp); const t = until(() => a.hp < a.maxHp, 1); expect(t).toBeGreaterThan(0.24); expect(t).toBeLessThan(0.36); expect(b.hp).toBeLessThan(b.maxHp); for (const m of [near, row]) expect(m.hp).toBe(m.maxHp);
    expect(uses('slit')).toBeGreaterThan(0); until(() => !out('slit'));
  });
  it('it stays where it was drawn: the hero may be off already, by an evade too', () => { const a = foe(200); cast('slit'); until(() => h().mt >= S.slit.cancel); press('roll'); until(() => h().mkey === 'roll', 0.2); until(() => a.hp < a.maxHp, 0.4); });
  it('struck before it splits, it never does; struck after, it has', () => {
    const e = makeMon('skeleton', 0, 0); e.atk = 5; const a = foe(100); cast('slit'); until(() => !!out('slit')); hitTarget(e, h(), { mult: 1, knock: 10, stun: 0.2 }, 420); expect(h().state).toBe('hurt'); steps(40); expect(a.hp).toBe(a.maxHp); expect(out('slit')).toBeUndefined();
    until(free); cast('slit'); until(() => a.hp < a.maxHp, 1); hitTarget(e, h(), { mult: 1, knock: 10, stun: 0.2 }, 420); expect(a.hp).toBeLessThan(a.maxHp);
  });
});

describe('learned, said, played', () => {
  it('from 老霍克, 巴克 and 鲍尔, and at Lv9; each gone from the first clear on', () => {
    endDojo(); Object.assign(save, newSave('mage'), { started: true, lv: 17 }); fixSave(); expect(levelSkills(9)).toEqual(['gravity']);
    for (const [d, bid, k] of [[0, 'hawk', 'starcall'], [1, 'buck', 'ray'], [4, 'baul', 'slit']] as const) { game.absorb = null; save.cleared = d; game.dungeon = d; const b = makeMon('boss', 500, 222, bid); bossDown(b); expect(game.absorb, k).toMatchObject({ key: k }); expect(fromLine(S[k])).toContain(W.D.dungeons[d].name); }
    game.absorb = null;
  });
  it('of no branch yet the head says whose basic skill it is; one of the branch says the branch alone, and one of chapter two its own (BACKLOG 306b)', () => {
    const head = (k: string, b?: 'element'): string => skillInfo(k, b)!.lines[0].text; expect(save.branch).toBe(null); for (const [k, t] of [['fireball', '元素师的基础技能 · 元素 · 魔法'], ['icicle', '元素师的基础技能 · 元素 · 魔法'], ['iceWolf', '召唤师的基础技能 · 精灵 · 魔法'], ['iceWall', '元素师 · 元素 · 魔法'], ['ray', '通用 · 法术 · 魔法']]) expect(head(k)).toBe(t);
    expect(head('fireball', 'element')).toBe('元素师 · 元素 · 魔法'); save.branch = 'element'; expect(head('fireball')).toBe('元素师 · 元素 · 魔法'); expect(head('gravity')).toBe('奇术师 · 时空 · 魔法'); save.branch = null;
  });
  it('the info: school, parts and lines as docs/STORY.md writes them, the numbers those of the fight', () => {
    const of = (k: string): { head: string; parts: [string, number, number][]; text: string[] } => { const i = skillInfo(k)!; return { head: i.lines[0].text, parts: i.parts.map((p) => [p.part, p.mult, p.n]), text: i.lines.map((l) => l.text) }; };
    expect(of('starcall')).toMatchObject({ head: '通用 · 法术 · 魔法', parts: [['星屑', 2.3, 1]], text: expect.arrayContaining(['前面有敌人，就砸在人最多的地方。']) });
    expect(of('ray')).toMatchObject({ head: '通用 · 法术 · 魔法', parts: [['光', 0.42, 10]] }); expect(of('ray').text.some((t) => /^照着的时候，能用.+挪。$/.test(t) && !t.includes('{'))).toBe(true);
    expect(of('gravity')).toMatchObject({ head: '奇术师的基础技能 · 时空 · 魔法', parts: [['井', 0.22, 4], ['塌掉', 1.3, 1]], text: expect.arrayContaining(['精英只吸一半，首领吸不动。', '塌掉时再炸一下。']) });
    expect(of('slit')).toMatchObject({ head: '奇术师的基础技能 · 时空 · 魔法', parts: [['切割', 4, 1]], text: expect.arrayContaining(['线上的敌人一起挨。']) });
    for (const k of ['starcall', 'ray', 'gravity', 'slit']) { W.ents = []; W.projs = []; until(free); steps(60); foe(110); const was = uses(k); overrideRandom(() => 0.99); cast(k); steps(150); expect(uses(k) - was, k).toBe(skillInfo(k)!.parts.reduce((a, p) => a + p.dmg * p.n, 0)); }
  });
  it('the bots: the well for a crowd, the star for one or a boss, the line along the row, 扫光 for want of anything else', () => {
    const no = (...ks: string[]): void => { for (const k of ks) h().cds[k] = 9; }; h().mp = 999; no('fireball', 'icicle', 'salamander', 'iceWolf') /* BACKLOG 250's come first or in between: mage250 */; expect(magePick(h())).toBeNull(); foe(90); foe(130); expect(magePick(h())).toBe('gravity'); no('gravity'); expect(magePick(h())).toBe('starcall'); no('starcall'); expect(magePick(h())).toBe('slit'); no('slit'); expect(magePick(h())).toBe('ray');
    W.ents = []; h().cds.starcall = h().cds.gravity = 0; foe(120, 0, 'boss'); expect(magePick(h())).toBe('starcall'); addPost({ size: 'mob' }); expect(selPost()).not.toBeNull();
  });
});
