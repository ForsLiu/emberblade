// BACKLOG 168 (SPEC M6 9., 验收 “世界记得的事”): the masters' words, what the people of 落星镇 remember, the interrupts counted.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, newSave, save, W, type Flags, type Save } from '../../src/logic/state';
import { bubbleTime, STORY, storyIssues, PEOPLE } from '../../src/logic/story';
import { arriveTown, guideKey, leaveTown, stepTown, talkKey, TALKS, townView } from '../../src/logic/town';
import { fixFlags } from '../../src/logic/flags';
import { lampCount, TXT } from '../../src/logic/text';
import { hitTarget } from '../../src/logic/combat';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { newInSlot, roster } from '../../src/logic/roster';
import { fixSeed } from '../../src/logic/rng';

const HOLE = DEFAULT_DATA.dungeons.length - 1, VICTOR = DEFAULT_DATA.dungeons.findIndex((d) => d.boss === 'victor');
const lit = (...ids: string[]): Record<string, true> => Object.fromEntries(ids.map((k) => [k, true as const]));
const MASTERS = ['master.blood', 'master.rune', 'master.saint'];
/** A hero past 第二章结尾 who has heard the messages and has nothing to be remembered for. */
const who = (o: Partial<Save> = {}, f: Partial<Flags> = {}): void => {
  leaveTown(); Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 41, branch: 'blood' }, o);
  save.flags = { ...newSave().flags, awakened: true, rescued: lit('mag', 'hock', 'king'), cage_broken: false, seen: ['master.blood', 'lake.shadow', 'talk.kingLit'], ...f };
  Object.assign(save.flags.rescued, lit('bruno', 'tilly', 'lyra', 'amy')); // nobody left behind (their lines have a test of their own, BACKLOG 231)
};
/** The town on screen for `s` seconds; the keys that came up. */
function stand(s: number): string[] {
  const out: string[] = []; for (let i = 0; i < Math.round(s / STEP); i++) { stepTown(save, STEP); const k = townView(save).talk?.key; if (k && k !== out.at(-1)) out.push(k); }
  return out;
}
/** One visit: in, `s` seconds there, out. */
const visit = (s = 12): string[] => { leaveTown(); arriveTown(save); return stand(s); };

beforeEach(() => { fixSeed(168); W.D = clone(DEFAULT_DATA); Object.assign(game, { god: false, dojo: null, train: null, well: null, diff: 'normal' }); who(); });
afterEach(() => { leaveTown(); fixSeed(null); });

describe('a master\'s word, passed on by 皮普', () => {
  it('each branch its own, the first time in town after 第二章结尾, for that stay, once', () => {
    for (const b of ['blood', 'rune', 'saint'] as const) {
      who({ branch: b }, { seen: ['lake.shadow'] }); arriveTown(save); arriveTown(save); // also coming back from a panel
      expect(townView(save).guide).toMatchObject({ key: `master.${b}`, who: 'pip' });
      leaveTown(); arriveTown(save); expect(townView(save).guide.key).toBe('town.hole');
      save.branch = b === 'blood' ? 'rune' : 'blood'; leaveTown(); arriveTown(save); expect(townView(save).guide.key).toBe('town.hole'); // changed branch: the messenger has been
    }
  });
  it('not without a branch, before 第二章结尾, or once 终幕 is over', () => {
    for (const o of [{ branch: null }, { beat: false, cleared: 9 }, { over: true }] as Partial<Save>[]) { who(o, { seen: ['lake.shadow', 'town.over'] }); arriveTown(save); expect(townView(save).guide.key).toBe(guideKey(save)); expect(save.flags.seen.some((k) => MASTERS.includes(k))).toBe(false); }
  });
  it('a new character made next hears none of it: neither the message nor the line that was coming', () => {
    who({ branch: 'rune' }, { seen: ['lake.shadow', 'talk.kingLit'], breaks: 30 }); arriveTown(save); stand(4); expect(townView(save)).toMatchObject({ guide: { key: 'master.rune' }, talk: { key: 'talk.breaks' } });
    newInSlot(1); arriveTown(save); expect(townView(save)).toMatchObject({ guide: { key: 'town.start' }, talk: null }); expect(stand(12)).toEqual([]); roster.cur = null;
  });
  it('奥娜\'s message waits for the next visit, even when a panel is opened and closed', () => {
    who({}, { seen: [] }); arriveTown(save); arriveTown(save); expect(townView(save).guide.key).toBe('master.blood');
    leaveTown(); arriveTown(save); expect(townView(save).guide.key).toBe('town.shadow');
    leaveTown(); arriveTown(save); expect(townView(save).guide.key).toBe('town.hole');
  });
});

