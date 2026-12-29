// BACKLOG 281 (SPEC M10 4.): an enemy's `face` is set through turnTo, whom it is after comes from aimOf (logic/face.ts). Read off the source: a file that is not on
// the list below and sets a `face` itself fails.
import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import { aimOf, turnTo } from '../../src/logic/face';
import { makeHero, makeMon } from '../../src/logic/combat';
import { W } from '../../src/logic/state';

const DIR = 'src/logic/';
const code = (t: string): string => t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/.*$/gm, '');
const SETS = /\.face\s*[-+*]?=(?!=)|Object\.assign\([^{;]*\{[^};]*(?<!\.)\bface\s*[:,}]/;
const ASSIGNS = /const h = W\.hero!, a?dx\b|W\.hero!?\.x\s*(-|>=?|<=?)\s*e\.x/;
const own = (s: string): string[] => s.trim().split(/\s+/);
/** Files that set a `face` of their own, all of them no enemy in a fight (SPEC M10 4.). */
const FREE = [
  ...own('bees machines clockGear ironGuard knight commander colossus gatling spirits boonMage runeEpics pistolGear'), // what the hero calls or builds
  ...own('hero mage bond turnBack bot choice draw guard stag'), // the hero himself
  ...own('flow dojoFoes seat ammo'), // as something is made, seated or sent back
  ...own('bossEnd bossPause staff absorb gate gunYard wandYard lake learn train props shadeKid abyss boons'), // scenes, things, people who fight no more
];
/** In the files of enemies, line for line: the only ones. */
const LINES: Record<string, RegExp[]> = {
  face: [/^export function turnTo\(/],
  boss: [/^case 'seated':/], // 鲍尔 at his table
  dojo: [/^Object\.assign\(e, \{ x: P\.hx/, /^Object\.assign\(h, \{ x: START_X/], // 一键复位
};
const strays = (name: string, text: string): string[] =>
  FREE.includes(name) ? [] : code(text).split('\n').map((l) => l.trim()).filter((l) => SETS.test(l) && !LINES[name]?.some((r) => r.test(l)));
const read = (n: string): string => fs.readFileSync(`${DIR}${n}.ts`, 'utf8');
const all = fs.readdirSync(DIR).filter((f) => f.endsWith('.ts')).map((f) => f.slice(0, -3));

describe('turnTo and aimOf (BACKLOG 281)', () => {
  it('no enemy\'s `face` is set but through turnTo', () => {
    expect(all.length).toBeGreaterThan(100); expect(all.flatMap((n) => strays(n, read(n)).map((l) => `${n}: ${l}`))).toEqual([]);
  });
  it('one written back is found; every name and line on the list is still needed', () => {
    const t = read('mobs4'), was = "turnTo(e, dx >= 0 ? 1 : -1, 'look');"; expect(t).toContain(was);
    expect(strays('mobs4', t.replace(was, 'e.face = dx >= 0 ? 1 : -1;'))).toEqual(['e.face = dx >= 0 ? 1 : -1;']);
    expect(FREE.filter((n) => !SETS.test(code(read(n))))).toEqual([]);
    for (const [n, l] of Object.entries(LINES)) for (const r of l) expect(code(read(n)).split('\n').some((s) => r.test(s.trim()) && SETS.test(s)), `${n} ${r}`).toBe(true);
  });
  it('an enemy asks aimOf where to go, not the hero', () => {
    const FOES = own('monsters bandits beetle clockGolem mobs4 mobs5 mobs6 mobs7 walk boss victor pluck marks');
    expect(FOES.filter((n) => ASSIGNS.test(code(read(n))))).toEqual([]); expect(ASSIGNS.test('const h = W.hero!, dx = h.x - e.x;')).toBe(true);
  });
  it('all three kinds just turn; the one it is after is the hero', () => {
    const h = (W.hero = makeHero()), m = makeMon('slime', 300, 222);
    for (const why of ['look', 'move', 'hit'] as const) for (const d of [1, -1]) { turnTo(m, d, why); expect(m.face).toBe(d); }
    expect(aimOf(m)).toBe(h);
  });
});
