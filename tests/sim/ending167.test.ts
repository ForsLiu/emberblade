// BACKLOG 167 (SPEC M6 8., 验收 “三个结局”, “旧存档和打开的那一刻”): the endings' words by the save's flags, the result, the book,
// what a first ending opens, and saves from before.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type Flags, type Save } from '../../src/logic/state';
import { ENDINGS, endingPages, litOf } from '../../src/logic/endings';
import { skipShow, spotOf, strikeSpots, type LastEnding } from '../../src/logic/choice';
import { hitTarget } from '../../src/logic/combat';
import { nextWave, resetRun, settleChoice, skipToRoom, tick } from '../../src/logic/flow';
import { bookView } from '../../src/logic/book';
import { recapLines } from '../../src/logic/recap';
import { runStats } from '../../src/logic/stats';
import { cardLines, readRoster, roster, useSlot } from '../../src/logic/roster';
import { guideKey } from '../../src/logic/town';
import { hockKey, wellLock, wellOpen } from '../../src/logic/well';
import { wellPool, wellFloor } from '../../src/logic/wellGen';
import { fixSeed } from '../../src/logic/rng';
import { countChars } from '../../src/logic/story';

const DOC = fs.readFileSync('docs/STORY.md', 'utf8'), M6 = DOC.split('## M6 用的文案')[1].split('\n## ')[0];
const HOLE = DEFAULT_DATA.dungeons.length - 1, ENDS: LastEnding[] = ['star', 'cut', 'moon'];
const five = ['buck', 'harold', 'foreman', 'baul', 'cyrus'];
const calls: string[] = [], real = { ...hooks };
const all = Object.fromEntries(ENDINGS.lamps.map((k) => [k, true as const]));
const who = (o: Partial<Save> = {}, f: Partial<Flags> = {}): void => { Object.assign(save, newSave(), { started: true, finished: true, beat: true, cleared: 10, lv: 41, branch: 'blood' }, o); Object.assign(save.flags, { awakened: true, shards: [...five] }, f); };

beforeEach(() => {
  fixSeed(167); W.D = clone(DEFAULT_DATA); who(); calls.length = 0;
  Object.assign(game, { god: false, dojo: null, train: null, well: null, diff: 'normal', dungeon: HOLE });
  hooks.showResult = () => { calls.push('result'); }; hooks.showEnding = () => { calls.push('ending'); };
});
afterEach(() => { Object.assign(hooks, real); fixSeed(null); W.D = clone(DEFAULT_DATA); });

