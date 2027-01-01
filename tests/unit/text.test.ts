// Names and text from the 《坠星》 setting (docs/WORLD.md 旧名对照表, docs/CLASS.md, docs/STORY.md).
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { DEFAULT_DATA } from '../../src/logic/data';
import { fmt, textIssues, tierName, TXT } from '../../src/logic/text';

/** Left column of the 专名 table in docs/WORLD.md (破韧 was removed by BACKLOG 16). */
const OLD_NAMES = ['烬刃', '地牢试炼', '原创横版动作小样', '烬刃剑士', '上挑', '裂地斩', '旋风斩', '剑气', '腐泥史莱姆', '骨刃兵', '火药小鬼',
  '铁颚看守', '腐泥矿道', '骨火营地', '烬心深渊', '锈铁大剑', '冷钢重刃', '幽光裂空剑', '烬火·断罪', '破韧'];

/** New names (docs/CLASS.md) that contain an old one: 剑气斩 holds 剑气 (BACKLOG 85). */
const NEW_HOLDS_OLD = ['剑气斩', '上挑' /* 翼形's third blow (BACKLOG 332, SPEC M11); the 剑士's is 挑天斩 as ever */];
/** The old names in text `n` once the new names holding one are taken out. */
const oldIn = (n: string): string[] => OLD_NAMES.filter((old) => NEW_HOLDS_OLD.reduce((s, x) => s.split(x).join(''), n).includes(old));
/** Every string value anywhere in a JSON value, with its path. */
function strings(v: unknown, path = ''): [string, string][] {
  if (typeof v === 'string') return [[path, v]];
  if (Array.isArray(v)) return v.flatMap((x, i) => strings(x, `${path}[${i}]`));
  if (!v || typeof v !== 'object') return [];
  return Object.entries(v).flatMap(([k, x]) => strings(x, path ? `${path}.${k}` : k));
}

/** Every `name` field anywhere in a JSON value, with its path. */
function names(v: unknown, path = ''): [string, string][] {
  if (Array.isArray(v)) return v.flatMap((x, i) => names(x, `${path}[${i}]`));
  if (!v || typeof v !== 'object') return [];
  return Object.entries(v).flatMap(([k, x]) => (k === 'name' && typeof x === 'string' ? [[path + '.name', x] as [string, string]] : names(x, path ? `${path}.${k}` : k)));
}

