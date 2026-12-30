// BACKLOG 284 (SPEC M10 总表, 验收·六个基础技能): 甩刀, 乱刺, 影步, 锁链钩 by real presses: whom they strike, what they leave in them, whose back he comes out at, who is hauled to whom.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DOOR_STOP, ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { endDojo, posts, setAttrs, setClass, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press, type Action } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { behind, stares } from '../../src/logic/back';
import { beltNow, stickIn, stuckIn } from '../../src/logic/knives';
import { hookNow, slipped } from '../../src/logic/shade';
import { runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { setBot } from '../../src/logic/bot';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const K = DEFAULT_DATA.skills, N = DEFAULT_DATA.moves.assassin.belt.n, BACK = DEFAULT_DATA.moves.assassin.belt.back, SLIP = K.slipBehind.slip!, HOOK = K.hookChain.hook!;
const run = (s: number): void => { for (let i = 0; i < Math.round(s / STEP); i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!;
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function hall(): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass('assassin'); setHeroLv(20); game.freeSkills = true; setHeroSw({ learnAll: true });
  for (const e of posts()) e.remove = true; run(STEP); Object.assign(h(), { x: 400, y: 236, face: 1 });
}
function foe(kind: MonKind, dx: number, bid?: string): Mon { const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7, face: dx > 0 ? -1 : 1, foe: { act: false } }); W.ents.push(m); return m; }
/** Presses it and waits till it has begun. */
function cast(k: string): void { const c = h().cast; press(k as Action); until(() => h().cast > c && h().mkey === k); }
const lost = (m: Mon): number => 1e7 - m.hp;

