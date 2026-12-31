// BACKLOG 282 (SPEC M10 5., 验收·飞刀和背后): 匕首 near, 飞刀 far; what sticks, is drawn out, comes back; the ways past an enemy so far, by real presses; 扫腿, 烟雾弹.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W } from '../../src/logic/state';
import { addPost, endDojo, posts, setAttrs, setClass, setHeroLv } from '../../src/logic/dojo';
import { enterRoom, resetRun, startDojo, tick } from '../../src/logic/flow';
import { go, hitTarget, kill, makeMon } from '../../src/logic/combat';
import { fixSave } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { overrideRandom } from '../../src/logic/rng';
import { behind, stares, stunned } from '../../src/logic/back';
import { beltNow, landedOn, leftIn, stuckIn } from '../../src/logic/knives';
import { clouds, hiddenIn, loses } from '../../src/logic/smoke';
import { moveName, runStats } from '../../src/logic/stats';
import { skillInfo } from '../../src/logic/skillInfo';
import { numLookOf } from '../../src/render/numLook';
/** render/whiteHit.ts: a flash longer than this is drawn white (that file needs a page). */ const WHITE = 0.06;
import { jolt } from '../../src/render/twitch';
import { setBot } from '../../src/logic/bot';
import type { MonKind } from '../../src/logic/consts';
import type { Hero, Mon } from '../../src/logic/types';

const A = DEFAULT_DATA.moves.assassin, T = A.turn, N = A.belt.n;
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const run = (s: number): void => steps(Math.round(s / STEP));
const until = (f: () => boolean, s = 3): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = (): Hero => W.hero!;
function hall(cls = 'assassin', lv = 20): void {
  endDojo(); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('title', true); setClass(cls); setHeroLv(lv);
  for (const e of posts()) e.remove = true; steps(1); h().x = 300;
}
/** One standing `dx` px from him, with nothing to start for a while. */
function foe(kind: MonKind, dx = 34, bid?: string): Mon {
  const m = makeMon(kind, h().x + dx, h().y, bid); go(m, 'idle'); Object.assign(m, { inv: 0, cd: 99, hp: 1e7, maxHp: 1e7 }); W.ents.push(m); return m;
}
/** One that never moves: where it stands is what is asked. */
const still = (kind: MonKind, dx: number): Mon => { const m = foe(kind, dx); m.foe = { act: false } as Mon['foe']; return m; };
/** One press of 普攻, until the hands are free. */
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
function atk(): string { const c = h().cast; press('atk'); until(() => h().cast > c); const n = h().move?.name ?? '-'; until(free); return n; }
/** `n` presses, each as soon as the last lets the next in: what they were. */
function chain(n: number): string[] { const out: string[] = []; for (let i = 0; i < n; i++) { const c = h().cast; press('atk'); until(() => h().cast > c); out.push(h().move!.name!); until(() => h().state !== 'move' || h().mt >= h().move!.cancel); } until(free); return out; }

beforeEach(() => { hall(); overrideRandom(() => 0.5); });
afterEach(() => { endDojo(); overrideRandom(null); setBot(false); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; game.mode = 'title'; W.D = clone(DEFAULT_DATA); });

describe('近了匕首，远了飞刀', () => {
  it('the line between them: the box `near`, along the row and across it, the way he is about to turn', () => {
    const reach = A.near[1], one = (dx: number, dy = 0): string => { hall(); const m = still('skeleton', dx); m.y += dy; return atk(); }, w = makeMon('skeleton', 0, 0).w / 2;
    expect([one(reach + w - 1), one(reach + w + 1), one(30, A.near[2]), one(30, A.near[2] + 1), one(-30)]).toEqual(['快刺', '飞刀', '快刺', '飞刀', '飞刀']);
    hall(); still('skeleton', -30); inp.pad = { x: -1, y: 0, run: false }; press('atk'); steps(1); expect([h().move!.name, h().face]).toEqual(['快刺', -1]);
  });
  it('three near, three far; a post, a crate counts as somebody', () => {
    still('skeleton', 30); expect(chain(3)).toEqual(['快刺', '反撩', '拧刀']); hall(); still('skeleton', 150); expect(chain(3)).toEqual(['飞刀', '飞刀', '双飞刀']); expect(beltNow()).toMatchObject({ left: N - 4, stuck: 4 });
    hall(); addPost(); posts().at(-1)!.x = h().x + 30; expect(atk()).toBe('快刺');
  });
  it('two done, then the third is kept for a moment', () => {
    const m = still('skeleton', 150); chain(2); run(A.keep - 0.1); m.x = h().x + 30; expect(atk()).toBe('拧刀'); hall(); still('skeleton', 30); chain(2); run(A.keep + 0.1); expect(atk()).toBe('快刺');
  });
  it('he throws as he walks, at `moveAtk` of a walk', () => {
    inp.pad = { x: 1, y: 0, run: false }; press('atk'); steps(2); const x = h().x; steps(6); expect((h().x - x) / (6 * STEP)).toBeCloseTo(A.moveAtk * DEFAULT_DATA.hero.walk, 0);
  });
});

