// BACKLOG 127 (SPEC M5 2., docs/CLASS.md 难度): 普通, 冒险 and 王者. 冒险 opens on a dungeon once it is first-cleared, 王者
// once it is cleared on 冒险, each dungeon on its own; the select screen's notes (先用普通打通。 / 先用冒险打通。 before any
// other); monsters and bosses: level +, HP and attack ×, 王者's gap between moves × 0.75 (Q151; was 0.85), wind-ups, warnings, hit boxes
// and armor unchanged; gold ×; first-clear EXP and the story only on the (普通) first clear; 玛格 can still be freed on a
// 冒险 replay; M4 saves load as 普通 with nothing cleared on 冒险; the enhance price × (1 + lvCost × the weapon's level).
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, ROOM } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, DIFF_IDS, type DiffId } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { enterRoom, resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { go, hitTarget, makeMon } from '../../src/logic/combat';
import { fixSeed, overrideRandom } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { fixSave, forgeOnce, forgeRate, goldCost, weaponLv, wornEntry } from '../../src/logic/gear';
import { cdOf } from '../../src/logic/walk';
import { dropLoot } from '../../src/logic/loot';
import { lockNote } from '../../src/logic/chapter';
import { propsInRoom } from '../../src/logic/props';
import { recapLines } from '../../src/logic/recap';
import { diffLabel, diffLock, diffOpenAll, diffOpenTo, diffTabsShown, dungeonNote, markDiffWon, startDiff } from '../../src/logic/difficulty';
import { fill, TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

const CRYPT = 7;
function fresh(cleared = 0, extra: Partial<typeof save> = {}): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared, started: true }, extra);
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dojo: null, train: null });
  fixSeed(127); resetRun();
}
beforeEach(() => fresh());
afterEach(() => { fixSeed(null); overrideRandom(null); });
const run = (sec: number, each?: () => boolean | void): number => { let t = 0; while (t < sec) { tick(STEP); t += STEP; if (each?.()) break; } return t; };
/** A run of dungeon `i` on difficulty `d` (as startGame does it). */
function onRun(i: number, d: DiffId): void { resetRun(); game.dungeon = i; game.diff = d; }

describe('which difficulty is open where', () => {
  it('普通 always; 冒险 once this dungeon is first-cleared; 王者 once it is cleared on 冒险; each dungeon on its own', () => {
    fresh(3);
    expect(diffOpenAll().slice(0, 5)).toEqual(['adventure', 'adventure', 'adventure', 'normal', 'normal']);
    save.diff.won[1] = 1; save.diff.won[2] = 2;
    expect(diffOpenAll().slice(0, 4)).toEqual(['adventure', 'king', 'king', 'normal']);
    expect(diffOpenTo(0)).toBe('adventure');
  });

  it('clearing on 冒险 opens 王者 there (the result, for real); a 王者 clear keeps it; 普通 replays change nothing', () => {
    fresh(3, { lv: 20 });
    const toResult = (): void => {
      enterRoom(rooms().length - 1); W.ents = []; Object.assign(game, { wave: 99, cleared: true, doorOpen: true });
      W.hero!.x = ROOM.w - 50; tick(STEP);
    };
    onRun(2, 'normal'); toResult(); expect(game.mode).toBe('result'); expect(save.diff.won).toEqual({});
    onRun(2, 'adventure'); toResult(); expect(save.diff.won).toEqual({ 2: 1 }); expect(diffOpenTo(2)).toBe('king');
    expect(runStats().expGain.first).toBe(0); // first-clear EXP only on the 普通 first clear
    expect(game.first).toBe(false);
    onRun(2, 'king'); toResult(); expect(save.diff.won).toEqual({ 2: 2 });
    onRun(2, 'adventure'); markDiffWon(); expect(save.diff.won).toEqual({ 2: 2 }); // never goes down
    expect(diffOpenTo(1)).toBe('adventure'); // each on its own
  });

  it('a run plays the picked tab only where it is open (a first clear is always 普通)', () => {
    fresh(3); save.diff.cur = 'adventure';
    expect([startDiff(0), startDiff(2), startDiff(3)]).toEqual(['adventure', 'adventure', 'normal']);
    save.diff.cur = 'king'; save.diff.won[0] = 1;
    expect([startDiff(0), startDiff(1)]).toEqual(['king', 'normal']);
    fresh(0); save.diff.cur = 'king'; expect(startDiff(0)).toBe('normal');
  });

  it('the tab row shows once the first dungeon is first-cleared', () => {
    fresh(0); expect(diffTabsShown()).toBe(false);
    fresh(1); expect(diffTabsShown()).toBe(true);
  });
});

