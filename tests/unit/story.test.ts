// BACKLOG 25: story data copied word for word from docs/STORY.md, bubble rules, the bubble queue, story flags in the save.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { inp, keys } from '../../src/logic/input';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { fixSeed } from '../../src/logic/rng';
import { loadSave, OLD_SAVE_KEY as SAVE_KEY } from '../../src/ui/persist';
import { setFlags } from '../../src/logic/flags';
import { curBubble, say, sayOnce } from '../../src/logic/bubbles';
import { bubbleTime, countChars, PEOPLE, STORY, storyIssues, storyLine, type Story } from '../../src/logic/story';

const DOC = fs.readFileSync('docs/STORY.md', 'utf8');
/** docs/STORY.md "M2 用的文案", "M3 用的文案" (BACKLOG 49) and "M3.6 用的文案" (BACKLOG 89), each up to the next level-2 heading; a key the later one writes again wins. */
const section = (h: string): string => DOC.split('## ' + h)[1].split('\n## ')[0];
/** "M4 用的文案" comes in with its tasks: 落星镇指路（第二章） with BACKLOG 104, D6 王道关「让路」 with BACKLOG 107, D7 星塔「倒转」 with 109, D8 审判庭地牢「刑台」 with BACKLOG 111, 幕间《觉醒》（镜湖） with BACKLOG 113, D9 星阶「守阶人」 with 118, D10 观星台「谁来决定」 with 119. "M5 用的文案"'s M4 留下的两句提示 with BACKLOG 122 (lake.early), 125 (d9.hint); 落星镇里会提到装备的两句 with BACKLOG 128 (shop.set, forge.epic). "M5.5 用的文案"'s 百星井（落星镇） with BACKLOG 148 (老霍克's three lines), 井里的 HUD 和提示 with BACKLOG 152 (well.boon). */
const sub = (md: string, h: string): string => md.split('### ' + h)[1].split('\n### ')[0];
const M2 = section('M2 用的文案') + '\n' + section('M3 用的文案') + '\n' + section('M3.6 用的文案') + '\n' + sub(section('M4 用的文案'), '落星镇指路（第二章）') + '\n' + sub(section('M4 用的文案'), 'D6 王道关「让路」') + '\n' + sub(section('M4 用的文案'), 'D7 星塔「倒转」') + '\n' + sub(section('M4 用的文案'), 'D8 审判庭地牢「刑台」') + '\n' + sub(section('M4 用的文案'), '幕间《觉醒》（镜湖）') + '\n' + sub(section('M4 用的文案'), 'D9 星阶「守阶人」') + '\n' + sub(section('M4 用的文案'), 'D10 观星台「谁来决定」') + '\n' + sub(section('M5 用的文案'), 'M4 留下的两句提示') + '\n' + sub(section('M5 用的文案'), '落星镇里会提到装备的两句') + '\n' + sub(section('M5.5 用的文案'), '百星井（落星镇）') + '\n' + sub(section('M5.5 用的文案'), '井里的 HUD 和提示')
  // M6's come in task by task: the keys recorded so far (BACKLOG 162: hole.in; 163: lake.shadow, town.shadow; 164: hole.no to hole.still; 166: lamp.*; 166b: end.*; 167: town.hole, town.holeLv; 168: master.*, talk.*)
  + '\n' + section('M6 用的文案').split('\n').filter((l) => /^\| (hole\.(?:in|no|reply|half|still)|end\.(?:star|cut|moon)|lamp\.[a-z]+|lake\.shadow|town\.shadow|town\.hole|town\.holeLv|town\.over|master\.[a-z]+|talk\.[A-Za-z]+) \|/.test(l)).join('\n')
  + '\n' + sub(section('M8 用的文案'), '开场「玛格教开枪」') // BACKLOG 203
  + '\n' + sub(section('M9 用的文案'), '开场「温蒂的课」') // BACKLOG 248
  + '\n' + sub(section('M10 用的文案'), '开场「独眼凯的活儿」') // BACKLOG 283
  + '\n' + sub(section('M11 用的文案'), '开场「戈德温的盾」') // BACKLOG 317
  + '\n' + sub(section('M8 用的文案'), '转职「三位师父」（枪手）') + '\n' + sub(section('M8 用的文案'), '首领对枪手的专属台词') // BACKLOG 210
  + '\n' + sub(section('M9 用的文案'), '转职「三位师父」（魔法师）') + '\n' + sub(section('M9 用的文案'), '首领对魔法师的专属台词') // BACKLOG 255
  + '\n| talk.pipCyrus | | pip | ' + /`talk\.pipCyrus`，pip）：(.+)/.exec(DOC)![1] + ' |\n| talk.inviteWand | | toby | ' + /`talk\.inviteWand`（toby）(.+) \|/.exec(DOC)![1] + ' |\n| d4.gun | | lyra | ' + /`d4\.gun`（莉拉.+：(走近点.+)/.exec(DOC)![1] + ' |'
  + '\n' + sub(section('M10 用的文案'), '转职「三位师父」（刺客）') + '\n' + sub(section('M10 用的文案'), '首领对刺客的专属台词') // BACKLOG 290
  + '\n' + sub(section('M10 用的文案'), '终幕和结局里刺客三派的句子').split('\n').filter((l) => /^\| (master|hole)\./.test(l)).join('\n') // BACKLOG 304
  + '\n' + sub(section('M11 用的文案'), '转职「三位师父」（骑士）') + '\n' + sub(section('M11 用的文案'), '首领对骑士的专属台词') // BACKLOG 326
  + '\n| talk.hockGustav | | hock | ' + /`talk\.hockGustav`，hock）：(.+)/.exec(DOC)![1] + ' |' + [...section('M11 用的文案').matchAll(/`((?:talk|d10)\.\w+Shield)`（(\w+)）(.+) \|$/gm)].map((m) => `\n| ${m[1]} | | ${m[2]} | ${m[3]} |`).join('')
  + '\n| boss.eyed | | hero | ' + /`boss\.eyed`，hero）：(.+)/.exec(DOC)![1] + ' |' // BACKLOG 312
  + '\n| talk.tillyDorothy | | tilly | ' + /`talk\.tillyDorothy`，tilly）：(.+)/.exec(DOC)![1] + ' |' + [...section('M10 用的文案').matchAll(/`((?:talk|d10)\.\w+Knife)`（(\w+)）(.+) \|$/gm)].map((m) => `\n| ${m[1]} | | ${m[2]} | ${m[3]} |`).join('')
  + '\n' + sub(section('M9 用的文案'), '终幕和结局里魔法师三派的句子').split('\n').filter((l) => /^\| master\./.test(l)).join('\n') + '\n| d10.cutWand | | augustine | ' + /`d10\.cutWand`（augustine）(.+) \|$/m.exec(section('M9 用的文案'))![1] + ' |\n' // BACKLOG 270
  + '\n' + section('M8 用的文案').replace(/^\|.*`((?:talk|d10)\.\w+Gun)`（(\w+)）(.+) \|$/gm, '\n| $1 | | $2 | $3 |\n').split('\n').filter((l) => /^\| (?:talk\.|d10\.cutGun |master\.)/.test(l)).join('\n'); // master.*, d10.cutGun: BACKLOG 225 // (its table has the 剑士's and the 枪手's side by side)

