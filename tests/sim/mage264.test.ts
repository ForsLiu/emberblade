// BACKLOG 264: 星灵 in the 修炼场 — a round of all his skills in 共鸣核心 with the 解放 against the same without it (like any other 解放, it must not be a loss); both bots get on it on a pack and
// against a boss, and off it again.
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
import { riding } from '../../src/logic/stag';
import { bot, setBot } from '../../src/logic/bot';
import type { DojoStats } from '../../src/logic/dojoStats';

afterEach(() => { setBot(false); endDojo(); game.god = false; fixSeed(null); Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave()); game.mode = 'title'; });

it.each([['one boss', 1, 'boss'], ['five small ones', 5, 'mob']] as const)('in the 修炼场, %s: pressing it is no loss', (name, posts, post) => {
  /** `spent`: 星灵 counts as used already (a press of it does nothing), as mage262 and mage265 do (BACKLOG 274: the round's own first step let it go in both before). */
  const play = (seq: string[], secs: number, spent = false): DojoStats => { W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; Object.assign(save, newSave('mage'), { started: true }); fixSeed(1); startDojo('title', true); setBranch('summon'); setHeroLv(DEFAULT_DATA.dojo.seqAwakeLv); setHeroSw({ learnAll: true, noCd: false, infMp: true }); let out: DojoStats | null = null; startRun({ seq, seconds: secs, post, posts }, (s) => { out = s; }); for (let i = 0; i < secs * 600 && !out; i++) { tick(STEP); const w = awakeNow(); if (spent && w) w.released = true; } const r = out!; endDojo(); return r; };
  const sum = (m: DojoStats['moves']): number => Object.values(m).reduce((a, q) => a + q.dmg, 0), seq = DEFAULT_DATA.dojo.seqAwake.summon.split(','), A = play(seq, 60).moves, a = sum(A), b = sum(play(seq, 60, true).moves), at = [24, 30, 36].map((n) => sum(play(seq, n).moves) / sum(play(seq, n, true).moves)), U = A['resonate.unleash'];
  // (its row is the hooves' and the antlers'; what the net sweeps meanwhile is 共鸣's)
  console.log(`[264] ${name}: with 星灵 ${Math.round(a / 60)} a second, without ${Math.round(b / 60)}: × ${(a / b).toFixed(3)} (${at.map((v) => v.toFixed(3)).join(', ')}); ${Object.entries(A).sort((p, q) => q[1].dmg - p[1].dmg).map(([k, v]) => `${k} ${(v.dmg / a * 100).toFixed(0)} %`).join(', ')}`);
  expect(U.dmg).toBeGreaterThan(0); expect(moveName('resonate.unleash')).toBe('星灵'); expect(at.reduce((n, v) => n + v, 0) / at.length).toBeGreaterThan(1);
});

describe('the bots', () => {
  for (const style of ['walk', 'fast'] as const) for (const who of ['pack', 'boss'] as const) it(`${style}, ${who}`, () => {
    hooks.writeSave = () => {}; W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('mage'), { started: true, finished: true, lv: 40, branch: 'summon', cleared: 9 }); save.flags.awakened = true; save.bag[0].id = W.D.equipment.findIndex((q) => q.cls === 'mage' && q.lv === 40 && q.tier === 2); fixSave(); fixSeed(3); resetRun(); for (const k of ['trade', 'thunderbird', 'stoneGolem', 'chord', 'resonate']) placeNew(k); bot.guard = true; W.ents = []; game.god = true;
    if (who === 'boss') { const e = makeMon('boss', 560, 222, 'reynard'); go(e, 'idle'); e.inv = 0; e.hp = e.maxHp = 1e8; W.ents.push(e); game.boss = e; } else for (const x of [430, 470, 520, 560]) { const m = makeMon('skeleton', x, 230); m.inv = 0; m.hp = m.maxHp = 1e7; go(m, 'idle'); W.ents.push(m); }
    setBot(true, style); let on = 0, far = 0, winds = 0, was = '', lo = 0, hi = 0; for (let i = 0; i < 60 * 60; i++) { tick(STEP); if (riding()) { const x = W.hero!.x; if (!on) lo = hi = x; on++; lo = Math.min(lo, x); hi = Math.max(hi, x); far = hi - lo; /* from end to end, wherever on the way it got on (BACKLOG 275) */ const s = game.boss?.state ?? ''; if (s === 'wind' && was !== 'wind') winds++; was = s; } }
    const a = awakeStats(); console.log(`[264] ${style} ${who}: ${a.releases} rides in ${a.opens} openings, ${(on / 60).toFixed(1)} s, ${Math.round(far)} px, ${winds} wind-ups meanwhile, ${runStats().moves['resonate.unleash']?.dmg ?? 0}`); expect(a.releases).toBeGreaterThan(0); expect(a.releases).toBeLessThanOrEqual(a.opens); expect(on / 60).toBeGreaterThan(5); expect(far).toBeGreaterThan(100); expect(runStats().moves['resonate.unleash'].dmg).toBeGreaterThan(0);
  });
});
