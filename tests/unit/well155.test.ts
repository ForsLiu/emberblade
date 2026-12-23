// BACKLOG 155 (SPEC M5.5 4., 7., 验收“捞星和探底（单元）”的捞星几条, docs/STORY.md 结算（百星井）, 陨落和被夜雾吞没):
// 捞星's bag is apart from the backpack (EXP and gold at once); home through the lamp moves all of it into the backpack and
// the materials store; a fall, the 夜雾 and leaving from the pause menu lose only this run's bag (the worn gear and the
// backpack from before compared piece by piece); the 夜雾 counts down `fog(d)` in game time, not while paused, and at 0
// engulfs (not a fall: nothing forgotten, no fall counted; the show ≤ 2 s, maxLock ≤ 3 s, no sparks); materials only on
// 捞星 and by floor; a lost bag that held a 史诗 sets the well's 保底 back to 4 (also in the save written while it is out),
// so the next counted 星影 boss's first piece is a 史诗.
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks, writeSave } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { inp } from '../../src/logic/input';
import { setBot } from '../../src/logic/bot';
import { skipToWave, startWell, tick } from '../../src/logic/flow';
import { runStats } from '../../src/logic/stats';
import { rooms } from '../../src/logic/rooms';
import { dropLoot, pickup } from '../../src/logic/loot';
import { clearWorld } from '../../src/logic/title';
import { kill, makeMon } from '../../src/logic/combat';
import { lampFarLine, wellNow } from '../../src/logic/well';
import { digLine, wellPityDue, wellRecap, wellResultPity, wellStats } from '../../src/logic/wellEnd';
import { bagSize, digMats, engulfTime, fogFor, fogRise } from '../../src/logic/dig';
import { TXT } from '../../src/logic/text';
import type { Mon } from '../../src/logic/types';

const CH2 = JSON.parse(fs.readFileSync('tests/fixtures/ch2end.json', 'utf8')) as Record<string, unknown>;
const DT = 1 / 60, G = DEFAULT_DATA.well.gear, E = DEFAULT_DATA.equipment, F = DEFAULT_DATA.well.dig.fog;

function load(): void {
  W.D = clone(DEFAULT_DATA);
  for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
  Object.assign(save, newSave(), clone(CH2));
  fixSave();
  for (const k in inp.held) inp.held[k] = false;
}
let saved: string[] = [], overs = 0;
beforeEach(() => { saved = []; overs = 0; hooks.writeSave = () => { saved.push(JSON.stringify(save)); }; hooks.showResult = () => {}; hooks.showGameOver = () => { overs++; }; setBot(false); fixSeed(13); load(); });
afterEach(() => { hooks.writeSave = () => {}; hooks.showGameOver = () => {}; fixSeed(null); game.well = null; game.mode = 'title'; });