/** Keyed table rows of the M2 copy: key → [who, line]. */
function docLines(md: string): Record<string, [string, string]> {
  const out: Record<string, [string, string]> = {};
  for (const row of md.split('\n')) {
    const c = row.trim().replace(/^\||\|$/g, '').split('|').map((x) => x.trim());
    if (c.length === 4 && /^[a-z0-9]+(\.[A-Za-z0-9]+)+$/.test(c[0])) out[c[0]] = [c[2], c[3]];
  }
  return out;
}

/** Lines in story.json that are not in the M2 copy word for word (with the same speaker), and keyed doc lines missing from it. */
function copyIssues(lines: Story['lines'], md: string): string[] {
  const doc = docLines(md), out: string[] = [];
  for (const [k, [who, t]] of Object.entries(lines)) {
    if (!md.includes(t)) out.push(`${k}: 台词不在 M2 用的文案里`);
    else if (!doc[k]) out.push(`${k}: 文档里没有这个键`);
    else if (doc[k][0] !== who || doc[k][1] !== t) out.push(`${k}: 和文档那一行对不上`);
  }
  for (const k of Object.keys(doc)) if (!lines[k]) out.push(`${k}: 没录进 story.json`);
  return out;
}

/** Sentences of a bubble (split after 。！？), each counted without punctuation, {名字} as 2 characters. */
function sentences(t: string): number[] {
  return (t.match(/[^。！？]+[。！？]*/g) ?? []).map((x) => countChars(x.replace(/\{名字\}/g, '名字')));
}
/** Bubbles breaking the length rule: more than 3 sentences or a sentence over 20 characters. */
function lengthIssues(lines: Story['lines']): string[] {
  return Object.entries(lines).filter(([, [, t]]) => { const s = sentences(t); return s.length > 3 || s.some((n) => n > 20); }).map(([k]) => k);
}

