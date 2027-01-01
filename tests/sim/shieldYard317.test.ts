// BACKLOG 317 (SPEC M11 6., 验收·开场, 还没开的门, 存档): 31 剑盾 that only a 骑士 can hold, 「戈德温的盾」 by real presses, the doors not made yet, a 骑士's save.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { bot, setBot } from '../../src/logic/bot';
import { resetRun, startYard, tick } from '../../src/logic/flow';
import { canWear } from '../../src/logic/bag';
import { curEquip, fixSave, forgeGain, forgeOnce } from '../../src/logic/gear';
import { inp, press } from '../../src/logic/input';
import { canPick, CLASSES } from '../../src/logic/classes';
import { runStats } from '../../src/logic/stats';
import { STORY } from '../../src/logic/story';
import { TXT } from '../../src/logic/text';
import { yardInfo } from '../../src/logic/gunYard';
import { lampOn, quintain, sackNow } from '../../src/logic/shieldYard';
import { giftNow } from '../../src/logic/gift';
import { needsTraining } from '../../src/logic/train';
import { chapterDungeons, lockNote } from '../../src/logic/chapter';
import { unlocked } from '../../src/logic/rooms';
import { heroStats } from '../../src/logic/heroStats';
import { pickPiece } from '../../src/logic/loot';
import { makeRng, overrideRandom } from '../../src/logic/rng';
import { lakeOpen } from '../../src/logic/lake';
import { guideKey } from '../../src/logic/town';
import { wellLock, wellOpen } from '../../src/logic/well';
import { emptyRoster, roster } from '../../src/logic/roster';
import { exportText, importText } from '../../src/logic/carry';
import { loadSave, writeSaveToStorage } from '../../src/ui/persist';
import { openRoster, SAVE_VERSION } from '../../src/logic/saveVersion';

const E = DEFAULT_DATA.equipment, Y = STORY.shieldYard, LINES = ['start', 'lit', 'back', 'push', 'go', 'reply'].map((k) => `shield.${k}`);
const fresh = (cls = 'knight', o: object = {}): void => { Object.assign(save, newSave(cls), { started: true }, o); fixSave(); };
const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(STEP); };
const until = (f: () => boolean, s = 5): void => { let n = 0; while (!f()) { if (n++ > s / STEP) throw new Error('never came'); tick(STEP); } };
const h = () => W.hero!, yd = () => yardInfo()!.shield!, said = (): string[] => save.flags.seen.filter((k) => k.startsWith('shield.'));
const yardState = () => game.yard!.shield!;
const free = (): boolean => ['idle', 'walk', 'run'].includes(h().state);
const hit = (): void => { until(free); h().x = Y.post[0] - 36; h().y = Y.post[1]; h().face = 1; press('atk'); until(() => yd().swing >= 0); };
/** The sack held off: the shield up at once (held), or as it comes (`perfect`). */
function hold(perfect = false): void {
  until(free); h().x = Y.post[0] - 36; h().face = 1; if (perfect) until(() => yd().swing > Y.sack.come - 0.1); inp.held.guard = true; press('guard'); const n = yd().turns; until(() => yd().turns > n); steps(2); inp.held.guard = false; until(free);
}
function third(): void { h().x = Y.post[0] - 36; h().face = 1; for (const k of ['atk1', 'atk2', 'atk3']) { press('atk'); until(() => h().mkey === k); until(() => h().mt >= h().move!.cancel || h().state !== 'move'); } until(free); }
/** 冲锋 into the 草人 from about `dx` px off. */
function ram(y = 214, dx = 50): void { until(free); Object.assign(h(), { x: Y.dummies[0][0] - dx, y, face: 1 }); inp.pad = { x: 1, y: 0, run: true }; until(() => h().state === 'run'); press('atk'); until(() => h().mkey === 'dash'); inp.pad = null; until(() => h().mkey !== 'dash'); }

beforeEach(() => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; fresh(); });
afterEach(() => { setBot(false); hooks.yardDone = () => {}; game.yard = null; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null, held: {} }); game.mode = 'title'; });

