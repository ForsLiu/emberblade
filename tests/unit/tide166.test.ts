// BACKLOG 166 (SPEC M6 7., 验收 “夜潮和灯”): 夜潮 keeps its own time, can be interrupted while it is drawn in, goes over the whole
// floor from wherever the shadow stands; the people lit hold up their lamps in docs/STORY.md's order, one a tide, each
// (BACKLOG 171: an interrupted one too) leaving the shadow bent over the longer the more are still up; with none left it is jumped, rolled through or guarded.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { bossWarning } from '../../src/logic/boss';
import { breakable, go, hitTarget, makeMon } from '../../src/logic/combat';
import { resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { foes, resetFoes, spawnFoe } from '../../src/logic/dojoFoes';
import { bossRing, updateProjs } from '../../src/logic/projectiles';
import { ENDINGS, endingsIssues } from '../../src/logic/endings';
import { heroStats } from '../../src/logic/heroStats';
import { inp, keys, press } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { shadowInfo } from '../../src/logic/shadowCopy';
import { runStats } from '../../src/logic/stats';
import { statusOf } from '../../src/logic/status';
import { lampsLeft, openFor, setLamps } from '../../src/logic/tide';
import { inEllipse } from '../../src/logic/zones';
import { PEOPLE, STORY } from '../../src/logic/story';
import type { Mon, RingProj } from '../../src/logic/types';

const HOLE = 10, S = DEFAULT_DATA.bosses.shadow, TIDE = S.tide!, A = S.attacks.tide;
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
const light = (...who: string[]): void => { save.flags.rescued = Object.fromEntries(who.map((w) => [w, true])); };
const ring = (): RingProj | undefined => W.projs.find((p): p is RingProj => p.k === 'ring' && !!p.A.timed);
const heavy = () => W.D.moves.atk3.hits![0];
const strike = (b: Mon, h = {}): boolean => hitTarget(W.hero!, b, { mult: 0.0001, ...h }, W.hero!.x);

beforeEach(() => {
  fixSeed(166); W.D = clone(DEFAULT_DATA); Object.assign(W.D.growth.dodge, { min: 1, max: 1 }); // no lucky 闪避 in here
  Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 42, branch: 'blood' }); save.flags.awakened = true; save.flags.seen = [];
  Object.assign(game, { god: false, slowmo: false, frozen: false, freeSkills: false, dojo: null, train: null, well: null, diff: 'normal' });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
});
afterEach(() => { fixSeed(null); game.dojo = null; game.well = null; W.D = clone(DEFAULT_DATA); });

/** The shadow at `x` picking no move of its own but 夜潮, the hero at `hx` with 1e6 HP. */
function duel(x = 520, hx = 300, hy = 222): Mon {
  resetRun(); game.dungeon = HOLE; game.wave = 99; game.talk = [];
  const b = makeMon('boss', x, 222, 'shadow'), h = W.hero!; Object.assign(b, { state: 'idle', st: 1, inv: 0, cd: 1e9, face: -1 });
  Object.assign(h, { x: hx, y: hy }); h.hp = h.maxHp = 1e6; W.ents.push(b); game.boss = b; return b;
}
/** Winds up 夜潮 now and lets it go out. */
function send(b: Mon): void { b.tide!.t = 0; run(3, () => !!ring()); expect(ring()).toBeTruthy(); }

describe('the timetable', () => {
  it('first 10 s into the fight, then 16 to 19 s from one to the next, whatever else its cooldown says', () => {
    const b = duel(), at: number[] = []; let t = 0, was = '';
    while (at.length < 6) { tick(STEP); t += STEP; W.hero!.hp = 1e6; b.cd = 1e9; if (b.state === 'wind' && was !== 'wind') { expect(b.mv).toBe('tide'); at.push(t); } was = b.state; }
    expect(at[0]).toBeGreaterThan(TIDE.first - 0.05); expect(at[0]).toBeLessThan(TIDE.first + 0.05);
    for (let i = 1; i < at.length; i++) { expect(at[i] - at[i - 1]).toBeGreaterThan(TIDE.every[0] - 0.05); expect(at[i] - at[i - 1]).toBeLessThan(TIDE.every[1] + 1); } // (a moment more: the hit-stop)
  });
  it('waits for the move before it and for the 慢半拍 to be over', () => {
    const b = duel(); go(b, 'wind'); b.mv = 'sweep'; b.tide!.t = 0; run(5, () => b.mv === 'tide' || (expect(['wind', 'act', 'recover', 'idle']).toContain(b.state), false)); expect(b.mv).toBe('tide');
    const c = duel(); c.tide!.t = 0; c.echo = { t: -1, k: 'rise', on: false, shot: { dead: false }, g: { ...c, ghost: true, state: 'wind', mv: 'rise' }, A: S.copies!.rise, lane: null } as unknown as Mon['echo'];
    c.echo!.t = 0; c.echo!.shot = { dead: false } as never; run(1); expect(c.state).not.toBe('wind'); c.echo = undefined; run(0.1); expect(c.mv).toBe('tide');
  });
});