/** data/*.json files containing 月: only endings.json's `moon`, the 《新月》 ending, may (BACKLOG 167). */
function moonFiles(files: Record<string, string>): string[] {
  return Object.keys(files).filter((f) => (f === 'endings.json' ? JSON.stringify({ ...JSON.parse(files[f]) as object, moon: null }) : files[f]).includes('月'));
}
const dataFiles = (): Record<string, string> => Object.fromEntries(fs.readdirSync('data').filter((f) => f.endsWith('.json')).map((f) => [f, fs.readFileSync('data/' + f, 'utf8')]));

describe('story.json copy (docs/STORY.md M2 用的文案, M3 用的文案)', () => {
  it('every line is in the M2 copy word for word with its key and speaker, and every keyed line is recorded', () => {
    expect(Object.keys(STORY.lines).length).toBeGreaterThanOrEqual(48);
    expect(copyIssues(STORY.lines, M2)).toEqual([]);
  });

  it('a line changed by one character, or with another speaker, fails the check', () => {
    const one = clone(STORY.lines); one['d1.patrol'] = ['hock', '……三更天。灯，查过了！'];
    expect(copyIssues(one, M2)).toEqual(['d1.patrol: 台词不在 M2 用的文案里']);
    const who = clone(STORY.lines); who['d1.patrol'] = ['mag', who['d1.patrol'][1]];
    expect(copyIssues(who, M2)).toEqual(['d1.patrol: 和文档那一行对不上']);
    const gone = clone(STORY.lines); delete gone['d5.feed'];
    expect(copyIssues(gone, M2)).toEqual(['d5.feed: 没录进 story.json']);
  });

  it('each bubble has at most 3 sentences of at most 20 characters', () => {
    expect(lengthIssues(STORY.lines)).toEqual([]);
    expect(sentences('{名字}的事，{名字}自己定。')).toEqual([9]);
    expect(lengthIssues({ a: ['hero', '一。二。三。四。'], b: ['hero', '一二三四五六七八九十一二三四五六七八九十一。'], c: ['hero', '一二三四五六七八九十，一二三四五六七八九十。'] })).toEqual(['a', 'b']);
  });

  it('no data file has 月 outside `moon` of endings.json, and the check finds one', () => {
    expect(moonFiles(dataFiles())).toEqual([]);
    const f = dataFiles(); f['story.json'] = f['story.json'].replace('三更天', '三更月');
    expect(moonFiles(f)).toEqual(['story.json']);
    expect(f['endings.json']).toContain('月');
    const e = dataFiles(); e['endings.json'] = e['endings.json'].replace('影子碎了。', '月亮碎了。'); expect(moonFiles(e)).toEqual(['endings.json']);
  });

  it('the genre words of the three ways down are nowhere in the game (SPEC M5.5 验收“文案”, BACKLOG 159)', () => {
    const files: Record<string, string> = { ...dataFiles(), 'index.html': fs.readFileSync('index.html', 'utf8') };
    const found = (f: Record<string, string>): string[] => Object.keys(f).filter((k) => /roguelike|搜打撤|无尽挑战/i.test(f[k]));
    expect(found(files)).toEqual([]);
    expect(found({ ...files, 'text.json': files['text.json'] + '搜打撤' })).toEqual(['text.json']);
  });

  it('speakers exist in people.json with the names from the 人物 table; unknown speakers are reported', () => {
    expect(storyIssues(STORY, PEOPLE)).toEqual([]);
    expect(PEOPLE.hero.name).toBe(DEFAULT_DATA.hero.name);
    for (const id of ['mag', 'pip', 'hock', 'bruno', 'tilly', 'harold', 'finn', 'lyra', 'grin', 'toby', 'buck', 'baul', 'reynard', 'cyrus', 'victor', 'amy', 'king', 'selene', 'ona', 'augustine', 'shadow']) expect(DOC.split('## 人物')[1].split('\n## ')[0], id).toContain(PEOPLE[id].name.replace(/“.*”/, ''));
    const bad = clone(STORY); bad.lines['d1.patrol'] = ['nobody', '……三更天。灯，查过了。'];
    expect(storyIssues(bad, PEOPLE)).toEqual(['story.lines.d1.patrol 的说话人 nobody 不在 people.json 里']);
    expect(storyIssues({ ...STORY, bubble: {} }, PEOPLE).length).toBeGreaterThan(0);
  });

  it('every monster, boss, skill and 残光 name is in the setting docs (SPEC M4 验收“文案”, BACKLOG 121)', () => {
    const docs = ['WORLD', 'STORY', 'CLASS', 'ART'].map((f) => fs.readFileSync(`docs/${f}.md`, 'utf8')).join('\n');
    const all = [...Object.values(DEFAULT_DATA.monsters), ...Object.values(DEFAULT_DATA.bosses), ...Object.values(DEFAULT_DATA.skills), ...Object.values(DEFAULT_DATA.well.boons)].map((x) => x.name);
    expect(all.filter((n) => !docs.includes(n))).toEqual([]);
  });

  it('bosses: entrance lines are story keys, rescued people are in people.json', () => {
    for (const d of DEFAULT_DATA.dungeons) if (d.line) expect(STORY.lines[d.line], d.name).toBeTruthy(); // 天洞's hole.in (BACKLOG 162)
    for (const [id, b] of Object.entries(DEFAULT_DATA.bosses)) {
      const en = b.enter, keys = typeof en === 'string' ? [en] : Array.isArray(en) ? en : en ? [...en.cut, ...en.kept] : []; // 奥古斯丁's by the invitation (BACKLOG 119)
      for (const k of keys) expect(STORY.lines[k], id).toBeTruthy();
      for (const k of [...Object.values(b.giveLines ?? {}), ...(b.takeLine ? [b.takeLine] : []), ...(b.pauses ?? []).map((p) => p.line), ...[b.halfLine, b.stillLine].filter((k) => k !== undefined)]) expect(STORY.lines[k], `${id} ${k}`).toBeTruthy();
      if (b.rescues) expect(PEOPLE[b.rescues], id).toBeTruthy();
    }
    expect(DEFAULT_DATA.bosses.hawk.enter).toBe('d1.patrol');
  });

  it('{名字} becomes the hero name; a bubble lasts max(1.8, characters × 0.12) s', () => {
    expect(storyLine('gate.mag')!.text).toBe('诺瓦的事，诺瓦自己定。');
    expect(storyLine('nope')).toBeNull();
    expect(bubbleTime('管。')).toBe(1.8);
    const t = storyLine('d5.yield')!.text;
    expect(bubbleTime(t)).toBeCloseTo(countChars(t) * 0.12, 6);
    expect(countChars(t)).toBe(30);
  });
});

