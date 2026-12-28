// BACKLOG 271: what the playtests of 231, 236, 252 and 255 left: a master being tried is not one's own, lines cut before they came up are said again,
// someone left behind is spoken of again, 维克多's last words are waited for, why gear does not work, the mouse's boxes on the HUD.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W, type Flags, type Save } from '../../src/logic/state';
import { startTrain, resetRun, skipToRoom, startDojo, tick } from '../../src/logic/flow';
import { endDojo } from '../../src/logic/dojo';
import { canPick, endTrain, myMasters, nearMaster, signUp, trainData } from '../../src/logic/train';
import { arriveTown, leaveTown, stepTown, townView } from '../../src/logic/town';
import { fixFlags } from '../../src/logic/flags';
import { bossFell, yielding } from '../../src/logic/bossEnd';
import { curBubble, cutTalk, hushAll, sayMore, sayOnce } from '../../src/logic/bubbles';
import { bossRoom, rooms } from '../../src/logic/rooms';
import { STEP, ROOM } from '../../src/logic/consts';
import { STORY } from '../../src/logic/story';
import { gearCells } from '../../src/logic/gearHud';
import { statusInfo } from '../../src/logic/statusInfo';
import { setHeat } from '../../src/logic/heat';
import { addNum } from '../../src/logic/fx';
import { mergedFrom, REACT_NUM, timesOf } from '../../src/logic/numMerge';
import { fixSeed } from '../../src/logic/rng';
import { hotAt, hotZones, tipPlace, TIP_GAP } from '../../src/ui/tipPlace';
import { inp, press } from '../../src/logic/input';

const D = DEFAULT_DATA;
function fresh(o: Partial<Save>, f: Partial<Flags> = {}): void {
  endDojo(); endTrain(); leaveTown(); W.D = clone(D); hooks.writeSave = () => {}; Object.assign(save, newSave(o.cls ?? 'swordsman'), { started: true }, o); Object.assign(save.flags, f);
  Object.assign(game, { god: false, dojo: null, train: null, well: null, diff: 'normal', talk: [] }); inp.buf = null; inp.held = {}; fixSeed(271);
}
beforeEach(() => fresh({})); afterEach(() => { fresh({}); fixSeed(null); });
const run = (s: number): void => { for (let i = 0; i < s / STEP; i++) tick(STEP); };

describe('the 训练场', () => {
  const yard = (cls: string): void => { fresh({ cls, lv: 20, cleared: 5 }); startTrain('town'); tick(STEP); };
  it('beside a master, their branch in hand, 拜师 is as open as before: the board does not come back (all three classes)', () => {
    for (const [cls, at] of [['swordsman', 530], ['gunner', 530], ['mage', 470]] as const) {
      yard(cls); expect([canPick(), signUp()]).toEqual([true, false]);
      W.hero!.x = at; tick(STEP); expect(game.train!.near, cls).not.toBeNull(); expect(save.branch).not.toBeNull(); expect([canPick(), signUp()], cls).toEqual([true, false]);
    }
  });
  it('赛勒斯: from where he is first tried, on his left, 时停 reaches the post', () => {
    yard('mage'); const x = 790 - trainData().own.cyrus[0]; W.hero!.x = x - 2; tick(STEP); expect(game.train!.near).not.toBe('cyrus');
    Object.assign(W.hero!, { x, y: 222, face: 1 }); tick(STEP); expect(game.train!.near).toBe('cyrus'); W.hero!.mp = 9999; press('halt'); run(0.6);
    const post = W.ents.filter((e) => e.kind === 'post').find((e) => Math.abs(e.x - 790 - trainData().post) < 1)!; expect(post).toBeTruthy(); expect(statusInfo({ id: 'ledger' })).not.toBeNull();
  });
  it('卢恩: 替身 from the edge of her range does not end the try; walking well away does', () => {
    yard('mage'); const [on, off] = trainData().own.luen, at = myMasters()!.at.luen[0]; W.hero!.x = at + on; tick(STEP); expect(game.train!.near).toBe('luen');
    expect(nearMaster(at + on + 51, 'luen')).toBe('luen'); expect(nearMaster(at + on + 51)).not.toBe('luen'); // the 51 px of the playtest
    run(3); W.hero!.mp = 9999; W.hero!.x = at + on; W.hero!.face = 1; press('trade'); run(0.6); expect(game.train!.near).toBe('luen');
    W.hero!.x = at - off - 1; tick(STEP); expect(game.train!.near).not.toBe('luen');
  });
});

