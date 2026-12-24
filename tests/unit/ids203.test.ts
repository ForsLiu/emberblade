// BACKLOG 203 (SPEC M8 5.): a save names pieces by their place in equipment.json, and skills, branches and classes by id. An
// older game quietly throws away what it does not know, so anything new needs a new save version. tests/fixtures/saves/ids.json
// holds what each version knows; how to add one: tests/fixtures/saves/README.md.
import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import { DEFAULT_DATA } from '../../src/logic/data';
import { CLASSES } from '../../src/logic/classes';
import { SAVE_VERSION } from '../../src/logic/saveVersion';

interface Ids { equipment: string[]; skills: string[]; branches: string[]; classes: string[] }
const KNOWN = JSON.parse(fs.readFileSync('tests/fixtures/saves/ids.json', 'utf8')) as Record<string, Ids>;
const NOW: Ids = { equipment: DEFAULT_DATA.equipment.map((q) => q.name), skills: Object.keys(DEFAULT_DATA.skills), branches: Object.keys(DEFAULT_DATA.branches), classes: CLASSES.filter((c) => c.open).map((c) => c.id) };

/** What is wrong with the ids `now` at version `v`; the order counts only for the pieces. */
function idIssues(known: Record<string, Ids>, v: number, now: Ids): string[] {
  const out: string[] = [], at = known[v], set = (l: string[]): string => [...l].sort().join();
  if (!at) return [`ids.json 里没有版本 ${v}`];
  if (at.equipment.join() !== now.equipment.join()) out.push('装备变了：先升一版');
  for (const k of ['skills', 'branches', 'classes'] as const) if (set(at[k]) !== set(now[k])) out.push(`${k} 变了：先升一版`);
  for (let n = 4; n <= v; n++) if ((known[n - 1] as Ids).equipment.some((name, i) => (known[n] as Ids).equipment[i] !== name)) out.push(`版本 ${n} 动了旧的装备下标`);
  return out;
}

describe('what a save can name', () => {
  it('data/ is what this version knows, and no version moved an older one\'s pieces', () => {
    expect(idIssues(KNOWN, SAVE_VERSION, NOW)).toEqual([]);
    expect(Object.keys(KNOWN)).toEqual(Array.from({ length: SAVE_VERSION - 2 }, (_, i) => String(i + 3)));
  });
  it('v1.0.0 (version 3) knew 333 pieces and only the 剑士; version 4 adds 31 guns and the 枪手 with two skills', () => {
    expect([KNOWN[3].equipment.length, KNOWN[3].classes]).toEqual([333, ['swordsman']]);
    expect(KNOWN[4].equipment.length).toBe(364); expect(KNOWN[4].classes).toEqual(['swordsman', 'gunner']);
    expect(KNOWN[4].skills.filter((k) => !KNOWN[3].skills.includes(k))).toEqual(['kick', 'scatter']);
  });
  it('a change without a new version is told', () => {
    const but = (o: Partial<Ids>): string[] => idIssues(KNOWN, SAVE_VERSION, { ...NOW, ...o }), E = NOW.equipment;
    expect(but({ equipment: [...E, '新枪'] })).toEqual(['装备变了：先升一版']);
    expect(but({ equipment: [E[1], E[0], ...E.slice(2)] })).toEqual(['装备变了：先升一版']);
    expect(but({ skills: [...NOW.skills, 'x'] })).toEqual(['skills 变了：先升一版']); expect(but({ skills: [...NOW.skills].reverse() })).toEqual([]);
    expect(but({ branches: NOW.branches.slice(1) })).toEqual(['branches 变了：先升一版']); expect(but({ classes: ['swordsman'] })).toEqual(['classes 变了：先升一版']);
    expect(idIssues(KNOWN, SAVE_VERSION + 1, NOW)).toEqual([`ids.json 里没有版本 ${SAVE_VERSION + 1}`]);
    const moved: Record<string, Ids> = { ...KNOWN, [SAVE_VERSION + 1]: { ...NOW, equipment: ['插队', ...E] } };
    expect(idIssues(moved, SAVE_VERSION + 1, moved[SAVE_VERSION + 1])).toEqual([`版本 ${SAVE_VERSION + 1} 动了旧的装备下标`]);
  });
});
