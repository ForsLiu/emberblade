// BACKLOG 307 (SPEC M10 自动战斗): the walking bot as a 猎人 lets no 星塔傀儡's crystal come at him along the row he shoots from (he fell in the first room of 星塔 every time), goes in to one
// that throws from where it stands instead of waiting behind a trap it never treads on, and to a skeleton that comes he still lays his traps.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, tick } from '../../src/logic/flow';
import { go, makeMon } from '../../src/logic/combat';
import { bot, setBot } from '../../src/logic/bot';
import { fixSave } from '../../src/logic/gear';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import type { MonKind } from '../../src/logic/consts';
import type { Mon } from '../../src/logic/types';

afterEach(() => { setBot(false); bot.guard = true; game.god = false; game.dungeon = 0; fixSeed(null); Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

/** 40 s of a Lv25 猎人 who cannot fall before `kinds` that cannot either: how many times he was struck, the seconds he was near one of them, what he used. */
function fight(kinds: readonly MonKind[], seed: number, orb = DEFAULT_DATA.branches.hunter.bot!.hunt!.orb): { struck: number; near: number; uses: (k: string) => number } {
  W.D = clone(DEFAULT_DATA); W.D.branches.hunter.bot!.hunt!.orb = orb; hooks.writeSave = () => {}; Object.assign(save, newSave('assassin'), { started: true, lv: 25, cleared: 6, branch: 'hunter' }); save.bar = ['sweep', 'smoke', 'knifeFan', 'jabs', 'beartrap', 'arrowRain', 'brand', 'blastTrap', ...Array(6).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed);
  game.dungeon = 6; resetRun(); bot.guard = false; game.god = true; Object.assign(W.hero!, { x: 240, y: 222, face: 1 });
  W.ents = kinds.map((kind, i) => { const m: Mon = makeMon(kind, 430 + i * 50, 212 + i * 14); Object.assign(m, { inv: 0, hp: 5e6, maxHp: 5e6 }); go(m, 'idle'); return m; }); setBot(true, 'walk');
  let struck = 0, was = false, near = 0; for (let i = 0; i < 60 * 40; i++) { tick(STEP); const h = W.hero!, hurt = h.state === 'hurt' || h.state === 'air'; if (hurt && !was) struck++; was = hurt; if (W.ents.some((e) => Math.abs(e.x - h.x) < 60)) near += STEP; }
  const M = runStats().moves; return { struck, near, uses: (k) => M[k]?.uses ?? 0 };
}
const ROOM1 = ['construct', 'construct', 'echo', 'echo'] as const;
const sum = (l: number[]): number => l.reduce((a, b) => a + b, 0), S = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

describe('the walking bot as a 猎人', () => {
  it('two 星塔傀儡 and two 时之残影, the first room of 星塔: he steps out of the row their crystals come along, and goes in to them', () => {
    const a = S.map((s) => fight(ROOM1, s)), b = S.map((s) => fight(ROOM1, s, 1)); console.log(`[307] the first room of 星塔, 40 s: struck ${sum(a.map((x) => x.struck)) / S.length}, without stepping out ${sum(b.map((x) => x.struck)) / S.length}; near them ${(sum(a.map((x) => x.near)) / S.length).toFixed(1)} s`);
    expect(sum(a.map((x) => x.struck))).toBeLessThan(0.85 * sum(b.map((x) => x.struck))); expect(sum(a.map((x) => x.near)) / S.length).toBeGreaterThan(8);
  });
  it('two skeletons that come at him: his traps in their way', () => { const a = S.map((s) => fight(['skeleton', 'skeleton'], s)); expect(sum(a.map((x) => x.uses('beartrap')))).toBeGreaterThanOrEqual(16); });
});