describe('the select screen notes (docs/STORY.md 难度（选地下城）)', () => {
  it('先用普通打通。 / 先用冒险打通。, word for word, and before any other note (the level too)', () => {
    expect([TXT.select.needDiff.adventure, TXT.select.needDiff.king]).toEqual(['先用普通打通。', '先用冒险打通。']);
    expect(TXT.select.diff).toBe('难度');
    expect(DIFF_IDS.map((d) => W.D.difficulty[d].name)).toEqual(['普通', '冒险', '王者']);
    fresh(1, { lv: 1 }); // 旧矿坑 needs a higher level
    expect(lockNote(1)).toBe(fill(TXT.level.need, { 等级: W.D.dungeons[1].lv }));
    expect(dungeonNote(1, 'normal')).toBe(lockNote(1));
    expect(dungeonNote(1, 'adventure')).toBe('先用普通打通。');
    expect(dungeonNote(4, 'adventure')).toBe('先用普通打通。'); // not its turn yet: the difficulty note still comes first
    expect(dungeonNote(0, 'adventure')).toBeNull();
    expect(dungeonNote(0, 'king')).toBe('先用冒险打通。');
    save.diff.won[0] = 1; expect(dungeonNote(0, 'king')).toBeNull();
    expect(diffLock(0, 'normal')).toBeNull();
  });
});

