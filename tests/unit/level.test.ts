// BACKLOG 61 (SPEC M3.5 1.): levels and EXP — need(L), EXP for kills (elite ×5, boss ×20, less for monsters 5 to 9 levels
// below, none 10 or more below), the first-clear EXP once, levelling up (HP and MP fill, no lock), the cap, monster levels,
// the entry level of each dungeon, the skill levels (not cast, the bots never press them), and old saves' levels.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type SkillKey } from '../../src/logic/data';
import { game, W, save, newSave, type Save } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { enterRoom, nextWave, resetRun, tick } from '../../src/logic/flow';
import { kill, makeMon, go } from '../../src/logic/combat';
import { bot, setBot } from '../../src/logic/bot';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { knows, learned } from '../../src/logic/absorb';
import { unlocked, needsLv, rooms } from '../../src/logic/rooms';
import { gainExp, killed, killExp, lowShare, lvFromCleared, need, setLevel } from '../../src/logic/level';
import { fixSave } from '../../src/logic/gear';
import { migrate, roster, useSlot } from '../../src/logic/roster';
import { recapLines } from '../../src/logic/recap';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

function fresh(o: Partial<Save> = {}, dungeon = 0): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), o);
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  Object.assign(bot, { guard: true, skillRate: 0.05 });
  fixSeed(61); resetRun();
}
beforeEach(() => fresh());
afterEach(() => { setBot(false); fixSeed(null); });

function mon(kind: MonKind, x = 200): Mon { const m = makeMon(kind, x, W.hero!.y); m.inv = 0; go(m, 'idle'); W.ents.push(m); return m; }
function cast(k: SkillKey): string | null {
  const h = W.hero!; h.mp = h.maxMp; h.cds[k] = 0; h.state = 'idle'; h.move = null; h.mkey = null;
  press(k); tick(STEP); return h.mkey;
}

describe('EXP numbers (SPEC M3.5 1.)', () => {
  it('need(L) = 200 + 60L + 4L²; a monster gives round(need(its level) ÷ mobDiv)', () => {
    expect([need(1), need(12), need(19)]).toEqual([264, 1496, 2784]);
    expect(W.D.growth.exp.mobDiv).toBe(26); // BACKLOG 73 (the first draft was 18)
    expect([killExp(1, 'mob', 1), killExp(12, 'mob', 12), killExp(19, 'mob', 19)]).toEqual([10, 58, 107]);
    expect([killExp(12, 'elite', 12), killExp(12, 'boss', 12)]).toEqual([58 * 5, 58 * 20]);
  });

  it('4 / 5 / 9 / 10 levels below give ×1 / 5/6 / 1/6 / 0, one sixth less for each level in between', () => {
    expect([4, 5, 9, 10, 30].map(lowShare)).toEqual([1, 5 / 6, 1 / 6, 0, 0]);
    for (const d of [5, 6, 7, 8, 9]) expect(lowShare(d), `${d} below`).toBeCloseTo((10 - d) / 6, 12); // BACKLOG 74: every step
    expect(killExp(12, 'mob', 16)).toBe(58);
    expect(killExp(12, 'mob', 17)).toBe(Math.round(58 * 5 / 6));
    expect(killExp(12, 'mob', 21)).toBe(Math.round(58 / 6));
    expect(killExp(12, 'mob', 22)).toBe(0);
    expect(killExp(30, 'mob', 1)).toBe(Math.round(need(30) / 26)); // higher monsters give the full amount
  });
});

describe('kills and first clears', () => {
  it('a kill gives its EXP; posts, props and the 修炼场 give none', () => {
    const m = mon('slime'); expect(m.lv).toBe(1);
    kill(m, 1);
    expect(save.exp).toBe(10); expect(runStats().expGain).toEqual({ kill: 10, first: 0 });
    killed(makeMon('prop', 300, 222)); killed(makeMon('dummy', 300, 222));
    expect(save.exp).toBe(10);
    game.dojo = {} as typeof game.dojo; killed(mon('slime')); game.dojo = null;
    expect(save.exp).toBe(10);
  });

  it('an elite and a boss give ×5 and ×20 of their level', () => {
    const g = mon('golem'); kill(g, 1); expect(save.exp).toBe(10 * 5);
    save.exp = 0; save.lv = 4;
    const b = makeMon('boss', 300, 222, 'hawk'); expect(b.lv).toBe(4);
    kill(b, 1);
    expect(save.lv * 1000 + save.exp).toBe(gainedTo(4, 0, Math.round(need(4) / 26) * 20));
  });

  it('small monsters: the entry level in the first room, +1 in the second, +2 in the boss room; a boss its own', () => {
    fresh({ cleared: 1, lv: 5 }, 1);
    expect(mon('bandit').lv).toBe(5);
    enterRoom(1); expect(mon('bandit').lv).toBe(6);
    enterRoom(rooms().length - 1); expect(mon('bandit').lv).toBe(7);
    expect(makeMon('boss', 300, 222).lv).toBe(8);
    expect(DEFAULT_DATA.bosses.baul.lv).toBe(20);
  });

  it('the first clear gives firstExp once, at the result; a replay gives none', () => {
    const toResult = (): void => {
      enterRoom(rooms().length - 1); W.ents = []; Object.assign(game, { wave: 99, cleared: true, doorOpen: true });
      W.hero!.x = ROOM.w - 50; tick(STEP);
    };
    toResult();
    expect(game.mode).toBe('result');
    expect(runStats().expGain.first).toBe(880);
    expect(save.lv).toBe(3); // 880 EXP from Lv1: 264 to Lv2, 336 to Lv3, 280 left
    expect(save.exp).toBe(280);
    resetRun(); toResult();
    expect(runStats().expGain.first).toBe(0);
    expect([save.lv, save.exp]).toEqual([3, 280]);
  });
});

