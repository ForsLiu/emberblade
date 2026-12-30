// BACKLOG 304: 你的影子 of a 刺客 — the three it takes, any branch or none; what 终幕 and the endings say to the three branches; the 镜湖
// open to them; every ending within reach of their own hands (the 拧刀 in front of the hollow, review 282).
import fs from 'node:fs';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { bot, setBot } from '../../src/logic/bot';
import { CLASSES } from '../../src/logic/classes';
import { hitTarget } from '../../src/logic/combat';
import { clone, DEFAULT_DATA, type BranchId } from '../../src/logic/data';
import { ENDINGS, endingPages } from '../../src/logic/endings';
import { skipToRoom, resetRun, tick } from '../../src/logic/flow';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { pickCopies } from '../../src/logic/shadowCopy';
import { game, newSave, save, W } from '../../src/logic/state';
import { countChars, storyLine, STORY } from '../../src/logic/story';
import { arriveTown, leaveTown, townView } from '../../src/logic/town';

const S = DEFAULT_DATA.bosses.shadow, OURS = ['raven', 'venom', 'hunter'] as const, HOLE = 10;
const WANT = { raven: ['slipBehind', 'hookChain', 'sweep'], venom: ['fang', 'sand', 'knifeFan'], hunter: ['beartrap', 'arrowRain', 'sweep'] };
const who = (cls: 'swordsman' | 'gunner' | 'assassin', branch: BranchId | null, more: object = {}): void => { Object.assign(save, newSave(cls), { cls, branch, started: true, finished: true, beat: true, cleared: 10, lv: 42 }, more); };
beforeEach(() => { fixSeed(304); W.D = clone(DEFAULT_DATA); leaveTown(); Object.assign(game, { god: false, frozen: false, slowmo: false, dojo: null, train: null, lake: null, gate: null, well: null, diff: 'normal' }); for (const k in inp.held) inp.held[k] = false; });
afterEach(() => { fixSeed(null); leaveTown(); Object.assign(save, newSave()); });

describe('你的影子 of a 刺客', () => {
  it('it can do every skill of theirs that hits by itself: 17; not 烟雾弹, 影印, 影分身, 引爆, 营火 nor the 觉醒技', () => {
    const own = Object.entries(DEFAULT_DATA.skills).filter(([, k]) => k.cls === 'assassin').map(([k]) => k), no = ['smoke', 'imprint', 'decoy', 'detonate', 'campfire', 'twinShade', 'nest', 'hunt'];
    expect(own.filter((k) => !S.copies![k]).sort()).toEqual(no.sort()); expect(own.length - no.length).toBe(17);
  });
  it('the branch\'s own when none were counted, the 影舞者\'s with no master; at least two of the three always the branch\'s own', () => {
    for (const b of OURS) { who('assassin', b); expect(pickCopies(S)).toEqual(WANT[b]); expect(WANT[b].filter((k) => DEFAULT_DATA.skills[k].school === b)).toHaveLength(2); }
    who('assassin', null); expect(pickCopies(S)).toEqual(WANT.raven);
    const top = (b: BranchId, uses: Record<string, number>): string[] => { who('assassin', b, { uses }); return pickCopies(S); };
    expect(top('raven', { sweep: 90, knifeFan: 80, jabs: 70, shadowKill: 20, linkChain: 10, rise: 99, gust: 99, imprint: 99 })).toEqual(['sweep', 'shadowKill', 'linkChain']);
    expect(top('venom', { sweep: 90, knifeFan: 80, jabs: 70, rend: 5, detonate: 99 })).toEqual(['sweep', 'rend', 'fang']); expect(top('hunter', { brand: 9, fullDraw: 8, jabs: 7, campfire: 99 })).toEqual(['brand', 'fullDraw', 'jabs']);
  });
  it('the three branches and no master go into its room and fight it a while: nothing thrown', () => {
    for (const b of [...OURS, null]) {
      who('assassin', b); resetRun(); game.dungeon = HOLE; skipToRoom(2); game.god = true; for (let i = 0; i < 600; i++) tick(STEP);
      const e = W.ents.find((m) => m.bid === 'shadow')!; expect(e.copies, String(b)).toHaveLength(3); for (const k of e.copies!) expect(DEFAULT_DATA.skills[k].cls).toBe('assassin');
    }
  });
});