function fresh(cleared = 0, dungeon = 0): void {
  W.D = clone(DEFAULT_DATA);
  Object.assign(save, newSave(), { cleared });
  Object.assign(game, { god: true, slowmo: false, frozen: false, stepN: 0, freeSkills: false, showBoxes: false, dungeon });
  for (const k in inp.held) inp.held[k] = false;
  for (const k in keys) keys[k] = false;
  inp.ax = 0; inp.ay = 0; inp.run = false;
  fixSeed(42); resetRun();
}
const run = (sec: number): void => { for (let i = 0; i < Math.round(sec * 60); i++) tick(STEP); };

beforeEach(() => fresh());
afterEach(() => { fixSeed(null); for (const k in keys) keys[k] = false; });

describe('bubbles', () => {
  it('the hero moves and the fight goes on while a bubble plays', () => {
    skipToRoom(0); run(1.5);
    const h = W.hero!, m = W.ents.find((e) => !e.dead)!;
    expect(say('d1.reply', h)).toBe(true);
    const x0 = h.x, t0 = game.stats.t, mx = m.x, my = m.y, mst = m.st;
    keys.ArrowRight = true; run(0.5); keys.ArrowRight = false;
    expect(curBubble()?.key).toBe('d1.reply');
    expect(h.x).toBeGreaterThan(x0 + 30);
    expect(game.stats.t).toBeGreaterThan(t0 + 0.45);
    expect(m.x !== mx || m.y !== my || m.st !== mst).toBe(true);
  });

  it('bubbles queue one at a time in order, each for its own time', () => {
    const h = W.hero!;
    say('d1.lit', h); say('d1.reply', h);
    expect(curBubble()?.key).toBe('d1.lit'); expect(game.talk).toHaveLength(2);
    const d = bubbleTime(storyLine('d1.lit')!.text);
    run(d - 0.1); expect(curBubble()?.key).toBe('d1.lit');
    run(0.2); expect(curBubble()?.key).toBe('d1.reply');
    run(bubbleTime(storyLine('d1.reply')!.text)); expect(curBubble()).toBeNull();
  });

  it('a bubble goes away with its speaker, and the next one shows', () => {
    skipToRoom(0); run(1.5);
    const m = W.ents.find((e) => !e.dead)!;
    say('d1.patrol', m); say('d1.reply', W.hero!);
    run(0.1); expect(curBubble()?.key).toBe('d1.patrol');
    m.remove = true; run(STEP * 2);
    expect(curBubble()?.key).toBe('d1.reply');
  });

  it('the first clear of 黑泥洼 says d1.patrol over 老霍克 in the boss room, once', () => {
    skipToRoom(rooms().length - 1);
    expect(curBubble()?.key).toBe('d1.patrol'); expect(curBubble()?.ent).toBe(game.boss);
    expect(save.flags.seen).toContain('d1.patrol');
    // dying and trying again in the same first clear: already played
    resetRun(); skipToRoom(rooms().length - 1); expect(curBubble()).toBeNull();
  });

  it('a replay of a cleared dungeon does not say d1.patrol (even with no seen record)', () => {
    fresh(1, 0); skipToRoom(rooms().length - 1);
    expect(game.boss).toBeTruthy(); expect(curBubble()).toBeNull();
    expect(sayOnce('d1.patrol', game.boss!)).toBe(true); // nothing else blocks it
  });

  it('巴克 says d2.buck when he arrives on the first clear of 旧矿坑 (BACKLOG 29), not on a replay', () => {
    fresh(1, 1); skipToRoom(rooms().length - 1); expect(curBubble()).toMatchObject({ key: 'd2.buck', who: 'buck', ent: game.boss });
    fresh(2, 1); skipToRoom(rooms().length - 1); expect(curBubble()).toBeNull();
  });

  it('哈罗德 says d3.tune when he arrives on the first clear of 灰烬林 (BACKLOG 30), not on a replay', () => {
    fresh(2, 2); skipToRoom(rooms().length - 1); expect(curBubble()).toMatchObject({ key: 'd3.tune', who: 'harold', ent: game.boss });
    fresh(3, 2); skipToRoom(rooms().length - 1); expect(curBubble()).toBeNull();
  });
});

