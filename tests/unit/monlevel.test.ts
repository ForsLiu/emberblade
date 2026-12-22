// BACKLOG 64 (SPEC M3.5 8.): monsters and elites follow their level (growth.json `mon`), bosses carry their own level's
// numbers (bosses.json), everyone's defense and hit come from the level; the 修炼场's monsters and posts have the hero's level.
import { describe, it, expect, beforeEach } from 'vitest';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, W, save, newSave } from '../../src/logic/state';
import { resetRun, skipToRoom, startDojo } from '../../src/logic/flow';
import { hitTarget, makeMon } from '../../src/logic/combat';
import { monCurve, monDef, monHit } from '../../src/logic/level';
import { defFactor, directDmg, monTerms } from '../../src/logic/damage';
import { posts } from '../../src/logic/dojo';
import { foes, spawnFoe } from '../../src/logic/dojoFoes';
import { overrideRandom } from '../../src/logic/rng';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

beforeEach(() => {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave());
  W.D.growth.dodge.min = 1; // every monster hit lands: these tests are about the hit itself (dodging: dodge.test.ts, BACKLOG 69)
  Object.assign(game, { god: false, dungeon: 0 }); resetRun();
});

/** A monster of `kind` made in the 修炼场 with the hero at level `lv` (its level is the hero's). */
function atLv(kind: MonKind, lv: number): Mon {
  save.lv = lv; startDojo('town'); const m = makeMon(kind, 300, 224); game.dojo = null; return m;
}

describe('the level curve', () => {
  it('夜泥怪 and 星骸魔像 at Lv1, Lv10 and Lv20: HP × (0.7 + 0.26 (L − 1)) (SPEC 0.3, roughly tuned), attack × (0.95 + 0.16 (L − 1)), defense 50 L, hit 5 + 2 L', () => {
    const M = W.D.growth.mon;
    expect(M).toEqual({ hp: [0.7, 0.26], atk: [0.95, 0.16], def: 50, hit: [5, 2] });
    const want: Record<string, [number, number, number][]> = {
      // [level, HP, attack] worked out by hand from monsters.json (夜泥怪 68 / 8, 星骸魔像 480 / 22 since BACKLOG 78)
      slime: [[1, 48, 8], [10, 207, 19], [20, 384, 32]],
      golem: [[1, 336, 21], [10, 1459, 53], [20, 2707, 88]],
    };
    for (const [kind, rows] of Object.entries(want)) for (const [lv, hp, atk] of rows) {
      const m = atLv(kind as MonKind, lv), B = W.D.monsters[kind as 'slime'];
      expect(monCurve(B, lv)).toEqual({ hp, atk });
      expect([m.lv, m.maxHp, m.hp, m.atk, m.pdef, m.mdef, m.hit]).toEqual([lv, hp, hp, atk, 50 * lv, 50 * lv, 5 + 2 * lv]);
    }
  });

  it('a small monster has the level of its room: entry level, +1 from the second room, +2 in the boss room', () => {
    game.dungeon = 2; resetRun(); const L = W.D.dungeons[2].lv;
    const lvs = [0, 1, 2].map((r) => { skipToRoom(r); return makeMon('skeleton', 300, 224); });
    expect(lvs.map((m) => m.lv)).toEqual([L, L + 1, L + 2]);
    expect(lvs.map((m) => m.maxHp)).toEqual([L, L + 1, L + 2].map((l) => monCurve(W.D.monsters.skeleton, l).hp));
    expect(lvs.map((m) => m.pdef)).toEqual([L, L + 1, L + 2].map(monDef));
  });

  it('dungeons carry no multiplier: the same monster kind is the same at the same level in any dungeon', () => {
    for (const d of W.D.dungeons) expect('mult' in d).toBe(false);
    game.dungeon = 0; resetRun(); skipToRoom(2); const a = makeMon('slime', 300, 224); // 黑泥洼 boss room: Lv 3
    save.lv = 3; startDojo('town'); const b = makeMon('slime', 300, 224); game.dojo = null; // the 修炼场 at the hero's Lv 3
    expect([a.lv, a.maxHp, a.atk, a.pdef]).toEqual([b.lv, b.maxHp, b.atk, b.pdef]);
  });
});