describe('剑盾', () => {
  const mine = E.map((q, id) => ({ ...q, id })).filter((q) => q.cls === 'knight' && q.tier < 4 /* (the 史诗: BACKLOG 328) */);
  it('31 at the end of the list, named as docs/CLASS.md names them, a line of the 剑士\'s for a line: the same affixes, no others', () => {
    expect(mine.map((q) => q.id)).toEqual(Array.from({ length: 31 }, (_, i) => 528 + i)); expect(CLASSES[4].weapon).toBe(528);
    const doc = fs.readFileSync('docs/CLASS.md', 'utf8'), at = doc.slice(doc.indexOf('### 骑士的武器（M11）')), rows = [...at.slice(0, at.indexOf('\n### ', 5)).matchAll(/^\| Lv(\d+) \|([^|]*)\|([^|]*)\|([^|]*)\|$/gm)].flatMap((m) => [2, 3, 4].map((i) => [m[i].trim(), +m[1], i - 2] as const).filter(([n]) => n));
    expect(mine.map((q) => [q.name, q.lv, q.tier])).toEqual(rows); expect(at).toContain(mine[0].desc!);
    for (const q of mine) { expect(q.slot).toBe('weapon'); const like = E.find((s) => s.cls === 'swordsman' && s.slot === 'weapon' && s.lv === q.lv && s.tier === q.tier)!; expect(q.affix, q.name).toEqual(like.affix); if (q.lv > 1) expect(E.some((s) => s.cls === 'gunner' && s.lv === q.lv && s.tier === q.tier && s.desc === q.desc), q.name).toBe(true); }
  });
  it('he starts with 戈德温\'s old shield in hand; nobody else can hold one, nor he theirs', () => {
    expect(curEquip().name).toBe('戈德温的旧盾');
    const may = (id: number): boolean => { save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); return canWear(save.bag.length - 1); };
    for (const c of ['swordsman', 'gunner', 'mage', 'assassin', 'knight']) { fresh(c, { lv: 20 }); for (const o of ['swordsman', 'gunner', 'mage', 'assassin', 'knight']) expect(may(E.findIndex((q) => q.cls === o && q.lv === 20 && q.tier === 2)), `${c} ${o}`).toBe(c === o); }
  });
  it('as many 普通, 高级 and 稀有 pieces of every level and slot to find as the others; dropped for the 骑士 only', () => {
    const n = (cls: string, lv: number, t: number, slot: string): number => E.filter((q) => q.lv === lv && q.tier === t && q.slot === slot && !q.branch && (!q.cls || q.cls === cls)).length;
    for (const q of E) if (q.tier < 3) expect(n('knight', q.lv, q.tier, q.slot), q.name).toBe(n('swordsman', q.lv, q.tier, q.slot));
    const r = makeRng(5); for (const cls of ['swordsman', 'gunner', 'mage', 'assassin', 'knight']) { const got = new Set<string | undefined>(); for (let i = 0; i < 1000; i++) got.add(E[pickPiece(E, [5, 20], [1, 1, 1, 1, 0], r, undefined, null, { cls, up: 0.2 })].cls); expect([...got].sort(), cls).toEqual([cls, undefined]); }
  });
  it('强化: the forge\'s two numbers; the second is what the panel shows after a success', () => {
    Object.assign(save, { gold: 1e6, lv: 20, cleared: 3 }); save.flags.rescued.bruno = true; save.bag.push({ id: 528 + 12, lv: 0, fails: 0, new: false, lock: false }); save.worn.weapon = save.bag.length - 1; fixSave();
    const [was, up] = forgeGain(); expect(up).toBeGreaterThan(was); expect(Math.round(heroStats().patk)).toBe(was); overrideRandom(() => 0); expect(forgeOnce()).not.toBeNull(); expect(Math.round(heroStats().patk)).toBe(up); overrideRandom(null);
  });
});

