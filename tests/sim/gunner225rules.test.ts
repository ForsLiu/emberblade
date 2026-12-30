// BACKLOG 225: 你的影子 of a 枪手 — the three it takes (the most used, then the branch's own), only its own class's skills, any
// branch or none; what 终幕 and the endings say to the 枪手's three branches; the 镜湖 open to them.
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
import { arriveTown, leaveTown, TALKS, townView } from '../../src/logic/town';

const S = DEFAULT_DATA.bosses.shadow, GUN = ['cannon', 'clock', 'pistol'] as const, SWORD = ['blood', 'rune', 'saint'] as const, HOLE = 10;
const who = (cls: 'swordsman' | 'gunner', branch: BranchId | null, more: object = {}): void => { Object.assign(save, newSave(cls), { cls, branch, started: true, finished: true, beat: true, cleared: 10, lv: 42 }, more); };
beforeEach(() => { fixSeed(225); W.D = clone(DEFAULT_DATA); leaveTown(); Object.assign(game, { god: false, frozen: false, slowmo: false, dojo: null, train: null, lake: null, gate: null, well: null, diff: 'normal' }); for (const k in inp.held) inp.held[k] = false; });
afterEach(() => { fixSeed(null); leaveTown(); Object.assign(save, newSave()); });

describe('你的影子 of a 枪手', () => {
  it('it can do every skill of theirs that hits by itself: 18, and the 剑士\'s 19; not 换弹, 齐射, 旋翼蜂, 铁卫, 格挡 nor the 觉醒技', () => {
    const own = Object.entries(DEFAULT_DATA.skills).filter(([, k]) => k.cls === 'gunner').map(([k]) => k), no = ['ammo', 'rally', 'bees', 'ironGuard', 'exosuit', 'muster', 'twinChamber'];
    expect(own.filter((k) => !S.copies![k]).sort()).toEqual(no.sort()); expect(own.length - no.length).toBe(18); expect(Object.keys(S.copies!).filter((k) => DEFAULT_DATA.skills[k].cls !== 'mage' && DEFAULT_DATA.skills[k].cls !== 'assassin')).toHaveLength(37); // the 魔法师's: mage270.test.ts
  });
  it('the three used most, the branch\'s own when fewer were counted; never another class\'s', () => {
    const want = { cannon: ['bigShot', 'flamer', 'kick'], clock: ['windup', 'turret', 'kick'], pistol: ['spinKick', 'hover', 'scatter'] };
    for (const b of GUN) {
      who('gunner', b); expect(pickCopies(S)).toEqual(want[b]);
      save.uses = { rise: 99, meteor: 98, [want[b][1]]: 5, fanfire: 9, ammo: 50, rally: 50, bees: 50 }; expect(pickCopies(S)).toEqual(['fanfire', want[b][1], want[b][0]]);
      expect(want[b].filter((k) => DEFAULT_DATA.skills[k].school === b).length).toBeGreaterThanOrEqual(2);
    }
    who('gunner', null); expect(pickCopies(S)).toEqual(want.cannon);
  });
  it('at least two of them are the branch\'s own, the least used common ones giving way; the 剑士\'s are the plain top three', () => {
    const top = (cls: 'gunner' | 'swordsman', b: BranchId, uses: Record<string, number>): string[] => { who(cls, b, { uses }); return pickCopies(S); };
    expect(top('gunner', 'pistol', { kick: 90, scatter: 80, fanfire: 70, hover: 20, deadeye: 10, gunDance: 30 })).toEqual(['kick', 'gunDance', 'hover']);
    expect(top('gunner', 'clock', { kick: 90, windup: 80, scatter: 70, turret: 5 })).toEqual(['kick', 'windup', 'turret']); expect(top('gunner', 'cannon', { bigShot: 9, flamer: 8, kick: 7, vent: 6 })).toEqual(['bigShot', 'flamer', 'kick']);
    expect(top('gunner', 'cannon', { kick: 90, scatter: 80, fanfire: 70, vent: 1 })).toEqual(['kick', 'vent', 'bigShot']); expect(top('gunner', 'cannon', { kick: 3 })).toEqual(['kick', 'bigShot', 'flamer']); expect(top('swordsman', 'saint', { rise: 90, arc: 80, spin: 70, draw: 60, slash: 50 })).toEqual(['rise', 'arc', 'spin']);
  });
  it('the six branches and the two classes with no master go into its room and fight it a while: nothing thrown', () => {
    for (const [cls, b] of [...SWORD.map((x) => ['swordsman', x] as const), ...GUN.map((x) => ['gunner', x] as const), ['swordsman', null] as const, ['gunner', null] as const]) {
      who(cls, b); resetRun(); game.dungeon = HOLE; skipToRoom(2); game.god = true;
      for (let i = 0; i < 300; i++) tick(STEP);
      const e = W.ents.find((m) => m.bid === 'shadow')!; expect(e.copies, `${cls} ${b}`).toHaveLength(3); for (const k of e.copies!) expect(DEFAULT_DATA.skills[k].cls ?? 'swordsman').toBe(cls);
    }
  });
});

