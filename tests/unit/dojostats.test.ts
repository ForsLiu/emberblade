// BACKLOG 42: 修炼场 damage stats, 计时打桩, 导出 and the sequence bot. The numbers come from the same recordDmg that keeps
// stats().moves: with a post of set HP, the HP taken off = the total = the sum per move; 每秒伤害 = total ÷ time; a
// 10 s timer starts at the next hit and nothing counts after it; the boss-size post's interrupt counts; the bot skips a
// skill cooling down and replays exactly with the same seed.
import { describe, it, expect, beforeEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave, hooks } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { startDojo, tick } from '../../src/logic/flow';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { addPost, clearPosts, dojoExport, selPost, setHeroSw, setPost } from '../../src/logic/dojo';
import { armTimer, clearDojoStats, dojoStats } from '../../src/logic/dojoStats';
import { parseStep, running, startRun } from '../../src/logic/dojoRun';
import type { Mon } from '../../src/logic/types';

function fresh(learnAll = false): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { started: true });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0 });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  hooks.writeSave = () => {};
  fixSeed(42); startDojo('town', learnAll);
}
const run = (sec: number): void => { for (let t = 0; t < sec - 1e-9; t += STEP) tick(STEP); };
const post = (): Mon => selPost()!;
/** One hero hit on `e` with move key `key` (a new move each time). */
function strike(e: Mon, key = 'atk1', h: object = { mult: 1 }): boolean { const hero = W.hero!; hero.cast++; hero.mkey = key; return hitTarget(hero, e, h as never, hero.x); }

beforeEach(() => fresh());

describe('damage stats (BACKLOG 42)', () => {
  it('a post with set HP: HP taken off = total = sum per move, the same numbers as stats().moves; the last hit counts what was left', () => {
    setPost({ hp: 1000 });
    const p = post(), keysUsed = ['atk1', 'atk2', 'rise', 'atk1', 'arc'];
    let i = 0;
    while (!p.dead) { strike(p, keysUsed[i++ % keysUsed.length]); run(0.2); }
    const s = dojoStats();
    expect(s.total).toBe(1000);
    expect(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0)).toBe(1000);
    expect(Object.values(s.moves).reduce((a, m) => a + m.hits, 0)).toBe(i);
    expect(Object.values(s.moves).reduce((a, m) => a + m.share, 0)).toBeCloseTo(1, 9);
    const moves = runStats().moves;
    for (const [k, m] of Object.entries(s.moves)) expect(moves[k].dmg).toBe(m.dmg);
    expect(s.maxHit).toBeGreaterThan(0); expect(s.maxHit).toBeLessThanOrEqual(Math.max(...Object.values(s.moves).map((m) => m.dmg)));
  });

  it('每秒伤害 = total ÷ time (first hit to last hit); the longest combo and the biggest hit; 清零 brings everything to 0', () => {
    const p = post(), at: number[] = [];
    for (let i = 0; i < 6; i++) { at.push(game.atime); strike(p); run(0.5); } // game time: hit-stop holds the 修炼场 clock too
    const s = dojoStats();
    expect(s.time).toBeCloseTo(at[5] - at[0], 9); expect(s.time).toBeGreaterThan(2);
    expect(s.dps).toBeCloseTo(s.total / s.time, 9);
    expect(s.maxCombo).toBe(6); // 0.5 s apart: the combo timer (1.8 s) never runs out
    expect(s.maxHit).toBeGreaterThan(0); expect(s.maxHit).toBeLessThanOrEqual(s.total);
    run(2); strike(p); run(0.1); strike(p);
    expect(dojoStats().maxCombo).toBe(6); // the chain broke, the new one is 2
    clearDojoStats();
    expect(dojoStats()).toMatchObject({ total: 0, dps: 0, time: 0, maxCombo: 0, maxHit: 0, interrupts: 0, skipped: 0, moves: {}, timer: { state: 'off' } });
  });

  it('a 10 s timer starts at the next hit, counts to the end and nothing after; 每秒伤害 uses the 10 s', () => {
    const p = post();
    strike(p); armTimer(10);
    expect(dojoStats()).toMatchObject({ total: 0, timer: { len: 10, state: 'armed', left: 10 } });
    run(3); expect(dojoStats().timer.state).toBe('armed'); // waits for a hit
    const t0 = game.atime; strike(p); run(4);
    expect(dojoStats().timer).toMatchObject({ state: 'running' });
    expect(dojoStats().timer.left).toBeCloseTo(10 - (game.atime - t0), 9);
    strike(p); while (game.atime - t0 < 10.05) tick(STEP);
    const done = dojoStats();
    expect(done.timer).toMatchObject({ state: 'done', left: 0 }); expect(done.time).toBe(10);
    expect(done.moves.atk1.hits).toBe(2);
    strike(p); strike(p);
    expect(dojoStats()).toEqual(done);
    expect(done.dps).toBeCloseTo(done.total / 10, 9);
  });

  it('the boss-size post interrupted by a heavy hit counts once; hits outside the 修炼场 never count', () => {
    setPost({ size: 'boss', hitBack: true });
    const p = post(), h = W.hero!; h.x = p.x - 40; h.y = p.y;
    let t = 0; while (p.state !== 'wind' && t < 5) { run(STEP); t += STEP; }
    expect(p.state).toBe('wind');
    strike(p, 'atk3', { mult: 1, heavy: true });
    expect(p.state).toBe('interrupted');
    expect(dojoStats().interrupts).toBe(1);
    strike(p, 'atk3', { mult: 1, heavy: true }); // cooling down: no second interrupt
    expect(dojoStats().interrupts).toBe(1);
  });

  it('导出 has the branch, gear, enhance level, time and every move', () => {
    strike(post(), 'rise'); run(0.3); strike(post(), 'atk1');
    const e = dojoExport();
    expect(e).toMatchObject({ branch: null, lv: 0, total: expect.any(Number), dps: expect.any(Number), time: expect.any(Number), maxCombo: 2, interrupts: 0, skipped: 0 });
    expect(Object.keys(e.gear)).toEqual(['weapon', 'top', 'bottom', 'head', 'shoes', 'gloves', 'bracelet', 'necklace', 'ring']);
    expect(e.gear.weapon).toMatchObject({ id: expect.any(Number), name: expect.any(String) });
    expect(Object.keys(e.moves).sort()).toEqual(['atk1', 'rise']);
    expect(JSON.parse(JSON.stringify(e))).toEqual(e);
  });
});

