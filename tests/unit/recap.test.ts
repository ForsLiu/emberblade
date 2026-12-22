// BACKLOG 36: the result recap (docs/STORY.md 结算模板, SPEC 8) and naming the hero on 新游戏.
import fs from 'node:fs';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { resetRun, tick } from '../../src/logic/flow';
import { kill } from '../../src/logic/combat';
import { fixSeed } from '../../src/logic/rng';
import { fixSave } from '../../src/logic/gear';
import { pickup } from '../../src/logic/loot';
import { cleanName, heroName, storyLine } from '../../src/logic/story';
import { TXT } from '../../src/logic/text';
import { recordInterrupt, recordLit, recordLoot, runStats } from '../../src/logic/stats';
import { aleMugs, bestLoot, recapLines, RECAP_MAX, type RecapStats } from '../../src/logic/recap';
import { fmtTime } from '../../src/logic/util';

const STORY_MD = fs.readFileSync(new URL('../../docs/STORY.md', import.meta.url), 'utf8');
/** The bullet lines of docs/STORY.md 结算模板, with 「／」 alternatives split apart. */
const TEMPLATE = STORY_MD.split('## 结算模板')[1].split('\n## ')[0].split('\n').filter((l) => l.startsWith('- ')).flatMap((l) => l.slice(2).split('（')[0].split('／'));
const PLACE = { name: '阿星', dungeon: '黑泥洼', boss: '老霍克' };
const base = (o: Partial<RecapStats> = {}): RecapStats => ({ time: 95, litWho: [], bossInterrupts: 0, falls: 0, forgot: [], tripLoot: [], maxCombo: 0, dmgTaken: 0, ...o });
/** The hero falls for real: killed, then the 陨落 panel's turn comes (it picks the forgotten thing). */
function fall(): void { kill(W.hero!, 1); for (let i = 0; i < 200 && game.mode === 'play'; i++) tick(STEP); }

beforeEach(() => { fixSeed(3); W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); resetRun(); });
afterEach(() => { fixSeed(null); });

describe('recap text', () => {
  it('every sentence and the signature are word for word from docs/STORY.md 结算模板', () => {
    // enterDiff is docs/STORY.md 结算（M5）'s first sentence for 冒险 and 王者 (tests/unit/difficulty.test.ts)
    // copies and lamps are 结算（终幕）'s (BACKLOG 167)
    const { enterDiff, copies, lamps, ...lines } = TXT.resultLines, m6 = STORY_MD.split('### 结算（终幕）')[1].split('\n### ')[0];
    for (const t of [copies, lamps]) expect(m6).toContain('- ' + t);
    expect(STORY_MD.split('### 结算（M5）')[1].split('\n### ')[0]).toContain(enterDiff);
    expect(Object.values(lines).sort()).toEqual(TEMPLATE.filter((t) => t !== '——皮普 记').sort());
    expect(TEMPLATE).toContain(TXT.resultSign);
  });
});

describe('recapLines', () => {
  it('several bosses on one trip (百星井): the one interrupted most by name with its own count, not the last room\'s (BACKLOG 160)', () => {
    resetRun(); recordInterrupt('奥古斯丁'); recordInterrupt('雷纳德'); recordInterrupt('雷纳德');
    const st = runStats(); expect(st.bossInterrupts).toBe(3); expect(st.broke).toEqual({ 奥古斯丁: 1, 雷纳德: 2 });
    expect(recapLines(st, { ...PLACE, boss: '维克多' })).toContain('打断了雷纳德2次。');
    resetRun(); recordInterrupt('奥古斯丁'); recordInterrupt('雷纳德');
    expect(recapLines(runStats(), PLACE)).toContain('打断了奥古斯丁1次。');
    resetRun(); expect(recapLines(runStats(), PLACE)).toContain('一次也没打断。');
  });
  it('every number in the sentences is the run stats', () => {
    resetRun(); game.stats.t = 187.4; game.stats.maxCombo = 23; game.stats.dmgTaken = 1234;
    recordLit('hock'); recordInterrupt(); recordInterrupt(); recordInterrupt(); recordLoot(0); recordLoot(5);
    fall(); resetRun(true); game.stats.t = 187.4; game.stats.maxCombo = 23; game.stats.dmgTaken = 1234;
    const st = runStats(), lines = recapLines(st, PLACE);
    expect(st.falls).toBe(1); expect(st.forgot).toHaveLength(1);
    expect(lines[0]).toBe(`阿星进入黑泥洼，${fmtTime(st.time)}后归来。`);
    expect(lines[1]).toBe('点亮了老霍克。');
    expect(lines[2]).toBe(`打断了老霍克${st.bossInterrupts}次。`); expect(st.bossInterrupts).toBe(3);
    expect(lines[3]).toBe(`陨落${st.falls}次，忘了${st.forgot[0]}。`);
    const best = bestLoot(st.tripLoot)!;
    expect(lines[4]).toBe(`带回一件${TXT.tiers[best.tier]}：${best.name}。`);
    expect(best.tier).toBe(Math.max(W.D.equipment[0].tier, W.D.equipment[5].tier));
    expect(lines).toHaveLength(RECAP_MAX);
  });

  it('the combo and ale lines use the stats; ale is damage ÷ hero.aleHurt rounded down, at least one', () => {
    const lines = recapLines(base({ maxCombo: 17, dmgTaken: 260 }), PLACE);
    expect(lines).toEqual(['阿星进入黑泥洼，1:35后归来。', '一次也没打断。', '一次也没陨落。', '最长一口气连击了17下。', `挨的打折成金币，够买${Math.floor(260 / W.D.hero.aleHurt)}杯麦酒。`]);
    const A = W.D.hero.aleHurt;
    expect(aleMugs(0)).toBe(1); expect(aleMugs(A - 1)).toBe(1); expect(aleMugs(2 * A)).toBe(2); expect(aleMugs(3 * A - 1)).toBe(2);
    W.D.hero.aleHurt = 100; expect(aleMugs(260)).toBe(2);
  });

  it('lit people → 点亮了{人名}; no interrupt → 一次也没打断。; no fall → 一次也没陨落。', () => {
    const lit = recapLines(base({ litWho: ['finn', 'lyra', 'grin'] }), PLACE);
    expect(lit[1]).toBe(`点亮了芬恩${TXT.resultJoin}莉拉${TXT.resultJoin}格林。`);
    expect(lit).toContain('一次也没打断。'); expect(lit).toContain('一次也没陨落。');
    expect(recapLines(base(), PLACE).some((l) => l.startsWith('点亮了'))).toBe(false);
    const two = recapLines(base({ falls: 2, forgot: ['早饭吃的什么', '怎么吹口哨'], bossInterrupts: 1 }), PLACE);
    expect(two).toContain('打断了老霍克1次。'); expect(two).toContain(`陨落2次，忘了早饭吃的什么${TXT.resultJoin}怎么吹口哨。`);
  });

  it('always 3 to 5 sentences, in the SPEC order, the name in the first', () => {
    const order = ['enter', 'lit', 'broke|noBreak', 'fell|noFall', 'gear', 'combo', 'ale'];
    const kind = (l: string): number => order.findIndex((k) => k.split('|').some((x) => {
      const tpl = TXT.resultLines[x as keyof typeof TXT.resultLines]; return new RegExp('^' + tpl.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{[^}]+\}/g, '.+') + '$').test(l);
    }));
    for (const litWho of [[], ['hock'], ['finn', 'lyra']]) for (const bossInterrupts of [0, 2]) for (const falls of [0, 1]) for (const tripLoot of [[], [3]]) for (const maxCombo of [0, 9]) {
      const lines = recapLines(base({ litWho, bossInterrupts, falls, forgot: falls ? ['睡觉朝哪边'] : [], tripLoot, maxCombo, dmgTaken: 300 }), PLACE);
      expect(lines.length).toBeGreaterThanOrEqual(3); expect(lines.length).toBeLessThanOrEqual(5);
      expect(lines[0].startsWith('阿星')).toBe(true);
      const ks = lines.map(kind); expect(ks.every((k) => k >= 0)).toBe(true);
      expect([...ks].sort((a, b) => a - b)).toEqual(ks);
    }
  });
});

