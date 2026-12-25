// BACKLOG 104 (SPEC M4 2.): the chapter 2 framework. The chapter 2 dungeons come with their own tasks (107, 109, 111,
// 118, 119), so this uses test data: 王道关 (needs 第一章结尾 and a master; 雷纳德's star core teaches by branch) and
// 星阶 (needs 觉醒), each a copy of 黄铜大厅's rooms and boss.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP, inert } from '../../src/logic/consts';
import { clone, dataIssues, DEFAULT_DATA, type GameData } from '../../src/logic/data';
import { game, W, save, newSave, type Save } from '../../src/logic/state';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms, unlocked } from '../../src/logic/rooms';
import { hitTarget } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { learned } from '../../src/logic/absorb';
import { fixSave } from '../../src/logic/gear';
import { changeBranch, resultNext } from '../../src/logic/train';
import { fixFlags } from '../../src/logic/flags';
import { lakeOpen, lakeShown } from '../../src/logic/lake';
import { ch2Shown, chapterDungeons, chapterNow, gateWaits, guide2Key, lastCh1, lockNote, unmetNeed } from '../../src/logic/chapter';
import { guideKey, townView } from '../../src/logic/town';
import { cardLines } from '../../src/logic/roster';
import { loadSave, ROSTER_KEY } from '../../src/ui/persist';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

/** Test data: the five chapter 1 dungeons, then 王道关 and 星阶 (and their bosses) as SPEC M4 writes them. */
function ch2Data(): GameData {
  const D = clone(DEFAULT_DATA), hall = D.dungeons[4];
  D.dungeons = D.dungeons.filter((d) => d.chapter === 1); // the real 王道关 (BACKLOG 107) gives way to the test one
  D.bosses.reynard = { ...clone(D.bosses.baul), name: '雷纳德', skill: { blood: 'bloodRush', rune: 'requiem', saint: 'rift' }, rescues: null, seat: undefined };
  D.bosses.selene = { ...clone(D.bosses.baul), name: '赛琳娜', skill: null, rescues: null, seat: undefined };
  const room = () => [...clone(hall.rooms.slice(0, -1)), [[['boss', 1]]]] as GameData['dungeons'][number]['rooms'];
  D.dungeons.push({ name: '王道关', chapter: 2, boss: 'reynard', lv: 20, firstExp: 6000, drops: { tiers: [20] }, need: { ch1End: true, branch: true }, rooms: room() });
  D.dungeons.push({ name: '星阶', chapter: 2, boss: 'selene', lv: 35, firstExp: 9000, drops: { tiers: [20] }, need: { awakened: true }, rooms: room() });
  return D;
}
const KING = 5, STAIR = 6;

function fresh(o: Partial<Save> = {}, data: GameData = ch2Data()): void {
  W.D = data;
  Object.assign(save, newSave(), o); fixSave();
  Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon: 0, dojo: null, train: null });
  fixSeed(104); resetRun();
}
/** A save at 第一章结尾: all five chapter 1 dungeons cleared, Lv 20, with a master (or not). */
const ch1End = (o: Partial<Save> = {}): Partial<Save> => ({ cleared: 5, lv: 20, finished: true, started: true, branch: 'blood', ...o });
/** Flags merged over a clean set. */
const flags = (o: Partial<Save['flags']>): Save['flags'] => ({ ...newSave().flags, ...o });

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); W.D = clone(DEFAULT_DATA); });

