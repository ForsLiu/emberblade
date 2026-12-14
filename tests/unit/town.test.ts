// BACKLOG 27: the 落星镇 picture as data: who stands where, how many windows are lit, the guide line over 玛格 or 皮普.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA, dataIssues } from '../../src/logic/data';
import { W, save, newSave } from '../../src/logic/state';
import { setFlags } from '../../src/logic/flags';
import { guideKey, patrolX, townView } from '../../src/logic/town';
import { PEOPLE, PeopleSchema, STORY } from '../../src/logic/story';

/** The eight people lit in chapter one (SPEC M2, docs/ART.md 落星镇（M2 画法）). */
const EIGHT = ['hock', 'bruno', 'tilly', 'harold', 'grin', 'finn', 'lyra', 'toby'];

function fresh(): void { W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); }
const light = (ids: string[]): void => { setFlags({ rescued: Object.fromEntries(ids.map((id) => [id, true])) as Record<string, true> }); };
beforeEach(fresh);

describe('townView: people and window lights', () => {
  it('0 lit: only 玛格 and 皮普, the lowest tier (about 40% of windows)', () => {
    const v = townView(save);
    expect(v.people.map((p) => p.id)).toEqual(['mag', 'pip']);
    expect(v.lit).toBe(0); expect(v.tier).toBe(0); expect(v.windows).toBeCloseTo(0.4);
  });
  it('4 lit: the four stand in town, the middle tier (about 75%)', () => {
    light(EIGHT.slice(0, 4));
    const v = townView(save);
    expect(v.people).toHaveLength(6);
    expect(v.people.map((p) => p.id).sort()).toEqual(['bruno', 'harold', 'hock', 'mag', 'pip', 'tilly']);
    expect(v.lit).toBe(4); expect(v.tier).toBe(1); expect(v.windows).toBeCloseTo(0.75);
  });
  it('8 lit: all eight stand in town, still the middle tier (all lights need 9)', () => {
    light(EIGHT);
    const v = townView(save);
    expect(v.people).toHaveLength(10);
    expect(new Set(v.people.map((p) => p.id))).toEqual(new Set(['mag', 'pip', ...EIGHT]));
    expect(v.lit).toBe(8); expect(v.tier).toBe(1); expect(v.windows).toBeCloseTo(0.75);
  });
  it('3 lit is still the lowest tier, 9 lit (later chapters) lights every window', () => {
    light(EIGHT.slice(0, 3)); expect(townView(save).tier).toBe(0);
    // a ninth person in a later chapter: the tier comes from the count, people without a town spot are not drawn
    save.flags.rescued.buck = true;
    light(EIGHT);
    const v = townView(save);
    expect(v.lit).toBe(9); expect(v.tier).toBe(2); expect(v.windows).toBe(1);
    expect(v.people.some((p) => p.id === 'buck')).toBe(false);
  });
  it('everyone stands at their people.json town.x; only 老霍克 walks, inside his patrol', () => {
    light(EIGHT);
    for (const p of townView(save).people) {
      expect(p.x).toBe(PEOPLE[p.id].town!.x);
      expect(!!p.patrol).toBe(p.id === 'hock');
    }
    const hock = townView(save).people.find((p) => p.id === 'hock')!, [a, b] = W.D.town.patrol;
    const xs = Array.from({ length: 400 }, (_, i) => patrolX(hock, i * 0.25));
    for (const { x } of xs) { expect(x).toBeGreaterThanOrEqual(a); expect(x).toBeLessThanOrEqual(b); }
    // he really walks the whole way, turning at both ends
    expect(Math.min(...xs.map((p) => p.x))).toBeLessThan(a + 5); expect(Math.max(...xs.map((p) => p.x))).toBeGreaterThan(b - 5);
    expect(new Set(xs.map((p) => p.face))).toEqual(new Set([1, -1]));
    // others stand still
    const bruno = townView(save).people.find((p) => p.id === 'bruno')!;
    expect(patrolX(bruno, 37).x).toBe(bruno.x);
  });
  it('every person who can be lit in chapter one, and 玛格 and 皮普, has a spot in the picture', () => {
    for (const id of ['mag', 'pip', ...EIGHT]) { expect(PEOPLE[id].town, id).toBeTruthy(); expect(PEOPLE[id].town!.x).toBeGreaterThanOrEqual(0); expect(PEOPLE[id].town!.x).toBeLessThanOrEqual(480); }
  });
});