describe('setting names in data/', () => {
  it('no name field and no text uses an old name from the table', () => {
    const files = fs.readdirSync('data').filter((f) => f.endsWith('.json'));
    const found: string[] = [];
    for (const f of files) {
      const d = JSON.parse(fs.readFileSync('data/' + f, 'utf8')) as unknown;
      const fields = strings(d); // BACKLOG 59: every string, not only `name` (story lines, `line`, descriptions)
      // a new name from docs/CLASS.md may hold an old one (剑气斩, BACKLOG 85): it is taken out before looking
      for (const [p, n] of fields) for (const old of oldIn(n)) found.push(`${f} ${p}: ${n}（旧名 ${old}）`);
    }
    expect(found).toEqual([]);
  });

  it('still finds 剑气 on its own, and lets 剑气斩 through (BACKLOG 87: WORLD.md 旧名对照表 means 弧光斩 by 剑气)', () => {
    expect(oldIn('挥出一道剑气。')).toEqual(['剑气']);
    expect(oldIn('拔刀术蓄力时按剑气斩，把剑光压进鞘里。')).toEqual([]);
    expect(oldIn('剑气斩之后又一道剑气')).toEqual(['剑气']);
  });

  it('the old-name check actually finds names (so it cannot silently pass)', () => {
    expect(names(DEFAULT_DATA).length).toBeGreaterThan(15);
    expect(names({ a: [{ name: '上挑' }] })).toEqual([['a[0].name', '上挑']]);
    expect(strings({ d5: [['toby', '剑气']], line: 'x' })).toEqual([['d5[0][0]', 'toby'], ['d5[0][1]', '剑气'], ['line', 'x']]);
    const story = JSON.parse(fs.readFileSync('data/story.json', 'utf8')) as unknown;
    expect(strings(story).length).toBeGreaterThan(names(story).length + 50);
  });

  it('uses the new names from the setting', () => {
    expect(DEFAULT_DATA.hero.name).toBe('诺瓦');
    expect(Object.values(DEFAULT_DATA.skills).filter((s) => s.cls === 'gunner').map((s) => s.name)).toEqual(['上踢', '散弹', '手雷', '快枪', '回旋踢射', '滞空射击', '加农炮', '发条兵', '火焰喷射器', '哨戒炮台', '排热冲击', '齐射', '换弹', '加特林', '迫击炮', '星光炮', '旋翼蜂', '铁卫', '超载', '枪舞', '双枪连射', '致命一枪', '天降重装', '总动员', '双弹舱']); // BACKLOG 202, 204, 205, 207–209, 214–217
    expect(Object.values(DEFAULT_DATA.skills).filter((s) => s.cls === 'mage').map((s) => s.name)).toEqual(['气浪', '闪现', '引星', '扫光', '引力井', '空间切割', '火球', '冰锥', '雷击', '冰墙', '雷云', '火雨', '元素轮转', '火蜥蜴', '冰狼', '替身', '雷鸟', '石魔像', '共鸣爆发', '共鸣核心', '时停', '传送门', '逆转', '时差', '时空回廊']); // BACKLOG 247, 249, 250, 252, 253, 254, 259, 260, 261
    expect(Object.values(DEFAULT_DATA.skills).filter((s) => s.cls === 'assassin').map((s) => s.name)).toEqual(['扫腿', '烟雾弹', '甩刀', '乱刺', '影步', '锁链钩', '影印', '缚链', '影分身', '影杀', '影缚', '引爆', '酸液瓶', '麻痹针', '撕裂', '毒巢', '标记箭', '蛇吻', '捕兽夹', '撒沙', '箭雨', '爆炸陷阱', '营火', '蓄力射击', '围猎']); // BACKLOG 282, 284, 285
    expect(Object.values(DEFAULT_DATA.skills).filter((s) => s.cls !== 'gunner' && s.cls !== 'mage' && s.cls !== 'assassin' && s.cls !== 'knight').map((s) => s.name)).toEqual(['挑天斩', '坠星斩', '旋刃', '弧光斩', '裂骨斩', '暴走', '饮血突进', '鲜血链接', '断头台', '冰魂阵', '降灵', '镇魂斩', '亡骑召唤', '瘟魂阵', '拔刀术', '裂空波', '流光连斩', '轮斩', '换剑', '夺血', '炎魂阵', '剑气斩', '格挡', '血星', '统领降临', '剑域']); // 换剑 (BACKLOG 92); 格挡 (BACKLOG 112); 觉醒技 (BACKLOG 113); 流光连斩, 轮斩 (BACKLOG 96)
    expect(Object.values(DEFAULT_DATA.monsters).map((m) => m.name)).toEqual(['夜泥怪', '骷髅兵', '炸弹小鬼', '劫匪喽啰', '火枪劫匪', '灰狼', '失控发条兵', '星骸魔像', '夜蝠', '石像鬼', '晨曦卫兵', '星塔傀儡', '时之残影', '审判官', '夜魇', '晶甲虫', '墨影']); // M6: 墨影 (BACKLOG 162); M4 (BACKLOG 106, 108, 110, 118): docs/ART.md 小怪, SPEC M4 敌人总表
    expect(Object.values(DEFAULT_DATA.bosses).map((m) => m.name)).toEqual(['老霍克', '“火桶”巴克', '铁笼匠哈罗德', '大工头', '“黄铜亲王”鲍尔', '雷纳德', '赛勒斯', '维克多', '赛琳娜', '奥古斯丁', '你的影子']); // 你的影子 (BACKLOG 164), 雷纳德 (BACKLOG 107), 赛勒斯 (BACKLOG 109), 维克多 (BACKLOG 111), 赛琳娜 (BACKLOG 118), 奥古斯丁 (BACKLOG 119)
    expect(DEFAULT_DATA.equipment.slice(0, 16).map((e) => [e.name, tierName(e.tier)])).toEqual([
      ['守灯人的旧剑', '普通'], ['巡夜者长剑', '高级'], ['星铁大剑', '稀有'], ['流星雨', '史诗'],
      ['补丁皮甲', '普通'], ['巡夜者斗篷', '高级'], ['晨曦卫士胸甲', '稀有'],
      ['玛格的灯笼坠', '普通'], ['矿工的幸运币', '高级'], ['星屑戒指', '稀有'],
      ['补丁皮裤', '普通'], ['旧毡帽', '普通'], ['旧皮靴', '普通'], ['粗布手套', '普通'], ['麻绳手环', '普通'], ['铜指环', '普通'],
    ]); // the other 102 pieces (BACKLOG 65) are checked against docs/CLASS.md in tests/sim/drops.test.ts
    for (const e of DEFAULT_DATA.equipment) expect(e.desc).toBeTruthy();
    expect([TXT.title, TXT.subtitle, TXT.pageTitle]).toEqual(['坠星', '长夜将至', '坠星']);
  });
});