describe('the test data', () => {
  it('passes the data checks (a by-branch star core, chapter and need)', () => {
    expect(dataIssues(ch2Data())).toEqual([]);
    expect(chapterDungeons(1)).toEqual([0, 1, 2, 3, 4]); expect(chapterDungeons(2)).toEqual([KING, STAIR]); expect(lastCh1()).toBe(4);
  });
  it('rejects a chapter 2 dungeon before a chapter 1 one, and a by-branch skill of the wrong branch', () => {
    const D = ch2Data(); D.dungeons.splice(2, 0, D.dungeons.splice(KING, 1)[0]);
    expect(dataIssues(D).join('\n')).toMatch(/第一章的地下城要排在第二章前面/);
    const E = ch2Data(); (E.bosses.reynard.skill as Record<string, string>).blood = 'rift';
    expect(dataIssues(E).join('\n')).toMatch(/不是这一派的/);
  });
  it('the real data: chapter 1 is the five dungeons, then 王道关 (BACKLOG 107), 星塔 (BACKLOG 109) and 审判庭地牢 (BACKLOG 111); at 第一章结尾 chapter 2 shows', () => {
    fresh(ch1End(), clone(DEFAULT_DATA));
    expect(DEFAULT_DATA.dungeons.map((d) => d.chapter)).toEqual([1, 1, 1, 1, 1, 2, 2, 2, 2, 2, 3]); // 天洞 (BACKLOG 162), 星塔 (BACKLOG 109), 审判庭地牢 (BACKLOG 111), 星阶 (BACKLOG 118), 观星台 (BACKLOG 119)
    expect(ch2Shown()).toBe(true); expect(chapterNow()).toBe(2); expect(guideKey(save)).toBe('town.ch2');
    expect(cardLines(save, 0).progress).toBe('第二章 · 打通 0/5 座');
  });
});

describe('entering', () => {
  it('王道关 opens only with 第一章结尾 and a master; 星阶 needs 觉醒', () => {
    fresh({ cleared: 5, lv: 20, finished: false, branch: 'blood' });
    expect(unmetNeed(KING)).toBe('ch1End'); expect(unlocked(KING)).toBe(false); expect(ch2Shown()).toBe(false);
    fresh(ch1End({ branch: null }));
    expect(unmetNeed(KING)).toBe('branch'); expect(unlocked(KING)).toBe(false); expect(ch2Shown()).toBe(true);
    fresh(ch1End());
    expect(unmetNeed(KING)).toBeNull(); expect(unlocked(KING)).toBe(true); expect(chapterNow()).toBe(2);
    fresh(ch1End({ cleared: STAIR, lv: 40 }));
    expect(unmetNeed(STAIR)).toBe('awakened'); expect(unlocked(STAIR)).toBe(false);
    fresh(ch1End({ cleared: STAIR, lv: 40, flags: flags({ awakened: true }) }));
    expect(unlocked(STAIR)).toBe(true);
  });

  it('the lock notes say what is missing and where (BACKLOG 231): the dungeon before it; 先去训练场拜师。; 玛格, Lv 35, the 镜湖 over the level; then 需要 Lv', () => {
    fresh(ch1End({ branch: null, lv: 12 }));
    expect(lockNote(KING)).toBe(TXT.select.needBranch); expect(TXT.select.needBranch).toBe('先去训练场拜师。');
    expect(lockNote(STAIR)).toBe(`先打通${W.D.dungeons[STAIR - 1].name}。`);
    fresh(ch1End({ lv: 12 }));
    expect(lockNote(KING)).toBe('需要 Lv 20');
    fresh(ch1End({ cleared: STAIR, lv: 30 }));
    expect(lockNote(STAIR)).toBe('Lv35 以后去落星镇的「镜湖」'); save.lv = 35; expect(lockNote(STAIR)).toBe('先去落星镇的「镜湖」');
    fresh(ch1End({ cleared: STAIR, lv: 30, flags: flags({ awakened: true }) }));
    expect(lockNote(STAIR)).toBe('需要 Lv 35');
    // the real data: once 星塔 is beaten 玛格 is away, and 星阶 waits for her (not before: she is still in town)
    const real = clone(DEFAULT_DATA), stairs = real.dungeons.findIndex((d) => d.need?.awakened);
    fresh(ch1End({ cleared: 6, lv: 40 }), real); expect(lockNote(stairs)).toBe('先打通审判庭地牢。'); expect(lockNote(stairs + 1)).toBe('先打通星阶。');
    save.cleared = 7; expect(lockNote(stairs)).toBe('先救出玛格（审判庭地牢）'); expect(lockNote(stairs + 1)).toBe('先打通星阶。');
    save.cleared = 8; save.flags.rescued.mag = true; expect(lockNote(stairs)).toBe('先去落星镇的「镜湖」'); save.lv = 34; expect(lockNote(stairs)).toBe('Lv35 以后去落星镇的「镜湖」');
    expect(TXT.select.groups).toEqual(['第一章《落星边境》', '第二章《冬至》', '终幕《天洞》']);
  });

  it('only 黄铜大厅\'s first clear leads to the gate scene; a chapter 2 clear goes back to town', () => {
    fresh({ cleared: 4, lv: 19 }); game.dungeon = 4; expect(resultNext()).toBe('gate');
    fresh(ch1End()); game.dungeon = KING; expect(resultNext()).toBe('town');
  });
});

