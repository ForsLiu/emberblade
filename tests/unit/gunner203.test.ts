// BACKLOG 203 (SPEC M8 4., 5., 验收“开场”“还没开的门”“职业的底子”“存档”): the 31 guns and who they drop for; picking the 枪手 on
// a page with ?dev; 「玛格教开枪」; the doors not made for the 枪手 yet; the save's version 4.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { CLASSES, classIssues } from '../../src/logic/classes';
import { game, hooks, newSave, save, W, type Save } from '../../src/logic/state';
import { inp, keys, press } from '../../src/logic/input';
import { startGate, startYard, tick } from '../../src/logic/flow';
import { bottles, endYard, yardData } from '../../src/logic/gunYard';
import { bot, setBot } from '../../src/logic/bot';
import { curEquip, fixSave } from '../../src/logic/gear';
import { pickPiece } from '../../src/logic/loot';
import { endPity, epicHere } from '../../src/logic/pity';
import { makeRng } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { cardLines, emptyRoster, pickClass, roster } from '../../src/logic/roster';
import { exportText, importText } from '../../src/logic/carry';
import { keepsCopy, openRoster, SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import { chapterDungeons, lockNote } from '../../src/logic/chapter';
import { unlocked } from '../../src/logic/rooms';
import { guideKey } from '../../src/logic/town';
import { lakeOpen, lakeShown } from '../../src/logic/lake';
import { wellLock, wellOpen } from '../../src/logic/well';
import { STORY } from '../../src/logic/story';
import { TXT } from '../../src/logic/text';
import { BACKUP_KEY, loadSave, ROSTER_KEY, stored, writeSaveToStorage } from '../../src/ui/persist';

const E = DEFAULT_DATA.equipment as Equip[], GUNS = E.filter((q) => q.cls === 'gunner' && q.tier < 4), GRADES = ['普通', '高级', '稀有'];
const h = () => W.hero!, said = (): string[] => save.flags.seen.filter((k) => k.startsWith('gun.')), steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 3): void => { for (let i = 0; i < s * 60 && !f(); i++) tick(STEP); expect(f()).toBe(true); };
const fresh = (cls = 'gunner', o: Partial<Save> = {}): void => { Object.assign(save, newSave(cls), { started: true }, o); fixSave(); };

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dojo: null, train: null, yard: null });
  for (const k in inp.held) inp.held[k] = false; for (const k in keys) keys[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null });
  hooks.writeSave = () => {}; hooks.yardDone = () => {}; setBot(false); fresh();
});
afterEach(() => { endYard(); game.gate = null; game.mode = 'title'; vi.unstubAllGlobals(); });

describe('the 31 guns', () => {
  const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), sec = doc.split('### 枪手的武器（M8）')[1].split('\n### ')[0];
  const rows = sec.split('\n').filter((l) => /^\| Lv\d+ \|/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  it('come after everything else, one for one with CLASS.md 枪手的武器', () => {
    expect(E.slice(333, 364)).toEqual(GUNS); // (the 史诗, BACKLOG 212: gunner212.test)
    const want = rows.flatMap(([lv, ...names]) => names.flatMap((name, tier) => (name ? [[name, Number(lv.slice(2)), tier]] : [])));
    expect(want).toHaveLength(31); expect(GUNS.map((q) => [q.name, q.lv, q.tier])).toEqual(want);
    expect(new Set(E.map((q) => q.name)).size).toBe(E.length); expect(GUNS.every((q) => q.slot === 'weapon')).toBe(true);
  });
  it('each has its row\'s description and the sword\'s affix, 力量 as 敏捷', () => {
    expect(GUNS[0].desc).toBe('玛格年轻时用的枪。准星歪了，她从来不修。'); expect(sec).toContain(GUNS[0].desc);
    for (const q of GUNS) {
      if (q.lv > 1) expect(doc, q.name).toContain(`| Lv${q.lv} | ${GRADES[q.tier]} | ${q.desc} |`);
      const { str, ...rest } = E.find((s) => s.cls === 'swordsman' && s.lv === q.lv && s.tier === q.tier)!.affix ?? {};
      expect(q.affix ?? {}, q.name).toEqual(str === undefined ? rest : { ...rest, agi: str });
    }
  });
  it('both classes have as many pieces of every level and grade to find', () => {
    const n = (cls: string, lv: number, t: number): number => E.filter((q) => q.lv === lv && q.tier === t && !q.branch && (!q.cls || q.cls === cls)).length;
    for (const lv of new Set(E.map((q) => q.lv))) for (const t of [0, 1, 2, 3, 4]) expect(n('gunner', lv, t), `Lv${lv} ${t}`).toBe(n('swordsman', lv, t));
  });
  it('drop for the 枪手 and never for the 剑士, whose swords never drop for the 枪手; the run counts for the 保底 as anyone\'s', () => {
    const r = makeRng(5), got = { gunner: new Set<string | undefined>(), swordsman: new Set<string | undefined>() };
    for (let i = 0; i < 1500; i++) for (const cls of ['gunner', 'swordsman'] as const) got[cls].add(E[pickPiece(E, [5, 20], [1, 1, 1, 1, 1], r, undefined, null, { cls, up: 0.2 })].cls);
    expect([...got.gunner].sort()).toEqual(['gunner', undefined]); expect([...got.swordsman].sort()).toEqual(['swordsman', undefined]);
    for (let i = 0; i < 50; i++) expect(E[pickPiece(E, [20], [0, 0, 0, 0, 1], r, undefined, null, { cls: 'gunner', up: 0, top: 40 })].name).toBe('礼花');
    // 审判庭地牢 on 冒险, 王者: 高一档 would reach Lv40's 神器 and 史诗, which for now are all the 剑士's branches' (221–223): the level stays
    for (let i = 0; i < 1000; i++) { const q = E[pickPiece(E, [30, 35], [0, 0, 0, 1, 1], r, undefined, null, { cls: 'gunner', up: 1, top: 40 })]; expect(q.cls).not.toBe('swordsman'); expect(q.branch).toBeUndefined(); expect(q.lv).toBeLessThan(40); expect(q.tier).toBeGreaterThanOrEqual(3); }
    game.dungeon = 4; game.well = null; expect(epicHere()).toBe(true); endPity(); expect(save.pity.normal).toBe(1);
    fresh('swordsman'); expect(epicHere()).toBe(true);
  });
});