describe('「戈德温的盾」', () => {
  it('struck in a row of three, held off in time, given back, the 草人 run into the wall: six lines, each once, and then the lantern', () => {
    startYard(); expect(said()).toEqual(LINES.slice(0, 1)); expect(game.talk[0].text).toBe('打那个转靶。它会还手。别躲，举盾。'); expect(lampOn()).toBe(false);
    hit(); hold(true); expect(runStats().branch.perfects).toBe(1); expect(giftNow()!.v).toBeCloseTo(Y.sack.hit.mult); expect(said()).toEqual(LINES.slice(0, 2)); expect(game.talk[0].key).toBe('shield.lit');
    until(() => yd().swing < 0); third(); expect(runStats().branch.gifts).toBe(1); expect(said()).toEqual(LINES.slice(0, 4)); expect(game.talk.map((b) => b.key)).toEqual(['shield.back', 'shield.push']);
    until(() => yd().swing < 0 || yd().turns > 1); ram(); expect(yd().walls).toBe(true); expect(said()).toEqual(LINES); expect(lampOn()).toBe(false); until(() => lampOn(), 15); expect(game.talk.map((b) => b.key)).toEqual(['shield.reply']); until(() => !game.talk.length);
    const s = runStats(); expect(s.maxLock).toBe(0); expect(s.dmgTaken).toBe(0); expect(h().hp).toBe(h().maxHp); steps(600); expect(said()).toEqual(LINES);
  });
  it('the sack: back first, at him 0.7 s after the blow, as far as it looks; a step back and no HP', () => {
    startYard(); hit(); let low = 0; until(() => { low = Math.min(low, sackNow().a); return yd().swing > Y.sack.back; }); expect(low).toBeLessThan(-0.1);
    until(free); h().x = Y.post[0] - 40; const x = h().x; until(() => yd().turns === 1); expect(yd().swing).toBeGreaterThanOrEqual(Y.sack.come); expect(yd().swing).toBeLessThan(Y.sack.come + 2 * STEP); expect(sackNow().out).toBeGreaterThan(0.9);
    expect(h().state).toBe('hurt'); until(free); expect(x - h().x).toBeGreaterThan(4); expect(x - h().x).toBeLessThan(40); expect(h().hp).toBe(h().maxHp); expect(said()).toEqual(['shield.start']); expect(giftNow()!.v).toBe(0);
    for (const [dx, dy] of [[-62, 0], [-36, 20], [40, 0]]) { until(() => yd().swing < 0); hit(); until(free); Object.assign(yardState(), { x: Y.post[0] + dx }); h().x = Y.post[0] + dx; h().y = Y.post[1] + dy; const n = yd().turns; until(() => yd().turns > n); steps(1); expect(h().state, `${dx},${dy}`).not.toBe('hurt'); }
    // he may stand on the other side as well
    until(() => yd().swing < 0); until(free); Object.assign(h(), { x: Y.post[0] + 36, y: Y.post[1], face: -1 }); steps(30); press('atk'); until(() => yd().swing >= 0); until(free); h().x = Y.post[0] + 38; const n = yd().turns; until(() => yd().turns > n); steps(1); expect(h().state).toBe('hurt'); expect(h().vx).toBeGreaterThan(0);
  });
  it('three in a row all get through before it comes; 普攻 held down does not keep it off', () => {
    startYard(); hit(); let third1 = false; until(() => { press('atk'); third1 ||= h().mkey === 'atk3' && h().hitDone.size > 0; return yd().turns === 1; }, 6); expect(third1).toBe(true);
  });
  it('held off (not in time): a third stays, and that is enough for him to speak', () => { startYard(); hit(); hold(); expect(runStats().branch.blocks).toBe(1); expect(said()).toEqual(LINES.slice(0, 2)); expect(giftNow()!.tier).toBe(1); });
  it('never held off: after eight it goes half as fast, after eight more he lets it be', () => {
    startYard(); const all: number[] = []; for (let i = 0; i < 16; i++) { expect(said()).not.toContain('shield.go'); until(() => yd().swing < 0); hit(); all.push(yd().slow ? 1 : 0); const n = yd().turns; until(() => yd().turns > n); }
    steps(2); expect(all).toEqual([...Array(8).fill(0), ...Array(8).fill(1)]); expect(said()).toEqual(['shield.start', 'shield.go', 'shield.reply']); until(() => lampOn(), 15);
  });
  it('the 草人 first: they stand up again, he does not ask for it later; nothing more done, twenty seconds', () => {
    startYard(); ram(); expect(yd().walls).toBe(true); expect(yd().straw.some((e) => e.down)).toBe(true); expect(said()).toEqual(['shield.start']); steps(Math.round(4 / STEP)); expect(yd().straw.map((e) => [Math.round(e.x), e.down])).toEqual(Y.dummies.map(([x]) => [x, false]));
    hit(); hold(true); until(() => yd().swing < 0); third(); expect(said()).toEqual(LINES.filter((k) => k !== 'shield.push'));
    fresh(); startYard(); ram(); steps(Math.round((Y.idle - 3) / STEP)); expect(said()).toEqual(['shield.start']); steps(Math.round(4 / STEP)); expect(said()).toEqual(['shield.start', 'shield.go', 'shield.reply']);
  });
  it('the 草人 first, then at the 转靶 late: nobody hurries him, no line is lost; after the last word there are no more', () => {
    startYard(); ram(); steps(Math.round((Y.idle - 3) / STEP)); hit(); hold(true); until(() => yd().swing < 0); steps(120); expect(said()).toEqual(['shield.start', 'shield.lit']); third(); expect(said()).toEqual(LINES.filter((k) => k !== 'shield.push')); expect(game.talk.map((b) => b.key)).toEqual(['shield.back', 'shield.go', 'shield.reply']);
    fresh(); startYard(); ram(); for (let i = 0; i < 12; i++) { until(() => yd().swing < 0); hit(); const n = yd().turns; until(() => yd().turns > n); steps(60); } expect(said()).toEqual(['shield.start']);
    fresh(); startYard(); for (let i = 0; i < 16; i++) { until(() => yd().swing < 0); hit(); const n = yd().turns; until(() => yd().turns > n); } steps(2); const was = ['shield.start', 'shield.go', 'shield.reply']; expect(said()).toEqual(was); until(() => yd().swing < 0); hit(); hold(true); until(() => yd().swing < 0); third(); expect(yd()).toMatchObject({ held: true }); expect(said()).toEqual(was);
  });
  it('asked for the 草人 and left alone: twenty seconds', () => { startYard(); hit(); hold(true); until(() => yd().swing < 0); third(); expect(yd().gave).toBe(true); steps(Math.round((Y.idle - 2) / STEP)); expect(said()).not.toContain('shield.go'); steps(Math.round(3 / STEP)); expect(said()).toEqual(LINES); });
  it('the wall stops him and them, whatever the row; the way to the door is clear of it, and of 戈德温', () => {
    const A = Y.wall; startYard(); for (const y of [190, 205, 214]) { Object.assign(h(), { x: A.x - 60, y, face: 1 }); steps(1); inp.pad = { x: 1, y: 0, run: true }; steps(60); if (h().y < A.y) expect(h().x, `${y}`).toBeLessThanOrEqual(A.x); expect(h().y).toBeGreaterThan(y); inp.pad = null; until(free); } /* (led down along it) */
    Object.assign(h(), { x: A.x + 10, y: 230 }); steps(1); inp.pad = { x: 0, y: -1, run: false }; steps(60); expect(h().y).toBeGreaterThanOrEqual(A.y); inp.pad = null;
    for (const run of [1, -1]) for (const y of [190, 210]) { fresh(); startYard(); Object.assign(h(), { x: A.x + (run > 0 ? -40 : A.w + 40), y }); steps(1); for (let i = 0; i < 120; i++) { inp.pad = { x: run, y: 0, run: true }; tick(STEP); if (!game.yard) break; expect(h().y >= A.y || h().x <= A.x || h().x >= A.x + A.w, `${run} ${y} ${i} at ${h().x},${h().y} ${h().state}`).toBe(true); } inp.pad = null; until(free); }
    for (const y of [200, 214, 224]) { fresh(); startYard(); ram(y); for (const e of yd().straw) expect(e.x, `${y}`).toBeLessThanOrEqual(A.x); }
  });
  it('from anywhere a 冲锋 reaches them they get to the wall, and each time it counts', () => { for (let dx = 24; dx <= 76; dx += 4) { fresh(); startYard(); ram(214, dx); expect([dx, yd().walls, yd().straw.some((e) => e.down)]).toEqual([dx, true, true]); } });
  it('普攻 held down from the start does not carry him past the 转靶, from either side, nor out of the door', () => {
    for (const [x, face] of [[Y.start[0], 1], [Y.post[0] - 50, 1], [Y.post[0] + 50, -1]]) { fresh(); startYard(); let out = 0; hooks.yardDone = () => { out++; }; Object.assign(h(), { x, face }); inp.held.atk = true; for (let i = 0; i < 40 * 60; i++) { tick(STEP); expect((h().x - Y.post[0]) * face).toBeLessThan(0); } inp.held.atk = false; expect(out).toBe(0); expect(game.yard).not.toBeNull(); }
    startYard(); until(free); Object.assign(h(), { x: Y.post[0] - 30, y: Y.post[1], face: 1 }); steps(1); press('roll'); until(() => h().mkey === 'roll'); until(free); expect(h().x).toBeGreaterThan(Y.post[0]); // rolled past
  });
  it('straight on into the wall he is led round its end', () => { startYard(); Object.assign(h(), { x: Y.wall.x - 40, y: 200 }); let out = 0; hooks.yardDone = () => { out++; }; inp.pad = { x: 1, y: 0, run: false }; until(() => out === 1, 12); });
  it('nothing done: straight out of the door to 落星镇; the auto-fighter stays off; from there on the lantern is there', () => {
    let out = 0; hooks.yardDone = () => { out++; }; setBot(true); startYard(); expect(bot.on).toBe(false); inp.pad = { x: 1, y: 0, run: true };
    until(() => out === 1, 12); expect(game.yard).toBeNull(); expect(lampOn()).toBe(true); expect(said()).toEqual(['shield.start']); expect(runStats().maxLock).toBe(0); inp.pad = null; resetRun(); expect(lampOn()).toBe(true);
  });
  it('started over from the pause menu: from the first word', () => { startYard(); hit(); hold(true); startYard(); expect(said()).toEqual(['shield.start']); expect(yd()).toMatchObject({ turns: 0, held: false, lamp: false }); expect(quintain()!.x).toBe(Y.post[0]); steps(60); expect(said()).toEqual(['shield.start']); });
  it('the six lines are all there is; the others have their own', () => {
    expect(Object.keys(STORY.lines).filter((k) => k.startsWith('shield.'))).toEqual(LINES);
    for (const cls of ['gunner', 'mage', 'assassin']) { fresh(cls); startYard(); expect(yardInfo()!.shield).toBeNull(); expect(said()).toEqual([]); } fresh('swordsman'); expect(() => startYard()).toThrow(/swordsman/);
  });
});

