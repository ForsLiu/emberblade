// BACKLOG 147 (SPEC M5.5 3., 百星井每层的数): 百星井 floors put together from a seed — the pool (first-cleared dungeons
// only), the three rooms of a floor, 混怪, the level and multipliers, bosses on the growth curve, the drop tables and item
// levels, and each floor's own random streams. Pure logic; no screen.
import { describe, it, expect } from 'vitest';
import { clone, DEFAULT_DATA, dataIssues, DIFF_IDS, type GameData } from '../../src/logic/data';
import { mixAt, tiersFor, wellBoss, wellDrops, wellFloor, wellLevel, wellPick, wellPool, wellRng, WELL_MODES, type WellCtx, type WellFloor, type WellMode, moreElites } from '../../src/logic/wellGen';
import { makeRng } from '../../src/logic/rng';

const D = DEFAULT_DATA, DG = D.dungeons, E = D.equipment;
const idx = (name: string): number => DG.findIndex((g) => g.name === name);
const ctx = (cleared: number, lv = 40, data: GameData = D): WellCtx => ({ pool: wellPool({ cleared }, data), lv });
const all = (cleared = 10, data: GameData = D): WellCtx => ctx(cleared, 40, data);
const kinds = (f: WellFloor): string[] => f.rooms.flatMap((r) => r.waves.flat().map(([k]) => k));
const isElite = (k: string): boolean => !!(D.monsters as Record<string, { elite?: boolean }>)[k]?.elite;

describe('data/well.json (SPEC M5.5 数据改动)', () => {
  it('passes the schema; difficulties, drop tables, skills and branches it names exist; the two 捞星 tables are SPEC\'s', () => {
    expect(dataIssues(D)).toEqual([]);
    const bad = (f: (d: GameData) => void): string[] => { const d = clone(D); f(d); return dataIssues(d); };
    expect(bad((d) => { d.well.rogue.diff[0] = 'hard'; }).join()).toContain('well');
    expect(bad((d) => { d.well.deep.diff[0][1] = 'hard'; }).join()).toContain('well');
    expect(bad((d) => { d.well.dig.drops[1][1] = 'nope'; }).join()).toContain('well');
    expect(bad((d) => { d.well.boons.riposte.need = 'nope'; }).join()).toContain('well');
    expect(bad((d) => { d.well.boons.bleedOut.branch = 'nope'; }).join()).toContain('well');
    expect(bad((d) => { d.well.bot.boons.blood[0] = 'nope'; }).join()).toContain('well');
    expect(bad((d) => { d.well.rogue.lv.pop(); }).join()).toContain('well'); expect(bad((d) => { d.well.rogue.gear.pop(); }).join()).toContain('well');
    expect(bad((d) => { d.well.deep.tiers[0][0] = 2; }).join()).toContain('well');
    expect(bad((d) => { d.well.elite.mobs = [3, 2]; }).join()).toContain('well');
    expect(D.well.elite).toEqual({ n: 1, more: 2, mobs: [2, 3] }); // SPEC M5.5 3. 精英房: 1 elite (2 from floor 6), 2 to 3 small ones
    expect(D.drops.equip.dig).toEqual({ mob: { chance: 0.2, grades: [30, 40, 22, 6, 2] }, elite: { chance: 0.85, grades: [0, 25, 40, 28, 7] }, boss: { count: 3, grades: [0, 5, 35, 45, 15] } });
    expect(D.drops.equip.digDeep).toEqual({ mob: { chance: 0.22, grades: [25, 40, 25, 7, 3] }, elite: { chance: 0.9, grades: [0, 15, 40, 33, 12] }, boss: { count: 3, grades: [0, 0, 30, 45, 25] } });
  });
});