describe('the card on the character pick', () => {
  it('第一章 · 打通 n/5 座 → 第二章 · 打通 n/2 座 (the data has two here) → 终幕《天洞》 → 已通关 (BACKLOG 167)', () => {
    fresh({ cleared: 3, started: true });
    expect(cardLines(save, 0).progress).toBe('第一章 · 打通 3/5 座');
    fresh(ch1End());
    expect(cardLines(save, 0).progress).toBe('第二章 · 打通 0/2 座');
    fresh(ch1End({ cleared: STAIR }));
    expect(cardLines(save, 0).progress).toBe('第二章 · 打通 1/2 座');
    fresh(ch1End({ cleared: STAIR + 1, beat: true }));
    expect(cardLines(save, 0).progress).toBe('终幕《天洞》');
    fresh(ch1End({ cleared: STAIR + 1, beat: true, over: true }));
    expect(cardLines(save, 0).progress).toBe('已通关');
  });
  it('`beat` without 第一章结尾 is dropped (a broken save)', () => {
    fresh({ cleared: 3, beat: true }); expect(save.beat).toBe(false);
  });
});

/** Beats the current dungeon's boss on its first clear (as learn.test.ts does) and waits for the star core to be absorbed. */
function beatBoss(): void {
  skipToRoom(rooms().length - 1);
  const b = game.boss!; W.hero!.inv = 999;
  const fin = (m: Mon): void => { for (let i = 0; i < 600 && m.state === 'spawn'; i++) tick(STEP); m.hp = 1; hitTarget(W.hero!, m, { mult: 1 }, W.hero!.x); };
  for (let i = 0; i < 600 && b.state === 'spawn'; i++) tick(STEP);
  W.hero!.x = b.x - 40; W.hero!.y = b.y;
  fin(b); for (const m of W.ents) if (!m.dead && !inert(m.kind)) fin(m);
  for (let i = 0; i < 60 * 40 && !game.card; i++) { tick(STEP); for (const m of W.ents) if (!m.dead && !inert(m.kind) && m.kind !== 'boss') fin(m); }
}

describe('star cores by branch', () => {
  it('雷纳德\'s core teaches 血刃 饮血突进; after a test-stage 转职 to 剑圣 it is 裂空波', () => {
    fresh(ch1End()); W.D.hero.test = true; /* off in what players get since BACKLOG 191 */ game.dungeon = KING; resetRun();
    expect(learned('bloodRush')).toBe(false);
    beatBoss();
    expect(game.card?.key).toBe('bloodRush'); expect(learned('bloodRush')).toBe(true); expect(save.bar).toContain('bloodRush');
    save.cleared = KING + 1; game.learned = null;
    expect(learned('bloodRush')).toBe(true); expect(learned('rift')).toBe(false); expect(learned('requiem')).toBe(false);
    expect(changeBranch('saint')).toBe(true);
    expect(learned('rift')).toBe(true); expect(learned('bloodRush')).toBe(false); expect(save.bar).toContain('rift'); expect(save.bar).not.toContain('bloodRush');
  });
  it('before the first clear none of the three is learned, whatever the branch', () => {
    for (const b of ['blood', 'rune', 'saint'] as const) {
      fresh(ch1End({ branch: b }));
      for (const k of ['bloodRush', 'requiem', 'rift'] as const) expect(learned(k), `${b} ${k}`).toBe(false);
    }
  });
});