describe('monsters and bosses on each difficulty', () => {
  const spawn = (d: DiffId, kind: 'slime' | 'boss'): Mon => { onRun(2, d); return makeMon(kind, 300, 222); };
  it('level + lv, HP × hp and attack × atk on the 普通 numbers (small monsters and the boss)', () => {
    fresh(3);
    for (const kind of ['slime', 'boss'] as const) {
      const n = spawn('normal', kind);
      for (const d of ['adventure', 'king'] as const) {
        const X = W.D.difficulty[d], m = spawn(d, kind);
        expect([m.lv, m.maxHp, m.hp, m.atk], `${kind} ${d}`).toEqual([n.lv + X.lv, Math.round(n.maxHp * X.hp), Math.round(n.maxHp * X.hp), Math.round(n.atk * X.atk)]);
      }
    }
    const B = W.D.bosses[W.D.dungeons[2].boss], k = spawn('king', 'boss');
    expect([k.lv, k.maxHp]).toEqual([B.lv + 4, Math.round(B.hp * 2.4)]); // bosses.json's HP, × hp (Q151: 2.2 → 2.4)
  });

  it('王者: the gap between moves × 0.75 (Q151: 0.85 → 0.75) (冒险 and 普通 unchanged); props and the training post never change', () => {
    overrideRandom(() => 0.5);
    const A = W.D.monsters.slime.attacks.bite, mid = (A.cd![0] + A.cd![1]) / 2;
    onRun(2, 'normal'); expect(cdOf(A)).toBeCloseTo(mid, 9);
    onRun(2, 'adventure'); expect(cdOf(A)).toBeCloseTo(mid, 9);
    onRun(2, 'king'); expect(cdOf(A)).toBeCloseTo(mid * 0.75, 9);
    const p = makeMon('prop', 300, 222), dm = makeMon('dummy', 300, 222);
    expect([p.lv, dm.lv]).toEqual([0, 0]);
  });

  it('wind-ups, rage wind-ups, warnings, hit boxes and armor are the same data on every difficulty, and play out the same', () => {
    // every monster and boss of every dungeon spawned on 王者: the data is untouched
    fresh(10);
    for (const d of DIFF_IDS) for (let i = 0; i < W.D.dungeons.length; i++) {
      onRun(i, d); makeMon('boss', 300, 222);
      for (const k of Object.keys(W.D.monsters)) makeMon(k as 'slime', 300, 222);
    }
    expect(W.D).toEqual(DEFAULT_DATA);
    // in play: every real boss's every move stays in its wind-up just as long on each difficulty
    const times: Record<string, number[]> = {};
    for (const d of DIFF_IDS) for (const [bid, B] of Object.entries(W.D.bosses)) for (const mv of Object.keys(B.attacks)) {
      onRun(2, d); game.wave = 99; game.god = true;
      const h = W.hero!; h.x = 200; h.y = 222;
      const b = makeMon('boss', 420, 222, bid); b.state = 'idle'; b.inv = 0; b.cd = 99; W.ents.push(b); game.boss = b;
      go(b, 'wind'); b.mv = mv; b.cdir = b.face;
      (times[`${bid}.${mv}`] ??= []).push(run(4, () => b.state !== 'wind'));
    }
    expect(Object.keys(times).length).toBeGreaterThanOrEqual(40); expect(Object.values(times).filter(([a]) => a > 0.3).length).toBeGreaterThan(30);
    for (const [k, [a, b, c]] of Object.entries(times)) { expect(b, k).toBeCloseTo(a, 6); expect(c, k).toBeCloseTo(a, 6); }
  });

  it('EXP for a kill follows the higher level (the level is what killExp reads)', () => {
    fresh(3);
    onRun(2, 'normal'); const n = makeMon('slime', 300, 222).lv;
    onRun(2, 'king'); expect(makeMon('slime', 300, 222).lv).toBe(n + 4);
  });
});

describe('gold', () => {
  it('× gold for small monsters and bosses (rounded, then split into the coins as before)', () => {
    fresh(3);
    for (const kind of ['slime', 'boss'] as const) for (const d of DIFF_IDS) {
      overrideRandom(() => 0.5);
      onRun(2, d); const e = makeMon(kind, 300, 222); W.items = [];
      dropLoot(e);
      const coins = W.items.filter((it) => it.k === 'gold'), total = coins.reduce((s, it) => s + it.v, 0);
      const G = kind === 'boss' ? W.D.bosses[e.bid].gold : W.D.monsters.slime.gold, raw = Math.floor(0.5 * (G[1] - G[0] + 1)) + G[0];
      const gv = Math.round(raw * W.D.difficulty[d].gold), n = kind === 'boss' ? 8 : Math.min(3, 1 + Math.floor(gv / 10));
      expect(total, `${kind} ${d}`).toBe(n * Math.max(1, Math.ceil(gv / n)));
    }
  });
});

describe('the story only on the first clear; 玛格 on a 冒险 replay', () => {
  const mag = (): Mon | undefined => propsInRoom().find((e) => e.prop!.kind === 'captive' && e.prop!.who === 'mag');
  it('a 冒险 replay of 审判庭地牢 with 玛格 still bound: she is there, the boss is a star shade, the first interrupt of 处刑斩 frees her', () => {
    fresh(CRYPT + 1, { lv: 34, branch: 'blood', finished: true });
    onRun(CRYPT, 'adventure');
    skipToRoom(rooms().length - 1);
    const b = game.boss!; for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
    expect(b.shade).toBe(true); expect(b.lv).toBe(W.D.bosses.victor.lv + 2);
    expect(mag()?.state).toBe('idle');
    const h = W.hero!; game.god = true;
    b.x = 520; b.cd = 99; b.state = 'idle'; h.x = 480; h.y = b.y; b.brkCd = 0; b.phase = 1; go(b, 'wind'); b.mv = 'execute'; b.cdir = b.face; tick(STEP);
    expect(hitTarget(h, b, W.D.moves.atk3.hits![0], h.x)).toBe(true); expect(b.state).toBe('interrupted');
    expect(save.flags.rescued.mag).toBe(true);
  });
});