describe('lines', () => {
  const into = (boss: string, o: Partial<Save>): void => { const i = D.dungeons.findIndex((d) => d.boss === boss); fresh({ lv: 40, cleared: i, ...o }); game.dungeon = i; resetRun(); skipToRoom(rooms().length - 1); expect(bossRoom()).toBe(true); };
  it('维克多 beaten before he got to it: his line for this hero and the answer go together and do not count as said', () => {
    for (const [cls, branch, l] of [['gunner', 'cannon', ['d8.cannon', 'd8.cannonReply']], ['mage', 'element', ['d8.wand', 'd8.wandReply']]] as const) {
      into('victor', { cls, branch }); expect(game.talk.map((b) => b.key)).toEqual(expect.arrayContaining([...l])); expect(save.flags.seen).toEqual(expect.arrayContaining([...l]));
      bossFell(game.boss!); expect(game.talk.map((b) => b.key).filter((k) => (l as readonly string[]).includes(k)), cls).toEqual([]); for (const k of l) expect(save.flags.seen, k).not.toContain(k);
      into('victor', { cls, branch }); expect(game.talk.map((b) => b.key)).toEqual(expect.arrayContaining([...l]));
    }
  });
  it('fallen, or left, before they came up: on the next try they are there; beaten, he is a star shade and says nothing, they just do not count', () => {
    into('victor', { cls: 'gunner', branch: 'cannon' }); const l = ['d8.cannon', 'd8.cannonReply']; run(0.5); expect(game.talk[0].t).toBeGreaterThan(0); game.god = false;
    Object.assign(W.hero!, { hp: 0, dead: true }); game.overT = 0; tick(STEP); expect(game.mode).toBe('over'); for (const k of l) expect(save.flags.seen).not.toContain(k);
    resetRun(true); skipToRoom(rooms().length - 1); expect(game.talk.map((b) => b.key)).toEqual(expect.arrayContaining(l)); hushAll(); expect(game.talk).toEqual([]); for (const k of l) expect(save.flags.seen).not.toContain(k);
    save.cleared++; resetRun(); skipToRoom(rooms().length - 1); run(3); expect(game.talk).toEqual([]);
  });
  it('one that did come up has been said; an answer still to come takes its question with it; another line said before stays said', () => {
    into('victor', { cls: 'gunner', branch: 'cannon' }); const b = game.boss!; save.flags.seen.push('x.before');
    game.talk = []; save.flags.seen = save.flags.seen.filter((k) => !k.startsWith('d8.')); sayMore('d8.rule', b); game.talk[0].t = 0.5; cutTalk((q) => q.ent === b); expect(game.talk).toEqual([]); expect(save.flags.seen).toEqual(expect.arrayContaining(['x.before'])); expect(save.flags.seen.some((k) => k.startsWith('d8.cannon'))).toBe(false);
    sayOnce('d9.hint', b); curBubble()!.t = 0.1; cutTalk(() => true); expect(save.flags.seen).toContain('d9.hint');
  });
  it('d8.yield is said out before the result comes up: the hero already at the door', () => {
    into('victor', { branch: 'blood' }); const b = game.boss!; game.god = true; game.talk = []; for (const e of W.ents) if (e.kind !== 'boss' && e.kind !== 'prop') e.remove = true;
    Object.assign(b, { hp: 0, dead: true, state: 'dead', x: 300 }); bossFell(b); game.talk = game.talk.filter((q) => q.key === 'd8.yield'); expect(yielding()).toBe(true);
    let shown = false; hooks.showResult = () => { shown = true; }; game.cleared = true; game.doorOpen = true; game.absorb = null;
    for (let t = 0; t < 1; t += STEP) { W.hero!.x = ROOM.w - 40; tick(STEP); } expect([shown, game.mode, yielding()]).toEqual([false, 'play', true]);
    for (let t = 0; t < 12 && !shown; t += STEP) { W.hero!.x = ROOM.w - 40; tick(STEP); } expect(shown).toBe(true); expect(yielding()).toBe(false); hooks.showResult = () => {};
  });
});

describe('someone left behind', () => {
  const visit = (): string | null => { leaveTown(); arriveTown(save); let k: string | null = null; for (let i = 0; i < 14 / STEP; i++) { stepTown(save, STEP); k ??= townView(save).talk?.key ?? null; } return k; };
  const N = STORY.talk.again.every;
  it('is spoken of again every few visits, in turn, until home; the others once', () => {
    fresh({ cleared: 4, lv: 20, branch: 'blood', finished: false }, { rescued: { hock: true, lyra: true, harold: true }, cage_broken: true });
    expect([visit(), visit(), visit()]).toEqual(['talk.brunoLeft', 'talk.tillyLeft', 'talk.cage']);
    const later = Array.from({ length: 2 * N + 1 }, visit), said = later.filter(Boolean); expect(said).toEqual(['talk.brunoLeft', 'talk.tillyLeft', ...said.slice(2)]); expect(later.indexOf('talk.tillyLeft') - later.indexOf('talk.brunoLeft')).toBe(N);
    save.flags.rescued.bruno = true; const rest = Array.from({ length: 2 * N }, visit).filter(Boolean); expect(new Set(rest)).toEqual(new Set(['talk.tillyLeft'])); save.flags.rescued.tilly = true; expect(Array.from({ length: 2 * N }, visit).filter(Boolean)).toEqual([]);
  });
  it('the count is in the save, and an old save has none', () => {
    expect(newSave().flags).not.toHaveProperty('visits'); fixFlags(); expect(save.flags).not.toHaveProperty('visits');
    save.flags.visits = 2; fixFlags(); expect(save.flags.visits).toBe(2); (save.flags as { visits: unknown }).visits = 'x'; fixFlags(); expect(save.flags).not.toHaveProperty('visits');
  });
});