describe('data/text.json', () => {
  it('passes validation and a missing key is reported', () => {
    expect(textIssues(TXT)).toEqual([]);
    const { hudDoor: _gone, ...rest } = TXT;
    expect(textIssues(rest)).toEqual(['text.hudDoor 应该是文字']);
  });

  it('every {placeholder} in the text is one the code fills', () => {
    const filled: Record<string, string[]> = {
      resultComboValue: ['n'], fallForgot: ['thing'],
      forgeMax: ['lv', 'weapon'], forgeNext: ['lv', 'weapon', 'next', 'rate', 'fails', 'cost', 'gold'], forgeOk: ['lv', 'bonus'], forgeFails: ['n'],
      bagGet: ['tier', 'name'], lootItem: ['tier', 'name'], hudGold: ['gold'], hudRoom: ['room', 'rooms', 'time'], hudCount: ['count'],
      bannerRoom: ['room'], bannerWave: ['wave'], bannerBoss: ['name'], bannerRage: ['name'], bannerBossDown: ['name'],
      itemLv: ['lv', 'name'], statVal: ['name', 'v'], statValPct: ['name', 'v'], statPlus: ['name', 'v'], statPlusPct: ['name', 'v'],
      skillLearned: ['name'], skillTry: ['key'], skillTryTouch: ['key'],
      pickMaster: ['name'], pickLearn: ['skills'], pickPassives: ['passives'], pickBtn: ['name'],
    };
    for (const [k, v] of Object.entries(TXT)) {
      if (typeof v !== 'string') continue;
      const used = [...v.matchAll(/\{(\w+)\}/g)].map((m) => m[1]);
      for (const u of used) expect(filled[k] ?? [], `${k} uses {${u}}`).toContain(u);
    }
  });

  it('every data-t label in index.html is in text.ui, and those elements carry no hardcoded text', () => {
    const html = fs.readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
    const tags = [...html.matchAll(/<(\w+)[^>]*\sdata-t="(\w+)"[^>]*>([^<]*)</g)];
    expect(tags.length).toBeGreaterThan(15);
    for (const [, , key, inner] of tags) { expect(TXT.ui[key], key).toBeTruthy(); expect(inner, key).toBe(''); }
  });

  it('no word a player sees is about how the game is built (BACKLOG 234, CLAUDE.md 界面文字不要 AI 味)', () => {
    const TECH = /浏览器|服务器|网页|缓存|JSON|Ctrl\+W|localStorage/i;
    for (const f of fs.readdirSync('data')) expect(fs.readFileSync(`data/${f}`, 'utf8'), f).not.toMatch(TECH);
    // index.html without its styles, scripts, comments and what only ?dev shows (the tuning panel, 修改数据, `.devOnly`)
    const html = fs.readFileSync('index.html', 'utf8').replace(/<(style|script)[\s\S]*?<\/\1>|<!--[\s\S]*?-->/g, '')
      .replace(/<li class="devOnly">.*?<\/li>/g, '').replace(/<div class="ov" id="ovEdit">[\s\S]*?(?=<div id="swapPad")/, '');
    const at = html.indexOf('id="tune"'), body = at < 0 ? html : html.slice(0, at) + html.slice(html.indexOf('id="ovTitle"'));
    expect(body).toContain('id="ovHelp"'); expect(body).not.toContain('id="ovEdit"');
    expect(body.replace(/<[^>]*>/g, ' ')).not.toMatch(TECH);
    // the title: its name, its subtitle, buttons, and the one line for a storage in trouble or a phone held upright
    const title = html.slice(html.indexOf('id="ovTitle"'), html.indexOf('id="ovStory"'));
    expect([...title.matchAll(/<(?:p|h1)[^>]*?(?:id="(\w+)"|class="note (\w+)")/g)].map((m) => m[1] ?? m[2])).toEqual(['tLogo', 'tSub', 'pnote', 'tNote']);
  });

  it('fmt fills placeholders and leaves unknown ones', () => {
    expect(fmt(TXT.bannerBoss, { name: '老霍克' })).toBe('首领来袭：老霍克');
    expect(fmt('{a} 和 {b}', { a: 1 })).toBe('1 和 {b}');
  });
});

describe('M1 copy (docs/STORY.md M1 用的文案)', () => {
  it('has the three opening lines, the credits and the dungeon names; the M1 ending is gone (BACKLOG 37)', () => {
    expect(TXT.intro).toHaveLength(3);
    expect(TXT.intro[0]).toBe('天上的星星，一直替我们挡着长夜。');
    // BACKLOG 37: the M1 ending is replaced by 第一章结尾 (data/story.json chapterEnd, tested in gate.test.ts)
    expect('ending' in TXT).toBe(false);
    expect(JSON.stringify(TXT)).not.toContain('未完');
    expect(TXT.credits).toEqual([['监制', 'Fors'], ['设计、程序、美术、声音、测试', 'Claude']]);
    // M6 (BACKLOG 167): 声音 joined, and the column of the people who held up a lamp
    const m6 = fs.readFileSync('docs/STORY.md', 'utf8').split('### 制作人员名单（M6）')[1].split('\n### ')[0];
    for (const t of [TXT.credits[1].join(' '), TXT.creditsLamps, TXT.creditsLast]) expect(m6).toContain(t);
    expect(TXT.townName).toBe('落星镇');
    expect(DEFAULT_DATA.dungeons.filter((d) => d.chapter === 1).map((d) => d.name)).toEqual(['黑泥洼', '旧矿坑', '灰烬林', '发条矿场', '黄铜大厅']); // chapter 2 from BACKLOG 107
  });
});

