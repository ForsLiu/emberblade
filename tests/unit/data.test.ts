import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { checkData, clone, dataIssues, DEFAULT_DATA, merge, type GameData } from '../../src/logic/data';

/** Applies an edit the way the in-game data editor does: merged over the defaults. */
const edited = (patch: unknown) => merge(clone(DEFAULT_DATA), patch) as GameData;

describe('shipped data (data/*.json)', () => {
  it('passes validation', () => {
    // Fails with the Chinese messages if someone breaks a file, e.g. a misspelt monster in data/dungeons.json
    expect(dataIssues(DEFAULT_DATA)).toEqual([]);
    expect(checkData(DEFAULT_DATA)).toBe('');
  });

  it('no name twice in one block: JSON would quietly keep only the last (BACKLOG 252)', () => {
    for (const f of fs.readdirSync('data').filter((q) => q.endsWith('.json'))) {
      const text = fs.readFileSync(`data/${f}`, 'utf8'), open: Set<string>[] = [];
      for (const m of text.matchAll(/"((?:[^"\\]|\\.)*)"(\s*:)?|[{}]/g)) { if (m[0] === '{') open.push(new Set()); else if (m[0] === '}') open.pop(); else if (m[2]) { const at = open.at(-1)!; expect(at.has(m[1]), `${f}: ${m[1]}`).toBe(false); at.add(m[1]); } }
    }
  });

  it('every data file is part of the game data (or a text file), and every top-level key has its file', () => {
    // data/text.json holds the player-facing sentences, story.json and people.json the bubble lines and speakers (BACKLOG 25);
    // they are not editable game data (tests/unit/text.test.ts, story.test.ts); classes.json is the class panel's names
    // and lines (BACKLOG 43, tests/unit/classes.test.ts); endings.json is 终幕's (BACKLOG 166, tests/sim/tide166.test.ts)
    const TEXT_FILES = ['text.json', 'story.json', 'people.json', 'classes.json', 'endings.json'];
    const files = fs.readdirSync('data').filter((f) => f.endsWith('.json') && !TEXT_FILES.includes(f)).sort();
    expect(files).toEqual(Object.keys(DEFAULT_DATA).map((k) => k + '.json').sort());
    for (const f of files) expect(JSON.parse(fs.readFileSync('data/' + f, 'utf8'))).toEqual(DEFAULT_DATA[f.slice(0, -5) as keyof GameData]);
  });
});

