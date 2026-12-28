// BACKLOG 265: the 奇术师's 觉醒 sequence in the 修炼场 (data/dojo.json `seqAwake`): every step deals damage, 终焉时刻 has a row of its own and is worth pressing; both bots open the state,
// leave three at a time and stop the world, on a pack and against a boss.
import { afterEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { awakeNow, awakeStats } from '../../src/logic/awake';
import { placeNew } from '../../src/logic/skillbar';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { endDojo, setHeroLv, setHeroSw } from '../../src/logic/dojo';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { setBranch } from '../../src/logic/branch';
import { moveName, runStats } from '../../src/logic/stats';
import { bot, setBot } from '../../src/logic/bot';
import type { DojoStats } from '../../src/logic/dojoStats';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

describe('时空回廊 in the 修炼场', () => {
  /** `spent`: 终焉时刻 counts as used already (a press of it does nothing). */
  function play(seq: string[], secs: number, spent = false): DojoStats { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('chrono'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setHeroSw({ learnAll: true, noCd: false, infMp: true }); let out: DojoStats | null = null; startRun({ seq, seconds: secs, post: 'boss' }, (s) => { out = s; }); for (let i = 0; i < secs * 600 && !out; i++) { tick(STEP); const a = awakeNow(); if (spent && a) a.released = true; } const r = out!; endDojo(); return r; }
  const sum = (m: DojoStats['moves']): number => Object.values(m).reduce((a, q) => a + q.dmg, 0), seq = DEFAULT_DATA.dojo.seqAwake.chrono.split(',');
  it('seqAwake: every step deals damage; the state and the 解放 have a row each; worth its price', () => {
    const M = play(seq, 60).moves; for (const k of new Set(seq.filter((x) => !['atk', 'halt', 'drift', 'corridor'].includes(x)))) expect(M[k]?.dmg ?? 0, k).toBeGreaterThan(0); for (const k of ['corridor.unleash', '旧我', '结账']) expect(M[k].dmg, k).toBeGreaterThan(0); expect(moveName('corridor.unleash')).toBe('终焉时刻');
    const a = sum(M), b = sum(play(DEFAULT_DATA.dojo.seq.chrono.split(','), 60).moves); console.log(`[265] seqAwake ${Math.round(a / 60)} a second, seq ${Math.round(b / 60)}: × ${(a / b).toFixed(3)}; ${Object.entries(M).sort((p, q) => q[1].dmg - p[1].dmg).map(([k, v]) => `${k} ${(v.dmg / a * 100).toFixed(0)} %`).join(', ')}`); expect(a).toBeGreaterThan(1.2 * b);
  });
  it('终焉时刻 costs nothing to press: over a while after it, a sequence with it does no less than without', () => {
    const l = seq.lastIndexOf('corridor'), at = [seq, [...seq.slice(0, 5), 'corridor', ...seq.slice(5, l), ...seq.slice(l + 1)], ['corridor', 'corridor', ...seq.slice(1, l), ...seq.slice(l + 1)]].map((q) => [18, 24, 30].reduce((a, n) => a + sum(play(q, n).moves) / sum(play(q, n, true).moves), 0) / 3);
    console.log(`[265] 终焉时刻 pressed ÷ not: ${at.map((v) => v.toFixed(3)).join(' / ')}`); expect(at.reduce((a, v) => a + v, 0) / 3).toBeGreaterThan(1.03); for (const v of at) expect(v).toBeGreaterThan(0.97);
  });
});

describe('the bots', () => {
  function run(seed: number): void { hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 40, branch: 'chrono', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 40 && q.tier === 2); fixSave(); fixSeed(seed); resetRun(); for (const k of ['halt', 'portal', 'turnBack', 'drift', 'corridor']) placeNew(k); bot.guard = true; W.ents = []; game.god = true; }
  for (const style of ['walk', 'fast'] as const) for (const who of ['pack', 'boss'] as const) it(`${style}, ${who}`, () => {
    run(3); if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e7; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); for (let i = 0; i < 60 * 60; i++) tick(STEP); const a = awakeStats(); expect(a.opens).toBeGreaterThan(0); expect(a.releases).toBeGreaterThan(0); expect(runStats().branch.echoes).toBeGreaterThan(30); console.log(`[265] ${style} ${who}: ${a.releases} of ${a.opens}, 旧我 ${runStats().branch.echoes}, 终焉时刻 ${runStats().moves['corridor.unleash']?.dmg ?? 0}`); expect(runStats().moves['corridor.unleash']?.uses ?? 0).toBeGreaterThan(0); expect(Object.keys(a.reacts).length).toBeGreaterThan(3);
  });
});