it('the first time home after 终幕 皮普 says `town.over` in place of the guide line, ahead of 奥娜\'s, once; 玛格\'s town.done from the next visit (BACKLOG 171)', () => {
  const guide = (): string => { leaveTown(); arriveTown(save); return townView(save).guide.key; };
  who({ over: true, cleared: 11 }, { awakened: true, seen: [] }); expect(guide()).toBe('town.over'); stand(30); expect(townView(save).guide).toMatchObject({ key: 'town.over', who: 'pip' });
  arriveTown(save); expect(townView(save).guide.key).toBe('town.over'); // back from a panel: still that stay
  expect([guide(), guide(), guide()]).toEqual(['town.shadow', 'town.done', 'town.done']);
  who({ over: false }, { awakened: true, seen: ['lake.shadow', 'master.' + save.branch] }); expect(guide()).not.toBe('town.over');
});

describe('落星镇的人记得的事', () => {
  it('the order is the table of docs/STORY.md, and each has its condition', () => {
    const md = fs.readFileSync('docs/STORY.md', 'utf8').split('### 落星镇的人记得的事')[1].split('\n### ')[0];
    expect(STORY.talk.order.filter((k) => k !== 'talk.pipCyrus' && k !== 'talk.tillyDorothy' && k !== 'talk.hockGustav' /* the 魔法师's, the 刺客's: “M9 用的文案”, “M10 用的文案”, mage255.test, knife290.test; the 骑士's: knight326.test */)).toEqual([...md.matchAll(/^\| (talk\.\w+) \|/gm)].map((m) => m[1])); expect(STORY.talk.order).toHaveLength(15);
    expect(Object.keys(TALKS).sort()).toEqual([...STORY.talk.order].sort());
    expect([md.includes(`陨落 ${STORY.talk.falls} 次以上`), md.includes(`打断过 ${STORY.talk.breaks} 次以上`)]).toEqual([true, true]);
    const bad = clone(STORY); bad.talk.order.push('talk.nope'); expect(storyIssues(bad, PEOPLE)).toEqual(['story.talk 的 talk.nope 在 lines 里没有']);
  });

  it('each on its own condition, one step short says nothing', () => {
    const shards = ['buck', 'harold', 'foreman', 'baul'], K = lit('mag', 'hock', 'king'), noKing = lit('mag', 'hock'), falls = (n: number): number[] => Array(n).fill(1) as number[];
    const rows: [string, Partial<Save>, Partial<Flags>, Partial<Save>, Partial<Flags>][] = [
      ['talk.moreEnd', { over: true, cleared: 11 }, { shards, seen: ['talk.kingLit'] }, { over: true, cleared: 11 }, { shards: [...shards, 'cyrus'], seen: ['talk.kingLit'] }],
      ['talk.king', {}, { rescued: noKing }, { cleared: VICTOR, beat: false }, { rescued: noKing }],
      ['talk.kingLit', {}, { rescued: K, seen: [] }, {}, { rescued: noKing, seen: ['talk.king'] }],
      ['talk.falls', { forgotLog: falls(10) }, {}, { forgotLog: falls(9) }, {}],
      ['talk.breaks', {}, { breaks: 30 }, {}, { breaks: 29 }],
      ['talk.cage', {}, { rescued: { ...K, harold: true }, cage_broken: true }, {}, { cage_broken: true }], // 哈罗德 is not in town
      ['talk.cageLeft', {}, { rescued: { ...K, harold: true } }, {}, {}],
      ['talk.invite', {}, { rescued: { ...K, toby: true }, invitation: 'cut' }, {}, { rescued: { ...K, toby: true }, invitation: 'kept' }],
    ];
    expect(rows.map((r) => r[0])).toEqual(STORY.talk.order.filter((k) => k !== 'talk.pipCyrus' && k !== 'talk.tillyDorothy' && k !== 'talk.hockGustav' && !k.endsWith('Left') || k === 'talk.cageLeft'));
    for (const [k, o, f, o2, f2] of rows) { who(o, f); expect(talkKey(save), k).toBe(k); who(o2, f2); expect(talkKey(save), `${k}: one short`).toBeNull(); }
    who({ branch: null }, { rescued: { ...K, toby: true }, invitation: 'cut' }); expect(talkKey(save)).toBeNull(); // no master yet
    who({ cleared: 7, beat: false }, { rescued: { hock: true }, seen: ['talk.king'] }); save.forgotLog = falls(10); expect(talkKey(save)).toBeNull(); // 玛格 is away
  });

  it('someone left behind (BACKLOG 231): once the chapter has moved past them, who, where and how; not before, not once they are home', () => {
    for (const [k, p, n] of [['talk.brunoLeft', 'bruno', 3], ['talk.tillyLeft', 'tilly', 3], ['talk.lyraLeft', 'lyra', 4], ['talk.amyLeft', 'amy', 7]] as const) {
      const at = (cleared: number): string | null => { who({ cleared, beat: false }); delete save.flags.rescued[p]; return talkKey(save); };
      expect(at(n), k).toBe(k); expect(at(n - 1), `${k}: too early`).toBeNull(); who({ cleared: n, beat: false }); expect(talkKey(save), `${k}: home`).toBeNull();
    }
  });

  it('after the guide line, one a visit, each once, from the top of the table down', () => {
    who({ over: true, cleared: 11, forgotLog: Array(12).fill(1) as number[] }, { rescued: lit('mag', 'hock', 'king', 'harold', 'toby'), cage_broken: true, invitation: 'cut', breaks: 60, shards: [], seen: ['lake.shadow', 'town.over'] });
    const all = ['talk.moreEnd', 'talk.kingLit', 'talk.falls', 'talk.breaks', 'talk.cage', 'talk.invite'];
    expect(all.map(() => visit())).toEqual(all.map((k) => [k])); expect(visit()).toEqual([]);
    expect(save.flags.seen.filter((k) => k.startsWith('talk.'))).toEqual(all);
    fixFlags(); expect(save.flags.seen.filter((k) => k.startsWith('talk.'))).toEqual(all); // kept by the save
  });

  it('when: the guide line\'s reading time, then its own and a little more, then the guide line again; a panel in between starts nothing new', () => {
    who({}, { breaks: 30 }); arriveTown(save); const read = bubbleTime(townView(save).guide.text), say = bubbleTime(STORY.lines['talk.breaks'][1]) + STORY.talk.hold;
    expect(stand(read - 0.1)).toEqual([]); expect(townView(save).talk).toBeNull(); expect(save.flags.seen).not.toContain('talk.breaks');
    expect(stand(0.2)).toEqual(['talk.breaks']); expect(townView(save)).toMatchObject({ talk: { key: 'talk.breaks', who: 'hock' }, guide: { key: 'town.hole' } });
    arriveTown(save); stand(say - STORY.talk.hold - 0.3); expect(save.flags.seen).not.toContain('talk.breaks'); stand(0.4); expect(save.flags.seen).toContain('talk.breaks'); // said once read
    stand(STORY.talk.hold - 0.4); expect(townView(save).talk).not.toBeNull(); stand(0.4); expect(townView(save).talk).toBeNull();
    save.flags.cage_broken = true; save.flags.rescued.harold = true; arriveTown(save); expect(stand(20)).toEqual([]); expect(visit()).toEqual(['talk.cage']);
  });

  it('gone before it came up, or before it could be read: not said, it waits for the next visit', () => {
    who({}, { breaks: 30 }); expect(visit(1)).toEqual([]); expect(visit(bubbleTime(STORY.lines['town.hole'][1]) + 0.5)).toEqual(['talk.breaks']); expect(save.flags.seen).not.toContain('talk.breaks'); expect(visit()).toEqual(['talk.breaks']);
  });
});

