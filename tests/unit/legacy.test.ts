// BACKLOG 97 (SPEC M3.6 11.): the old design is gone from data/. None of the dropped skills' names is in any string of any
// data file, no old key is left, and 大剑 / 弯刀 are no 剑圣 weapon (they stay in item names like 星铁大剑 and the 剑士 card line).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';

/** Skills and words the M3.6 design dropped (docs/CLASS.md 和旧设计的对照, SPEC M3.6 11.). The old line was 先去训练场。 (M4 brings 先去训练场拜师。 for 王道关). */
const GONE = ['狂吼', '血雾', '血誓', '缚灵锁', '瞬刃', '破甲刺', '剑雨', '回天斩', '剑灵附体', '先去训练场。', '{剑名}', '手里的剑决定'];
/** Keys the old design used: the per-skill sword, 剑圣's three swords, the 训练场 line, the sword lines of the skill info. */
/**
 * A new name that holds an old one (BACKLOG 128, like 剑气斩 in text.test, BACKLOG 85): the set 血誓部 is the faction's
 * name (docs/WORLD.md 势力表, 北境血誓部), not the old skill 血誓. Taken out of a string before looking; nothing else is.
 */
const KEEP = ['血誓部'];
const bare = (s: string): string => KEEP.reduce((a, k) => a.split(k).join(''), s);
const GONE_KEYS = ['blade', 'blades', 'trainFirst', 'bladeRule', 'bladeNow'];

const files = fs.readdirSync('data').filter((f) => f.endsWith('.json'));
const json = (f: string): unknown => JSON.parse(fs.readFileSync(`data/${f}`, 'utf8'));

/** Every string in `v` (keys too) with its path. */
function walk(v: unknown, path: string, out: { path: string; s: string; key: boolean }[]): void {
  if (typeof v === 'string') out.push({ path, s: v, key: false });
  else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}[${i}]`, out));
  else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) { out.push({ path: `${path}.${k}`, s: k, key: true }); walk(x, `${path}.${k}`, out); }
}
const all = files.flatMap((f) => { const out: { path: string; s: string; key: boolean }[] = []; walk(json(f), f, out); return out; });

describe('the old design is gone from data/ (BACKLOG 97)', () => {
  it('walks every data file', () => {
    expect(files.length).toBeGreaterThan(10);
    expect(all.some((x) => x.s === '拔刀术')).toBe(true); // the walk does reach the skill names
  });

  it('no dropped skill name or old line in any string', () => {
    const found = all.filter((x) => !x.key && GONE.some((g) => bare(x.s).includes(g))).map((x) => `${x.path}: ${x.s}`);
    expect(found).toEqual([]);
  });

  it('lets 血誓部 through and still finds 血誓 on its own (BACKLOG 128)', () => {
    expect(GONE.filter((g) => bare('血誓部的骨盔').includes(g))).toEqual([]);
    expect(GONE.filter((g) => bare('血誓的代价').includes(g))).toEqual(['血誓']);
    expect(GONE.filter((g) => bare('血誓部的血誓').includes(g))).toEqual(['血誓']);
  });

  it('no old key anywhere', () => {
    const found = all.filter((x) => x.key && GONE_KEYS.includes(x.s)).map((x) => x.path);
    expect(found).toEqual([]);
  });

  it('大剑 and 弯刀 are no 剑圣 weapon, skill or skill-info word (item names like 星铁大剑 keep theirs)', () => {
    for (const f of ['branches.json', 'skills.json', 'skillbar.json']) expect(JSON.stringify(json(f)), f).not.toMatch(/大剑|弯刀/);
    const { shield, ...tip } = (json('text.json') as { tip: { shield: { night: string[] } } }).tip, { night: _n, ...rest } = shield; // (the 夜罚者's own blade is one: BACKLOG 323, docs/STORY.md 化身)
    expect(JSON.stringify({ tip, rest })).not.toMatch(/大剑|弯刀/);
  });
});
