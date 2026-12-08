import { describe, it, expect } from 'vitest';
import { checkData, clone, DEFAULT_DATA, merge, type GameData } from '../../src/logic/data';

/** Applies an edit the way the in-game data editor does: merged over the defaults. */
const edited = (patch: unknown) => merge(clone(DEFAULT_DATA), patch) as GameData;

describe('checkData', () => {
  it('accepts the default data', () => {
    expect(checkData(DEFAULT_DATA)).toBe('');
  });

  it('rejects an unknown monster in a wave and names it', () => {
    const m = checkData(edited({ waves: [[['dragon', 2]]] }));
    expect(m).toContain('波次里有认不出的怪物');
    expect(m).toContain('dragon');
  });

  it('rejects broken waves', () => {
    expect(checkData(edited({ waves: [] }))).toBe('waves 至少要有一波');
    expect(checkData(edited({ waves: [5] }))).toContain('每一波');
    expect(checkData(edited({ waves: [[['slime', 'two']]] }))).toContain('认不出');
  });

  it('rejects missing or non-numeric required fields', () => {
    expect(checkData(edited({ hero: { hp: 'lots' } }))).toBe('hero 里缺少 hp、mp 或 atk');
    const d = clone(DEFAULT_DATA) as unknown as { skills: Record<string, Record<string, unknown>> };
    delete d.skills.D.cd;
    expect(checkData(d)).toBe('skills.D 缺少 dur、mp 或 cd');
    expect(checkData(edited({ monsters: { imp: { atk: null } } }))).toBe('monsters.imp 缺少 hp 或 atk');
    expect(checkData(edited({ equipment: [] }))).toBe('equipment 至少要有一件');
    expect(checkData(edited({ enhance: { rates: [] } }))).toBe('enhance.rates 不能为空');
  });
});

describe('merge', () => {
  it('overrides nested fields and keeps their siblings', () => {
    const d = edited({ hero: { hp: 4321 }, skills: { A: { cd: 1 } } });
    expect(d.hero.hp).toBe(4321);
    expect(d.hero.atk).toBe(DEFAULT_DATA.hero.atk);
    expect(d.skills.A.cd).toBe(1);
    expect(d.skills.A.hits).toEqual(DEFAULT_DATA.skills.A.hits);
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