beforeEach(() => { hall(); overrideRandom(() => 0.5); });
afterEach(() => { endDojo(); overrideRandom(null); setBot(false); game.freeSkills = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('甩刀', () => {
  it('everyone in front takes one blow and two knives, none off the belt; whoever stands right at him or off the row, nothing', () => {
    const on = [foe('skeleton', 60), foe('skeleton', 180)], off = [foe('skeleton', -40), foe('skeleton', 230), foe('skeleton', 100)]; on[1].y -= 30; off[2].y -= 40; cast('knifeFan'); until(free);
    expect(on.map(stuckIn)).toEqual([2, 2]); expect(off.map(lost)).toEqual([0, 0, 0]); expect(beltNow()).toMatchObject({ left: N, stuck: 4, own: 0 }); expect(new Set(on.map(lost)).size).toBe(1);
  });
  it('they go up; a boss is broken off', () => { const m = foe('skeleton', 80); cast('knifeFan'); until(() => m.state === 'air'); hall(); const b = foe('boss', 100, 'hawk'); b.foe = undefined; go(b, 'wind'); b.mv = 'sweep'; cast('knifeFan'); until(() => b.state === 'interrupted', 1); });
  it('拧刀 draws them out as any other, the belt stays full; left in, they fall by themselves', () => {
    setAttrs({ patk: 1000 }); const m = foe('skeleton', 60); cast('knifeFan'); until(free); run(1); m.x = h().x + 30; for (const k of ['atk1', 'atk2', 'atk3']) { press('atk'); until(() => h().mkey === k); until(() => h().state !== 'move' || h().mt >= h().move!.cancel); }
    expect([stuckIn(m), beltNow()!.left, runStats().branch.pulled]).toEqual([0, N, 2]); hall(); const o = foe('skeleton', 60); cast('knifeFan'); until(() => stuckIn(o) === 2); run(BACK - 0.1); expect(stuckIn(o)).toBe(2); run(0.2); expect(stuckIn(o)).toBe(0);
  });
});

describe('乱刺', () => {
  it('ten and a last one, which draws out what sticks; nothing staggers him in it', () => {
    setAttrs({ patk: 1000 }); const m = foe('skeleton', 100); press('atk'); until(() => stuckIn(m) > 0); until(free); m.x = h().x + 30; let n = 0, hp = m.hp; cast('jabs'); while (h().mkey === 'jabs') { if (m.hp < hp) { n++; hp = m.hp; } if (n === 3 && h().hp === h().maxHp) hitTarget(m, h(), { mult: 1, knock: 100, stun: 0.5 }, m.x); tick(STEP); }
    expect(n).toBe(11); expect([stuckIn(m), beltNow()!.left]).toEqual([0, N]); expect(runStats().moves.jabs.uses).toBe(1);
  });
  it('after 影步, no way held or the way ahead held all through, all of it lands on a boss, whom each blow pushes off', () => {
    for (const held of [false, true]) for (const bid of ['hawk', 'buck', 'harold']) { hall(); const b = foe('boss', 130, bid); if (held) { inp.pad = { x: 1, y: 0, run: false }; run(STEP); h().x = b.x - 130; } stickIn(b, 2); cast('slipBehind'); until(() => h().mt >= h().move!.cancel); let hp = b.hp, n = 0; press('jabs' as Action); for (let i = 0; i < 90; i++) { const k = h().mkey; tick(STEP); if (b.hp < hp) { hp = b.hp; if (k === 'jabs') n++; } } expect([n, stuckIn(b)], `${bid} ${held}`).toEqual([11, 0]); inp.pad = null; }
  });
  it('he presses on by himself, stopping at whoever is there; the other way he neither goes nor turns; attack speed hurries all of it', () => {
    cast('jabs'); run(0.1); const x = h().x; run(0.4); expect(h().x - x).toBeCloseTo(K.jabs.move! * 0.4, 0); inp.pad = { x: -1, y: 0, run: false }; run(0.05); const y = h().x; run(0.2); expect([h().x, h().face]).toEqual([y, 1]);
    const time = (aspd: number): number => { hall(); setAttrs({ aspd }); cast('jabs'); let s = 0; while (h().mkey === 'jabs') { tick(STEP); s += STEP; } return s; }; expect(time(0.5) / time(0)).toBeLessThan(0.75);
  });
});

describe('乱刺 at any attack speed', () => {
  it.each([0, 0.02, 0.05, 0.3, 0.9, 3])('+%f: ten and a last one', (aspd) => { setAttrs({ aspd }); const m = foe('skeleton', 30); let hp = m.hp, sum = 0; cast('jabs'); while (h().mkey === 'jabs') { tick(STEP); sum += hp - m.hp; hp = m.hp; } const J = K.jabs, one = sum / (10 * J.multi!.mult! + J.hits![0].mult!); hall(); setAttrs({ aspd }); const o = foe('skeleton', 30); cast('knifeFan'); until(free); expect(one / (lost(o) / K.knifeFan.hits![0].mult!)).toBeCloseTo(1, 1); });
});

describe('影步', () => {
  it('the way ahead held all through: 普攻 three times, or 乱刺, all go into its back', () => {
    for (const next of ['atk', 'jabs'] as const) for (const on of [false, true]) for (const boss of [false, true]) { // walking up and running, a small one and a boss
      hall(); const m = boss ? foe('boss', 150, 'hawk') : foe('skeleton', 150); inp.pad = { x: 1, y: 0, run: on }; run(STEP); h().x = m.x - 150; cast('slipBehind'); until(() => lost(m) > 0); let hp = m.hp, n = 0; if (next === 'atk') inp.held.atk = true; else press('jabs' as Action);
      for (let i = 0; i < 300 && n < 3; i++) { const b = behind(m, h()); tick(STEP); if (m.hp < hp) { hp = m.hp; n++; expect([b, h().face], `${next} ${n}`).toEqual([true, -1]); } } expect(n, next).toBe(3); inp.held.atk = false; inp.pad = null;
    }
  });
  it('to the back of the nearest in front, his face to it; it stares, the blow comes from behind; nothing touches him on the way', () => {
    const m = foe('skeleton', 150), far = foe('skeleton', 200); m.y -= 40; cast('slipBehind'); run(STEP); const hp = h().hp; hitTarget(m, h(), { mult: 1 }, m.x); expect(h().hp).toBe(hp); until(() => !!slipped(h()));
    expect([h().x, h().y, h().face]).toEqual([m.x + m.w / 2 + SLIP.gap, m.y, -1]); expect(lost(m)).toBe(0); until(() => lost(m) > 0); expect([behind(m, h()), stares(m), m.face, lost(far)]).toEqual([true, true, -1, 0]); until(free); expect([h().face, behind(m, h())]).toEqual([-1, true]);
  });
  it('its back turned already: he comes out on this side, and it does not stare', () => { const m = foe('skeleton', 150); m.face = 1; cast('slipBehind'); until(() => !!slipped(h())); expect(h().x).toBeLessThan(m.x); expect([behind(m, h()), stares(m), h().face]).toEqual([true, false, 1]); until(() => lost(m) > 0); });
  it('a wall at its back: right up against it, its back all the same', () => {
    for (const x of [0, DOOR_STOP - 4]) { hall(); const f = x ? 1 : -1; h().x = x ? x - 160 : 160; h().face = f; const m = foe('skeleton', 0); m.x = x; m.face = -f; run(STEP); m.x = Math.max(m.x, x); cast('slipBehind'); until(() => !!slipped(h())); expect([behind(m, h()), stares(m), h().face, Math.abs(h().x - m.x) < 6], String(x)).toEqual([true, true, -f, true]); until(() => lost(m) > 0); until(free); }
  });
  it('one in the shut doorway, where he cannot go: he comes out before it and strikes it all the same', () => { h().x = ROOM.w - 200; const m = foe('skeleton', 0); m.x = ROOM.w; m.face = -1; run(STEP); cast('slipBehind'); until(() => !!slipped(h())); expect([h().x, h().face, stares(m)]).toEqual([DOOR_STOP, 1, false]); until(() => lost(m) > 0); until(free); expect(h().x).toBe(DOOR_STOP); });
  it('one in the air is struck too; the biggest boss as well, broken off', () => {
    const m = foe('skeleton', 120); go(m, 'air'); m.z = 44; m.vz = 60; cast('slipBehind'); until(() => lost(m) > 0); until(free);
    hall(); const b = foe('boss', 160, 'hawk'); b.foe = undefined; go(b, 'wind'); b.mv = 'sweep'; cast('slipBehind'); until(() => b.state === 'interrupted', 1); expect(behind(b, h())).toBe(true);
  });
  it('nobody in front: a way on, and nobody is struck, a wall stops him', () => {
    const m = foe('skeleton', -60), far = foe('skeleton', 300); const x = h().x; cast('slipBehind'); until(free); expect(h().x - x).toBeCloseTo(SLIP.plain, -1); expect([lost(m), lost(far)]).toEqual([0, 0]);
    hall(); h().x = ROOM.w - 40; cast('slipBehind'); until(free); expect(h().x).toBeLessThan(ROOM.w); expect(h().x).toBeGreaterThan(ROOM.w - 60);
  });
});

describe('锁链钩', () => {
  it('the first on the row, a small one: struck and hauled to him, across the room too; the next one nothing', () => {
    const m = foe('skeleton', 170), next = foe('skeleton', 200), x = h().x; m.y -= 10; cast('hookChain'); until(free); expect([m.x, m.y]).toEqual([expect.closeTo(x + HOOK.to, -1), expect.closeTo(h().y, 0)]); expect(h().x).toBe(x); expect(lost(m)).toBeGreaterThan(0); expect(lost(next)).toBe(0); expect(m.state).toBe('hurt');
  });
  it('an elite, a boss: he is hauled there and stops in front of it, his face to it; whoever he passes on the way stares', () => {
    for (const [kind, bid] of [['golem', undefined], ['boss', 'hawk']] as const) { hall(); const m = foe(kind, 180, bid), x = m.x; cast('hookChain'); until(free); expect(Math.abs(m.x - x), kind).toBeLessThan(16); expect(m.x - h().x - m.w / 2, kind).toBeGreaterThan(HOOK.stand - 8); expect(m.x - h().x - m.w / 2, kind).toBeLessThan(HOOK.stand + 12); expect(h().face, kind).toBe(1); expect(behind(m, h()), kind).toBe(false); }
    hall(); const b = foe('boss', 190, 'hawk'), by = foe('skeleton', 90); by.y -= 16; cast('hookChain'); until(free); expect(lost(b)).toBeGreaterThan(0); expect([lost(by), stares(by), h().face]).toEqual([0, true, 1]);
  });
  it('on his way he can be struck: no 无敌, his 霸体 holds; a boss about to strike is broken off', () => {
    const b = foe('boss', 180, 'hawk'); b.foe = undefined; go(b, 'wind'); b.mv = 'sweep'; cast('hookChain'); until(() => hookNow(h())?.self === true); expect(b.state).toBe('interrupted'); const hp = h().hp; hitTarget(b, h(), { mult: 1, knock: 100, stun: 0.5 }, b.x); expect(h().hp).toBeLessThan(hp); expect(h().state).toBe('move');
  });
  it('right up to a boss he stays where he is; nobody there, or off the row: it comes back empty, and no farther than the wall', () => {
    const b = foe('boss', 0, 'hawk'); b.x = h().x + b.w / 2 + 6; const x = h().x; cast('hookChain'); until(free); expect(Math.abs(h().x - x)).toBeLessThan(6); /* (as the blow pushes the boss) */
    hall(); const m = foe('skeleton', 120); m.y -= HOOK.depth + 1; const y = h().x; cast('hookChain'); until(free); expect([lost(m), h().x]).toEqual([0, y]);
    hall(); h().x = ROOM.w - 60; cast('hookChain'); let tip = 0; while (h().mkey === 'hookChain') { tip = Math.max(tip, hookNow(h())?.x ?? 0); tick(STEP); } expect(tip).toBeGreaterThan(ROOM.w - 20); expect(tip).toBeLessThan(ROOM.w);
  });
  it('with a long 技能范围 it goes all the way before the move is over', () => { h().x = 200; setAttrs({ range: 1.5 }); const m = foe('skeleton', HOOK.range * 2.4), x = h().x; cast('hookChain'); until(free); expect(m.x).toBeCloseTo(x + HOOK.to, -1);
    const time = (range: number): number => { hall(); setAttrs({ range }); foe('skeleton', 60); cast('hookChain'); let s = 0; while (h().mkey === 'hookChain') { tick(STEP); s += STEP; } return s; }; expect(time(1)).toBeCloseTo(time(0), 1); });
  it('the one it holds dies, or he is knocked away: it is over, nothing goes wrong', () => {
    const m = foe('skeleton', 150); cast('hookChain'); until(() => !!hookNow(h())?.m); m.hp = 0; m.dead = true; until(free); hall(); const o = foe('skeleton', 200); cast('hookChain'); until(() => !!hookNow(h())); go(h() as never, 'down'); run(0.2); expect(hookNow(h())).toBeNull(); expect(lost(o)).toBe(0); run(1);
  });
});

it('what the skill page says comes from the data', () => {
  const say = (k: string): string => skillInfo(k)!.lines.map((l) => l.text).join('\n');
  for (const [k, ws] of Object.entries({ knifeFan: ['通用 · 暗器 · 物理', '一扇：230%', '每个敌人身上插 2 把，不占腰上的。', '8 秒没拔，自己就掉了。', '霸体：0–0.3 秒'], jabs: ['匕首', '一口气捅 10 下。', '连刺：38% × 10 段', '最后一刺：130%', '能慢慢往前压。', '整招跟着攻击速度变快。\n拔出插着的飞刀，每把再加 100%。', '霸体：整个动作'], slipBehind: ['影舞者的基础技能 · 影 · 物理', '来源：升到 Lv 3 学会', '伤害：170%', '踏过去的那一下无敌。', '前面没有敌人，就往前闪一段。', '无敌：0–0.16 秒'], hookChain: ['影舞者的基础技能 · 影 · 物理', '钩：160%', '精英和首领拽不动，就把自己拽过去。'] })) for (const w of ws) expect(say(k), k).toContain(w);
});
