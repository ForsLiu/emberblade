// Runs the real game loop headless in Node: waves, the fixed step, dev time controls, the attack chain and a full clear.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, W, save, newSave } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { nextWave, resetRun, skipToRoom, skipToWave, tick } from '../../src/logic/flow';
import { dropItem } from '../../src/logic/loot';
import { clearWorld } from '../../src/logic/title';
import { fixSeed } from '../../src/logic/rng';

beforeEach(() => {
  fixSeed(42);
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave());
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false });
  for (const k in inp.held) inp.held[k] = false;
  resetRun();
});
afterEach(() => { fixSeed(null); });

describe('waves', () => {
  it('first wave spawns 3 slimes and a skeleton', () => {
    nextWave();
    expect(game.banner?.text).toBe('第 1 间');
    expect(W.ents.map((e) => e.kind).sort()).toEqual(['skeleton', 'slime', 'slime', 'slime']);
    expect(W.ents.every((e) => e.state === 'spawn')).toBe(true);
  });

  it('back on the title the room is empty and its clock runs on', () => {
    nextWave(); expect(W.ents.length).toBeGreaterThan(0);
    clearWorld(); expect(W.hero).not.toBeNull(); expect([W.ents, W.projs, W.items, game.boss, game.banner]).toEqual([[], [], [], null, null]);
    game.mode = 'title'; const t = game.atime; tick(STEP); expect(game.atime - t).toBeCloseTo(STEP, 12); expect(W.ents).toEqual([]);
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
    press('rise'); tick(STEP);
    expect([h.mkey, h.mp, h.cds.rise]).toEqual(['rise', 420 - 20, 3]);
    for (let i = 0; i < 40; i++) tick(STEP);
    press('rise'); tick(STEP);
    expect(W.nums.some((n) => n.v === '冷却中')).toBe(true);
  });
});

describe('full run', () => {
  it('a simple bot clears both rooms and the boss room, then walks into the last door', () => {
    const shown = vi.fn(); hooks.showResult = shown;
    W.D.growth.slots.weapon = { patk: [116, 0] }; game.god = true;
    // weapon attack 116 at Lv50 (strength 216, ×1.86): the 845 used since BACKLOG 63 scaled to 老霍克's HP 5000 → 3400 (BACKLOG 64), then × 0.2 (BACKLOG 78). Not more:
    // with no damage spread (BACKLOG 62) this seed's crits would kill the boss between two of its AI steps, before it turns to phase 2
    // at the level cap: no level ups, whose ring and 升级 draw on the seeded stream and shift this seed's run (BACKLOG 61; levels in level.test.ts)
    save.lv = W.D.growth.maxLv;
    nextWave();
    let phase2 = false; const roomsSeen: number[] = [];
    for (let i = 0; i < 60 * 240 && game.mode === 'play'; i++) {
      if (roomsSeen[roomsSeen.length - 1] !== game.room) roomsSeen.push(game.room);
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
    expect(roomsSeen).toEqual([0, 1, 2]);
    expect(game.room).toBe(2);
    expect(game.wave).toBe(DEFAULT_DATA.dungeons[0].rooms[2].length);
    expect(phase2).toBe(true);
    expect(game.stats.maxCombo).toBeGreaterThan(1);
    expect(save.gold).toBeGreaterThan(0);
    expect(shown).toHaveBeenCalledWith(save.best);
    hooks.showResult = () => {};
  });
});

describe('rooms', () => {
  it('walking into the open door enters the next room: HP and MP carry over, the hero starts on the left, loot is kept', () => {
    nextWave();
    expect([game.room, game.wave]).toEqual([0, 0]);
    expect(game.banner?.text).toBe('第 1 间');
    skipToWave(99);
    expect([game.cleared, game.doorOpen]).toEqual([true, true]);
    const h = W.hero!; h.hp = 123; h.mp = 7; h.cds.rise = 3;
    dropItem('gold', 9, { x: 500, y: 230, z: 0 });
    const gold = save.gold;
    h.x = ROOM.w - 50; tick(STEP);
    expect(game.room).toBe(1);
    expect([game.wave, game.cleared, game.doorOpen, W.ents.length, W.items.length]).toEqual([-1, false, false, 0, 0]);
    expect(save.gold).toBe(gold + 9);
    expect(h.hp).toBe(123);
    expect(h.mp).toBeGreaterThanOrEqual(7); expect(h.mp).toBeLessThan(8);
    expect(h.cds.rise).toBeGreaterThan(2.9);
    expect(h.x).toBeLessThan(100);
    // the first wave of the new room comes after the usual pause
    for (let i = 0; i < 80; i++) tick(STEP);
    expect(game.wave).toBe(0);
    expect(W.ents.length).toBeGreaterThan(0);
  });

  it('the door stays shut until the room is clear, and only the last room leads to the result', () => {
    const shown = vi.fn(); hooks.showResult = shown;
    nextWave();
    W.hero!.x = ROOM.w - 20; tick(STEP);
    expect(game.room).toBe(0);
    expect(W.hero!.x).toBeLessThanOrEqual(ROOM.w - 58);
    skipToRoom(1); skipToWave(99); W.hero!.x = ROOM.w - 50; tick(STEP);
    expect([game.room, game.mode]).toEqual([2, 'play']);
    skipToWave(99); W.hero!.x = ROOM.w - 50; tick(STEP);
    expect(game.mode).toBe('result');
    expect(shown).toHaveBeenCalled();
    hooks.showResult = () => {};
  });

  it('a new run starts again in room 1 with full HP', () => {
    nextWave(); skipToRoom(2); W.hero!.hp = 1;
    resetRun();
    expect(game.room).toBe(0);
    expect(W.hero!.hp).toBe(W.hero!.maxHp);
  });
});
