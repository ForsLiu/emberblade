// BACKLOG 270: 你的影子 of a 魔法师 — the three it takes, any branch or none; what 终幕 and the endings say to the three branches; the 镜湖
// open to them; every ending within reach of their own hands.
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

const S = DEFAULT_DATA.bosses.shadow, MAGE = ['element', 'summon', 'chrono'] as const, HOLE = 10;
const WANT = { element: ['fireball', 'icicle', 'gust'], summon: ['salamander', 'iceWolf', 'gust'], chrono: ['gravity', 'slit', 'starcall'] };
const who = (cls: 'swordsman' | 'gunner' | 'mage', branch: BranchId | null, more: object = {}): void => { Object.assign(save, newSave(cls), { cls, branch, started: true, finished: true, beat: true, cleared: 10, lv: 42 }, more); };
beforeEach(() => { fixSeed(270); W.D = clone(DEFAULT_DATA); leaveTown(); Object.assign(game, { god: false, frozen: false, slowmo: false, dojo: null, train: null, lake: null, gate: null, well: null, diff: 'normal' }); for (const k in inp.held) inp.held[k] = false; });
afterEach(() => { fixSeed(null); leaveTown(); Object.assign(save, newSave()); });

describe('你的影子 of a 魔法师', () => {
  it('it can do every skill of theirs that hits by itself: 16; not 闪现, 替身, 时停, 传送门, 逆转, 时差 nor the 觉醒技', () => {
    const own = Object.entries(DEFAULT_DATA.skills).filter(([, k]) => k.cls === 'mage').map(([k]) => k), no = ['blink', 'trade', 'halt', 'portal', 'turnBack', 'drift', 'cycle', 'resonate', 'corridor'];
    expect(own.filter((k) => !S.copies![k]).sort()).toEqual(no.sort()); expect(own.length - no.length).toBe(16); expect(Object.keys(S.copies!)).toHaveLength(70);
  });
  it('the branch\'s own when none were counted, the 元素师\'s with no master; at least two of the three always the branch\'s own', () => {
    for (const b of MAGE) { who('mage', b); expect(pickCopies(S)).toEqual(WANT[b]); expect(WANT[b].filter((k) => DEFAULT_DATA.skills[k].school === b)).toHaveLength(2); }
    who('mage', null); expect(pickCopies(S)).toEqual(WANT.element);
    const top = (b: BranchId, uses: Record<string, number>): string[] => { who('mage', b, { uses }); return pickCopies(S); };
    expect(top('element', { gust: 90, starcall: 80, ray: 70, strike: 20, iceWall: 10, rise: 99, kick: 99, blink: 99 })).toEqual(['gust', 'strike', 'iceWall']);
    expect(top('summon', { gust: 90, starcall: 80, ray: 70, fireball: 60, chord: 5, trade: 50 })).toEqual(['gust', 'chord', 'salamander']); expect(top('chrono', { slit: 9, gravity: 8, ray: 7, halt: 99 })).toEqual(['slit', 'gravity', 'ray']);
  });
  it('the three branches and no master go into its room and fight it a while: nothing thrown', () => {
    for (const b of [...MAGE, null]) {
      who('mage', b); resetRun(); game.dungeon = HOLE; skipToRoom(2); game.god = true; for (let i = 0; i < 600; i++) tick(STEP);
      const e = W.ents.find((m) => m.bid === 'shadow')!; expect(e.copies, String(b)).toHaveLength(3); for (const k of e.copies!) expect(DEFAULT_DATA.skills[k].cls).toBe('mage');
    }
  });
});

describe('what is said to the 魔法师', () => {
  const story = fs.readFileSync('docs/STORY.md', 'utf8'), part = story.slice(story.indexOf('### 终幕和结局里魔法师三派的句子'), story.indexOf('### 技能信息（魔法师）'));
  it('the word 皮普 passes on, once, each branch its own, as docs/STORY.md has it', () => {
    for (const b of MAGE) {
      who('mage', b); save.flags.seen = ['lake.shadow']; leaveTown(); arriveTown(save); expect(townView(save).guide.key).toBe(`master.${b}`); expect(save.flags.seen).toContain(`master.${b}`);
      expect(part).toContain(`| master.${b} | ${DEFAULT_DATA.branches[b].name} | pip | ${STORY.lines[`master.${b}`][1]} |`); leaveTown(); arriveTown(save); expect(townView(save).guide.key).not.toMatch(/^master/);
    }
  });
  it('the third page of 世界记得的事 is the branch\'s, in every ending; no page empty, no sentence over 20 characters; the moon only in 《新月》', () => {
    const third = ENDINGS.world[2] as { if: string; say: string }[]; for (const l of third.slice(6, 9)) expect(part).toContain(l.say);
    for (const end of ['star', 'cut', 'moon'] as const) for (const b of MAGE) {
      who('mage', b); const pages = endingPages(end), say = pages.flat(); expect(say.filter((t) => third.some((l) => l.say === t))).toEqual([third.find((l) => l.if === b)!.say]);
      for (const p of pages) { expect(p.length).toBeGreaterThan(0); for (const t of p) { expect(countChars(t), t).toBeLessThanOrEqual(20); if (end !== 'moon') expect(t).not.toContain('月'); } }
    }
  });
  it('the invitation: struck down, from 奥古斯丁 and from 托比; the other two classes hear theirs', () => {
    who('mage', 'chrono'); expect([storyLine('d10.cut'), storyLine('talk.invite')]).toEqual([{ who: 'augustine', text: '请帖打落了，你还是来了。' }, { who: 'toby', text: '请帖你给炸了？上头写了管饭没有？' }]);
    who('swordsman', 'saint'); expect(storyLine('d10.cut')!.text).toBe('请帖砍了，你还是来了。'); who('gunner', 'clock'); expect(storyLine('d10.cut')!.text).toBe('请帖打下来了，你还是来了。');
  });
});