describe('修炼场 words (BACKLOG 41, docs/STORY.md M3 用的文案·修炼场)', () => {
  it('every panel word is one listed in the STORY section', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8');
    const sec = story.slice(story.indexOf('### 修炼场（开发模式的界面用语）'), story.indexOf('## 陨落时忘掉的小事'));
    // BACKLOG 72: the M3.5 section adds the hero's level, 改属性, the ways and the terms (a note in （…） is not a word)
    const at = story.indexOf('### 修炼场（开发模式的界面用语，M3.5 新增）'), sec35 = story.slice(at, story.indexOf('\n### ', at + 1));
    expect(at).toBeGreaterThan(0);
    const listed = new Set((sec + '\n' + sec35).split('\n').filter((l) => l.startsWith('- ')).flatMap((l) => l.replace(/（[^）]*）/g, '').replace(/^- (.*?：)?/, '').split('、').map((w) => w.trim())));
    const words = Object.values(TXT.dojo).flatMap((v) => (typeof v === 'string' ? [v] : Object.values(v)));
    expect(words.length).toBeGreaterThan(15);
    for (const w of words) expect(listed.has(w), w).toBe(true);
  });
});

describe('M3 interface words (BACKLOG 59, SPEC M3 验收·文案)', () => {
  /** text.json keys added in M3: 选职业 (43), 训练场 and 拜师 (49), 选择角色 (60). */
  // trainFirst (先去训练场。) went in M3.6: 发条矿场 only looks at the level (BACKLOG 89)
  const M3_KEYS = ['classTitle', 'classLocked', 'classOk', 'bannerTrain', 'pickTitle', 'pickMaster', 'pickLearn', 'pickBtn',
    'pickBack', 'pickConfirm', 'pickYes', 'pickNo', 'roster', 'ui.new', 'ui.train'];
  it('every M3 word in text.json is written in docs/STORY.md “M3 用的文案” (placeholders aside)', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), m3 = story.slice(story.indexOf('M3 用的文案'));
    expect(m3.length).toBeLessThan(story.length);
    const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8')) as Record<string, unknown>;
    const missing: string[] = [];
    let n = 0;
    for (const key of M3_KEYS) {
      const v = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], T);
      expect(v, key).toBeDefined();
      for (const [p, str] of strings(v, key)) for (const frag of str.split(/\{[^}]*\}/).map((x) => x.trim()).filter(Boolean)) {
        n++; if (!m3.includes(frag)) missing.push(`${p}: ${frag}`);
      }
    }
    expect(n).toBeGreaterThan(20);
    expect(missing).toEqual([]);
  });
});

describe('M3.5 interface words (BACKLOG 61, docs/STORY.md M3.5 用的文案)', () => {
  it('every level word in text.json is written in docs/STORY.md “M3.5 用的文案” (placeholders aside)', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('## M3.5 用的文案');
    const m35 = story.slice(at, story.indexOf('\n## ', at + 5));
    expect(at).toBeGreaterThan(0);
    const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8')) as { level: Record<string, string>; resultLines: Record<string, string>; slots: Record<string, string>; statNames: Record<string, string> };
    // BACKLOG 63: the nine slots and the stat names too
    const frags = [...Object.values(T.level), T.resultLines.lv, ...Object.values(T.slots), ...Object.values(T.statNames)].flatMap((v) => v.split(/\{[^}]*\}/).map((x) => x.trim()).filter(Boolean));
    expect(frags.length).toBeGreaterThan(5);
    for (const f of frags) expect(m35.includes(f), f).toBe(true);
  });
});

describe('M3.5 words, the rest (BACKLOG 74, SPEC M3.5 验收·文案测试)', () => {
  /** text.json keys added in M3.5 after BACKLOG 61/63: 闪避 (69), 装备面板 (66), 糖摊 and 分解 (70), 材料强化 (71), 转职 (79), 技能面板 (76/77). */
  /** Keys under them added in M3.6 (BACKLOG 99): written in “M3.6 用的文案”, tested there. */
  const M36_LATER = ['shop.sellAllAsk', 'shop.noEpic', 'smash.askSet', 'smash.noEpic']; // the last two: M5 (BACKLOG 128), tested with the M5 words
  const M35_KEYS = ['dodge', 'bag', 'bagTitle', 'slotEmpty', 'itemLv', 'shop', 'smash', 'mats', 'mat', 'pay', 'change', 'pickConfirmTest', 'hudKeys', 'ui.shop', 'ui.change', 'ui.skills'];
  it('every one of them is written in docs/STORY.md “M3.5 用的文案” (placeholders aside)', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('## M3.5 用的文案');
    const m35 = story.slice(at, story.indexOf('\n## ', at + 5));
    expect(at).toBeGreaterThan(0);
    const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8')) as Record<string, unknown>;
    const missing: string[] = [];
    let n = 0;
    for (const key of M35_KEYS) {
      const v = key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], T);
      expect(v, key).toBeDefined();
      for (const [p, str] of strings(v, key)) for (const frag of str.split(/\{[^}]*\}/).map((x) => x.trim()).filter(Boolean)) {
        if (M36_LATER.includes(p)) continue;
        n++; if (!m35.includes(frag)) missing.push(`${p}: ${frag}`);
      }
    }
    expect(n).toBeGreaterThan(40);
    expect(missing).toEqual([]);
  });
  it('the material names are the five in the docs/CLASS.md 材料 table, in grade order', () => {
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), at = doc.indexOf('**材料**'), sec = doc.slice(at, doc.indexOf('\n\n', doc.indexOf('|', at) ));
    expect(at).toBeGreaterThan(0);
    const rows = sec.split('\n').filter((l) => l.startsWith('|') && !/^\|\s*[-:]/.test(l)).slice(1).map((l) => l.split('|')[2].trim());
    const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8')) as { mats: string[] };
    expect(rows).toHaveLength(5);
    expect(T.mats).toEqual(rows);
  });
});