describe('picking the class', () => {
  it('就选枪手: 玛格的旧枪 in hand, its own two skills on the bar, the name kept; the 剑士 as before', () => {
    Object.assign(save, newSave(), { name: '阿星', mute: true }); fixSave(); const was = JSON.stringify(save); pickClass('swordsman'); expect(JSON.stringify(save)).toBe(was);
    pickClass('gunner'); expect([save.cls, save.name, save.mute, curEquip().name, save.bag.length, save.started]).toEqual(['gunner', '阿星', true, '玛格的旧枪', 1, false]);
    expect(save.bar.filter(Boolean)).toEqual(['kick', 'scatter']); expect(cardLines({ ...save, started: true }, 0).cls).toBe('枪手 · Lv 1');
    fixSave(); expect(curEquip().name).toBe('玛格的旧枪');
  });
  it('wrong data is told: a class open with ?dev needs its weapon too, a door that is none', () => {
    const G = CLASSES[1]; expect(classIssues(CLASSES)).toEqual([]);
    expect(classIssues([CLASSES[0], { ...G, weapon: undefined }]).join()).toMatch(/weapon/); expect(classIssues([CLASSES[0], { ...G, shut: ['x'] }]).length).toBeGreaterThan(0);
    expect(classIssues([{ ...CLASSES[0], open: 'dev' }]).join()).toMatch(/至少要有一个/);
    expect(E[G.weapon!].name).toBe('玛格的旧枪');
  });
});