describe('what is said to the 刺客', () => {
  const story = fs.readFileSync('docs/STORY.md', 'utf8'), part = story.slice(story.indexOf('### 终幕和结局里刺客三派的句子'), story.indexOf('### 主线里默认主角是剑士的句子，刺客换成什么'));
  it('the word 皮普 passes on, once, each branch its own, as docs/STORY.md has it', () => {
    for (const b of OURS) {
      who('assassin', b); save.flags.seen = ['lake.shadow']; leaveTown(); arriveTown(save); expect(townView(save).guide.key).toBe(`master.${b}`); expect(save.flags.seen).toContain(`master.${b}`);
      expect(part).toContain(`| master.${b} | ${DEFAULT_DATA.branches[b].name} | pip | ${STORY.lines[`master.${b}`][1]} |`); leaveTown(); arriveTown(save); expect(townView(save).guide.key).not.toMatch(/^master/);
    }
  });
  it('缺的那一大块: only the 影舞者 says it, once, behind the first words in the room, until 终幕 is over', () => {
    const said = (b: BranchId | null, more: object = {}, cls: 'assassin' | 'swordsman' = 'assassin'): string[] => { who(cls, b); Object.assign(save, more); save.flags.seen = []; resetRun(); game.dungeon = HOLE; skipToRoom(2); const h = W.hero!; for (let i = 0; i < 900; i++) { h.hp = h.maxHp; tick(STEP); } return save.flags.seen.filter((k) => k.startsWith('hole.')); };
    expect(said('raven')).toEqual(expect.arrayContaining(['hole.no', 'hole.reply', 'hole.raven'])); for (const b of ['venom', 'hunter', null] as const) { const l = said(b); expect(l).toContain('hole.reply'); expect(l).not.toContain('hole.raven'); }
    expect(said('saint', {}, 'swordsman')).not.toContain('hole.raven'); expect(said('raven', { over: true })).toEqual([]); expect(part).toContain(`| hole.raven | 影舞者 | hero | ${STORY.lines['hole.raven'][1]} |`);
  });
  it('the third page of 世界记得的事 is the branch\'s, in every ending; no page empty, no sentence over 20 characters; the moon only in 《新月》', () => {
    const third = ENDINGS.world[2] as { if: string; say: string }[]; for (const l of third.slice(9)) expect(part).toContain(l.say);
    for (const end of ['star', 'cut', 'moon'] as const) for (const b of OURS) {
      who('assassin', b); const pages = endingPages(end), say = pages.flat(); expect(say.filter((t) => third.some((l) => l.say === t))).toEqual([third.find((l) => l.if === b)!.say]);
      for (const p of pages) { expect(p.length).toBeGreaterThan(0); for (const t of p) { expect(countChars(t), t).toBeLessThanOrEqual(20); if (end !== 'moon') expect(t).not.toContain('月'); } }
    }
  });
  it('the invitation: struck down, from 奥古斯丁 and from 托比; the others hear theirs', () => {
    who('assassin', 'raven'); expect([storyLine('d10.cut')!.text, storyLine('talk.invite')!.text]).toEqual(['请帖划破了，你还是来了。', '请帖你给划了？上头写了管饭没有？']);
    who('swordsman', 'saint'); expect(storyLine('d10.cut')!.text).toBe('请帖砍了，你还是来了。'); who('gunner', 'clock'); expect(storyLine('d10.cut')!.text).toBe('请帖打下来了，你还是来了。');
  });
});

describe('the last blow by a 刺客\'s own hands: every ending can be had', () => {
  /** It kneels at x 400 and the three have lit up; the hero 30 px in front of the hollow, facing it. */
  const kneels = (b: BranchId | null, dx = 30): void => {
    who('assassin', b); save.flags.seen = Object.keys(STORY.lines); save.flags.shards = ['buck', 'harold', 'foreman', 'baul', 'reynard']; resetRun(); game.dungeon = HOLE; skipToRoom(2); const e = game.boss!, h = W.hero!; for (let i = 0; i < 300 && e.state === 'spawn'; i++) tick(STEP);
    Object.assign(e, { x: 400, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(h, { x: 366, y: 222, z: 0, state: 'idle', move: null }); hitTarget(h, e, { mult: 1 }, h.x);
    for (let i = 0; i < 300 && game.choice?.phase !== 'lit'; i++) tick(STEP); for (let i = 0; i < 40; i++) tick(STEP); expect(game.choice!.phase).toBe('lit');
    const f = game.choice!.e.face; Object.assign(h, { x: 400 + f * dx, y: 222, z: 0, vx: 0, face: -f, state: 'idle', move: null, mkey: null });
  };
  afterEach(() => { game.choice = null; });
  it('《斩影》: 普攻 held in front of the hollow: the 匕首 come out though nothing there is a foe, and 拧刀 is the heavy one; from afar never', () => {
    for (const b of [...OURS, null]) for (const dx of [24, 40]) {
      kneels(b, dx); inp.held.atk = true; const l = new Set<string>(); for (let i = 0; i < 180 && !game.choice!.end; i++) { tick(STEP); if (W.hero!.move) l.add(W.hero!.move.name); } inp.held.atk = false; expect(game.choice!.end, `${b} ${dx}`).toBe('cut'); expect([...l], `${b}`).toContain(DEFAULT_DATA.moves.assassin.atk3.name);
    }
    for (const b of [...OURS, null]) { kneels(b); const f = game.choice!.e.face; inp.held.atk = true; for (let i = 0; i < 240; i++) { Object.assign(W.hero!, { x: 400 - f * 130, face: f }); tick(STEP); } inp.held.atk = false; expect([game.choice!.end, game.choice!.hits], `${b}, afar`).toEqual([null, 0]); }
  });
  it('before the three light up the hollow is nobody: he throws', () => { kneels('raven'); game.choice!.phase = 'wait'; game.choice!.quiet = -99; inp.held.atk = true; tick(STEP); tick(STEP); inp.held.atk = false; expect(W.hero!.move!.name).toBe(DEFAULT_DATA.moves.assassin.far1.name); });
  it('《归天》 and 《新月》 by the walking auto-fighter\'s real inputs', () => {
    for (const b of OURS) for (const end of ['star', 'moon', 'cut'] as const) {
      kneels(b); bot.ending = end; setBot(true, 'walk'); for (let i = 0; i < 1200 && !game.choice!.end; i++) tick(STEP); setBot(false); bot.ending = null; expect(game.choice!.end, `${b} ${end}`).toBe(end);
    }
  });
});

it('nothing is shut to the 刺客 any more', () => { expect(CLASSES[3].shut).toBeUndefined(); });
