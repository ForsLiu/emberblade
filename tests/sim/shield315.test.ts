// BACKLOG 315: both bots get a 骑士 with no skill yet through a pack and a boss, every move of his in use, nothing thrown. The rules: tests/sim/shield315rules.test.ts.
import { afterEach, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { resetRun, skipToRoom, tick } from '../../src/logic/flow';
import { fixSave } from '../../src/logic/gear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { bot, setBot } from '../../src/logic/bot';

afterEach(() => { setBot(false); fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });
it.each(['walk', 'fast'] as const)('%s', (style) => {
  // (no 剑盾 before BACKLOG 317: one of this test's own)
  hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); W.D.equipment.push({ name: 'x', slot: 'weapon', cls: 'knight', lv: 20, tier: 2, desc: '' } as (typeof W.D.equipment)[number]);
  Object.assign(save, newSave('swordsman'), { cls: 'knight', started: true, lv: 20 }); save.bag[0].id = W.D.equipment.length - 1; fixSave(); expect(save.cls).toBe('knight'); fixSeed(7); resetRun(); game.dungeon = 1; bot.guard = true; setBot(true, style);
  const used = new Set<string>(); let boss = 1;
  for (const room of [0, W.D.dungeons[1].rooms.length - 1]) { skipToRoom(room); for (let i = 0; i < 60 * 45 && game.mode === 'play' && !game.cleared; i++) { tick(STEP); if (W.hero!.mkey) used.add(W.hero!.mkey); const b = W.ents.find((e) => e.kind === 'boss'); if (b) boss = Math.min(boss, b.hp / b.maxHp); } }
  for (const k of ['atk1', 'atk2', 'atk3', ...(style === 'walk' ? ['dash'] : [])]) expect(used.has(k), k).toBe(true); expect(boss, 'of the boss\'s HP is left').toBeLessThan(0.8);
});