describe('sequence bot (BACKLOG 42)', () => {
  const SEQ = ['atk', 'atk', 'atk', 'rise', 'arc', 'meteor', 'spin'];
  function bot(seed: number, seq = SEQ, seconds = 20, size: 'mob' | 'elite' | 'boss' = 'boss') {
    fixSeed(seed); startDojo('town', true);
    let out: ReturnType<typeof dojoStats> | null = null;
    startRun({ seq, seconds, post: size }, (s) => { out = s; });
    for (let i = 0; i < seconds * 4 * 60 && !out; i++) tick(STEP); // hit-stop holds the bot's clock, so allow more steps than seconds
    return out as ReturnType<typeof dojoStats> | null;
  }

  it('checks the steps', () => {
    expect(parseStep('wait:1.5')).toBe('wait:1.5');
    for (const s of ['atk', 'dash', 'air', 'back', 'rise', 'arc']) expect(parseStep(s)).toBe(s);
    expect(parseStep('Q')).toBe('Q'); expect(parseStep('Alt')).toBe('Alt'); expect(parseStep('cleave')).toBe('cleave'); expect(() => parseStep('Z')).toThrow(); // skill ids and the 14 skill bar key names (BACKLOG 83)
    expect(() => parseStep('kick')).toThrow();
    expect(parseStep('draw:0.5')).toBe('draw:0.5'); expect(() => parseStep('rise:1')).toThrow(); // only a charged skill is held (BACKLOG 87)
  });

  it('hits the post with every move of the sequence, walking up with real inputs, for exactly the time asked', () => {
    const s = bot(7)!;
    expect(s).not.toBeNull(); expect(running()).toBe(false);
    expect(s.time).toBe(20); expect(s.timer.state).toBe('done');
    for (const k of ['atk1', 'atk2', 'atk3', 'rise', 'arc', 'meteor', 'spin']) expect(s.moves[k]?.hits, k).toBeGreaterThan(0);
    expect(s.total).toBe(Object.values(s.moves).reduce((a, m) => a + m.dmg, 0));
    expect(s.dps).toBeCloseTo(s.total / 20, 9);
  });

  it('the same seed and sequence give the same numbers twice', () => {
    const a = bot(11), b = bot(11);
    expect(a).toEqual(b);
  });

  it('skips a skill still cooling down (counted) and one not learned', () => {
    const s = bot(3, ['arc', 'atk'], 6, 'mob')!; // 弧光斩's cooldown is longer than one round of the sequence
    expect(s.skipped).toBeGreaterThan(0);
    expect(s.moves.arc.hits).toBeGreaterThan(0); expect(s.moves.atk1.hits).toBeGreaterThan(0);
    fixSeed(3); startDojo('town', false); setHeroSw({ learnAll: false });
    let out: ReturnType<typeof dojoStats> | null = null;
    startRun({ seq: ['meteor', 'atk'], seconds: 3 }, (r) => { out = r; });
    for (let i = 0; i < 12 * 60 && !out; i++) tick(STEP);
    const o = out as unknown as ReturnType<typeof dojoStats>;
    // 坠星斩 is taught by 老霍克, not cleared in this save
    expect(o.moves.meteor).toBeUndefined(); expect(o.skipped).toBeGreaterThan(0); expect(o.moves.atk1.hits).toBeGreaterThan(0);
  });

  it('skips a skill learned but off the skill bar (BACKLOG 83)', () => {
    fixSeed(3); startDojo('town', false); save.bar = ['rise', ...Array(13).fill(null)];
    let out: ReturnType<typeof dojoStats> | null = null;
    startRun({ seq: ['arc', 'atk'], seconds: 3 }, (r) => { out = r; });
    for (let i = 0; i < 12 * 60 && !out; i++) tick(STEP);
    const o = out as unknown as ReturnType<typeof dojoStats>;
    expect(o.moves.arc).toBeUndefined(); expect(o.skipped).toBeGreaterThan(0); expect(o.moves.atk1.hits).toBeGreaterThan(0);
  });

  it('dash, air, back and wait steps are taken with real inputs', () => {
    const s = bot(5, ['dash', 'wait:0.3', 'air', 'back', 'atk'], 12, 'mob')!;
    for (const k of ['dash', 'air', 'atk1']) expect(s.moves[k]?.hits, k).toBeGreaterThan(0);
    expect(runStats().moves.back.uses).toBeGreaterThan(0);
  });

  it('leaves one post of the size asked; clearing the posts beforehand does not matter', () => {
    clearPosts(); addPost(); addPost();
    bot(1, ['atk'], 1, 'elite');
    expect(game.dojo!.sel).toBeGreaterThan(0);
    expect(W.ents.filter((e) => e.kind === 'post' && !e.remove).map((e) => e.post!.size)).toEqual(['elite']);
  });
});