describe('drawn in, then out', () => {
  it('a heavy hit while it is drawn in interrupts it: no ring; with no lamp it is up after 1.2 s as from any interrupt', () => {
    const b = duel(); b.tide!.t = 0; run(1, () => b.state === 'wind' && b.st > 0.5); strike(b, heavy());
    expect(b.state).toBe('interrupted'); run(2); expect(ring()).toBeUndefined(); expect(b.tide!.lit).toBeNull(); expect(W.hero!.hp).toBe(1e6);
    expect(b.tide!.t).toBeGreaterThan(10); expect(runStats().shadow.tide).toMatchObject({ starts: 1, broke: 1, lamps: [] });
  });

  it('from either wall it reaches the other, and hits a hero who does nothing', () => {
    for (const [x, hx] of [[60, 1000], [980, 40]]) {
      const b = duel(x, hx), h = W.hero!; send(b); run(4, () => h.hp < 1e6);
      expect(h.hp).toBeLessThan(1e6); expect(runStats().bossMoves['shadow.tide'].hits).toBe(1);
    }
  });

  it('every 40 px of the floor: the warned circle holds exactly the spots it hits', () => {
    let n = 0;
    for (const bx of [60, 520, 980]) {
      const b = duel(bx); go(b, 'wind'); b.mv = 'tide'; const w = bossWarning(b)!; if (!('ring' in w)) throw new Error('no ring');
      for (let x = 20; x <= ROOM.w - 20; x += 40) for (const y of [ROOM.top, 222, ROOM.bot]) {
        const h = W.hero!; W.projs = []; Object.assign(h, { x, y, hp: 1e6, inv: 0, state: 'idle', vx: 0, z: 0 }); bossRing(b, W.D.bosses.shadow.attacks.tide);
        for (let i = 0; i < 240 && h.hp === 1e6; i++) updateProjs(STEP);
        expect(h.hp < 1e6, `${bx}: ${x}, ${y}`).toBe(inEllipse(w.ring, x, y)); n++;
      }
    }
    expect(n).toBe(3 * 26 * 3);
  });

  it('it stands still and starts nothing until the tide is past the hero, 1.2 s at least; super armor only while it does', () => {
    for (const [hx, least, most] of [[470, 1.2, 1.35], [40, 3, 3.5]]) { // the shadow by the right wall when the hero is far
      const b = duel(hx === 40 ? 980 : 520, hx); send(b); b.cd = 0; const x = b.x;
      const t = run(5, () => { W.hero!.x = hx; expect(statusOf(b)).toBe(b.state === 'act' ? 'armor' : null); if (b.state === 'act' || b.state === 'recover') { expect(b.x).toBe(x); expect(b.mv).toBe('tide'); return false; } return true; });
      expect(t).toBeGreaterThanOrEqual(least - 0.05); expect(t).toBeLessThan(most + 0.2);
    }
  });

  it('with no lamp: a jump, a roll or a back-step\'s invincibility and 格挡 each see it through', () => {
    const near = (gap: number, f: () => void): number => { const b = duel(520, 300), h = W.hero!; h.face = 1; send(b); let done = false; run(2, () => { const p = ring(); if (p && !done && 220 - p.r < gap) { done = true; f(); } return !p || p.r > 260; }); expect(done).toBe(true); return 1e6 - h.hp; };
    const full = near(30, () => {}); expect(full).toBeGreaterThan(0);
    expect(near(40, () => press('jump'))).toBe(0);
    for (const k of ['back', 'roll'] as const) { const [a] = W.D.moves[k].inv as [number, number]; expect(near(300 * (a + 0.06) + 12, () => press(k)), k).toBe(0); }
    const held = near(140, () => { inp.held.guard = true; press('guard'); }); inp.held.guard = false;
    expect(held).toBeGreaterThan(0); expect(Math.abs(held - full * W.D.skills.guard!.guard!.take)).toBeLessThanOrEqual(1);
  });
});