describe('插着、拔出来、自己回来', () => {
  it('it sticks in the first it meets; one on its feet goes on with what it does, only its number comes off', () => {
    const m = foe('skeleton', 120), b = foe('skeleton', 160); go(m, 'wind'); m.face = -1; const x = m.x; press('atk'); until(() => stuckIn(m) > 0); expect([m.state, m.hp < 1e7, b.hp, Math.abs(m.x - x) <= DEFAULT_DATA.moves.mage.nudge.mob]).toEqual(['wind', true, 1e7, true]);
    const boss = foe('boss', 130, 'hawk'); boss.x = m.x - 20; go(boss, 'idle'); press('atk'); until(() => stuckIn(boss) > 0); expect(boss.state).not.toBe('flinch'); expect(landedOn(boss)).toBe(1);
  });
  it('each shows white on a small one, 拧刀 too with some of them in it; a boss only for a blink, his weak spot is not covered', () => {
    const m = still('skeleton', 150); press('atk'); until(() => stuckIn(m) > 0); expect(m.flash).toBeGreaterThan(WHITE); until(free); run(A.keep + 0.1); /* (from the first again, BACKLOG 293) */ m.x = h().x + 30; chain(2); press('atk'); until(() => !stuckIn(m)); expect(m.flash).toBeGreaterThan(WHITE);
    hall(); const b = foe('boss', 130, 'hawk'); press('atk'); until(() => stuckIn(b) > 0); expect(b.flash).toBeLessThanOrEqual(0.05);
  });
  it('one in the air is kept up by it', () => { const m = still('skeleton', 70); go(m, 'air'); m.z = 38; m.vz = 0; press('atk'); until(() => stuckIn(m) > 0); expect(m.vz).toBeGreaterThan(0); });
  it('拧刀 draws all of them out, each once more, one number for all; they are on the belt again', () => {
    setAttrs({ patk: 1000 }); const m = still('skeleton', 150); chain(3); expect([stuckIn(m), beltNow()!.left]).toEqual([4, N - 4]); m.x = h().x + 30; W.nums.length = 0; const was = runStats().moves; expect(was.pull).toBeUndefined();
    chain(2); expect(stuckIn(m)).toBe(4); const hp = m.hp; W.nums.length = 0; press('atk'); until(() => stuckIn(m) === 0); const lost = hp - m.hp;
    expect(beltNow()).toMatchObject({ left: N, stuck: 0 }); expect(runStats().branch).toMatchObject({ thrown: 4, pulled: 4 });
    const mine = W.nums.filter((n) => n.ref === m), pulled = mine.find((n) => n.src === 'pull')!; expect(mine).toHaveLength(2); expect(pulled.n).toBe(4); expect(moveName('pull')).toBe('拔刀'); expect(numLookOf(pulled).size / numLookOf({ ...pulled, n: 1 }).size).toBeCloseTo(1.3); expect(numLookOf({ ...pulled, n: 40 }).size / numLookOf({ ...pulled, n: 1 }).size).toBeCloseTo(1.5);
    expect(Number(pulled.v)).toBe(runStats().moves.pull.dmg); expect(Number(pulled.v) / (lost - Number(pulled.v))).toBeCloseTo((4 * A.pull.mult) / A.atk3.hits![0].mult!, 1); expect(m.state).toBe('hurt'); // (拧刀 itself still staggers)
  });
  it('快刺 and 反撩 leave them in; 拧刀 only draws from whom it strikes', () => {
    const m = still('skeleton', 150), far = still('skeleton', 150); m.y = h().y = 236; far.y = 206; press('atk'); until(() => stuckIn(m) > 0); until(free); h().y = 206; atk(); run(0.2); expect([stuckIn(m), stuckIn(far)]).toEqual([1, 1]); h().y = 236; m.x = h().x + 30; run(1); chain(3); expect([stuckIn(m), stuckIn(far)]).toEqual([0, 1]);
  });
  it('left in, or thrown at nobody, each is back `back` s after it was thrown, one by one', () => {
    const m = still('skeleton', 150); press('atk'); steps(1); until(() => beltNow()!.left < N); const t0 = game.atime; until(free); run(0.6); m.x = 900; m.y -= 40; atk(); expect(beltNow()!.left).toBe(N - 2); expect(leftIn(m)).toHaveLength(1);
    until(() => beltNow()!.left === N - 1, 9); expect(game.atime - t0).toBeCloseTo(A.belt.back, 1); expect(stuckIn(m)).toBe(0); expect(beltNow()!.next).toBeGreaterThan(0.85); until(() => beltNow()!.left === N, 2);
  });
  it('whoever falls, is gone or stops to speak gives them back at once; a new room fills the belt', () => {
    for (const end of [(m: Mon): void => kill(m, 1), (m: Mon): void => { m.remove = true; }, (m: Mon): void => { m.state = 'pause'; }]) { hall(); const m = still('skeleton', 150); chain(2); run(0.2); expect(beltNow()).toMatchObject({ left: N - 2, stuck: 2 }); end(m); steps(1); expect(beltNow()!.left).toBe(N); }
    hall(); chain(2); expect(beltNow()!.left).toBe(N - 2); endDojo(); save.cls = 'assassin'; resetRun(); expect(beltNow()!.left).toBe(N); W.hero!.x = 200; chain(2); expect(beltNow()!.left).toBe(N - 2); enterRoom(1); expect(beltNow()!.left).toBe(N);
  });
  it('the belt empty: 快刺 with a rush ahead, never an empty swing; near him by then, 反撩 and 拧刀 follow', () => {
    const m = still('skeleton', 100); m.y -= 30; for (let i = 0; i < 9 && beltNow()!.left; i++) atk(); expect(beltNow()!.left).toBe(0); m.y += 30; const x = h().x; m.x = x + 84;
    expect(chain(3)).toEqual(['快刺', '反撩', '拧刀']); expect(m.hp).toBeLessThan(1e7); expect(h().x - x).toBeGreaterThan(30);
    hall(); chain(6); const y = h().x; expect(chain(1)).toEqual(['快刺']); expect(h().x - y).toBeGreaterThan(30);
  });
  it('no other class has any of it', () => { for (const cls of ['swordsman', 'gunner', 'mage']) { hall(cls); still('skeleton', 150); chain(1); expect([beltNow(), W.projs.some((p) => p.k === 'knife')], cls).toEqual([null, false]); } });
});