describe('「玛格教开枪」', () => {
  /** One press of 普攻, and until the hands are free again. */
  const shoot = (): void => { press('atk'); steps(3); until(() => ['idle', 'walk'].includes(h().state), 2); };
  it('three shots from where the hero starts break the bottles; empty, the post, the 枪托: every line in its time, once, and nothing ever locks', () => {
    startYard(); expect(said()).toEqual(['gun.start']); expect(game.talk[0]).toMatchObject({ who: 'mag', key: 'gun.start' }); expect(bottles()).toHaveLength(3);
    expect(W.ents.some((e) => e.kind === 'post')).toBe(false); steps(5);
    shoot(); expect(bottles()).toHaveLength(2); expect(said()).toEqual(['gun.start']);
    while (bottles().length) shoot(); expect(said()).toEqual(['gun.start', 'gun.post']);
    const post = game.yard!.post!; expect([post.x, post.y]).toEqual(yardData().post); expect(said()).toHaveLength(2);
    inp.held.atk = true; until(() => said().includes('gun.dry'), 6); inp.held.atk = false; expect(said()).toEqual(['gun.start', 'gun.post', 'gun.dry']);
    until(() => h().state === 'idle' && h().mkey !== 'reload', 4);
    // bullets on the post are not the 枪托
    Object.assign(h(), { x: post.x + 100, y: post.y, face: -1 }); shoot(); expect(said()).toHaveLength(3);
    until(() => h().state === 'idle' && game.combo >= 0, 4); steps(60);
    Object.assign(h(), { x: post.x + 24, y: post.y, face: -1 }); inp.held.atk = true; until(() => said().includes('gun.butt'), 6); inp.held.atk = false;
    expect(said()).toEqual(['gun.start', 'gun.post', 'gun.dry', 'gun.butt', 'gun.go', 'gun.reply']); expect(game.focus).toBeNull();
    const queued = game.talk.map((b) => [b.key, b.who]); expect(queued.slice(-2)).toEqual([['gun.go', 'mag'], ['gun.reply', 'hero']]);
    inp.held.atk = true; steps(600); inp.held.atk = false; expect(said()).toHaveLength(6);
    expect(runStats().maxLock).toBe(0); expect(h().hp).toBe(h().maxHp); expect(W.items).toEqual([]); expect(save.exp).toBe(0);
  });
  it('a blow breaks a bottle too, for good', () => {
    startYard(); Object.assign(h(), { x: yardData().bottles[0] - 20, y: yardData().plank[1] + 1, face: 1 }); steps(1);
    press('kick'); until(() => bottles().length < 3, 1); steps(120); expect(bottles().length).toBeLessThan(3);
  });
  it('without a shot, straight out of the door: 落星镇, at once', () => {
    let out = 0; hooks.yardDone = () => { out++; }; startYard(); inp.pad = { x: 1, y: 0, run: true };
    until(() => out === 1, 12); expect(game.yard).toBeNull(); steps(30); expect(out).toBe(1); expect(said()).toEqual(['gun.start']); expect(runStats().maxLock).toBe(0);
  });
  it('the auto-fighter stays off; lines said before are not said again', () => {
    save.flags.seen = ['gun.start', 'gun.post']; setBot(true); startYard(); expect(bot.on).toBe(false); expect(game.talk).toEqual([]);
    for (const b of bottles()) b.remove = true; steps(2); expect(game.yard!.post).toBeTruthy(); expect(game.talk).toEqual([]);
  });
  it('the six lines are all there is, and every one is said', () => { expect(Object.keys(STORY.lines).filter((k) => k.startsWith('gun.'))).toEqual(['gun.start', 'gun.dry', 'gun.post', 'gun.butt', 'gun.go', 'gun.reply']); });
});

describe('doors not made for the 枪手 yet (SPEC M8 4.\'s table)', () => {
  const D6 = (): number => chapterDungeons(2)[0], later = '后续版本';
  it('王道关 is open to both (BACKLOG 216), with a master; 玛格 points there; the level counts as ever', () => {
    expect(TXT.classLocked).toBe(later);
    fresh('gunner', { lv: 30, cleared: 5, finished: true }); expect(guideKey(save)).toBe('town.pick'); expect(unlocked(D6())).toBe(false); expect(lockNote(D6())).not.toBe(later); for (const b of ['cannon', 'clock', 'pistol'] as const) { save.branch = b; expect([unlocked(D6()), guideKey(save)]).toEqual([true, 'town.ch2']); }
    save.lv = 5; expect(unlocked(D6())).toBe(false); expect(lockNote(D6())).not.toBe(later); expect(lockNote(D6() + 1)).toBe('先打通王道关'); expect(unlocked(4)).toBe(false); save.lv = 30; expect(unlocked(4)).toBe(true);
    fresh('swordsman', { lv: 30, cleared: 5, finished: true, branch: 'blood' }); expect([unlocked(D6()), guideKey(save)]).toEqual([true, 'town.ch2']); shutFor(['ch2'], () => expect([unlocked(D6()), lockNote(D6()), guideKey(save)]).toEqual([false, later, 'town.done']));
  });
  /** The 枪手 has no branch before 207: as if the 剑士 were still where it is. */
  function shutFor(what: ('train' | 'well' | 'ch2' | 'lake')[], f: () => void): void { const S = CLASSES[0]; S.shut = what; try { f(); } finally { delete S.shut; } }
  it('百星井 with a branch: the row says 后续版本 and does not open', () => {
    fresh('swordsman', { lv: 20, cleared: 5, finished: true, branch: 'blood' }); expect([wellOpen('rogue'), wellLock('rogue')]).toEqual([true, null]);
    shutFor(['well'], () => expect([wellOpen('rogue'), wellLock('rogue')]).toEqual([false, later]));
  });
  it('镜湖: the button is there, greyed, whatever the level; no town.d8Lv, town.d8', () => {
    for (const lv of [34, 40]) {
      fresh('swordsman', { lv, cleared: 8, finished: true, branch: 'blood' }); save.flags.rescued.mag = true;
      expect(guideKey(save)).toMatch(/^town\.d8/); shutFor(['lake'], () => { expect(guideKey(save)).toBe('town.done'); expect([lakeShown(), lakeOpen()]).toEqual([true, false]); });
    }
    shutFor(['lake'], () => { save.cleared = 6; expect(guideKey(save)).toBe('town.d6'); }); expect(CLASSES.map((c) => c.shut)).toEqual([undefined, undefined, undefined, undefined, ['lake'] /* the 骑士's, from BACKLOG 315 on; the 训练场 opened with 326, 百星井 with 328, chapter two with 334 */]); // the 枪手's last, the 镜湖, opened with BACKLOG 225; the 魔法师's 训练场 with 255, 百星井 with 257, chapter two with 261, 镜湖 with 270; the 刺客's 训练场 with 290, 百星井 with 292, chapter two with 296, 镜湖 with 304
  });
  it('镇门: the letter can be shot down', () => {
    fresh('gunner', { lv: 20, cleared: 5 }); startGate(); inp.held.atk = true; Object.assign(h(), { x: 290, y: 216, face: 1 });
    until(() => save.flags.invitation === 'cut', 8); inp.held.atk = false;
  });
});

