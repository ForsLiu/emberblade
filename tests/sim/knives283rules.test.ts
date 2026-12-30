// BACKLOG 283 (SPEC M10 6., 验收“开场”“还没开的门”“职业的底子”“存档”): the 31 匕首 and who they drop for; picking the 刺客 on a page with ?dev;
// 「独眼凯的活儿」; 强化 of a 匕首; the doors not made for the 刺客 yet; the save's version 39. Chapter 1 played: tests/sim/knives283.test.ts.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA, type Equip } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { game, hooks, newSave, save, W, type Save } from '../../src/logic/state';
import { inp, press } from '../../src/logic/input';
import { startYard, tick } from '../../src/logic/flow';
import { endYard, yardInfo } from '../../src/logic/gunYard';
import { knifeInfo, strawMen } from '../../src/logic/knifeYard';
import { beltNow } from '../../src/logic/knives';
import { bot, setBot } from '../../src/logic/bot';
import { curEquip, fixSave, forgeGain, forgeOnce } from '../../src/logic/gear';
import { atkKey } from '../../src/logic/heroClass';
import { heroStats } from '../../src/logic/heroStats';
import { overrideRandom, makeRng } from '../../src/logic/rng';
import { pickPiece } from '../../src/logic/loot';
import { runStats } from '../../src/logic/stats';
import { cardLines, emptyRoster, pickClass, roster } from '../../src/logic/roster';
import { exportText, importText } from '../../src/logic/carry';
import { keepsCopy, openRoster, SAVE_VERSION, upgrade } from '../../src/logic/saveVersion';
import { chapterDungeons, lockNote } from '../../src/logic/chapter';
import { needsTraining } from '../../src/logic/train';
import { unlocked } from '../../src/logic/rooms';
import { guideKey } from '../../src/logic/town';
import { lakeOpen } from '../../src/logic/lake';
import { wellLock, wellOpen } from '../../src/logic/well';
import { STORY } from '../../src/logic/story';
import { fill, TXT } from '../../src/logic/text';
import { loadSave, writeSaveToStorage } from '../../src/ui/persist';

const E = DEFAULT_DATA.equipment as Equip[], BLADES = E.filter((q) => q.cls === 'assassin' && q.tier < 4), GRADES = ['普通', '高级', '稀有'], Y = STORY.knifeYard;
const LINES = ['knife.start', 'knife.pull', 'knife.purse', 'knife.good', 'knife.go', 'knife.reply'];
const h = () => W.hero!, K = () => knifeInfo()!, kai = () => W.ents.find((e) => e.prop?.who === 'kai')!, said = (): string[] => save.flags.seen.filter((k) => k.startsWith('knife.'));
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
/** Steps until `f`; the seconds it took. */
const until = (f: () => boolean, s = 3): number => { let i = 0; for (; i < s * 60 && !f(); i++) tick(STEP); expect(f()).toBe(true); return i * STEP; };
const fresh = (cls = 'assassin', o: Partial<Save> = {}): void => { Object.assign(save, newSave(cls), { started: true }, o); fixSave(); };
const put = (x: number, y = kai().y, face = 1): void => { Object.assign(h(), { x, y, z: 0, face, vx: 0, vy: 0, vz: 0 }); };

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(game, { god: false, slowmo: false, frozen: false, stepN: 0, freeSkills: false, dojo: null, train: null, yard: null });
  for (const k in inp.held) inp.held[k] = false; Object.assign(inp, { ax: 0, ay: 0, run: false, buf: null, pad: null });
  hooks.writeSave = () => {}; hooks.yardDone = () => {}; setBot(false); fresh();
});
afterEach(() => { endYard(); overrideRandom(null); inp.pad = null; game.mode = 'title'; vi.unstubAllGlobals(); });

