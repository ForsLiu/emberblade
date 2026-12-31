// BACKLOG 200, 243, 278, 311 (SPEC M8, M9, M10, M11 “1.”): `npm run balance:same` compares the tables of the swordsman, the gunner, the mage and the assassin with the saved ones (the swordsman's v1.0.0's until 232, the gunner's v1.1.0's, the mage's v1.2.0's, the assassin's v1.3.0's).
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
// @ts-expect-error a plain script, no types
import { SAME, firstDiffs, sameArgs, tables } from '../../scripts/balance/sameRules.mjs';

const FILES = ['dojo', 'dojoBoons', 'dojoGear', 'playthrough'];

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

  it('has the saved tables: all three schools, no NaN (你的影子\'s line had it until BACKLOG 244)', () => {
    const DIR = 'tests/fixtures/base-swordsman';
    expect(fs.readdirSync(DIR).sort()).toEqual(FILES.map((f) => `${f}.txt`));
    const text = Object.fromEntries(FILES.map((f) => [f, fs.readFileSync(`${DIR}/${f}.txt`, 'utf8')]));
    for (const f of FILES) for (const b of ['血刃', '灵阵师', '剑圣']) expect(text[f], `${f} ${b}`).toContain(b);
    expect(Object.values(text).join('\n')).not.toContain('NaN');
  });

  it.each([['gunner', ['重炮手', '发条师', '双枪客']], ['mage', ['元素师', '召唤师', '奇术师']], ['assassin', ['影舞者', '毒牙', '猎人']]])('has the %s\'s: the same four, all three schools, no NaN', (cls, schools) => {
    const DIR = `tests/fixtures/base-${cls}`;
    expect(fs.readdirSync(DIR).sort()).toEqual(FILES.map((f) => `${f}.txt`));
    for (const f of FILES) {
      const text = fs.readFileSync(`${DIR}/${f}.txt`, 'utf8');
      for (const b of schools) expect(text, `${f} ${b}`).toContain(b);
      expect(text, f).not.toContain('NaN');
    }
  });

  it('compares every class, or the one asked for; what it does not know it says, and saves nothing', () => {
    expect(SAME).toEqual(['swordsman', 'gunner', 'mage', 'assassin']);
    expect(sameArgs([])).toEqual({ classes: SAME, save: false, wrong: '' });
    expect(sameArgs(['--cls', 'gunner'])).toEqual({ classes: ['gunner'], save: false, wrong: '' });
    expect(sameArgs(['--save', '--cls=swordsman'])).toEqual({ classes: ['swordsman'], save: true, wrong: '' });
    expect(sameArgs(['--cls', 'mage'])).toEqual({ classes: ['mage'], save: false, wrong: '' });
    expect(sameArgs(['--cls', 'assassin'])).toEqual({ classes: ['assassin'], save: false, wrong: '' });
    for (const bad of [['--cls'], ['--cls', 'knight', '--save'], ['gunner', '--save'], ['--cls', '--save']]) expect(sameArgs(bad), bad.join(' ')).toMatchObject({ classes: [], save: false, wrong: expect.stringMatching(/./) });
  });
});