describe('the save, version 4', () => {
  let store: Record<string, string>;
  beforeEach(() => {
    store = {}; vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
    roster.data = emptyRoster(); roster.cur = null;
  });
  it('3 → 4 writes the number and nothing else; a chain of light steps keeps no copy, one that is not does', () => {
    const r = { v: 3, slots: [{ gold: 1, bag: [], finished: true, cleared: 2 }, null], at: [1, 0] }; expect(upgrade(r, 3)).toEqual({ ...r, v: SAVE_VERSION, stash: [], rev: 0 }); // (19 → 20: 公会仓库, BACKLOG 226)
    expect(keepsCopy(3)).toBe(true); expect(keepsCopy(SAVE_VERSION)).toBe(false);
    const light = new Set([4, 5, 7]); expect([keepsCopy(4, 6, light), keepsCopy(5, 6, light), keepsCopy(4, 7, light), keepsCopy(7, 8, light), keepsCopy(3, 6, light)]).toEqual([false, false, true, false, true]);
  });
  it('what v1.0.0 stored: everybody as they were, its text kept, the same read twice', () => {
    const text = (JSON.parse(fs.readFileSync('tests/fixtures/saves/v3.json', 'utf8')) as { storage: Record<string, string> }).storage[ROSTER_KEY], was = JSON.parse(text);
    expect(was.v).toBe(3); store[ROSTER_KEY] = text; loadSave(); expect(stored).toEqual({ note: null, shut: false }); expect(JSON.parse(JSON.stringify(save))).toEqual(was.slots[0]);
    save.gold++; writeSaveToStorage(); expect(store[BACKUP_KEY + '3']).toBe(text); const now = JSON.parse(store[ROSTER_KEY]);
    expect(now).toEqual({ ...was, v: SAVE_VERSION, stash: [], rev: 1, at: now.at, slots: [{ ...was.slots[0], gold: was.slots[0].gold + 1 }, ...was.slots.slice(1)] });
    loadSave(); expect(save.gold).toBe(was.slots[0].gold + 1);
  });
  it('a 枪手 stored, read, exported and imported is the same one; to a program of version 3 it is a newer game\'s', () => {
    fresh('gunner', { name: '小铳', lv: 7, gold: 50, cleared: 2 }); save.bag.push({ id: 340, lv: 2, fails: 1, new: false, lock: true }); save.worn.weapon = 1; fixSave(); roster.cur = 0;
    const was = JSON.parse(JSON.stringify(save)); writeSaveToStorage(); loadSave(); expect(JSON.parse(JSON.stringify(save))).toEqual(was); expect(save.cls).toBe('gunner');
    const text = exportText(); roster.data = emptyRoster(); roster.cur = null; expect(importText(text, () => true)).toEqual({ is: 'ok', n: 1 }); expect(roster.data.slots[0]).toEqual(was);
    expect(JSON.parse(text).v).toBeGreaterThan(3); expect(openRoster(JSON.stringify({ ...JSON.parse(text), v: SAVE_VERSION + 1 })).is).toBe('newer');
  });
});
