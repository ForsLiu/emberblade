// BACKLOG 200 (SPEC M8 “1.”): `npm run balance:same` compares the tables of the swordsman with the saved ones (v1.0.0's until 232).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script, no types
import { firstDiffs, tables } from '../../scripts/balance/sameRules.mjs';

const DIR = 'tests/fixtures/base-swordsman', FILES = ['dojo', 'dojoBoons', 'dojoGear', 'playthrough'];

describe('npm run balance:same', () => {
  it('takes the tables, not what vitest writes around them', () => {
    const out = '\n> npm\n\n\x1b[1m RUN \x1b[22m v5.1.2 /x\n\n| a | 1 |  \n\n| b | 2 |\n ❯ scripts/x.sim.ts (1 test | 1 failed) 71652ms\n| c | 3 |\n   Duration  3s\n';
    expect(tables(out)).toEqual(['| a | 1 |', '| b | 2 |']);
    expect(tables('npm error\n')).toEqual([]);
  });

  it('says which line differs, also one too many or too few', () => {
    expect(firstDiffs(['| a | 1 |', '| b | 2 |'], ['| a | 1 |', '| b | 2 |'])).toEqual([]);
    expect(firstDiffs(['| a | 1 |', '| b | 2 |'], ['| a | 1 |', '| b | 3 |'])).toEqual([{ line: 2, was: '| b | 2 |', now: '| b | 3 |' }]);
    expect(firstDiffs(['| a |'], ['| a |', '| b |'])).toHaveLength(1);
    expect(firstDiffs(['| a |', '| b |'], ['| a |'])).toHaveLength(1);
  });

  it('a cell that was NaN may hold anything, the others of its line may not', () => {
    expect(firstDiffs(['| 你的影子 | 203 | NaN / NaN% |'], ['| 你的影子 | 203 | 1200 / 16.9% |'])).toEqual([]);
    expect(firstDiffs(['| 你的影子 | 203 | NaN / NaN% |'], ['| 你的影子 | 204 | 1200 / 16.9% |'])).toHaveLength(1);
  });

  it('has the saved tables: all three schools, NaN in one line only', () => {
    expect(fs.readdirSync(DIR).sort()).toEqual(FILES.map((f) => `${f}.txt`));
    const text = Object.fromEntries(FILES.map((f) => [f, fs.readFileSync(`${DIR}/${f}.txt`, 'utf8')]));
    for (const f of FILES) for (const b of ['血刃', '灵阵师', '剑圣']) expect(text[f], `${f} ${b}`).toContain(b);
    expect(Object.values(text).join('\n').split('\n').filter((l) => l.includes('NaN')).map((l) => l.split('|')[1]!.trim())).toEqual(['你的影子']);
  });
});
