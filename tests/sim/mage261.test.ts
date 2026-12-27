// BACKLOG 261 (SPEC M9 自动战斗): both bots play the 奇术师's three of chapter two; 王道关, 星塔 and 审判庭地牢 as a 魔法师 first clears them, each branch, by the walking
// bot: the core taken in is that branch's skill, and what only a 魔法师 (or that branch) is told by the six bosses is said on the way.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { placeNew } from '../../src/logic/skillbar';
import { nextWave, resetRun, tick } from '../../src/logic/flow';
import { markCleared } from '../../src/logic/rooms';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { learned } from '../../src/logic/absorb';
import { bot, setBot } from '../../src/logic/bot';

const THREE = ['portal', 'turnBack', 'drift'] as const, uses = (k: string): number => runStats().moves[k]?.uses ?? 0;
afterEach(() => { setBot(false); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; Object.assign(save, newSave()); W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

describe('the bots and the three', () => {
  function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 30, branch: 'chrono', cleared: 8 }); save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 30 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['halt', ...THREE] as const) placeNew(k); bot.guard = true; W.ents = []; }
  it.each(['walk', 'fast'] as const)('%s: 傀儡 that shoot and 骷髅兵: 时差 laid, 传送门 opened, and what goes in strikes them; 逆转 once he is hurt', (style) => {
    run(4); for (const [k, x] of [['construct', 640], ['construct', 700], ['skeleton', 470], ['skeleton', 520]] as const) { const m = makeMon(k, x, 224); m.inv = 0; m.hp = m.maxHp = 1e6; go(m, 'idle'); W.ents.push(m); } setBot(true, style); const h = W.hero!;
    for (let i = 0; i < 60 * 90; i++) { if (i % 1500 === 1499) h.hp = h.maxHp * 0.6; /* a hard blow: he is hardly ever struck by these */ tick(STEP); expect(Number.isFinite(h.x) && h.x > 0).toBe(true); }
    for (const k of ['turnBack', 'drift']) expect(uses(k), k).toBeGreaterThan(0); if (style === 'walk') { expect(uses('portal')).toBeGreaterThan(0); expect(runStats().moves.portal?.dmg ?? 0).toBeGreaterThan(0); } // (the fast one is always too near them to be shot at)
  });
  it.each(['reynard', 'cyrus', 'victor'])('%s: 时差 is laid under him, and he goes on fighting', (bid) => {
    run(5); const e = makeMon('boss', 560, 222, bid); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e7; W.ents.push(e); game.boss = e; setBot(true, 'walk'); let winds = 0, st = e.state; const h = W.hero!;
    for (let i = 0; i < 60 * 60; i++) { if (h.hp < h.maxHp * 0.3) h.hp = h.maxHp; tick(STEP); if (e.state === 'wind' && st !== 'wind') winds++; st = e.state; }
    expect(uses('drift')).toBeGreaterThan(1); expect(winds).toBeGreaterThan(5);
    console.log(`[261] ${bid}: ${THREE.map((k) => `${k} ${uses(k)} 次`).join('，')}，旧我 ${((runStats().moves['旧我']?.share ?? 0) * 100).toFixed(0)}%，每秒 ${(runStats().dmgDealt / 60).toFixed(0)}，起手 ${winds}，打断 ${runStats().bossInterrupts}`);
  });
});

/** What each is told in which dungeon, first clears. */
const TOLD: Record<string, Partial<Record<number, string[]>>> = { element: { 6: ['d7.element', 'd7.elementReply'] }, summon: { 6: ['d7.summon', 'd7.summonReply'], 8: ['d9.summon'] }, chrono: { 6: ['d7.chrono', 'd7.chronoReply', 'd7.chronoAfter'] } };
const ALL: Partial<Record<number, string[]>> = { 4: ['d5.wand', 'd5.wandReply'], 5: ['d6.wand'], 7: ['d8.wand', 'd8.wandReply'], 9: ['d10.wand'] };
for (const [b, ks] of [['element', ['iceWall', 'stormCloud', 'fireRain']], ['summon', ['thunderbird', 'stoneGolem', 'chord']], ['chrono', THREE]] as const) it(`${b}: 黄铜大厅, the three of chapter two and the two after it, one after the other`, { timeout: 60_000 }, () => {
  // still with the first 法杖: a sixth of everybody's HP (how long it takes is npm run balance's to say)
  W.D = clone(DEFAULT_DATA); for (const m of [...Object.values(W.D.monsters), ...Object.values(W.D.bosses)]) m.hp /= 6; hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true, finished: true, branch: b, cleared: 4, lv: 24 }); fixSave();
  for (const d of [4, 5, 6, 7, 8, 9]) {
    const i = d - 5, k = ks[i]; save.lv = Math.min(40, 21 + (d - 4) * 5); if (k) expect(learned(k), k).toBe(false); fixSeed(261 + d); Object.assign(game, { dojo: null, train: null }); resetRun(); game.dungeon = d; game.god = true; nextWave(); setBot(true, 'walk');
    const told = [...(ALL[d] ?? []), ...(TOLD[b][d] ?? [])], done = (): boolean => (d === 9 ? !!game.boss?.dead : game.mode !== 'play'); // (观星台 has no result: the 摘星杖 is left to its own test)
    let t = 0; for (; t < 900 && !done(); t += STEP) tick(STEP); expect(done(), DEFAULT_DATA.dungeons[d].name).toBe(true); if (d < 9) expect(game.mode).toBe('result');
    markCleared(); expect(save.cleared).toBe(d + 1); if (k) expect(learned(k), k).toBe(true); for (const l of told) expect(save.flags.seen, l).toContain(l); setBot(false);
  }
  const others = Object.entries(TOLD).filter(([o]) => o !== b).flatMap(([, m]) => Object.values(m).flat()); for (const l of others) expect(save.flags.seen).not.toContain(l);
});