const steps = (n: number): void => { for (let i = 0; i < n; i++) tick(DT); };
const standAt = (x: number, y = W.hero!.y): void => { Object.assign(W.hero!, { x, y, z: 0, vx: 0, vy: 0, vz: 0, state: 'idle' }); };
const clearLast = (): void => { game.room = rooms().length - 1; game.wave = -1; skipToWave(99); };
/** Clears the floor's last room and walks into the 井口 until the next floor. */
function goDown(): void {
  const r = game.well!, d = r.d;
  clearLast(); standAt(G.shaftX); let n = 0; while (r.d === d && n < 120) { tick(DT); n++; }
  expect(r.d).toBe(d + 1);
}
/** Clears the floor and stands in the lamp's light until the result. */
function goHome(): void { clearLast(); standAt(G.lampX, G.lampY); steps(100); expect(game.mode).toBe('result'); } // a 史诗 picked up slows the game a moment
/** The hero falls now (the 陨落 panel after the fall's delay). */
function fall(): void { W.hero!.hp = 0; kill(W.hero!, 1); game.overT = 0; tick(DT); expect(game.mode).toBe('over'); }
/** A piece of equipment of `tier` lying at the hero's feet, picked up. */
function pick(tier: number, nth = 0): number {
  const id = E.map((q, i) => [q, i] as const).filter(([q]) => q.tier === tier && !q.branch)[nth][1];
  W.items.push({ isItem: true, k: 'eq', v: id, x: W.hero!.x, y: W.hero!.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 });
  pickup(W.items[W.items.length - 1]); return id;
}
/** The backpack, the worn gear and the materials, as compared piece by piece. */
const kept = (): string => JSON.stringify({ bag: save.bag, worn: save.worn, mats: save.mats });
/** A monster of the room (an elite when `elite`) killed by the hero now. */
function killOne(elite: boolean): Mon {
  const kinds = Object.entries(W.D.monsters).filter(([, m]) => !!(m as { elite?: unknown }).elite === elite).map(([k]) => k);
  const e = makeMon(kinds[0] as Mon['kind'], W.hero!.x + 40, W.hero!.y); W.ents.push(e);
  kill(e, 1); return e;
}
/** A run of `mode` on the first boss floor from `from` (short: the room is the boss's); its boss once out. */
function bossOn(mode: 'dig' | 'rogue' | 'abyss', from: number): { d: number; boss: Mon } {
  for (let d = from; d < from + 30; d++) {
    startWell(mode, 7, d, true);
    if (game.well!.floor.rooms[0].kind !== 'boss') continue;
    let n = 0; while (!W.ents.some((e) => e.kind === 'boss') && n < 300) { tick(DT); n++; }
    return { d, boss: W.ents.find((e) => e.kind === 'boss')! };
  }
  throw new Error('no boss floor');
}
function bossDrops(b: Mon): number[] { W.items = []; dropLoot(b); return W.items.filter((i) => i.k === 'eq').map((i) => i.v); }

describe('the 井灯 off the view (BACKLOG 160)', () => {
  it('捞星 says 带着东西回镇, 探底 回落星镇', () => {
    load(); startWell('dig', 5, 1, true); expect(lampFarLine(game.well!)).toBe('← 向左走，带着东西回镇');
    startWell('abyss', 5, 1, true); expect(lampFarLine(game.well!)).toBe('← 向左走，回落星镇');
  });
});

describe('the bag', () => {
  it('a piece picked up on 捞星 goes into the bag, not the backpack; gold and EXP are taken at once', () => {
    const bag0 = save.bag.length, gold0 = save.gold, exp0 = save.exp, lv0 = save.lv;
    startWell('dig', 3, 1, true);
    const id = pick(2);
    expect(game.well!.bag).toEqual([id]);
    expect(save.bag.length).toBe(bag0);
    expect(wellNow()!.bag).toMatchObject({ eq: [id], n: 1, gone: null });
    W.items.push({ isItem: true, k: 'gold', v: 37, x: W.hero!.x, y: W.hero!.y, z: 0, vx: 0, vy: 0, vz: 0, t: 1, w: 6 });
    pickup(W.items[W.items.length - 1]);
    expect(save.gold).toBe(gold0 + 37);
    killOne(false);
    expect(save.lv > lv0 || save.exp > exp0).toBe(true);
    // the saves written on the run never hold the bag
    writeSave();
    expect((JSON.parse(saved[saved.length - 1]).bag as { id: number }[]).length).toBe(bag0);
  });
  it('巡井 and 探底 have no bag: what is picked up goes into the backpack', () => {
    for (const m of ['rogue', 'abyss'] as const) {
      startWell(m, 3, 1, true);
      const n = save.bag.length, id = pick(1);
      expect(save.bag.length).toBe(n + 1); expect(save.bag[n].id).toBe(id);
      expect(wellNow()!.bag).toBeNull(); expect(wellNow()!.fog).toBeNull();
    }
  });
  it('home through the lamp: every piece into the backpack (new), the materials into the store; well.dig; 皮普\'s line', () => {
    const bag0 = save.bag.map((b) => ({ ...b })), mats0 = [...save.mats];
    startWell('dig', 3, 4, true);
    const a = pick(1), b = pick(3);
    killOne(true); // floor 4: an elite drops 1 星晶
    expect(game.well!.mats).toEqual([0, 0, 0, 1, 0]);
    expect(bagSize(game.well!)).toBe(3);
    goHome();
    expect(save.bag.slice(0, bag0.length)).toEqual(bag0);
    expect(save.bag.slice(bag0.length).map((e) => [e.id, e.lv, e.new])).toEqual(expect.arrayContaining([[a, 0, true], [b, 0, true]]));
    expect(save.mats).toEqual(mats0.map((n, g) => n + (g === 3 ? 1 : 0)));
    expect(save.well.dig).toBe(4);
    expect(game.well!.end).toBe('home');
    expect(digLine(game.well!)).toBe(`从第 4 层带出来${game.well!.bagOut}件东西。`);
    expect(wellRecap(runStats(), { name: '诺瓦', dungeon: '', boss: '' }, game.well!)).toContain(digLine(game.well!));
    expect(wellStats().map((r) => r.end)).toEqual(['home']);
    // the run's bag is settled once: leaving the result does not add it again
    const n = save.bag.length; clearWorld(); expect(save.bag.length).toBe(n);
  });
  it('well.dig keeps the deepest floor got out of', () => {
    save.well.dig = 6;
    startWell('dig', 3, 2, true); goDown(); goHome();
    expect(save.well.dig).toBe(6);
    startWell('dig', 3, 7, true); goHome();
    expect(save.well.dig).toBe(7);
  });
});