describe('the trip: 再来 keeps falls and things forgotten', () => {
  it('falls and forgot carry over a retry and start over on a new departure', () => {
    fall();
    const f1 = runStats().forgot; expect(runStats().falls).toBe(1); expect(f1).toHaveLength(1);
    resetRun(true); fall();
    expect(runStats().falls).toBe(2); expect(runStats().forgot.slice(0, 1)).toEqual(f1);
    expect(runStats().forgot).toEqual(save.forgotLog.map((i) => TXT.forgotten[i]));
    resetRun(true); expect(runStats().falls).toBe(2);
    resetRun(); expect([runStats().falls, runStats().forgot, runStats().litWho]).toEqual([0, [], []]);
  });
});

describe('result gear list (BACKLOG 54)', () => {
  it('fall once, clear: the list is the whole trip and holds the gear named in 皮普\'s sentence', () => {
    const eq = (v: number) => pickup({ isItem: true, k: 'eq', v, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, w: 10 });
    eq(5); fall();
    resetRun(true); eq(0);
    expect(game.loot).toEqual([0]);
    const st = runStats();
    expect(st.tripLoot).toEqual([5, 0]);
    const best = bestLoot(st.tripLoot)!;
    expect(st.tripLoot.map((id) => W.D.equipment[id].name)).toContain(best.name);
    expect(recapLines(st, PLACE).some((l) => l.includes(best.name))).toBe(true);
  });
});

describe('naming (BACKLOG 36)', () => {
  it('trims, cuts to six characters, and an empty name means 诺瓦', () => {
    expect(W.D.hero.nameMax).toBe(6);
    expect(cleanName('  阿星  ')).toBe('阿星');
    expect(cleanName('一二三四五六七八')).toBe('一二三四五六');
    expect(cleanName('一二三四五 六七')).toBe('一二三四五');
    expect(cleanName('🌟星星点点亮亮')).toBe('🌟星星点点亮');
    expect(cleanName('   ')).toBe(''); expect(cleanName(42)).toBe(''); expect(cleanName(undefined)).toBe('');
    save.name = cleanName('   '); expect(heroName()).toBe('诺瓦');
    save.name = cleanName(' 阿星 '); expect(heroName()).toBe('阿星');
  });

  it('the saved name fills {名字} and the first recap sentence; an old save without a name reads as 诺瓦', () => {
    save.name = '阿星';
    expect(storyLine('gate.mag')!.text).toBe('阿星的事，阿星自己定。');
    expect(recapLines(base(), { ...PLACE, name: heroName() })[0].startsWith('阿星进入')).toBe(true);
    const s = save as unknown as Record<string, unknown>;
    delete s.name; fixSave(); expect(save.name).toBe(''); expect(heroName()).toBe('诺瓦');
    s.name = '  一二三四五六七  '; fixSave(); expect(save.name).toBe('一二三四五六');
    s.name = 7; fixSave(); expect(save.name).toBe('');
  });
});
