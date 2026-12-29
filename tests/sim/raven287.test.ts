// BACKLOG 287 (SPEC M10 9., 自动战斗): both bots leave an 影印 and go back to it, and strike from behind; the 修炼场 sequence of 影舞者: every skill of it with its row, about half the blows from the front.
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STEP } from '../../src/logic/consts';
import { clone, DEFAULT_DATA } from '../../src/logic/data';
import { game, hooks, newSave, save, W } from '../../src/logic/state';
import { barNow, tidyLayout } from '../../src/logic/skillbar';
import { endDojo, setClass, setHeroLv } from '../../src/logic/dojo';
import { resetRun, startDojo, tick } from '../../src/logic/flow';
import { startRun } from '../../src/logic/dojoRun';
import { fixSave } from '../../src/logic/gear';
import { go, makeMon } from '../../src/logic/combat';
import { inp } from '../../src/logic/input';
import { fixSeed } from '../../src/logic/rng';
import { runStats } from '../../src/logic/stats';
import { isSkillKey, setBranch } from '../../src/logic/branch';
import { bot, setBot } from '../../src/logic/bot';

beforeEach(() => { endDojo(); W.D = clone(DEFAULT_DATA); hooks.writeSave = () => {}; });
afterEach(() => { setBot(false); endDojo(); fixSeed(null); game.god = false; Object.assign(inp, { ax: 0, ay: 0, buf: null, run: false, pad: null }); inp.held.atk = false; W.D = clone(DEFAULT_DATA); game.mode = 'title'; });

/** 40 s of a Lv20 影舞者 before a pack or 老霍克, nobody falling. */
function fight(style: 'walk' | 'fast', boss: boolean, seed: number): ReturnType<typeof runStats> {
  W.D = clone(DEFAULT_DATA); Object.assign(save, newSave('assassin'), { started: true, lv: 20, cleared: 5, branch: 'raven' }); save.bar = ['sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'imprint', ...Array(7).fill(null)] as typeof save.bar; fixSave(); fixSeed(seed); resetRun(); bot.guard = true; game.god = true; W.ents = [];
  for (const x of boss ? [560] : [430, 470, 520]) { const m = boss ? makeMon('boss', x, 222, 'hawk') : makeMon('skeleton', x, 230); Object.assign(m, { inv: 0, hp: 2e6, maxHp: 2e6 }); go(m, 'idle'); W.ents.push(m); if (boss) game.boss = m; }
  setBot(true, style); for (let i = 0; i < 60 * 40; i++) tick(STEP); setBot(false); return runStats();
}
describe('影舞者 played by the bots', () => {
  it.each(['walk', 'fast'] as const)('%s: there and back, a good part of the blows from behind', (style) => {
    const row: string[] = []; for (const boss of [false, true]) { const l = [5, 6].map((s) => fight(style, boss, s)), sum = (f: (s: (typeof l)[number]) => number): number => l.reduce((a, s) => a + f(s), 0), hits = sum((s) => s.direct.hits), back = sum((s) => s.branch.backHits), jumps = sum((s) => s.branch.jumps);
      row.push(`${boss ? '老霍克' : '骷髅兵'}: jumps ${jumps}, behind ${back} / ${hits}, dmg ${(sum((s) => s.branch.backDmg) / sum((s) => s.dmgDealt)).toFixed(2)}`); if (!boss || style === 'fast') expect(jumps, `${style} ${boss}`).toBeGreaterThan(boss ? 3 : 6); /* (walking he throws at a boss from afar and seldom goes in: BACKLOG 293) */ expect(back / hits, `${style} ${boss}`).toBeGreaterThan(boss ? 0.05 : 0.15); }
    console.log(`[287] ${style}: ${row.join('; ')}`);
  });
  it('his sequence: his skills on the bar by 整理, each step\'s row, from the front and from behind about as often', () => {
    Object.assign(save, newSave(), { started: true }); fixSave(); startDojo('town', true); setClass('assassin'); setHeroLv(DEFAULT_DATA.dojo.seqLv); setBranch('raven'); expect(barNow()).toEqual(tidyLayout()); for (const k of ['sweep', 'smoke', 'knifeFan', 'jabs', 'slipBehind', 'hookChain', 'imprint'] as const) expect(save.bar).toContain(k);
    const seq = DEFAULT_DATA.dojo.seq.raven.split(','); let done = false; fixSeed(1); startRun({ seq, seconds: 60, post: 'boss' }, () => { done = true; }); for (let i = 0; i < 36000 && !done; i++) tick(STEP);
    const s = runStats(); for (const k of seq.filter((q) => isSkillKey(q))) expect(s.moves[k]?.dmg ?? 0, k).toBeGreaterThan(0); expect(s.branch.jumps).toBeGreaterThan(3); expect(s.branch.backHits / s.direct.hits).toBeGreaterThan(0.4); expect(s.branch.backHits / s.direct.hits).toBeLessThan(0.62);
  });
});
