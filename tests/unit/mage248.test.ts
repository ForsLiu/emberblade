// BACKLOG 248 (SPEC M9 6., 验收“开场”“还没开的门”“职业的底子”“存档”): the 31 法杖 and who they drop for; picking the 魔法师 on a page with
// ?dev; 「温蒂的课」; 强化 of a 法杖; the doors not made for the 魔法师 yet; the save's version 22. Chapter 1 played: tests/sim/mage248.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { ROOM, STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { game, hooks, newSave, save, W, type Save } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { startYard, tick } from '../../src/logic/flow';
import { crystalNow, setCrystal } from '../../src/logic/crystal';
import { endYard, yardInfo } from '../../src/logic/gunYard';
import { sootNow, vialZone, wandBubbles, wandData, wandInfo } from '../../src/logic/wandYard';
import { bot, setBot } from '../../src/logic/bot';
import { curEquip, fixSave, forgeGain, forgeOnce } from '../../src/logic/gear';
import { atkKey } from '../../src/logic/heroClass';
import { heroStats } from '../../src/logic/heroStats';
import { directDmg, heroTerms } from '../../src/logic/damage';
import { makeMon } from '../../src/logic/combat';
import { overrideRandom, makeRng } from '../../src/logic/rng';
import { pickPiece } from '../../src/logic/loot';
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
import { fill, TXT } from '../../src/logic/text';
import { loadSave, writeSaveToStorage } from '../../src/ui/persist';

const E = DEFAULT_DATA.equipment as Equip[], RODS = E.filter((q) => q.cls === 'mage' && q.tier < 4), GRADES = ['普通', '高级', '稀有'], V = STORY.wandYard.vial, G = STORY.wandYard.gap;
const h = () => W.hero!, lit = (): number => crystalNow()!.lit, said = (): string[] => save.flags.seen.filter((k) => k.startsWith('wand.')), steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
/** Steps until `f`; the seconds it took. */
const until = (f: () => boolean, s = 3): number => { let i = 0; for (; i < s * 60 && !f(); i++) tick(STEP); expect(f()).toBe(true); return i * STEP; };
const fresh = (cls = 'mage', o: Partial<Save> = {}): void => { Object.assign(save, newSave(cls), { started: true }, o); fixSave(); };
const vial = () => wandInfo()!.vial;

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dojo: null, train: null, yard: null });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null });
  hooks.writeSave = () => {}; hooks.yardDone = () => {}; setBot(false); fresh();
});
afterEach(() => { endYard(); overrideRandom(null); inp.pad = null; game.mode = 'title'; vi.unstubAllGlobals(); });