describe('M3.6 words (BACKLOG 83, docs/STORY.md M3.6 用的文案)', () => {
  it('the M3.5 leftovers (BACKLOG 99): the forge title, the bulk-sale note and its second-click words', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('### M3.5 遗留的小修');
    const sec = story.slice(at, story.indexOf('\n## ', at + 5));
    expect(at).toBeGreaterThan(story.indexOf('## M3.6 用的文案'));
    const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8')) as { forgeTitle: string; shop: Record<string, string> };
    expect(T.forgeTitle).toBe('铁匠铺');
    // shop.noEpic was M3.6's 史诗不会被一键卖掉。 until M5 put 神器 in it (BACKLOG 128: tested with the M5 words)
    for (const v of [T.forgeTitle, T.shop.sellAllAsk])
      for (const frag of v.split(/\{[^}]*\}/).map((x) => x.trim()).filter(Boolean)) expect(sec.includes(frag), frag).toBe(true);
  });
  it('the skill bar words and key names are written in docs/STORY.md “M3.6 用的文案”', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('## M3.6 用的文案');
    const m36 = story.slice(at, story.indexOf('\n## ', at + 5));
    expect(at).toBeGreaterThan(0);
    const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8')) as Record<string, string>;
    for (const k of ['barFull', 'barTidy']) expect(m36.includes(T[k].replace(/。$/, '')), k).toBe(true);
    // the skill page (BACKLOG 84): its words are in M3.6, the ones it kept from the M3.5 skill panel in M3.5
    const m35 = story.slice(story.indexOf('## M3.5 用的文案'), at), P = T.skillsPanel as unknown as Record<string, unknown>;
    const frags = strings(P, 'skillsPanel').flatMap(([p, v]) => v.split(/\{[^}]*\}/).map((x) => [p, x.trim()] as const).filter(([, x]) => !!x));
    expect(frags.length).toBeGreaterThan(15);
    for (const [p, f] of frags) expect(m36.includes(f) || m35.includes(f), `${p}: ${f}`).toBe(true);
    for (const k of ['line', 'lineTouch', 'line2', 'bar', 'learned', 'notOnBar', 'flip']) expect(m36.includes(String(P[k])), k).toBe(true);
    const keyLine = m36.split('\n').find((l) => l.includes('技能栏格子上的键名'))!;
    expect(keyLine).toContain(DEFAULT_DATA.skillbar.labels.join('、'));
  });
  it('the slow-layer and break lines of the skill info (BACKLOG 86) are written in docs/STORY.md “M3.6 用的文案”; the freeze-chance line is gone', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('## M3.6 用的文案');
    const m36 = story.slice(at, story.indexOf('\n## ', at + 5));
    const tip = JSON.parse(fs.readFileSync('data/text.json', 'utf8')).tip as Record<string, string>;
    for (const k of ['slowTick', 'slowLayer', 'freezeAt', 'breakAt']) expect(m36.includes(tip[k]), k).toBe(true);
    expect(tip.freeze).toBeUndefined();
  });
  /** The 剑士's; the 枪手's are in “M8 用的文案” (BACKLOG 207), looked at below. */
  const M8_PASSIVES = [...DEFAULT_DATA.branches.cannon.passives, ...DEFAULT_DATA.branches.clock.passives, ...DEFAULT_DATA.branches.pistol.passives, ...DEFAULT_DATA.branches.element.passives, ...DEFAULT_DATA.branches.summon.passives, ...DEFAULT_DATA.branches.chrono.passives, ...DEFAULT_DATA.branches.raven.passives, ...DEFAULT_DATA.branches.venom.passives, ...DEFAULT_DATA.branches.hunter.passives, ...DEFAULT_DATA.branches.paladin.passives, ...DEFAULT_DATA.branches.judge.passives, ...DEFAULT_DATA.branches.dragon.passives /* M11 */ /* “M9 用的文案” (BACKLOG 252) */];
  it('the 训练场 board, the passives on the 拜师 cards, the passive info and the other-branch line (BACKLOG 89) are written in docs/STORY.md “M3.6 用的文案”; 先去训练场。 is gone', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('## M3.6 用的文案');
    const m36 = story.slice(at, story.indexOf('\n## ', at + 5));
    const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8'));
    const frags = [T.trainSign, T.pickPassives, T.tip.otherBranch, ...strings(T.passive, 'passive').filter(([p]) => !M8_PASSIVES.some((n) => p.includes(n))).map(([, v]) => v)]
      .flatMap((v: string) => v.split(/\{[^}]*\}/).map((x) => x.trim()).filter(Boolean));
    expect(frags.length).toBeGreaterThan(20);
    for (const f of frags) expect(m36.includes(f), f).toBe(true);
    // every passive in data/branches.json has its lines
    for (const b of Object.values(DEFAULT_DATA.branches)) for (const p of b.passives) expect(T.passive.lines[p], p).toBeDefined();
    expect(T.trainFirst).toBeUndefined();
  });
});