describe('the HUD and the result (docs/STORY.md 难度、结算（M5）)', () => {
  it('普通 writes nothing; 冒险 and 王者 their name after the time and in the result\'s first sentence', () => {
    expect([diffLabel('normal'), diffLabel('adventure'), diffLabel('king')]).toEqual(['', '冒险', '王者']);
    expect(fill(TXT.hudDiff, { 难度: '冒险' })).toBe(' · 冒险');
    const st = { time: 95, litWho: [], bossInterrupts: 0, falls: 0, forgot: [], tripLoot: [], maxCombo: 0, dmgTaken: 0 };
    expect(recapLines(st, { name: '阿星', dungeon: '星阶', boss: '赛琳娜', diff: '冒险' })[0]).toBe('阿星进入星阶（冒险），1:35后归来。');
    expect(recapLines(st, { name: '阿星', dungeon: '星阶', boss: '赛琳娜', diff: '' })[0]).toBe('阿星进入星阶，1:35后归来。');
  });
});

describe('the save', () => {
  it('a fresh save is 普通 with nothing cleared on 冒险; an M4 save (no diff) loads the same and its first clears have 冒险 open', () => {
    expect(newSave().diff).toEqual({ cur: 'normal', won: {} });
    fresh(10); delete (save as { diff?: unknown }).diff; fixSave();
    expect(save.diff).toEqual({ cur: 'normal', won: {} });
    expect(diffOpenAll().every((d) => d === 'adventure')).toBe(true);
  });
  it('broken entries are dropped', () => {
    fresh(10); (save as unknown as { diff: unknown }).diff = { cur: 'hell', won: { 0: 1, 1: 3, 99: 2, x: 1, 2: 2 } }; fixSave();
    expect(save.diff).toEqual({ cur: 'normal', won: { 0: 1, 2: 2 } });
  });
});

describe('the enhance price (SPEC M5 2., Q40)', () => {
  const wear = (id: number): void => { save.bag = [{ id, lv: 0, fails: 0 }]; save.worn.weapon = 0; };
  it('cost × next level × (1 + lvCost × the weapon\'s level) at Lv1, Lv20 and Lv40', () => {
    fresh(); save.flags.rescued.bruno = true;
    expect(W.D.enhance.lvCost).toBe(0.05);
    for (const [id, need] of [[0, 1], [109, 20], [217, 40]] as const) {
      wear(id); expect(W.D.equipment[id].lv).toBe(need);
      for (let lv = 0; lv < 12; lv++) expect(goldCost(lv), `Lv${need} +${lv}`).toBe(Math.round(W.D.enhance.cost * (lv + 1) * (1 + 0.05 * need)));
    }
    expect(W.D.enhance.cost).toBe(140); // BACKLOG 139 (SPEC example 150)
    wear(217); expect([goldCost(0), goldCost(11)]).toEqual([420, 5040]); // at 150: 450, 5400
  });
  it('the rates and the pity are as before; 200 presses on a Lv40 weapon never lose a level', () => {
    fresh(); save.flags.rescued.bruno = true; wear(217);
    expect([forgeRate(5, 0), forgeRate(5, 3)]).toEqual([0.7, 1]);
    save.gold = 1e9; let last = 0;
    fixSeed(9);
    for (let i = 0; i < 200; i++) { forgeOnce(); const lv = weaponLv(); expect(lv).toBeGreaterThanOrEqual(last); last = lv; }
    expect(last).toBe(W.D.enhance.max); expect(wornEntry('weapon')!.fails).toBe(0);
  });
});