describe('the 31 法杖', () => {
  const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), sec = doc.split('### 魔法师的武器（M9）')[1].split('\n### ')[0];
  const rows = sec.split('\n').filter((l) => /^\| Lv\d+ \|/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  it('come after everything else, one for one with CLASS.md 魔法师的武器', () => {
    expect(E.slice(398, 429)).toEqual(RODS);
    const want = rows.flatMap(([lv, ...names]) => names.flatMap((name, tier) => (name ? [[name, Number(lv.slice(2)), tier]] : [])));
    expect(want).toHaveLength(31); expect(RODS.map((q) => [q.name, q.lv, q.tier])).toEqual(want);
    expect(new Set(E.map((q) => q.name)).size).toBe(E.length); expect(RODS.every((q) => q.slot === 'weapon')).toBe(true);
  });
  it('each has its row\'s description and the sword\'s affix, 力量 as 智力', () => {
    expect(sec).toContain(RODS[0].desc);
    for (const q of RODS) {
      if (q.lv > 1) expect(doc, q.name).toContain(`| Lv${q.lv} | ${GRADES[q.tier]} | ${q.desc} |`);
      const { str, ...rest } = E.find((s) => s.cls === 'swordsman' && s.lv === q.lv && s.tier === q.tier)!.affix ?? {};
      expect(q.affix ?? {}, q.name).toEqual(str === undefined ? rest : { ...rest, int: str });
    }
  });
  it('as many 普通, 高级 and 稀有 pieces of every level and slot to find as the other two; dropped for the 魔法师 only', () => {
    const n = (cls: string, lv: number, t: number, slot: string): number => E.filter((q) => q.lv === lv && q.tier === t && q.slot === slot && !q.branch && (!q.cls || q.cls === cls)).length;
    for (const q of E) if (q.tier < 3) for (const cls of ['gunner', 'mage']) expect(n(cls, q.lv, q.tier, q.slot), `${cls} ${q.name}`).toBe(n('swordsman', q.lv, q.tier, q.slot));
    const r = makeRng(5), got: Record<string, Set<string | undefined>> = { swordsman: new Set(), gunner: new Set(), mage: new Set() };
    for (let i = 0; i < 1000; i++) for (const cls in got) got[cls].add(E[pickPiece(E, [5, 20], [1, 1, 1, 1, 0], r, undefined, null, { cls, up: 0.2 })].cls);
    for (const cls in got) expect([...got[cls]].sort(), cls).toEqual([cls, undefined]);
  });
  it('强化: the forge says 魔法攻击, two numbers; the second is what the panel shows after a success, and what 气浪 strikes with', () => {
    Object.assign(save, { gold: 1e6, lv: 20, cleared: 3 }); save.flags.rescued.bruno = true; save.bag.push({ id: 398 + 12, lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; fixSave(); overrideRandom(() => 0.99);
    const foe = makeMon('dummy', 0, 0); foe.mdef = 0; const gust = (): number => directDmg(heroTerms(foe, W.D.skills.gust.hits![0].mult!, 'gust')), hit = (atk: number): number => Math.round(W.D.skills.gust.hits![0].mult! * atk * (1 + heroStats().int / 250));
    const line = (): string => { const [a, b] = forgeGain(); return fill(TXT.forgeGain, { 攻击: TXT.statNames[atkKey()], 旧: a, 新: b }); };
    const [was, up] = forgeGain(), before = gust(); expect(line()).toBe(`成功：魔法攻击 ${was} → ${up}。`); expect(up).toBeGreaterThan(was); expect(Math.round(heroStats().matk)).toBe(was); expect(before).toBe(hit(heroStats().matk));
    overrideRandom(() => 0); expect(forgeOnce()).not.toBeNull(); overrideRandom(() => 0.99); expect(Math.round(heroStats().matk)).toBe(up); expect(gust()).toBe(hit(heroStats().matk)); expect(gust()).toBeGreaterThan(before);
    for (const cls of ['swordsman', 'gunner']) { fresh(cls); expect(line()).toMatch(/^成功：物理攻击 \d+ → \d+。$/); }
  });
});

describe('picking the 魔法师', () => {
  it('温蒂\'s old 法杖 in hand, 气浪 and 闪现 on the bar, the name kept', () => {
    Object.assign(save, newSave(), { name: '阿星' }); fixSave(); pickClass('mage'); expect([save.cls, save.name, curEquip().name, save.bag.length, save.started]).toEqual(['mage', '阿星', '温蒂的旧法杖', 1, false]);
    expect(save.bar.filter(Boolean)).toEqual(['gust', 'blink']); expect(cardLines({ ...save, started: true }, 0).cls).toBe('魔法师 · Lv 1'); expect(E[CLASSES[2].weapon!].name).toBe('温蒂的旧法杖');
  });
});

describe('「温蒂的课」', () => {
  /** The three bubbles by holding 普攻 from where the hero starts. */
  const shoot = (): void => { inp.held.atk = true; until(() => !wandBubbles().length, 4); inp.held.atk = false; };
  /** Until a vial is about to go off. */
  const falls = (left = 0.05): void => { until(() => vial()?.at === 'fly' && vial()!.t > V.fly - left, 8); };
  it('普攻 held: the third bubble fills the crystal; 气浪, then the vial; through its smoke with a 前滚翻: every line in its time, once, and nothing ever locks', () => {
    startYard(); expect(said()).toEqual(['wand.start']); expect(game.talk[0]).toMatchObject({ who: 'wendy', key: 'wand.start' }); expect(wandBubbles()).toHaveLength(3); expect(yardInfo()!.post).toBeNull();
    shoot(); steps(1); expect(lit()).toBe(3); expect(said()).toEqual(['wand.start', 'wand.full']);
    steps(150); expect(said()).toHaveLength(2); // still full: not yet
    const mp = h().mp; press('gust'); steps(2); expect([h().mkey, lit()]).toEqual(['gust', 0]); expect(h().mp).toBeGreaterThanOrEqual(mp);
    until(() => said().length > 2, 3); expect(said()[2]).toBe('wand.dodge'); expect(game.talk.map((b) => b.key)).toEqual(['wand.dodge']); // on its own, not behind another
    falls(); expect(lit()).toBe(0); press('roll'); until(() => said().includes('wand.good'), 0.5); expect(lit()).toBe(3); expect(sootNow()).toBe(0);
    expect(said()).toEqual(['wand.start', 'wand.full', 'wand.dodge', 'wand.good', 'wand.go', 'wand.reply']); expect(game.talk.map((b) => [b.key, b.who])).toEqual([['wand.good', 'wendy'], ['wand.go', 'wendy'], ['wand.reply', 'hero']]);
    steps(900); expect(wandInfo()).toMatchObject({ phase: 'done', thrown: 1, vial: null }); expect(said()).toHaveLength(6);
    expect(runStats().maxLock).toBe(0); expect(h().hp).toBe(h().maxHp); expect(W.items).toEqual([]); expect(save.exp).toBe(0); expect(game.focus).toBeNull();
  });
  it('the full crystal never used: she goes on after 6 s, and blows it out before the vial leaves her hand', () => {
    startYard(); shoot(); steps(1); const at = until(() => said().includes('wand.dodge'), 10); expect(at).toBeGreaterThan(G.idle - 0.2); expect(at).toBeLessThan(G.idle + 0.2); expect(lit()).toBe(0);
  });
  it('used at once, the two lines are still 2 s apart', () => {
    startYard(); shoot(); steps(1); const t0 = wandInfo() && game.atime; press('gust'); until(() => said().includes('wand.dodge'), 8); expect(game.atime - t0!).toBeGreaterThanOrEqual(G.lines); expect(game.atime - t0!).toBeLessThan(G.idle);
  });
  it('bubbles popped by blows, the crystal never full: no wand.full, on after 4 s', () => {
    startYard(); for (const b of wandBubbles()) { until(() => ['idle', 'walk'].includes(h().state)); Object.assign(h(), { x: b.x - 24, y: b.y, face: 1 }); for (const k in h().cds) (h().cds as Record<string, number>)[k] = 0; h().mp = 99; press('gust'); until(() => b.remove === true, 1); }
    expect(lit()).toBe(0); steps(1); const at = until(() => said().includes('wand.dodge'), 8); expect(at).toBeGreaterThan(G.none - 0.1); expect(at).toBeLessThan(G.none + 0.2); expect(said()).toEqual(['wand.start', 'wand.dodge']);
    falls(); press('roll'); until(() => said().includes('wand.good'), 0.5); steps(600); expect(said()).not.toContain('wand.full');
  });
  it('standing in it: a black face for a second, no HP, no word, the next one 3 s later where the hero stands then; lit again meanwhile, it is blown out', () => {
    startYard(); for (const b of wandBubbles()) b.remove = true; until(() => vial()?.at === 'fly', 10); const z = vialZone(vial()!); expect([z.x, z.y]).toEqual([h().x, h().y]); expect([z.rx, z.ry]).toEqual(V.zone);
    until(() => sootNow() > 0, 2); const n = said().length; expect([h().hp, h().state, lit(), runStats().branch.grazes]).toEqual([h().maxHp, 'idle', 0, 0]); const gone = until(() => vial() === null, 2); expect(gone + until(() => sootNow() === 0, 2)).toBeCloseTo(V.soot, 1);
    const rest = V.soot - gone; Object.assign(h(), { x: 500, y: 240 }); steps(30); setCrystal(3); const wait = until(() => vial() !== null, 5); expect(wait).toBeCloseTo(V.again - 0.5 - rest, 1); expect(lit()).toBe(0);
    setCrystal(3); until(() => vial()?.at === 'fly', 2); expect(lit()).toBe(0); expect([vial()!.x, vial()!.y]).toEqual([500, 240]); expect(said()).toHaveLength(n);
  });
  it('out of the way is not through it; 后跳 and 闪现 through it are; six and she gives up', () => {
    const vials = (): void => { save.flags.seen = []; startYard(); for (const b of wandBubbles()) b.remove = true; };
    for (const k of ['back', 'blink'] as const) { vials(); falls(0.07); press(k); until(() => said().includes('wand.good'), 0.5); }
    vials(); for (let i = 1; i <= V.max; i++) { until(() => vial()?.at === 'fly' && wandInfo()!.thrown === i, 8); h().x = h().x > 400 ? 300 : 500; until(() => vial() === null, 3); expect(sootNow()).toBe(0); }
    expect(said()).toEqual(['wand.start', 'wand.dodge', 'wand.go', 'wand.reply']); steps(600); expect(wandInfo()).toMatchObject({ phase: 'done', thrown: V.max, vial: null });
  });
  it('a roll too early ends inside the smoke: a black face, so that it shows; a little late still counts', () => {
    const at = (left: number): boolean => { save.flags.seen = []; startYard(); for (const b of wandBubbles()) b.remove = true; falls(left); press('roll'); until(() => sootNow() > 0 || said().includes('wand.good'), 1); return sootNow() === 0; };
    for (const left of [0.6, 0.45, 0.35]) expect(at(left), `${left}`).toBe(false); expect([0.2, 0.1, 0.02].map(at)).toEqual([true, true, true]);
    save.flags.seen = []; startYard(); for (const b of wandBubbles()) b.remove = true; until(() => vial()?.at === 'smoke', 10); steps(6); press('roll'); until(() => said().includes('wand.good'), 0.3); expect(sootNow()).toBe(0);
  });
  it('without a shot, straight out of the door: 落星镇, at once; the auto-fighter stays off', () => {
    let out = 0; hooks.yardDone = () => { out++; }; setBot(true); startYard(); expect(bot.on).toBe(false); inp.pad = { x: 1, y: 0, run: true };
    until(() => out === 1, 12); expect(game.yard).toBeNull(); steps(30); expect(out).toBe(1); expect(said()).toEqual(['wand.start']); expect(runStats().maxLock).toBe(0);
  });
  it('the bubbles keep within reach of a blow and shy only a little; the six lines are all there is; the 枪手 has 玛格, the 剑士 none', () => {
    startYard(); const home = wandData().bubbles; for (let i = 0; i < 300; i++) { tick(STEP); wandBubbles().forEach((b, k) => { expect(Math.abs(b.x - home[k][0])).toBeLessThanOrEqual(12); expect(b.z).toBeGreaterThanOrEqual(30); expect(b.z).toBeLessThanOrEqual(50); expect(b.y).toBeGreaterThan(ROOM.top); }); }
    expect(Object.keys(STORY.lines).filter((k) => k.startsWith('wand.'))).toEqual(['wand.start', 'wand.full', 'wand.dodge', 'wand.good', 'wand.go', 'wand.reply']);
    fresh('gunner'); startYard(); expect(yardInfo()).toMatchObject({ bottles: 3, wand: null }); expect(said()).toEqual([]); fresh('swordsman'); expect(() => startYard()).toThrow(/swordsman/);
  });
});

describe('doors not made for the 魔法师 yet (SPEC M9 6.\'s table)', () => {
  const D6 = (): number => chapterDungeons(2)[0], later = '后续版本';
  it('王道关 is open once there is a branch (BACKLOG 261), the 镜湖 and 星阶 after it too (270); the 镜湖 is not there without a branch; 玛格 never points at one of them', () => {
    expect(TXT.classLocked).toBe(later); expect(CLASSES[2]).toMatchObject({ open: true /* BACKLOG 258 */, branches: ['element', 'summon', 'chrono'] /* BACKLOG 252, 253, 254 */ }); expect(CLASSES[2].shut).toBeUndefined(); /* BACKLOG 270 */ // the 训练场: BACKLOG 255, mage255.test; 百星井: 257, mage257.test
    fresh('mage', { lv: 40, cleared: 5, finished: true, branch: 'element' }); expect([unlocked(D6()), guideKey(save)]).toEqual([true, 'town.ch2']); expect(unlocked(4)).toBe(true);
    save.cleared = 8; save.flags.rescued.mag = true; expect([unlocked(8), lakeShown(), lakeOpen()]).toEqual([false, true, true]); expect(lockNote(8)).not.toBe(later); expect(guideKey(save)).toMatch(/^town\.d8/); save.cleared = 5;
    expect([wellOpen('rogue'), wellLock('rogue')]).toEqual([true, null]); save.branch = null; save.flags.rescued.mag = true; save.cleared = 8; expect([lakeShown(), lakeOpen()]).toEqual([false, false]); expect(guideKey(save)).not.toMatch(/d8/); // shown greyed once there is a branch (BACKLOG 252)
  });
});

describe('the save, version 22', () => {
  it('21 → 22 writes the number and nothing else, and keeps no copy', () => { const r = { v: 21, slots: [{ gold: 1, cls: 'gunner', bag: [], fresh: [] }, null], stash: [], rev: 3 }; expect(upgrade(r, 21)).toEqual({ ...r, v: SAVE_VERSION }); expect(keepsCopy(21, 22)).toBe(false); });
  it('a 魔法师 stored, read, exported and imported is the same one; to an older program it is a newer game\'s', () => {
    const store: Record<string, string> = {}; vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
    roster.data = emptyRoster(); fresh('mage', { name: '小杖', lv: 7, gold: 50, cleared: 2 }); save.bag.push({ id: 400, lv: 2, fails: 1, new: false, lock: true }); save.worn.weapon = 1; fixSave(); roster.cur = 0;
    const was = JSON.parse(JSON.stringify(save)); writeSaveToStorage(); loadSave(); expect(JSON.parse(JSON.stringify(save))).toEqual(was); expect([save.cls, curEquip().name]).toEqual(['mage', '矿工的探灯杖']);
    const text = exportText(); roster.data = emptyRoster(); roster.cur = null; expect(importText(text, () => true)).toEqual({ is: 'ok', n: 1 }); expect(roster.data.slots[0]).toEqual(was);
    expect(JSON.parse(text).v).toBeGreaterThanOrEqual(22); expect(openRoster(JSON.stringify({ ...JSON.parse(text), v: SAVE_VERSION + 1 })).is).toBe('newer');
  });
});