describe('the last blow by a 魔法师\'s own hands: every ending can be had', () => {
  /** It kneels at x 400 and the three have lit up; the hero 30 px in front of the hollow, facing it. */
  const kneels = (b: BranchId | null, dx = 30): void => {
    who('mage', b); save.flags.seen = Object.keys(STORY.lines); save.flags.shards = ['buck', 'harold', 'foreman', 'baul', 'reynard']; resetRun(); game.dungeon = HOLE; skipToRoom(2); const e = game.boss!, h = W.hero!; for (let i = 0; i < 300 && e.state === 'spawn'; i++) tick(STEP);
    Object.assign(e, { x: 400, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(h, { x: 366, y: 222, z: 0, state: 'idle', move: null }); hitTarget(h, e, { mult: 1 }, h.x);
    for (let i = 0; i < 300 && game.choice?.phase !== 'lit'; i++) tick(STEP); for (let i = 0; i < 40; i++) tick(STEP); expect(game.choice!.phase).toBe('lit');
    const f = game.choice!.e.face; Object.assign(h, { x: 400 + f * dx, y: 222, z: 0, vx: 0, face: -f, state: 'idle', move: null, mkey: null });
  };
  afterEach(() => { game.choice = null; });
  it('《斩影》: 普攻 held in front of the hollow, its third counts though nothing there is a foe; from afar it never does', () => {
    for (const b of [...MAGE, null]) {
      kneels(b); inp.held.atk = true; for (let i = 0; i < 180 && !game.choice!.end; i++) tick(STEP); inp.held.atk = false; expect(game.choice!.end, String(b)).toBe('cut');
      kneels(b); const f = game.choice!.e.face; inp.held.atk = true; for (let i = 0; i < 240; i++) { Object.assign(W.hero!, { x: 400 - f * 110, face: f }); tick(STEP); } inp.held.atk = false; expect([game.choice!.end, game.choice!.hits], `${b}, afar`).toEqual([null, 0]); // behind it: ahead the bolts would knock on its hand
    }
  });
  it('a 大飞弹 thrown from afar does not count though he has run up to the hollow by the time it is there', () => {
    for (const from of [90, 130, 200]) {
      kneels('element'); const r = game.choice!, h = W.hero!, f = r.e.face, big = () => W.projs.some((p) => p.k === 'bolt' && p.big); inp.held.atk = true;
      for (let i = 0; i < 240 && !big(); i++) { Object.assign(h, { x: 400 - f * from, face: f }); tick(STEP); } inp.held.atk = false; expect(big()).toBe(true);
      for (let i = 0; i < 90; i++) { h.x = 400 - f * 40; tick(STEP); } expect([r.end, r.hits], `${from}`).toEqual([null, 0]);
    }
  });
  it('its hand: 飞弹 from close by, three casts of them; a 双飞弹 is one knock; the starlight only with 坠地 out of a jump, never from the floor', () => {
    kneels('element'); const r = game.choice!, h = W.hero!, f = r.e.face, hand = r.spots.find((q) => q.id === 'hand')!, star = r.spots.find((q) => q.id === 'star')!; Object.assign(h, { x: hand.x - f * 40, face: f });
    inp.held.atk = true; let knocks = 0; for (let i = 0; i < 300 && !r.end; i++) { h.x = hand.x - f * 40; tick(STEP); if (r.hits > knocks) { expect(r.hits).toBe(++knocks); } } inp.held.atk = false; expect([r.end, r.casts.length, new Set(r.casts).size]).toEqual(['moon', 3, 3]);
    kneels('element'); const q = game.choice!; Object.assign(h === W.hero ? h : W.hero!, { x: star.x, face: 1 }); inp.held.atk = true; for (let i = 0; i < 240; i++) { W.hero!.x = star.x; tick(STEP); } inp.held.atk = false; expect(q.end).toBeNull();
  });
  it('《归天》 and 《新月》 by the walking auto-fighter\'s real inputs', () => {
    for (const b of MAGE) for (const end of ['star', 'moon', 'cut'] as const) {
      kneels(b); bot.ending = end; setBot(true, 'walk'); for (let i = 0; i < 1200 && !game.choice!.end; i++) tick(STEP); setBot(false); bot.ending = null; expect(game.choice!.end, `${b} ${end}`).toBe(end);
    }
  });
});

it('nothing is shut to the 魔法师 any more', () => { expect(CLASSES[2].shut).toBeUndefined(); });
