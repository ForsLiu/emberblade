// BACKLOG 261 (SPEC M9 魔法师技能总表, docs/CLASS.md 奇术师): 传送门 takes him and what flies from door to door, never into a wall, out of the room or through a locked way out, and
// turns what enemies shoot on their own; 逆转 takes him back three seconds, the HP too, in another room to where he came in; 时差 slows the enemy's clock and what it sends, and hurries his.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type SfxName } from '../../src/logic/state';
import { clearPosts, endDojo, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, startDojo, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { setBranch } from '../../src/logic/branch';
import { go, makeMon } from '../../src/logic/combat';
import { placeNew } from '../../src/logic/skillbar';
import { inp, press } from '../../src/logic/input';
import { plainDmg } from '../../src/logic/damage';
import { overrideRandom } from '../../src/logic/rng';
import { skillInfo } from '../../src/logic/skillInfo';
import { statusInfo } from '../../src/logic/statusInfo';
import { statusOf } from '../../src/logic/status';
import { runStats } from '../../src/logic/stats';
import { aiK, afflict } from '../../src/logic/afflict';
import { heroSpeeds } from '../../src/logic/pace';
import { fireOrb } from '../../src/logic/mobs5';
import { fireShot } from '../../src/logic/projectiles';
import { magePick } from '../../src/logic/mageBot';
import { mpCap } from '../../src/logic/bond';
import { pastsNow, pastsWait } from '../../src/logic/past';
import { DOOR_MAX, DOOR_MIN, doorOn, doorsAt, portalNow } from '../../src/logic/portal';
import { turning, turnTo } from '../../src/logic/turnBack';
import { driftClock, driftNow, driftOn } from '../../src/logic/drift';
import { coreSkill } from '../../src/logic/chapter';
import { SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import type { Mon } from '../../src/logic/types';

const S = DEFAULT_DATA.skills, P = S.portal.portal!, T = S.turnBack.turn!, D = S.drift.drift!, heard: SfxName[] = [], sfx0 = hooks.sfx;
const h = () => W.hero!, steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let n = 0; n < s * 60 && !f(); n++) tick(STEP); expect(f()).toBe(true); };
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function foe(x: number, y = 222, kind: Mon['kind'] = 'skeleton', bid = 'hawk'): Mon { const m = makeMon(kind, x, y, bid); m.inv = 0; m.hp = m.maxHp = 1e6; m.pdef = m.mdef = 0; m.foe = { act: false } as Mon['foe']; go(m, 'idle'); m.cd = 999; W.ents.push(m); return m; }
const cast = (k: string): void => { game.freeze = game.slow = 0; h().mp = mpCap(h()); h().cds[k] = 0; press(k); steps(1); expect(h().mkey).toBe(k); };
const lost = (m: Mon): number => m.maxHp - m.hp, dealt = (k: string): number => runStats().moves[k]?.dmg ?? 0;
const at = (x: number, y = 222, face = 1): void => { Object.assign(h(), { x, y, face, vx: 0, vy: 0 }); };
/** The two doors open, the hero free again. */
const doors = (x = 300, face = 1): [number, number] => { at(x, 222, face); cast('portal'); until(() => !!portalNow(), 0.5); until(free, 1); const [a, b] = portalNow()!.doors; return [a.x, b.x]; };
const walk = (x: number, y = 0, n = 1): void => { inp.pad = { x, y, run: false }; steps(n); inp.pad = null; };
beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); hooks.sfx = (n) => { heard.push(n); }; hooks.writeSave = () => {};
  startDojo('town', true); setClass('mage'); setHeroLv(30); save.branch = 'chrono'; setBranch('chrono'); setAttrs({ matk: 100, mp: 400, mpRegen: 0 }); clearPosts(); overrideRandom(() => 0.99); steps(2); at(300); heard.length = 0;
});
afterEach(() => { endDojo(); overrideRandom(null); hooks.sfx = sfx0; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('传送门', () => {
  it('one at his feet, one 170 in front, for 10 s; standing in it takes him nowhere, stepping out and back in does, and not at once again', () => {
    const [a, b] = doors(); expect([a, b]).toEqual([300, 300 + P.ahead]); steps(60); expect(h().x).toBe(300); walk(-1, 0, 20); expect(h().x).toBeLessThan(290); walk(1); while (h().x < 400) walk(1);
    expect(h().x).toBeGreaterThan(b - 1); expect(h().x).toBeLessThan(b + 12); expect(heard).toContain('portalPass'); const n = heard.length; steps(60); expect(h().x).toBeLessThan(b + 12); expect(heard.slice(n)).not.toContain('portalPass');
    walk(1, 0, 25); expect(h().x).toBeGreaterThan(b + 15); const x = h().x; for (let i = 0; i < 40 && h().x > a + 20; i++) walk(-1); expect(x).toBeGreaterThan(b); expect(Math.abs(h().x - a)).toBeLessThan(12); // and back
    until(() => !portalNow(), 10); expect(heard).toContain('portalShut'); walk(1, 0, 90); expect(h().x).toBeLessThan(b + 40);
  });
  it('a fast one runs into it as well; past it in another row he does not go', () => {
    const [a, b] = doors(); at(a - 60); steps(1); inp.pad = { x: 1, y: 0, run: true }; until(() => h().x > a + 60, 1); expect(h().x).toBeGreaterThanOrEqual(b); inp.pad = null; steps(30);
    at(a - 60, 222 + P.deep + 4); steps(1); inp.pad = { x: 1, y: 0, run: true }; steps(30); expect(h().x).toBeGreaterThan(a); expect(h().x).toBeLessThan(b);
  });
  it.each(['hurt', 'air', 'down'])('%s: he goes through none', (state) => { const [a] = doors(); at(a - 40); steps(40); Object.assign(h(), { state, st: 0, stun: 1, z: state === 'air' ? 20 : 0, vz: 0 }); h().x = a; steps(3); expect(h().state).toBe(state); expect(h().x).toBeLessThan(a + 20); });
  it.each(['gunner', 'construct', 'boss'] as const)('%s right at the door, or over it: what the line on the floor says, happens', (kind) => {
    game.god = true;
    for (let d = 0; d <= 30; d += 2) {
      W.ents = []; W.projs = []; const [a, b] = doors(), y = 222 + P.deep + 6, e = foe(b + d, 222, kind, 'cyrus'), t0 = game.stats.dmgTaken; e.cdir = e.face = -1; at(b - 60, y); steps(1); at(b - 60); steps(1); h().inv = 0; const taken = doorOn(e.x, e.x - 200, 222) === b;
      if (kind === 'gunner') fireShot(e, W.D.monsters.gunner.attacks.shot); else fireOrb(e, kind === 'boss' ? W.D.bosses.cyrus.attacks.orb : W.D.monsters.construct.attacks.orb);
      let back = false; for (let i = 0; i < 90; i++) { e.x = b + d; tick(STEP); back ||= W.projs.some((p) => p.k === 'back'); } expect(back, `${d}`).toBe(taken); expect(game.stats.dmgTaken > t0, `${d}`).toBe(!taken); expect(taken).toBe(d > 0); expect(a).toBeLessThan(b); until(free, 3); setBranch('chrono');
    }
    game.god = false;
  });
  it('never in a wall, out of the room or past its way out, whichever way he faces and wherever he stands; with no room in front, behind him', () => {
    for (let x = 14; x <= ROOM.w - 14; x += 6) for (const face of [1, -1]) { const [a, b] = doorsAt({ x, y: 222, face }, P); for (const q of [a, b]) { expect(q).toBeGreaterThanOrEqual(DOOR_MIN); expect(q).toBeLessThanOrEqual(DOOR_MAX); } expect(Math.abs(a - b)).toBeGreaterThanOrEqual(P.least); }
    expect(DOOR_MAX).toBeLessThan(ROOM.w - 62); expect(doorsAt({ x: 910, y: 222, face: 1 }, P)[1]).toBe(910 - P.ahead); expect(doorsAt({ x: 860, y: 222, face: 1 }, P)[1]).toBe(DOOR_MAX);
  });
  it('a locked way out stays shut, an open one is only walked through', () => {
    endDojo(); Object.assign(save, newSave('mage'), { started: true, lv: 30, cleared: 5 }); fixSave(); setAttrs({}); game.dungeon = 0; startDojo('town', true); setHeroLv(30); setBranch('chrono'); clearPosts(); steps(2);
    for (const open of [false, true]) { game.doorOpen = open; const [a, b] = doors(ROOM.w - 200); expect(b).toBe(DOOR_MAX); at(a - 30); steps(1); inp.pad = { x: 1, y: 0, run: false }; until(() => h().x >= b, 1); inp.pad = null; steps(20); expect(h().x).toBeLessThan(ROOM.w - 58); expect(game.room).toBe(0); expect(game.mode).toBe('play'); until(() => !portalNow(), 11); }
  });
  it('a new room, a fall, another branch: gone', () => { doors(); enterRoom(0); expect(portalNow()).toBeNull(); doors(); setBranch('element'); expect(portalNow()).toBeNull(); setBranch('chrono'); doors(); game.overT = 9; h().hp = 0; h().dead = true; steps(1); expect(portalNow()).toBeNull(); h().dead = false; });
  it('his 火球 and 冰锥 go in at one and on from the other, as far as they had left', () => {
    for (const k of ['fireball', 'icicle'] as const) { placeNew(k); W.projs = []; W.ents = []; const [a, b] = doors(); at(a - 60); steps(1); const m = foe(b + 60); cast(k); until(() => lost(m) > 0, 2); expect(W.ents.filter((e) => e !== m)).toHaveLength(0); until(() => !portalNow(), 11); }
  });
  it('a 飞弹 goes through when nobody is there to go after, and finds somebody on the other side; one after somebody nearer this way does not', () => {
    const [a, b] = doors(); at(a - 40); steps(1); const far = foe(b + 90); press('atk'); until(() => lost(far) > 0, 1.5); until(free, 1); far.remove = true; W.projs = []; steps(1); const mid = foe(a + 60); foe(b + 60); press('atk'); until(() => lost(mid) > 0, 1);
  });
  it('an enemy\'s light into the far door comes out as his: it strikes one of their own, not him, and not him who stands at a door', () => {
    const [a, b] = doors(), e = foe(b + 150, 222, 'construct'), hp = h().hp; at(a); e.face = e.cdir = -1; fireOrb(e, W.D.monsters.construct.attacks.orb); until(() => W.projs.some((p) => p.k === 'back'), 3); const q = W.projs.find((p) => p.k === 'back')!; expect(Math.abs(q.x - a)).toBeLessThan(10); expect(W.projs.some((p) => p.k === 'orb')).toBe(false);
    until(() => lost(e) > 0, 3); expect(lost(e)).toBe(plainDmg(P.back.hit.mult!, 'mag', 0)); expect(dealt('portal')).toBe(lost(e)); expect(h().hp).toBe(hp); steps(2); expect(W.projs).toHaveLength(0);
    e.remove = true; steps(1); const behind = foe(a - 90), src = foe(b + 120, 222, 'construct'); src.cdir = -1; fireOrb(src, W.D.monsters.construct.attacks.orb); until(() => lost(behind) > 0, 4); expect(lost(src)).toBe(0); expect(h().hp).toBe(hp); // on the way it went, if one of them is there
  });
  it.each([100, 150])('standing in the door at his feet he is not struck by one %i px off, wherever in it he stands', (d) => {
    for (const off of [-P.half, 0, P.half]) { W.ents = []; W.projs = []; const [a] = doors(), e = foe(a + d, 222, 'construct'), hp = h().hp; at(a + off); e.cdir = e.face = -1; fireOrb(e, W.D.monsters.construct.attacks.orb); steps(120); expect(h().hp, `${off}`).toBe(hp); expect(lost(e), `${off}`).toBeGreaterThan(0); until(free, 1); setBranch('chrono'); }
  });
  it('a bullet too; the line on the floor ends at the door; in another row it flies on', () => {
    const [a, b] = doors(), g = foe(b + 80, 222, 'gunner'), A = W.D.monsters.gunner.attacks.shot, hp = h().hp; at(b - 40); g.cdir = -1; expect(doorOn(g.x, g.x - 200, 222)).toBe(b); expect(doorOn(g.x, g.x - 200, 222 + P.deep)).toBeNull(); fireShot(g, A); until(() => W.projs.some((p) => p.k === 'back'), 1); steps(40); expect(h().hp).toBe(hp); expect(dealt('portal')).toBeGreaterThan(0);
    at(b - 40, 222 + P.deep + 2); g.y = h().y; fireShot(g, A); steps(40); expect(h().hp).toBeLessThan(hp); expect(a).toBeLessThan(b);
  });
  it.each(['skeleton', 'boss'] as const)('a %s walks past', (kind) => { const [a, b] = doors(), m = foe(a - 60, 222, kind); at(700); m.foe = undefined; m.cd = 99; let last = m.x; for (let i = 0; i < 400; i++) { tick(STEP); expect(Math.abs(m.x - last)).toBeLessThan(20); last = m.x; } expect(m.x).toBeGreaterThan(a + 10); expect(b).toBeGreaterThan(a); });
});

describe('逆转', () => {
  it('back the way he came to where he stood 3 s ago, facing as he did, nothing touching him; whoever he passes takes one blow', () => {
    steps(60); inp.pad = { x: 1, y: 0, run: false }; steps(120); inp.pad = null; steps(50); const x1 = h().x; expect(x1).toBeGreaterThan(420); const m = foe(380), off = foe(380, 222 + T.deep + 2), past = foe(x1 + 60); cast('turnBack'); steps(1); const xs: number[] = [];
    while (h().state === 'move' && h().mt < T.to) { expect(statusOf(h())).toBe('inv'); xs.push(h().x); tick(STEP); } expect(xs.every((x, i) => !i || x <= xs[i - 1] + 1e-6)).toBe(true); expect(h().x).toBeCloseTo(300, 0); expect(lost(m)).toBe(plainDmg(T.mult!, 'mag', 0)); expect([lost(off), lost(past)]).toEqual([0, 0]); expect(heard).toEqual(expect.arrayContaining(['turnBack', 'turned']));
  });
  it('what he lost in those 3 s comes back, no more: not what went before, and never past the full bar', () => {
    const max = h().maxHp; h().hp = max - 100; steps(200); h().hp -= 50; steps(100); h().hp -= 30; steps(30); cast('turnBack'); until(free, 1); expect(h().hp).toBe(max - 100); steps(200); h().hp = max; steps(2); h().hp = max - 40; steps(2); cast('turnBack'); until(free, 1); expect(h().hp).toBe(max);
    steps(10); cast('turnBack'); until(free, 1); expect(h().hp).toBe(max); expect(Number.isFinite(h().x)).toBe(true);
  });
  it('every 旧我 still waiting does his part now', () => {
    const m = foe(330); for (const k of ['gust', 'slit']) { cast(k); until(free, 1.5); } steps(12); const n = pastsNow().filter((q) => q.fire > game.atime).length; expect(n).toBe(2); m.x = 340; m.z = 0; const was = dealt('旧我'); cast('turnBack'); until(() => dealt('旧我') > was, 0.5); expect(pastsWait()).toHaveLength(0); steps(40); expect(runStats().branch.echoes).toBe(2);
  });
  it('less than 3 s in this room: to where he came in, the HP lost before the door all the same', () => {
    steps(10); h().hp = h().maxHp - 60; steps(5); enterRoom(0); const x0 = h().x, y0 = h().y; steps(5); inp.pad = { x: 1, y: 0, run: false }; steps(60); inp.pad = null; expect(h().x).toBeGreaterThan(x0 + 40); cast('turnBack'); until(free, 1); expect([h().x, h().y]).toEqual([x0, y0]); expect(h().hp).toBe(h().maxHp);
  });
  it('into a new room in the middle of it: he stays where he came in; struck down in the middle: nothing', () => {
    steps(30); inp.pad = { x: 1, y: 0, run: false }; steps(60); inp.pad = null; cast('turnBack'); steps(9); enterRoom(0); const x = h().x; steps(40); expect(h().x).toBe(x); expect(free()).toBe(true);
    steps(60); cast('turnBack'); steps(8); game.overT = 9; h().hp = 0; h().dead = true; h().state = 'dead'; steps(5); expect(turnTo()).toBeNull(); expect(turning(h())).toBeNull(); h().dead = false; h().hp = 1; h().state = 'idle'; steps(2); expect(turnTo()!.hp).toBe(1);
  });
  it('another branch has nothing to go back to', () => { steps(60); expect(turnTo()).not.toBeNull(); setBranch('element'); steps(2); expect(turnTo()).toBeNull(); });
  it('a star core waiting to fly in waits until he is there', () => {
    steps(60); h().hp -= 50; inp.pad = { x: 1, y: 0, run: false }; steps(60); inp.pad = null; cast('turnBack'); steps(8); game.absorb = { key: 'drift', t: 0, on: false, x0: 500, y0: 222, z0: 4 } as unknown as typeof game.absorb; steps(5); expect(game.absorb!.on).toBe(false); until(() => !!game.absorb?.on, 1); expect(h().hp).toBe(h().maxHp); expect(h().x).toBeLessThan(302); const x = h().x; until(() => !game.absorb, 5); expect(h().x).toBe(x); expect(turning(h())).toBeNull();
  });
  it('through a 传送门 and back: nobody between the doors is struck', () => { const [a, b] = doors(); walk(-1, 0, 12); const m = foe((a + b) / 2); while (h().x < b - 5) walk(1); steps(5); cast('turnBack'); until(free, 1); expect(h().x).toBeLessThan(a + 5); expect(lost(m)).toBe(0); });
});

describe('时差', () => {
  const circle = (): void => { cast('drift'); until(() => !!driftNow(), 0.5); };
  it('90 px round for 8 s; a small one and an elite at half their pace, a boss at 0.8, one outside at its own; struck, it reels as ever', () => {
    circle(); const m = foe(350), e = foe(330, 222, 'golem'), b = foe(260, 222, 'boss'), out = foe(300 + D.r + 5), deep = foe(300, 222 + D.r * D.yScale + 2); expect([m, e, b, out, deep].map(aiK)).toEqual([D.foe, D.foe, D.boss, 1, 1]); go(m, 'hurt'); expect(aiK(m)).toBe(1); go(m, 'idle'); afflict(m, 'slow', 'icicle'); expect(aiK(m)).toBeLessThan(D.foe); expect(aiK(m)).toBeGreaterThan(0);
    until(() => !driftNow(), 8.1); expect(driftClock(b)).toBe(1); expect(heard).toContain('driftEnd');
  });
  it('a wind-up takes twice as long, never less', () => { const wind = (): number => { const m = foe(330); m.foe = undefined; m.cd = 0; go(m, 'wind'); let n = 0; while (m.state === 'wind' && n < 600) { m.x = 330; h().x = 300; tick(STEP); n++; } m.remove = true; steps(1); return n; }; const one = wind(); circle(); until(free, 1); game.god = true; const two = wind(); game.god = false; expect(two).toBeGreaterThan(one * 1.9); expect(two).toBeLessThan(one * 2.1); });
  it('what they send through it goes at 0.4 of its speed', () => { circle(); until(free, 1); const e = foe(520, 222, 'construct'); e.cdir = -1; fireOrb(e, W.D.monsters.construct.attacks.orb); const o = W.projs.find((p) => p.k === 'orb')!; h().y = 250; at(300, 250); const go1 = (): number => { const x = o.x; tick(STEP); return x - o.x; }; const v = go1(); expect(v).toBeGreaterThan(2); while (o.x > 300 + D.r - 5) tick(STEP); expect(go1() / v).toBeCloseTo(D.shot, 2); });
  it('standing in it his cooldowns run twice as fast and he casts 40% faster; stepped out of it, neither', () => {
    circle(); until(free, 1); h().cds.gust = 5; steps(60); expect(h().cds.gust).toBeCloseTo(3, 1); const q = heroSpeeds('gust').cspd; expect(statusInfo({ id: 'drift' })!.lines[0].text).toBe('还剩 7 秒：冷却快 2 倍，旧我 1 秒到。'); at(300 + D.r + 10); steps(1); expect(driftOn()).toBeNull(); expect(q - heroSpeeds('gust').cspd).toBeCloseTo(D.cast); expect(statusInfo({ id: 'drift' })).toBeNull(); h().cds.gust = 5; steps(60); expect(h().cds.gust).toBeCloseTo(4, 1);
  });
  it('a 旧我 left in it comes after 1 s, every blow of 扫光 in its order; one left before waits his 2 s', () => {
    cast('gust'); until(() => pastsNow().length > 0, 0.5); expect(pastsNow()[0].wait).toBe(2); until(free, 1); circle(); until(free, 1); cast('ray'); until(() => pastsNow().length === 2, 0.5); const q = pastsNow()[1]; expect(q.wait).toBe(1); expect(q.fire - q.born).toBeCloseTo(1); at(700); until(free, 2); expect(q.deeds.every((d, i, l) => !i || d.at >= l[i - 1].at)).toBe(true); expect(pastsWait().every((w) => w.left <= w.of)).toBe(true);
  });
  it('a new room, a fall, another branch: gone', () => { circle(); until(free, 1); enterRoom(0); expect(driftNow()).toBeNull(); circle(); until(free, 1); setBranch('summon'); expect(driftNow()).toBeNull(); setBranch('chrono'); circle(); game.overT = 9; h().hp = 0; h().dead = true; steps(1); expect(driftNow()).toBeNull(); h().dead = false; });
});

describe('what is said, learned and stored', () => {
  const t = (k: string): string[] => skillInfo(k as never, 'chrono')!.lines.map((l) => l.text);
  it('the words of docs/STORY.md with the numbers of the fight', () => {
    expect(t('portal')).toEqual(expect.arrayContaining(['脚下一扇，前面一扇，留 10 秒。', '走进一扇，从另一扇出来。', '飞弹、火球、冰锥也能穿过去。', '敌人的光弹、子弹进了门，打他们自己人。'])); expect(t('portal').some((l) => l.startsWith('门：200%'))).toBe(true);
    expect(t('turnBack')).toEqual(expect.arrayContaining(['回到 3 秒前站的地方。', '这 3 秒掉的血，也回来。', '回去的路上无敌。', '没放的旧我，马上放出来。'])); expect(t('drift')).toEqual(expect.arrayContaining(['脚下铺开一圈，留 8 秒。', '里面的敌人和子弹慢一半，首领慢一点。', '你在里面，冷却快 2 倍。', '旧我 1 秒就到。']));
    for (const k of ['portal', 'turnBack', 'drift']) expect(t(k).join('')).not.toMatch(/[{}]|NaN|undefined/); expect(t('gust').some((l) => l.includes('旧我再放一遍'))).toBe(true); expect(t('portal').some((l) => l.includes('旧我再放一遍'))).toBe(false);
  });
  it('the three star cores of chapter two', () => { expect((['reynard', 'cyrus', 'victor'] as const).map((b) => coreSkill(W.D.bosses[b], 'chrono', 'mage'))).toEqual(['portal', 'turnBack', 'drift']); });
  it('the bot: 时差 with two about it, 逆转 with a third of the HP gone, 传送门 for what is on its way', () => {
    foe(340); foe(380); for (const k in h().cds) h().cds[k] = 99; const yes = (k: string): void => { h().mp = mpCap(h()); h().cds[k] = 0; }; yes('drift'); expect(magePick(h())).toBe('drift'); h().cds.drift = 99; steps(30); yes('turnBack'); expect(magePick(h())).toBeNull(); h().hp = h().maxHp * 0.6; steps(1); expect(magePick(h())).toBe('turnBack'); h().cds.turnBack = 99;
    yes('portal'); expect(magePick(h())).toBeNull(); const e = foe(540, 222, 'construct'); e.cdir = -1; fireOrb(e, W.D.monsters.construct.attacks.orb); expect(magePick(h())).toBe('portal');
  });
  it('version 30 goes up unchanged but for its number', () => { const r = { v: 30, slots: [{ cls: 'mage', branch: 'chrono' }], rev: 3 }; expect(upgrade(r, 30)).toEqual({ ...r, v: SAVE_VERSION }); });
});
