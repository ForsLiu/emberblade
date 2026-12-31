// BACKLOG 149 (SPEC M5.5 4., docs/STORY.md 结算（百星井）, 陨落和被夜雾吞没): a well run's end — 皮普's lines picked
// from what really happened (巡井 all five floors / the floor it fell on), the 史诗保底 line only on a run that could
// drop a 史诗 and dropped none; a fall ends the run, forgets a thing, counts, and keeps what was picked up; each floor
// entered saves (what was picked up before is in the saved bag); `pity.well` read and written, an M5 save reads 0; the
// well's own 保底 (the counted boss after 4 without gives a 史诗 first, not when one already dropped, cleared by any,
// bosses that cannot drop one do not count, the three difficulties untouched); `stats().well` one row per floor.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks, type Save } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { setBot } from '../../src/logic/bot';
import { skipToWave, startWell, tick } from '../../src/logic/flow';
import { runStats } from '../../src/logic/stats';
import { rooms } from '../../src/logic/rooms';
import { dropLoot, pickup } from '../../src/logic/loot';
import { clearWorld } from '../../src/logic/title';
import { floorCleared, wellPityLeft, wellPityLine } from '../../src/logic/well';
import { epicBoss, wellPityDue, wellRecap, wellResultPity, wellStats } from '../../src/logic/wellEnd';
import { wellEpicCan } from '../../src/logic/wellGen';
import type { Mon } from '../../src/logic/types';
import { kill } from '../../src/logic/combat';

const CH1 = JSON.parse(fs.readFileSync('tests/fixtures/ch1end.json', 'utf8')) as Record<string, unknown>;
const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const DT = 1 / 60, G = DEFAULT_DATA.well.gear, E = DEFAULT_DATA.equipment;

function load(fix: Record<string, unknown>): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(fix));
  fixSave();
  for (const k in inp.held) inp.held[k] = false;
}
/** Every save written (as JSON), as a page reload would read it back. */
let saved: string[] = [];
beforeEach(() => { saved = []; hooks.writeSave = () => { saved.push(JSON.stringify(save)); }; hooks.showResult = () => {}; hooks.showGameOver = () => {}; setBot(false); fixSeed(13); });
afterEach(() => { hooks.writeSave = () => {}; hooks.showGameOver = () => {}; fixSeed(null); game.well = null; game.mode = 'title'; });