describe('落星镇指路（第二章）', () => {
  // the real data's bosses for the steps (星塔 赛勒斯, 审判庭地牢 维克多, 星阶 赛琳娜): test data with all five
  function fullCh2(): GameData {
    const D = ch2Data(), copy = D.dungeons[KING];
    for (const [i, boss] of [[6, 'cyrus'], [7, 'victor'], [8, 'selene'], [9, 'augustine']] as const) {
      if (!D.bosses[boss]) D.bosses[boss] = { ...clone(D.bosses.baul), skill: null, rescues: null, seat: undefined };
      D.dungeons[i] = { ...clone(copy), name: boss, boss, need: undefined };
    }
    return D;
  }
  const at = (cleared: number, o: Partial<Save> = {}): string => { fresh(ch1End({ cleared, ...o }), fullCh2()); return guideKey(save); };

  it('each step by its condition, newest first', () => {
    expect(at(5, { branch: null, lv: 20 })).toBe('town.pick'); // no master: M3.6's line
    expect(at(5, { branch: null, lv: 19 })).toBe('town.lv');
    expect(at(5)).toBe('town.ch2');
    expect(at(6)).toBe('town.d6');
    expect(at(7)).toBe('town.d7');
    expect(at(8, { lv: 34, flags: flags({ rescued: { mag: true } }) })).toBe('town.d8Lv');
    expect(at(8, { lv: 35, flags: flags({ rescued: { mag: true } }) })).toBe('town.d8');
    expect(at(8, { lv: 35, flags: flags({ rescued: { mag: true }, awakened: true }) })).toBe('town.awake');
    expect(at(9, { lv: 38, flags: flags({ rescued: { mag: true }, awakened: true }) })).toBe('town.d9');
    expect(at(10, { lv: 40, beat: true, flags: flags({ rescued: { mag: true }, awakened: true }) })).toBe('town.hole'); // BACKLOG 167
    expect(at(10, { lv: 39, beat: true, flags: flags({ rescued: { mag: true }, awakened: true }) })).toBe('town.holeLv');
    expect(at(10, { lv: 42, beat: true, over: true, flags: flags({ rescued: { mag: true }, awakened: true }) })).toBe('town.done');
    expect(guide2Key(save)).toBeNull();
  });

  it('who says it: 皮普 for d6, d7, d8; 玛格 for the rest', () => {
    const who = (cleared: number, o: Partial<Save> = {}): string => { at(cleared, o); return townView(save).guide.who; };
    expect(who(5)).toBe('mag'); expect(who(6)).toBe('pip'); expect(who(7)).toBe('pip');
    expect(who(8, { lv: 34, flags: flags({ rescued: { mag: true } }) })).toBe('mag');
    expect(who(8, { lv: 35, flags: flags({ rescued: { mag: true } }) })).toBe('pip');
    expect(townView(save).guide.text).toBe('冬至之前，你得先知道自己有多亮。去镜湖找奥娜。');
  });

  it('玛格 is not in town from 星塔\'s clear until she is rescued', () => {
    const magIn = (cleared: number, o: Partial<Save> = {}): boolean => { at(cleared, o); return townView(save).people.some((p) => p.id === 'mag'); };
    expect(magIn(5)).toBe(true); expect(magIn(6)).toBe(true);
    expect(magIn(7)).toBe(false);
    expect(magIn(8, { flags: flags({ rescued: { mag: true } }) })).toBe(true);
    expect(townView(save).people.some((p) => p.id === 'pip')).toBe(true);
  });
});