const run = (s: number, until?: () => boolean): void => { for (let i = 0; i < s / STEP && !until?.(); i++) tick(STEP); };
/** 你的影子 beaten by a real blow in its room. */
function fell(): void {
  resetRun(); game.dungeon = HOLE; skipToRoom(2); const b = game.boss!, h = W.hero!; run(5, () => b.state !== 'spawn');
  Object.assign(b, { x: 400, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(h, { x: 366, y: 222, face: 1 });
  hitTarget(h, b, { mult: 1 }, h.x); expect(game.choice).not.toBeNull();
}
/** The same, the three lit, `end` struck. */
function strike(end: LastEnding): void {
  fell();
  run(4, () => game.choice!.phase === 'lit'); run(0.6);
  const id = end === 'star' ? 'star' : end === 'cut' ? 'hollow' : 'hand', s = spotOf(game.choice!, id);
  for (let i = 1; i <= (end === 'moon' ? 3 : 1); i++) strikeSpots((q) => q === s, { heavy: true, cast: 1000 + i });
  expect(game.choice!.end).toBe(end);
}

it('the very first ending keeps the time played (BACKLOG 190), a later one, another one too, does not', () => {
  save.time = 500; strike('cut'); expect([game.choice!.first, game.choice!.fresh, save.timeEnd]).toEqual([true, true, 500]);
  save.time = 900; strike('star'); expect([game.choice!.first, game.choice!.fresh, save.timeEnd]).toEqual([false, true, 500]);
  who({ time: null }); strike('cut'); expect([game.choice!.first, save.timeEnd]).toEqual([true, null]);
});

describe('the words of the endings (docs/STORY.md 三个结局)', () => {
  it('every sentence is in STORY.md, under its own ending or 世界记得的事', () => {
    const sec = M6.split('### 三个结局')[1].split('\n### ')[0], part = (a: string, b?: string): string => { const t = sec.split(a)[1]; return b ? t.split(b)[0] : t; };
    const say = (p: (typeof ENDINGS.world)): string[] => p.flat().map((l) => (typeof l === 'string' ? l : l.say));
    for (const [e, md] of [['star', part('《归天》（`star`）', '《斩影》（')], ['cut', part('《斩影》（`cut`）', '《新月》（')], ['moon', part('《新月》（`moon`）', '世界记得的事（')]] as const) {
      const rows = md.split('\n').filter((l) => /^\d\. /.test(l)); expect(ENDINGS[e].pages).toHaveLength(rows.length);
      ENDINGS[e].pages.forEach((p, i) => { for (const t of say([p])) expect(rows[i], t).toContain(t); expect(rows[i].split(' / ')).toHaveLength(p.length); });
    }
    const world = part('世界记得的事（三个结局都接在后面）') + ['枪手', '魔法师', '刺客'].map((c) => DOC.slice(DOC.indexOf(`### 终幕和结局里${c}三派的句子`)).split('\n### ')[0]).join('\n'); for (const t of say(ENDINGS.world)) expect(world, t).toContain(t === '那一夜，落星镇亮起了{人数}盏灯。' ? '亮起了{人数}盏灯。' : t);
    expect(ENDS.map((e) => ENDINGS[e].title)).toEqual(['《归天》', '《斩影》', '《新月》']);
  });

  it('every mix of flags: no empty page, at most 3 sentences a page and 20 characters a sentence, nothing left unfilled', () => {
    let n = 0; const seen = new Set<string>();
    for (const end of ENDS) for (const lit of [['hock'], [...ENDINGS.lamps.filter((k) => k !== 'king')], [...ENDINGS.lamps.filter((k) => k !== 'tilly')], [...ENDINGS.lamps]]) for (const branch of [null, 'blood', 'rune', 'saint'] as const)
      for (const cage_broken of [false, true]) for (const augustine_heard of [0, 2, 3]) for (const reynard_waited of [null, false, true]) for (const falls of [0, 1, 123]) {
        who({ branch, forgotLog: Array(falls).fill(1), name: '六个字的名字' }, { rescued: Object.fromEntries(lit.map((k) => [k, true as const])), cage_broken, augustine_heard, reynard_waited });
        for (const p of endingPages(end)) { n++; expect(p.length).toBeGreaterThan(0); expect(p.length).toBeLessThanOrEqual(3); for (const t of p) { seen.add(t); expect(countChars(t), t).toBeLessThanOrEqual(20); expect(t).not.toMatch(/[{}]/); } }
      }
    expect(n).toBeGreaterThan(5000); expect(seen.size).toBeGreaterThan(35);
  });

  it('what each flag says: the king, 蒂莉, how many lit, the cage, three questions, 雷纳德, the branch, the falls and the name', () => {
    const text = (e: LastEnding): string => endingPages(e).flat().join('');
    who({ forgotLog: [3, 4], name: '小北' }, { rescued: { ...all }, cage_broken: true, augustine_heard: 3, reynard_waited: true });
    expect(text('star')).toContain('奥德里克陪着她'); expect(text('moon')).toContain('第一个叫出“月亮”的，是国王。'); expect(text('moon')).toContain('月亮糖');
    expect(endingPages('cut').slice(-4)).toEqual([['那一夜，落星镇亮起了十二盏灯。'], ['灰烬林的那只笼子，再也没人去修。', '大主教把那三问，刻在了教堂门上。', '雷纳德替你守着台阶，守到了天亮。'], ['乌尔夫说，北境今年的雪是温的。'], ['你一共陨落了 2 次，忘了 2 件小事。', '有一件没忘：你叫小北。']]);
    who({ branch: 'saint' }, { rescued: { hock: true, bruno: true }, augustine_heard: 2, reynard_waited: false });
    expect(endingPages('cut').slice(4)).toEqual([['那一夜，落星镇亮起了两盏灯。'], ['凯瑟琳在院里，给你留了个剑架。'], ['你一次也没陨落，什么也没忘。', '你叫诺瓦。']]); // the page of the three deeds is gone
    expect(endingPages('moon')).toHaveLength(4 + 3); expect(text('moon')).not.toContain('国王'); expect(litOf()).toEqual(['hock', 'bruno']);
  });
});

describe('after the last blow', () => {
  it('counted at once: first clear, its EXP, `over`, the ending, 捞星 and 探底 open; then the words, not the plain result', () => {
    save.well.open = false; expect([wellOpen('dig'), wellOpen('abyss'), hockKey(), guideKey(save)]).toEqual([false, false, 'well.first', 'town.hole']); expect(wellLock('dig')).toBe('冬至夜以后');
    strike('cut'); run(0.2, () => game.choice!.counted);
    expect([save.cleared, game.first, save.over, save.endings, save.well.open, game.choice!.fresh]).toEqual([11, true, true, ['cut'], true, true]);
    expect(runStats().expGain.first).toBe(DEFAULT_DATA.dungeons[HOLE].firstExp);
    expect([wellOpen('dig'), wellOpen('abyss'), hockKey(), guideKey(save), cardLines(save, 0).progress]).toEqual([true, true, 'well.deep', 'town.done', '已通关']);
    const exp = [save.lv, save.exp]; run(ENDINGS.show.cut + 1, () => game.mode !== 'play');
    expect([game.mode, calls]).toEqual(['result', ['ending']]); expect([save.lv, save.exp, save.cleared]).toEqual([...exp, 11]);
  });

  it('the pause key cuts the show of an ending seen before, never a new one', () => {
    strike('cut'); expect(skipShow()).toBe(false); run(1); expect(game.mode).toBe('play'); run(9, () => game.mode !== 'play');
    strike('cut'); run(0.3); expect([game.choice!.fresh, game.first]).toEqual([false, false]);
    expect(skipShow()).toBe(true); expect(game.choice!.skip).toBe(true); run(0.1); expect([game.mode, calls]).toEqual(['result', ['ending', 'ending']]);
    strike('star'); expect([game.choice!.fresh, skipShow(), save.endings]).toEqual([true, false, ['cut', 'star']]);
  });

  it('left before the last blow, nothing opened', () => {
    save.well.open = false; fell(); run(1); settleChoice();
    expect([save.over, save.cleared, save.well.open, save.endings]).toEqual([false, 10, false, []]);
  });
});

describe('the result, the book', () => {
  it('结算（终幕）: the three skills it took and the lamps spent come after the first sentence; no lamp, no sentence', () => {
    resetRun(); const at = { name: '诺瓦', dungeon: '天洞', boss: '你的影子' }, copies = ['裂骨斩', '夺血', '挑天斩'];
    expect(recapLines(runStats(), { ...at, shadow: { copies, lamps: 3 } }).slice(1, 3)).toEqual(['影子用了你的裂骨斩、夺血、挑天斩。', '三个人替你举了灯。']);
    expect(recapLines(runStats(), { ...at, shadow: { copies, lamps: 0 } }).join()).not.toContain('举了灯'); expect(recapLines(runStats(), at).join()).not.toContain('影子用了');
  });
  it('看过的结局: a row each in order, —— for one not seen; the shards once 终幕 is over', () => {
    expect(bookView(save)).toMatchObject({ ends: [], shards: null });
    save.endings = ['sign']; expect(bookView(save).ends).toEqual(['——', '——', '——', '《招牌》']);
    save.endings = ['moon', 'star']; save.over = true; expect(bookView(save)).toMatchObject({ ends: ['《归天》', '——', '《新月》', '——'], shards: '影子碎片：5 块' });
    const sec = M6.split('### 界面（终幕）')[1].split('\n### ')[0]; for (const t of ['《归天》、《斩影》、《新月》、《招牌》', '看过的结局', '——', '影子碎片：{数量} 块', '已通关']) expect(sec).toContain(t);
  });
});

describe('saves from before (`well.open`)', () => {
  const load = (s: unknown): void => { roster.data = readRoster({ slots: [s], at: [1], last: 0 }); useSlot(0); };
  const fix = (f: string): Record<string, unknown> => JSON.parse(fs.readFileSync(`tests/fixtures/${f}.json`, 'utf8')) as Record<string, unknown>;
  it('a save with 观星台 beaten and no `well.open` keeps 捞星 and 探底, with or without a well record; 天洞 is open to it', () => {
    const s = fix('ch2end'); load(s); expect([save.well.open, wellOpen('dig'), wellOpen('abyss'), save.over]).toEqual([true, true, true, false]);
    const t = { ...s, well: { runs: 3, best: 6, dig: 2 }, over: false, endings: [], uses: {} }; load(t); expect(save.well).toEqual({ runs: 3, best: 6, dig: 2, open: true });
    load(fix('ch1end')); expect([save.well.open, wellOpen('rogue'), wellOpen('dig')]).toEqual([false, true, false]);
  });
  it('written since 167, `false` stays: a hero who beats 观星台 now waits for 终幕', () => {
    load(fix('ch3start')); expect([save.beat, save.well.open, wellOpen('dig'), guideKey(save)]).toEqual([true, false, false, 'town.hole']);
    load(JSON.parse(JSON.stringify(save))); expect(save.well.open).toBe(false);
  });
});

describe('天洞 in 百星井\'s pool once first-cleared', () => {
  it('floors with its rooms, 墨影 and 你的影子 come up and start', () => {
    save.cleared = 11; const pool = wellPool(save, W.D); let rooms = 0, boss = 0;
    for (let s = 1; s < 60; s++) for (const r of wellFloor('abyss', s, 3, { pool, lv: 42 }, W.D).rooms) { if (r.dg === HOLE) rooms++; if (r.boss?.id === 'shadow') boss++; }
    expect(rooms).toBeGreaterThan(0); expect(boss).toBeGreaterThan(0); nextWave();
  });
});