describe('the pool (SPEC M5.5 3. 随机池)', () => {
  it('only first-cleared dungeons: their rooms with waves (no boss room, no room without waves), their monsters and bosses', () => {
    const p = wellPool({ cleared: 3 }, D);
    expect(new Set(p.rooms.map((r) => r.dg))).toEqual(new Set([0, 1, 2]));
    expect(p.bosses.map((b) => b.id)).toEqual(['hawk', 'buck', 'harold']);
    const inFirst3 = new Set(DG.slice(0, 3).flatMap((g) => g.rooms.flat(2).map(([k]) => k)));
    for (const k of [...p.mobs, ...p.elites]) expect(inFirst3.has(k), k).toBe(true);
    for (const r of p.rooms) { const w = DG[r.dg].rooms[r.room]; expect(w.length).toBeGreaterThan(0); expect(w.flat().some(([k]) => k === 'boss')).toBe(false); }
    // 审判庭地牢's chapel has no waves and never joins
    const all10 = wellPool({ cleared: 10 }, D), crypt = idx('审判庭地牢');
    expect(DG[crypt].rooms.some((w) => !w.length)).toBe(true);
    expect(all10.rooms.filter((r) => r.dg === crypt).every((r) => DG[crypt].rooms[r.room].length > 0)).toBe(true);
    expect(all10.elites.every(isElite)).toBe(true); expect(all10.mobs.some(isElite)).toBe(false);
    // nothing of a dungeon not first-cleared, on any floor of any mode
    for (const mode of WELL_MODES) for (let d = 1; d <= 9; d++) {
      const f = wellFloor(mode, 7, d, ctx(3), D);
      expect(f.rooms.every((r) => r.dg < 3 && (r.bleed === null || r.bleed < 3))).toBe(true);
      for (const k of kinds(f)) if (k !== 'boss') expect(inFirst3.has(k), `${mode} ${d} ${k}`).toBe(true);
      for (const r of f.rooms) if (r.boss) expect(['hawk', 'buck', 'harold']).toContain(r.boss.id);
    }
  });

  it('a new dungeon in the data (new monster, new boss) joins once first-cleared, with no code change', () => {
    const d = clone(D) as GameData & { monsters: Record<string, unknown> };
    (d.monsters as Record<string, unknown>).newbie = clone(D.monsters.slime);
    d.bosses.newboss = { ...clone(D.bosses.hawk), lv: 42 };
    d.dungeons.push({ ...clone(DG[0]), name: '新地下城', boss: 'newboss', rooms: [[[['newbie' as 'slime', 4]], [['newbie' as 'slime', 2], ['slime', 1]]], [[['boss', 1]]]] });
    expect(wellPool({ cleared: DG.length }, d).mobs).not.toContain('newbie');
    const p = wellPool({ cleared: DG.length + 1 }, d);
    expect(p.mobs).toContain('newbie'); expect(p.bosses.map((b) => b.id)).toContain('newboss');
    expect(p.rooms).toContainEqual({ dg: DG.length, room: 0 });
    let seen = false;
    for (let s = 1; s < 80 && !seen; s++) seen = wellFloor('abyss', s, 3, { pool: p, lv: 40 }, d).rooms.some((r) => r.dg === DG.length || r.boss?.id === 'newboss');
    expect(seen).toBe(true);
  });
});