describe('what is said to the 枪手', () => {
  const story = fs.readFileSync('docs/STORY.md', 'utf8'), part = story.slice(story.indexOf('### 终幕和结局里枪手三派的句子'), story.indexOf('### 技能信息（枪手）'));
  it('the word 皮普 passes on, once, each branch its own, as docs/STORY.md has it', () => {
    for (const b of [...GUN, ...SWORD]) {
      who(GUN.includes(b as 'cannon') ? 'gunner' : 'swordsman', b); save.flags.seen = ['lake.shadow']; leaveTown(); arriveTown(save);
      expect(townView(save).guide.key).toBe(`master.${b}`); expect(save.flags.seen).toContain(`master.${b}`);
      if (save.cls === 'gunner') expect(part).toContain(`| master.${b} | ${DEFAULT_DATA.branches[b].name} | pip | ${STORY.lines[`master.${b}`][1]} |`);
      leaveTown(); arriveTown(save); expect(townView(save).guide.key).not.toMatch(/^master/);
    }
  });
  it('the third page of 世界记得的事 is the branch\'s, in every ending; no page empty, no sentence over 20 characters; the moon only in 《新月》', () => {
    const third = ENDINGS.world[2] as { if: string; say: string }[]; expect(third.map((l) => l.if)).toEqual([...SWORD, ...GUN, 'element', 'summon', 'chrono', 'raven', 'venom', 'hunter']);
    for (const l of third.slice(3, 6)) expect(part).toContain(l.say);
    for (const end of ['star', 'cut', 'moon'] as const) for (const b of GUN) {
      who('gunner', b); const pages = endingPages(end), say = pages.flat(); expect(say.filter((t) => third.some((l) => l.say === t))).toEqual([third.find((l) => l.if === b)!.say]);
      for (const p of pages) { expect(p.length).toBeGreaterThan(0); for (const t of p) { expect(countChars(t), t).toBeLessThanOrEqual(20); if (end !== 'moon') expect(t).not.toContain('月'); } }
    }
  });
  it('the invitation: shot down for a 枪手, cut for a 剑士, from 奥古斯丁 and from 托比', () => {
    who('gunner', 'pistol'); expect([storyLine('d10.cut'), storyLine('talk.invite')]).toEqual([{ who: 'augustine', text: '请帖打下来了，你还是来了。' }, { who: 'toby', text: '请帖你给打了？上头写了管饭没有？' }]); expect(part).toContain('请帖打下来了，你还是来了。');
    who('swordsman', 'saint'); expect(storyLine('d10.cut')!.text).toBe('请帖砍了，你还是来了。'); expect(TALKS['talk.invite'](save)).toBe(false);
  });
});

describe('the last blow by a 枪手\'s own hands: every ending can be had', () => {
  /** It kneels at x 400 and the three have lit up; the hero 30 px in front of the hollow, facing it. */
  const kneels = (b: BranchId | null, dx = 30): void => {
    who('gunner', b); save.flags.seen = Object.keys(STORY.lines); save.flags.shards = ['buck', 'harold', 'foreman', 'baul', 'reynard']; resetRun(); game.dungeon = HOLE; skipToRoom(2); const e = game.boss!, h = W.hero!; for (let i = 0; i < 300 && e.state === 'spawn'; i++) tick(STEP);
    Object.assign(e, { x: 400, y: 222, z: 0, hp: 1, cd: 99, state: 'idle' }); Object.assign(h, { x: 366, y: 222, z: 0, state: 'idle', move: null }); hitTarget(h, e, { mult: 1 }, h.x);
    for (let i = 0; i < 300 && game.choice?.phase !== 'lit'; i++) tick(STEP); for (let i = 0; i < 40; i++) tick(STEP); expect(game.choice!.phase).toBe('lit');
    const f = game.choice!.e.face; Object.assign(h, { x: 400 + f * dx, y: 222, z: 0, vx: 0, face: -f, state: 'idle', move: null, mkey: null });
  };
  afterEach(() => { game.choice = null; });
  it('《斩影》: 普攻 held in front of the hollow, its third the 枪托 though nothing there is a foe; shots from afar never do it', () => {
    for (const b of [...GUN, null]) {
      kneels(b); inp.held.atk = true; for (let i = 0; i < 180 && !game.choice!.end; i++) tick(STEP); inp.held.atk = false; expect(game.choice!.end, String(b)).toBe('cut');
      kneels(b, 110); inp.held.atk = true; for (let i = 0; i < 180; i++) { W.hero!.x = 400 + game.choice!.e.face * 110; tick(STEP); } inp.held.atk = false; expect(game.choice!.end, `${b}, afar`).toBeNull();
    }
  });
  it('《归天》 and 《新月》 by the walking auto-fighter\'s real inputs', () => {
    for (const b of GUN) for (const end of ['star', 'moon', 'cut'] as const) {
      kneels(b); bot.ending = end; setBot(true, 'walk'); for (let i = 0; i < 1200 && !game.choice!.end; i++) tick(STEP); setBot(false); bot.ending = null; expect(game.choice!.end, `${b} ${end}`).toBe(end);
    }
  });
});

it('nothing is shut to the 枪手 any more', () => { expect(CLASSES[1].shut).toBeUndefined(); });