describe('绕到背后, by real presses', () => {
  /** Plays on until `n` blows have landed on `m`: whether each came from behind. */
  const blows = (m: Mon, n: number): boolean[] => { const out: boolean[] = []; let hp = m.hp; for (let i = 0; i < 180 && out.length < n; i++) { const b = behind(m, h()); if (h().state !== 'move' || h().mt >= h().move!.cancel) press('atk'); tick(STEP); if (m.hp < hp) { hp = m.hp; out.push(b); } } return out; };
  it('前滚翻 through it, then 普攻 at once with no way held: he has turned to it, all three are in its back; the next turns it round', () => {
    const m = foe('skeleton'); steps(2); press('roll'); steps(1); until(free); expect([h().face, behind(m, h()), stares(m)]).toEqual([-1, true, true]);
    expect(blows(m, 3)).toEqual([true, true, true]); run(0.7); expect(stares(m)).toBe(false); expect(m.face).toBe(h().x > m.x ? 1 : -1);
  });
  it('a way held as he comes out is the way he faces', () => { foe('skeleton'); steps(2); inp.pad = { x: 1, y: 0, run: false }; press('roll'); steps(1); until(() => h().mkey !== 'roll'); expect(h().face).toBe(1); });
  it('the way held all through and still as he strikes: at it all the same, once and only for a moment; let go and pressed again, the way pressed', () => {
    const go2 = (wait: number, again = false): number => { hall(); foe('skeleton'); steps(2); inp.pad = { x: 1, y: 0, run: false }; steps(1); h().x -= 4; press('roll'); steps(1); until(() => h().mkey !== 'roll'); if (again) { inp.pad = null; steps(1); inp.pad = { x: 1, y: 0, run: false }; } run(wait); const c = h().cast; press('atk'); until(() => h().cast > c); const f = h().face; inp.pad = null; return f; };
    expect([go2(0.03), go2(0.2), go2(T.owe + 0.1), go2(0.03, true)]).toEqual([-1, -1, 1, 1]);
  });
  it('突袭: through it, to its back', () => {
    const m = foe('skeleton', 40); inp.pad = { x: 1, y: 0, run: true }; until(() => h().state === 'run'); m.x = h().x + 34; press('atk'); steps(1); inp.pad = null; expect(h().mkey).toBe('dash'); until(free);
    expect(h().x).toBeGreaterThan(m.x + 4); expect([m.hp < 1e7, m.face, h().face, behind(m, h()), stares(m)]).toEqual([true, -1, -1, true, true]);
  });
  it('坠刺: down onto it and over to its other side, his face to it; nobody there, he only lands; never through a wall', () => {
    const m = foe('skeleton', 60); m.face = -1; press('jump'); run(0.25); press('atk'); until(() => m.hp < 1e7); expect(h().z).toBeGreaterThan(0); until(() => h().z <= 0); steps(1); expect(free()).toBe(true);
    expect(h().x).toBeGreaterThan(m.x + 4); expect([h().face, behind(m, h()), stares(m)]).toEqual([-1, true, true]); const hp = m.hp; run(0.3); expect(m.hp).toBe(hp); // once
    hall(); press('jump'); run(0.25); press('atk'); steps(2); expect(h().mkey).toBe('air'); until(free); expect(h().z).toBe(0);
    hall(); h().x = 900; const w = foe('skeleton', 34); w.x = 936; press('jump'); run(0.2); press('atk'); until(free); expect(h().x).toBeLessThanOrEqual(960); expect(Number.isFinite(h().x)).toBe(true);
  });
});