describe('losing the bag: only this run\'s, the worn gear and the backpack from before untouched', () => {
  const lose: Record<string, () => void> = {
    fall,
    fog: () => { game.well!.fog = 0; steps(Math.ceil(engulfTime() / DT) + 3); expect(game.mode).toBe('over'); },
    quit: () => { game.mode = 'pause'; clearWorld(); },
  };
  for (const [how, go] of Object.entries(lose)) {
    it(how, () => {
      const before = kept(), forgot = save.forgot.length;
      startWell('dig', 3, 4, true);
      pick(1); pick(2, 1); killOne(true);
      expect(bagSize(game.well!)).toBe(3);
      goDown(); pick(3);
      go();
      const r = game.well ?? null;
      expect(kept()).toBe(before);
      expect(JSON.parse(saved[saved.length - 1]).bag).toEqual(JSON.parse(before).bag);
      expect(save.forgot.length).toBe(forgot + (how === 'fall' ? 1 : 0)); // the 夜雾 is not a fall: nothing forgotten
      expect(runStats().falls).toBe(how === 'fall' ? 1 : 0);
      if (r) {
        expect(r.bagGone).toBe('lost');
        expect(digLine(r)).toBe('袋子丢在了第 5 层。');
        expect(wellRecap(runStats(), { name: '诺瓦', dungeon: '', boss: '' }, r).some((l) => l.startsWith('带回') || l === TXT.resultLines.noFall)).toBe(false); // BACKLOG 158: nor 一次也没陨落。
        expect(wellStats().map((x) => x.end)).toEqual(['down', how]);
      }
    });
  }
});