describe('every text.json string is written in docs/STORY.md (BACKLOG 100, SPEC M3.6 验收 “文案”)', () => {
  const story = fs.readFileSync('docs/STORY.md', 'utf8'), at = story.indexOf('## M3.6 用的文案');
  const m36 = story.slice(at, story.indexOf('\n## ', at + 5));
  const T = JSON.parse(fs.readFileSync('data/text.json', 'utf8')) as Record<string, unknown>;
  /** Each piece of each string between `{placeholders}`, with its path. */
  const pieces = (v: unknown, path: string): [string, string][] => strings(v, path).flatMap(([p, x]) => x.split(/\{[^}]*\}/).map((f) => [p, f.trim()] as [string, string]).filter(([, f]) => !!f));
  const get = (key: string): unknown => key.split('.').reduce<unknown>((o, k) => (o as Record<string, unknown> | undefined)?.[k], T);
  /** What M3.6 added or rewrote in text.json (against M3.5's): the 训练场 board, the 拜师 card, the skill bar and page, the skill and passive info. */
  const M36_KEYS = ['trainSign', 'pickPassives', 'barFull', 'barTidy', 'passive',
    ...['line', 'lineTouch', 'line2', 'bar', 'learned', 'empty', 'notOnBar', 'passives', 'flip'].map((k) => `skillsPanel.${k}`),
    ...['head', 'headNoType', 'cats.sword', 'cats.circle', 'cats.other', 'fromLevel', 'parts.drain', 'parts.roar', 'parts.knight', 'parts.finish', 'parts.great', 'parts.tachi', 'parts.dual', 'parts.light',
      'slowTick', 'slowLayer', 'freezeAt', 'breakAt', 'weaponNow', 'charge', 'ranged', 'invAfter', 'drawMore', 'drawStore', 'slashFirst', 'slashStore',
      'drainHeal', 'drainStr', 'drainBoss', 'drainWhiff', 'invGrab', 'otherBranch', 'frenzyDmg', 'frenzySpd', 'frenzyDrain', 'frenzyFloor',
      'possessTime', 'possessIce', 'possessFire', 'possessPlague', 'possessNeed', 'swapSlow', 'pct', 'pctCap', 'swapChain', 'linkShare', 'linkTime',
      'execMult', 'killHeal', 'killReset', 'knightFocus', 'knightTime', 'poisonAfter', 'poisonVuln', 'flurryWalk', 'wheelEach', 'wheelKeep'].map((k) => `tip.${k}`)];
  /** Older interface words still not written in docs/STORY.md: none since the M4 plan wrote them in (Q102, 2026-12-14). */
  const OLDER: string[] = [];

  it('the M3.6 words are each written in “M3.6 用的文案” (placeholders aside)', () => {
    expect(at).toBeGreaterThan(0);
    const missing: string[] = [];
    let n = 0;
    for (const key of M36_KEYS) {
      expect(get(key), key).toBeDefined();
      for (const [p, f] of pieces(get(key), key)) { if ([...DEFAULT_DATA.branches.cannon.passives, ...DEFAULT_DATA.branches.clock.passives, ...DEFAULT_DATA.branches.pistol.passives, ...DEFAULT_DATA.branches.element.passives, ...DEFAULT_DATA.branches.summon.passives, ...DEFAULT_DATA.branches.chrono.passives, ...DEFAULT_DATA.branches.raven.passives, ...DEFAULT_DATA.branches.venom.passives, ...DEFAULT_DATA.branches.hunter.passives, ...DEFAULT_DATA.branches.paladin.passives, ...DEFAULT_DATA.branches.judge.passives, ...DEFAULT_DATA.branches.dragon.passives /* M11 */].some((q) => p.includes(q))) continue; n++; /* the 枪手's: M8 */ if (!m36.includes(f)) missing.push(`${p}: ${f}`); }
    }
    expect(n).toBeGreaterThan(120);
    expect(missing).toEqual([]);
  });

  it('the M8 words are each written in “M8 用的文案” (placeholders aside, BACKLOG 202)', () => {
    const from = story.indexOf('## M8 用的文案'), m8 = story.slice(from, story.indexOf('\n## ', from + 5)); expect(from).toBeGreaterThan(0);
    const all = ['byCls.gunner', 'tip.cats.gun', 'tip.parts.bullet', 'tip.parts.close', 'tip.slideBack', 'tip.closeHeavy', 'passive.lines.过热', 'hudLocked', 'tip.parts.vent', 'tip.heatShot', 'tip.heatDone', 'tip.ventHot', 'tip.ventZero', 'tip.ventLocked'].flatMap((k) => { expect(get(k), k).toBeDefined(); return pieces(get(k), k); });
    expect(all.length).toBeGreaterThan(9); expect(all.filter(([, f]) => !m8.includes(f)).map(([p, f]) => `${p}: ${f}`)).toEqual([]);
  });

  it('the M9 words are each written in “M9 用的文案” (placeholders aside, BACKLOG 247)', () => {
    const from = story.indexOf('## M9 用的文案'), m9 = story.slice(from); expect(from).toBeGreaterThan(0);
    const all = ['byCls.mage', 'status.crystal', 'tip.cats.arcane', 'tip.blinkThrough', 'tip.blinkBurst', 'status.dye', 'react', 'passive.lines.元素反应', 'tip.strikeHeavy', 'tip.shock', 'tip.react', 'tip.marks', 'tip.parts.strike' /* BACKLOG 252 */, 'status.spirits', 'passive.lines.立约', 'passive.lines.共鸣', 'tip.spiritBound', 'tip.held', 'tip.tradeSafe', 'tip.tradeTaut', 'tip.tradeGolem', 'tip.tradeNone', 'status.past', 'status.ledger', 'passive.lines.旧我', 'tip.haltBook', 'tip.haltAgain', 'tip.haltHeavy', 'tip.haltBoss', 'tip.past', 'tip.parts.settle', 'hudBook', 'tip.parts.line', 'tip.parts.taut' /* BACKLOG 253 */].flatMap((k) => { expect(get(k), k).toBeDefined(); return pieces(get(k), k); });
    const words = [...all, ...Object.entries(DEFAULT_DATA.skills).filter(([, s]) => s.cls === 'mage').flatMap(([k, s]) => [[k, s.name], [k, s.desc]] as [string, string][]), ...(['atk1', 'atk2', 'atk3', 'dash', 'air'] as const).map((k): [string, string] => [k, DEFAULT_DATA.moves.mage[k].name])];
    expect(words.length).toBeGreaterThan(20); expect(words.filter(([, f]) => !m9.includes(f)).map(([p, f]) => `${p}: ${f}`)).toEqual([]);
  });

  it('the M10 words are each written in “M10 用的文案” (placeholders aside, BACKLOG 282)', () => {
    const from = story.indexOf('## M10 用的文案'), m10 = story.slice(from); expect(from).toBeGreaterThan(0); const A = DEFAULT_DATA.moves.assassin;
    const all = ['byCls.assassin', 'status.knives', 'status.quiver', 'status.prey', 'tip.pullArrow', 'tip.brandUp', 'tip.brandWalk', 'tip.brandBack', 'tip.trapPrey' /* BACKLOG 289 */, 'status.smoke', 'tip.cats.body', 'tip.parts.smoke', 'tip.smokeLost', 'tip.smokeBoss', 'tip.smokeCrit', 'tip.cats.dagger', 'tip.cats.thrown', 'tip.cats.shade', 'tip.parts.fan', 'tip.parts.jab', 'tip.parts.lastJab', 'tip.parts.hook', 'tip.fanStick', 'tip.fanDrop', 'tip.jabsOn', 'tip.pullEach', 'tip.slipSafe', 'tip.slipPlain', 'tip.hookSelf' /* BACKLOG 284 */, 'tip.cats.bow', 'tip.cats.trap', 'tip.parts.sand', 'tip.parts.trap', 'tip.parts.arrow', 'tip.blind', 'tip.blindBoss', 'tip.trapHold', 'tip.trapBoss', 'tip.arrowStick', 'tip.arrowNear' /* BACKLOG 285 */, 'status.imprint', 'passive.lines.背刺', 'tip.imprintTime', 'tip.imprintJump', 'tip.imprintNew', 'tip.backUp', 'tip.parts.land' /* 287 */, 'status.venom', 'passive.lines.淬毒', 'passive.lines.五毒', 'tip.fangCoat', 'tip.smokeFog', 'tip.snapRest', 'tip.snapKinds', 'tip.snapHeavy', 'tip.snapUsed', 'tip.ailTime', 'tip.ails.numb', 'tip.ails.blind', 'tip.fiveUp', 'tip.parts.coat', 'tip.parts.kinds' /* 288 */, 'tip.lastCoat', 'tip.snapTaint', 'tip.chainAlone', 'tip.killLured', 'tip.rendOut', 'status.awake.lastNone' /* 308 */].flatMap((k) => { expect(get(k), k).toBeDefined(); return pieces(get(k), k); });
    const words = [...all, ...Object.entries(DEFAULT_DATA.skills).filter(([, s]) => s.cls === 'assassin').flatMap(([k, s]) => [[k, s.name], ...pieces(s.desc, k)] as [string, string][]), ...(['atk1', 'atk2', 'atk3', 'far1', 'far2', 'far3', 'bow1', 'bow2', 'bow3', 'dash', 'air', 'pull', 'pin'] as const).map((k): [string, string] => [k, A[k].name!])];
    expect(words.length).toBeGreaterThan(20); expect(words.filter(([, w]) => !m10.includes(w)).map(([p, w]) => `${p}: ${w}`)).toEqual([]);
  });

  it('the M11 words are each written in “M11 用的文案” (placeholders aside, BACKLOG 316)', () => {
    const from = story.indexOf('## M11 用的文案'), m11 = story.slice(from), G = DEFAULT_DATA.skills.guard.byCls!.knight; expect(from).toBeGreaterThan(0);
    const all = ['pick.shapes', 'status.pet', 'passive.lines.火花', 'pickFx.dragon', 'pick.short.free', 'pick.short.ward', 'pick.short.drill', 'pick.short.wing', 'pick.short.mount', 'tip.parts.ram', 'tip.parts.ramWall', 'tip.parts.pounceOn' /* BACKLOG 324 */, 'status.reliquary', 'passive.lines.罪状', 'passive.lines.罪匣', 'pickFx.judge' /* BACKLOG 322 */, 'status.holy', 'passive.lines.圣能', 'pickFx.paladin', 'tip.parts.sideHammer' /* BACKLOG 321 */, 'byCls.knight.guard', 'byCls.knight.break', 'byCls.knight.moves.0', 'byCls.knight.moves.1', 'status.gift', 'status.eyed.shield', 'tip.shield', 'tip.cats.shield'].flatMap((k) => { expect(get(k), k).toBeDefined(); return pieces(get(k), k); });
    const words = [...all, ['guard', G.name], ['guard', G.desc], ...Object.entries(DEFAULT_DATA.skills).filter(([, s]) => s.cls === 'knight').flatMap(([k, s]) => [[k, s.name], ...pieces(s.desc, k)] as [string, string][])] as [string, string][];
    expect(words.length).toBeGreaterThan(20); expect(words.filter(([, w]) => !m11.includes(w)).map(([p, w]) => `${p}: ${w}`)).toEqual([]);
  });

  it('the M5.5 words are each written in “M5.5 用的文案”, or in “百星井补的几句” of “M6 用的文案” (placeholders aside, BACKLOG 159, 161b)', () => {
    const from = story.indexOf('## M5.5 用的文案'), more = story.indexOf('### 百星井补的几句');
    expect(more).toBeGreaterThan(story.indexOf('## M6 用的文案'));
    const m55 = story.slice(from, story.indexOf('\n## ', from + 5)) + story.slice(more, story.indexOf('\n### ', more + 5)) + ['枪手', '魔法师', '刺客', '骑士'].map((c) => story.slice(story.indexOf(`### 残光（${c}）`)).split('\n### ')[0]).join(''); // (well.boonFxByCls, BACKLOG 212, 257, 292)
    expect(from).toBeGreaterThan(0);
    const all = ['well', 'gear.hudSet', 'gear.hudEpic', 'gear.tagSet', 'gear.tagEpic', 'tip.guardBreak', 'tip.starShares'].flatMap((k) => { expect(get(k), k).toBeDefined(); return pieces(get(k), k); });
    expect(all.length).toBeGreaterThan(40);
    expect(all.filter(([, f]) => !m55.includes(f)).map(([p, f]) => `${p}: ${f}`)).toEqual([]);
  });

  it('a sweep over every string in text.json: each piece is somewhere in docs/STORY.md', () => {
    const all = pieces(T, '');
    expect(all.length).toBeGreaterThan(500);
    const missing = all.filter(([, f]) => !story.includes(f)).map(([p, f]) => `${p.replace(/^\./, '')}: ${f}`);
    expect(missing.filter((m) => !OLDER.includes(m))).toEqual([]);
    // the list holds only what is still missing (one written into docs/STORY.md comes off it)
    expect(OLDER.filter((m) => !missing.includes(m))).toEqual([]);
    // SPEC M4 验收: the list is empty (BACKLOG 121)
    expect(OLDER).toEqual([]);
  });
});