/** Level × 1000 + EXP after gaining `n` from level `lv` with `exp`. */
function gainedTo(lv: number, exp: number, n: number): number {
  let L = lv, x = exp + n; while (x >= need(L)) { x -= need(L); L++; } return L * 1000 + x;
}

describe('levelling up', () => {
  it('a level up fills HP and MP, counts in stats, is not a lock; extra EXP carries over', () => {
    const h = W.hero!; h.hp = 10; h.mp = 0;
    const lock = runStats().maxLock;
    expect(gainExp(need(1) + need(2) + 7, 'kill')).toBe(2);
    expect([save.lv, save.exp]).toEqual([3, 7]);
    expect([h.hp, h.mp]).toEqual([h.maxHp, h.maxMp]);
    expect(W.nums.filter((n) => n.kind === 'lvup' && n.v === '升级')).toHaveLength(1); // two levels at once: one 升级
    for (let i = 0; i < 60; i++) tick(STEP);
    expect(runStats().maxLock).toBe(lock);
    const st = runStats(); expect(st.lvUps).toBe(2); expect(st.lv).toEqual({ start: 1, now: 3 });
    expect(W.parts.some((p) => p.t === 'ringfx')).toBe(false); // the ring is gone after 0.6 s
  });

  it('the hero keeps acting through a level up', () => {
    const h = W.hero!; press('atk'); tick(STEP); const mv = h.mkey;
    gainExp(need(1), 'kill'); tick(STEP);
    expect(mv).toBeTruthy(); expect(h.mkey).toBe(mv);
  });

  it('stops at Lv 50: no more EXP, the bar shows full', () => {
    setLevel(49); gainExp(need(49) * 3, 'kill');
    expect([save.lv, save.exp]).toEqual([50, 0]);
    gainExp(10000, 'kill');
    expect([save.lv, save.exp]).toEqual([50, 0]);
  });

  it('the recap says the level reached when this trip went up one', () => {
    const at = { name: '诺瓦', dungeon: '黑泥洼', boss: '老霍克' };
    expect(recapLines(runStats(), at).some((l) => l.includes('升到了'))).toBe(false);
    gainExp(need(1), 'kill');
    const lines = recapLines({ ...runStats(), litWho: ['hock'] }, at);
    expect(lines[1]).toBe('点亮了老霍克。'); expect(lines[2]).toBe('这一趟升到了 Lv 2。');
  });
});

describe('what a level gates', () => {
  it('Lv 4 cannot enter 旧矿坑, Lv 5 can', () => {
    fresh({ cleared: 1, lv: 4 });
    expect(unlocked(1)).toBe(false); expect(needsLv(1)).toBe(true);
    save.lv = 5; expect(unlocked(1)).toBe(true);
  });

  it('at Lv 3 旋刃 is learned but not cast; at Lv 5 it is', () => {
    fresh({ cleared: 2, lv: 20 });
    setLevel(3);
    expect(learned('spin')).toBe(true); expect(knows('spin')).toBe(false);
    expect(cast('spin')).toBeNull();
    setLevel(5); expect(cast('spin')).toBe('spin');
  });

  it('both auto-fighters never press a skill above the level', () => {
    for (const style of ['fast', 'walk'] as const) {
      fresh({ cleared: 2, lv: 3 }); bot.skillRate = 1; W.hero!.mp = W.hero!.maxMp;
      setBot(true, style); nextWave();
      for (let i = 0; i < 60 * 20; i++) tick(STEP);
      const used = runStats().moves;
      expect(used.spin?.uses ?? 0, style).toBe(0);
      expect((used.rise?.uses ?? 0) + (used.meteor?.uses ?? 0) + (used.arc?.uses ?? 0), style).toBeGreaterThan(0);
      setBot(false);
    }
  });
});

describe('old saves (SPEC M3.5 13.)', () => {
  it('a save without a level gets one from its first clears, EXP 0', () => {
    expect([0, 1, 2, 3, 4, 5].map(lvFromCleared)).toEqual([1, 5, 9, 13, 17, 20]);
    for (const [c, lv] of [[0, 1], [3, 13], [5, 20]]) {
      Object.assign(save, newSave(), { cleared: c, exp: 99 }); delete (save as Partial<Save>).lv;
      fixSave(); expect([save.lv, save.exp]).toEqual([lv, 0]);
    }
    Object.assign(save, newSave(), { cleared: 3, lv: 7, exp: 40 }); fixSave();
    expect([save.lv, save.exp]).toEqual([7, 40]); // a saved level is kept
  });

  it('every character of an old roster gets its own level', () => {
    const old = (cleared: number) => { const s = { ...newSave(), started: true, cleared } as Partial<Save>; delete s.lv; delete s.exp; return s; };
    roster.data = migrate(old(3)); roster.data.slots[1] = old(5) as Save; roster.data.slots[2] = { ...newSave(), started: true, cleared: 2, lv: 11, exp: 5 };
    useSlot(0); expect(save.lv).toBe(13);
    useSlot(1); expect(save.lv).toBe(20);
    useSlot(2); expect([save.lv, save.exp]).toEqual([11, 5]);
    useSlot(null);
  });
});