describe('the 夜雾', () => {
  it('fog(d) = max(70, 200 − 10 × (d − 1)), set on entering each floor', () => {
    expect([1, 2, 3, 4, 7, 10, 13, 14, 20, 40].map((d) => fogFor(d))).toEqual([200, 190, 180, 170, 140, 110, 80, 70, 70, 70]);
    startWell('dig', 3, 1, true);
    expect(game.well!.fog).toBe(200);
    goDown();
    expect(game.well!.fog).toBe(190);
    expect(wellNow()!.fog).toBe(190);
  });
  it('counts down in game time, not while paused or behind a panel, nor while the cage sinks', () => {
    startWell('dig', 3, 1, true);
    steps(60);
    expect(game.well!.fog).toBeCloseTo(199, 5);
    for (const m of ['pause', 'result', 'over'] as const) { game.mode = m; steps(120); expect(game.well!.fog).toBeCloseTo(199, 5); }
    game.mode = 'play';
    clearLast(); standAt(G.shaftX); tick(DT); const f = game.well!.fog;
    expect(game.well!.sink).toBeGreaterThan(0);
    steps(10); expect(game.well!.fog).toBe(f);
  });
  it('rises over its last `warn` seconds (0 before, half the screen at 0)', () => {
    startWell('dig', 3, 1, true);
    const r = game.well!;
    r.fog = F.warn + 5; expect(fogRise(r)).toBe(0);
    r.fog = F.warn / 2; expect(fogRise(r)).toBeCloseTo(0.5, 5);
    r.fog = 0; expect(fogRise(r)).toBe(1);
  });
  it('at 0 engulfed: the run ends (not a fall), the show ≤ 2 s with the controls locked (maxLock ≤ 3 s), no sparks, then the panel', () => {
    startWell('dig', 3, 1, true);
    const forgot = save.forgot.length;
    pick(2);
    game.well!.fog = 3;
    let n = 0; while (game.well!.engulf <= 0 && n < 600) { tick(DT); n++; }
    expect(n * DT).toBeGreaterThan(2.9); expect(n * DT).toBeLessThan(3.1); // 3 s of game time
    expect(game.well!.end).toBe('fog');
    expect(engulfTime()).toBeLessThanOrEqual(2);
    const sparks = (): number => W.parts.filter((p) => p.t === 'spark' || p.t === 'ember').length, s0 = sparks();
    let show = 0; while (game.mode === 'play' && show < 600) { tick(DT); show++; expect(sparks()).toBeLessThanOrEqual(s0); }
    expect(show * DT).toBeLessThanOrEqual(2 + 1e-6);
    expect(game.mode).toBe('over'); expect(overs).toBe(1);
    expect(W.hero!.dead).toBeFalsy();
    expect(runStats().maxLock).toBeLessThanOrEqual(3);
    expect(runStats().falls).toBe(0); expect(save.forgot.length).toBe(forgot);
    expect(game.well!.bagGone).toBe('lost');
  });
  it('waits while the hero stands in the lit lamp\'s light, runs on outside it, and at 0 still engulfs (BACKLOG 161b; before: engulfed under the lamp)', () => {
    startWell('dig', 3, 1, true);
    clearLast(); standAt(G.lampX, G.lampY);
    game.well!.fog = 0.5; steps(20); // 20 steps in the light: 1/3 of the way home
    expect(game.well!.fog).toBe(0.5); expect(game.well!.stand).toBeGreaterThan(0.3); expect(game.mode).toBe('play');
    standAt(G.lampX + G.lampR + 20, G.lampY); steps(6);
    expect(game.well!.fog).toBeCloseTo(0.4, 5); expect(game.well!.stand).toBe(0);
    steps(Math.ceil((0.4 + engulfTime()) / DT) + 3);
    expect(game.well!.end).toBe('fog'); expect(game.mode).toBe('over');
    // straight home from the light with half a second left
    startWell('dig', 3, 1, true); clearLast(); standAt(G.lampX, G.lampY); game.well!.fog = 0.5; steps(70);
    expect(game.well!.end).toBe('home');
  });
  it('an unlit lamp holds nothing: the 夜雾 runs before the room is cleared, wherever the hero stands', () => {
    startWell('dig', 3, 1, true); standAt(G.lampX, G.lampY); const f = game.well!.fog; steps(30);
    expect(game.well!.lit).toBe(false); expect(game.well!.fog).toBeLessThan(f - 0.4);
  });
  it('巡井 and 探底 have no 夜雾', () => {
    for (const m of ['rogue', 'abyss'] as const) { startWell(m, 3, 1, true); steps(60); expect(game.well!.fog).toBe(0); expect(game.well!.engulf).toBe(0); expect(game.well!.end).toBeNull(); }
  });
});