describe('the 31 匕首', () => {
  const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), sec = doc.split('### 刺客的武器（M10）')[1].split('\n### ')[0];
  const rows = sec.split('\n').filter((l) => /^\| Lv\d+ \|/.test(l)).map((l) => l.split('|').slice(1, -1).map((c) => c.trim()));
  it('come after everything else, one for one with CLASS.md 刺客的武器', () => {
    expect(E.slice(463, 494)).toEqual(BLADES);
    const want = rows.flatMap(([lv, ...names]) => names.flatMap((name, tier) => (name ? [[name, Number(lv.slice(2)), tier]] : [])));
    expect(want).toHaveLength(31); expect(BLADES.map((q) => [q.name, q.lv, q.tier])).toEqual(want);
    expect(new Set(E.map((q) => q.name)).size).toBe(E.length); expect(BLADES.every((q) => q.slot === 'weapon')).toBe(true);
  });
  it('each has its row\'s description and the sword\'s affix, 力量 as 敏捷', () => {
    expect(sec).toContain(`的描述：${BLADES[0].desc}`);
    for (const q of BLADES) {
      if (q.lv > 1) expect(doc, q.name).toContain(`| Lv${q.lv} | ${GRADES[q.tier]} | ${q.desc} |`);
      const { str, ...rest } = E.find((s) => s.cls === 'swordsman' && s.lv === q.lv && s.tier === q.tier)!.affix ?? {};
      expect(q.affix ?? {}, q.name).toEqual(str === undefined ? rest : { ...rest, agi: str });
    }
  });
  it('as many 普通, 高级 and 稀有 pieces of every level and slot to find as the others; dropped for the 刺客 only', () => {
    const n = (cls: string, lv: number, t: number, slot: string): number => E.filter((q) => q.lv === lv && q.tier === t && q.slot === slot && !q.branch && (!q.cls || q.cls === cls)).length;
    for (const q of E) if (q.tier < 3) for (const cls of ['gunner', 'mage', 'assassin']) expect(n(cls, q.lv, q.tier, q.slot), `${cls} ${q.name}`).toBe(n('swordsman', q.lv, q.tier, q.slot));
    const r = makeRng(5);
    for (const cls of ['swordsman', 'gunner', 'mage', 'assassin']) { const got = new Set<string | undefined>(); for (let i = 0; i < 1000; i++) got.add(E[pickPiece(E, [5, 20], [1, 1, 1, 1, 0], r, undefined, null, { cls, up: 0.2 })].cls); expect([...got].sort(), cls).toEqual([cls, undefined]); }
  });
  it('强化: the forge\'s two numbers; the second is what the panel shows after a success', () => {
    Object.assign(save, { gold: 1e6, lv: 20, cleared: 3 }); save.flags.rescued.bruno = true; save.bag.push({ id: 463 + 12, lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; fixSave();
    const [was, up] = forgeGain(); expect(fill(TXT.forgeGain, { 攻击: TXT.statNames[atkKey()], 旧: was, 新: up })).toMatch(/^成功：物理攻击 \d+ → \d+。$/); expect(up).toBeGreaterThan(was); expect(Math.round(heroStats().patk)).toBe(was);
    overrideRandom(() => 0); expect(forgeOnce()).not.toBeNull(); expect(Math.round(heroStats().patk)).toBe(up);
  });
});

it('picking the 刺客: 独眼凯\'s old 匕首 in hand, 扫腿 and 烟雾弹 on the bar, the name kept', () => {
  Object.assign(save, newSave(), { name: '阿星' }); fixSave(); pickClass('assassin'); expect([save.cls, save.name, curEquip().name, save.bag.length, save.started]).toEqual(['assassin', '阿星', '独眼凯的旧匕首', 1, false]);
  expect(save.bar.filter(Boolean)).toEqual(['sweep', 'smoke']); expect(cardLines({ ...save, started: true }, 0).cls).toBe('刺客 · Lv 1'); expect(E[CLASSES[3].weapon!].name).toBe('独眼凯的旧匕首');
});

describe('「独眼凯的活儿」', () => {
  /** Three thrown at the nearer 草人 from where he starts, then up to it and 普攻 held till they are out. */
  const cast = (): void => { inp.held.atk = true; until(() => K().straw[0].stuck >= Y.stuck, 3); inp.held.atk = false; until(() => h().state === 'idle'); };
  const pull = (): void => { put(K().straw[0].x - 24, 224); inp.held.atk = true; until(() => K().phase === 'wait', 3); inp.held.atk = false; };
  const toPurse = (): void => { cast(); pull(); until(() => K().phase === 'purse', 4); };
  it('three in one, drawn out, round him and off with the purse: every line in its time, once, and nothing ever locks', () => {
    const gold = save.gold, bag = save.bag.length; startYard(); expect(said()).toEqual(['knife.start']); expect(game.talk[0]).toMatchObject({ who: 'kai', key: 'knife.start' }); expect(yardInfo()!.post).toBeNull(); expect(strawMen()).toHaveLength(2);
    cast(); steps(1); expect(said()).toEqual(LINES.slice(0, 2)); pull(); expect(said()).toHaveLength(2); const at = until(() => said().length > 2); expect(at).toBeGreaterThan(Y.wait - 0.05); expect(at).toBeLessThan(Y.wait + 0.15); // (and the blow's hit-stop)
    
    expect([K().phase, K().kai!.face]).toEqual(['show', 1]); expect(until(() => K().phase === 'purse')).toBeCloseTo(Y.show, 1); expect(K().kai!.face).toBe(-1); // his back, then to the hero again
    put(kai().x - 26); press('roll'); until(() => K().phase === 'done', 1); expect(said()).toEqual(LINES); steps(60 * 20); expect(said()).toEqual(LINES); expect(K()).toMatchObject({ phase: 'done', turns: 0 }); expect(K().fly).toBeGreaterThanOrEqual(Y.purse.fly);
    expect(runStats().maxLock).toBe(0); expect(h().hp).toBe(h().maxHp); expect([save.gold, save.bag.length, save.exp, W.items]).toEqual([gold, bag, 0, []]); expect(game.focus).toBeNull();
  });
  it('the last three follow one another, 独眼凯 twice and then the hero', () => {
    startYard(); toPurse(); game.talk.length = 0; put(kai().x + Y.purse.back); until(() => K().phase === 'done', 0.2); expect(game.talk.map((b) => [b.key, b.who])).toEqual([['knife.good', 'kai'], ['knife.go', 'kai'], ['knife.reply', 'hero']]);
  });
  it('straight on from the pull, without a stop: the purse while he shows it counts too; and his words come with the back he turns, however fast it all went', () => {
    for (const i of [0, 1]) {
      save.flags.seen = []; startYard(); put(K().straw[i].x - 60, K().straw[i].y); inp.held.atk = true; until(() => K().straw[i].stuck >= Y.stuck); put(K().straw[i].x - 24, K().straw[i].y); until(() => K().phase !== 'throw'); inp.held.atk = false;
      until(() => K().phase === 'show'); steps(1); expect(game.talk.map((b) => b.key)).toEqual(['knife.purse']); expect(game.talk[0].t).toBeLessThan(0.1);
      put(kai().x - 24); inp.pad = { x: 1, y: 0, run: false }; until(() => K().phase === 'done', Y.show); inp.pad = null; expect(said().slice(-3)).toEqual(LINES.slice(3));
    }
  });
  it('the belt empty, whatever they hit: pull, too; drawn out before that was said, it never is', () => {
    startYard(); put(600, 240); inp.held.atk = true; until(() => beltNow()!.left === 0, 4); inp.held.atk = false; steps(1); expect(said()).toEqual(LINES.slice(0, 2)); expect(K().straw.every((s) => s.stuck === 0)).toBe(true);
    save.flags.seen = []; startYard(); inp.held.atk = true; until(() => K().straw[0].stuck === 1); inp.held.atk = false; until(() => h().state === 'idle'); pull(); until(() => said().includes('knife.purse')); steps(600); expect(said()).toEqual(['knife.start', 'knife.purse']);
  });
  it('he turns half a beat late, as long as a small enemy stares; six times and he looks at the sky, his back turned, and stays so', () => {
    expect(Y.lag).toBe(DEFAULT_DATA.moves.assassin.turn.mob); startYard(); toPurse(); let side = 1;
    for (let i = 1; i <= Y.turns; i++) { put(kai().x + side * 40, 240); const was = K().kai!.face, t = until(() => K().kai!.face !== was || K().phase === 'sky', 1); expect(t).toBeCloseTo(Y.lag, 1); expect(K().turns).toBe(i); side = -side; }
    expect(K().phase).toBe('sky'); const away = K().kai!.face, on = Math.sign(h().x - kai().x); expect(away).toBe(-on); put(kai().x - 40 * away, 240); steps(120); put(kai().x + 40 * away, 240); steps(120); expect(K().kai!.face).toBe(away);
    put(kai().x - away * 40, kai().y); inp.pad = { x: away, y: 0, run: false }; until(() => K().phase === 'done', 2); expect(said()).toEqual(LINES);
  });
  it('left alone for 20 s, the same; near him the clock starts again', () => {
    startYard(); toPurse(); put(300); steps(60 * 15); expect(K().phase).toBe('purse'); put(kai().x - 40); steps(2); put(300); steps(60 * 15); expect(K().phase).toBe('purse'); expect(until(() => K().phase === 'sky', 8)).toBeCloseTo(Y.idle - 15, 0);
  });
  it('nobody walks through him; round him on foot, rolled past, over him in a jump: each gets it; in front of him nobody does, nor before he has shown it', () => {
    const at = (): void => { save.flags.seen = []; startYard(); toPurse(); };
    for (const run of [false, true]) { at(); put(kai().x - 30); inp.pad = { x: 1, y: 0, run }; steps(90); expect([K().phase, h().x < kai().x]).toEqual(['purse', true]); inp.pad = null; } // straight at him: he is in the way
    at(); put(kai().x - 30, Y.start[1]); inp.pad = { x: 1, y: 0, run: false }; until(() => h().x > kai().x + Y.purse.back, 2); expect(K().phase).toBe('purse'); inp.pad = { x: 0, y: -1, run: false }; until(() => K().phase === 'done', 0.5); inp.pad = null; // by him and up behind him
    at(); put(kai().x - 26); press('roll'); until(() => K().phase === 'done', 1);
    at(); put(kai().x - 34); inp.pad = { x: 1, y: 0, run: true }; steps(3); press('jump'); until(() => K().phase === 'done', 1.5); inp.pad = null;
    at(); put(kai().x - Y.purse.back); steps(200); expect(K().phase).toBe('purse');
    save.flags.seen = []; startYard(); put(kai().x + Y.purse.back); steps(200); expect(K().phase).toBe('throw'); expect(said()).toEqual(['knife.start']);
  });
  it('匕首 and 飞刀 go through him and he says nothing; a 草人 knocked apart stands up again, and that is no pulling', () => {
    startYard(); put(kai().x - 20); for (let i = 0; i < 4; i++) { press('atk'); steps(20); } expect(kai().flash).toBeFalsy(); expect(said().filter((k) => k !== 'knife.pull')).toEqual(['knife.start']);
    fresh(); startYard(); put(K().straw[0].x - 20, 224); const m = strawMen()[0]; m.hp = 1; press('sweep'); until(() => m.dead === true, 1); const up = until(() => !m.dead, 3); expect(up).toBeGreaterThan(Y.up - 0.05); expect(up).toBeLessThan(Y.up + 0.15); expect(m.hp).toBe(m.maxHp); expect(m.x).toBe(Y.dummies[0][0]); steps(200); expect([K().phase, said()]).toEqual(['throw', ['knife.start']]);
  });
  it('a full belt and the pull that follows leave a 草人 standing', () => {
    startYard(); const m = strawMen()[0]; inp.held.atk = true; until(() => beltNow()!.left === 0, 5); expect(K().straw[0].stuck).toBeGreaterThanOrEqual(5); put(K().straw[0].x - 24, 224); until(() => K().phase !== 'throw', 4); inp.held.atk = false; expect(m.dead).toBeFalsy();
  });
  it('started over from the pause menu, he begins from the first word', () => {
    startYard(); cast(); steps(1); expect(said()).toHaveLength(2); startYard(); expect(said()).toEqual(['knife.start']); expect(game.talk.map((b) => b.key)).toEqual(['knife.start']);
  });
  it('a 草人 knocked apart with nothing ever thrown: he says the first line once more, and no oftener (BACKLOG 293)', () => {
    const fell = (): void => { const m = strawMen()[0]; m.hp = 0; m.dead = true; m.st = 0; }, first = (): boolean => game.talk.some((b) => b.key === 'knife.start');
    save.flags.seen = []; startYard(); until(() => !game.talk.length, 20); fell(); steps(3); expect(first()).toBe(true); until(() => !game.talk.length, 20); until(() => !strawMen()[0].dead, 20); fell(); steps(30); expect(first()).toBe(false);
  });
  it('without a throw, straight out of the door: 落星镇, at once; the auto-fighter stays off', () => {
    let out = 0; hooks.yardDone = () => { out++; }; setBot(true); startYard(); expect(bot.on).toBe(false); inp.pad = { x: 1, y: 0, run: true };
    until(() => out === 1, 12); expect(game.yard).toBeNull(); steps(30); expect(out).toBe(1); expect(said()).toEqual(['knife.start']); expect(runStats().maxLock).toBe(0);
  });
  it('the six lines are all there is; the others have their own', () => {
    expect(Object.keys(STORY.lines).filter((k) => k.startsWith('knife.'))).toEqual(LINES);
    for (const cls of ['gunner', 'mage']) { fresh(cls); startYard(); expect(yardInfo()!.knife).toBeNull(); expect(said()).toEqual([]); } fresh('swordsman'); expect(() => startYard()).toThrow(/swordsman/);
  });
});

it('doors not made for the 刺客 yet (SPEC M10 6.\'s table)', () => {
  const D6 = chapterDungeons(2)[0], later = '后续版本'; expect(TXT.classLocked).toBe(later); expect(CLASSES[3]).toMatchObject({ open: true, branches: ['raven', 'venom', 'hunter'] }); expect(CLASSES[3].shut).toBeUndefined(); /* the 镜湖, the last: BACKLOG 304 */ // the 训练场: BACKLOG 290; 百星井: 292
  fresh('assassin', { lv: 40, cleared: 5, finished: true }); expect([needsTraining(), unlocked(4), unlocked(D6), lockNote(D6), guideKey(save)]).toEqual([true, true, false, TXT.select.needBranch, 'town.pick']);
  fresh('assassin', { lv: 40, cleared: 5, finished: true, branch: 'hunter' }); expect([unlocked(D6), guideKey(save)]).toEqual([true, 'town.ch2']); save.cleared = 8; expect([unlocked(8), lockNote(8), guideKey(save)]).toEqual([false, '先救出玛格（审判庭地牢）', 'town.d8']); save.branch = null; save.cleared = 5;
  expect([wellOpen('rogue'), wellLock('rogue')]).toEqual([false, TXT.select.needBranch]); save.cleared = 8; save.flags.rescued.mag = true; save.branch = 'hunter'; expect(lakeOpen()).toBe(true);
});

describe('the save, version 39', () => {
  it('38 → 39 writes the number and nothing else, and keeps no copy', () => { const r = { v: 38, slots: [{ gold: 1, cls: 'mage', bag: [], fresh: [] }, null], stash: [], rev: 3 }; expect(upgrade(r, 38)).toEqual({ ...r, v: SAVE_VERSION }); expect(keepsCopy(38, 39)).toBe(false); });
  it('a 刺客 stored, read, exported and imported is the same one; to an older program it is a newer game\'s', () => {
    const store: Record<string, string> = {}; vi.stubGlobal('localStorage', { getItem: (k: string) => store[k] ?? null, setItem: (k: string, v: string) => { store[k] = v; }, removeItem: (k: string) => { delete store[k]; } });
    roster.data = emptyRoster(); fresh('assassin', { name: '小刀', lv: 7, gold: 50, cleared: 2 }); save.bag.push({ id: 465, lv: 2, fails: 1, new: false, lock: true }); save.worn.weapon = 1; fixSave(); roster.cur = 0;
    const was = JSON.parse(JSON.stringify(save)); writeSaveToStorage(); loadSave(); expect(JSON.parse(JSON.stringify(save))).toEqual(was); expect([save.cls, curEquip().name]).toEqual(['assassin', '矿工的撬刀']);
    const text = exportText(); roster.data = emptyRoster(); roster.cur = null; expect(importText(text, () => true)).toEqual({ is: 'ok', n: 1 }); expect(roster.data.slots[0]).toEqual(was);
    expect(JSON.parse(text).v).toBeGreaterThanOrEqual(39); expect(openRoster(JSON.stringify({ ...JSON.parse(text), v: SAVE_VERSION + 1 })).is).toBe('newer');
  });
});