describe('floors from a seed (SPEC M5.5 3. 种子)', () => {
  it('the same seed and save give the same floor every time, in any order; another seed gives another', () => {
    for (const mode of WELL_MODES) {
      const a = [1, 2, 3, 4, 5].map((d) => wellFloor(mode, 1234, d, all(), D));
      const b = [5, 4, 3, 2, 1].map((d) => wellFloor(mode, 1234, d, all(), D)).reverse();
      expect(b).toEqual(a);
      const c = [1, 2, 3, 4, 5].map((d) => wellFloor(mode, 1235, d, all(), D));
      expect(c).not.toEqual(a);
    }
    // a floor's streams differ by floor, mode and use, and never touch the game stream
    const x = wellRng(9, 'dig', 3, 'build')(), y = wellRng(9, 'dig', 3, 'drops')(), z = wellRng(9, 'dig', 4, 'build')(), w = wellRng(9, 'abyss', 3, 'build')();
    expect(new Set([x, y, z, w]).size).toBe(4);
    expect(wellRng(9, 'dig', 3, 'build')()).toBe(x);
  });

  it('three rooms: two monster rooms (the first `waves` waves of different pool rooms), then an elite room or a 星影 boss room', () => {
    for (const mode of WELL_MODES) for (let d = 1; d <= (mode === 'rogue' ? 5 : 12); d++) {
      const f = wellFloor(mode, 77 + d, d, all(), D);
      expect(f.rooms.length).toBe(D.well.rooms);
      expect(f.rooms.slice(0, 2).map((r) => r.kind)).toEqual(['mob', 'mob']);
      for (const r of f.rooms.slice(0, 2)) expect(r.waves.length).toBeLessThanOrEqual(D.well.waves);
      const boss = mode === 'rogue' ? [3, 5].includes(d) : d % 3 === 0;
      expect(f.rooms[2].kind, `${mode} ${d}`).toBe(boss ? 'boss' : 'elite');
      if (!boss) {
        const w = f.rooms[2].waves; expect(w.length).toBe(1);
        const el = w[0].filter(([k]) => isElite(k)).reduce((a, [, n]) => a + n, 0), mobs = w[0].filter(([k]) => !isElite(k)).reduce((a, [, n]) => a + n, 0);
        const more = moreElites(mode, d, D); // 探底's second elite is a chance between floors 6 and 10 (BACKLOG 169, gear169.test.ts)
        if (more > 0 && more < 1) expect([D.well.elite.n, D.well.elite.more]).toContain(el); else expect(el, `${mode} ${d}`).toBe(more ? D.well.elite.more : D.well.elite.n);
        expect(mobs).toBeGreaterThanOrEqual(D.well.elite.mobs[0]); expect(mobs).toBeLessThanOrEqual(D.well.elite.mobs[1]);
      }
    }
    // the two monster rooms come from different pool rooms (with no mixing, floor 1, their waves are their rooms' first `waves`: three since BACKLOG 158)
    for (let s = 1; s <= 30; s++) {
      const f = wellFloor('dig', s, 1, all(), D), [a, b] = f.rooms;
      const src = (r: typeof a): number[] => wellPool({ cleared: 10 }, D).rooms.flatMap((p, i) => (p.dg === r.dg && JSON.stringify(DG[p.dg].rooms[p.room].slice(0, D.well.waves)) === JSON.stringify(r.waves) ? [i] : []));
      expect(src(a).length).toBeGreaterThan(0); expect(src(b).length).toBeGreaterThan(0);
      expect(a.dg === b.dg && JSON.stringify(a.waves) === JSON.stringify(b.waves)).toBe(false);
    }
  });

  it('混怪: mix(d) by SPEC; small for small, elite for elite; counts kept', () => {
    expect([1, 2, 3, 5, 8, 20].map((d) => mixAt(d, D))).toEqual([0, 0.12, 0.24, 0.48, 0.8, 0.8].map((v) => expect.closeTo(v, 9)));
    const p = wellPool({ cleared: 10 }, D);
    let groups = 0, swapped = 0, want = 0;
    for (let s = 1; s <= 400; s++) {
      const f = wellFloor('abyss', s, 5, all(), D);
      for (const r of f.rooms.slice(0, 2)) {
        const home = p.rooms.filter((q) => q.dg === r.dg).map((q) => DG[q.dg].rooms[q.room].slice(0, D.well.waves)).find((w) => w.length === r.waves.length && w.every((wv, i) => wv.length === r.waves[i].length && wv.every(([, n], j) => n === r.waves[i][j][1])))!;
        expect(home).toBeDefined();
        r.waves.forEach((wv, i) => wv.forEach(([k], j) => {
          const k0 = home[i][j][0]; groups++;
          want += mixAt(5, D) * (1 - 1 / (isElite(k0) ? p.elites : p.mobs).length); // the swap may land on the same kind
          if (k !== k0) swapped++;
          expect(isElite(k), `${k0} → ${k}`).toBe(isElite(k0));
        }));
      }
    }
    // floor 5: mix 0.48, the swap picks any pool monster of the kind (the same one included)
    expect(Math.abs(swapped - want) / groups, `${swapped} of ${groups}, want ${want.toFixed(0)}`).toBeLessThan(0.03);
    for (let s = 1; s <= 50; s++) { const f = wellFloor('dig', s, 1, all(), D); expect(f.rooms.slice(0, 2).every((r) => p.rooms.some((q) => q.dg === r.dg && JSON.stringify(DG[q.dg].rooms[q.room].slice(0, D.well.waves)) === JSON.stringify(r.waves)))).toBe(true); }
  });

  it('boss rooms: no story (no props, no pauses), the boss on the growth curve times the floor; no repeat in a run until the pool runs out', () => {
    for (let s = 1; s <= 20; s++) {
      const f = wellFloor('abyss', s, 9, all(), D), r = f.rooms[2];
      expect(r.kind).toBe('boss'); expect(r.story).toBe(false);
      expect(f.rooms.every((x) => x.story === false && !('props' in x))).toBe(true);
      expect(r.waves[0].filter(([k]) => k === 'boss')).toEqual([['boss', 1]]);
      const B = D.bosses[r.boss!.id], M = D.growth.mon, L = f.level;
      const c = (lv: number, k: 'hp' | 'atk'): number => M[k][0] + M[k][1] * (lv - 1);
      expect(r.boss!.lv).toBe(L.lv);
      expect(r.boss!.hp).toBe(Math.round(B.hp * c(L.lv, 'hp') / c(B.lv, 'hp') * L.hp));
      expect(r.boss!.atk).toBe(Math.round(B.atk * c(L.lv, 'atk') / c(B.lv, 'atk') * L.atk));
    }
    // a run's bosses: ten boss floors with ten bosses in the pool, all different
    const ids = Array.from({ length: 10 }, (_, i) => wellFloor('abyss', 5, 3 * (i + 1), all(), D).rooms[2].boss!.id);
    expect(new Set(ids).size).toBe(10);
    expect(wellFloor('abyss', 5, 33, all(), D).rooms[2].boss!.id).toBe(ids[0]); // then it starts over
    const r = wellFloor('rogue', 5, 3, ctx(3, 25), D).rooms[2].boss!.id, r5 = wellFloor('rogue', 5, 5, ctx(3, 25), D).rooms[2].boss!.id;
    expect(r).not.toBe(r5);
    // a low boss brought up: 黑鹰 (Lv4) at Lv44 on 王者 is far tougher than at home
    expect(wellBoss('hawk', wellLevel('abyss', 4, 0, D), D).hp).toBeGreaterThan(D.bosses.hawk.hp * 10);
  });
  it('你的影子 down the well: the same scaling × its `well` (BACKLOG 170); no other boss has one', () => {
    const L = wellLevel('dig', 9, 0, D), plain = clone(D); delete plain.bosses.shadow.well;
    const a = wellBoss('shadow', L, plain), b = wellBoss('shadow', L, D), k = D.bosses.shadow.well!;
    expect(k).toEqual({ hp: 0.45, atk: 0.9 });
    expect(Math.abs(b.hp - a.hp * k.hp)).toBeLessThanOrEqual(1); expect(Math.abs(b.atk - a.atk * k.atk)).toBeLessThanOrEqual(1);
    expect(Object.keys(D.bosses).filter((id) => D.bosses[id].well)).toEqual(['shadow']);
  });
});