const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(DT); };
const standAt = (x: number, y = W.hero!.y): void => { Object.assign(W.hero!, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle' }); };
const place = { name: '诺瓦', dungeon: '', boss: '' };
/** Clears the floor's last room and walks into the 井口 until the next floor. */
function goDown(): void {
  const r = game.well!, d = r.d;
  game.room = rooms().length - 1; game.wave = -1; skipToWave(99);
  standAt(G.shaftX); let n = 0; while (r.d === d && n < 120) { tick(DT); n++; }
  expect(r.d).toBe(d + 1);
}
/** The hero falls now (the 陨落 panel after the fall's delay). */
function fall(): void { W.hero!.hp = 0; kill(W.hero!, 1); game.overT = 0; tick(DT); expect(game.mode).toBe('over'); }
/** A piece of equipment of `tier` dropped and picked up (into the bag). */
function pick(tier: number): number {
  const id = E.findIndex((q) => q.tier === tier);
  W.items.push({ isItem: true, k: 'eq', v: id, x: W.hero!.x, y: W.hero!.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 });
  pickup(W.items[W.items.length - 1]); return id;
}
/** A run on floor `d` of `mode` whose (short) room is the 星影 boss's; its boss once it is out. */
function bossFloor(mode: 'rogue' | 'abyss', from = 1): { d: number; boss: Mon } {
  for (let d = from; d < from + 30; d++) {
    startWell(mode, 7, d, true);
    if (game.well!.floor.rooms[0].kind !== 'boss') continue;
    let n = 0; while (!W.ents.some((e) => e.kind === 'boss') && n < 300) { tick(DT); n++; }
    return { d, boss: W.ents.find((e) => e.kind === 'boss')! };
  }
  throw new Error('no boss floor');
}
/** The boss's drops now (equipment ids). */
function bossDrops(b: Mon): number[] { W.items = []; dropLoot(b); return W.items.filter((i) => i.k === 'eq').map((i) => i.v); }
const epicsIn = (ids: number[]): number => ids.filter((id) => E[id].tier === 4).length;

describe('皮普\'s lines for a well run', () => {
  it('巡井 home from the fifth floor\'s lamp: the well\'s first sentence and 巡完了五层。', () => {
    load(CH1);
    startWell('rogue', 5, 4, true); goDown();
    game.room = rooms().length - 1; game.wave = -1; skipToWave(99);
    standAt(G.lampX, G.lampY); steps(70);
    expect(game.mode).toBe('result');
    const r = game.well!; expect(r.end).toBe('home');
    const lines = wellRecap(runStats(), place, r);
    expect(lines[0]).toMatch(/^诺瓦下了百星井（巡井），.+后归来。$/);
    expect(lines[1]).toBe('巡完了五层。');
    expect(lines.length).toBeLessThanOrEqual(5);
    expect(lines.join('')).not.toMatch(/点亮|进入/);
  });

  it('巡井 that fell on floor 3: 巡到第 3 层。, and 陨落 in the lines', () => {
    load(CH1);
    startWell('rogue', 5, 2, true); goDown(); fall();
    const r = game.well!; expect(r.end).toBe('fall');
    const lines = wellRecap(runStats(), place, r);
    expect(lines[1]).toBe('巡到第 3 层。');
    expect(lines.some((l) => l.startsWith('陨落1次'))).toBe(true);
  });

  it('探底: 下到了第 n 层。, and 比上回深了 n 层。 only on top of an earlier record', () => {
    load(CH2);
    startWell('abyss', 5, 3, true); goDown();
    expect(wellRecap(runStats(), place, game.well!)[1]).toBe('下到了第 4 层。'); // the first time down: no record to beat
    startWell('abyss', 5, 6, true); floorCleared(game.well!); // BACKLOG 156: the record counts cleared floors only (4 was entered, 3 cleared)
    expect(wellRecap(runStats(), place, game.well!)[1]).toBe('比上回深了 3 层。');
    startWell('abyss', 5, 2, true);
    expect(wellRecap(runStats(), place, game.well!)[1]).toBe('下到了第 2 层。');
  });

  it('the 保底 line only when a counted boss fell and no 史诗 dropped', () => {
    load(CH2);
    const { boss } = bossFloor('abyss');
    const r = game.well!; expect(epicBoss(r)).toBe(true);
    expect(wellResultPity(r, () => wellPityLine())).toBe(''); // no counted boss yet
    W.D.drops.equip[r.floor.level.drops as 'king'].boss.grades = [1, 0, 0, 0, 0];
    bossDrops(boss);
    expect(wellResultPity(r, () => wellPityLine())).toBe('史诗保底：还差 3 趟');
    W.D.drops.equip[r.floor.level.drops as 'king'].boss.grades = [0, 0, 0, 0, 1];
    bossDrops(boss);
    expect(runStats().epics.drops).toBeGreaterThan(0);
    expect(wellResultPity(r, () => wellPityLine())).toBe('');
  });
});

describe('a fall in the well', () => {
  it('ends the run: a thing forgotten, the fall counted, what was picked up still in the bag and saved', () => {
    load(CH1);
    startWell('rogue', 5, 1, true);
    const id = pick(1), forgot = save.forgot.length;
    fall();
    expect(save.forgot.length).toBe(forgot + 1);
    expect(runStats().falls).toBe(1);
    expect(save.bag.some((b) => b.id === id)).toBe(true);
    expect((JSON.parse(saved[saved.length - 1]) as Save).bag.some((b) => b.id === id)).toBe(true);
    expect(wellStats().map((x) => x.end)).toEqual(['fall']);
  });
});

describe('saving each floor', () => {
  it('starting a run and every floor entered save; reading back, what was picked up before is there', () => {
    load(CH1);
    startWell('rogue', 5, 1, true);
    expect(saved.length).toBe(1);
    expect((JSON.parse(saved[0]) as Save).well.runs).toBe(1);
    const id = pick(2), n0 = saved.length;
    goDown(); // the floor entered saves (rooms cleared may save too)
    expect(saved.length).toBeGreaterThan(n0);
    const back = JSON.parse(saved[saved.length - 1]) as Save;
    load(back as unknown as Record<string, unknown>);
    expect(save.bag.some((b) => b.id === id)).toBe(true);
    expect(save.well.runs).toBe(1);
  });

  it('`pity.well` is saved and read back; an M5 save reads 0; bad values 0', () => {
    load(CH2); save.pity.well = 3;
    const back = JSON.parse(JSON.stringify(save)) as Record<string, unknown>;
    load(back); expect(save.pity.well).toBe(3);
    const m5 = clone(CH2); (m5 as { pity?: unknown }).pity = { normal: 1, adventure: 2, king: 3 };
    load(m5); expect(save.pity).toEqual({ normal: 1, adventure: 2, king: 3, well: 0 });
    load({ ...clone(CH2), pity: { normal: 0, adventure: 0, king: 0, well: -2 } }); expect(save.pity.well).toBe(0);
  });
});

describe('the well\'s 史诗保底', () => {
  /** Boss tables with no 史诗 anywhere (only the 保底 gives one). */
  const noEpics = (): void => { for (const t of Object.values(W.D.drops.equip)) for (const w of ['mob', 'elite', 'boss'] as const) { const g = t[w].grades; t[w].grades = [g[0] + g[4], g[1], g[2], g[3], 0]; } };

  it('a counted boss with no 史诗 adds one; at 4 the next one\'s first piece is a 史诗 and the count clears', () => {
    load(CH2); noEpics();
    const { boss } = bossFloor('abyss'); const r = game.well!;
    const got: number[] = [];
    for (let i = 0; i < 10; i++) { got.push(epicsIn(bossDrops(boss))); }
    expect(got).toEqual([0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    expect(save.pity.well).toBe(0);
    expect(r.epicBosses).toBe(10);
    expect(runStats().epics.pity).toBe(2);
    // the first piece is the 史诗, from the floor's item levels and this hero's branch
    save.pity.well = 4; const ids = bossDrops(boss);
    const q = E[ids[0]]; expect(q.tier).toBe(4);
    expect(q.lv).toBeLessThanOrEqual(Math.max(...r.floor.level.tiers));
    expect(q.branch === undefined || q.branch === save.branch).toBe(true);
  });

  it('a 史诗 already dropped since the last counted boss: no forcing, and the count clears', () => {
    load(CH2); noEpics();
    const { boss } = bossFloor('abyss'); const r = game.well!;
    save.pity.well = 4; r.epicSince = 1; // a monster dropped one on the way
    expect(wellPityDue(r)).toBe(false);
    expect(epicsIn(bossDrops(boss))).toBe(0);
    expect(save.pity.well).toBe(0);
  });

  it('a boss that cannot drop a 史诗 for this hero does not count; the three difficulties are untouched', () => {
    load(CH2); noEpics();
    const { boss } = bossFloor('abyss'); const r = game.well!;
    const before = { normal: save.pity.normal, adventure: save.pity.adventure, king: save.pity.king };
    W.D.equipment = W.D.equipment.filter((q) => q.tier !== 4); // no 史诗 at all: no boss can count
    expect(wellEpicCan(r.floor.level, W.D.equipment, save.branch)).toBe(false);
    save.pity.well = 2; bossDrops(boss); bossDrops(boss);
    expect(save.pity.well).toBe(2); expect(r.epicBosses).toBe(0);
    W.D.equipment = clone(DEFAULT_DATA.equipment);
    bossDrops(boss); expect(save.pity.well).toBe(3);
    expect({ normal: save.pity.normal, adventure: save.pity.adventure, king: save.pity.king }).toEqual(before);
  });

  it('the panel\'s line counts the well\'s own', () => {
    load(CH2);
    expect(wellPityLeft()).toBe(4); expect(wellPityLine()).toBe('史诗保底：还差 4 趟');
    save.pity.well = 3; expect(wellPityLine()).toBe('史诗保底：还差 1 趟');
    save.pity.well = 4; expect(wellPityLine()).toBe('史诗保底：下一趟必出');
    save.pity.king = 9; save.pity.well = 0; expect(wellPityLine()).toBe('史诗保底：还差 4 趟');
  });
});

describe('stats().well', () => {
  it('one row per floor: time, kills, HP taken, drops by grade, 史诗, how it ended', () => {
    load(CH1); setBot(true);
    startWell('rogue', 5, 1, true);
    let n = 0; while (!game.cleared && n < 60 * 120) { tick(DT); n++; }
    expect(game.cleared).toBe(true);
    // a monster's drop on this floor is counted on its row by grade
    const mob = W.ents.find((e) => e.kind !== 'boss' && e.kind !== 'prop'); // not a 残光 shard (BACKLOG 152: floor 1 offers three once cleared)
    const t = W.D.drops.equip[game.well!.floor.level.drops as 'normal'].mob; t.chance = 1; t.grades = [0, 0, 1, 0, 0];
    const before = wellStats()[0].drops['稀有'] ?? 0;
    if (mob) dropLoot(mob); else dropLoot({ ...W.hero!, kind: 'skeleton' } as unknown as Mon);
    expect(wellStats()[0].drops['稀有']).toBe(before + 1);
    goDown();
    const rows = wellStats();
    expect(rows.map((x) => [x.d, x.end])).toEqual([[1, 'down'], [2, null]]);
    expect(rows[0].kills).toBeGreaterThan(0); expect(rows[0].time).toBeGreaterThan(0);
    expect(rows[0].hurt).toBeGreaterThanOrEqual(0); expect(rows[0].mats).toBe(0);
    setBot(false);
    clearWorld(); // 回落星镇 from the pause menu
    expect(wellStats().map((x) => x.end)).toEqual(['down', 'quit']);
    // a new run starts its own rows
    startWell('rogue', 5, 1, true); expect(wellStats().map((x) => x.d)).toEqual([1]);
  });
});

// BACKLOG 159 (SPEC M5.5 验收“拼层”): the bosses that stop to talk on a first clear never do in the well, even on a save that has
// not cleared their own dungeon's last word; no story props stand in their room
describe('a talking boss in the well', () => {
  const TALK = Object.entries(DEFAULT_DATA.bosses).filter(([, b]) => b.pauses?.length).map(([id]) => id);
  for (const id of TALK) it(`${DEFAULT_DATA.bosses[id].name}: under every pause's HP share it goes on fighting, no line, no prop`, () => {
    load(CH2);
    let boss: Mon | undefined;
    for (let seed = 1; seed <= 300 && !boss; seed++) {
      startWell('abyss', seed, 3, true);
      if (game.well!.floor.rooms[0].boss?.id !== id) continue;
      for (let n = 0; n < 300 && !boss; n++) { tick(DT); boss = W.ents.find((e) => e.kind === 'boss'); }
    }
    expect(boss, 'a floor with this boss').toBeDefined();
    save.cleared = 0; // the switch for a first clear alone must not bring them back
    game.talk = []; game.god = true; save.flags.seen.push('boss.eyed'); // (he stands there all the while: what he says himself of being marked is no line of the boss's, BACKLOG 312)
    const states = new Set<string>();
    for (const p of DEFAULT_DATA.bosses[id].pauses!) {
      boss!.hp = boss!.maxHp * p.at - 1;
      for (let i = 0; i < 180; i++) { tick(DT); states.add(boss!.state); expect(game.talk.map((t) => t.key)).toEqual([]); }
    }
    game.god = false;
    expect(states.has('pause')).toBe(false); expect(states.size).toBeGreaterThan(1);
    expect(W.ents.some((e) => e.kind === 'prop')).toBe(false);
  });
  it('there are such bosses', () => { expect(TALK.length).toBeGreaterThanOrEqual(2); });
});