describe('what the HUD says', () => {
  const wear = (want: (q: (typeof D.equipment)[number]) => boolean): void => D.equipment.forEach((q, id) => { if (want(q)) { save.bag.push({ id, lv: 0, fails: 0, new: false, lock: false }); save.worn[q.slot] = save.bag.length - 1; } });
  const first = (id: 'armor' | 'epic'): string => statusInfo({ id })!.lines[0].text;
  it('a set or 史诗 that does not work: whose it is, or the level it takes', () => {
    const own = D.equipment.find((q) => q.set === 'bloodOath')!; expect(own.branch).toBe('blood');
    fresh({ lv: 40, branch: 'saint' }); startDojo('title', true); save.branch = 'saint'; save.lv = 40; wear((q) => q.set === 'bloodOath'); expect(first('armor')).toBe('没有生效：血刃专属。');
    save.branch = 'blood'; expect(first('armor')).toContain('生效 5 件'); save.lv = own.lv - 1; expect(gearCells()[0].dim).toBe(true); expect(first('armor')).toBe(`没有生效：需要 Lv ${own.lv}。`);
    const ep = D.equipment.find((q) => q.fx === 'swordCase')!; save.lv = 50; wear((q) => q === ep); expect(first('epic')).toBe('没有生效：剑圣专属。'); save.branch = 'saint'; save.lv = ep.lv - 1; expect(first('epic')).toBe(`没有生效：需要 Lv ${ep.lv}。`);
  });
  it('过热: nothing about damage at no heat', () => {
    fresh({ cls: 'gunner', lv: 40, branch: 'cannon' }); startDojo('title', true); save.branch = 'cannon'; setHeat(0.3); expect(statusInfo({ id: 'heat' })!.lines[0].text).toBe('热量 0，满了是 100。'); setHeat(60); expect(statusInfo({ id: 'heat' })!.lines[0].text).toContain('伤害 +24%');
  });
  it('the reactions about one enemy are one number, with no ×; the count of other sources stays', () => {
    startDojo('title', true); W.nums = []; const m = W.ents[0]; for (const v of [10, 20, 30]) mergedFrom(REACT_NUM, () => addNum(m, v, 'dmg')); expect(W.nums.map((n) => [n.v, timesOf(n)])).toEqual([['60', 0]]);
    for (const v of [1, 2]) mergedFrom('剑域', () => addNum(m, v, 'dmg')); expect(timesOf(W.nums[1])).toBe(2);
  });
});

describe('the mouse over the HUD', () => {
  const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h }), over = (a: ReturnType<typeof box>, b: ReturnType<typeof box>): boolean => a.x + a.w > b.x + 1e-6 && b.x + b.w > a.x + 1e-6 && a.y + a.h > b.y + 1e-6 && b.y + b.h > a.y + 1e-6;
  it('the boxes reach out a little and never lie over each other', () => {
    const marks = [box(293, 80, 35, 21), box(325, 77, 44, 27), box(362, 79, 30, 24), box(300, 104, 90, 29), box(600, 80, 20, 20)], z = hotZones(marks);
    for (let i = 0; i < z.length; i++) { expect(z[i].w).toBeGreaterThan(20); expect(z[i].h).toBeGreaterThan(20); const m = marks[i]; expect(m.x + m.w / 2).toBeGreaterThan(z[i].x); expect(m.x + m.w / 2).toBeLessThan(z[i].x + z[i].w); for (let j = 0; j < i; j++) expect(over(z[i], z[j]), `${i} ${j}`).toBe(false); }
    expect(z[4]).toEqual(box(596, 76, 28, 28)); expect(marks[0]).toEqual(box(293, 80, 35, 21)); expect(hotZones([])).toEqual([]);
  });
  it('the one being read stays while the mouse rests; not drawn any more (an ending\'s picture), nothing takes its place', () => {
    const a = { id: 'chain', ...box(100, 80, 30, 20) }, b = { id: 'awake', ...box(140, 80, 30, 20) }, held = { st: { id: 'chain' }, r: box(100, 80, 30, 20) };
    expect(hotAt([a, b], null, 110, 90)).toBe(a); const moved = { ...a, x: 200 }, came = { ...b, x: 100 };
    expect(hotAt([came, moved], held, 110, 90)).toBe(moved); expect(hotAt([came, moved], held, 210, 90)).toBe(moved); expect(hotAt([came, moved], held, 150, 90)).toBeNull(); expect(hotAt([b], held, 150, 90)).toBe(b);
    expect(hotAt([came], held, 110, 90)).toBe('gone'); expect(hotAt([], held, 110, 90)).toBe('gone'); expect(hotAt([came], null, 110, 90)).toBe(came);
  });
  it('with a boss\'s bar up the info box starts under it', () => {
    const view = box(0, 0, 1280, 0), win = { w: 1280, h: 720 }; expect(tipPlace({ kind: 'fight', view, under: 43 }, 500, 300, win).y).toBe(43 + TIP_GAP); expect(tipPlace({ kind: 'fight', view }, 500, 300, win).y).toBe(TIP_GAP);
  });
});