describe('checkData / dataIssues', () => {
  it('rejects a misspelt monster in a wave of the shipped data and names it', () => {
    const d = clone(DEFAULT_DATA);
    d.dungeons[2].rooms[1][1][1][0] = 'slimee';
    expect(dataIssues(d)).toEqual(['dungeons[2].rooms[1][1][1] 里的怪物 "slimee" 不存在（可用：slime、skeleton、imp、bandit、gunner、wolf、clock、golem、bat、gargoyle、guard、construct、echo、inquisitor、wraith、beetle、inkshade、boss）']);
  });

  it('rejects an unknown monster from the editor and names it', () => {
    const m = checkData(edited({ dungeons: [{ name: '黑泥洼', rooms: [[[['dragon', 2]]]] }] }));
    expect(m).toContain('dungeons[0].rooms[0][0][0] 里的怪物 "dragon" 不存在');
  });

  it('rejects non-object input without throwing (QUESTIONS Q1)', () => {
    for (const bad of [null, [], 3, 'text', true]) {
      expect(() => checkData(bad)).not.toThrow();
      expect(checkData(bad)).toBe('数据 应该是对象 { }，现在是 ' + JSON.stringify(bad));
    }
    // The editor merges over the defaults first; non-objects replace the whole data
    expect(checkData(merge(clone(DEFAULT_DATA), null))).toContain('应该是对象');
    expect(checkData(merge(clone(DEFAULT_DATA), [1]))).toContain('应该是对象');
  });

  it('rejects broken rooms and waves', () => {
    const room = (rooms: unknown) => checkData(edited({ dungeons: [{ name: '黑泥洼', boss: 'hawk', lv: 1, firstExp: 0, rooms }] }));
    expect(checkData(edited({ dungeons: [{ name: '黑泥洼', boss: 'hawk', lv: 1, firstExp: 0 }] }))).toBe('dungeons[0].rooms 没有填，应该是数组 [ ]');
    expect(checkData(edited({ dungeons: [{ name: '黑泥洼', lv: 1, firstExp: 0, rooms: [[[['slime', 1]]]] }] }))).toBe('dungeons[0].boss 没有填，应该是文字');
    expect(room([])).toBe('dungeons[0].rooms 至少要有 1 项');
    // a room may have no waves (审判庭地牢's 礼拜堂, BACKLOG 111), but not the last (boss) room
    expect(room([[]])).toBe('dungeons[0].rooms 的最后一间（首领房）要有波次');
    expect(room([[], [[['slime', 1]]]])).toBe('');
    expect(room([[[]]])).toBe('dungeons[0].rooms[0][0] 至少要有 1 项');
    expect(room([5])).toBe('dungeons[0].rooms[0] 应该是数组 [ ]，现在是 5');
    expect(room([[[['slime', 'two']]]])).toBe('dungeons[0].rooms[0][0][0][1] 应该是数字，现在是 "two"');
    expect(room([[[['slime', 1.5]]]])).toBe('dungeons[0].rooms[0][0][0][1] 应该是整数，现在是 1.5');
    expect(room([[[['slime']]]])).toBe('dungeons[0].rooms[0][0][0] 至少要有 2 项');
  });

  it('every shipped dungeon has 3 rooms, and only the last one has the boss (SPEC M1); 审判庭地牢 has 4, the third with no waves (SPEC M4 7.)', () => {
    for (const d of DEFAULT_DATA.dungeons) {
      const four = d.name === '审判庭地牢';
      expect(d.rooms.length).toBe(four ? 4 : 3);
      const boss = d.rooms.map((r) => r.some((w) => w.some(([k]) => k === 'boss')));
      expect(boss).toEqual(four ? [false, false, false, true] : [false, false, true]);
      expect(d.rooms.map((r) => r.length === 0)).toEqual(four ? [false, false, true, false] : [false, false, false]);
    }
  });

  it('rejects wrong types and missing fields with their path', () => {
    expect(checkData(edited({ hero: { walk: 'lots' } }))).toBe('hero.walk 应该是数字，现在是 "lots"');
    expect(checkData(edited({ hero: 5 }))).toBe('hero 应该是对象 { }，现在是 5');
    const d = clone(DEFAULT_DATA) as unknown as { skills: Record<string, Record<string, unknown>> };
    delete d.skills.spin.cd;
    expect(checkData(d)).toBe('skills.spin.cd 没有填，应该是数字');
    expect(checkData(edited({ monsters: { imp: { atk: null } } }))).toBe('monsters.imp.atk 应该是数字，现在是 null');
    expect(checkData(edited({ moves: { atk1: { hits: [{ t: 0.1, box: [1, 2, 3] }] } } }))).toBe('moves.atk1.hits[0].box 至少要有 5 项');
    expect(checkData(edited({ equipment: [] }))).toBe('equipment 至少要有 1 项');
    expect(checkData(edited({ enhance: { rates: [] } }))).toBe('enhance.rates 至少要有 1 项');
    expect(checkData(edited({ drops: { equip: { normal: { mob: { chance: 2 } } } } }))).toBe('drops.equip.normal.mob.chance 不能大于 1');
  });

  it('reports several problems at once and keeps the editor message short', () => {
    const all = dataIssues({});
    expect(all).toHaveLength(27); // one per data file (pad.json added in BACKLOG 175, keys.json added in BACKLOG 174, music.json added in BACKLOG 173, sfx.json added in BACKLOG 172, well.json added in BACKLOG 147, sets.json and epics.json added in BACKLOG 128, difficulty.json added in BACKLOG 127, view.json added in BACKLOG 125, skillbar.json and circles.json added in BACKLOG 83, growth.json added in BACKLOG 61, status.json added in BACKLOG 45, branches.json added in BACKLOG 44, dojo.json added in BACKLOG 41, town.json added by BACKLOG 27)
    expect(all[0]).toBe('hero 没有填，应该是对象 { }');
    expect(checkData({})).toBe(all.slice(0, 3).join('；') + '；还有 24 处问题');
  });

  it('allows extra keys and keeps them in the data', () => {
    const d = edited({ hero: { note: '备注' } });
    expect(checkData(d)).toBe('');
    expect((d.hero as unknown as { note: string }).note).toBe('备注');
  });
});

describe('merge', () => {
  it('overrides nested fields and keeps their siblings', () => {
    const d = edited({ hero: { walk: 4321 }, skills: { rise: { cd: 1 } } });
    expect(d.hero.walk).toBe(4321);
    expect(d.hero.run).toBe(DEFAULT_DATA.hero.run);
    expect(d.skills.rise.cd).toBe(1);
    expect(d.skills.rise.hits).toEqual(DEFAULT_DATA.skills.rise.hits);
  });

  it('replaces arrays as a whole', () => {
    expect(edited({ enhance: { rates: [0.5] } }).enhance.rates).toEqual([0.5]);
  });

  it('keeps the base for undefined and replaces it with non-objects', () => {
    expect(merge({ a: 1 }, undefined)).toEqual({ a: 1 });
    expect(merge({ a: 1 }, 5)).toBe(5);
    expect(merge(3, { a: 1 })).toEqual({ a: 1 });
  });

  it('clone is a deep copy', () => {
    const c = clone(DEFAULT_DATA);
    c.moves.atk1.hits![0].box[1] = 999;
    expect(DEFAULT_DATA.moves.atk1.hits![0].box[1]).toBe(44);
  });
});