describe('levels and multipliers (百星井每层的数)', () => {
  it('巡井: the hero\'s level at the start − 4, 4, 4, 3, 2 (BACKLOG 158; was + 0, 0, 1, 1, 2), never under 1; 普通, 普通, 冒险, 冒险, 冒险; tables 普通 … 王者', () => {
    const L = [1, 2, 3, 4, 5].map((d) => wellLevel('rogue', d, 22, D));
    expect(L.map((l) => l.lv)).toEqual([18, 18, 18, 19, 20]); expect(wellLevel('rogue', 1, 2, D).lv).toBe(1);
    expect(L.map((l) => l.diff)).toEqual(['normal', 'normal', 'adventure', 'adventure', 'adventure']);
    expect(L.map((l) => l.drops)).toEqual(['normal', 'normal', 'adventure', 'adventure', 'king']);
    expect(L[4].hp).toBe(D.difficulty.adventure.hp); expect(L[4].atk).toBe(D.difficulty.adventure.atk); expect(L[0].cd).toBe(1);
    expect(L[4].tierUp).toBe(D.difficulty.king.tierUp); expect(L[0].exp).toBe(D.well.rogue.exp);
    expect(L.map((l) => l.gold)).toEqual(L.map((l) => D.difficulty[l.diff].gold));
    expect(wellLevel('dig', 4, 0, D).gold).toBe(D.difficulty.adventure.gold); expect(wellLevel('abyss', 2, 0, D).gold).toBe(D.difficulty.adventure.gold);
    expect(wellLevel('dig', 4, 0, D).exp).toBe(D.well.deep.exp);
    // its item levels follow the monsters' level by docs/GROWTH.md's rule
    expect(tiersFor(22, D)).toEqual([25]); expect(tiersFor(20, D)).toEqual([20, 25]); expect(tiersFor(40, D)).toEqual([40, 45]); expect(tiersFor(45, D)).toEqual([45, 50]); expect(tiersFor(50, D)).toEqual([50]); expect(tiersFor(1, D)).toEqual([1, 5]); // Lv45, Lv50 since BACKLOG 151
    expect(L.map((l) => l.tiers)).toEqual([[25], [25], [25], [25], [25]]); // by the hero's level + 0, 0, 1, 1, 2 (`rogue.gear`), not the monsters' (BACKLOG 158)
    expect(wellLevel('rogue', 5, 34, D).tiers).toEqual([40]); expect(wellLevel('rogue', 1, 34, D).tiers).toEqual([35]);
    // the floor's build depends on the starting level only through the level
    expect(wellFloor('rogue', 3, 2, ctx(5, 22), D).rooms).toEqual(wellFloor('rogue', 3, 2, ctx(5, 30), D).rooms);
  });

  it('捞星, 探底: Lv41 up to 50; multipliers of 冒险, growing a floor at a time from the 4th (HP 10 %, attack 7.5 % since 170), no step (BACKLOG 158: no 王者 from 4 now); item levels 40, 45, 50 on floors 1, 4, 8; never easier deeper', () => {
    for (const mode of ['dig', 'abyss'] as WellMode[]) {
      const L = Array.from({ length: 60 }, (_, i) => wellLevel(mode, i + 1, 0, D));
      expect(L.slice(0, 11).map((l) => l.lv)).toEqual([41, 42, 43, 44, 45, 46, 47, 48, 49, 50, 50]);
      expect(new Set(L.map((l) => l.diff))).toEqual(new Set(['adventure']));
      expect([1, 3, 4, 7, 8, 30].map((d) => L[d - 1].tiers)).toEqual([[40], [40], [45], [45], [50], [50]]);
      const X = D.difficulty.adventure;
      for (const d of [1, 2, 3]) expect([L[d - 1].hp, L[d - 1].atk]).toEqual([X.hp, X.atk]);
      for (const d of [4, 7, 11, 40]) { expect(L[d - 1].hp).toBeCloseTo(X.hp * (1 + 0.1 * (d - 3)), 9); expect(L[d - 1].atk).toBeCloseTo(X.atk * (1 + 0.075 * (d - 3)), 9); }
      // no step between two floors (reports/156-abyss.md): never more than 10 % of the first floors' numbers at once
      for (let d = 1; d < 60; d++) expect(L[d].atk - L[d - 1].atk).toBeLessThanOrEqual(X.atk * 0.1 + 1e-9);
      expect(L[13].atk).toBeGreaterThan(D.difficulty.king.atk); // past 王者 from the 14th floor on (the 11th before 170)
      for (let d = 1; d < 60; d++) {
        const a = wellFloor(mode, 11, d, all(), D), b = wellFloor(mode, 11, d + 1, all(), D);
        expect(b.level.lv, `${mode} ${d}`).toBeGreaterThanOrEqual(a.level.lv);
        expect(b.level.hp).toBeGreaterThanOrEqual(a.level.hp); expect(b.level.atk).toBeGreaterThanOrEqual(a.level.atk);
        expect(b.level.cd).toBeLessThanOrEqual(a.level.cd);
        // the same boss is never weaker a floor down
        expect(wellBoss('selene', b.level, D).hp).toBeGreaterThanOrEqual(wellBoss('selene', a.level, D).hp);
        expect(wellBoss('selene', b.level, D).atk).toBeGreaterThanOrEqual(wellBoss('selene', a.level, D).atk);
      }
    }
    expect([1, 4, 6, 7, 20].map((d) => wellLevel('dig', d, 0, D).drops)).toEqual(['king', 'dig', 'dig', 'digDeep', 'digDeep']);
    expect([1, 3, 4, 20].map((d) => wellLevel('abyss', d, 0, D).drops)).toEqual(['adventure', 'adventure', 'king', 'dig']); // 捞星's row from floor 8 (BACKLOG 169)
    expect(wellLevel('dig', 5, 0, D).tierUp).toBe(D.well.dig.tierUp); expect(wellLevel('abyss', 2, 0, D).tierUp).toBe(D.difficulty.adventure.tierUp);
  });

  it('wind-ups, warnings, hit boxes and armor: the well changes only level, HP, attack and the gap between moves, the gap never below a difficulty\'s', () => {
    const cds = DIFF_IDS.map((d) => D.difficulty[d].cd), minCd = Math.min(...cds);
    for (const mode of WELL_MODES) for (let d = 1; d <= (mode === 'rogue' ? 5 : 200); d++) {
      const L = wellLevel(mode, d, 40, D);
      expect(Object.keys(L).sort()).toEqual(['atk', 'cd', 'diff', 'drops', 'exp', 'gold', 'hp', 'lv', 'tierUp', 'tiers']);
      expect(DIFF_IDS).toContain(L.diff); expect(L.cd).toBe(D.difficulty[L.diff].cd); expect(L.cd).toBeGreaterThanOrEqual(minCd);
    }
    // the bosses and monsters the well uses are the data's own (it hands out numbers, it never edits them)
    const before = clone(D);
    for (let d = 1; d <= 30; d++) wellFloor('abyss', d, d, all(), D);
    expect(D.monsters).toEqual(before.monsters); expect(D.bosses).toEqual(before.bosses);
  });
});