describe('bosses', () => {
  it('use their own level, HP and attack; defense and hit from their level, unless they set `def`', () => {
    for (const [i, d] of W.D.dungeons.entries()) {
      game.dungeon = i; resetRun();
      const B = W.D.bosses[d.boss], b = makeMon('boss', 300, 224);
      // docs/GROWTH.md 等级和经验: chapter 1 the entry level + 3; 王道关 20 → 24 (BACKLOG 107), 星塔 25 → 29 (BACKLOG 109), 审判庭地牢 30 → 34 (BACKLOG 111), 星阶 35 → 38 (BACKLOG 118), 观星台 38 → 40 (BACKLOG 119); 天洞 has 赛琳娜's 星影 until 你的影子 (Lv42, BACKLOG 164)
      expect(B.lv).toBe(d.chapter === 1 ? d.lv + 3 : ({ 王道关: 24, 星塔: 29, 审判庭地牢: 34, 星阶: 38, 观星台: 40, 天洞: 42 } as Record<string, number>)[d.name]);
      expect([b.lv, b.maxHp, b.hp, b.atk, b.pdef, b.mdef, b.hit]).toEqual([B.lv, B.hp, B.hp, B.atk, monDef(B.lv), monDef(B.lv), monHit(B.lv)]);
    }
    W.D.bosses.hawk.def = 999; game.dungeon = 0; resetRun();
    const b = makeMon('boss', 300, 224); expect([b.pdef, b.mdef]).toEqual([999, 999]);
  });

  it('the first draft numbers, roughly tuned (BACKLOG 64), × 0.2 (BACKLOG 78), 巴克 tuned in 73', () => {
    const B = DEFAULT_DATA.bosses;
    expect(['hawk', 'buck', 'harold', 'foreman', 'baul'].map((k) => [B[k].lv, B[k].hp, B[k].atk])).toEqual([
      [4, 680, 28], [8, 1000, 43], [12, 1760, 51], [16, 1500, 71], [20, 4200, 109],
    ]);
  });
});

describe('defense works both ways', () => {
  it('the same hit on the same monster: with its level defense ÷ with none = the defense factor', () => {
    overrideRandom(() => 0.99); // no crit
    save.lv = 10; game.dungeon = 2; resetRun();
    const h = W.hero!, m = makeMon('golem', h.x + 30, h.y); m.state = 'idle'; m.inv = 0; m.hp = m.maxHp = 1e7; W.ents.push(m);
    const hit = (): number => { const hp = m.hp; h.cast++; hitTarget(h, m, { mult: 50 }, h.x, 'atk1', h.cast); return hp - m.hp; }; // a big multiplier: rounding stays small
    const withDef = hit(); m.pdef = 0; const none = hit();
    overrideRandom(null);
    expect(withDef / none).toBeCloseTo(defFactor(monDef(m.lv), save.lv), 3);
    expect(withDef).toBeLessThan(none);
  });

  it('a monster hits the hero with the same formula: its attack and level against the hero\'s physical or magic defense', () => {
    game.dungeon = 0; resetRun(); skipToRoom(2);
    const h = W.hero!, m = makeMon('skeleton', h.x + 30, h.y), t = monTerms(m, 1, h);
    expect([t.atk, t.lv, t.main, t.crit, t.up]).toEqual([m.atk, m.lv, 1, 1, 0]);
    const hp = h.hp; hitTarget(m, h, { mult: 1 }, m.x);
    expect(hp - h.hp).toBe(directDmg(t));
  });
});

describe('修炼场 (SPEC M3.5 8.)', () => {
  it('posts and monsters put down have the hero\'s level; a boss put down keeps its own', () => {
    save.lv = 12; startDojo('town');
    const p = posts()[0];
    expect([p.lv, p.pdef, p.mdef, p.hit]).toEqual([12, monDef(12), monDef(12), monHit(12)]);
    spawnFoe('wolf'); spawnFoe('harold');
    const [w, b] = foes();
    expect([w.lv, w.maxHp, w.pdef]).toEqual([12, monCurve(W.D.monsters.wolf, 12).hp, monDef(12)]);
    expect([b.lv, b.maxHp]).toEqual([W.D.bosses.harold.lv, W.D.bosses.harold.hp]);
  });
});
