// Runs the real game loop headless in Node: waves, the fixed step, dev time controls, the attack chain and a full clear.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, W, save } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { setupDemo } from '../../src/logic/title';

/** Small seeded generator so every run is identical. */
function seeded(seed: number): () => number {
  let s = seed;
  return () => { s = (s * 16807) % 2147483647; return (s - 1) / 2147483646; };
}

beforeEach(() => {
  vi.spyOn(Math, 'random').mockImplementation(seeded(42));
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, { gold: 0, lv: 0, equip: 0, best: '', mute: false });
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false });
  for (const k in inp.held) inp.held[k] = false;
  resetRun();
});
afterEach(() => { vi.restoreAllMocks(); });

describe('waves', () => {
  it('first wave spawns 3 slimes and a skeleton', () => {
    nextWave();
    expect(game.banner?.text).toBe('第 1 波');
    expect(W.ents.map((e) => e.kind).sort()).toEqual(['skeleton', 'slime', 'slime', 'slime']);
    expect(W.ents.every((e) => e.state === 'spawn')).toBe(true);
  });

  it('the title demo has a hero and four posed monsters', () => {
    setupDemo();
    expect([W.hero!.x, W.hero!.y]).toEqual([168, 228]);
    expect(W.ents.map((e) => `${e.kind}:${e.state}`)).toEqual(['skeleton:hurt', 'slime:wind', 'imp:throw', 'slime:idle']);
  });
});

describe('fixed step and dev time controls', () => {
  it('advances game time by one step, a quarter in slow motion, not at all while frozen', () => {
    let t = game.atime; tick(STEP);
    expect(game.atime - t).toBeCloseTo(STEP, 12);
    game.slowmo = true; t = game.atime; tick(STEP);
    expect(game.atime - t).toBeCloseTo(STEP / 4, 12);
    game.slowmo = false; game.frozen = true; t = game.atime; tick(STEP);
    expect(game.atime).toBe(t);
    game.stepN = 1; tick(STEP);
    expect([game.atime - t, game.stepN]).toEqual([STEP, 0]);
  });

  it('hit-stop pauses game time until it runs out', () => {
    game.freeze = 0.05; const t = game.atime;
    let frozenTicks = 0;
    while (game.freeze > 0 && frozenTicks < 10) { tick(STEP); frozenTicks++; }
    expect(game.atime).toBe(t);
    expect(frozenTicks).toBeGreaterThanOrEqual(3);
    tick(STEP);
    expect(game.atime - t).toBeCloseTo(STEP, 12);
  });
});

describe('hero', () => {
  it('holding attack chains 横斩 → 回斩 → 重劈, each only after its cancel point', () => {
    const h = W.hero!, seen: { key: string; after: number }[] = [];
    inp.held.atk = true; press('atk');
    let prev: string | null = null, prevMt = 0;
    for (let i = 0; i < 70; i++) {
      tick(STEP);
      // a cancel switches moves inside the tick, after the old move's clock advanced by one step
      if (h.mkey !== prev && h.mkey) seen.push({ key: h.mkey, after: prevMt + STEP });
      prev = h.mkey; prevMt = h.mt;
    }
    expect(seen.slice(0, 4).map((s) => s.key)).toEqual(['atk1', 'atk2', 'atk3', 'atk1']);
    expect(seen[1].after).toBeGreaterThanOrEqual(DEFAULT_DATA.moves.atk1.cancel);
    expect(seen[2].after).toBeGreaterThanOrEqual(DEFAULT_DATA.moves.atk2.cancel);
    expect(seen[3].after).toBeGreaterThanOrEqual(DEFAULT_DATA.moves.atk3.dur);
  });

  it('skills cost MP and go on cooldown; a second press shows a note', () => {
    const h = W.hero!;
    press('A'); tick(STEP);
    expect([h.mkey, h.mp, h.cds.A]).toEqual(['A', 420 - 20, 3]);
    for (let i = 0; i < 40; i++) tick(STEP);
    press('A'); tick(STEP);
    expect(W.nums.some((n) => n.v === '冷却中')).toBe(true);
  });
});

describe('full run', () => {
  it('a simple bot clears all waves and the boss, then walks into the door', () => {
    const shown = vi.fn(); hooks.showResult = shown;
    W.D.hero.atk = 5000; game.god = true;
    nextWave();
    let phase2 = false;
    for (let i = 0; i < 60 * 240 && game.mode === 'play'; i++) {
      const h = W.hero!, alive = W.ents.filter((e) => !e.dead && e.state !== 'spawn'), free = ['idle', 'walk', 'run'].includes(h.state);
      if (game.boss?.phase === 2) phase2 = true;
      if (!alive.length) { inp.held.atk = false; if (game.doorOpen && free) h.x = ROOM.w - 50; }
      else {
        let t = alive[0]; for (const e of alive) if (Math.abs(e.x - h.x) < Math.abs(t.x - h.x)) t = e;
        if (free) { const d = t.x >= h.x ? 1 : -1; h.x = t.x - 30 * d; h.y = t.y; h.face = d; }
        inp.held.atk = true;
      }
      tick(STEP);
    }
    expect(game.mode).toBe('result');
    expect(game.wave).toBe(DEFAULT_DATA.waves.length);
    expect(phase2).toBe(true);
    expect(game.stats.maxCombo).toBeGreaterThan(1);
    expect(save.gold).toBeGreaterThan(0);
    expect(shown).toHaveBeenCalledWith(save.best);
    hooks.showResult = () => {};
  });
});