describe('打首领看得出打中 (docs/ART.md 首领受击的反馈)', () => {
  it('a 飞刀 moves his picture three px back, two, one, home (BACKLOG 313b); at most once per `gap` s; where he stands is as it was', () => {
    const J = DEFAULT_DATA.view.jolt, b = foe('boss', 140, 'hawk'); b.foe = { act: false } as Mon['foe']; expect(jolt(b)).toBe(0); press('atk'); until(() => stuckIn(b) > 0); const seen = [jolt(b)]; for (let i = 0; i < 3; i++) { game.atime += STEP; seen.push(jolt(b)); } expect(seen).toEqual([3, 2, 1, 0]); expect(J).toEqual({ px: [2, 1], knife: [3, 2, 1], gap: 0.12, mob: 4 });
    hall(); const c = foe('boss', 140, 'hawk'); c.foe = { act: false } as Mon['foe']; jolt(c); let n = 0, was = 0; const t0 = game.atime; inp.held.atk = true; for (let i = 0; i < 120; i++) { tick(STEP); const j = jolt(c); if (j === 3 && was !== 3) n++; was = j; } inp.held.atk = false; expect(n).toBeGreaterThan(2); expect(n).toBeLessThanOrEqual((game.atime - t0) / J.gap);
  });
  it('one that stares sways; the other classes\' enemies never move', () => { const m = foe('skeleton'); steps(2); press('roll'); steps(1); until(free); const l = new Set<number>(); for (let i = 0; i < 20; i++) { tick(STEP); l.add(jolt(m) + 0); } expect([...l].sort()).toEqual([-1, 0, 1]); hall('mage'); expect(jolt(foe('boss', 60, 'hawk'))).toBe(0); });
});

describe('扫腿', () => {
  it('whoever is about him, before and behind, goes up; it breaks off a boss\'s wind-up', () => {
    const l = [still('skeleton', 30), still('skeleton', -30)], out = still('skeleton', 70); press('sweep'); until(() => l.every((m) => m.state === 'air')); expect(out.hp).toBe(1e7); until(() => h().mt >= h().move!.cancel); const hp = l[0].hp, c = h().cast; press('atk'); until(() => h().cast > c); expect(h().move!.name).toBe('快刺'); until(() => l[0].hp < hp, 0.4); // the 匕首 reach them up there
    hall(); const b = foe('boss', 40, 'hawk'); go(b, 'wind'); b.mv = 'sweep'; press('sweep'); until(() => b.state === 'interrupted', 1);
  });
});