describe('drops (SPEC M5.5 3. 掉落)', () => {
  it('a 神器 or 史诗 from every one not above the floor\'s level, those not had first, a branch\'s own only for that branch', () => {
    const r = makeRng(147), got = new Set<string>();
    for (let i = 0; i < 3000; i++) {
      const id = wellPick(E, [40], [0, 0, 0, 0, 1], r, 'saint'); const q = E[id];
      expect(q.tier).toBe(4); expect(q.lv).toBeLessThanOrEqual(40); expect(q.branch === undefined || q.branch === 'saint').toBe(true);
      got.add(q.name);
    }
    expect([...got].sort()).toEqual(['千刃', '剑匣', '回旋', '流星雨', '破绽', '雷鸣'].sort());
    // not above: on Lv25 only 流星雨 and 雷鸣
    const low = new Set(Array.from({ length: 500 }, () => E[wellPick(E, [25], [0, 0, 0, 0, 1], r, 'blood')].name));
    expect([...low].sort()).toEqual(['流星雨', '雷鸣'].sort());
    // those not had first
    const own = (n: string): boolean => n !== '破绽';
    for (let i = 0; i < 100; i++) expect(E[wellPick(E, [40], [0, 0, 0, 0, 1], r, 'rune', { own })].name).toBe('破绽');
    // 神器 from every set up to the level, a branch's own only for it; no branch: none of the three
    const arts = new Set(Array.from({ length: 4000 }, () => E[wellPick(E, [45], [0, 0, 0, 1, 0], r, null)]).map((q) => { expect(q.branch).toBeUndefined(); return q.lv; }));
    expect([...arts].sort((a, b) => a - b)).toEqual([5, 10, 20, 30]);
    // 普通 to 稀有 by the floor's item level (Lv40 here: Lv45 and Lv50 come with BACKLOG 151)
    for (let i = 0; i < 300; i++) { const q = E[wellPick(E, [40], [1, 1, 1, 0, 0], r, 'blood')]; expect(q.lv).toBe(40); expect(q.tier).toBeLessThan(3); }
  });

  it('a floor\'s drops: its table (count, chance), from the floor\'s own drop stream, the same for the same seed', () => {
    const L = wellLevel('dig', 3, 0, D), L5 = wellLevel('rogue', 5, 40, D);
    expect(wellDrops(L, 'boss', wellRng(3, 'dig', 3, 'drops'), D, 'blood').length).toBe(3);
    expect(wellDrops(L5, 'boss', wellRng(3, 'rogue', 5, 'drops'), D, 'blood').length).toBe(3); // 巡井 floor 5: 王者's table
    expect(wellDrops(wellLevel('rogue', 1, 40, D), 'boss', makeRng(1), D, 'blood').length).toBe(D.drops.equip.normal.boss.count);
    const a = wellDrops(L, 'elite', wellRng(3, 'dig', 3, 'drops'), D, 'blood'), b = wellDrops(L, 'elite', wellRng(3, 'dig', 3, 'drops'), D, 'blood');
    expect(a).toEqual(b);
    const r = makeRng(5); let n = 0;
    for (let i = 0; i < 4000; i++) n += wellDrops(L, 'mob', r, D, 'blood').length;
    expect(n / 4000).toBeGreaterThan(0.15); expect(n / 4000).toBeLessThan(0.21); // 捞星 floor 3: 王者's table, a monster 0.18
  });
});