describe('主线不会卡住 (BACKLOG 231)', () => {
  it('黄铜大厅 beaten and the gate never finished: 玛格 points at the gate before anything else, with a master or without; after it, on to 拜师 or 王道关', () => {
    for (const o of [{ branch: null, lv: 19 }, { branch: null, lv: 20 }, { lv: 20 }] as Partial<Save>[]) {
      fresh(ch1End({ finished: false, ...o }), clone(DEFAULT_DATA)); expect([gateWaits(), guideKey(save)]).toEqual([true, 'town.gate']);
      save.finished = true; expect(gateWaits()).toBe(false); expect(guideKey(save)).not.toBe('town.gate');
    }
    fresh({ cleared: 4, lv: 19 }, clone(DEFAULT_DATA)); expect(gateWaits()).toBe(false);
  });
  it('a save past 审判庭地牢 with 玛格 still bound reads with her free; one before it does not; 芬恩, 莉拉 stay for the next visit', () => {
    fresh(ch1End({ cleared: 8, lv: 36 }), clone(DEFAULT_DATA)); fixFlags(); expect(Object.keys(save.flags.rescued)).toEqual(['mag']); expect(lakeOpen()).toBe(true); expect(guideKey(save)).toBe('town.d8');
    fresh(ch1End({ cleared: 7, lv: 36 }), clone(DEFAULT_DATA)); fixFlags(); expect(save.flags.rescued).toEqual({}); expect(lakeShown()).toBe(false);
  });
});

describe('M3.6 saves', () => {
  const load = (s: object): void => {
    // as M3.6 stored it: in the first slot of the roster
    const store: Record<string, string> = { [ROSTER_KEY]: JSON.stringify({ slots: [s, null, null, null, null, null], at: [1000, 0, 0, 0, 0, 0], last: 0, mute: false }) };
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    Object.assign(save, newSave()); loadSave();
  };
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });
  /** An M3.6 save object: no `beat`, no chapter 2 flags. */
  const m36 = (o: object): object => {
    const { beat: _b, flags: f, ...rest } = newSave();
    const { reynard_waited: _r, augustine_heard: _a, awakened: _w, ...oldFlags } = f;
    return { ...rest, flags: oldFlags, started: true, ...o };
  };

  it('mid chapter 1 and at 第一章结尾 with a master: read without errors, progress unchanged, nothing of chapter 2 done', () => {
    W.D = ch2Data();
    load(m36({ cleared: 3, lv: 13, branch: null, flags: { rescued: { hock: true, bruno: true }, cage_broken: true, sat_down: false, invitation: null, seen: ['d1.hock'] } }));
    expect(save).toMatchObject({ cleared: 3, lv: 13, finished: false, beat: false }); expect(save.flags).toMatchObject({ rescued: { hock: true, bruno: true }, cage_broken: true, reynard_waited: null, augustine_heard: 0, awakened: false });
    expect(chapterNow()).toBe(1); expect(cardLines(save, 0).progress).toBe('第一章 · 打通 3/5 座');
    load(m36({ cleared: 5, lv: 21, branch: 'rune', finished: true, flags: { rescued: { hock: true }, cage_broken: false, sat_down: true, invitation: 'kept', seen: [] } }));
    expect(save).toMatchObject({ cleared: 5, lv: 21, branch: 'rune', finished: true, beat: false }); expect(save.flags).toMatchObject({ sat_down: true, invitation: 'kept', awakened: false, reynard_waited: null });
    expect(chapterNow()).toBe(2); expect(unlocked(KING)).toBe(true); expect(guideKey(save)).toBe('town.ch2'); expect(cardLines(save, 0).progress).toBe('第二章 · 打通 0/2 座');
  });
});