describe('materials', () => {
  it('dig.mats: an elite 1 星晶 from floor 4, a boss 2 星晶 and from floor 6 also 1 星砂, a small monster none', () => {
    expect(digMats(3, 'elite')).toEqual([0, 0, 0, 0, 0]);
    expect(digMats(4, 'elite')).toEqual([0, 0, 0, 1, 0]);
    expect(digMats(9, 'mob')).toEqual([0, 0, 0, 0, 0]);
    expect(digMats(3, 'boss')).toEqual([0, 0, 0, 2, 0]);
    expect(digMats(6, 'boss')).toEqual([0, 0, 0, 2, 1]);
  });
  it('only on 捞星, into the bag, by floor; stats().well counts them', () => {
    const m0 = [...save.mats];
    for (const m of ['rogue', 'abyss'] as const) { startWell(m, 3, 6, true); killOne(true); expect(save.mats).toEqual(m0); expect(wellStats()[0].mats).toBe(0); }
    startWell('dig', 3, 3, true); killOne(true); expect(game.well!.mats).toEqual([0, 0, 0, 0, 0]);
    startWell('dig', 3, 4, true); killOne(true); killOne(false); expect(game.well!.mats).toEqual([0, 0, 0, 1, 0]); expect(save.mats).toEqual(m0);
    expect(wellStats()[0].mats).toBe(1);
    const { boss } = bossOn('dig', 6); bossDrops(boss);
    expect(game.well!.mats).toEqual([0, 0, 0, 2, 1]);
  });
});

describe('the well\'s 史诗保底 and a lost bag', () => {
  it('a lost bag with a 史诗 sets pity.well back to 4: the next counted 星影 boss\'s first piece is a 史诗', () => {
    save.pity.well = 0;
    startWell('dig', 3, 4, true);
    pick(4);
    writeSave(); // the bag is out: the save already says what losing it would (closing the page loses the bag)
    expect(JSON.parse(saved[saved.length - 1]).pity.well).toBe(4);
    expect(save.pity.well).toBe(0);
    fall();
    expect(save.pity.well).toBe(4);
    expect(wellResultPity(game.well!, () => 'line')).toBe('line');
    const { boss } = bossOn('dig', 1);
    expect(wellPityDue(game.well!)).toBe(true);
    expect(E[bossDrops(boss)[0]].tier).toBe(4);
    expect(save.pity.well).toBe(0); // cleared by it
  });
  it('a lost bag without a 史诗 leaves the count; a 史诗 brought home keeps it cleared; the dungeons\' counts untouched', () => {
    save.pity = { normal: 1, adventure: 2, king: 3, well: 2 };
    startWell('dig', 3, 4, true); pick(3); fall();
    expect(save.pity).toEqual({ normal: 1, adventure: 2, king: 3, well: 2 });
    save.pity.well = 0;
    startWell('dig', 3, 4, true); pick(4); goHome();
    expect(save.pity).toEqual({ normal: 1, adventure: 2, king: 3, well: 0 });
    expect(JSON.parse(saved[saved.length - 1]).pity.well).toBe(0);
  });
});

describe('text', () => {
  it('the strings are docs/STORY.md\'s', () => {
    const story = fs.readFileSync('docs/STORY.md', 'utf8');
    for (const k of ['digFog', 'digBag', 'bagGet', 'bagMat', 'abyssFell', 'digOut', 'digLost', 'bagLeft', 'fogTitle', 'quitAsk', 'quitGo', 'quitStay'] as const) expect(story, k).toContain(TXT.well[k]);
    expect([TXT.well.digFog, TXT.well.digBag, TXT.well.fogTitle, TXT.well.bagLeft, TXT.well.quitAsk]).toEqual(['夜雾 {秒}', '袋子 {件数}', '夜雾漫上来了。', '袋子留在了井里。', '袋子会留在井里。真走？']);
  });
});