describe('`flags.breaks`', () => {
  /** A heavy hit on 你的影子 in its wind-up, `n` times. */
  const interrupts = (n: number): void => {
    const h = W.hero!, b = game.boss!; for (let i = 0; i < 300 && b.state === 'spawn'; i++) tick(STEP);
    for (let i = 0; i < n; i++) { Object.assign(b, { state: 'wind', mv: 'sweep', st: 0, brkCd: 0, jumped: false, hp: b.maxHp, inv: 0, z: 0 }); hitTarget(h, b, { mult: 0.01, heavy: true }, h.x); }
  };
  it('one for each interrupt; a light hit or a second one within the cooldown is none', () => {
    resetRun(); game.dungeon = HOLE; skipToRoom(2); interrupts(3); expect(save.flags.breaks).toBe(3);
    const b = game.boss!; Object.assign(b, { state: 'wind', st: 0, brkCd: 0 }); hitTarget(W.hero!, b, { mult: 0.01 }, 0); expect(save.flags.breaks).toBe(3);
    Object.assign(b, { state: 'wind', st: 0, brkCd: 5 }); hitTarget(W.hero!, b, { mult: 0.01, heavy: true }, 0); expect(save.flags.breaks).toBe(3);
    Object.assign(b, { brkCd: 0 }); game.train = {} as never; interrupts(1); game.train = null; expect(save.flags.breaks).toBe(3); // practice does not count
    game.dojo = {} as never; try { interrupts(1); } finally { game.dojo = null; } expect(save.flags.breaks).toBe(3);
    interrupts(1); expect(save.flags.breaks).toBe(4);
  });
});

it('lamps are counted in words', () => {
  expect([0, 2, 6, 10, 12].map(lampCount)).toEqual(['零', '两', '六', '十', '十二']); expect(TXT.lampCounts).toHaveLength(13);
  expect(fs.readFileSync('docs/STORY.md', 'utf8')).toContain('“{人数}盏灯”里的人数一律写汉字');
});
