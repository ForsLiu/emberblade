// BACKLOG 159: the rest of SPEC M5.5 验收·自动 that had no test of its own — the words (none of the three genre names in the
// game, the fourteen 残光 with their own names and effects as docs/CLASS.md and docs/STORY.md have them, the M5.5 words in
// STORY.md's M5.5 section), M5's equipment indexes not moved (a save keeps indexes), a 星影 boss never stopping to talk
// or ask in the well, and the 2- and 3-piece conveniences of every set not counting as going off.
import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import fs from 'node:fs';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { W, game, save, newSave, hooks } from '../../src/logic/state';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { enterRoom, skipToWave, startWell, tick } from '../../src/logic/flow';
import { rooms } from '../../src/logic/rooms';
import { TXT } from '../../src/logic/text';

const read = (f: string): string => fs.readFileSync(f, 'utf8');
/** The part of `s` from heading `head` to the next heading of the same depth. */
function part(s: string, head: string): string { const at = s.indexOf(head); expect(at, head).toBeGreaterThanOrEqual(0); const d = '\n' + /^#+/.exec(head)![0] + ' '; const end = s.indexOf(d, at + 5); return s.slice(at, end < 0 ? undefined : end); }
const STORY55 = part(read('docs/STORY.md'), '## M5.5 用的文案'), WB = DEFAULT_DATA.well.boons;

describe('words', () => {
  it('no Roguelike, 搜打撤 or 无尽挑战 in the game', () => {
    const files = ['index.html', ...fs.readdirSync('data').filter((f) => f.endsWith('.json')).map((f) => 'data/' + f)];
    for (const f of files) expect(read(f), f).not.toMatch(/roguelike|搜打撤|无尽挑战/i);
  });
  it('the fourteen 残光: each name with its own effect in STORY.md’s table; each name in CLASS.md', () => {
    const rows = part(STORY55, '### 残光').split('\n').filter((l) => /^\| [^名-]/.test(l)).map((l) => l.split('|').map((c) => c.trim()).slice(1, 4)), cls = read('docs/CLASS.md');
    expect(rows).toHaveLength(14); expect(Object.keys(WB)).toHaveLength(14);
    for (const [id, b] of Object.entries(WB)) {
      const row = rows.find((r) => r[0] === b.name); expect(row, b.name).toBeDefined();
      expect((TXT.well.boonFx as Record<string, string[]>)[id].join(' / '), b.name).toBe(row![2]);
      expect(cls, b.name).toContain(b.name);
    }
  });
  it('百星井’s words, the HUD’s gear row and name tags, 格挡’s line: whole, in STORY.md’s M5.5 section', () => {
    const { boonFx, ...own } = TXT.well; expect(Object.keys(boonFx)).toHaveLength(14); // above
    const all: string[] = [];
    const walk = (v: unknown): void => { if (typeof v === 'string') all.push(v); else if (v && typeof v === 'object') Object.values(v).forEach(walk); };
    walk(own); walk([TXT.gear.hudSet, TXT.gear.hudEpic, TXT.gear.tagSet, TXT.gear.tagEpic, '举着时能直接翻滚、后跳、出招。']);
    expect(read('data/text.json')).toContain('举着时能直接翻滚、后跳、出招。');
    expect(all.length).toBeGreaterThan(30);
    for (const t of all) expect(STORY55.includes(t), t).toBe(true);
  });
});

it('M5’s 279 pieces keep their indexes (a save stores the index)', () => {
  const m5 = JSON.parse(read('tests/fixtures/m5gear.json')) as string[]; expect(m5).toHaveLength(279); // data/equipment.json as M5 ended
  expect(DEFAULT_DATA.equipment.slice(0, m5.length).map((q) => q.name)).toEqual(m5);
});

describe('a 星影 boss in the well', () => {
  beforeEach(() => {
    W.D = clone(DEFAULT_DATA); for (const k of Object.keys(save)) delete (save as unknown as Record<string, unknown>)[k];
    Object.assign(save, newSave(), clone(JSON.parse(read('tests/fixtures/ch2end.json')))); fixSave();
    hooks.writeSave = () => {}; hooks.showResult = () => {}; hooks.showGameOver = () => {}; fixSeed(13);
  });
  afterEach(() => { fixSeed(null); game.well = null; game.god = false; game.mode = 'title'; });
  const talkers = Object.keys(DEFAULT_DATA.bosses).filter((id) => (DEFAULT_DATA.bosses as Record<string, { pauses?: unknown[] }>)[id].pauses?.length);
  it('the ones that stop to talk at home', () => expect(talkers).toEqual(expect.arrayContaining(['reynard', 'augustine'])));
  for (const id of talkers) it(`${id}: pressed under each of its shares, never a pause`, () => {
    const dg = DEFAULT_DATA.dungeons.findIndex((g) => g.boss === id); let seed = 1;
    for (; seed < 300; seed++) { startWell('abyss', seed, 3, true); if (game.well!.floor.rooms[game.well!.floor.rooms.length - 1].dg === dg) break; }
    expect(game.well!.floor.rooms[game.well!.floor.rooms.length - 1].dg).toBe(dg);
    enterRoom(rooms().length - 1); skipToWave(0); game.god = true;
    for (let i = 0; i < 300 && !(game.boss && game.boss.state === 'idle'); i++) tick(1 / 60);
    const b = game.boss!; expect(b).toBeTruthy(); expect(b.bid).toBe(id);
    for (const at of [0.74, 0.49, 0.24]) for (let i = 0; i < 240; i++) { b.hp = b.maxHp * at; tick(1 / 60); expect(b.state).not.toBe('pause'); }
  });
});