describe('townView: guide line (docs/STORY.md 落星镇指路)', () => {
  const cases: [string, () => void, string, string][] = [
    ['new game', () => {}, 'town.start', 'mag'],
    ['黑泥洼 cleared', () => { save.cleared = 1; }, 'town.d1', 'mag'],
    ['旧矿坑 cleared, 布鲁诺 lit', () => { save.cleared = 2; light(['hock', 'bruno']); }, 'town.d2', 'mag'],
    ['旧矿坑 cleared, 布鲁诺 not lit', () => { save.cleared = 2; light(['hock']); }, 'town.d2NoBruno', 'mag'],
    // M3 (BACKLOG 49): after 灰烬林 and before picking a master, 玛格 sends the hero to the 训练场; M3.6 (BACKLOG 89): only until the first visit
    ['灰烬林 cleared, no master yet', () => { save.cleared = 3; }, 'town.masters', 'mag'],
    ['灰烬林 cleared, been to the 训练场', () => { save.cleared = 3; save.flags.seen = ['m36.wait']; }, 'town.d3', 'mag'],
    // after 黄铜大厅 with no master: 拜师 is next, ahead of town.done (old saves too)
    ['old save: chapter over, no master yet, Lv 19', () => { save.cleared = 5; save.finished = true; save.lv = 19; }, 'town.lv', 'mag'],
    ['old save: chapter over, no master yet, Lv 20', () => { save.cleared = 5; save.finished = true; save.lv = 20; }, 'town.pick', 'mag'],
    ['灰烬林 cleared', () => { save.cleared = 3; save.branch = 'blood'; }, 'town.d3', 'mag'],
    ['发条矿场 cleared', () => { save.cleared = 4; save.branch = 'rune'; }, 'town.d4', 'pip'],
    // chapter over with a master: 王道关 next (BACKLOG 107 puts it in the data; town.done comes back once chapter 2 is beaten)
    ['chapter over', () => { save.cleared = 5; save.finished = true; save.branch = 'saint'; }, 'town.ch2', 'mag'],
  ];
  for (const [name, set, key, who] of cases) it(`${name}: ${key} over ${who}`, () => {
    set();
    const v = townView(save);
    expect(guideKey(save)).toBe(key);
    expect(v.guide.key).toBe(key); expect(v.guide.who).toBe(who);
    expect(v.guide.text).toBe(STORY.lines[key][1]);
    // the speaker is in the picture
    expect(v.people.some((p) => p.id === who)).toBe(true);
  });
});

describe('town data', () => {
  it('town.json is checked: tiers start at 0 people and go up', () => {
    const d = clone(DEFAULT_DATA) as unknown as { town: { tiers: [number, number][] } };
    d.town.tiers = [[4, 0.75], [0, 0.4]];
    expect(dataIssues(d).some((m) => m.startsWith('town.tiers'))).toBe(true);
    d.town.tiers = [[0, 1.5]];
    expect(dataIssues(d).some((m) => m.startsWith('town.tiers'))).toBe(true);
    expect(dataIssues(clone(DEFAULT_DATA))).toEqual([]);
  });
  it('people.json town spots are checked', () => {
    expect(PeopleSchema.safeParse({ mag: { name: '玛格', town: { x: '150' } } }).success).toBe(false);
    expect(PeopleSchema.safeParse({ mag: { name: '玛格', town: { x: 150 } } }).success).toBe(true);
  });
});