describe('举灯的人', () => {
  it('the twelve in docs/STORY.md\'s order, each with a line; wrong data is told', () => {
    const doc = fs.readFileSync('docs/STORY.md', 'utf8').split('## 十二个可以点亮的人')[1].split('\n## ')[0], names = [...doc.matchAll(/^\| \d+ \| ([^ |]+) \|/gm)].map((m) => m[1]);
    expect(names).toHaveLength(12); expect(ENDINGS.lamps.map((k) => PEOPLE[k].name)).toEqual(names);
    expect(endingsIssues(ENDINGS, STORY.lines)).toEqual([]); expect(endingsIssues({ ...ENDINGS, lamps: [...ENDINGS.lamps.slice(0, 11), 'hock'] }, STORY.lines)[0]).toMatch(/重复/);
    expect(endingsIssues({ ...ENDINGS, lamps: [...ENDINGS.lamps.slice(0, 11), 'nobody'] }, STORY.lines)).toHaveLength(2); expect(endingsIssues({}, {})).toHaveLength(7); // the ending's words too (BACKLOG 167)
    const D = clone(DEFAULT_DATA); delete D.bosses.shadow.tide; expect(dataIssues(D).join()).toMatch(/tide 和一招 timed/);
  });

  it('as many as are lit: 0, 6, 12; all of them again in a new fight; none in 百星井', () => {
    for (const n of [0, 6, 12]) { light(...ENDINGS.lamps.slice(0, n)); expect(lampsLeft(duel())).toBe(n); }
    const b = duel(); send(b); run(2, () => b.state === 'bent'); expect(lampsLeft(b)).toBe(11); expect(shadowInfo()!.lamps).toBe(11);
    resetRun(true); game.dungeon = HOLE; skipToRoom(2); expect(lampsLeft(game.boss!)).toBe(12);
    game.well = { floor: { rooms: [{}] } } as unknown as typeof game.well; try { expect(makeMon('boss', 500, 222, 'shadow').tide!.lamps).toEqual([]); } finally { game.well = null; }
  });

  it('stops the tide 60 px off: no HP lost, nothing given, the shadow bent over the longer the more are still up; whatever order they were lit in, one each; then none', () => {
    light('selene', 'tilly', 'hock'); const b = duel(), h = W.hero!, s0 = { ...heroStats() }, hp = b.hp;
    for (const [i, who] of ['hock', 'tilly', 'selene'].entries()) {
      game.talk = []; send(b); let gap = Infinity; run(2, () => { const p = ring()!; gap = Math.hypot(h.x - p.x, (h.y - p.y) * A.yScale!) - p.r; return b.state === 'bent'; });
      expect(gap).toBeLessThanOrEqual(TIDE.guard); expect(gap).toBeGreaterThan(TIDE.guard - 12);
      expect([b.tide!.lit!.who, lampsLeft(b), b.brkCd <= 0]).toEqual([who, 2 - i, true]); expect(game.talk.map((t) => [t.key, t.low])).toEqual([['lamp.' + who, true]]);
      const x = b.x, t = run(4, () => b.state !== 'bent'), open = TIDE.open + TIDE.lampOpen * (3 - i); expect(t).toBeGreaterThan(open - 0.05); expect(t).toBeLessThan(open + 0.05); expect(b.x).toBe(x);
      run(4); // the ring runs on past the hero
    }
    expect([h.hp, b.hp]).toEqual([1e6, hp]); expect(heroStats()).toEqual(s0); expect(runStats().shadow.tide).toMatchObject({ starts: 3, hits: 0, lamps: ['hock', 'tilly', 'selene'] });
    send(b); run(3, () => h.hp < 1e6); expect(h.hp).toBeLessThan(1e6); expect(b.state).not.toBe('bent');
  });

  it('spent all the same on a hero already in the air', () => {
    light('hock'); const b = duel(520, 440), h = W.hero!; b.tide!.t = 0; run(3, () => b.state === 'wind' && b.st > A.wind - 0.1); press('jump'); run(1, () => b.state === 'bent');
    expect(h.z).toBeGreaterThan(A.top!); expect(lampsLeft(b)).toBe(0);
  });

  it('bent over, a heavy hit always interrupts it, cooldown or no; a light one does not; it is never up sooner for it', () => {
    light('hock', 'bruno');
    const b = duel(); b.brkCd = 0; send(b); run(2, () => b.state === 'bent'); b.brkCd = 5; expect(breakable(b)).toBe(true); expect(statusOf(b)).toBeNull();
    run(0.2); strike(b); expect(b.state).toBe('bent'); strike(b, heavy()); expect(b.state).toBe('interrupted');
    const early = run(4, () => b.state !== 'interrupted'); expect(early).toBeGreaterThan(openFor(b, 2) - 0.2 - 0.06);
    const c = duel(); send(c); run(2, () => c.state === 'bent'); run(1.5); strike(c, heavy()); expect(c.state).toBe('interrupted');
    const late = run(4, () => c.state !== 'interrupted'); expect(late).toBeGreaterThan(S.brkStun - 0.05); expect(late).toBeLessThan(S.brkStun + 0.3);
    strike(c, heavy()); expect(c.state).not.toBe('interrupted'); // the ordinary cooldown again
  });

  it('interrupted while drawn in it spends one all the same: the light, the name, the line at once, and down as long as bent over (BACKLOG 171)', () => {
    for (const n of [12, 6, 3, 1]) {
      light(...ENDINGS.lamps.slice(0, n)); save.flags.seen = []; const b = duel(), h = W.hero!; b.tide!.t = 0; run(1, () => b.state === 'wind' && b.st > 0.5); strike(b, heavy());
      expect([b.state, lampsLeft(b), b.tide!.lit, game.talk.map((t) => t.key)]).toMatchObject(['interrupted', n - 1, { who: 'hock', x: h.x, n }, ['lamp.hock']]);
      const t = run(5, () => b.state !== 'interrupted'), want = Math.max(S.brkStun, TIDE.open + TIDE.lampOpen * n); expect(t).toBeGreaterThan(want - 0.05); expect(t).toBeLessThan(want + 0.3); // (the hit-stop)
      expect([ring(), h.hp, runStats().shadow.tide.broke, runStats().shadow.tide.lamps]).toEqual([undefined, 1e6, 1, ['hock']]);
    }
    expect([12, 6, 3].map((n) => +openFor(duel(), n).toFixed(2))).toEqual([2.7, 2.1, 1.8]);
    // another move interrupted: none
    const b = duel(); go(b, 'wind'); b.mv = 'sweep'; run(0.3); strike(b, heavy()); expect([b.state, lampsLeft(b)]).toEqual(['interrupted', 1]);
    const t = run(5, () => b.state !== 'interrupted'); expect(t).toBeLessThan(S.brkStun + 0.3);
  });

  it('who has not spoken yet goes first, the rest after, each in the twelve\'s order (BACKLOG 171)', () => {
    light(...ENDINGS.lamps); save.flags.seen = ['lamp.hock', 'lamp.tilly', 'lamp.amy']; const said = ['hock', 'tilly', 'amy'];
    expect(duel().tide!.lamps).toEqual([...ENDINGS.lamps.filter((w) => !said.includes(w)), ...said]);
    save.flags.seen = ENDINGS.lamps.map((w) => 'lamp.' + w); expect(duel().tide!.lamps).toEqual(ENDINGS.lamps);
  });

  it('each line once, after 终幕 too, none kept for later while someone is speaking', () => {
    light('hock', 'bruno', 'tilly'); const lines = (): string[] => game.talk.map((t) => t.key);
    const once = (): Mon => { const b = duel(); send(b); run(2, () => b.state === 'bent'); return b; };
    once(); expect(lines()).toEqual(['lamp.hock']); save.flags.seen.push('lamp.bruno', 'lamp.tilly'); once(); expect(lines()).toEqual([]);
    save.flags.seen = ['lamp.hock']; const b = once(); expect(lines()).toEqual(['lamp.bruno']);
    run(4); game.talk = [{ key: 'hole.no', who: 'shadow', text: '不。', ent: b, t: 0, dur: 99 }]; send(b); run(2, () => b.state === 'bent'); expect(lines()).toEqual(['hole.no']);
    expect(save.flags.seen).not.toContain('lamp.tilly'); run(4); game.talk = []; run(3); expect(lines()).toEqual([]);
    save.over = true; const c = once(); expect([lines(), c.tide!.lamps]).toEqual([['lamp.tilly'], ['tilly', 'hock', 'bruno']]);
  });

  it('修炼场: as many as set, none spoken; 一键复位 has them all again', () => {
    light('hock', 'bruno'); startDojo('town'); expect(game.dojo!.lamps).toBe(2); spawnFoe('shadow', { repeat: 'tide' }); let e = foes()[0]; expect(lampsLeft(e)).toBe(2);
    setLamps(5); expect(lampsLeft(e)).toBe(5); e.cd = 0; run(6, () => e.state === 'bent'); expect([e.state, lampsLeft(e), game.talk.length]).toEqual(['bent', 4, 0]);
    resetFoes(); e = foes()[0]; expect(lampsLeft(e)).toBe(5); setLamps(99); expect(lampsLeft(e)).toBe(12); setLamps(0); expect(lampsLeft(e)).toBe(0);
  });
});