describe('story flags in the save', () => {
  /** Loads `s` through the real loadSave, from a stubbed localStorage, over a fresh save (as on page load). */
  const load = (s: object): void => {
    const store: Record<string, string> = { [SAVE_KEY]: JSON.stringify(s) };
    (globalThis as { localStorage?: unknown }).localStorage = { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; } };
    Object.assign(save, newSave()); loadSave();
  };
  afterEach(() => { delete (globalThis as { localStorage?: unknown }).localStorage; });

  it('a new save has empty flags', () => {
    expect(newSave().flags).toEqual({ rescued: {}, cage_broken: false, sat_down: false, invitation: null, seen: [], reynard_waited: null, augustine_heard: 0, awakened: false, shards: [], breaks: 0 });
  });

  it('M1 saves get rescued from cleared', () => {
    load({ cleared: 0 }); expect(save.flags.rescued).toEqual({});
    load({ cleared: 1 }); expect(save.flags.rescued).toEqual({ hock: true });
    load({ cleared: 2 }); expect(save.flags.rescued).toEqual({ hock: true, bruno: true });
    load({ cleared: 3, finished: true }); expect(save.flags.rescued).toEqual({ hock: true, bruno: true, tilly: true, harold: true });
    expect(save.flags.seen).toEqual([]);
  });

  it('saves with flags keep them (not re-derived); bad values are cleaned', () => {
    load({ cleared: 2, flags: { rescued: { hock: true } } }); expect(save.flags.rescued).toEqual({ hock: true });
    load({ cleared: 3, flags: { rescued: { tilly: true, ghost: true, bruno: 1 }, cage_broken: 'yes', sat_down: true, invitation: 'eat', seen: ['d1.patrol', 3, 'd1.patrol'] } });
    expect(save.flags).toEqual({ rescued: { tilly: true }, cage_broken: false, sat_down: true, invitation: null, seen: ['d1.patrol'], reynard_waited: null, augustine_heard: 0, awakened: false, shards: [], breaks: 0 });
    // SPEC M4 2.: the chapter 2 flags; bad values are cleaned
    load({ cleared: 5, finished: true, flags: { rescued: { amy: true, mag: true, king: true, selene: true }, reynard_waited: false, augustine_heard: 2, awakened: true } });
    expect(save.flags).toMatchObject({ rescued: { amy: true, mag: true, king: true, selene: true }, reynard_waited: false, augustine_heard: 2, awakened: true });
    load({ cleared: 5, flags: { reynard_waited: 'yes', augustine_heard: -4, awakened: 1 } });
    expect(save.flags).toMatchObject({ reynard_waited: null, augustine_heard: 0, awakened: false });
  });

  it('setFlags merges rescued and replaces the rest', () => {
    setFlags({ rescued: { hock: true } }); setFlags({ rescued: { bruno: true }, invitation: 'cut', cage_broken: true });
    expect(save.flags).toMatchObject({ rescued: { hock: true, bruno: true }, invitation: 'cut', cage_broken: true });
  });
});
