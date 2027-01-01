// BACKLOG 334 (SPEC M11 验收): 王道关, 星塔 and 审判庭地牢 as a 骑士 of each branch first clears them, by both bots, and the dungeons round them by the walking one: the core taken in is that branch's skill, and what only a 骑士 is told by the six bosses is said on the way;
// a 龙骑士's bots do 龙威 each way there.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { markCleared } from '../../src/logic/rooms';
import { fixSave } from '../../src/logic/gear';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { learned } from '../../src/logic/absorb';
import { setBot } from '../../src/logic/bot';
import { runStats } from '../../src/logic/stats';
import { heroShape } from '../../src/logic/shapes';

afterEach(() => { setBot(false); game.god = false; game.dungeon = 0; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); for (const k in inp.held) inp.held[k as 'atk'] = false; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

/** What he is told in which dungeon, first clears (docs/STORY.md 首领对骑士的专属台词). */
const ALL: Partial<Record<number, string[]>> = { 4: ['d5.shield', 'd5.shieldReply'], 5: ['d6.block', 'd6.reply'], 6: ['d7.shield', 'd7.shieldReply'], 9: ['d10.shield'] };
const TOLD: Record<string, Partial<Record<number, string[]>>> = { paladin: { 5: ['d6.paladin', 'd6.paladinReply'], 7: ['d8.shield', 'd8.shieldReply'] }, judge: { 5: ['d6.shield'], 7: ['d8.judge', 'd8.judgeReply'] }, dragon: { 5: ['d6.shield'], 7: ['d8.shield', 'd8.shieldReply'], 8: ['d9.dragonReply'] } };
const WAYS = [4, 5, 6, 7, 8, 9].map((d) => [d, 'walk'] as const), AGAIN = [5, 6, 7].map((d) => [d, 'fast'] as const);
for (const [b, ks] of [['paladin', ['aegis', 'sanctum', 'lightRush']], ['judge', ['burnSin', 'dread', 'verdict']], ['dragon', ['wingForm', 'mountForm', 'dragonMight']]] as const) describe(`${b}: 黄铜大厅, the three of chapter two and the two after it`, () => {
  it.each([...WAYS, ...AGAIN])('dungeon %i, %s', { timeout: 60_000 }, (d, style) => {
    // still with the first sword: a sixth of everybody's HP (how long it takes is npm run balance's to say)
    W.D = clone(DEFAULT_DATA); for (const m of [...Object.values(W.D.monsters), ...Object.values(W.D.bosses)]) m.hp /= 6; hooks.writeSave = () => {}; Object.assign(save, newSave('knight'), { started: true, finished: true, branch: b, cleared: d, lv: Math.min(40, 21 + (d - 4) * 5) }); if (d > 7) { save.flags.awakened = true; save.flags.rescued.mag = true; } fixSave();
    const k = ks[d - 5]; if (k) expect(learned(k), k).toBe(false); fixSeed(334 + d); Object.assign(game, { dojo: null, train: null }); resetRun(); game.dungeon = d; game.god = true; nextWave(); setBot(true, style);
    const done = (): boolean => (d === 9 ? !!game.boss?.dead : game.mode !== 'play'); let t = 0; for (; t < 900 && !done(); t += STEP) tick(STEP); expect(done(), DEFAULT_DATA.dungeons[d].name).toBe(true); if (d < 9) expect(game.mode).toBe('result');
    markCleared(); expect(save.cleared).toBe(d + 1); if (k) expect(learned(k), k).toBe(true); for (const l of [...(ALL[d] ?? []), ...(TOLD[b][d] ?? [])]) expect(save.flags.seen, l).toContain(l);
    const mine = [...Object.values(TOLD[b]).flat()], others = Object.values(TOLD).flatMap((m) => Object.values(m).flat()).filter((l) => !mine.includes(l)); for (const l of others) expect(save.flags.seen).not.toContain(l);
  });
});
it.each(['walk', 'fast'] as const)('%s: a 龙骑士 through 审判庭地牢 with all he has learned: 龙威 again and again, in three shapes and more', { timeout: 60_000 }, (style) => {
  const BAR = ['guard', 'bash', 'maul', 'swath', 'dragonBreath', 'dragonRush', 'dragonMight', 'shape'], at: Record<string, number> = {}; let was = 0; hooks.writeSave = () => {}; for (const m of [...Object.values(W.D.monsters), ...Object.values(W.D.bosses)]) m.hp /= 3;
  Object.assign(save, newSave('knight'), { started: true, lv: 33, cleared: 8, branch: 'dragon' }); save.bar = [...BAR, ...Array(6).fill(null)] as typeof save.bar; fixSave(); fixSeed(334); resetRun(); game.dungeon = 7; game.god = true; nextWave(); setBot(true, style);
  for (let t = 0; t < 900 && game.mode === 'play'; t += STEP) { tick(STEP); const n = runStats().moves.dragonMight?.uses ?? 0; if (n > was) { at[heroShape()!] = (at[heroShape()!] ?? 0) + 1; was = n; } }
  const s = runStats(); console.log(`[334] ${style}: ${JSON.stringify(at)}, ${((s.moves.dragonMight?.share ?? 0) * 100).toFixed(0)}% of the damage, burnt ${s.branch.burnt}`); expect(game.mode).toBe('result'); expect(was).toBeGreaterThan(5); expect(Object.keys(at).length).toBeGreaterThanOrEqual(3);
});