describe('烟雾弹', () => {
  const S = DEFAULT_DATA.skills.smoke.smoke!, puff = (): void => { press('smoke'); until(() => !!hiddenIn()); };
  it('small ones and elites have lost him, each for so long, and stand; what is under way goes on; a boss is not fooled', () => {
    for (const [kind, s] of [['skeleton', S.lose.mob], ['golem', S.lose.elite]] as const) {
      hall(); const m = foe(kind, 110); steps(1); puff(); m.cd = 0; steps(1); expect([loses(m), stunned(m)], kind).toEqual([true, true]); const f = m.face; let n = 0; h().x -= 40; while (loses(m)) { expect(['idle', 'walk'], kind).toContain(m.state); expect([m.vx, m.face]).toEqual([0, f]); tick(STEP); n++; }
      expect(Math.abs(n * STEP - s), kind).toBeLessThan(0.05); hall(); const w = foe(kind, 40); go(w, 'wind'); w.mv = Object.keys(DEFAULT_DATA.monsters[kind].attacks)[0]; h().z = 0; W.D.skills.smoke.smoke!.blast.r = 71; w.x = h().x + 100; puff(); expect(w.state, kind).not.toBe('idle');
    }
    hall(); const b = foe('boss', 110, 'hawk'); puff(); b.cd = 0; steps(2); expect(loses(b)).toBe(false); until(() => b.state === 'wind', 2);
  });
  it('struck, it has found him, and turns at once; out of the smoke it sees him', () => {
    const m = foe('skeleton', 110); puff(); steps(1); expect(loses(m)).toBe(true); h().x = m.x + 34; m.y = h().y; hitTarget(h(), m, { mult: 0.1, knock: 10, stun: 0.1, stop: 0 }, h().x); expect([loses(m), m.face]).toEqual([false, 1]);
    hall(); const o = foe('skeleton', 200); puff(); steps(1); expect(loses(o)).toBe(true); h().x -= 90; steps(1); expect([hiddenIn(), loses(o)]).toEqual([null, false]);
  });
  it('the first blow from it crits for sure, one a cloud, also just out of it; its own burst does not take that; it is no 无敌', () => {
    const crits = (): number => runStats().direct.crits; overrideRandom(() => 0.999); let m = still('skeleton', 30); puff(); until(free); expect(crits()).toBe(0); expect(m.hp).toBeLessThan(1e7); chain(3); expect(crits()).toBe(1);
    hall(); overrideRandom(() => 0.999); m = still('skeleton', 300); puff(); until(free); h().x += 250; run(S.after - 0.2); m.x = h().x + 30; chain(1); expect(crits()).toBe(1);
    hall(); overrideRandom(() => 0.999); m = still('skeleton', 300); puff(); until(free); h().x += 250; run(S.after + 0.1); m.x = h().x + 30; chain(1); expect(crits()).toBe(0);
    hall(); overrideRandom(() => 0); puff(); until(free); const k = foe('skeleton', 20), hp = h().hp; hitTarget(k, h(), { mult: 1, knock: 1, stun: 0.1 }, k.x); expect(h().hp).toBeLessThan(hp);
  });
  it('it lies there `time` s; two at once are two; a new room has none', () => {
    puff(); until(() => !clouds().length, S.time + 0.1); game.freeSkills = true; puff(); until(free); press('smoke'); until(() => clouds().length === 2); game.freeSkills = false; endDojo(); save.cls = 'assassin'; resetRun(); expect(clouds()).toHaveLength(0);
  });
  it('what the skill page says comes from the data', () => {
    const t = skillInfo('smoke')!.lines.map((l) => l.text).join('\n'); for (const w of ['留 3 秒', '身法', '烟：80%', '从烟里打出的第一下，必定暴击。', '冷却：9 秒']) expect(t).toContain(w); expect(skillInfo('sweep')!.parts.map((p) => p.mult)).toEqual([1.7]);
  });
});
it('a press every 0.6 s comes to 拧刀 all the same (BACKLOG 293)', () => { still('skeleton', 30); const seen: string[] = []; for (let i = 0; i < 3; i++) { seen.push(atk()); run(0.34); } expect(seen).toEqual(['快刺', '反撩', '拧刀']); });