it('doors not made for the 骑士 yet (SPEC M11 6.\'s table)', () => {
  const D6 = chapterDungeons(2)[0], later = '后续版本'; expect(TXT.classLocked).toBe(later); expect([canPick('knight'), canPick('knight', true)]).toEqual([true, true]); expect(CLASSES[4]).toMatchObject({ open: true, branches: ['paladin', 'judge', 'dragon'] /* BACKLOG 321, 322, 324 */, shut: ['lake'] }); // the 训练场: BACKLOG 326, 百星井: 328, chapter two: 334
  fresh('knight', { lv: 40, cleared: 5, finished: true }); expect([needsTraining(), unlocked(4), unlocked(D6), lockNote(D6), guideKey(save)]).toEqual([true, true, false, '先去训练场拜师', 'town.pick']); save.branch = 'judge'; expect([unlocked(D6), guideKey(save)]).toEqual([true, 'town.ch2']); save.branch = null; // (王道关: BACKLOG 334, for want of a master only)
  expect([wellOpen('rogue'), wellLock('rogue') === later]).toEqual([false, false]); // (for want of a master only)
  save.cleared = 8; save.flags.rescued.mag = true; expect(lakeOpen()).toBe(false);
});

describe('a 骑士\'s save', () => {
  const box = new Map<string, string>();
  beforeEach(() => { box.clear(); (globalThis as unknown as { localStorage: object }).localStorage = { getItem: (k: string) => box.get(k) ?? null, setItem: (k: string, v: string) => { box.set(k, v); }, removeItem: (k: string) => { box.delete(k); } }; });
  afterEach(() => { roster.data = emptyRoster(); roster.cur = null; delete (globalThis as { localStorage?: object }).localStorage; });
  it('stored and read, taken out and in again: the same; an older game says it is a newer one\'s', () => {
    roster.data = emptyRoster(); fresh('knight', { name: '小盾', lv: 7, gold: 50, cleared: 2 }); save.bag.push({ id: 530, lv: 2, fails: 1, new: false, lock: true }); save.worn.weapon = 1; fixSave(); roster.cur = 0;
    const was = JSON.parse(JSON.stringify(save)); writeSaveToStorage(); loadSave(); expect(JSON.parse(JSON.stringify(save))).toEqual(was); expect([save.cls, curEquip().name]).toEqual(['knight', '矿工的锅盖盾']);
    const text = exportText(); roster.data = emptyRoster(); roster.cur = null; expect(importText(text, () => true)).toEqual({ is: 'ok', n: 1 }); expect(roster.data.slots[0]).toEqual(was);
    expect(JSON.parse(text).v).toBeGreaterThanOrEqual(57); expect(openRoster(JSON.stringify({ ...JSON.parse(text), v: SAVE_VERSION + 1 })).is).toBe('newer');
  });
});
